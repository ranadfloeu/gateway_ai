import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

// Seed default docs (admin only)
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if docs already exist
    const existing = await db.doc.count()
    if (existing > 0) {
      return NextResponse.json({ message: 'Docs already seeded', count: existing })
    }

    // Default docs
    const docs = [
      {
        slug: 'introduction',
        title: 'Introduction',
        content: `# Introduction

Welcome to AI Gateway API! We provide a unified API to access multiple AI models from different providers.

## What is AI Gateway?

AI Gateway is a single API endpoint that gives you access to 50+ AI models including:
- GPT-4, GPT-4 Turbo
- Claude 3 (Opus, Sonnet, Haiku)
- DeepSeek V3
- LLaMA 3
- And many more!

## Why Use AI Gateway?

### Unified API
Use one API key to access all models. No need to manage multiple subscriptions.

### Automatic Failover
If one provider is down, we automatically switch to another available provider.

### Cost Optimization
Pay only for what you use with transparent pricing across all models.

### Rate Limiting
Built-in rate limiting to protect your applications from unexpected costs.

## Quick Start

\`\`\`python
from openai import OpenAI

client = OpenAI(
    api_key="sk-your-gateway-key",
    base_url="https://your-domain.com/v1"
)

response = client.chat.completions.create(
    model="deepseek-v3",
    messages=[{"role": "user", "content": "Hello!"}]
)

print(response.choices[0].message.content)
\`\`\`

## Next Steps

- [Authentication](/docs/authentication) - Learn how to authenticate your requests
- [Chat Completions](/docs/chat-completions) - Create chat completions
- [Models](/docs/models) - View available models
`,
        category: 'Getting Started',
        order: 1,
        icon: 'Rocket',
        description: 'Introduction to AI Gateway API',
        isPublished: true
      },
      {
        slug: 'authentication',
        title: 'Authentication',
        content: `# Authentication

AI Gateway uses API keys to authenticate requests. You can manage your API keys in the Dashboard.

## API Key Format

All API keys start with \`sk-live-\` for production keys or \`sk-test-\` for test keys.

\`\`\`
sk-live-c6eb46ed777f3695f59f739447a5e0886976ceb3c9fc0d7501c48ab39541a9c8
\`\`\`

## Using API Keys

### In Headers

Include your API key in the \`Authorization\` header:

\`\`\`bash
curl https://your-domain.com/v1/chat/completions \\
  -H "Authorization: Bearer sk-your-api-key" \\
  -H "Content-Type: application/json" \\
  -d '{"model": "gpt-4", "messages": [{"role": "user", "content": "Hello"}]}'
\`\`\`

### With OpenAI SDK

\`\`\`python
from openai import OpenAI

client = OpenAI(
    api_key="sk-your-api-key",
    base_url="https://your-domain.com/v1"
)
\`\`\`

### With JavaScript/TypeScript

\`\`\`javascript
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: 'sk-your-api-key',
  baseURL: 'https://your-domain.com/v1',
});
\`\`\`

## Security Best Practices

1. **Never expose API keys in client-side code**
2. **Use environment variables** to store API keys
3. **Rotate keys regularly** for enhanced security
4. **Use separate keys** for development and production

## Rate Limits

| Plan | Requests/min | Tokens/day |
|------|-------------|------------|
| Free | 20 | 20,000 |
| Pro | 100 | 500,000 |
| Enterprise | Unlimited | Unlimited |

## Errors

| Code | Description |
|------|-------------|
| 401 | Invalid API key |
| 403 | Insufficient permissions |
| 429 | Rate limit exceeded |
| 402 | Insufficient balance |
`,
        category: 'Getting Started',
        order: 2,
        icon: 'Key',
        description: 'How to authenticate API requests',
        isPublished: true
      },
      {
        slug: 'chat-completions',
        title: 'Chat Completions',
        content: `# Chat Completions

Create chat completions using the OpenAI-compatible API.

## Endpoint

\`\`\`
POST /v1/chat/completions
\`\`\`

## Request Body

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| model | string | Yes | Model ID to use |
| messages | array | Yes | Array of message objects |
| temperature | number | No | Sampling temperature (0-2) |
| max_tokens | integer | No | Maximum tokens to generate |
| stream | boolean | No | Enable streaming (default: false) |
| top_p | number | No | Nucleus sampling parameter |
| stop | string/array | No | Stop sequences |

## Example Request

### Non-Streaming

\`\`\`bash
curl https://your-domain.com/v1/chat/completions \\
  -H "Authorization: Bearer sk-your-api-key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "deepseek-v3",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "Hello!"}
    ]
  }'
\`\`\`

### Streaming

\`\`\`bash
curl https://your-domain.com/v1/chat/completions \\
  -H "Authorization: Bearer sk-your-api-key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "deepseek-v3",
    "messages": [{"role": "user", "content": "Hello!"}],
    "stream": true
  }'
\`\`\`

## Response Format

\`\`\`json
{
  "id": "chatcmpl-123",
  "object": "chat.completion",
  "created": 1677652288,
  "model": "deepseek-v3",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "Hello! How can I help you today?"
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 9,
    "total_tokens": 19
  }
}
\`\`\`

## Python Example

\`\`\`python
from openai import OpenAI

client = OpenAI(
    api_key="sk-your-api-key",
    base_url="https://your-domain.com/v1"
)

# Non-streaming
response = client.chat.completions.create(
    model="deepseek-v3",
    messages=[{"role": "user", "content": "Hello!"}]
)
print(response.choices[0].message.content)

# Streaming
stream = client.chat.completions.create(
    model="deepseek-v3",
    messages=[{"role": "user", "content": "Hello!"}],
    stream=True
)
for chunk in stream:
    if chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="")
\`\`\`

## Supported Models

All models in our catalog support chat completions. See Models for the full list.
`,
        category: 'API Reference',
        order: 1,
        icon: 'MessageSquare',
        description: 'Create chat completions with AI models',
        isPublished: true
      },
      {
        slug: 'models-doc',
        title: 'Models',
        content: `# Models

List and use available AI models.

## List Models

\`\`\`
GET /v1/models
\`\`\`

### Example

\`\`\`bash
curl https://your-domain.com/v1/models \\
  -H "Authorization: Bearer sk-your-api-key"
\`\`\`

### Response

\`\`\`json
{
  "object": "list",
  "data": [
    {
      "id": "deepseek-v3",
      "object": "model",
      "created": 1700000000,
      "owned_by": "deepseek",
      "context_length": 64000,
      "pricing": {
        "input": 0.14,
        "output": 0.28
      }
    }
  ]
}
\`\`\`

## Popular Models

### DeepSeek V3

| Property | Value |
|----------|-------|
| Context Length | 64,000 tokens |
| Input Price | $0.14 / 1M tokens |
| Output Price | $0.28 / 1M tokens |
| Best For | General purpose, coding |

### GPT-4 Turbo

| Property | Value |
|----------|-------|
| Context Length | 128,000 tokens |
| Input Price | $10.00 / 1M tokens |
| Output Price | $30.00 / 1M tokens |
| Best For | Complex reasoning |

### Claude 3 Opus

| Property | Value |
|----------|-------|
| Context Length | 200,000 tokens |
| Input Price | $15.00 / 1M tokens |
| Output Price | $75.00 / 1M tokens |
| Best For | Advanced reasoning, analysis |

### LLaMA 3 70B

| Property | Value |
|----------|-------|
| Context Length | 8,000 tokens |
| Input Price | $0.70 / 1M tokens |
| Output Price | $0.90 / 1M tokens |
| Best For | Open source, cost-effective |

## Model Selection Tips

1. **For coding**: Use DeepSeek V3 or GPT-4
2. **For analysis**: Use Claude 3 Opus
3. **For cost savings**: Use DeepSeek V3 or LLaMA 3
4. **For long context**: Use Claude 3 (200K tokens)

## Pricing Format

Prices are in USD per 1 million tokens:
- \`input\`: Price for input/prompt tokens
- \`output\`: Price for output/completion tokens
`,
        category: 'API Reference',
        order: 2,
        icon: 'Cpu',
        description: 'Available AI models and their specifications',
        isPublished: true
      },
      {
        slug: 'errors',
        title: 'Error Handling',
        content: `# Error Handling

API errors follow OpenAI's error format.

## Error Response Format

\`\`\`json
{
  "error": {
    "message": "Invalid API key provided",
    "type": "invalid_request_error",
    "code": "invalid_api_key"
  }
}
\`\`\`

## Error Types

| Type | Description |
|------|-------------|
| \`invalid_request_error\` | Invalid request parameters |
| \`authentication_error\` | Invalid or missing API key |
| \`permission_error\` | Insufficient permissions |
| \`not_found_error\` | Resource not found |
| \`rate_limit_error\` | Rate limit exceeded |
| \`api_error\` | Server error |

## HTTP Status Codes

| Code | Description |
|------|-------------|
| 400 | Bad Request - Invalid parameters |
| 401 | Unauthorized - Invalid API key |
| 402 | Payment Required - Insufficient balance |
| 403 | Forbidden - Permission denied |
| 404 | Not Found - Resource not found |
| 429 | Too Many Requests - Rate limit exceeded |
| 500 | Internal Server Error |
| 502 | Bad Gateway - Provider error |
| 503 | Service Unavailable |

## Handling Errors

### Python

\`\`\`python
from openai import OpenAI, APIError, RateLimitError

client = OpenAI(
    api_key="sk-your-api-key",
    base_url="https://your-domain.com/v1"
)

try:
    response = client.chat.completions.create(
        model="deepseek-v3",
        messages=[{"role": "user", "content": "Hello"}]
    )
except RateLimitError as e:
    print(f"Rate limit: {e}")
    # Wait and retry
except APIError as e:
    print(f"API error: {e}")
\`\`\`

### JavaScript

\`\`\`javascript
try {
  const response = await client.chat.completions.create({
    model: 'deepseek-v3',
    messages: [{ role: 'user', content: 'Hello' }],
  });
} catch (error) {
  if (error.status === 429) {
    console.log('Rate limit exceeded');
  } else if (error.status === 402) {
    console.log('Insufficient balance');
  } else {
    console.log('Error:', error.message);
  }
}
\`\`\`

## Retry Logic

For transient errors (5xx), implement exponential backoff:

\`\`\`python
import time
import random

def retry_with_backoff(func, max_retries=3):
    for attempt in range(max_retries):
        try:
            return func()
        except Exception as e:
            if attempt == max_retries - 1:
                raise
            wait = (2 ** attempt) + random.random()
            time.sleep(wait)
\`\`\`
`,
        category: 'API Reference',
        order: 3,
        icon: 'AlertCircle',
        description: 'How to handle API errors',
        isPublished: true
      },
      {
        slug: 'rate-limits',
        title: 'Rate Limits',
        content: `# Rate Limits

AI Gateway implements rate limits to ensure fair usage and platform stability.

## Default Limits

| Plan | Requests/minute | Tokens/day |
|------|-----------------|------------|
| Free | 20 | 20,000 |
| Pro | 100 | 500,000 |
| Enterprise | Custom | Custom |

## Rate Limit Headers

All responses include rate limit information:

\`\`\`
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1700000000
\`\`\`

## Handling Rate Limits

### Check Headers

\`\`\`python
response = client.chat.completions.create(...)

limit = response.headers.get('X-RateLimit-Limit')
remaining = response.headers.get('X-RateLimit-Remaining')
reset = response.headers.get('X-RateLimit-Reset')
\`\`\`

### Implement Backoff

\`\`\`python
import time

def make_request_with_retry(client, messages, max_retries=3):
    for attempt in range(max_retries):
        try:
            return client.chat.completions.create(
                model="deepseek-v3",
                messages=messages
            )
        except Exception as e:
            if "429" in str(e):
                wait = int(e.response.headers.get('Retry-After', 60))
                time.sleep(wait)
            else:
                raise
\`\`\`

## Token Limits

Daily token limits reset at midnight UTC. You can track your usage in the dashboard.

## Increasing Limits

To increase your rate limits:
1. Upgrade to Pro plan
2. Contact support for Enterprise pricing
`,
        category: 'API Reference',
        order: 4,
        icon: 'Clock',
        description: 'Rate limiting and quotas',
        isPublished: true
      }
    ]

    // Create docs
    let created = 0
    for (const doc of docs) {
      try {
        await db.doc.create({ data: doc })
        created++
      } catch (e) {
        console.error(`Failed to create doc ${doc.slug}:`, e)
      }
    }

    return NextResponse.json({ 
      message: 'Docs seeded successfully', 
      created,
      total: docs.length 
    })
  } catch (error) {
    console.error('Seed error:', error)
    return NextResponse.json(
      { error: 'Failed to seed docs' },
      { status: 500 }
    )
  }
}
