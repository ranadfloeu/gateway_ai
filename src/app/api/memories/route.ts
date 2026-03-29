/**
 * Memories API - User Memory Management
 * Task ID: 3-4
 * 
 * Features:
 * - GET: List user's memories
 * - DELETE: Delete a memory
 */

import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { memoryManager } from '@/lib/memory-manager'
import { db } from '@/lib/db'
import { embeddingService } from '@/lib/embedding-service'

// ==================== GET: List User Memories ====================

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') // preference, fact, project, context
    const limit = parseInt(searchParams.get('limit') || '50')
    const search = searchParams.get('search')

    let memories = await memoryManager.getUserMemory(user.id)

    // Filter by type if specified
    if (type && ['preference', 'fact', 'project', 'context'].includes(type)) {
      memories = memories.filter(m => m.memoryType === type)
    }

    // Search in memories if specified
    if (search) {
      const searchLower = search.toLowerCase()
      memories = memories.filter(m => 
        m.memoryText.toLowerCase().includes(searchLower)
      )
    }

    // Limit results
    memories = memories.slice(0, limit)

    return NextResponse.json({
      memories: memories.map(m => ({
        id: m.id,
        type: m.memoryType,
        text: m.memoryText,
        importance: m.importance,
        sourceConversationId: m.sourceConversationId,
        isActive: m.isActive,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt
      })),
      total: memories.length
    })

  } catch (error) {
    console.error('[Memories API] Get memories error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// ==================== DELETE: Delete Memory ====================

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const memoryId = searchParams.get('id')

    if (!memoryId) {
      return NextResponse.json(
        { error: 'Memory ID is required' },
        { status: 400 }
      )
    }

    // Verify ownership and delete
    const memory = await db.userMemory.findFirst({
      where: {
        id: memoryId,
        userId: user.id
      }
    })

    if (!memory) {
      return NextResponse.json(
        { error: 'Memory not found' },
        { status: 404 }
      )
    }

    // Soft delete (set isActive to false)
    await db.userMemory.update({
      where: { id: memoryId },
      data: { 
        isActive: false,
        updatedAt: new Date()
      }
    })

    return NextResponse.json({
      success: true,
      message: 'Memory deleted successfully'
    })

  } catch (error) {
    console.error('[Memories API] Delete memory error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// ==================== POST: Add New Memory ====================

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { text, type, importance, sourceConversationId } = body

    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: 'Memory text is required' },
        { status: 400 }
      )
    }

    const memoryType = type || 'fact'
    if (!['preference', 'fact', 'project', 'context'].includes(memoryType)) {
      return NextResponse.json(
        { error: 'Invalid memory type. Must be one of: preference, fact, project, context' },
        { status: 400 }
      )
    }

    await memoryManager.addUserMemory(
      user.id,
      text,
      memoryType as 'preference' | 'fact' | 'project' | 'context',
      sourceConversationId
    )

    // If importance is specified, update it
    if (importance && typeof importance === 'number' && importance >= 1 && importance <= 10) {
      const newMemory = await db.userMemory.findFirst({
        where: {
          userId: user.id,
          memoryText: text
        },
        orderBy: { createdAt: 'desc' }
      })

      if (newMemory) {
        await db.userMemory.update({
          where: { id: newMemory.id },
          data: { 
            importance,
            updatedAt: new Date()
          }
        })

        // Update embedding for the memory
        await embeddingService.updateMemoryEmbedding(newMemory.id, text)
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Memory added successfully'
    })

  } catch (error) {
    console.error('[Memories API] Add memory error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// ==================== PATCH: Update Memory ====================

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { id, text, type, importance, isActive } = body

    if (!id) {
      return NextResponse.json(
        { error: 'Memory ID is required' },
        { status: 400 }
      )
    }

    // Verify ownership
    const memory = await db.userMemory.findFirst({
      where: {
        id,
        userId: user.id
      }
    })

    if (!memory) {
      return NextResponse.json(
        { error: 'Memory not found' },
        { status: 404 }
      )
    }

    // Build update data
    const updateData: Record<string, unknown> = { updatedAt: new Date() }
    
    if (text && typeof text === 'string') {
      updateData.memoryText = text
    }
    
    if (type && ['preference', 'fact', 'project', 'context'].includes(type)) {
      updateData.memoryType = type
    }
    
    if (importance && typeof importance === 'number' && importance >= 1 && importance <= 10) {
      updateData.importance = importance
    }
    
    if (typeof isActive === 'boolean') {
      updateData.isActive = isActive
    }

    // Update memory
    const updated = await db.userMemory.update({
      where: { id },
      data: updateData
    })

    // Update embedding if text changed
    if (text) {
      await embeddingService.updateMemoryEmbedding(id, text)
    }

    return NextResponse.json({
      success: true,
      memory: {
        id: updated.id,
        type: updated.memoryType,
        text: updated.memoryText,
        importance: updated.importance,
        isActive: updated.isActive,
        updatedAt: updated.updatedAt
      }
    })

  } catch (error) {
    console.error('[Memories API] Update memory error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
