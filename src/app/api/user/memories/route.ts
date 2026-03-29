import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { memoryManager } from '@/lib/memory'

/**
 * GET - Get user memories
 */
export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const memories = await memoryManager.getUserMemories(user.id, 50)
    
    return NextResponse.json({ memories })
  } catch (error) {
    console.error('Failed to get memories:', error)
    return NextResponse.json({ error: 'Failed to get memories' }, { status: 500 })
  }
}

/**
 * DELETE - Delete a memory or clear all
 */
export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const memoryId = searchParams.get('id')
    const clearAll = searchParams.get('all') === 'true'

    if (clearAll) {
      await memoryManager.clearUserMemories(user.id)
      return NextResponse.json({ success: true, message: 'All memories cleared' })
    }

    if (memoryId) {
      const deleted = await memoryManager.deleteUserMemory(memoryId, user.id)
      return NextResponse.json({ success: deleted })
    }

    return NextResponse.json({ error: 'No action specified' }, { status: 400 })
  } catch (error) {
    console.error('Failed to delete memory:', error)
    return NextResponse.json({ error: 'Failed to delete memory' }, { status: 500 })
  }
}

/**
 * POST - Add a new memory manually
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { type, text, importance } = body

    if (!text || !type) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const memoryId = await memoryManager.saveUserMemory(
      user.id,
      type,
      text,
      importance || 5
    )

    if (memoryId) {
      return NextResponse.json({ success: true, memoryId })
    }

    return NextResponse.json({ error: 'Failed to save memory' }, { status: 500 })
  } catch (error) {
    console.error('Failed to add memory:', error)
    return NextResponse.json({ error: 'Failed to add memory' }, { status: 500 })
  }
}
