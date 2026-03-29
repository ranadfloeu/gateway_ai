import { db } from './db'

interface RateLimitConfig {
  windowMs: number // Time window in milliseconds
  maxRequests: number // Maximum requests per window
}

interface RateLimitResult {
  success: boolean
  limit: number
  remaining: number
  reset: Date
}

// Default rate limits by endpoint type
const DEFAULT_LIMITS: Record<string, RateLimitConfig> = {
  chat: { windowMs: 60 * 1000, maxRequests: 20 }, // 20 requests per minute
  api: { windowMs: 60 * 1000, maxRequests: 60 }, // 60 requests per minute
  admin: { windowMs: 60 * 1000, maxRequests: 100 } // 100 requests per minute
}

export async function checkRateLimit(
  identifier: string,
  endpoint: string = 'api',
  customLimit?: RateLimitConfig
): Promise<RateLimitResult> {
  const config = customLimit || DEFAULT_LIMITS[endpoint] || DEFAULT_LIMITS.api
  
  const now = new Date()
  const windowStart = new Date(now.getTime() - config.windowMs)
  
  // Clean old entries and get current count
  try {
    // Delete old entries
    await db.rateLimitLog.deleteMany({
      where: {
        identifier,
        windowStart: { lt: windowStart }
      }
    })
    
    // Count current requests in window
    const count = await db.rateLimitLog.count({
      where: {
        identifier,
        endpoint,
        windowStart: { gte: windowStart }
      }
    })
    
    const remaining = Math.max(0, config.maxRequests - count)
    const reset = new Date(now.getTime() + config.windowMs)
    
    if (count >= config.maxRequests) {
      return {
        success: false,
        limit: config.maxRequests,
        remaining: 0,
        reset
      }
    }
    
    // Log this request
    await db.rateLimitLog.create({
      data: {
        identifier,
        endpoint,
        requestCount: 1,
        windowStart: now
      }
    })
    
    return {
      success: true,
      limit: config.maxRequests,
      remaining: remaining - 1,
      reset
    }
  } catch (error) {
    console.error('Rate limit check error:', error)
    // On error, allow the request
    return {
      success: true,
      limit: config.maxRequests,
      remaining: config.maxRequests,
      reset: new Date(now.getTime() + config.windowMs)
    }
  }
}

// Check IP-based rate limit (for unauthenticated requests)
export async function checkIpRateLimit(
  ip: string,
  endpoint: string = 'api'
): Promise<RateLimitResult> {
  return checkRateLimit(`ip:${ip}`, endpoint)
}

// Check API key rate limit
export async function checkApiKeyRateLimit(
  apiKeyId: string,
  endpoint: string = 'api'
): Promise<RateLimitResult> {
  return checkRateLimit(`key:${apiKeyId}`, endpoint)
}

// Check user rate limit
export async function checkUserRateLimit(
  userId: string,
  endpoint: string = 'api'
): Promise<RateLimitResult> {
  return checkRateLimit(`user:${userId}`, endpoint)
}

// Get client IP from request
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  const realIp = request.headers.get('x-real-ip')
  
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }
  
  if (realIp) {
    return realIp.trim()
  }
  
  return 'unknown'
}

// Rate limit headers
export function getRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Limit': result.limit.toString(),
    'X-RateLimit-Remaining': result.remaining.toString(),
    'X-RateLimit-Reset': Math.floor(result.reset.getTime() / 1000).toString()
  }
}
