import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Check if user is admin
async function isAdmin() {
  const user = await getCurrentUser()
  return user?.role === 'admin'
}

// Get admin stats
export async function GET() {
  try {
    const admin = await isAdmin()
    
    if (!admin) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      )
    }
    
    // Get various stats
    const [
      totalUsers,
      activeUsers,
      totalApiKeys,
      totalProviders,
      activeProviders,
      totalModels,
      totalUsageLogs,
      recentUsage
    ] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { status: 'active' } }),
      db.apiKey.count(),
      db.provider.count(),
      db.provider.count({ where: { status: 'active' } }),
      db.model.count({ where: { status: 'active' } }),
      db.usageLog.count(),
      db.usageLog.findMany({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
          }
        },
        select: {
          totalTokens: true,
          totalCost: true
        }
      })
    ])
    
    const recentTokens = recentUsage.reduce((sum, log) => sum + log.totalTokens, 0)
    const recentRevenue = recentUsage.reduce((sum, log) => sum + log.totalCost, 0)
    
    // Get total revenue
    const totalRevenue = await db.usageLog.aggregate({
      _sum: {
        totalCost: true
      }
    })
    
    return NextResponse.json({
      users: {
        total: totalUsers,
        active: activeUsers
      },
      apiKeys: totalApiKeys,
      providers: {
        total: totalProviders,
        active: activeProviders
      },
      models: totalModels,
      usage: {
        totalLogs: totalUsageLogs,
        recentTokens,
        recentRevenue
      },
      revenue: {
        total: totalRevenue._sum.totalCost || 0
      }
    })
    
  } catch (error) {
    console.error('Get admin stats error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
