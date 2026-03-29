import { NextResponse } from 'next/server'
import { gateway } from '@/lib/gateway'

export async function GET() {
  try {
    const models = await gateway.getAvailableModels()
    
    // Return models directly for our dashboard (not OpenAI format)
    return NextResponse.json({
      object: 'list',
      data: models.map(m => ({
        id: m.id,
        name: m.name,
        displayName: m.displayName,
        provider: m.provider,
        contextLength: m.contextLength,
        maxOutput: m.maxOutput,
        pricing: m.pricing
      }))
    })
    
  } catch (error) {
    console.error('Get models error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
