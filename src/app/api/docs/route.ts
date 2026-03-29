import { NextRequest, NextResponse } from 'next/server'
import { db, withRetry } from '@/lib/db'

// Get all published docs (public)
export async function GET() {
  try {
    const docs = await withRetry(() => db.doc.findMany({
      where: { isPublished: true },
      orderBy: [{ category: 'asc' }, { order: 'asc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        icon: true,
        description: true,
        order: true
      }
    }))

    // Group by category
    const grouped = docs.reduce((acc, doc) => {
      if (!acc[doc.category]) {
        acc[doc.category] = []
      }
      acc[doc.category].push(doc)
      return acc
    }, {} as Record<string, typeof docs>)

    return NextResponse.json({ docs, grouped })
  } catch (error) {
    console.error('Error fetching docs:', error)
    return NextResponse.json(
      { error: 'Failed to fetch docs' },
      { status: 500 }
    )
  }
}
