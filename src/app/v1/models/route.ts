import { NextRequest, NextResponse } from 'next/server'
import { gateway } from '@/lib/gateway'

// Helper to add CORS headers
function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  }
}

// Helper to extract API key from Authorization header
function extractApiKey(authHeader: string | null): string | null {
  if (!authHeader) return null
  
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.replace('Bearer ', '')
  }
  
  if (authHeader.startsWith('sk-')) {
    return authHeader
  }
  
  return null
}

export async function GET(request: NextRequest) {
  try {
    // Get API key from header (optional for models endpoint)
    const authHeader = request.headers.get('authorization')
    const apiKey = extractApiKey(authHeader)
    
    // If API key provided, validate it
    if (apiKey) {
      const keyInfo = await gateway.validateApiKey(apiKey)
      if (!keyInfo) {
        return NextResponse.json(
          { error: { message: 'Invalid API key', type: 'invalid_request_error' } },
          { status: 401, headers: corsHeaders() }
        )
      }
    }
    
    // Get available models
    const models = await gateway.getAvailableModels()
    
    // Format as OpenAI-compatible response
    const response = {
      object: 'list',
      data: models.map(model => ({
        id: model.id,
        object: 'model',
        created: Math.floor(Date.now() / 1000),
        owned_by: model.provider,
        permission: [],
        root: model.id,
        parent: null,
        context_length: model.contextLength,
        max_output: model.maxOutput,
        pricing: model.pricing
      }))
    }
    
    return NextResponse.json(response, { headers: corsHeaders() })
    
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error'
    return NextResponse.json(
      { error: { message, type: 'api_error' } },
      { status: 500, headers: corsHeaders() }
    )
  }
}

// Handle OPTIONS for CORS preflight
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: corsHeaders()
  })
}
