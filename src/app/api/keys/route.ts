import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'
import { randomBytes } from 'crypto'

// Generate API key
function generateApiKey(): string {
  const prefix = 'sk-live'
  const key = randomBytes(32).toString('hex')
  return `${prefix}-${key}`
}

// Get all API keys for user
export async function GET() {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }
    
    const keys = await db.apiKey.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' }
    })
    
    // Mask keys for security
    const maskedKeys = keys.map(k => ({
      ...k,
      key: `${k.key.substring(0, 12)}...${k.key.substring(k.key.length - 4)}`
    }))
    
    return NextResponse.json({ keys: maskedKeys })
    
  } catch (error) {
    console.error('Get keys error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Create new API key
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
    const name = body.name || 'API Key'
    
    // Generate unique key
    const apiKey = generateApiKey()
    
    // Check if key already exists (very unlikely but safe)
    const existing = await db.apiKey.findUnique({
      where: { key: apiKey }
    })
    
    if (existing) {
      return NextResponse.json(
        { error: 'Key generation failed, please try again' },
        { status: 500 }
      )
    }
    
    const key = await db.apiKey.create({
      data: {
        userId: user.id,
        key: apiKey,
        name,
        status: 'active'
      }
    })
    
    return NextResponse.json({
      success: true,
      key: {
        id: key.id,
        name: key.name,
        key: apiKey, // Return full key only once
        status: key.status,
        createdAt: key.createdAt
      }
    })
    
  } catch (error) {
    console.error('Create key error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Delete API key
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
    const keyId = searchParams.get('id')
    
    if (!keyId) {
      return NextResponse.json(
        { error: 'Key ID required' },
        { status: 400 }
      )
    }
    
    // Verify ownership
    const key = await db.apiKey.findFirst({
      where: {
        id: keyId,
        userId: user.id
      }
    })
    
    if (!key) {
      return NextResponse.json(
        { error: 'Key not found' },
        { status: 404 }
      )
    }
    
    await db.apiKey.delete({
      where: { id: keyId }
    })
    
    return NextResponse.json({
      success: true,
      message: 'API key deleted'
    })
    
  } catch (error) {
    console.error('Delete key error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
