/**
 * CryptAPI Service - Cryptocurrency Payment Gateway Integration
 * 
 * Official Documentation: https://docs.cryptapi.io/
 * 
 * This service properly integrates with CryptAPI to:
 * - Fetch available currencies dynamically
 * - Create payment addresses
 * - Handle webhooks
 * - Track payments
 * - Convert currencies
 */

import { db } from './db'

// ==================== Types ====================

export interface CryptApiCurrencyInfo {
  coin: string
  logo: string
  ticker: string
  minimum_transaction: number
  minimum_transaction_coin: string
  minimum_fee: number
  minimum_fee_coin: string
  fee_percent: string
  network_fee_estimation: string
  prices: Record<string, string>
  prices_updated: string
}

export interface CryptApiCreateResponse {
  address_in: string
  address_out: string
  callback_url: string
  priority: string
  minimum_transaction_coin: number | string
  status: string
  error?: string
}

export interface CryptApiWebhookData {
  uuid: string
  address_in: string
  address_out: string
  txid_in: string
  txid_out?: string
  value_coin: string
  value_forwarded_coin?: string
  value_coin_convert?: string
  value_forwarded_coin_convert?: string
  fee_coin?: string
  confirmations: number
  coin: string
  price: string
  pending: number
  nonce?: string
  time?: string
  time_confirmed?: string
}

export interface PaymentCurrency {
  ticker: string
  name: string
  network?: string
  logo: string
  minimum_transaction_coin: string
  minimum_fee_coin: string
  fee_percent: string
  price_usd: number
}

export interface CurrencyInfo {
  coin: string
  ticker: string
  logo: string
  minimum_transaction_coin: string
  minimum_fee_coin: string
  fee_percent: string
  prices: Record<string, string>
  minimum_transaction: number
}

export interface ConversionResult {
  value_coin: number
  price: number
}

// ==================== Configuration ====================

const CRYPTAPI_BASE_URL = 'https://api.cryptapi.io'

// CryptAPI ticker format mapping
// For tokens on different networks, use format: network/token (e.g., trc20/usdt, bep20/usdt)
export function getCryptApiTicker(ticker: string): string {
  const normalized = ticker.toLowerCase()
  
  // Handle common aliases
  const aliases: Record<string, string> = {
    'usdt': 'trc20/usdt',
    'usdt_trc20': 'trc20/usdt',
    'usdt_erc20': 'erc20/usdt',
    'usdt_bep20': 'bep20/usdt',
    'usdc': 'erc20/usdc',
    'bnb': 'bep20/bnb',
    'polygon': 'polygon/pol',
    'matic': 'polygon/pol',
  }
  
  return aliases[normalized] || normalized
}

/**
 * Generate a unique order ID
 */
export function generateOrderId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).substring(2, 10)
  return `ORD-${timestamp}-${random}`.toUpperCase()
}

/**
 * Generate callback URL for the order
 */
export function generateCallbackUrl(baseUrl: string, orderId: string): string {
  const callbackUrl = new URL('/api/payment/callback', baseUrl)
  callbackUrl.searchParams.set('order_id', orderId)
  return callbackUrl.toString()
}

// ==================== API Functions ====================

/**
 * Get all available currencies from CryptAPI
 */
export async function getAvailableCurrencies(): Promise<PaymentCurrency[]> {
  try {
    const response = await fetch(`${CRYPTAPI_BASE_URL}/info/`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    })
    
    if (!response.ok) {
      throw new Error(`CryptAPI error: ${response.status}`)
    }
    
    const data: Record<string, any> = await response.json()
    const currencies: PaymentCurrency[] = []
    
    // Process main coins
    for (const [ticker, info] of Object.entries(data)) {
      // Skip if it's a network object (contains tokens)
      if (!info.coin && !info.ticker) continue
      
      // Add main currency
      if (info.coin) {
        currencies.push({
          ticker: ticker.toLowerCase(),
          name: info.coin,
          logo: info.logo || '',
          minimum_transaction_coin: info.minimum_transaction_coin || '0',
          minimum_fee_coin: info.minimum_fee_coin || '0',
          fee_percent: info.fee_percent || '0',
          price_usd: parseFloat(info.prices?.USD || '0')
        })
      }
      
      // Process token networks (erc20, bep20, trc20, etc.)
      if (typeof info === 'object') {
        const networks = ['erc20', 'bep20', 'trc20', 'polygon', 'arbitrum', 'optimism', 'avalanche', 'base', 'solana']
        
        for (const network of networks) {
          if (info[network] && typeof info[network] === 'object') {
            for (const [tokenTicker, tokenInfo] of Object.entries(info[network])) {
              if (tokenInfo && (tokenInfo as any).coin) {
                const tInfo = tokenInfo as any
                currencies.push({
                  ticker: `${network}/${tokenTicker}`.toLowerCase(),
                  name: tInfo.coin,
                  network: network.toUpperCase(),
                  logo: tInfo.logo || '',
                  minimum_transaction_coin: tInfo.minimum_transaction_coin || '0',
                  minimum_fee_coin: tInfo.minimum_fee_coin || '0',
                  fee_percent: tInfo.fee_percent || '0',
                  price_usd: parseFloat(tInfo.prices?.USD || '0')
                })
              }
            }
          }
        }
      }
    }
    
    return currencies
  } catch (error) {
    console.error('[CryptAPI] Failed to get currencies:', error)
    throw error
  }
}

