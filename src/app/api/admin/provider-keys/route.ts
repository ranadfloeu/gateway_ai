import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Check if user is admin
async function isAdmin() {
  const user = await getCurrentUser()
  return user?.role === 'admin'
}

// Delete provider key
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
        { error: 'Key ID required' },
        { status: 400 }
      )
    }
    
    await db.providerKey.delete({
      where: { id }
    })
    
    return NextResponse.json({
      success: true,
      message: 'Provider key deleted'
    })
    
  } catch (error) {
    console.error('Delete provider key error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Update provider key status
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
    const { id, status, maxUsage } = body
    
    if (!id) {
      return NextResponse.json(
        { error: 'Key ID required' },
        { status: 400 }
      )
    }
    
    const updateData: any = {}
    if (status) updateData.status = status
    if (maxUsage !== undefined) updateData.maxUsage = maxUsage
    
    const providerKey = await db.providerKey.update({
      where: { id },
      data: updateData
    })
    
    return NextResponse.json({
      success: true,
      providerKey
    })
    
  } catch (error) {
    console.error('Update provider key error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
