import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Get all site filters
export async function GET() {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const filters = await db.browsingSiteFilter.findMany({
      orderBy: [{ type: 'asc' }, { createdAt: 'desc' }]
    })

    return NextResponse.json({ filters })
  } catch (error) {
    console.error('Get site filters error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Add new site filter
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const body = await request.json()
    const { type, domain, reason } = body

    if (!type || !domain) {
      return NextResponse.json({ error: 'Type and domain are required' }, { status: 400 })
    }

    if (!['whitelist', 'blacklist'].includes(type)) {
      return NextResponse.json({ error: 'Type must be whitelist or blacklist' }, { status: 400 })
    }

    // Check if filter already exists
    const existing = await db.browsingSiteFilter.findFirst({
      where: { type, domain }
    })

    if (existing) {
      return NextResponse.json({ error: 'Filter already exists' }, { status: 400 })
    }

    const filter = await db.browsingSiteFilter.create({
      data: { type, domain, reason }
    })

    return NextResponse.json({ success: true, filter })
  } catch (error) {
    console.error('Add site filter error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Delete site filter
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Filter ID required' }, { status: 400 })
    }

    await db.browsingSiteFilter.delete({ where: { id } })

    return NextResponse.json({ success: true, message: 'Filter deleted' })
  } catch (error) {
    console.error('Delete site filter error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
