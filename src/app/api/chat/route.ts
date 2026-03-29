import { NextRequest } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'
import { browsingService } from '@/lib/browsing-service'

export const dynamic = 'force-dynamic'

// SSE encoder
const encoder = new TextEncoder()

// Get available API keys (with usage limit check)
async function getAvailableKeys(providerId: string) {
  const keys = await db.providerKey.findMany({
    where: {
      providerId,
      status: 'active'
    },
    orderBy: {
      currentUsage: 'asc'
    }
  })
  
  // Filter keys that haven't reached max usage
  return keys.filter(key => key.currentUsage < key.maxUsage)
}

// Mark key as rate limited
async function markKeyRateLimited(keyId: string, errorMessage: string) {
  await db.providerKey.update({
    where: { id: keyId },
    data: {
      status: 'rate_limited',
      lastError: errorMessage,
      lastErrorAt: new Date(),
      errorCount: { increment: 1 }
    }
  })
}

// Make provider request with retry on different keys
async function makeProviderRequest(
  providerUrl: string,
  modelName: string,
  messages: Array<{ role: string; content: string }>,
  keys: Array<{ id: string; key: string }>,
  onKeyChange?: (keyId: string) => void
): Promise<{ response: Response; usedKeyId: string }> {
  let lastError: Error | null = null
  
  for (const key of keys) {
    try {
      onKeyChange?.(key.id)
      
      const response = await fetch(`${providerUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key.key}`
        },
        body: JSON.stringify({
          model: modelName,
          messages,
          stream: true
        }),
        signal: AbortSignal.timeout(120000)
      })
      
      // Check for rate limit or quota exceeded errors
      if (response.status === 429 || response.status === 402) {
        const errorData = await response.json().catch(() => ({}))
        const errorMsg = errorData.error?.message || 'Rate limited or quota exceeded'
        
        console.log(`[Chat API] Key ${key.id.substring(0, 8)}... rate limited, trying next key`)
        
        // Mark this key as rate limited
        await markKeyRateLimited(key.id, errorMsg)
        
        // Try next key
        lastError = new Error(errorMsg)
        continue
      }
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMsg = errorData.error?.message || `Provider error: ${response.status}`
        
        // For server errors, try next key
        if (response.status >= 500) {
          console.log(`[Chat API] Key ${key.id.substring(0, 8)}... server error, trying next key`)
          await db.providerKey.update({
            where: { id: key.id },
            data: {
              lastError: errorMsg,
              lastErrorAt: new Date(),
              errorCount: { increment: 1 }
            }
          })
          lastError = new Error(errorMsg)
          continue
        }
        
        // For other errors (like 401, 400), throw immediately
        throw new Error(errorMsg)
      }
      
      return { response, usedKeyId: key.id }
    } catch (error) {
      if (error instanceof Error && error.message.includes('timeout')) {
        console.log(`[Chat API] Key ${key.id.substring(0, 8)}... timeout, trying next key`)
        lastError = error
        continue
      }
      throw error
    }
  }
  
  throw lastError || new Error('All API keys failed')
}

