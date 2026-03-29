import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

// Get all docs (admin) or create new doc
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const docs = await db.doc.findMany({
      orderBy: [{ category: 'asc' }, { order: 'asc' }]
    })

    return NextResponse.json({ docs })
  } catch (error) {
    console.error('Error fetching docs:', error)
    return NextResponse.json(
      { error: 'Failed to fetch docs' },
      { status: 500 }
    )
  }
}

// Create new doc
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { slug, title, content, category, order, icon, description, isPublished } = body

    if (!slug || !title || !content || !category) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Check if slug already exists
    const existing = await db.doc.findUnique({
      where: { slug }
    })

    if (existing) {
      return NextResponse.json(
        { error: 'Slug already exists' },
        { status: 400 }
      )
    }

    const doc = await db.doc.create({
      data: {
        slug,
        title,
        content,
        category,
        order: order || 0,
        icon,
        description,
        isPublished: isPublished ?? true
      }
    })

    return NextResponse.json({ doc })
  } catch (error) {
    console.error('Error creating doc:', error)
    return NextResponse.json(
      { error: 'Failed to create doc' },
      { status: 500 }
    )
  }
}
