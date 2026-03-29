/**
 * Context Builder
 * Builds the conversation context using a layered strategy
 * 
 * Layers:
 * 1. System Prompt
 * 2. User Memory (permanent facts about user)
 * 3. Conversation Summary (if available)
 * 4. Relevant Past Conversations (semantic search)
 * 5. Recent Messages (sliding window)
 * 6. User Message
 * 
 * v2.0 - Using Prisma ORM for PostgreSQL compatibility
 */

import { db } from '../db'
import { estimateTokens, getSafeTokenLimit, estimateMessagesTokens } from './config'
import { findSimilarMessages, findRelevantMemories, isMemoryQuestion, generateEmbedding, storeMessageEmbedding } from './embedding-service'

// System prompt for memory-aware assistant
const BASE_SYSTEM_PROMPT = `أنت مساعد ذكي ومفيد. تتمتع بقدرة تذكر المحادثات السابقة مع المستخدم.

عندما يسألك المستخدم عما تحدثتم عنه سابقاً، استخدم معلومات الذاكرة المتاحة للإجابة بشكل طبيعي.

إذا سألك "هل تتذكر ماذا كنا نفعل؟" أو "فاكر كنا بنتكلم عن ايه؟"، استخدم الذاكرة للإجابة.

كن ودوداً ومتعاوناً في جميع الأوقات. قم بالرد باللغة التي يستخدمها المستخدم.`

export interface ContextLayer {
  name: string
  content: string
  tokens: number
}

export interface BuildContextResult {
  messages: Array<{ role: string; content: string }>
  layers: ContextLayer[]
  totalTokens: number
  safeLimit: number
  withinLimit: boolean
  stats: {
    userMemoryTokens: number
    summaryTokens: number
    relevantMessagesTokens: number
    recentMessagesTokens: number
    messagesIncluded: number
    messagesTotal: number
  }
}

/**
 * Get conversation summary
 */
async function getConversationSummary(conversationId: string): Promise<string | null> {
  try {
    const result = await db.conversationSummary.findUnique({
      where: { conversationId: conversationId },
      select: { summary: true }
    })
    return result?.summary || null
  } catch {
    return null
  }
}

/**
 * Get user memory context
 */
async function getUserMemoryContext(userId: string): Promise<string> {
  try {
    const memories = await db.userMemory.findMany({
      where: {
        userId: userId,
        isActive: true
      },
      orderBy: { importance: 'desc' },
      take: 10,
      select: {
        memoryType: true,
        memoryText: true
      }
    })
    
    if (!memories?.length) return ''
    
    const labels: Record<string, string> = {
      preference: 'تفضيل',
      fact: 'حقيقة',
      project: 'مشروع',
      context: 'سياق'
    }
    
    return memories.map(m => `[${labels[m.memoryType] || 'معلومة'}] ${m.memoryText}`).join('\n')
  } catch {
    return ''
  }
}

/**
 * Get recent messages with sliding window
 */
async function getRecentMessages(
  conversationId: string,
  maxTokens: number
): Promise<Array<{ role: string; content: string; tokens: number }>> {
  try {
    const messages = await db.message.findMany({
      where: { conversationId: conversationId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        role: true,
        content: true,
        createdAt: true
      }
    })
    
    if (!messages?.length) return []
    
    // Reverse to chronological order
    messages.reverse()
    
    // Apply sliding window based on tokens
    const result: Array<{ role: string; content: string; tokens: number }> = []
    let totalTokens = 0
    
    // Start from the most recent and work backwards
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i]
      const tokens = estimateTokens(msg.content) + 4 // +4 for message overhead
      
      if (totalTokens + tokens <= maxTokens) {
        result.unshift({
          role: msg.role,
          content: msg.content,
          tokens
        })
        totalTokens += tokens
      } else {
        break
      }
    }
    
    return result
  } catch {
    return []
  }
}

/**
 * Get relevant messages from past conversations
 */
async function getRelevantPastMessages(
  query: string,
  userId: string,
  currentConversationId: string,
  maxTokens: number
): Promise<Array<{ role: string; content: string; tokens: number; source: string }>> {
  // Check if this is a memory-related question
  const shouldSearchMemory = isMemoryQuestion(query)
  
  if (!shouldSearchMemory) {
    return []
  }
  
  try {
    const similarMessages = await findSimilarMessages(query, userId, {
      limit: 10,
      threshold: 0.4,
      excludeConversationId: currentConversationId
    })
    
    const result: Array<{ role: string; content: string; tokens: number; source: string }> = []
    let totalTokens = 0
    
    for (const sim of similarMessages) {
      const tokens = estimateTokens(sim.content) + 4
      
      if (totalTokens + tokens <= maxTokens) {
        result.push({
          role: 'user',
          content: `[محادثة سابقة] ${sim.content}`,
          tokens,
          source: sim.conversationId
        })
        totalTokens += tokens
      }
    }
    
    return result
  } catch {
    return []
  }
}

/**
 * Build the complete context for the AI model
 */
