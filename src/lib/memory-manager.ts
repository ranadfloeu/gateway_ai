/**
 * MemoryManager - Comprehensive Memory System for AI Gateway Chat Platform
 * Task ID: 2
 * 
 * Features:
 * - Token Management with model-specific limits
 * - Context Building with multiple memory layers
 * - Auto-Summarization for long conversations
 * - Semantic Search (text-based for SQLite)
 * - User Memory extraction and management
 */

import { db } from './db'
import ZAI from 'z-ai-web-dev-sdk'

// ==================== Types ====================

export interface ModelLimits {
  contextWindow: number
  maxOutput: number
  safeThreshold: number
}

export interface ContextResult {
  systemPrompt: string
  userMemory: string
  conversationSummary: string
  relevantMessages: Array<{ role: string; content: string }>
  recentMessages: Array<{ role: string; content: string }>
  currentMessage: string
  totalTokens: number
}

export interface UserMemory {
  id: string
  userId: string
  memoryType: 'preference' | 'fact' | 'project' | 'context'
  memoryText: string
  importance: number
  sourceConversationId?: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface Message {
  id: string
  conversationId: string
  userId: string
  role: 'system' | 'user' | 'assistant'
  content: string
  tokens: number
  isSummarized: boolean
  createdAt: Date
}

export interface Conversation {
  id: string
  userId: string
  title?: string
  status: string
  totalMessages: number
  totalTokens: number
  lastMessageAt?: Date
  createdAt: Date
  updatedAt: Date
}

export interface ConversationSummary {
  id: string
  conversationId: string
  summary: string
  keyPoints?: string[]
  tokenCount: number
  messageRange?: string
  createdAt: Date
  updatedAt: Date
}

// ==================== Model Token Limits Configuration ====================

export const MODEL_LIMITS: Record<string, ModelLimits> = {
  'deepseek-ai/deepseek-v3.1-terminus': { contextWindow: 163840, maxOutput: 8000, safeThreshold: 0.75 },
  'MiniMaxAI/MiniMax-M2.5': { contextWindow: 128000, maxOutput: 8000, safeThreshold: 0.75 },
  'moonshotai/Kimi-K2.5': { contextWindow: 128000, maxOutput: 8000, safeThreshold: 0.75 },
  'zai-org/GLM-5': { contextWindow: 128000, maxOutput: 8000, safeThreshold: 0.75 },
  'openai-gpt-oss-120b': { contextWindow: 128000, maxOutput: 8000, safeThreshold: 0.75 },
  'openai-gpt-oss-20b': { contextWindow: 128000, maxOutput: 8000, safeThreshold: 0.75 },
  // Default fallback for unknown models
  'default': { contextWindow: 32000, maxOutput: 4096, safeThreshold: 0.7 }
}

// ==================== Memory Limits Constants ====================

const MEMORY_LIMITS = {
  SYSTEM_PROMPT_TOKENS: 500,
  USER_MEMORY_TOKENS: 300,
  CONVERSATION_SUMMARY_TOKENS: 500,
  RELEVANT_MESSAGES_TOKENS: 1000,
  SUMMARIZATION_THRESHOLD: 0.7, // 70% of safe limit
  MIN_MESSAGES_TO_SUMMARIZE: 10
}

// ==================== System Prompts ====================

export const MEMORY_SYSTEM_PROMPT = `أنت مساعد ذكي مزود بنظام ذاكرة متقدم.

## قدراتك:
- تتذكر المحادثات السابقة مع المستخدم
- تستطيع استرجاع معلومات من محادثات قديمة
- تحفظ معلومات مهمة عن المستخدم وتفضيلاته

## عند السؤال عن الماضي:
- إذا سألك "هل تتذكر؟" أو "فاكر كنا بنتكلم عن ايه؟"
- استخدم الذاكرة المتاحة للإجابة بشكل طبيعي
- كن محدداً واذكر التفاصيل المتاحة

## قواعد:
- لا تخترع معلومات غير موجودة في الذاكرة
- إذا لم تجد معلومة، قل أنك لا تتذكرها بوضوح
- كن ودوداً ومتعاوناً دائماً`

export const SUMMARIZATION_PROMPT = `You are a conversation summarizer. Create a concise summary of the following conversation that captures:
1. Main topics discussed
2. Key decisions or conclusions
3. Important facts about the user
4. Any pending tasks or follow-ups

Keep the summary under 500 tokens. Focus on information that would be useful for future conversations.`

export const MEMORY_EXTRACTION_PROMPT = `Analyze the following conversation and extract important information about the user. 
Return a JSON array of memories, each with:
- type: "preference" (likes/dislikes), "fact" (personal info), "project" (work/projects), or "context" (situation)
- text: the extracted information in a clear, concise form
- importance: 1-10 score

Only extract genuinely useful information. Ignore greetings and small talk.
Return empty array if nothing important is found.`

// ==================== Helper Functions ====================

/**
 * Generate unique ID
 */
function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Detect if text contains Arabic
 */
function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text)
}

