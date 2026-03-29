// AI Gateway - v2.0
// Updated: Force recompile
import { db } from './db'

// Types
export interface GatewayRequest {
  model: string
  messages: Array<{ role: string; content: string }>
  temperature?: number
  max_tokens?: number
  stream?: boolean
  [key: string]: unknown
}

export interface GatewayResponse {
  id: string
  object: string
  created: number
  model: string
  choices: Array<{
    index: number
    message: {
      role: string
      content: string
    }
    finish_reason: string
  }>
  usage: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

export interface ProviderKey {
  id: string
  key: string
  status: string
  currentUsage: number
  maxUsage: number
  requestCount: number
  successCount: number
  errorCount: number
  lastError: string | null
  lastErrorAt: Date | null
  rateLimitReset: Date | null
}

export interface Model {
  id: string
  name: string
  displayName: string
  providerId: string
  inputPrice: number
  outputPrice: number
  contextLength: number
  status: string
}

// Key Pool Manager
class KeyPoolManager {
  private keyCache: Map<string, ProviderKey[]> = new Map()
  private lastCacheUpdate: Map<string, number> = new Map()
  private readonly CACHE_TTL = 5000 // 5 seconds

  // Get available keys for a provider
  async getAvailableKeys(providerId: string): Promise<ProviderKey[]> {
    const now = Date.now()
    const lastUpdate = this.lastCacheUpdate.get(providerId) || 0
    
    // Return cached if still valid
    if (now - lastUpdate < this.CACHE_TTL && this.keyCache.has(providerId)) {
      return this.keyCache.get(providerId)!
    }
    
    // Fetch from database
    const keys = await db.providerKey.findMany({
      where: {
        providerId,
        status: 'active'
      },
      orderBy: {
        currentUsage: 'asc' // Least used first
      }
    })
    
    const providerKeys: ProviderKey[] = keys.map(k => ({
      id: k.id,
      key: k.key,
      status: k.status,
      currentUsage: k.currentUsage,
      maxUsage: k.maxUsage,
      requestCount: k.requestCount,
      successCount: k.successCount,
      errorCount: k.errorCount,
      lastError: k.lastError,
      lastErrorAt: k.lastErrorAt,
      rateLimitReset: k.rateLimitReset
    }))
    
    this.keyCache.set(providerId, providerKeys)
    this.lastCacheUpdate.set(providerId, now)
    
    return providerKeys
  }

  // Get best key using least-used algorithm
  async getBestKey(providerId: string, excludeKeyIds: string[] = []): Promise<ProviderKey | null> {
    const keys = await this.getAvailableKeys(providerId)
    
    if (keys.length === 0) return null
    
    // Filter out rate-limited keys and excluded keys
    const now = new Date()
    const availableKeys = keys.filter(k => {
      if (excludeKeyIds.includes(k.id)) return false
      if (k.status !== 'active') return false
      if (k.rateLimitReset && new Date(k.rateLimitReset) > now) return false
      if (k.currentUsage >= k.maxUsage) return false
      return true
    })
    
    if (availableKeys.length === 0) return null
    
    // Sort by usage (least used first)
    availableKeys.sort((a, b) => a.currentUsage - b.currentUsage)
    
    return availableKeys[0]
  }

  // Get all available keys for failover
  async getAllAvailableKeys(providerId: string): Promise<ProviderKey[]> {
    const keys = await this.getAvailableKeys(providerId)
    
    const now = new Date()
    return keys.filter(k => {
      if (k.status !== 'active') return false
      if (k.rateLimitReset && new Date(k.rateLimitReset) > now) return false
      if (k.currentUsage >= k.maxUsage) return false
      return true
    })
  }

  // Mark key as rate limited
  async markRateLimited(keyId: string, resetTime: Date) {
    await db.providerKey.update({
      where: { id: keyId },
      data: {
        status: 'rate_limited',
        rateLimitReset: resetTime,
        lastErrorAt: new Date()
      }
    })
    
    // Invalidate cache
    this.keyCache.clear()
  }

  // Update key usage
  async updateKeyUsage(keyId: string, tokens: number, success: boolean, error?: string) {
    await db.providerKey.update({
      where: { id: keyId },
      data: {
        currentUsage: { increment: tokens },
        requestCount: { increment: 1 },
        successCount: success ? { increment: 1 } : undefined,
        errorCount: !success ? { increment: 1 } : undefined,
        lastError: error,
        lastErrorAt: error ? new Date() : undefined,
        lastUsedAt: new Date(),
        status: success ? 'active' : 'rate_limited'
      }
    })
  }