export async function POST(request: NextRequest) {
  console.log('[Chat API] Request received')
  
  try {
    // 1. Authenticate user
    const user = await getCurrentUser()
    if (!user) {
      console.log('[Chat API] Unauthorized - no user')
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      })
    }
    
    console.log('[Chat API] User:', user.email)
    
    // 2. Parse request
    const body = await request.json()
    const { model: modelName, messages, conversationId: existingConversationId, webSearch } = body
    
    if (!modelName || !messages || !Array.isArray(messages)) {
      console.log('[Chat API] Invalid request - missing fields')
      return new Response(JSON.stringify({ error: 'Invalid request: model and messages required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    }
    
    // 3. Check user balance
    if (user.balance <= 0) {
      console.log('[Chat API] Insufficient balance:', user.balance)
      return new Response(JSON.stringify({ error: 'Insufficient balance' }), {
        status: 402,
        headers: { 'Content-Type': 'application/json' }
      })
    }
    
    // 4. Get model info
    const model = await db.model.findFirst({
      where: {
        OR: [
          { id: modelName },
          { name: modelName }
        ],
        status: 'active'
      },
      include: { provider: true }
    })
    
    if (!model) {
      console.log('[Chat API] Model not found:', modelName)
      return new Response(JSON.stringify({ error: `Model '${modelName}' not found or unavailable` }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      })
    }
    
    console.log('[Chat API] Model:', model.name, 'Provider:', model.provider?.name)
    
    // 5. Check provider
    if (!model.provider || model.provider.status !== 'active') {
      console.log('[Chat API] Provider unavailable')
      return new Response(JSON.stringify({ error: 'Provider unavailable' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      })
    }
    
    // 6. Get ALL available API keys (with automatic failover support)
    const availableKeys = await getAvailableKeys(model.providerId)
    
    if (availableKeys.length === 0) {
      console.log('[Chat API] No available API keys')
      return new Response(JSON.stringify({ error: 'No available API keys for this provider' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      })
    }
    
    console.log(`[Chat API] Found ${availableKeys.length} available keys`)
    
    // 7. Create or get conversation
    let conversationId = existingConversationId
    let conversation = null
    
    if (conversationId) {
      conversation = await db.conversation.findFirst({
        where: { id: conversationId, userId: user.id }
      })
    }
    
    if (!conversation) {
      const firstUserMessage = messages.find((m: { role: string }) => m.role === 'user')
      let titleText = 'New Chat'
      if (firstUserMessage?.content) {
        if (typeof firstUserMessage.content === 'string') {
          titleText = firstUserMessage.content.substring(0, 50)
        } else if (Array.isArray(firstUserMessage.content)) {
          const textPart = firstUserMessage.content.find((p: { type: string; text?: string }) => p.type === 'text')
          if (textPart?.text) {
            titleText = textPart.text.substring(0, 50)
          }
        }
      }
      
      conversation = await db.conversation.create({
        data: {
          userId: user.id,
          title: titleText
        }
      })
      conversationId = conversation.id
      console.log('[Chat API] Created conversation:', conversationId)
    }
    
    // 8. Web Search if enabled
    let browsingContext = ''
    let browsingSources: Array<{ title: string; url: string }> = []
    
    if (webSearch) {
      try {
        const settings = await db.browsingSettings.findFirst()
        if (settings?.browsingEnabled !== false) {
          console.log('[Chat API] Web search enabled, searching...')
          const lastUserMsg = messages.find((m: { role: string }) => m.role === 'user')
          const searchQuery = lastUserMsg?.content || ''
          
          if (searchQuery) {
            const browsingResult = await browsingService.browse(searchQuery, 'auto')
            browsingContext = `\n\n【Web Search Results】\n${browsingResult.answer}\n\n【Sources】\n${browsingResult.sources.map((s, i) => `${i + 1}. ${s.title}: ${s.url}`).join('\n')}`
            browsingSources = browsingResult.sources
            console.log('[Chat API] Web search completed, found', browsingResult.sources.length, 'sources')
          }
        }
      } catch (error) {
        console.error('[Chat API] Web search error:', error)
      }
    }
    
    // 9. Save user message
    const lastUserMessage = messages[messages.length - 1]
    if (lastUserMessage?.role === 'user') {
      let contentStr = ''
      if (typeof lastUserMessage.content === 'string') {
        contentStr = lastUserMessage.content
      } else if (Array.isArray(lastUserMessage.content)) {
        const textParts = lastUserMessage.content
          .filter((p: { type: string }) => p.type === 'text')
          .map((p: { text: string }) => p.text)
        contentStr = textParts.join('\n')
      } else {
        contentStr = JSON.stringify(lastUserMessage.content)
      }
      
      // Append browsing context if available
      if (browsingContext) {
        contentStr += browsingContext
      }
      
      await db.message.create({
        data: {
          conversationId,
          userId: user.id,
          role: 'user',
          content: contentStr
        }
      })
      console.log('[Chat API] Saved user message')
    }
    
    // 9. Create SSE stream with automatic key failover
    const stream = new ReadableStream({
      async start(controller) {
        let fullContent = ''
        let promptTokens = 0
        let completionTokens = 0
        let heartbeatInterval: NodeJS.Timeout | null = null
        let isClosed = false
        let usedKeyId = ''
        
        const safeEnqueue = (data: Uint8Array) => {
          if (isClosed) return false
          try {
            controller.enqueue(data)
            return true
          } catch {
            console.log('[Chat API] Controller closed, stopping stream')
            isClosed = true
            return false
          }
        }
        
        const sendEvent = (type: string, data: object) => {
          const message = `data: ${JSON.stringify({ type, ...data })}\n\n`
          return safeEnqueue(encoder.encode(message))
        }
        
        const sendHeartbeat = () => {
          return safeEnqueue(encoder.encode(': heartbeat\n\n'))
        }
        
        heartbeatInterval = setInterval(() => {
          if (!isClosed) {
            sendHeartbeat()
          }
        }, 3000)
        
        try {
          sendEvent('status', { 
            status: webSearch && browsingContext ? 'browsing' : 'connecting', 
            conversationId,
            model: model.name,
            webSearch: webSearch && browsingContext ? true : false,
            sourcesCount: browsingSources.length
          })
          
          console.log('[Chat API] Starting provider stream...')
          
          // Prepare messages with browsing context
          const messagesForProvider = messages.map((m: { role: string; content: string }, index: number) => {
            // Append browsing context to the last user message
            if (index === messages.length - 1 && m.role === 'user' && browsingContext) {
              return {
                role: m.role,
                content: m.content + browsingContext
              }
            }
            return {
              role: m.role,
              content: m.content
            }
          })
          
          // Make request with automatic key failover
          const { response: providerResponse, usedKeyId: keyId } = await makeProviderRequest(
            model.provider!.baseUrl,
            model.name,
            messagesForProvider,
            availableKeys.map(k => ({ id: k.id, key: k.key })),
            (currentKeyId) => {
              console.log('[Chat API] Using key:', currentKeyId.substring(0, 8) + '...')
            }
          )
          usedKeyId = keyId
          
          if (!providerResponse.body) {
            throw new Error('No response body from provider')
          }
          
          sendEvent('status', { status: 'streaming' })
          
          // Read provider stream
          const reader = providerResponse.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          
          while (true) {
            const { done, value } = await reader.read()
            
            if (done) {
              console.log('[Chat API] Provider stream complete')
              break
            }
            
            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')
            buffer = lines.pop() || ''
            
            for (const line of lines) {
              if (!line.trim() || !line.startsWith('data: ')) continue
              
              const data = line.slice(6)
              if (data === '[DONE]') continue
              
              try {
                const parsed = JSON.parse(data)
                
                if (parsed.usage) {
                  promptTokens = parsed.usage.prompt_tokens || 0
                  completionTokens = parsed.usage.completion_tokens || 0
                }
                
                const delta = parsed.choices?.[0]?.delta?.content
                if (delta) {
                  fullContent += delta
                  if (!sendEvent('token', { content: delta, fullContent })) {
                    console.log('[Chat API] Client disconnected, continuing to save response')
                  }
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
          
          // Calculate tokens if not provided
          if (promptTokens === 0) {
            promptTokens = Math.ceil(messages.reduce((sum: number, m: { content: string }) => 
              sum + (m.content?.length || 0), 0) / 4)
          }
          if (completionTokens === 0) {
            completionTokens = Math.ceil(fullContent.length / 4)
          }
          
          const totalTokens = promptTokens + completionTokens
          const inputCost = (promptTokens / 1_000_000) * model.inputPrice
          const outputCost = (completionTokens / 1_000_000) * model.outputPrice
          const totalCost = inputCost + outputCost
          
          console.log('[Chat API] Tokens:', promptTokens, '/', completionTokens, 'Cost:', totalCost)
          
          // Save assistant message
          await db.message.create({
            data: {
              conversationId,
              userId: user.id,
              role: 'assistant',
              content: fullContent,
              tokens: completionTokens
            }
          })
          
          // Update conversation
          await db.conversation.update({
            where: { id: conversationId },
            data: { 
              lastMessageAt: new Date(),
              totalMessages: { increment: 2 }
            }
          })
          
          // Update API key usage
          if (usedKeyId) {
            await db.providerKey.update({
              where: { id: usedKeyId },
              data: {
                currentUsage: { increment: totalTokens },
                requestCount: { increment: 1 },
                successCount: { increment: 1 },
                lastUsedAt: new Date()
              }
            })
          }
          
          // Log usage
          await db.usageLog.create({
            data: {
              userId: user.id,
              modelId: model.id,
              providerKeyId: usedKeyId,
              inputTokens: promptTokens,
              outputTokens: completionTokens,
              totalTokens,
              inputCost,
              outputCost,
              totalCost,
              responseTime: 0,
              status: 'success'
            }
          })
          
          // Deduct from user balance
          const userBefore = await db.user.findUnique({
            where: { id: user.id },
            select: { balance: true }
          })
          const balanceBefore = userBefore?.balance || 0
          const balanceAfter = Math.max(0, balanceBefore - totalCost)
          
          await db.user.update({
            where: { id: user.id },
            data: { balance: balanceAfter }
          })
          
          // Create transaction
          await db.transaction.create({
            data: {
              userId: user.id,
              type: 'usage',
              amount: -totalCost,
              balanceBefore,
              balanceAfter,
              description: `Chat: ${model.displayName || model.name}`,
              reference: `conversation:${conversationId}`
            }
          })
          
          // Send done event
          sendEvent('done', {
            content: fullContent,
            tokens: { promptTokens, completionTokens },
            cost: totalCost,
            balance: balanceAfter
          })
          
        } catch (error) {
          console.error('[Chat API] Stream error:', error)
          
          // Update key error count
          if (usedKeyId) {
            try {
              await db.providerKey.update({
                where: { id: usedKeyId },
                data: {
                  errorCount: { increment: 1 },
                  lastError: error instanceof Error ? error.message : 'Unknown error',
                  lastErrorAt: new Date()
                }
              })
            } catch {}
          }
          
          sendEvent('error', { 
            error: error instanceof Error ? error.message : 'An error occurred',
            partialContent: fullContent
          })
        } finally {
          if (heartbeatInterval) {
            clearInterval(heartbeatInterval)
          }
          if (!isClosed) {
            try {
              controller.close()
            } catch {}
          }
        }
      }
    })
    
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
        'Transfer-Encoding': 'chunked'
      }
    })
    
  } catch (error) {
    console.error('[Chat API] Error:', error)
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Internal server error' 
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}

// GET endpoint for health check
export async function GET() {
  return new Response(JSON.stringify({ 
    status: 'ok', 
    message: 'Chat API is running',
    timestamp: new Date().toISOString()
  }), {
    headers: { 'Content-Type': 'application/json' }
  })
}