/**
 * Detect if text contains CJK characters
 */
function containsCJK(text: string): boolean {
  return /[\u4e00-\u9fff\u3040-\u30ff]/.test(text)
}

// ==================== MemoryManager Class ====================

export class MemoryManager {
  private initialized = false
  private zai: Awaited<ReturnType<typeof ZAI.create>> | null = null

  /**
   * Initialize the ZAI SDK
   */
  private async initZAI(): Promise<void> {
    if (!this.initialized) {
      this.zai = await ZAI.create()
      this.initialized = true
    }
  }

  // ==================== Token Management ====================

  /**
   * Estimate token count for text
   * Arabic/CJK: ~2 chars/token, English: ~4 chars/token
   */
  countTokens(text: string): number {
    if (!text) return 0
    
    const hasArabic = containsArabic(text)
    const hasCJK = containsCJK(text)
    
    if (hasArabic || hasCJK) {
      return Math.ceil(text.length / 2)
    }
    return Math.ceil(text.length / 4)
  }

  /**
   * Get model limits configuration
   */
  getModelLimits(modelName: string): ModelLimits {
    return MODEL_LIMITS[modelName] || MODEL_LIMITS['default']
  }

  /**
   * Get maximum safe context tokens for a model
   */
  getMaxContextTokens(modelName: string): number {
    const limits = this.getModelLimits(modelName)
    return Math.floor(limits.contextWindow * limits.safeThreshold) - limits.maxOutput
  }

  // ==================== Context Building ====================

  /**
   * Build complete context for a conversation
   */
  async buildContext(params: {
    userId: string
    conversationId: string
    modelName: string
    currentMessage: string
  }): Promise<ContextResult> {
    const { userId, conversationId, modelName, currentMessage } = params
    const maxTokens = this.getMaxContextTokens(modelName)
    const currentMessageTokens = this.countTokens(currentMessage)
    
    let totalTokens = 0
    const result: ContextResult = {
      systemPrompt: '',
      userMemory: '',
      conversationSummary: '',
      relevantMessages: [],
      recentMessages: [],
      currentMessage,
      totalTokens: 0
    }

    try {
      // Layer 1: System Prompt (~500 tokens)
      result.systemPrompt = MEMORY_SYSTEM_PROMPT
      totalTokens += MEMORY_LIMITS.SYSTEM_PROMPT_TOKENS

      // Layer 2: User Memory (~300 tokens max)
      const userMemory = await this.getUserMemoryContext(userId, MEMORY_LIMITS.USER_MEMORY_TOKENS)
      if (userMemory) {
        result.userMemory = userMemory
        totalTokens += this.countTokens(userMemory)
      }

      // Layer 3: Conversation Summary (~500 tokens max)
      const summary = await this.getConversationSummary(conversationId)
      if (summary) {
        result.conversationSummary = summary
        totalTokens += this.countTokens(summary)
      }

      // Layer 4: Relevant Messages (~1000 tokens max)
      const remainingForMessages = maxTokens - totalTokens - currentMessageTokens - 500 // buffer
      if (remainingForMessages > MEMORY_LIMITS.RELEVANT_MESSAGES_TOKENS) {
        const relevantMsgs = await this.searchRelevantMessages(
          userId,
          currentMessage,
          MEMORY_LIMITS.RELEVANT_MESSAGES_TOKENS
        )
        result.relevantMessages = relevantMsgs
        totalTokens += relevantMsgs.reduce((sum, m) => sum + this.countTokens(m.content), 0)
      }

      // Layer 5: Recent Messages (remaining tokens)
      const remainingForRecent = maxTokens - totalTokens - currentMessageTokens - 200 // buffer
      if (remainingForRecent > 0) {
        const recentMsgs = await this.getRecentMessagesForContext(
          conversationId,
          remainingForRecent
        )
        result.recentMessages = recentMsgs
        totalTokens += recentMsgs.reduce((sum, m) => sum + this.countTokens(m.content), 0)
      }

      // Add current message tokens
      totalTokens += currentMessageTokens
      result.totalTokens = totalTokens

      console.log(`[MemoryManager] Context built: ${totalTokens} tokens for model ${modelName}`)

    } catch (error) {
      console.error('[MemoryManager] Error building context:', error)
    }

    return result
  }

