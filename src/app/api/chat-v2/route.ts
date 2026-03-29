import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { gateway } from '@/lib/gateway'
import { browsingService } from '@/lib/browsing-service'
import { checkUserRateLimit, getRateLimitHeaders } from '@/lib/rate-limit'
import { memoryManager } from '@/lib/memory'
import { z } from 'zod'

// Schema for request validation - updated
const requestSchema = z.object({
  model: z.string().min(1, 'Model is required'),
  message: z.string().optional(),
  conversationId: z.union([z.string(), z.null()]).optional(),
  messages: z.array(z.object({
    role: z.enum(['system', 'user', 'assistant']),
    content: z.string()
  })).optional(),
  browse: z.boolean().optional().default(false),
  searchMode: z.enum(['quick', 'deep', 'auto']).optional().default('auto'),
  useMemory: z.boolean().optional().default(true)
})

function genId() {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check user balance
    const hasBalance = await gateway.checkUserBalance(user.id)
    if (!hasBalance) {
      return NextResponse.json({ error: 'Insufficient balance. Please add funds to continue.' }, { status: 402 })
    }

    const rl = await checkUserRateLimit(user.id, 'chat')
    if (!rl.success) {
      return NextResponse.json({ error: 'Rate limited' }, { status: 429, headers: getRateLimitHeaders(rl) })
    }

    const body = await req.json()
    const parsed = requestSchema.safeParse(body)
    if (!parsed.success) {
      const errors = parsed.error?.errors || parsed.error?.issues || []
      const firstError = errors[0]?.message || 'Invalid parameters'
      console.error('Schema validation error:', JSON.stringify(parsed.error, null, 2))
      console.error('Request body:', JSON.stringify(body, null, 2))
      return NextResponse.json({ 
        error: 'Bad request: ' + firstError,
        details: errors
      }, { status: 400 })
    }

    const { model, message, messages, conversationId, browse, searchMode, useMemory } = parsed.data

    // Get message
    let msg = message
    let msgs: Array<{ role: string; content: string }> = []
    
    if (msg) {
      // OK
    } else if (messages?.length) {
      const last = [...messages].reverse().find(m => m.role === 'user')
      msg = last?.content || ''
      msgs = messages
    } else {
      return NextResponse.json({ error: 'No message' }, { status: 400 })
    }

    if (!msg?.trim()) {
      return NextResponse.json({ error: 'Empty' }, { status: 400 })
    }

    // Handle web browsing if enabled
    let browsingResult = null
    let browsingContext = ''
    
    if (browse) {
      try {
        const { db } = await import('@/lib/db')
        const settings = await db.browsingSettings.findFirst()
        if (settings?.browsingEnabled !== false) {
          browsingResult = await browsingService.browse(msg, searchMode || 'auto')
          browsingContext = `

【نتائج البحث على الإنترنت】
${browsingResult.answer}

【المصادر】
${browsingResult.sources.map((s, i) => `${i + 1}. ${s.title}: ${s.url}`).join('\n')}
`
        }
      } catch (error) {
        console.error('Browsing error:', error)
      }
    }

    // Prepare messages for memory system
    let finalConversationId = conversationId || genId()
    let finalMessages: Array<{ role: string; content: string }> = []
    let memoryStats = {
      used: false,
      contextTokens: 0,
      safeLimit: 0,
      memoryCount: 0,
      relevantMessagesFound: 0
    }

    // Use memory system if enabled
    if (useMemory) {
      try {
        // Initialize context with memory system
        const memoryResult = await memoryManager.initializeContext({
          userId: user.id,
          conversationId: conversationId || undefined,
          currentMessage: msg,
          modelName: model
        })
        
        finalConversationId = memoryResult.conversationId
        finalMessages = memoryResult.messages
        memoryStats = {
          used: true,
          contextTokens: memoryResult.stats.contextTokens,
          safeLimit: memoryResult.stats.safeLimit,
          memoryCount: memoryResult.stats.memoryCount,
          relevantMessagesFound: memoryResult.stats.relevantMessagesFound
        }
        
        // Save user message
        await memoryManager.saveUserMessage({
          conversationId: finalConversationId,
          userId: user.id,
          content: msg,
          modelName: model
        })
        
      } catch (error) {
        console.error('Memory system error:', error)
        // Fallback to simple context
        finalMessages = [{ role: 'system', content: 'أنت مساعد ذكي ومفيد.' }]
        finalMessages.push({ role: 'user', content: msg })
      }
    } else {
      // Simple context without memory
      finalMessages = [{ role: 'system', content: 'أنت مساعد ذكي ومفيد.' }]
      
      if (msgs.length > 0) {
        finalMessages.push(...msgs.filter(m => m.role !== 'system'))
      } else {
        finalMessages.push({ role: 'user', content: msg })
      }
    }

    // If we have browsing context, append it to the last user message
    if (browsingContext) {
      const lastUserIdx = finalMessages.map(m => m.role).lastIndexOf('user')
      if (lastUserIdx !== -1) {
        finalMessages[lastUserIdx] = {
          ...finalMessages[lastUserIdx],
          content: finalMessages[lastUserIdx].content + browsingContext
        }
      }
    }

    // Call gateway
    const res = await gateway.makeRequest({ model, messages: finalMessages }, user.id)
    const reply = res.response.choices[0].message.content

    // Save assistant response
    if (useMemory) {
      try {
        await memoryManager.saveAssistantMessage({
          conversationId: finalConversationId,
          userId: user.id,
          content: reply
        })
        
        // Run summarization if needed (async, don't wait)
        memoryManager.runSummarizationIfNeeded(finalConversationId, model).catch(console.error)
      } catch (error) {
        console.error('Failed to save assistant message:', error)
      }
    }

    // Build response
    const responseData: Record<string, unknown> = {
      success: true,
      response: reply,
      conversationId: finalConversationId,
      usage: {
        promptTokens: res.tokens.input,
        completionTokens: res.tokens.output,
        totalTokens: res.tokens.input + res.tokens.output
      },
      cost: res.cost,
      memory: memoryStats
    }

    // Include browsing results if available
    if (browsingResult) {
      responseData.browsing = {
        enabled: true,
        mode: browsingResult.mode,
        sources: browsingResult.sources,
        searchTime: browsingResult.searchTime,
        sourcesCount: browsingResult.sourcesCount
      }
    }

    return NextResponse.json(responseData, { headers: getRateLimitHeaders(rl) })

  } catch (e) {
    console.error('Chat error:', e)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
