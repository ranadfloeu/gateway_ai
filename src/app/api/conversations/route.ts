import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Get all conversations for user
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
    const limit = parseInt(searchParams.get('limit') || '20')
    const offset = parseInt(searchParams.get('offset') || '0')
    
    // Get conversations from database using Prisma ORM
    const conversations = await db.conversation.findMany({
      where: {
        userId: user.id,
        status: { not: 'deleted' }
      },
      orderBy: [
        { lastMessageAt: 'desc' },
        { createdAt: 'desc' }
      ],
      take: limit,
      skip: offset,
      select: {
        id: true,
        userId: true,
        title: true,
        status: true,
        totalMessages: true,
        totalTokens: true,
        lastMessageAt: true,
        createdAt: true
      }
    })
    
    return NextResponse.json({
      conversations: conversations.map(c => ({
        id: c.id,
        title: c.title || 'محادثة جديدة',
        status: c.status,
        totalMessages: c.totalMessages,
        totalTokens: c.totalTokens,
        lastMessageAt: c.lastMessageAt,
        createdAt: c.createdAt
      }))
    })
    
  } catch (error) {
    console.error('Get conversations error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Create new conversation
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }
    
    const body = await request.json().catch(() => ({}))
    const title = body.title || null
    
    // Create new conversation using Prisma ORM
    const conversation = await db.conversation.create({
      data: {
        userId: user.id,
        title: title,
        status: 'active',
        totalMessages: 0,
        totalTokens: 0
      }
    })
    
    return NextResponse.json({
      success: true,
      conversation: {
        id: conversation.id,
        title: conversation.title || 'محادثة جديدة',
        status: conversation.status,
        createdAt: conversation.createdAt
      }
    })
    
  } catch (error) {
    console.error('Create conversation error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