  /**
   * Get user memory context string
   */
  private async getUserMemoryContext(userId: string, maxTokens: number): Promise<string> {
    try {
      const memories = await db.userMemory.findMany({
        where: {
          userId,
          isActive: true
        },
        orderBy: [
          { importance: 'desc' },
          { updatedAt: 'desc' }
        ],
        take: 10
      })

      if (!memories?.length) return ''

      const labels: Record<string, string> = {
        preference: 'تفضيل',
        fact: 'حقيقة',
        project: 'مشروع',
        context: 'سياق'
      }

      const lines: string[] = ['## ذاكرة المستخدم:']
      let currentTokens = this.countTokens(lines[0])

      for (const memory of memories) {
        const line = `[${labels[memory.memoryType] || 'معلومة'}] ${memory.memoryText}`
        const lineTokens = this.countTokens(line)
        
        if (currentTokens + lineTokens > maxTokens) break
        
        lines.push(line)
        currentTokens += lineTokens
      }

      return lines.length > 1 ? lines.join('\n') : ''
    } catch (error) {
      console.error('[MemoryManager] Error getting user memory:', error)
      return ''
    }
  }

  /**
   * Get conversation summary
   */
  private async getConversationSummary(conversationId: string): Promise<string> {
    try {
      const summary = await db.conversationSummary.findUnique({
        where: { conversationId }
      })

      if (!summary) return ''

      return `## ملخص المحادثة السابقة:\n${summary.summary}`
    } catch (error) {
      console.error('[MemoryManager] Error getting conversation summary:', error)
      return ''
    }
  }

