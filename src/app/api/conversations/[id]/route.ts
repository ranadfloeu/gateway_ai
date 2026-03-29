import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Get single conversation with messages
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }
    
    const { id: conversationId } = await params
    
    // Get conversation using Prisma ORM
    const conversation = await db.conversation.findFirst({
      where: {
        id: conversationId,
        userId: user.id,
        status: { not: 'deleted' }
      },
      include: {
        summary: {
          select: { summary: true }
        }
      }
    })
    
    if (!conversation) {
      return NextResponse.json(
        { error: 'Conversation not found' },
        { status: 404 }
      )
    }
    
    // Get messages using Prisma ORM
    const messages = await db.message.findMany({
      where: { conversationId: conversationId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        content: true,
        tokens: true,
        createdAt: true
      }
    })
    
    return NextResponse.json({
      conversation: {
        id: conversation.id,
        title: conversation.title || 'محادثة جديدة',
        status: conversation.status,
        totalMessages: conversation.totalMessages,
        totalTokens: conversation.totalTokens,
        lastMessageAt: conversation.lastMessageAt,
        createdAt: conversation.createdAt,
        summary: conversation.summary?.summary || null
      },
      messages: messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        tokens: m.tokens,
        createdAt: m.createdAt
      }))
    })
    
  } catch (error) {
    console.error('Get conversation error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Update conversation
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }
    
    const { id: conversationId } = await params
    const body = await request.json()
    
    // Verify ownership and update using Prisma ORM
    const conversation = await db.conversation.updateMany({
      where: {
        id: conversationId,
        userId: user.id
      },
      data: {
        title: body.title || null,
        status: body.status || 'active'
      }
    })
    
    if (conversation.count === 0) {
      return NextResponse.json(
        { error: 'Conversation not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      conversation: { id: conversationId, title: body.title, status: body.status }
    })
    
  } catch (error) {
    console.error('Update conversation error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Delete conversation
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }
    
    const { id: conversationId } = await params
    
    // Soft delete using Prisma ORM
    const result = await db.conversation.updateMany({
      where: {
        id: conversationId,
        userId: user.id
      },
      data: {
        status: 'deleted'
      }
    })
    
    if (result.count === 0) {
      return NextResponse.json(
        { error: 'Conversation not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      message: 'Conversation deleted'
    })
    
  } catch (error) {
    console.error('Delete conversation error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
