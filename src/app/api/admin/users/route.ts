import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Check if user is admin
async function isAdmin() {
  const user = await getCurrentUser()
  return user?.role === 'admin'
}

// Get all users
export async function GET(request: NextRequest) {
  try {
    const admin = await isAdmin()
    
    if (!admin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }
    
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || ''
    const skip = (page - 1) * limit
    
    const where = search
      ? {
          OR: [
            { email: { contains: search } },
            { name: { contains: search } }
          ]
        }
      : {}
    
    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          balance: true,
          status: true,
          createdAt: true,
          _count: {
            select: {
              apiKeys: true,
              usageLogs: true
            }
          }
        }
      }),
      db.user.count({ where })
    ])
    
    return NextResponse.json({
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
    
  } catch (error) {
    console.error('Get users error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Update user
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
        { error: 'User ID required' },
        { status: 400 }
      )
    }
    
    const user = await db.user.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date()
      }
    })
    
    return NextResponse.json({
      success: true,
      user
    })
    
  } catch (error) {
    console.error('Update user error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