  /**
   * Get recent messages for context with token limit
   */
  private async getRecentMessagesForContext(
    conversationId: string,
    maxTokens: number
  ): Promise<Array<{ role: string; content: string }>> {
    try {
      const messages = await db.message.findMany({
        where: {
          conversationId,
          isSummarized: false,
          role: { in: ['user', 'assistant'] }
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      })

      const result: Array<{ role: string; content: string }> = []
      let currentTokens = 0

      // Reverse to get chronological order
      for (const msg of messages.reverse()) {
        const msgTokens = this.countTokens(msg.content)
        if (currentTokens + msgTokens > maxTokens) break
        
        result.push({ role: msg.role, content: msg.content })
        currentTokens += msgTokens
      }

      return result
    } catch (error) {
      console.error('[MemoryManager] Error getting recent messages:', error)
      return []
    }
  }

  // ==================== Auto-Summarization ====================

  /**
   * Check and summarize old messages if needed
   */
  async checkAndSummarize(conversationId: string, modelName: string): Promise<void> {
    try {
      const maxTokens = this.getMaxContextTokens(modelName)
      const threshold = Math.floor(maxTokens * MEMORY_LIMITS.SUMMARIZATION_THRESHOLD)

      // Get conversation token count
      const conversation = await db.conversation.findUnique({
        where: { id: conversationId },
        select: { totalTokens: true, totalMessages: true }
      })

      if (!conversation || conversation.totalMessages < MEMORY_LIMITS.MIN_MESSAGES_TO_SUMMARIZE) {
        return
      }

      if (conversation.totalTokens < threshold) {
        return
      }

      console.log(`[MemoryManager] Starting summarization for conversation ${conversationId}`)

      // Get unsummarized messages
      const messages = await db.message.findMany({
        where: {
          conversationId,
          isSummarized: false,
          role: { in: ['user', 'assistant'] }
        },
        orderBy: { createdAt: 'asc' },
        take: 20 // Summarize in batches
      })

      if (messages.length < MEMORY_LIMITS.MIN_MESSAGES_TO_SUMMARIZE) {
        return
      }

      // Create summary using LLM
      const summary = await this.createSummary(messages)
      
      if (!summary) return

      // Determine message range
      const firstMsgId = messages[0].id
      const lastMsgId = messages[messages.length - 1].id
      const messageRange = `${firstMsgId}:${lastMsgId}`

      // Save summary
      const existingSummary = await db.conversationSummary.findUnique({
        where: { conversationId }
      })

      const summaryTokens = this.countTokens(summary)

      if (existingSummary) {
        // Append to existing summary
        await db.conversationSummary.update({
          where: { conversationId },
          data: {
            summary: `${existingSummary.summary}\n\n${summary}`,
            tokenCount: existingSummary.tokenCount + summaryTokens,
            messageRange,
            updatedAt: new Date()
          }
        })
      } else {
        // Create new summary
        await db.conversationSummary.create({
          data: {
            id: generateId(),
            conversationId,
            summary,
            tokenCount: summaryTokens,
            messageRange
          }
        })
      }

      // Mark messages as summarized
      await db.message.updateMany({
        where: {
          id: { in: messages.map(m => m.id) }
        },
        data: { isSummarized: true }
      })

      console.log(`[MemoryManager] Summarized ${messages.length} messages`)

    } catch (error) {
      console.error('[MemoryManager] Error in checkAndSummarize:', error)
    }
  }

  /**
   * Create summary using LLM
   */
  private async createSummary(messages: Message[]): Promise<string | null> {
    try {
      await this.initZAI()
      
      if (!this.zai) {
        console.error('[MemoryManager] ZAI not initialized')
        return null
      }

      const conversationText = messages
        .map(m => `${m.role.toUpperCase()}: ${m.content}`)
        .join('\n\n')

      const completion = await this.zai.chat.completions.create({
        messages: [
          { role: 'system', content: SUMMARIZATION_PROMPT },
          { role: 'user', content: conversationText }
        ],
        temperature: 0.3,
        max_tokens: 500
      })

      return completion.choices[0]?.message?.content || null
    } catch (error) {
      console.error('[MemoryManager] Error creating summary:', error)
      return null
    }
  }

  // ==================== Semantic Search (Text-based for SQLite) ====================

  /**
   * Search for relevant messages using text matching
   * Note: This is a simplified version for SQLite without native vector search
   */
  async searchRelevantMessages(
    userId: string,
    query: string,
    maxTokens: number
  ): Promise<Array<{ role: string; content: string }>> {
    try {
      // Extract keywords from query
      const keywords = query
        .toLowerCase()
        .replace(/[^\w\s\u0600-\u06FF]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 2)
        .slice(0, 5) // Limit keywords

      if (keywords.length === 0) return []

      // Build LIKE conditions for each keyword
      const conditions = keywords.map(kw => `content LIKE '%${kw}%'`).join(' OR ')
      
      // Search in messages from user's conversations
      const messages = await db.$queryRaw<Array<{
        id: string
        role: string
        content: string
        tokens: number
        createdAt: string
      }>>`
        SELECT m.id, m.role, m.content, m.tokens, m.createdAt
        FROM messages m
        JOIN conversations c ON m.conversationId = c.id
        WHERE c.userId = ${userId}
          AND m.role IN ('user', 'assistant')
          AND (${conditions})
        ORDER BY m.createdAt DESC
        LIMIT 20
      `

      if (!messages?.length) return []

      const result: Array<{ role: string; content: string }> = []
      let currentTokens = 0

      for (const msg of messages) {
        if (currentTokens + (msg.tokens || this.countTokens(msg.content)) > maxTokens) break
        result.push({ role: msg.role, content: msg.content })
        currentTokens += msg.tokens || this.countTokens(msg.content)
      }

      return result
    } catch (error) {
      console.error('[MemoryManager] Error searching relevant messages:', error)
      return []
    }
  }

  // ==================== User Memory Management ====================

  /**
   * Get all user memories
   */
  async getUserMemory(userId: string): Promise<UserMemory[]> {
    try {
      const memories = await db.userMemory.findMany({
        where: {
          userId,
          isActive: true
        },
        orderBy: [
          { importance: 'desc' },
          { updatedAt: 'desc' }
        ]
      })

      return memories.map(m => ({
        id: m.id,
        userId: m.userId,
        memoryType: m.memoryType as UserMemory['memoryType'],
        memoryText: m.memoryText,
        importance: m.importance,
        sourceConversationId: m.sourceConversationId || undefined,
        isActive: m.isActive,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt
      }))
    } catch (error) {
      console.error('[MemoryManager] Error getting user memories:', error)
      return []
    }
  }

  /**
   * Add a new user memory
   */
  async addUserMemory(
    userId: string,
    memoryText: string,
    memoryType: 'preference' | 'fact' | 'project' | 'context',
    sourceConversationId?: string
  ): Promise<void> {
    try {
      // Check for duplicates
      const existing = await db.userMemory.findFirst({
        where: {
          userId,
          memoryText: { contains: memoryText.substring(0, 50) }
        }
      })

      if (existing) {
        console.log('[MemoryManager] Similar memory already exists, skipping')
        return
      }

      await db.userMemory.create({
        data: {
          id: generateId(),
          userId,
          memoryType,
          memoryText,
          importance: 5,
          sourceConversationId,
          isActive: true
        }
      })

      console.log(`[MemoryManager] Added user memory: ${memoryType}`)
    } catch (error) {
      console.error('[MemoryManager] Error adding user memory:', error)
    }
  }

  /**
   * Extract and save memories from conversation using LLM
   */
  async extractAndSaveMemories(
    userId: string,
    conversationId: string,
    messages: Array<{ role: string; content: string }>
  ): Promise<void> {
    try {
      await this.initZAI()
      
      if (!this.zai) {
        console.error('[MemoryManager] ZAI not initialized')
        return
      }

      // Build conversation text
      const conversationText = messages
        .filter(m => m.role !== 'system')
        .map(m => `${m.role.toUpperCase()}: ${m.content}`)
        .join('\n\n')

      // Skip if conversation is too short
      if (this.countTokens(conversationText) < 100) {
        return
      }

      // Use LLM to extract memories
      const completion = await this.zai.chat.completions.create({
        messages: [
          { role: 'system', content: MEMORY_EXTRACTION_PROMPT },
          { role: 'user', content: conversationText }
        ],
        temperature: 0.3,
        max_tokens: 500
      })

      const responseText = completion.choices[0]?.message?.content
      
      if (!responseText) return

      // Parse JSON response
      try {
        const memories = JSON.parse(responseText)
        
        if (!Array.isArray(memories)) return

        for (const memory of memories) {
          if (memory.type && memory.text && memory.importance >= 5) {
            await this.addUserMemory(
              userId,
              memory.text,
              memory.type,
              conversationId
            )
          }
        }

        console.log(`[MemoryManager] Extracted ${memories.length} potential memories`)
      } catch {
        // JSON parsing failed, try regex extraction
        const typePattern = /"type":\s*"(preference|fact|project|context)"/g
        const textPattern = /"text":\s*"([^"]+)"/g
        
        const types = [...responseText.matchAll(typePattern)]
        const texts = [...responseText.matchAll(textPattern)]
        
        for (let i = 0; i < Math.min(types.length, texts.length); i++) {
          const type = types[i][1] as 'preference' | 'fact' | 'project' | 'context'
          const text = texts[i][1]
          
          if (type && text) {
            await this.addUserMemory(userId, text, type, conversationId)
          }
        }
      }

    } catch (error) {
      console.error('[MemoryManager] Error extracting memories:', error)
    }
  }

  // ==================== Conversation Management ====================

  /**
   * Create a new conversation
   */
  async createConversation(userId: string, title?: string): Promise<Conversation> {
    try {
      const conversation = await db.conversation.create({
        data: {
          id: generateId(),
          userId,
          title: title || 'محادثة جديدة',
          status: 'active',
          totalMessages: 0,
          totalTokens: 0
        }
      })

      return {
        id: conversation.id,
        userId: conversation.userId,
        title: conversation.title || undefined,
        status: conversation.status,
        totalMessages: conversation.totalMessages,
        totalTokens: conversation.totalTokens,
        lastMessageAt: conversation.lastMessageAt || undefined,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt
      }
    } catch (error) {
      console.error('[MemoryManager] Error creating conversation:', error)
      throw error
    }
  }

  /**
   * Get conversation history
   */
  async getConversationHistory(
    conversationId: string,
    limit: number = 50
  ): Promise<Message[]> {
    try {
      const messages = await db.message.findMany({
        where: {
          conversationId,
          role: { in: ['user', 'assistant'] }
        },
        orderBy: { createdAt: 'desc' },
        take: limit
      })

      return messages.reverse().map(m => ({
        id: m.id,
        conversationId: m.conversationId,
        userId: m.userId,
        role: m.role as Message['role'],
        content: m.content,
        tokens: m.tokens,
        isSummarized: m.isSummarized,
        createdAt: m.createdAt
      }))
    } catch (error) {
      console.error('[MemoryManager] Error getting conversation history:', error)
      return []
    }
  }

  /**
   * Save a message to the database
   */
  async saveMessage(
    conversationId: string,
    userId: string,
    role: 'system' | 'user' | 'assistant',
    content: string,
    tokens?: number
  ): Promise<Message> {
    try {
      const tokenCount = tokens || this.countTokens(content)
      
      const message = await db.message.create({
        data: {
          id: generateId(),
          conversationId,
          userId,
          role,
          content,
          tokens: tokenCount,
          isSummarized: false
        }
      })

      // Update conversation stats
      await db.conversation.update({
        where: { id: conversationId },
        data: {
          totalMessages: { increment: 1 },
          totalTokens: { increment: tokenCount },
          lastMessageAt: new Date()
        }
      })

      return {
        id: message.id,
        conversationId: message.conversationId,
        userId: message.userId,
        role: message.role as Message['role'],
        content: message.content,
        tokens: message.tokens,
        isSummarized: message.isSummarized,
        createdAt: message.createdAt
      }
    } catch (error) {
      console.error('[MemoryManager] Error saving message:', error)
      throw error
    }
  }

  /**
   * Get all conversations for a user
   */
  async getUserConversations(userId: string, limit: number = 20, offset: number = 0): Promise<Conversation[]> {
    try {
      const conversations = await db.conversation.findMany({
        where: {
          userId,
          status: { not: 'deleted' }
        },
        orderBy: { lastMessageAt: 'desc' },
        skip: offset,
        take: limit
      })

      return conversations.map(c => ({
        id: c.id,
        userId: c.userId,
        title: c.title || undefined,
        status: c.status,
        totalMessages: c.totalMessages,
        totalTokens: c.totalTokens,
        lastMessageAt: c.lastMessageAt || undefined,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt
      }))
    } catch (error) {
      console.error('[MemoryManager] Error getting user conversations:', error)
      return []
    }
  }

  /**
   * Get or create a conversation for a user
   */
  async getOrCreateConversation(userId: string, title?: string): Promise<Conversation> {
    try {
      // Get the most recent active conversation
      const recentConv = await db.conversation.findFirst({
        where: {
          userId,
          status: 'active'
        },
        orderBy: { lastMessageAt: 'desc' }
      })

      if (recentConv) {
        return {
          id: recentConv.id,
          userId: recentConv.userId,
          title: recentConv.title || undefined,
          status: recentConv.status,
          totalMessages: recentConv.totalMessages,
          totalTokens: recentConv.totalTokens,
          lastMessageAt: recentConv.lastMessageAt || undefined,
          createdAt: recentConv.createdAt,
          updatedAt: recentConv.updatedAt
        }
      }

      // Create new conversation
      return await this.createConversation(userId, title)
    } catch (error) {
      console.error('[MemoryManager] Error in getOrCreateConversation:', error)
      throw error
    }
  }

  /**
   * Get conversation messages (alias for getConversationHistory)
   */
  async getConversationMessages(conversationId: string, limit: number = 50): Promise<Message[]> {
    return this.getConversationHistory(conversationId, limit)
  }

  /**
   * Delete a conversation
   */
  async deleteConversation(conversationId: string, userId: string): Promise<boolean> {
    try {
      // Verify ownership
      const conversation = await db.conversation.findFirst({
        where: { id: conversationId, userId }
      })

      if (!conversation) return false

      // Soft delete
      await db.conversation.update({
        where: { id: conversationId },
        data: { status: 'deleted' }
      })

      return true
    } catch (error) {
      console.error('[MemoryManager] Error deleting conversation:', error)
      return false
    }
  }

  /**
   * Build messages array for API from context result
   */
  buildMessagesArray(context: ContextResult): Array<{ role: string; content: string }> {
    const messages: Array<{ role: string; content: string }> = []

    // System prompt
    let systemContent = context.systemPrompt
    if (context.userMemory) {
      systemContent += '\n\n' + context.userMemory
    }
    if (context.conversationSummary) {
      systemContent += '\n\n' + context.conversationSummary
    }
    messages.push({ role: 'system', content: systemContent })

    // Relevant messages (from other conversations)
    if (context.relevantMessages.length > 0) {
      messages.push({
        role: 'system',
        content: `## رسائل ذات صلة من محادثات سابقة:\n${context.relevantMessages
          .map(m => `${m.role === 'user' ? 'المستخدم' : 'المساعد'}: ${m.content}`)
          .join('\n')}`
      })
    }

    // Recent messages from current conversation
    for (const msg of context.recentMessages) {
      messages.push({ role: msg.role, content: msg.content })
    }

    // Current message
    messages.push({ role: 'user', content: context.currentMessage })

    return messages
  }

  /**
   * Process a complete chat turn with memory
   */
  async processChatTurn(params: {
    userId: string
    conversationId: string
    modelName: string
    userMessage: string
    assistantResponse: string
  }): Promise<void> {
    const { userId, conversationId, modelName, userMessage, assistantResponse } = params

    try {
      // Save user message
      await this.saveMessage(conversationId, userId, 'user', userMessage)

      // Save assistant response
      await this.saveMessage(conversationId, userId, 'assistant', assistantResponse)

      // Check and summarize if needed
      await this.checkAndSummarize(conversationId, modelName)

      // Extract memories periodically (every 5 messages)
      const conversation = await db.conversation.findUnique({
        where: { id: conversationId },
        select: { totalMessages: true }
      })

      if (conversation && conversation.totalMessages % 5 === 0) {
        const recentMessages = await this.getConversationHistory(conversationId, 10)
        await this.extractAndSaveMemories(
          userId,
          conversationId,
          recentMessages.map(m => ({ role: m.role, content: m.content }))
        )
      }

    } catch (error) {
      console.error('[MemoryManager] Error processing chat turn:', error)
    }
  }
}

// Export singleton instance
export const memoryManager = new MemoryManager()

// Export helper functions for convenience
export const saveMessage = memoryManager.saveMessage.bind(memoryManager)
export const createConversation = memoryManager.createConversation.bind(memoryManager)
export const getConversationHistory = memoryManager.getConversationHistory.bind(memoryManager)