  // Reset daily usage
  async resetDailyUsage() {
    await db.providerKey.updateMany({
      data: {
        currentUsage: 0,
        status: 'active'
      }
    })
    
    this.keyCache.clear()
  }

  // Invalidate cache for provider
  invalidateCache(providerId: string) {
    this.keyCache.delete(providerId)
    this.lastCacheUpdate.delete(providerId)
  }
}

// Gateway class
export class AIGateway {
  private keyPool: KeyPoolManager

  constructor() {
    this.keyPool = new KeyPoolManager()
  }

  // Get model info
  async getModel(modelName: string): Promise<Model | null> {
    const model = await db.model.findFirst({
      where: {
        OR: [
          { id: modelName },
          { name: modelName },
          { displayName: modelName }
        ],
        status: 'active'
      },
      include: {
        provider: true
      }
    })
    
    if (!model) return null
    
    return {
      id: model.id,
      name: model.name,
      displayName: model.displayName,
      providerId: model.providerId,
      inputPrice: model.inputPrice,
      outputPrice: model.outputPrice,
      contextLength: model.contextLength,
      status: model.status
    }
  }

  // Calculate cost
  calculateCost(model: Model, inputTokens: number, outputTokens: number): { inputCost: number; outputCost: number; totalCost: number } {
    const inputCost = (inputTokens / 1_000_000) * model.inputPrice
    const outputCost = (outputTokens / 1_000_000) * model.outputPrice
    
    return {
      inputCost,
      outputCost,
      totalCost: inputCost + outputCost
    }
  }

  // Make request with failover
  async makeRequest(
    request: GatewayRequest,
    userId: string,
    apiKeyId?: string
  ): Promise<{ response: GatewayResponse; cost: number; tokens: { input: number; output: number } }> {
    // Get model info
    const model = await this.getModel(request.model)
    
    if (!model) {
      throw new Error(`Model '${request.model}' not found or unavailable`)
    }
    
    // Get provider
    const provider = await db.provider.findUnique({
      where: { id: model.providerId }
    })
    
    if (!provider || provider.status !== 'active') {
      throw new Error('Provider unavailable')
    }
    
    // Get ALL available keys for failover
    const allKeys = await this.keyPool.getAllAvailableKeys(provider.id)
    
    if (allKeys.length === 0) {
      throw new Error('No available API keys for this provider')
    }
    
    console.log(`[Gateway] Found ${allKeys.length} available keys for provider ${provider.name}`)
    
    // Track failed keys for failover
    const failedKeyIds: string[] = []
    let lastError: Error | null = null
    
    // Try each key until one succeeds
    for (const key of allKeys) {
      const startTime = Date.now()
      
      try {
        console.log(`[Gateway] Trying key ${key.id.substring(0, 8)}...`)
        
        const response = await fetch(`${provider.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${key.key}`
          },
          body: JSON.stringify({
            ...request,
            model: model.name
          }),
          signal: AbortSignal.timeout(provider.timeout)
        })
        
        // Handle rate limiting or quota exceeded - try next key
        if (response.status === 429 || response.status === 402) {
          const errorData = await response.json().catch(() => ({}))
          const errorMsg = errorData.error?.message || `Provider error: ${response.status}`
          
          console.log(`[Gateway] Key ${key.id.substring(0, 8)}... failed (${response.status}), trying next key`)
          
          // Mark this key as rate limited
          const retryAfter = response.headers.get('retry-after')
          const resetTime = retryAfter 
            ? new Date(Date.now() + parseInt(retryAfter) * 1000)
            : new Date(Date.now() + 60000)
          
          await this.keyPool.markRateLimited(key.id, resetTime)
          failedKeyIds.push(key.id)
          lastError = new Error(errorMsg)
          continue
        }
        
        // Handle server errors - try next key
        if (response.status >= 500) {
          const errorData = await response.json().catch(() => ({}))
          const errorMsg = errorData.error?.message || `Provider error: ${response.status}`
          
          console.log(`[Gateway] Key ${key.id.substring(0, 8)}... server error, trying next key`)
          
          await this.keyPool.updateKeyUsage(key.id, 0, false, errorMsg)
          failedKeyIds.push(key.id)
          lastError = new Error(errorMsg)
          continue
        }
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error?.message || `Provider error: ${response.status}`)
        }
        
        const data: GatewayResponse = await response.json()
        const responseTime = Date.now() - startTime
        
        // Calculate tokens and cost
        const inputTokens = data.usage?.prompt_tokens || 0
        const outputTokens = data.usage?.completion_tokens || 0
        const totalTokens = data.usage?.total_tokens || inputTokens + outputTokens
        