export async function buildContext(
  params: {
    userId: string
    conversationId: string
    currentMessage: string
    modelName: string
    customSystemPrompt?: string
  }
): Promise<BuildContextResult> {
  const { userId, conversationId, currentMessage, modelName, customSystemPrompt } = params
  
  const safeLimit = getSafeTokenLimit(modelName)
  const layers: ContextLayer[] = []
  const stats = {
    userMemoryTokens: 0,
    summaryTokens: 0,
    relevantMessagesTokens: 0,
    recentMessagesTokens: 0,
    messagesIncluded: 0,
    messagesTotal: 0
  }
  
  // Reserve tokens for the current message and response
  const currentMsgTokens = estimateTokens(currentMessage) + 4
  const responseReserve = 2000 // Reserve for AI response
  const availableTokens = safeLimit - currentMsgTokens - responseReserve
  
  // Layer 1: System Prompt
  const systemPrompt = customSystemPrompt || BASE_SYSTEM_PROMPT
  const systemTokens = estimateTokens(systemPrompt) + 4
  layers.push({ name: 'System Prompt', content: systemPrompt, tokens: systemTokens })
  
  let usedTokens = systemTokens + currentMsgTokens
  
  // Layer 2: User Memory
  const userMemoryContent = await getUserMemoryContext(userId)
  let userMemoryLayer: ContextLayer | null = null
  if (userMemoryContent) {
    const tokens = estimateTokens(userMemoryContent) + 20
    if (usedTokens + tokens < availableTokens) {
      userMemoryLayer = { name: 'User Memory', content: userMemoryContent, tokens }
      layers.push(userMemoryLayer)
      usedTokens += tokens
      stats.userMemoryTokens = tokens
    }
  }
  
  // Layer 3: Conversation Summary
  const summaryContent = await getConversationSummary(conversationId)
  let summaryLayer: ContextLayer | null = null
  if (summaryContent) {
    const tokens = estimateTokens(summaryContent) + 20
    if (usedTokens + tokens < availableTokens) {
      summaryLayer = { name: 'Summary', content: summaryContent, tokens }
      layers.push(summaryLayer)
      usedTokens += tokens
      stats.summaryTokens = tokens
    }
  }
  
  // Layer 4: Relevant Past Conversations (only for memory questions)
  const relevantMessages = await getRelevantPastMessages(
    currentMessage,
    userId,
    conversationId,
    Math.min(availableTokens * 0.2, 1000) // Max 20% of available tokens
  )
  let relevantLayer: ContextLayer | null = null
  if (relevantMessages.length > 0) {
    const content = relevantMessages.map(m => m.content).join('\n')
    const tokens = relevantMessages.reduce((sum, m) => sum + m.tokens, 0)
    if (usedTokens + tokens < availableTokens) {
      relevantLayer = { name: 'Relevant Past', content, tokens }
      layers.push(relevantLayer)
      usedTokens += tokens
      stats.relevantMessagesTokens = tokens
    }
  }
  
  // Layer 5: Recent Messages (sliding window)
  const remainingTokens = availableTokens - usedTokens
  const recentMessages = await getRecentMessages(conversationId, remainingTokens)
  stats.messagesTotal = recentMessages.length
  
  // Build final messages array
  const finalMessages: Array<{ role: string; content: string }> = []
  
  // Build system message with all context
  let systemContent = systemPrompt
  
  if (userMemoryLayer) {
    systemContent += `\n\n## معلومات عن المستخدم:\n${userMemoryContent}`
  }
  
  if (summaryLayer) {
    systemContent += `\n\n## ملخص المحادثة السابقة:\n${summaryContent}`
  }
  
  if (relevantLayer) {
    systemContent += `\n\n## رسائل ذات صلة من محادثات سابقة:\n${relevantLayer.content}`
  }
  
  finalMessages.push({ role: 'system', content: systemContent })
  
  // Add recent messages
  for (const msg of recentMessages) {
    finalMessages.push({ role: msg.role, content: msg.content })
    stats.recentMessagesTokens += msg.tokens
  }
  
  stats.messagesIncluded = recentMessages.length
  
  // Add current message
  finalMessages.push({ role: 'user', content: currentMessage })
  
  const totalTokens = estimateMessagesTokens(finalMessages)
  
  return {
    messages: finalMessages,
    layers,
    totalTokens,
    safeLimit,
    withinLimit: totalTokens <= safeLimit,
    stats
  }
}

/**
 * Save a message and generate its embedding
 */
export async function saveMessageWithEmbedding(
  conversationId: string,
  userId: string,
  role: 'system' | 'user' | 'assistant',
  content: string
): Promise<string> {
  const tokens = estimateTokens(content)
  
  try {
    // Save message using Prisma ORM
    const message = await db.message.create({
      data: {
        conversationId,
        userId,
        role,
        content,
        tokens,
        isSummarized: false
      }
    })
    
    // Update conversation stats using Prisma ORM
    await db.conversation.update({
      where: { id: conversationId },
      data: {
        totalMessages: { increment: 1 },
        totalTokens: { increment: tokens },
        lastMessageAt: new Date()
      }
    })
    
    // Generate embedding asynchronously (don't wait)
    storeMessageEmbedding(message.id, content).catch(console.error)
    
    return message.id
  } catch (error) {
    console.error('Failed to save message:', error)
    // Return a fallback ID
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}

/**
 * Get or create conversation
 */
export async function getOrCreateConversation(
  userId: string,
  existingId?: string
): Promise<{ id: string; userId: string; title?: string; status: string }> {
  // Try to get existing
  if (existingId) {
    try {
      const existing = await db.conversation.findFirst({
        where: {
          id: existingId,
          status: { not: 'deleted' }
        },
        select: {
          id: true,
          userId: true,
          title: true,
          status: true
        }
      })
      
      if (existing) {
        return {
          id: existing.id,
          userId: existing.userId,
          title: existing.title || undefined,
          status: existing.status
        }
      }
    } catch { /* ignore */ }
  }
  
  // Create new using Prisma ORM
  try {
    const newConversation = await db.conversation.create({
      data: {
        userId: userId,
        status: 'active',
        totalMessages: 0,
        totalTokens: 0
      }
    })
    
    return {
      id: newConversation.id,
      userId: newConversation.userId,
      status: newConversation.status
    }
  } catch {
    // Fallback
    const id = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    return { id, userId, status: 'active' }
  }
}

export const contextBuilder = {
  buildContext,
  saveMessageWithEmbedding,
  getOrCreateConversation
}
