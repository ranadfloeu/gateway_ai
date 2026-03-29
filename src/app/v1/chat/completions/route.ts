import { NextRequest, NextResponse } from 'next/server'
import { gateway } from '@/lib/gateway'
import { checkApiKeyRateLimit, getRateLimitHeaders } from '@/lib/rate-limit'
import { z } from 'zod'

const chatRequestSchema = z.object({
  model: z.string(),
  messages: z.array(z.object({
    role: z.enum(['system', 'user', 'assistant']),
    content: z.string()
  })),
  temperature: z.number().optional(),
  max_tokens: z.number().optional(),
  stream: z.boolean().optional().default(false)
})

// Helper to add CORS headers
function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  }
}

// Helper to extract API key from Authorization header
function extractApiKey(authHeader: string | null): string | null {
  if (!authHeader) return null
  
  // Support both "Bearer sk-..." and just "sk-..."
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.replace('Bearer ', '')
  }
  
  // Direct key format
  if (authHeader.startsWith('sk-')) {
    return authHeader
  }
  
  return null
}

export async function POST(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    // Get API key from header
    const authHeader = request.headers.get('authorization')
    const apiKey = extractApiKey(authHeader)
    
    if (!apiKey) {
      return NextResponse.json(
        { error: { message: 'Missing or invalid API key. Use: Authorization: Bearer sk-... or Authorization: sk-...', type: 'invalid_request_error' } },
        { status: 401, headers: corsHeaders() }
      )
    }
    
    // Validate API key
    let keyInfo
    try {
      keyInfo = await gateway.validateApiKey(apiKey)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid API key'
      return NextResponse.json(
        { error: { message, type: 'invalid_request_error' } },
        { status: 403, headers: corsHeaders() }
      )
    }
    
    if (!keyInfo) {
      return NextResponse.json(
        { error: { message: 'Invalid API key', type: 'invalid_request_error' } },
        { status: 401, headers: corsHeaders() }
      )
    }
    
    // Check rate limit
    const rateLimitResult = await checkApiKeyRateLimit(keyInfo.apiKeyId, 'api')
    
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { 
          error: { 
            message: 'Rate limit exceeded. Please try again later.', 
            type: 'rate_limit_error' 
          } 
        },
        { 
          status: 429,
          headers: { ...corsHeaders(), ...getRateLimitHeaders(rateLimitResult) }
        }
      )
    }
    
    // Parse request body
    const body = await request.json()
    const validated = chatRequestSchema.safeParse(body)
    
    if (!validated.success) {
      return NextResponse.json(
        { error: { message: 'Invalid request', details: validated.error.errors, type: 'invalid_request_error' } },
        { status: 400, headers: corsHeaders() }
      )
    }
    
    // Check user balance
    const hasBalance = await gateway.checkUserBalance(keyInfo.userId)
    
    if (!hasBalance) {
      return NextResponse.json(
        { error: { message: 'Insufficient balance. Please add funds to your account.', type: 'insufficient_quota_error' } },
        { status: 402, headers: corsHeaders() }
      )
    }
    
    // Handle streaming request
    if (validated.data.stream) {
      return handleStreamingRequest(validated.data, keyInfo.userId, keyInfo.apiKeyId)
    }
    
    // Make non-streaming request through gateway
    const result = await gateway.makeRequest(
      validated.data,
      keyInfo.userId,
      keyInfo.apiKeyId
    )
    
    // Return OpenAI-compatible response with rate limit headers
    return NextResponse.json(result.response, {
      headers: { ...corsHeaders(), ...getRateLimitHeaders(rateLimitResult) }
    })
    
  } catch (error) {
    const responseTime = Date.now() - startTime
    console.error('Gateway error:', error, `(${responseTime}ms)`)
    
    const message = error instanceof Error ? error.message : 'Internal server error'
    
    return NextResponse.json(
      { error: { message, type: 'api_error' } },
      { status: 500, headers: corsHeaders() }
    )
  }
}

// Handle streaming requests with automatic key rotation
async function handleStreamingRequest(
  request: { model: string; messages: Array<{ role: string; content: string }>; temperature?: number; max_tokens?: number },
  userId: string,
  apiKeyId: string
): Promise<Response> {
  try {
    const { stream } = await gateway.makeStreamingRequest(request, userId, apiKeyId)
    
    // Create a TransformStream for SSE
    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const content = chunk.choices?.[0]?.delta?.content
            if (content) {
              const sseData = `data: ${JSON.stringify({
                id: `chatcmpl-${Date.now()}`,
                object: 'chat.completion.chunk',
                created: Math.floor(Date.now() / 1000),
                model: request.model,
                choices: [{
                  index: 0,
                  delta: { content },
                  finish_reason: null
                }]
              })}\n\n`
              controller.enqueue(encoder.encode(sseData))
            }
          }
          
          // Send final chunk
          controller.enqueue(encoder.encode('data: [DONE]\n\n'))
          controller.close()
        } catch (error) {
          console.error('Stream error:', error)
          controller.error(error)
        }
      }
    })
    
    return new Response(readable, {
      headers: {
        ...corsHeaders(),
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      }
    })
    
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