        const costInfo = this.calculateCost(model, inputTokens, outputTokens)
        
        // Update key usage
        await this.keyPool.updateKeyUsage(key.id, totalTokens, true)
        
        // Log usage
        await db.usageLog.create({
          data: {
            userId,
            apiKeyId,
            modelId: model.id,
            providerKeyId: key.id,
            inputTokens,
            outputTokens,
            totalTokens,
            inputCost: costInfo.inputCost,
            outputCost: costInfo.outputCost,
            totalCost: costInfo.totalCost,
            responseTime,
            status: 'success'
          }
        })
        
        // Update API key usage
        if (apiKeyId) {
          await db.apiKey.update({
            where: { id: apiKeyId },
            data: {
              totalTokens: { increment: totalTokens },
              requestCount: { increment: 1 },
              lastUsedAt: new Date()
            }
          })
        }
        
        // Get current balance before deduction
        const userBefore = await db.user.findUnique({
          where: { id: userId },
          select: { balance: true }
        })
        const balanceBefore = userBefore?.balance || 0
        const balanceAfter = balanceBefore - costInfo.totalCost
        
        // Deduct from user balance
        await db.user.update({
          where: { id: userId },
          data: {
            balance: { decrement: costInfo.totalCost }
          }
        })
        
        // Create transaction
        await db.transaction.create({
          data: {
            userId,
            type: 'usage',
            amount: -costInfo.totalCost,
            balanceBefore,
            balanceAfter,
            description: `API usage: ${model.displayName}`,
            reference: `model:${model.id}`
          }
        })
        
        console.log(`[Gateway] Request successful with key ${key.id.substring(0, 8)}...`)
        