/**
 * Get info for a specific currency
 */
export async function getCurrencyInfo(ticker: string): Promise<CurrencyInfo> {
  try {
    const apiTicker = getCryptApiTicker(ticker)
    
    const response = await fetch(`${CRYPTAPI_BASE_URL}/${apiTicker}/info/`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    })
    
    if (!response.ok) {
      throw new Error(`CryptAPI error: ${response.status}`)
    }
    
    const data = await response.json()
    
    return {
      coin: data.coin,
      ticker: apiTicker,
      logo: data.logo || '',
      minimum_transaction_coin: data.minimum_transaction_coin || '0',
      minimum_fee_coin: data.minimum_fee_coin || '0',
      fee_percent: data.fee_percent || '0',
      prices: data.prices || {},
      minimum_transaction: data.minimum_transaction || 0
    }
  } catch (error) {
    console.error(`[CryptAPI] Failed to get info for ${ticker}:`, error)
    throw error
  }
}

/**
 * Create a payment address
 */
export async function createPayment(
  ticker: string,
  address: string,
  callbackUrl: string,
  options: {
    pending?: number
    confirmations?: number
    post?: number
    json?: number
    multi_token?: number
  } = {}
): Promise<CryptApiCreateResponse> {
  try {
    const apiTicker = getCryptApiTicker(ticker)
    const url = new URL(`${CRYPTAPI_BASE_URL}/${apiTicker}/create/`)
    
    // Required parameters
    url.searchParams.set('address', address)
    url.searchParams.set('callback', callbackUrl)
    
    // Optional parameters
    url.searchParams.set('pending', (options.pending ?? 1).toString())
    url.searchParams.set('confirmations', (options.confirmations ?? 1).toString())
    
    if (options.post !== undefined) {
      url.searchParams.set('post', options.post.toString())
    }
    
    if (options.json !== undefined) {
      url.searchParams.set('json', options.json.toString())
    }
    
    if (options.multi_token !== undefined) {
      url.searchParams.set('multi_token', options.multi_token.toString())
    }
    
    console.log(`[CryptAPI] Creating payment for ${apiTicker}`)
    console.log(`[CryptAPI] URL: ${url.toString().replace(address, '***')}`)
    
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    })
    
    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`CryptAPI error: ${response.status} - ${errorText}`)
    }
    
    const data: CryptApiCreateResponse = await response.json()
    
    if (data.error) {
      throw new Error(data.error)
    }
    
    console.log(`[CryptAPI] Payment address created: ${data.address_in}`)
    
    return data
  } catch (error) {
    console.error('[CryptAPI] Failed to create payment:', error)
    throw error
  }
}

/**
 * Convert fiat to crypto
 */
export async function convertToCrypto(
  ticker: string,
  fiatAmount: number,
  fiatCurrency: string = 'USD'
): Promise<ConversionResult> {
  try {
    const apiTicker = getCryptApiTicker(ticker)
    const url = new URL(`${CRYPTAPI_BASE_URL}/${apiTicker}/convert/`)
    
    url.searchParams.set('value', fiatAmount.toString())
    url.searchParams.set('from', fiatCurrency)
    
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    })
    
    if (!response.ok) {
      throw new Error(`CryptAPI error: ${response.status}`)
    }
    
    const data = await response.json()
    
    return {
      value_coin: parseFloat(data.value_coin),
      price: parseFloat(data.price || '0')
    }
  } catch (error) {
    console.error(`[CryptAPI] Failed to convert:`, error)
    throw error
  }
}

/**
 * Get current price
 */
