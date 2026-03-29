/**
 * Memory System Configuration
 * Defines token limits and settings for each AI model
 */

// Model-specific token limits (context window)
export const MODEL_LIMITS: Record<string, number> = {
  // OpenAI Models
  'gpt-4o': 128000,
  'gpt-4o-mini': 128000,
  'gpt-4-turbo': 128000,
  'gpt-4': 8192,
  'gpt-4-32k': 32768,
  'gpt-3.5-turbo': 16385,
  'gpt-3.5-turbo-16k': 16385,
  
  // Claude Models
  'claude-3-opus': 200000,
  'claude-3-sonnet': 200000,
  'claude-3-haiku': 200000,
  'claude-2': 100000,
  
  // Gemini Models
  'gemini-pro': 32000,
  'gemini-1.5-pro': 1000000,
  'gemini-1.5-flash': 1000000,
  
  // Qwen Models
  'qwen-turbo': 8192,
  'qwen-plus': 32768,
  'qwen-max': 32768,
  'qwen-72b': 32768,
  'qwen': 32000,
  
  // Llama Models
  'llama-2-70b': 4096,
  'llama-2-13b': 4096,
  'llama-3-70b': 8192,
  'llama-3-8b': 8192,
  
  // Mistral Models
  'mistral-7b': 32768,
  'mixtral-8x7b': 32768,
  'mistral-medium': 32768,
  'mistral-large': 32768,
  
  // DeepSeek Models
  'deepseek-chat': 64000,
  'deepseek-coder': 16000,
  
  // Default fallback
  'default': 4096
}

// Safety factor for token limits (leave room for response)
export const SAFETY_FACTOR = 0.75

// Maximum tokens for output
export const MAX_OUTPUT_TOKENS = 4096

// Memory settings
export const MEMORY_CONFIG = {
  // Number of relevant memories to retrieve via semantic search
  relevantMemoryCount: 5,
  
  // Minimum messages before summarization is considered
  minMessagesForSummary: 10,
  
  // Token threshold to trigger summarization (75% of safe limit)
  summaryThreshold: 0.75,
  
  // Maximum messages to keep after summarization
  maxMessagesAfterSummary: 5,
  
  // Sliding window settings
  slidingWindowMinMessages: 4, // At least keep last 4 messages
  slidingWindowBuffer: 500, // Token buffer for safety
  
  // Embedding settings
  embeddingModel: 'text-embedding-ada-002',
  embeddingDimension: 1536,
  
  // User memory limits
  maxUserMemories: 100,
  maxMemoryAge: 30, // Days before memory expires
  
  // Cache settings
  cacheTTL: 3600, // 1 hour
}

/**
 * Get token limit for a specific model
 */
export function getModelTokenLimit(modelName: string): number {
  // Normalize model name
  const normalizedName = modelName.toLowerCase().replace(/[._-]/g, '')
  
  // Direct match
  if (MODEL_LIMITS[modelName]) {
    return MODEL_LIMITS[modelName]
  }
  
  // Fuzzy match
  for (const [key, limit] of Object.entries(MODEL_LIMITS)) {
    if (normalizedName.includes(key.toLowerCase().replace(/[-_]/g, ''))) {
      return limit
    }
  }
  
  // Default fallback
  return MODEL_LIMITS.default
}

/**
 * Get safe token limit (75% of max)
 */
export function getSafeTokenLimit(modelName: string): number {
  const maxLimit = getModelTokenLimit(modelName)
  return Math.floor(maxLimit * SAFETY_FACTOR)
}

/**
 * Estimate tokens for text
 * Handles Arabic, CJK, and other languages
 */
export function estimateTokens(text: string): number {
  if (!text) return 0
  
  // Count different character types
  const hasArabic = /[\u0600-\u06FF]/.test(text)
  const hasCJK = /[\u4e00-\u9fff\u3040-\u30ff]/.test(text)
  
  // Different languages have different token ratios
  if (hasArabic) {
    // Arabic tends to have more tokens per character
    return Math.ceil(text.length / 2)
  } else if (hasCJK) {
    // CJK languages
    return Math.ceil(text.length / 1.5)
  } else {
    // English and similar languages
    return Math.ceil(text.length / 4)
  }
}

/**
 * Estimate total tokens for messages array
 */
export function estimateMessagesTokens(messages: Array<{ role: string; content: string }>): number {
  let total = 0
  
  for (const msg of messages) {
    // Add overhead for message structure (role, formatting, etc.)
    total += 4 // per message overhead
    total += estimateTokens(msg.content)
  }
  
  // Add base overhead for the request
  total += 3
  
  return total
}
