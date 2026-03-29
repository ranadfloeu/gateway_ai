import { db, withRetry, checkDatabaseConnection } from './db'
import { cookies } from 'next/headers'
import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production'

// Session duration: 365 days (1 year)
const SESSION_DURATION = '365d'
const SESSION_MAX_AGE = 60 * 60 * 24 * 365 // 365 days in seconds

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'your-secret-key-change-in-production') {
  console.warn('⚠️ JWT_SECRET not set or using default. Please set a secure secret in production!')
}

export interface UserSession {
  id: string
  email: string
  name: string | null
  role: string
  balance: number
}

// Hash password
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

// Verify password
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword)
}

// Generate JWT token - Long session (1 year)
export async function generateToken(user: UserSession): Promise<string> {
  const secret = new TextEncoder().encode(JWT_SECRET)
  
  const token = await new SignJWT({ 
    id: user.id, 
    email: user.email, 
    name: user.name,
    role: user.role,
    balance: user.balance 
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(SESSION_DURATION) // 365 days
    .sign(secret)
  
  return token
}

// Verify JWT token
export async function verifyToken(token: string): Promise<UserSession | null> {
  try {
    const secret = new TextEncoder().encode(JWT_SECRET)
    const { payload } = await jwtVerify(token, secret)
    
    return {
      id: payload.id as string,
      email: payload.email as string,
      name: payload.name as string | null,
      role: payload.role as string,
      balance: payload.balance as number
    }
  } catch (error) {
    // Token expired or invalid - this is normal behavior
    return null
  }
}

// Get current user from cookies
export async function getCurrentUser(): Promise<UserSession | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value
    
    if (!token) {
      console.log('No auth_token cookie found')
      return null
    }
    
    const user = await verifyToken(token)
    return user
  } catch (error) {
    console.error('getCurrentUser error:', error)
    return null
  }
}

// Set auth cookie - Long session (1 year)
export async function setAuthCookie(token: string) {
  try {
    const cookieStore = await cookies()
    cookieStore.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // Secure only in production
      sameSite: 'lax',
      maxAge: SESSION_MAX_AGE, // 365 days
      path: '/', // Available on all pages
    })
    console.log('[Auth] Cookie set successfully')
  } catch (error) {
    console.error('[Auth] Failed to set cookie:', error)
    throw error
  }
}

// Clear auth cookie
export async function clearAuthCookie() {
  try {
    const cookieStore = await cookies()
    cookieStore.set('auth_token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    })
  } catch (error) {
    console.error('[Auth] Failed to clear cookie:', error)
  }
}

// Login user
export async function loginUser(email: string, password: string): Promise<{ success: boolean; error?: string; user?: UserSession }> {
  console.log('[Auth] Login attempt for:', email)
  
  try {
    // First check database connection
    const dbConnected = await checkDatabaseConnection()
    if (!dbConnected) {
      console.error('[Auth] Database connection failed')
      return { success: false, error: 'Database connection error. Please try again.' }
    }
    
    // Find user
    const user = await withRetry(() => 
      db.user.findUnique({
        where: { email: email.toLowerCase().trim() }
      })
    )
    
    if (!user) {
      console.log('[Auth] User not found:', email)
      return { success: false, error: 'Invalid email or password' }
    }
    
    if (user.status !== 'active') {
      console.log('[Auth] User account not active:', email, user.status)
      return { success: false, error: 'Account is suspended or banned' }
    }
    
    // Verify password
    const isValid = await verifyPassword(password, user.password)
    
    if (!isValid) {
      console.log('[Auth] Invalid password for:', email)
      return { success: false, error: 'Invalid email or password' }
    }
    
    // Create session
    const userSession: UserSession = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      balance: user.balance
    }
    
    // Generate and set token
    const token = await generateToken(userSession)
    await setAuthCookie(token)
    
    console.log('[Auth] ✅ Login successful for:', email)
    return { success: true, user: userSession }
    
  } catch (error: any) {
    console.error('[Auth] Login error:', error)
    
    // Check for specific error types
    if (error?.code === 'P1001' || error?.code === 'P1002' || error?.message?.includes('Connection')) {
      return { success: false, error: 'Database connection error. Please try again.' }
    }
    
    return { success: false, error: 'Login failed. Please try again.' }
  }
}

// Register user
export async function registerUser(email: string, password: string, name?: string): Promise<{ success: boolean; error?: string; user?: UserSession }> {
  console.log('[Auth] Registration attempt for:', email)
  
  try {
    // First check database connection
    const dbConnected = await checkDatabaseConnection()
    if (!dbConnected) {
      console.error('[Auth] Database connection failed')
      return { success: false, error: 'Database connection error. Please try again.' }
    }
    
    // Check if user exists
    const existingUser = await withRetry(() =>
      db.user.findUnique({
        where: { email: email.toLowerCase().trim() }
      })
    )
    
    if (existingUser) {
      console.log('[Auth] Email already registered:', email)
      return { success: false, error: 'Email already registered' }
    }
    
    // Hash password
    const hashedPassword = await hashPassword(password)
    
    // Create user
    const user = await withRetry(() =>
      db.user.create({
        data: {
          email: email.toLowerCase().trim(),
          password: hashedPassword,
          name: name || email.split('@')[0],
          role: 'user',
          balance: 5.0 // Give $5 starting balance
        }
      })
    )
    
    // Create session
    const userSession: UserSession = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      balance: user.balance
    }
    
    // Generate and set token
    const token = await generateToken(userSession)
    await setAuthCookie(token)
    
    console.log('[Auth] ✅ Registration successful for:', email)
    return { success: true, user: userSession }
    
  } catch (error: any) {
    console.error('[Auth] Registration error:', error)
    
    if (error?.code === 'P1001' || error?.code === 'P1002' || error?.message?.includes('Connection')) {
      return { success: false, error: 'Database connection error. Please try again.' }
    }
    
    return { success: false, error: 'Registration failed. Please try again.' }
  }
}

// Logout user
export async function logoutUser() {
  await clearAuthCookie()
  console.log('[Auth] ✅ Logout successful')
}

// Update user session in database
export async function updateUserSession(userId: string): Promise<UserSession | null> {
  try {
    const user = await withRetry(() =>
      db.user.findUnique({
        where: { id: userId }
      })
    )
    
    if (!user) return null
    
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      balance: user.balance
    }
  } catch (error) {
    console.error('[Auth] Update user session error:', error)
    return null
  }
}

// Refresh token - extend session
export async function refreshUserSession(userId: string): Promise<string | null> {
  try {
    const user = await withRetry(() =>
      db.user.findUnique({
        where: { id: userId }
      })
    )
    
    if (!user) return null
    
    const userSession: UserSession = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      balance: user.balance
    }
    
    const token = await generateToken(userSession)
    await setAuthCookie(token)
    
    return token
  } catch (error) {
    console.error('[Auth] Refresh session error:', error)
    return null
  }
}
