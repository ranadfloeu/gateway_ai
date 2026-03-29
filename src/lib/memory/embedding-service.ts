/**
 * Embedding Service
 * Generates embeddings for semantic search and memory retrieval
 * v2.0 - Using Prisma ORM for PostgreSQL compatibility
 */

import { db } from '../db'

// Embedding cache to reduce API calls
const embeddingCache = new Map<string, { embedding: number[], timestamp: number }>()
const CACHE_TTL = 3600000 // 1 hour in ms

export interface EmbeddingResult {
  embedding: number[]
  cached: boolean
}

/**
 * Generate embedding for text using a simple hash-based approach
 * In production, this should use OpenAI's embedding API or similar
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  // Check cache first
  const cacheKey = text.slice(0, 100) // Use first 100 chars as key
  const cached = embeddingCache.get(cacheKey)
  
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.embedding
  }
  
  // Generate a simple embedding using character frequencies
  // This is a placeholder - in production, use OpenAI or similar
  const dimension = 384 // Smaller dimension for efficiency
  const embedding = new Array(dimension).fill(0)
  
  // Normalize text
  const normalizedText = text.toLowerCase().trim()
  
  // Generate embedding based on character n-grams
  for (let i = 0; i < normalizedText.length; i++) {
    const charCode = normalizedText.charCodeAt(i)
    const pos = i % dimension
    
    // Use multiple positions for better distribution
    embedding[pos] += charCode / 65535
    embedding[(pos + 1) % dimension] += (charCode % 256) / 255
    embedding[(pos + 2) % dimension] += (charCode % 128) / 128
  }
  
  // Normalize the embedding
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0))
  if (magnitude > 0) {
    for (let i = 0; i < embedding.length; i++) {
      embedding[i] /= magnitude
    }
  }
  
  // Cache the result
  embeddingCache.set(cacheKey, { embedding, timestamp: Date.now() })
  
  return embedding
}

/**
 * Calculate cosine similarity between two embeddings
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0
  
  let dotProduct = 0
  let normA = 0
  let normB = 0
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  
  if (normA === 0 || normB === 0) return 0
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
}

/**
 * Store embedding for a message
 */
export async function storeMessageEmbedding(messageId: string, content: string): Promise<void> {
  try {
    const embedding = await generateEmbedding(content)
    const embeddingJson = JSON.stringify(embedding)
    
    await db.message.update({
      where: { id: messageId },
      data: { embedding: embeddingJson }
    })
  } catch (error) {
    console.error('Failed to store message embedding:', error)
  }
}

/**
 * Find similar messages using semantic search
 */
export async function findSimilarMessages(
  query: string,
  userId: string,
  options: {
    limit?: number
    threshold?: number
    excludeConversationId?: string
  } = {}
): Promise<Array<{ messageId: string; content: string; similarity: number; conversationId: string }>> {
  const { limit = 5, threshold = 0.5, excludeConversationId } = options
  
  try {
    const queryEmbedding = await generateEmbedding(query)
    
    // Build where clause
    const whereClause: {
      userId: string
      role: string
      conversationId?: { not: string }
    } = {
      userId: userId,
      role: 'user'
    }
    
    if (excludeConversationId) {
      whereClause.conversationId = { not: excludeConversationId }
    }
    
    // Get all messages for the user with embeddings using Prisma ORM
    const messages = await db.message.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        content: true,
        embedding: true,
        conversationId: true
      }
    })
    
    // Calculate similarities
    const results: Array<{ messageId: string; content: string; similarity: number; conversationId: string }> = []
    
    for (const msg of messages) {
      if (!msg.embedding) continue
      
      try {
        const msgEmbedding = JSON.parse(msg.embedding)
        const similarity = cosineSimilarity(queryEmbedding, msgEmbedding)
        
        if (similarity >= threshold) {
          results.push({
            messageId: msg.id,
            content: msg.content,
            similarity,
            conversationId: msg.conversationId
          })
        }
      } catch {
        // Skip invalid embeddings
      }
    }
    
    // Sort by similarity and return top results
    results.sort((a, b) => b.similarity - a.similarity)
    return results.slice(0, limit)
  } catch (error) {
    console.error('Failed to find similar messages:', error)
    return []
  }
}

/**
 * Find relevant user memories using semantic search
 */
export async function findRelevantMemories(
  query: string,
  userId: string,
  limit = 5
): Promise<Array<{ memoryText: string; memoryType: string; similarity: number }>> {
  try {
    const queryEmbedding = await generateEmbedding(query)
    
    // Get user memories using Prisma ORM
    const memories = await db.userMemory.findMany({
      where: {
        userId: userId,
        isActive: true
      },
      orderBy: { importance: 'desc' },
      take: 50,
      select: {
        memoryText: true,
        memoryType: true,
        embedding: true
      }
    })
    
    // Calculate similarities
    const results: Array<{ memoryText: string; memoryType: string; similarity: number }> = []
    
    for (const mem of memories) {
      let similarity = 0.5 // Default similarity for memories without embeddings
      
      if (mem.embedding) {
        try {
          const memEmbedding = JSON.parse(mem.embedding)
          similarity = cosineSimilarity(queryEmbedding, memEmbedding)
        } catch {
          // Use default similarity
        }
      }
      
      results.push({
        memoryText: mem.memoryText,
        memoryType: mem.memoryType,
        similarity
      })
    }
    
    // Sort by similarity and return top results
    results.sort((a, b) => b.similarity - a.similarity)
    return results.slice(0, limit)
  } catch (error) {
    console.error('Failed to find relevant memories:', error)
    return []
  }
}

/**
 * Store embedding for user memory
 */
export async function storeMemoryEmbedding(memoryId: string, memoryText: string): Promise<void> {
  try {
    const embedding = await generateEmbedding(memoryText)
    const embeddingJson = JSON.stringify(embedding)
    
    await db.userMemory.update({
      where: { id: memoryId },
      data: { embedding: embeddingJson }
    })
  } catch (error) {
    console.error('Failed to store memory embedding:', error)
  }
}

/**
 * Check if a question is asking about past conversations
 */
export function isMemoryQuestion(query: string): boolean {
  const memoryPatterns = [
    /هل تتذكر/i,
    /فاكر/i,
    /هل تذكر/i,
    /ماذا كنا/i,
    /كنا نتحدث/i,
    /كنا بنتكلم/i,
    /ما الذي كنا/i,
    /ما الذى كنا/i,
    /تذكرني/i,
    /تعرفني/i,
    /من أنا/i,
    /مشروعنا/i,
    /مشروعي/i,
    /do you remember/i,
    /what were we/i,
    /we were talking/i,
    /last time/i,
    /previous conversation/i,
    /what did we discuss/i,
  ]
  
  return memoryPatterns.some(pattern => pattern.test(query))
}

export const embeddingService = {
  generateEmbedding,
  cosineSimilarity,
  storeMessageEmbedding,
  findSimilarMessages,
  findRelevantMemories,
  storeMemoryEmbedding,
  isMemoryQuestion
}
