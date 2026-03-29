import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Check if user is admin
async function isAdmin() {
  const user = await getCurrentUser()
  return user?.role === 'admin'
}

// Get all providers
export async function GET() {
  try {
    const admin = await isAdmin()
    
    if (!admin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }
    
    const providers = await db.provider.findMany({
      orderBy: { priority: 'desc' },
      include: {
        _count: {
          select: {
            providerKeys: true,
            models: true
          }
        },
        providerKeys: {
          select: {
            id: true,
            keyPrefix: true,
            status: true,
            currentUsage: true,
            maxUsage: true,
            requestCount: true,
            successCount: true,
            errorCount: true,
            lastError: true,
            lastUsedAt: true
          }
        }
      }
    })
    
    return NextResponse.json({ providers })
    
  } catch (error) {
    console.error('Get providers error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Create provider
export async function POST(request: NextRequest) {
  try {
    const admin = await isAdmin()
    
    if (!admin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }
    
    const body = await request.json()
    
    const provider = await db.provider.create({
      data: {
        name: body.name,
        baseUrl: body.baseUrl,
        status: body.status || 'active',
        priority: body.priority || 1,
        timeout: body.timeout || 30000,
        maxRetries: body.maxRetries || 3
      }
    })
    
    return NextResponse.json({
      success: true,
      provider
    })
    
  } catch (error) {
    console.error('Create provider error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Update provider
export async function PATCH(request: NextRequest) {
  try {
    const admin = await isAdmin()
    
    if (!admin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }
    
    const body = await request.json()
    const { id, ...data } = body
    
    if (!id) {
      return NextResponse.json(
        { error: 'Provider ID required' },
        { status: 400 }
      )
    }
    
    const provider = await db.provider.update({
      where: { id },
      data
    })
    
    return NextResponse.json({
      success: true,
      provider
    })
    
  } catch (error) {
    console.error('Update provider error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Add provider key
export async function PUT(request: NextRequest) {
  try {
    const admin = await isAdmin()
    
    if (!admin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }
    
    const body = await request.json()
    const { providerId, key } = body
    
    if (!providerId || !key) {
      return NextResponse.json(
        { error: 'Provider ID and key required' },
        { status: 400 }
      )
    }
    
    const providerKey = await db.providerKey.create({
      data: {
        providerId,
        key,
        keyPrefix: key.substring(0, 8)
      }
    })
    
    return NextResponse.json({
      success: true,
      providerKey: {
        id: providerKey.id,
        keyPrefix: providerKey.keyPrefix,
        status: providerKey.status
      }
    })
    
  } catch (error) {
    console.error('Add provider key error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Delete provider
export async function DELETE(request: NextRequest) {
  try {
    const admin = await isAdmin()
    
    if (!admin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }
    
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    
    if (!id) {
      return NextResponse.json(
        { error: 'Provider ID required' },
        { status: 400 }
      )
    }
    
    await db.provider.delete({
      where: { id }
    })
    
    return NextResponse.json({
      success: true,
      message: 'Provider deleted'
    })
    
  } catch (error) {
    console.error('Delete provider error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
