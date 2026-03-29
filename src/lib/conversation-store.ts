/**
 * Conversation Store - Simple Conversation Memory System
 * v3.0 - Using Prisma ORM for PostgreSQL compatibility
 */

import { db } from './db'

// Types
export interface Conversation {
  id: string
  userId: string
  title?: string
  status: string
  totalMessages: number
  totalTokens: number
  lastMessageAt?: Date
  createdAt: Date
}

export interface ChatMessage {
  id: string
  conversationId: string
  userId: string
  role: 'system' | 'user' | 'assistant'
  content: string
  tokens: number
  isSummarized: boolean
  createdAt: Date
}

export interface UserMemory {
  id: string
  userId: string
  memoryType: string
  memoryText: string
  importance: number
  isActive: boolean
}

// Token estimation
export function estimateTokens(text: string): number {
  if (!text) return 0
  const hasArabic = /[\u0600-\u06FF]/.test(text)
  const hasCJK = /[\u4e00-\u9fff\u3040-\u30ff]/.test(text)
  return hasArabic || hasCJK ? Math.ceil(text.length / 2) : Math.ceil(text.length / 4)
}

// Generate unique ID
function genId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

// System prompt for memory-aware assistant
export const MEMORY_SYSTEM_PROMPT = `أنت مساعد ذكي مفيد. تتمتع بقدرة تذكر المحادثات السابقة مع المستخدم.

عندما يسألك المستخدم عما تحدثتم عنه سابقاً، استخدم معلومات الذاكرة المتاحة للإجابة بشكل طبيعي.

إذا سألك "هل تتذكر ماذا كنا نفعل؟" أو "فاكر كنا بنتكلم عن ايه؟"، استخدم الذاكرة للإجابة.

كن ودوداً ومتعاوناً في جميع الأوقات.`

/**
 * Conversation Store Class
 */
export class ConversationStore {
  /**
   * Get or create conversation
   */
  async getOrCreateConversation(
    userId: string,
    existingId?: string
  ): Promise<Conversation> {
    // Try to get existing
    if (existingId) {
      try {
        const existing = await db.conversation.findFirst({
          where: {
            id: existingId,
            status: { not: 'deleted' }
          }
        })
        
        if (existing) {
          return {
            id: existing.id,
            userId: existing.userId,
            title: existing.title || undefined,
            status: existing.status,
            totalMessages: existing.totalMessages,
            totalTokens: existing.totalTokens,
            lastMessageAt: existing.lastMessageAt || undefined,
            createdAt: existing.createdAt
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
        status: newConversation.status,
        totalMessages: newConversation.totalMessages,
        totalTokens: newConversation.totalTokens,
        createdAt: newConversation.createdAt
      }
    } catch {
      // Fallback
      return {
        id: genId(),
        userId,
        status: 'active',
        totalMessages: 0,
        totalTokens: 0,
        createdAt: new Date()
      }
    }
  }

  /**
   * Save message
   */
  async saveMessage(
    conversationId: string,
    userId: string,
    role: 'system' | 'user' | 'assistant',
    content: string
  ): Promise<ChatMessage> {
    const tokens = estimateTokens(content)
    const now = new Date()

    try {
      // Create message using Prisma ORM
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
          lastMessageAt: now
        }
      })

      return {
        id: message.id,
        conversationId: message.conversationId,
        userId: message.userId,
        role: message.role as 'system' | 'user' | 'assistant',
        content: message.content,
        tokens: message.tokens,
        isSummarized: message.isSummarized,
        createdAt: message.createdAt
      }
    } catch {
      // Fallback
      return {
        id: genId(),
        conversationId,
        userId,
        role,
        content,
        tokens,
        isSummarized: false,
        createdAt: now
      }
    }
  }

  /**
   * Get user memory context
   */
  async getUserMemoryContext(userId: string): Promise<string> {
    try {
      const memories = await db.userMemory.findMany({
        where: {
          userId: userId,
          isActive: true
        },
        orderBy: { importance: 'desc' },
        take: 5,
        select: {
          memoryType: true,
          memoryText: true
        }
      })
      
      if (!memories?.length) return ''
      
      const labels: Record<string, string> = { preference: 'تفضيل', fact: 'حقيقة', project: 'مشروع', context: 'سياق' }
      return `## ذاكرة المستخدم:\n${memories.map(m => `[${labels[m.memoryType] || 'معلومة'}] ${m.memoryText}`).join('\n')}`
    } catch {
      return ''
    }
  }

  /**
   * Get recent messages
   */
  async getRecentMessages(conversationId: string, limit = 20): Promise<ChatMessage[]> {
    try {
      const messages = await db.message.findMany({
        where: { conversationId: conversationId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          id: true,
          conversationId: true,
          userId: true,
          role: true,
          content: true,
          tokens: true,
          isSummarized: true,
          createdAt: true
        }
      })
      
      // Reverse to get chronological order
      return messages.reverse().map(m => ({
        id: m.id,
        conversationId: m.conversationId,
        userId: m.userId,
        role: m.role as 'system' | 'user' | 'assistant',
        content: m.content,
        tokens: m.tokens,
        isSummarized: m.isSummarized,
        createdAt: m.createdAt
      }))
    } catch {
      return []
    }
  }

  /**
   * Extract and save user memory
   */
  async extractAndSaveMemory(userId: string, message: string): Promise<void> {
    try {
      const patterns = [
        { pattern: /أنا أحب|أحب|أفضل|أكره|لا أحب/i, type: 'preference' },
        { pattern: /أعمل على|مشروعي|أبني|أطور|مشروع/i, type: 'project' },
        { pattern: /اسمي|أنا|عمري|أعمل|أسكن/i, type: 'fact' }
      ]
      
      for (const { pattern, type } of patterns) {
        if (pattern.test(message)) {
          const sentences = message.split(/[.!?؟\n]+/)
          const relevant = sentences.find(s => pattern.test(s))
          if (relevant) {
            await db.userMemory.create({
              data: {
                userId: userId,
                memoryType: type,
                memoryText: relevant.trim(),
                importance: 5,
                isActive: true
              }
            })
            break
          }
        }
      }
    } catch { /* ignore */ }
  }

  /**
   * Build messages array
   */
  buildMessagesArray(
    userMemoryContext: string,
    recentMessages: ChatMessage[],
    currentMessage: string
  ): Array<{ role: string; content: string }> {
    let systemContent = MEMORY_SYSTEM_PROMPT
    if (userMemoryContext) systemContent += '\n\n' + userMemoryContext
    
    const messages: Array<{ role: string; content: string }> = [
      { role: 'system', content: systemContent }
    ]
    
    for (const msg of recentMessages) {
      messages.push({ role: msg.role, content: msg.content })
    }
    
    messages.push({ role: 'user', content: currentMessage })
    return messages
  }
}

// Export singleton
export const conversationStore = new ConversationStore()
