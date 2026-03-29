import { NextResponse } from 'next/server'

// Helper to add CORS headers
function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  }
}

export async function GET() {
  return NextResponse.json({
    id: 'ai-gateway-v1',
    object: 'api.root',
    version: '1.0.0',
    name: 'AI Gateway API',
    description: 'OpenAI-compatible API for accessing multiple AI providers',
    endpoints: {
      chat: {
        completions: {
          url: '/v1/chat/completions',
          method: 'POST',
          description: 'Create a chat completion'
        }
      },
      models: {
        list: {
          url: '/v1/models',
          method: 'GET',
          description: 'List available models'
        }
      }
    },
    documentation: 'https://platform.openai.com/docs/api-reference',
    authentication: {
      type: 'Bearer Token',
      header: 'Authorization: Bearer sk-...'
    }
  }, { headers: corsHeaders() })
}

// Handle POST - redirect to correct endpoint
export async function POST() {
  return NextResponse.json({
    error: {
      message: 'Invalid endpoint. Use /v1/chat/completions for chat completions.',
      type: 'invalid_request_error',
      hint: 'POST requests should be sent to /v1/chat/completions'
    }
  }, { status: 404, headers: corsHeaders() })
}

// Handle OPTIONS for CORS preflight
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: corsHeaders()
  })
}