export async function getPrice(ticker: string): Promise<number> {
  try {
    const info = await getCurrencyInfo(ticker)
    return parseFloat(info.prices?.USD || '0')
  } catch (error) {
    console.error(`[CryptAPI] Failed to get price for ${ticker}:`, error)
    return 0
  }
}

/**
 * Get QR code URL (for direct linking - returns JSON with base64 image)
 */
export function getQrCodeUrl(
  ticker: string,
  address: string,
  amount?: number,
  size: number = 256
): string {
  const apiTicker = getCryptApiTicker(ticker)
  const url = new URL(`${CRYPTAPI_BASE_URL}/${apiTicker}/qrcode/`)
  
  url.searchParams.set('address', address)
  url.searchParams.set('size', size.toString())
  
  if (amount) {
    url.searchParams.set('value', amount.toString())
  }
  
  return url.toString()
}

/**
 * Fetch QR code from CryptAPI
 * Returns base64-encoded QR code image and payment URI
 */
export async function fetchQrCode(
  ticker: string,
  address: string,
  amount?: number,
  size: number = 256
): Promise<{ qrCode: string; paymentUri: string }> {
  try {
    const apiTicker = getCryptApiTicker(ticker)
    const url = new URL(`${CRYPTAPI_BASE_URL}/${apiTicker}/qrcode/`)
    
    url.searchParams.set('address', address)
    url.searchParams.set('size', size.toString())
    
    if (amount) {
      url.searchParams.set('value', amount.toString())
    }
    
    console.log(`[CryptAPI] Fetching QR code: ${url.toString().replace(address, '***')}`)
    
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    })
    
    if (!response.ok) {
      throw new Error(`CryptAPI error: ${response.status}`)
    }
    
    const data = await response.json()
    
    if (data.status !== 'success' || !data.qr_code) {
      throw new Error(data.error || 'Failed to generate QR code')
    }
    
    return {
      qrCode: data.qr_code, // Base64 encoded image
      paymentUri: data.payment_uri || ''
    }
  } catch (error) {
    console.error('[CryptAPI] Failed to fetch QR code:', error)
    throw error
  }
}


/**
 * Get payment logs
 */
export async function getPaymentLogs(
  ticker: string,
  callbackUrl: string
): Promise<any[]> {
  try {
    const apiTicker = getCryptApiTicker(ticker)
    const url = new URL(`${CRYPTAPI_BASE_URL}/${apiTicker}/logs/`)
    
    url.searchParams.set('callback', callbackUrl)
    
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    })
    
    if (!response.ok) {
      throw new Error(`CryptAPI error: ${response.status}`)
    }
    
    const data = await response.json()
    return data.callbacks || []
  } catch (error) {
    console.error('[CryptAPI] Failed to get logs:', error)
    throw error
  }
}

/**
 * Verify payment webhook data
 */
export async function verifyPayment(
  webhookData: CryptApiWebhookData,
  order: {
    orderId: string
    amountUsd: number
    paymentAddress: string | null
    status: string
  }
): Promise<{ 
  valid: boolean
  reason?: string
  receivedAmount?: number
  receivedUsd?: number
}> {
  // Check if order is already paid
  if (order.status === 'paid' || order.status === 'confirmed') {
    return { valid: false, reason: 'Order already paid' }
  }
  
  // Verify payment address matches
  if (webhookData.address_in !== order.paymentAddress) {
    return { valid: false, reason: 'Payment address mismatch' }
  }
  
  // Check if value was received
  const receivedAmount = parseFloat(webhookData.value_coin)
  if (isNaN(receivedAmount) || receivedAmount <= 0) {
    return { valid: false, reason: 'No value received' }
  }
  
  // Get USD value
  let receivedUsd = 0
  if (webhookData.value_coin_convert) {
    try {
      const converted = JSON.parse(webhookData.value_coin_convert)
      receivedUsd = converted.USD || 0
    } catch {
      receivedUsd = parseFloat(webhookData.price) * receivedAmount
    }
  } else {
    receivedUsd = parseFloat(webhookData.price) * receivedAmount
  }
  
  return { 
    valid: true, 
    receivedAmount,
    receivedUsd
  }
}

// ==================== Export Service ====================

export const cryptApiService = {
  getAvailableCurrencies,
  getCurrencyInfo,
  createPayment,
  convertToCrypto,
  getPrice,
  getQrCodeUrl,
  fetchQrCode,
  getPaymentLogs,
  verifyPayment,
  generateOrderId,
  generateCallbackUrl,
  getCryptApiTicker,
}

export default cryptApiService
