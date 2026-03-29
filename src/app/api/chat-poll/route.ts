import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { gateway } from '@/lib/gateway'
import { checkUserRateLimit } from '@/lib/rate-limit'
import { db } from '@/lib/db'

const SYSTEM_PROMPT = `أنت مساعد ذكي مفيد. تتمتع بقدرة تذكر المحادثات السابقة مع المستخدم.

عندما يسألك المستخدم عما تحدثتم عنه سابقاً، استخدم معلومات الذاكرة المتاحة للإجابة بشكل طبيعي.

إذا سألك "هل تتذكر ماذا كنا نفعل؟" أو "فاكر كنا بنتكلم عن ايه؟"، استخدم الذاكرة للإجابة.

كن ودوداً ومتعاوناً في جميع الأوقات.`

function genId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

// Start a chat generation task
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const rateLimit = await checkUserRateLimit(user.id, 'chat')
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 })
    }

    const body = await request.json()
    const { model, messages, conversationId } = body

    if (!model || !messages?.length) {
      return NextResponse.json({ error: 'Model and messages required' }, { status: 400 })
    }

    const hasBalance = await gateway.checkUserBalance(user.id)
    if (!hasBalance) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 402 })
    }

    // Get model info
    const modelInfo = await gateway.getModel(model)
    if (!modelInfo) {
      return NextResponse.json({ error: 'Model not found' }, { status: 400 })
    }

    // Get provider and key
    const provider = await db.provider.findUnique({
      where: { id: modelInfo.providerId }
    })

    if (!provider || provider.status !== 'active') {
      return NextResponse.json({ error: 'Provider unavailable' }, { status: 503 })
    }

    const key = await db.providerKey.findFirst({
      where: { providerId: provider.id, status: 'active' },
      orderBy: { currentUsage: 'asc' }
    })

    if (!key) {
      return NextResponse.json({ error: 'No API keys available' }, { status: 503 })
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

    // Get recent messages
    const recentMessages = await db.message.findMany({
      where: { conversationId: finalConversationId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { role: true, content: true }
    })

    // Build messages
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

    // Start generation in background
    generateResponse(
      finalConversationId,
      user.id,
      modelInfo,
      provider,
      key,
      finalMessages
    ).catch(console.error)

    return NextResponse.json({
      conversationId: finalConversationId,
      status: 'generating'
    })

  } catch (error) {
    console.error('Chat poll error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    )
  }
}

// Check status of generation
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const conversationId = searchParams.get('conversationId')
    const lastCount = parseInt(searchParams.get('lastCount') || '0')

    if (!conversationId) {
      return NextResponse.json({ error: 'Conversation ID required' }, { status: 400 })
    }

    // Get the conversation
    const conversation = await db.conversation.findFirst({
      where: { 
        id: conversationId,
        userId: user.id,
        status: { not: 'deleted' }
      }
    })

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    // Get messages
    const messages = await db.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        content: true,
        createdAt: true
      }
    })

    const currentCount = messages.length
    const hasNewMessages = currentCount > lastCount

    return NextResponse.json({
      status: hasNewMessages ? 'new_messages' : 'generating',
      messageCount: currentCount,
      messages: messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt
      })),
      conversationId
    })

  } catch (error) {
    console.error('Poll status error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    )
  }
}

// Background generation function
async function generateResponse(
  conversationId: string,
  userId: string,
  modelInfo: { id: string; name: string; displayName: string; inputPrice: number; outputPrice: number },
  provider: { baseUrl: string },
  key: { id: string; key: string },
  messages: Array<{ role: string; content: string }>
) {
  const startTime = Date.now()
  
  try {
    // Build API URL - auto append /chat/completions if not present
    let apiUrl = provider.baseUrl
    if (!apiUrl.endsWith('/chat/completions')) {
      apiUrl = apiUrl.replace(/\/$/, '') + '/chat/completions'
    }
    
    // Make non-streaming request for reliability
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key.key}`
      },
      body: JSON.stringify({
        model: modelInfo.name,
        messages,
        stream: false
      })
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      console.error('Provider error:', error)
      return
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content || ''
    
    if (!content) {
      console.error('No content in response')
      return
    }

    // Calculate cost
    const inputTokens = data.usage?.prompt_tokens || Math.ceil(messages.reduce((sum, m) => sum + m.content.length, 0) / 4)
    const outputTokens = data.usage?.completion_tokens || Math.ceil(content.length / 4)
    const inputCost = (inputTokens / 1_000_000) * modelInfo.inputPrice
    const outputCost = (outputTokens / 1_000_000) * modelInfo.outputPrice
    const totalCost = inputCost + outputCost
    const totalTokens = inputTokens + outputTokens
    const responseTime = Date.now() - startTime

    // Save assistant message
    await db.message.create({
      data: {
        conversationId,
        userId,
        role: 'assistant',
        content,
        tokens: outputTokens,
        isSummarized: false
      }
    })

    // Update conversation
    await db.conversation.update({
      where: { id: conversationId },
      data: {
        totalMessages: { increment: 1 },
        totalTokens: { increment: outputTokens },
        lastMessageAt: new Date()
      }
    })

    // Update key usage
    await db.providerKey.update({
      where: { id: key.id },
      data: {
        currentUsage: { increment: totalTokens },
        requestCount: { increment: 1 },
        successCount: { increment: 1 },
        lastUsedAt: new Date()
      }
    })

    // Log usage
    await db.usageLog.create({
      data: {
        userId,
        modelId: modelInfo.id,
        providerKeyId: key.id,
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

    // Deduct balance
    const userBefore = await db.user.findUnique({
      where: { id: userId },
      select: { balance: true }
    })
    
    if (userBefore) {
      await db.user.update({
        where: { id: userId },
        data: { balance: { decrement: totalCost } }
      })

      await db.transaction.create({
        data: {
          userId,
          type: 'usage',
          amount: -totalCost,
          balanceBefore: userBefore.balance,
          balanceAfter: userBefore.balance - totalCost,
          description: `API usage: ${modelInfo.displayName}`,
          reference: `model:${modelInfo.id}`
        }
      })
    }

    console.log(`Generation complete: ${content.length} chars, $${totalCost.toFixed(6)}`)

  } catch (error) {
    console.error('Generation error:', error)
  }
}
