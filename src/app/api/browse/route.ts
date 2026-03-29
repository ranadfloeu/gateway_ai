import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { browsingService } from '@/lib/browsing-service'
import { db } from '@/lib/db'

// Browse the web - Quick or Deep search
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check user balance
    const hasBalance = await db.user.findUnique({
      where: { id: user.id },
      select: { balance: true, status: true }
    })

    if (!hasBalance || hasBalance.status !== 'active' || hasBalance.balance <= 0) {
      return NextResponse.json({ 
        error: 'Insufficient balance. Please add funds to continue.' 
      }, { status: 402 })
    }

    const body = await request.json()
    const { query, mode = 'auto' } = body

    if (!query || typeof query !== 'string') {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 })
    }

    // Check if browsing is enabled
    const settings = await db.browsingSettings.findFirst()
    if (settings && !settings.browsingEnabled) {
      return NextResponse.json({ 
        error: 'Internet browsing is currently disabled' 
      }, { status: 403 })
    }

    // Perform the search
    const result = await browsingService.browse(query, mode)

    return NextResponse.json({
      success: true,
      ...result
    })

  } catch (error) {
    console.error('Browse error:', error)
    return NextResponse.json({ 
      error: error instanceof Error ? error.message : 'Failed to browse the web' 
    }, { status: 500 })
  }
}

// Get browsing settings for user
export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const settings = await db.browsingSettings.findFirst()

    return NextResponse.json({
      browsingEnabled: settings?.browsingEnabled ?? true,
      defaultSearchMode: settings?.defaultSearchMode ?? 'auto'
    })

  } catch (error) {
    console.error('Get browsing settings error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
