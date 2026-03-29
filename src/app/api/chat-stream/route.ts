import { NextRequest } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { gateway } from '@/lib/gateway'
import { checkUserRateLimit } from '@/lib/rate-limit'
import { db } from '@/lib/db'

const SYSTEM_PROMPT = `أنت مساعد ذكي مفيد. كن ودوداً ومتعاوناً في جميع الأوقات.`

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  console.log('=== Chat Stream API called ===')
  
  try {
    // Authentication
    const user = await getCurrentUser()
    console.log('User:', user?.id || 'Not authenticated')
    
    if (!user) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Rate limiting
    const rateLimit = await checkUserRateLimit(user.id, 'chat')
    if (!rateLimit.success) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Parse request
    const body = await request.json()
    const { model, messages, conversationId } = body

    if (!model || !messages?.length) {
      return new Response(JSON.stringify({ error: 'Model and messages required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Check balance
    const hasBalance = await gateway.checkUserBalance(user.id)
    if (!hasBalance) {
      return new Response(JSON.stringify({ error: 'Insufficient balance' }), {
        status: 402,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Get model info
    const modelInfo = await gateway.getModel(model)
    if (!modelInfo) {
      return new Response(JSON.stringify({ error: 'Model not found' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Get provider
    const provider = await db.provider.findUnique({
      where: { id: modelInfo.providerId }
    })

    if (!provider || provider.status !== 'active') {
      return new Response(JSON.stringify({ error: 'Provider unavailable' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Get API keys
    const keys = await db.providerKey.findMany({
      where: { providerId: provider.id, status: 'active' },
      orderBy: { currentUsage: 'asc' }
    })

    if (keys.length === 0) {
      return new Response(JSON.stringify({ error: 'No API keys available' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Create/get conversation
    let finalConversationId = conversationId
    if (!finalConversationId) {
      const newConv = await db.conversation.create({
        data: {
          userId: user.id,
          status: 'active',
          totalMessages: 0,
          totalTokens: 0
        }
      })
      finalConversationId = newConv.id
    }

    // Get recent messages for context
    const recentMessages = await db.message.findMany({
      where: { conversationId: finalConversationId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { role: true, content: true }
    })

    // Build final messages array
    const finalMessages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...recentMessages.reverse().map(m => ({ role: m.role, content: m.content })),
      ...messages.filter((m: { role: string }) => m.role !== 'system')
    ]

    // Save user message
    const lastUserMessage = [...messages].reverse().find((m: { role: string }) => m.role === 'user')
    if (lastUserMessage) {
      await db.message.create({
        data: {
          conversationId: finalConversationId,
          userId: user.id,
          role: 'user',
          content: lastUserMessage.content,
          tokens: Math.ceil(lastUserMessage.content.length / 4),
          isSummarized: false
        }
      })
      await db.conversation.update({
        where: { id: finalConversationId },
        data: { 
          totalMessages: { increment: 1 },
          lastMessageAt: new Date()
        }
      })
    }

    // Build API URL
    let apiUrl = provider.baseUrl
    if (!apiUrl.endsWith('/chat/completions')) {
      apiUrl = apiUrl.replace(/\/$/, '') + '/chat/completions'
    }

    const startTime = Date.now()

    // Try each API key
    let providerResponse: Response | null = null
    let usedKey = keys[0]
    
    for (const key of keys) {
      try {
        console.log(`Trying key ${key.keyPrefix} for provider ${provider.name} at ${apiUrl}`)
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${key.key}`,
          },
          body: JSON.stringify({
            model: modelInfo.name,
            messages: finalMessages,
            stream: true
          })
        })

        console.log(`Response status: ${response.status} for ${provider.name}`)
        
        if (response.ok) {
          providerResponse = response
          usedKey = key
          break
        } else if (response.status >= 500) {
          const errorBody = await response.text()
          console.log(`Key ${key.keyPrefix} failed with ${response.status}: ${errorBody.substring(0, 200)}`)
          continue
        } else {
          const errorText = await response.text()
          console.log(`Provider ${provider.name} error: ${response.status} - ${errorText.substring(0, 200)}`)
          return new Response(JSON.stringify({ error: `Provider error: ${response.status} - ${errorText.substring(0, 100)}` }), {
            status: 502,
            headers: { 'Content-Type': 'application/json' }
          })
        }
      } catch (err) {
        console.error(`Key ${key.keyPrefix} error:`, err)
        continue
      }
    }

    if (!providerResponse) {
      return new Response(JSON.stringify({ error: 'All API keys failed' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Get reader from provider
    const providerReader = providerResponse.body?.getReader()
    if (!providerReader) {
      return new Response(JSON.stringify({ error: 'No response stream' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Create TransformStream
    const { readable, writable } = new TransformStream()
    const writer = writable.getWriter()
    const encoder = new TextEncoder()
    const decoder = new TextDecoder()

    // Process stream in background
    ;(async () => {
      let fullContent = ''
      let inputTokens = 0
      let outputTokens = 0
      let buffer = ''

      try {
        // Send conversation ID
        await writer.write(encoder.encode(JSON.stringify({ type: 'conversation', conversationId: finalConversationId }) + '\n'))

        while (true) {
          const { done, value } = await providerReader.read()
          
          if (done) {
            console.log('Provider stream done')
            // Process any remaining buffer
            if (buffer.trim()) {
              const trimmed = buffer.trim()
              if (trimmed.startsWith('data:')) {
                const data = trimmed.slice(5).trim()
                if (data !== '[DONE]') {
                  try {
                    const parsed = JSON.parse(data)
                    const content = parsed.choices?.[0]?.delta?.content
                    if (content) {
                      fullContent += content
                      await writer.write(encoder.encode(JSON.stringify({ type: 'token', content }) + '\n'))
                    }
                    if (parsed.usage) {
                      inputTokens = parsed.usage.prompt_tokens || 0
                      outputTokens = parsed.usage.completion_tokens || 0
                    }
                  } catch {}
                }
              }
            }
            break
          }

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            const trimmed = line.trim()
            // Handle both "data: " and "data:  " (atlascloud uses two spaces)
            if (!trimmed || !trimmed.startsWith('data:')) continue
            
            // Extract data after "data:" and any whitespace
            const data = trimmed.slice(5).trim()
            if (data === '[DONE]') {
              console.log('Received [DONE] marker')
              continue
            }

            try {
              const parsed = JSON.parse(data)
              const content = parsed.choices?.[0]?.delta?.content
              
              if (content) {
                fullContent += content
                await writer.write(encoder.encode(JSON.stringify({ type: 'token', content }) + '\n'))
              }
              
              // Log first few tokens for debugging
              if (fullContent.length < 50) {
                console.log('Token:', content, '| Content length:', fullContent.length)
              }

              if (parsed.usage) {
                inputTokens = parsed.usage.prompt_tokens || 0
                outputTokens = parsed.usage.completion_tokens || 0
                console.log('Usage received:', parsed.usage)
              }
            } catch (parseError) {
              // Skip invalid JSON
              console.log('Parse error for:', data.substring(0, 50))
            }
          }
        }

        // Calculate tokens
        if (!inputTokens) {
          inputTokens = Math.ceil(finalMessages.reduce((sum, m) => sum + m.content.length, 0) / 4)
        }
        if (!outputTokens) {
          outputTokens = Math.ceil(fullContent.length / 4)
        }

        const inputCost = (inputTokens / 1_000_000) * modelInfo.inputPrice
        const outputCost = (outputTokens / 1_000_000) * modelInfo.outputPrice
        const totalCost = inputCost + outputCost
        const totalTokens = inputTokens + outputTokens
        const responseTime = Date.now() - startTime

        console.log(`Stream complete: ${fullContent.length} chars, ${totalTokens} tokens, $${totalCost.toFixed(6)}`)

        // Save to database
        await db.message.create({
          data: {
            conversationId: finalConversationId,
            userId: user.id,
            role: 'assistant',
            content: fullContent,
            tokens: outputTokens,
            isSummarized: false
          }
        })

        await db.conversation.update({
          where: { id: finalConversationId },
          data: {
            totalMessages: { increment: 1 },
            totalTokens: { increment: outputTokens },
            lastMessageAt: new Date()
          }
        })

        await db.providerKey.update({
          where: { id: usedKey.id },
          data: {
            currentUsage: { increment: totalTokens },
            requestCount: { increment: 1 },
            successCount: { increment: 1 },
            lastUsedAt: new Date()
          }
        })

        await db.usageLog.create({
          data: {
            userId: user.id,
            modelId: modelInfo.id,
            providerKeyId: usedKey.id,
            inputTokens,
            outputTokens,
            totalTokens,
            inputCost,
            outputCost,
            totalCost,
            responseTime,
            status: 'success'
          }
        })

        const userBefore = await db.user.findUnique({
          where: { id: user.id },
          select: { balance: true }
        })
        
        if (userBefore) {
          await db.user.update({
            where: { id: user.id },
            data: { balance: { decrement: totalCost } }
          })

          await db.transaction.create({
            data: {
              userId: user.id,
              type: 'usage',
              amount: -totalCost,
              balanceBefore: userBefore.balance,
              balanceAfter: userBefore.balance - totalCost,
              description: `API usage: ${modelInfo.displayName}`,
              reference: `model:${modelInfo.id}`
            }
          })
        }

        // Send completion
        await writer.write(encoder.encode(JSON.stringify({ 
          type: 'done', 
          content: fullContent,
          cost: totalCost,
          tokens: { promptTokens: inputTokens, completionTokens: outputTokens }
        }) + '\n'))

      } catch (error) {
        console.error('Stream error:', error)
        await writer.write(encoder.encode(JSON.stringify({ 
          type: 'error', 
          error: error instanceof Error ? error.message : 'Stream error',
          partialContent: fullContent
        }) + '\n'))
      } finally {
        await writer.close()
      }
    })()

    // Return the stream
    return new Response(readable, {
      headers: {
        'Content-Type': 'application/x-ndjson',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      }
    })

  } catch (error) {
    console.error('API error:', error)
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Server error' 
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}
