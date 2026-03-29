import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

// Update a doc
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { slug, title, content, category, order, icon, description, isPublished } = body

    // Check if slug already exists for another doc
    if (slug) {
      const existing = await db.doc.findFirst({
        where: {
          slug,
          NOT: { id }
        }
      })

      if (existing) {
        return NextResponse.json(
          { error: 'Slug already exists' },
          { status: 400 }
        )
      }
    }

    const doc = await db.doc.update({
      where: { id },
      data: {
        slug,
        title,
        content,
        category,
        order,
        icon,
        description,
        isPublished
      }
    })

    return NextResponse.json({ doc })
  } catch (error) {
    console.error('Error updating doc:', error)
    return NextResponse.json(
      { error: 'Failed to update doc' },
      { status: 500 }
    )
  }
}

// Delete a doc
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    await db.doc.delete({
      where: { id }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting doc:', error)
    return NextResponse.json(
      { error: 'Failed to delete doc' },
      { status: 500 }
    )
  }
}

// Get a single doc by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const doc = await db.doc.findUnique({
      where: { id }
    })

    if (!doc) {
      return NextResponse.json(
        { error: 'Doc not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ doc })
  } catch (error) {
    console.error('Error fetching doc:', error)
    return NextResponse.json(
      { error: 'Failed to fetch doc' },
      { status: 500 }
    )
  }
}
