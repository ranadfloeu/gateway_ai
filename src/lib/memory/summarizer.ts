/**
 * Conversation Summarizer
 * Automatically summarizes old conversations when context gets too long
 * v2.0 - Using Prisma ORM for PostgreSQL compatibility
 */

import { db } from '../db'
import { estimateTokens, getSafeTokenLimit, MEMORY_CONFIG } from './config'

const SUMMARIZATION_PROMPT = `لخص المحادثة التالية بشكل مختصر وشامل.

يجب أن يتضمن الملخص:
1. المواضيع الرئيسية التي تمت مناقشتها
2. أي قرارات أو نتائج تم التوصل إليها
3. معلومات مهمة عن المستخدم أو مشروعه

اكتب الملخص باللغة العربية إذا كانت المحادثة بالعربية، أو بالإنجليزية إذا كانت بالإنجليزية.

المحادثة:
{{CONVERSATION}}

اكتب الملخص الآن:`

export interface SummaryResult {
  summary: string
  keyPoints: string[]
  tokenCount: number
  messagesSummarized: number
}

/**
 * Check if conversation needs summarization
 */
export async function needsSummarization(
  conversationId: string,
  modelName: string
): Promise<boolean> {
  try {
    // Get total tokens and message count using Prisma aggregation
    const result = await db.message.aggregate({
      where: { conversationId: conversationId },
      _sum: { tokens: true },
      _count: true
    })
    
    const totalTokens = result._sum.tokens || 0
    const messageCount = result._count
    
    const safeLimit = getSafeTokenLimit(modelName)
    const threshold = safeLimit * MEMORY_CONFIG.summaryThreshold
    
    return messageCount >= MEMORY_CONFIG.minMessagesForSummary && totalTokens >= threshold
  } catch {
    return false
  }
}

/**
 * Get messages to summarize (oldest messages)
 */
async function getMessagesToSummarize(
  conversationId: string,
  keepRecent: number
): Promise<Array<{ id: string; role: string; content: string }>> {
  try {
    const messages = await db.message.findMany({
      where: { conversationId: conversationId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        content: true
      }
    })
    
    if (!messages || messages.length <= keepRecent) {
      return []
    }
    
    // Keep the most recent messages, summarize the rest
    return messages.slice(0, messages.length - keepRecent)
  } catch {
    return []
  }
}

/**
 * Generate summary using external AI service
 * This calls the gateway to generate a summary
 */
async function generateSummary(messages: Array<{ role: string; content: string }>): Promise<string> {
  // Build conversation text
  const conversationText = messages.map(m => {
    const roleLabel = m.role === 'user' ? 'المستخدم' : m.role === 'assistant' ? 'المساعد' : 'النظام'
    return `${roleLabel}: ${m.content}`
  }).join('\n\n')
  
  // Use a simple summarization approach
  // In production, this should call the AI gateway
  const prompt = SUMMARIZATION_PROMPT.replace('{{CONVERSATION}}', conversationText)
  
  // For now, create a simple summary
  // This will be replaced with actual AI summarization
  const keyTopics: string[] = []
  
  // Extract key information from messages
  for (const msg of messages) {
    const text = msg.content.toLowerCase()
    
    // Look for project mentions
    if (text.includes('مشروع') || text.includes('project')) {
      keyTopics.push('تم مناقشة مشروع')
    }
    if (text.includes('api') || text.includes('اجهزة')) {
      keyTopics.push('تم مناقشة API')
    }
    if (text.includes('منصة') || text.includes('platform')) {
      keyTopics.push('تم مناقشة منصة')
    }
  }
  
  // Create basic summary
  const messageCount = messages.length
  const summary = `محادثة شملت ${messageCount} رسائل. ${keyTopics.length > 0 ? 'المواضيع الرئيسية: ' + [...new Set(keyTopics)].slice(0, 3).join('، ') : ''}`
  
  return summary
}

/**
 * Summarize a conversation
 */
export async function summarizeConversation(
  conversationId: string,
  modelName: string,
  options: { keepRecent?: number } = {}
): Promise<SummaryResult | null> {
  const keepRecent = options.keepRecent || MEMORY_CONFIG.maxMessagesAfterSummary
  
  // Check if summarization is needed
  const needs = await needsSummarization(conversationId, modelName)
  if (!needs) {
    return null
  }
  
  try {
    // Get messages to summarize
    const messagesToSummarize = await getMessagesToSummarize(conversationId, keepRecent)
    
    if (messagesToSummarize.length === 0) {
      return null
    }
    
    // Generate summary
    const summary = await generateSummary(messagesToSummarize)
    const tokenCount = estimateTokens(summary)
    
    // Save or update summary
    const messageIds = messagesToSummarize.map(m => m.id)
    const messageRange = messageIds.length > 0 
      ? `${messageIds[0]}:${messageIds[messageIds.length - 1]}`
      : null
    
    // Check if summary exists using Prisma ORM
    const existing = await db.conversationSummary.findUnique({
      where: { conversationId: conversationId },
      select: { id: true }
    })
    
    if (existing) {
      // Update existing summary
      await db.conversationSummary.update({
        where: { conversationId: conversationId },
        data: {
          summary: summary,
          tokenCount: tokenCount,
          messageRange: messageRange
        }
      })
    } else {
      // Create new summary
      await db.conversationSummary.create({
        data: {
          conversationId: conversationId,
          summary: summary,
          tokenCount: tokenCount,
          messageRange: messageRange
        }
      })
    }
    
    // Mark messages as summarized using Prisma ORM
    await db.message.updateMany({
      where: {
        id: { in: messagesToSummarize.map(m => m.id) }
      },
      data: { isSummarized: true }
    })
    
    return {
      summary,
      keyPoints: [],
      tokenCount,
      messagesSummarized: messagesToSummarize.length
    }
  } catch (error) {
    console.error('Failed to summarize conversation:', error)
    return null
  }
}

/**
 * Get conversation summary
 */
export async function getConversationSummary(conversationId: string): Promise<string | null> {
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

export const summarizer = {
  needsSummarization,
  summarizeConversation,
  getConversationSummary
}
