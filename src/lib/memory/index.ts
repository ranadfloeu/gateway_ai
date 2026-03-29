/**
 * Memory System - Main Entry Point
 * 
 * This module provides a comprehensive conversation memory system
 * that enables long-term memory across conversations.
 * 
 * Features:
 * - Token-aware context building
 * - Automatic summarization
 * - Semantic memory retrieval
 * - User memory extraction
 * - Cross-conversation memory
 */

export { memoryManager, MemoryManager } from './manager'

// Export all components
export * from './config'
export * from './context-builder'
export * from './summarizer'
export * from './user-memory'
export * from './embedding-service'
