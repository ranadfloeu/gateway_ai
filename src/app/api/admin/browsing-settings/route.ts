import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Get browsing settings
export async function GET() {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    let settings = await db.browsingSettings.findFirst()

    if (!settings) {
      // Create default settings if not exist
      settings = await db.browsingSettings.create({
        data: {
          browsingEnabled: true,
          defaultSearchMode: 'auto',
          quickSearchSources: 3,
          deepSearchSources: 10,
          searchTimeout: 30000,
          pageReadTimeout: 15000,
          maxConcurrentRequests: 3,
          searchProvider: 'auto',
          cacheEnabled: true,
          cacheDuration: 3600,
          enableContentFilter: true,
          maxResponseLength: 50000
        }
      })
    }

    // Get site filters
    const siteFilters = await db.browsingSiteFilter.findMany({
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json({
      settings,
      siteFilters
    })
  } catch (error) {
    console.error('Get browsing settings error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Update browsing settings
export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const body = await request.json()
    
    // Find existing settings
    let settings = await db.browsingSettings.findFirst()

    if (settings) {
      settings = await db.browsingSettings.update({
        where: { id: settings.id },
        data: {
          browsingEnabled: body.browsingEnabled ?? settings.browsingEnabled,
          defaultSearchMode: body.defaultSearchMode ?? settings.defaultSearchMode,
          quickSearchSources: body.quickSearchSources ?? settings.quickSearchSources,
          deepSearchSources: body.deepSearchSources ?? settings.deepSearchSources,
          searchTimeout: body.searchTimeout ?? settings.searchTimeout,
          pageReadTimeout: body.pageReadTimeout ?? settings.pageReadTimeout,
          maxConcurrentRequests: body.maxConcurrentRequests ?? settings.maxConcurrentRequests,
          searchProvider: body.searchProvider ?? settings.searchProvider,
          cacheEnabled: body.cacheEnabled ?? settings.cacheEnabled,
          cacheDuration: body.cacheDuration ?? settings.cacheDuration,
          enableContentFilter: body.enableContentFilter ?? settings.enableContentFilter,
          maxResponseLength: body.maxResponseLength ?? settings.maxResponseLength
        }
      })
    } else {
      settings = await db.browsingSettings.create({
        data: {
          browsingEnabled: body.browsingEnabled ?? true,
          defaultSearchMode: body.defaultSearchMode ?? 'auto',
          quickSearchSources: body.quickSearchSources ?? 3,
          deepSearchSources: body.deepSearchSources ?? 10,
          searchTimeout: body.searchTimeout ?? 30000,
          pageReadTimeout: body.pageReadTimeout ?? 15000,
          maxConcurrentRequests: body.maxConcurrentRequests ?? 3,
          searchProvider: body.searchProvider ?? 'auto',
          cacheEnabled: body.cacheEnabled ?? true,
          cacheDuration: body.cacheDuration ?? 3600,
          enableContentFilter: body.enableContentFilter ?? true,
          maxResponseLength: body.maxResponseLength ?? 50000
        }
      })
    }

    return NextResponse.json({ success: true, settings })
  } catch (error) {
    console.error('Update browsing settings error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
