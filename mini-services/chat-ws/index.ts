import { WebSocketServer, WebSocket } from 'ws'
import http from 'http'
import jwt from 'jsonwebtoken'

const PORT = 3002
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production'

// Use the main app's API for database operations
const MAIN_APP_URL = 'http://localhost:3000'

const clients = new Map<WebSocket, { userId: string; token: string }>()

// Create servers
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end('Chat WebSocket Service')
})

const wss = new WebSocketServer({ server, path: '/' })

wss.on('connection', (ws) => {
  console.log('New WebSocket connection')
  
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString())
      await handleMessage(ws, message)
    } catch (err) {
      console.error('Message error:', err)
      send(ws, { type: 'error', error: 'Invalid message' })
    }
  })

  ws.on('close', () => {
    console.log('WebSocket closed')
    clients.delete(ws)
  })

  ws.on('error', (err) => {
    console.error('WebSocket error:', err)
    clients.delete(ws)
  })
})

function send(ws: WebSocket, data: object) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data))
  }
}

async function handleMessage(ws: WebSocket, message: any) {
  const { type, token, model, messages, conversationId } = message

  switch (type) {
    case 'auth':
      try {
        const decoded = jwt.verify(token, JWT_SECRET) as { userId: string }
        clients.set(ws, { userId: decoded.userId, token })
        send(ws, { type: 'auth', status: 'ok' })
        console.log('User authenticated:', decoded.userId)
      } catch (err) {
        console.error('Auth error:', err)
        send(ws, { type: 'error', error: 'Invalid token' })
      }
      break

    case 'chat':
      const client = clients.get(ws)
      if (!client) {
        send(ws, { type: 'error', error: 'Not authenticated' })
        return
      }
      await processChat(ws, client.token, model, messages, conversationId)
      break

    default:
      send(ws, { type: 'error', error: 'Unknown message type' })
  }
}

async function processChat(
  ws: WebSocket,
  token: string,
  modelName: string,
  messages: Array<{ role: string; content: string }>,
  conversationId?: string
) {
  try {
    // Use the main app's streaming API
    const response = await fetch(`${MAIN_APP_URL}/api/chat-stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `auth_token=${token}`
      },
      body: JSON.stringify({
        model: modelName,
        messages,
        conversationId: conversationId || null
      })
    })

    if (!response.ok) {
      const error = await response.text()
      send(ws, { type: 'error', error: `Server error: ${response.status}` })
      return
    }

    // Stream the response
    const reader = response.body?.getReader()
    if (!reader) {
      send(ws, { type: 'error', error: 'No stream' })
      return
    }

    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const t = line.trim()
        if (!t || t.startsWith(':')) continue
        if (!t.startsWith('data: ')) continue
        
        const d = t.slice(6)
        
        try {
          const parsed = JSON.parse(d)
          // Forward the message to WebSocket client
          send(ws, parsed)
        } catch {}
      }
    }

  } catch (err) {
    console.error('Chat error:', err)
    send(ws, { type: 'error', error: err instanceof Error ? err.message : 'Unknown error' })
  }
}

server.listen(PORT, () => {
  console.log(`Chat WebSocket running on port ${PORT}`)
})
