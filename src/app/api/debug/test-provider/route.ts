import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(request: Request) {
  const body = await request.json()
  const { providerName, stream = true } = body
  
  try {
    const provider = await db.provider.findFirst({
      where: { name: providerName || 'atlascloud' }
    })
    
    if (!provider) {
      return NextResponse.json({ error: 'Provider not found' })
    }
    
    const keys = await db.providerKey.findMany({
      where: { providerId: provider.id, status: 'active' }
    })
    
    if (keys.length === 0) {
      return NextResponse.json({ error: 'No active keys' })
    }
    
    // Test the API
    const key = keys[0]
    const apiUrl = provider.baseUrl + '/chat/completions'
    
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key.key}`,
      },
      body: JSON.stringify({
        model: 'zai-org/glm-5',
        messages: [{ role: 'user', content: 'say hello' }],
        stream: stream
      })
    })
    
    if (!response.ok) {
      const text = await response.text()
      return NextResponse.json({
        error: 'API error',
        status: response.status,
        response: text.substring(0, 500)
      })
    }
    
    if (!stream) {
      const data = await response.json()
      return NextResponse.json({
        success: true,
        streaming: false,
        content: data.choices?.[0]?.message?.content?.substring(0, 200)
      })
    }
    
    // For streaming, read a few chunks
    const reader = response.body?.getReader()
    if (!reader) {
      return NextResponse.json({ error: 'No reader' })
    }
    
    const decoder = new TextDecoder()
    let result = ''
    let chunks = 0
    
    while (chunks < 5) {
      const { done, value } = await reader.read()
      if (done) break
      result += decoder.decode(value, { stream: true })
      chunks++
    }
    
    reader.cancel()
    
    return NextResponse.json({
      success: true,
      streaming: true,
      chunksReceived: chunks,
      sample: result.substring(0, 300)
    })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
