/**
 * User Memory Service
 * Extracts and stores important information about the user
 * for persistent memory across conversations
 * v2.0 - Using Prisma ORM for PostgreSQL compatibility
 */

import { db } from '../db'
import { storeMemoryEmbedding } from './embedding-service'

// Patterns for extracting user information
const MEMORY_PATTERNS = [
  {
    type: 'project',
    patterns: [
      /أعمل على (.+?)(?:\.|،|\n|$)/i,
      /مشروعي (.+?)(?:\.|،|\n|$)/i,
      /أبني (.+?)(?:\.|،|\n|$)/i,
      /أطور (.+?)(?:\.|،|\n|$)/i,
      /I'm working on (.+?)(?:\.|,|\n|$)/i,
      /my project is (.+?)(?:\.|,|\n|$)/i,
      /I'm building (.+?)(?:\.|,|\n|$)/i,
      /I'm developing (.+?)(?:\.|,|\n|$)/i,
    ],
    importance: 8
  },
  {
    type: 'preference',
    patterns: [
      /أحب (.+?)(?:\.|،|\n|$)/i,
      /أفضل (.+?)(?:\.|،|\n|$)/i,
      /أكره (.+?)(?:\.|،|\n|$)/i,
      /لا أحب (.+?)(?:\.|،|\n|$)/i,
      /I like (.+?)(?:\.|,|\n|$)/i,
      /I prefer (.+?)(?:\.|,|\n|$)/i,
      /I hate (.+?)(?:\.|,|\n|$)/i,
      /I don't like (.+?)(?:\.|,|\n|$)/i,
    ],
    importance: 5
  },
  {
    type: 'fact',
    patterns: [
      /اسمي (.+?)(?:\.|،|\n|$)/i,
      /أنا (.+?)(?:\.|،|\n|$)/i,
      /عمري (.+?)(?:\.|،|\n|$)/i,
      /أسكن في (.+?)(?:\.|،|\n|$)/i,
      /أعمل (.+?)(?:\.|،|\n|$)/i,
      /My name is (.+?)(?:\.|,|\n|$)/i,
      /I am a (.+?)(?:\.|,|\n|$)/i,
      /I'm a (.+?)(?:\.|,|\n|$)/i,
      /I live in (.+?)(?:\.|,|\n|$)/i,
      /I work as (.+?)(?:\.|,|\n|$)/i,
    ],
    importance: 6
  },
  {
    type: 'context',
    patterns: [
      /المشكلة هي (.+?)(?:\.|،|\n|$)/i,
      /أحتاج (.+?)(?:\.|،|\n|$)/i,
      /أريد (.+?)(?:\.|،|\n|$)/i,
      /المشكلة (.+?)(?:\.|،|\n|$)/i,
      /The problem is (.+?)(?:\.|,|\n|$)/i,
      /I need (.+?)(?:\.|,|\n|$)/i,
      /I want (.+?)(?:\.|,|\n|$)/i,
    ],
    importance: 4
  }
]

// Keywords that indicate important information
const IMPORTANT_KEYWORDS = [
  'مشروع', 'project', 'منصة', 'platform', 'تطبيق', 'application',
  'api', 'AI', 'ذكاء اصطناعي', 'artificial intelligence',
  'موقع', 'website', 'نظام', 'system', 'شركة', 'company',
  'عمل', 'work', 'وظيفة', 'job'
]

export interface ExtractedMemory {
  type: string
  text: string
  importance: number
  source: string
}

/**
 * Extract memories from a message
 */
export function extractMemories(content: string): ExtractedMemory[] {
  const memories: ExtractedMemory[] = []
  
  for (const { type, patterns, importance } of MEMORY_PATTERNS) {
    for (const pattern of patterns) {
      // Create a global version of the pattern for matchAll
      const globalPattern = new RegExp(pattern.source, pattern.flags + 'g')
      
      try {
        const matches = content.matchAll(globalPattern)
        
        for (const match of matches) {
          if (match[1] && match[1].trim().length > 3) {
            memories.push({
              type,
              text: match[1].trim(),
              importance,
              source: 'pattern'
            })
          }
        }
      } catch {
        // Skip invalid pattern matches
      }
    }
  }
  
  // Check for important keywords and boost importance
  const contentLower = content.toLowerCase()
  for (const keyword of IMPORTANT_KEYWORDS) {
    if (contentLower.includes(keyword.toLowerCase())) {
      // If the message contains important keywords but didn't match a pattern,
      // consider storing the whole message as context
      if (memories.length === 0 && content.length > 20 && content.length < 500) {
        memories.push({
          type: 'context',
          text: content.trim(),
          importance: 3,
          source: 'keyword'
        })
      }
      break
    }
  }
  
  return memories
}

