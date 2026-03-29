import { NextResponse } from 'next/server'
import { getCurrentUser, updateUserSession, refreshUserSession } from '@/lib/auth'

export async function GET() {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated', authenticated: false },
        { status: 401 }
      )
    }
    
    // Get fresh user data from database
    let freshUser = null
    
    try {
      freshUser = await updateUserSession(user.id)
    } catch (dbError) {
      console.error('Database error in /api/auth/me:', dbError)
      // If database fails, return the user from token (session still valid)
      return NextResponse.json({
        user: user,
        warning: 'Database temporarily unavailable'
      })
    }
    
    if (!freshUser) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }
    
    // Refresh the session token to extend session duration
    try {
      await refreshUserSession(user.id)
    } catch (refreshError) {
      console.error('Token refresh error:', refreshError)
      // Continue even if refresh fails - session is still valid
    }
    
    return NextResponse.json({
      user: freshUser,
      authenticated: true
    })
    
  } catch (error) {
    console.error('Get user error:', error)
    return NextResponse.json(
      { error: 'Internal server error', authenticated: false },
      { status: 500 }
    )
  }
}
