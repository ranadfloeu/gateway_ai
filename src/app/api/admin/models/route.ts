import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Get all models
export async function GET() {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }
    
    const models = await db.model.findMany({
      include: {
        provider: {
          select: { id: true, name: true, status: true }
        },
        _count: {
          select: { usageLogs: true }
        }
      },
      orderBy: { priority: 'desc' }
    })
    
    return NextResponse.json({ models })
  } catch (error) {
    console.error('Get models error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Create model
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }
    
    const body = await request.json()
    
    const model = await db.model.create({
      data: {
        providerId: body.providerId,
        name: body.name,
        displayName: body.displayName,
        description: body.description || null,
        contextLength: Number(body.contextLength) || 4096,
        maxOutput: Number(body.maxOutput) || 4096,
        inputPrice: Number(body.inputPrice) || 0,
        outputPrice: Number(body.outputPrice) || 0,
        priority: Number(body.priority) || 1,
        status: body.status || 'active'
      }
    })
    
    return NextResponse.json({ success: true, model })
  } catch (error) {
    console.error('Create model error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Update model
export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }
    
    const body = await request.json()
    const { id, ...data } = body
    
    if (!id) {
      return NextResponse.json({ error: 'Model ID required' }, { status: 400 })
    }
    
    const model = await db.model.update({
      where: { id },
      data: {
        providerId: data.providerId,
        name: data.name,
        displayName: data.displayName,
        description: data.description || null,
        contextLength: Number(data.contextLength) || 4096,
        maxOutput: Number(data.maxOutput) || 4096,
        inputPrice: Number(data.inputPrice) || 0,
        outputPrice: Number(data.outputPrice) || 0,
        priority: Number(data.priority) || 1,
        status: data.status || 'active'
      }
    })
    
    return NextResponse.json({ success: true, model })
  } catch (error) {
    console.error('Update model error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Delete model
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }
    
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    
    if (!id) {
      return NextResponse.json({ error: 'Model ID required' }, { status: 400 })
    }
    
    await db.model.delete({ where: { id } })
    
    return NextResponse.json({ success: true, message: 'Model deleted' })
  } catch (error) {
    console.error('Delete model error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
