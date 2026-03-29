import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

// Get user balance and stats
export async function GET() {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }
    
    const userData = await db.user.findUnique({
      where: { id: user.id },
      select: {
        balance: true,
        dailyTokensUsed: true,
        dailyTokensLimit: true,
        lastTokenReset: true
      }
    })
    
    if (!userData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }
    
    // Check if we need to reset daily tokens
    const now = new Date()
    const lastReset = new Date(userData.lastTokenReset)
    const hoursSinceReset = (now.getTime() - lastReset.getTime()) / (1000 * 60 * 60)
    
    if (hoursSinceReset >= 24) {
      await db.user.update({
        where: { id: user.id },
        data: {
          dailyTokensUsed: 0,
          lastTokenReset: now
        }
      })
      userData.dailyTokensUsed = 0
    }
    
    return NextResponse.json({
      balance: userData.balance,
      dailyTokensUsed: userData.dailyTokensUsed,
      dailyTokensLimit: userData.dailyTokensLimit,
      remainingDailyTokens: userData.dailyTokensLimit - userData.dailyTokensUsed
    })
    
  } catch (error) {
    console.error('Get balance error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
