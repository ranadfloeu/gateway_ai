import { NextResponse } from 'next/server'
import { db, withRetry, startDatabaseKeepAlive, checkDatabaseConnection } from '@/lib/db'

// Health check endpoint to keep server and database connection alive
// Called periodically by the frontend to prevent idle disconnections

// Start database keep-alive on first request
let keepAliveStarted = false

export async function GET() {
  try {
    // Start keep-alive service if not already started
    if (!keepAliveStarted) {
      startDatabaseKeepAlive()
      keepAliveStarted = true
    }
    
    // Ping database to keep connection alive
    const dbHealthy = await checkDatabaseConnection()
    
    if (dbHealthy) {
      return NextResponse.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        database: 'connected'
      })
    } else {
      return NextResponse.json({
        status: 'degraded',
        timestamp: new Date().toISOString(),
        database: 'reconnecting'
      })
    }
  } catch (error) {
    console.error('[Health Check] Error:', error)
    
    return NextResponse.json({
      status: 'error',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}
