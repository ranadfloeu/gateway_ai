/**
 * Memory Manager Service
 * Main service that coordinates all memory system components
 * 
 * This is the primary interface for the conversation memory system.
 * v2.0 - Using Prisma ORM for PostgreSQL compatibility
 */

import { buildContext, saveMessageWithEmbedding, getOrCreateConversation } from './context-builder'
import { summarizeConversation, needsSummarization } from './summarizer'
import { processMessageForMemory, getUserMemories, deleteUserMemory, clearUserMemories } from './user-memory'
import { findSimilarMessages, isMemoryQuestion } from './embedding-service'
import { estimateTokens, getSafeTokenLimit, getSafeTokenLimit as getTokenLimit } from './config'
import { db } from '../db'

export interface MemoryManagerResult {
  conversationId: string
  messages: Array<{ role: string; content: string }>
  stats: {
    contextTokens: number
    safeLimit: number
    withinLimit: boolean
    memoryCount: number
    summaryUsed: boolean
    relevantMessagesFound: number
  }
}

export interface SaveMessageResult {
  messageId: string
  conversationId: string
  tokens: number
  memoriesExtracted: number
  needsSummarization: boolean
}

/**
 * Memory Manager Class
 */
export class MemoryManager {
  /**
   * Initialize conversation context
   * Creates or loads a conversation and builds the context
   */
  async initializeContext(params: {
    userId: string
    conversationId?: string
    currentMessage: string
    modelName: string
    customSystemPrompt?: string
  }): Promise<MemoryManagerResult> {
    const { userId, conversationId, currentMessage, modelName, customSystemPrompt } = params
    
    // Get or create conversation
    const conversation = await getOrCreateConversation(userId, conversationId)
    
    // Build context with all layers
    const contextResult = await buildContext({
      userId,
      conversationId: conversation.id,
      currentMessage,
      modelName,
      customSystemPrompt
    })
    
    // Get user memory count
    const memories = await getUserMemories(userId, 100)
    
    // Check if summary was used
    const summaryUsed = contextResult.layers.some(l => l.name === 'Summary')
    
    // Count relevant messages
    const relevantLayer = contextResult.layers.find(l => l.name === 'Relevant Past')
    
    return {
      conversationId: conversation.id,
      messages: contextResult.messages,
      stats: {
        contextTokens: contextResult.totalTokens,
        safeLimit: contextResult.safeLimit,
        withinLimit: contextResult.withinLimit,
        memoryCount: memories.length,
        summaryUsed,
        relevantMessagesFound: relevantLayer ? 1 : 0
      }
    }
  }
  
  /**
   * Save a user message
   * Also extracts memories and checks for summarization
   */
  async saveUserMessage(params: {
    conversationId: string
    userId: string
    content: string
    modelName: string
  }): Promise<SaveMessageResult> {
    const { conversationId, userId, content, modelName } = params
    
    // Save message with embedding
    const messageId = await saveMessageWithEmbedding(
      conversationId,
      userId,
      'user',
      content
    )
    
    // Extract and save memories
    const memoryIds = await processMessageForMemory(userId, content, conversationId)
    
    // Check if summarization is needed
    const needsSummary = await needsSummarization(conversationId, modelName)
    
    return {
      messageId,
      conversationId,
      tokens: estimateTokens(content),
      memoriesExtracted: memoryIds.length,
      needsSummarization: needsSummary
    }
  }
  
  /**
   * Save an assistant message
   */
  async saveAssistantMessage(params: {
    conversationId: string
    userId: string
    content: string
  }): Promise<string> {
    const { conversationId, userId, content } = params
    
    return saveMessageWithEmbedding(
      conversationId,
      userId,
      'assistant',
      content
    )
  }
  
  /**
   * Run summarization if needed
   */
  async runSummarizationIfNeeded(
    conversationId: string,
    modelName: string
  ): Promise<{
    summarized: boolean
    summary?: string
    messagesSummarized?: number
  }> {
    const needs = await needsSummarization(conversationId, modelName)
    
    if (!needs) {
      return { summarized: false }
    }
    
    const result = await summarizeConversation(conversationId, modelName)
    
    if (result) {
      return {
        summarized: true,
        summary: result.summary,
        messagesSummarized: result.messagesSummarized
      }
    }
    
    return { summarized: false }
  }
  
  /**
   * Find relevant past conversations
   */
  async findRelevantConversations(
    query: string,
    userId: string,
    currentConversationId: string,
    limit = 5
  ): Promise<Array<{ content: string; similarity: number }>> {
    const similar = await findSimilarMessages(query, userId, {
      limit,
      threshold: 0.4,
      excludeConversationId: currentConversationId
    })
    
    return similar.map(s => ({
      content: s.content,
      similarity: s.similarity
    }))
  }
  
  /**
   * Check if a message is a memory question
   */
  isAskingAboutMemory(query: string): boolean {
    return isMemoryQuestion(query)
  }
  
  /**
   * Get user's stored memories
   */
  async getUserMemories(userId: string, limit = 20) {
    return getUserMemories(userId, limit)
  }
  
  /**
   * Delete a specific memory
   */
  async deleteUserMemory(memoryId: string, userId: string): Promise<boolean> {
    return deleteUserMemory(memoryId, userId)
  }
  
  /**
   * Clear all user memories
   */
  async clearUserMemories(userId: string): Promise<void> {
    return clearUserMemories(userId)
  }
  
  /**
   * Get token limit for a model
   */
  getModelTokenLimit(modelName: string): number {
    return getSafeTokenLimit(modelName)
  }
  
  /**
   * Estimate tokens for text
   */
  estimateTokens(text: string): number {
    return estimateTokens(text)
  }
  
  /**
   * Get conversation history
   */
  async getConversationHistory(
    conversationId: string,
    limit = 50
  ): Promise<Array<{ role: string; content: string; createdAt: Date }>> {
    try {
      const messages = await this.getMessages(conversationId, limit)
      return messages
    } catch {
      return []
    }
  }
  
  /**
   * Get messages from a conversation using Prisma ORM
   */
  private async getMessages(
    conversationId: string,
    limit: number
  ): Promise<Array<{ role: string; content: string; createdAt: Date }>> {
    try {
      const messages = await db.message.findMany({
        where: { conversationId: conversationId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          role: true,
          content: true,
          createdAt: true
        }
      })
      
      // Reverse to get chronological order
      return messages.reverse().map(m => ({
        role: m.role,
        content: m.content,
        createdAt: m.createdAt
      }))
    } catch {
      return []
    }
  }
}

// Export singleton instance
export const memoryManager = new MemoryManager()

// Also export types and functions for direct access
export {
  estimateTokens,
  getSafeTokenLimit,
  getModelTokenLimit,
  MEMORY_CONFIG,
  MODEL_LIMITS
} from './config'

export {
  buildContext,
  saveMessageWithEmbedding,
  getOrCreateConversation
} from './context-builder'

export {
  summarizeConversation,
  needsSummarization
} from './summarizer'

export {
  processMessageForMemory,
  getUserMemories,
  deleteUserMemory,
  clearUserMemories
} from './user-memory'

export {
  findSimilarMessages,
  isMemoryQuestion
} from './embedding-service'
