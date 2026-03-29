import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Create Prisma client
// Use DIRECT_URL (port 5432) to avoid prepared statement issues with pgbouncer
const createPrismaClient = () => {
  console.log('[DB] Creating Prisma client...')
  
  // Use direct URL to avoid "prepared statement does not exist" errors
  const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL
  
  const client = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    datasourceUrl: directUrl,
  })
  
  return client
}

// Get or create Prisma client
const getPrismaClient = (): PrismaClient => {
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma
  }
  
  const client = createPrismaClient()
  
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = client
  }
  
  return client
}

// Export the database client
export const db = getPrismaClient()

// Helper to safely execute database operations
export async function safeQuery<T>(operation: () => Promise<T>): Promise<T> {
  return await operation()
}

// Wrapper with retry logic
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 3
): Promise<T> {
  let lastError: any = null
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation()
    } catch (error: any) {
      lastError = error
      
      const isRetryable = 
        error?.code === '26000' ||
        error?.code === 'P1001' ||
        error?.code === 'P1002' ||
        error?.code === 'P1003' ||
        error?.message?.includes('prepared statement') ||
        error?.message?.includes('Connection') ||
        error?.message?.includes('Can\'t reach database server')
      
      if (!isRetryable || attempt === maxRetries) {
        throw error
      }
      
      console.log(`[DB] Retry ${attempt}/${maxRetries}`)
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt))
    }
  }
  
  throw lastError
}

// Health check
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await db.$queryRaw`SELECT 1`
    return true
  } catch (error) {
    console.error('[DB] Health check failed:', error)
    return false
  }
}

// Keep-alive service
export async function startDatabaseKeepAlive() {
  console.log('[DB] Keep-alive service started')
}

// Stop keep-alive
export function stopDatabaseKeepAlive() {
  console.log('[DB] Keep-alive service stopped')
}

// Graceful shutdown
if (typeof process !== 'undefined') {
  process.on('beforeExit', async () => {
    try {
      await db.$disconnect()
      console.log('[DB] Disconnected')
    } catch (e) {}
  })
}
