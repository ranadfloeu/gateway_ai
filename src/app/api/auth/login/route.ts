import { NextRequest, NextResponse } from 'next/server'
import { loginUser } from '@/lib/auth'
import { z } from 'zod'

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required')
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    const validated = loginSchema.safeParse(body)
    
    if (!validated.success) {
      return NextResponse.json(
        { error: 'Validation error', details: validated.error.errors },
        { status: 400 }
      )
    }
    
    const result = await loginUser(validated.data.email, validated.data.password)
    
    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 401 }
      )
    }
    
    return NextResponse.json({
      success: true,
      user: result.user
    })
    
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
