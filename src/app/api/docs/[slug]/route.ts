import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// Get a specific doc by slug (public)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    
    const doc = await db.doc.findUnique({
      where: { slug, isPublished: true }
    })

    if (!doc) {
      return NextResponse.json(
        { error: 'Doc not found' },
        { status: 404 }
      )
    }

    // Get navigation (prev/next docs)
    const allDocs = await db.doc.findMany({
      where: { isPublished: true },
      orderBy: [{ category: 'asc' }, { order: 'asc' }],
      select: { slug: true, title: true, category: true, order: true }
    })

    const currentIndex = allDocs.findIndex(d => d.slug === slug)
    const prevDoc = currentIndex > 0 ? allDocs[currentIndex - 1] : null
    const nextDoc = currentIndex < allDocs.length - 1 ? allDocs[currentIndex + 1] : null

    return NextResponse.json({ doc, prevDoc, nextDoc })
  } catch (error) {
    console.error('Error fetching doc:', error)
    return NextResponse.json(
      { error: 'Failed to fetch doc' },
      { status: 500 }
    )
  }
}