        return {
          response: data,
          cost: costInfo.totalCost,
          tokens: {
            input: inputTokens,
            output: outputTokens
          }
        }
        
      } catch (error) {
        const responseTime = Date.now() - startTime
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        
        console.log(`[Gateway] Key ${key.id.substring(0, 8)}... error: ${errorMessage}`)
        
        // Update key error
        await this.keyPool.updateKeyUsage(key.id, 0, false, errorMessage)
        failedKeyIds.push(key.id)
        lastError = error instanceof Error ? error : new Error(errorMessage)
        
        // Continue to next key
        continue
      }
    }
    
    // All keys failed
    console.error(`[Gateway] All ${allKeys.length} keys failed for provider ${provider.name}`)
    throw lastError || new Error('All API keys failed')
  }

  // Validate API key
  async validateApiKey(key: string): Promise<{ userId: string; apiKeyId: string } | null> {
    const apiKey = await db.apiKey.findUnique({
      where: { key },
      include: { user: true }
    })
    
    if (!apiKey || apiKey.status !== 'active') {
      return null
    }
    
    if (apiKey.user.status !== 'active') {
      return null
    }
    
    if (apiKey.user.balance <= 0) {
      throw new Error('Insufficient balance')
    }
    
    return {
      userId: apiKey.userId,
      apiKeyId: apiKey.id
    }
  }

  // Check user balance
  async checkUserBalance(userId: string): Promise<boolean> {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { balance: true, status: true }
    })
    
    if (!user || user.status !== 'active') {
      return false
    }
    
    return user.balance > 0
  }

  // Get available models
  async getAvailableModels() {
    // Use Prisma ORM instead of raw query for better compatibility
    const models = await db.model.findMany({
      where: { status: 'active' },
      include: {
        provider: {
          select: { name: true }
        }
      },
      orderBy: { priority: 'desc' }
    })
    
    return models.map(m => ({
      id: m.name,
      name: m.displayName || m.name,
      displayName: m.displayName || m.name,
      provider: m.provider?.name || 'Unknown',
      contextLength: m.contextLength || 4096,
      maxOutput: m.maxOutput || 4096,
      pricing: {
        input: m.inputPrice || 0,
        output: m.outputPrice || 0
      }
    }))
  }

  // Make streaming request with failover
  async makeStreamingRequest(
    request: GatewayRequest,
    userId: string,
    apiKeyId?: string
  ): Promise<{ 
    stream: AsyncIterable<{ choices?: Array<{ delta?: { content?: string } }> }>
    usage?: { prompt_tokens: number; completion_tokens: number }
    cost: number
  }> {
    // Get model info
    const model = await this.getModel(request.model)
    
    if (!model) {
      throw new Error(`Model '${request.model}' not found or unavailable`)
    }
    
    // Get provider
    const provider = await db.provider.findUnique({
      where: { id: model.providerId }
    })
    
    if (!provider || provider.status !== 'active') {
      throw new Error('Provider unavailable')
    }
    
    // Get best key
    const key = await this.keyPool.getBestKey(provider.id)
    
    if (!key) {
      throw new Error('No available API keys for this provider')
    }
    
    const startTime = Date.now()
    
    try {
      const response = await fetch(`${provider.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key.key}`
        },
        body: JSON.stringify({
          ...request,
          model: model.name,
          stream: true
        }),
        signal: AbortSignal.timeout(provider.timeout || 120000)
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        
        // Handle rate limiting
        if (response.status === 429) {
          const retryAfter = response.headers.get('retry-after')
          const resetTime = retryAfter 
            ? new Date(Date.now() + parseInt(retryAfter) * 1000)
            : new Date(Date.now() + 60000)
          
          await this.keyPool.markRateLimited(key.id, resetTime)
          
          // Try failover
          return this.makeStreamingRequest(request, userId, apiKeyId)
        }
        
        throw new Error(errorData.error?.message || `Provider error: ${response.status}`)
      }
      
      if (!response.body) {
        throw new Error('No response body')
      }
      
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      
      // Capture class methods and properties for use inside iterator
      const calculateCost = this.calculateCost.bind(this)
      const keyPool = this.keyPool
      
      // Create async iterable for streaming
      const stream = {
        async *[Symbol.asyncIterator]() {
          let buffer = ''
          let totalInputTokens = 0
          let totalOutputTokens = 0
          
          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            
            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')
            buffer = lines.pop() || ''
            
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6)
                if (data === '[DONE]') continue
                
                try {
                  const parsed = JSON.parse(data)
                  
                  // Extract usage if available (some providers send it at the end)
                  if (parsed.usage) {
                    totalInputTokens = parsed.usage.prompt_tokens || 0
                    totalOutputTokens = parsed.usage.completion_tokens || 0
                  }
                  
                  yield parsed
                } catch {
                  // Skip invalid JSON
                }
              }
            }
          }
          
          // Update key usage and deduct balance after stream completes
          const totalTokens = totalInputTokens + totalOutputTokens
          const costInfo = calculateCost(model, totalInputTokens, totalOutputTokens)
          const responseTime = Date.now() - startTime
          
          // Update key usage
          await keyPool.updateKeyUsage(key.id, totalTokens, true)
          
          // Log usage
          await db.usageLog.create({
            data: {
              userId,
              apiKeyId,
              modelId: model.id,
              providerKeyId: key.id,
              inputTokens: totalInputTokens,
              outputTokens: totalOutputTokens,
              totalTokens,
              inputCost: costInfo.inputCost,
              outputCost: costInfo.outputCost,
              totalCost: costInfo.totalCost,
              responseTime,
              status: 'success'
            }
          })
          
          // Update API key usage
          if (apiKeyId) {
            await db.apiKey.update({
              where: { id: apiKeyId },
              data: {
                totalTokens: { increment: totalTokens },
                requestCount: { increment: 1 },
                lastUsedAt: new Date()
              }
            })
          }
          
          // Get current balance before deduction
          const userBefore = await db.user.findUnique({
            where: { id: userId },
            select: { balance: true }
          })
          const balanceBefore = userBefore?.balance || 0
          const balanceAfter = balanceBefore - costInfo.totalCost
          
          // Deduct from user balance
          await db.user.update({
            where: { id: userId },
            data: {
              balance: { decrement: costInfo.totalCost }
            }
          })
          
          // Create transaction
          await db.transaction.create({
            data: {
              userId,
              type: 'usage',
              amount: -costInfo.totalCost,
              balanceBefore,
              balanceAfter,
              description: `API usage: ${model.displayName}`,
              reference: `model:${model.id}`
            }
          })
        }
      }
      
      return {
        stream,
        cost: 0, // Will be calculated after stream ends
        usage: { prompt_tokens: 0, completion_tokens: 0 }
      }
      
    } catch (error) {
      const responseTime = Date.now() - startTime
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      
      // Update key error
      await this.keyPool.updateKeyUsage(key.id, 0, false, errorMessage)
      
      // Log error
      await db.usageLog.create({
        data: {
          userId,
          apiKeyId,
          modelId: model.id,
          providerKeyId: key.id,
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          inputCost: 0,
          outputCost: 0,
          totalCost: 0,
          responseTime,
          status: 'error',
          errorMessage
        }
      })
      
      throw error
    }
  }
}

// Export singleton instance
export const gateway = new AIGateway()