/**
 * Check if similar memory already exists
 */
async function hasSimilarMemory(userId: string, text: string): Promise<boolean> {
  try {
    const existing = await db.userMemory.findFirst({
      where: {
        userId: userId,
        memoryText: text,
        isActive: true
      },
      select: { id: true }
    })
    return !!existing
  } catch {
    return false
  }
}

/**
 * Save a memory for a user
 */
export async function saveUserMemory(
  userId: string,
  type: string,
  text: string,
  importance: number = 5,
  sourceConversationId?: string
): Promise<string | null> {
  try {
    // Check for duplicates
    if (await hasSimilarMemory(userId, text)) {
      return null
    }
    
    const memory = await db.userMemory.create({
      data: {
        userId,
        memoryType: type,
        memoryText: text,
        importance,
        sourceConversationId: sourceConversationId || null,
        isActive: true
      }
    })
    
    // Generate embedding asynchronously
    storeMemoryEmbedding(memory.id, text).catch(console.error)
    
    return memory.id
  } catch (error) {
    console.error('Failed to save user memory:', error)
    return null
  }
}

/**
 * Process a message and extract memories
 */
export async function processMessageForMemory(
  userId: string,
  content: string,
  conversationId?: string
): Promise<string[]> {
  const memories = extractMemories(content)
  const savedIds: string[] = []
  
  for (const memory of memories) {
    // Limit to avoid too many memories
    const count = await db.userMemory.count({
      where: {
        userId: userId,
        isActive: true
      }
    })
    
    if (count >= 100) {
      // Remove oldest low-importance memory
      const oldestLowImportance = await db.userMemory.findFirst({
        where: {
          userId: userId,
          importance: { lt: 5 }
        },
        orderBy: [
          { importance: 'asc' },
          { createdAt: 'asc' }
        ],
        select: { id: true }
      })
      
      if (oldestLowImportance) {
        await db.userMemory.delete({
          where: { id: oldestLowImportance.id }
        })
      }
    }
    
    const id = await saveUserMemory(
      userId,
      memory.type,
      memory.text,
      memory.importance,
      conversationId
    )
    
    if (id) {
      savedIds.push(id)
    }
  }
  
  return savedIds
}

/**
 * Get all memories for a user
 */
export async function getUserMemories(userId: string, limit = 20): Promise<Array<{
  id: string
  type: string
  text: string
  importance: number
  createdAt: Date
}>> {
  try {
    const memories = await db.userMemory.findMany({
      where: {
        userId: userId,
        isActive: true
      },
      orderBy: [
        { importance: 'desc' },
        { createdAt: 'desc' }
      ],
      take: limit,
      select: {
        id: true,
        memoryType: true,
        memoryText: true,
        importance: true,
        createdAt: true
      }
    })
    
    return memories.map(m => ({
      id: m.id,
      type: m.memoryType,
      text: m.memoryText,
      importance: m.importance,
      createdAt: m.createdAt
    }))
  } catch {
    return []
  }
}

/**
 * Delete a memory
 */
export async function deleteUserMemory(memoryId: string, userId: string): Promise<boolean> {
  try {
    const result = await db.userMemory.updateMany({
      where: {
        id: memoryId,
        userId: userId
      },
      data: {
        isActive: false
      }
    })
    return result.count > 0
  } catch {
    return false
  }
}

/**
 * Clear all memories for a user
 */
export async function clearUserMemories(userId: string): Promise<void> {
  try {
    await db.userMemory.updateMany({
      where: { userId: userId },
      data: { isActive: false }
    })
  } catch {
    // ignore
  }
}

export const userMemoryService = {
  extractMemories,
  saveUserMemory,
  processMessageForMemory,
  getUserMemories,
  deleteUserMemory,
  clearUserMemories
}
