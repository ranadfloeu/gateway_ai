/**
 * Admin Payment API - Manage payment settings and orders
 * 
 * GET: Get payment settings and statistics
 * POST: Update settings
 * 
 * IMPORTANT: Currencies are fetched LIVE from CryptAPI, NOT stored in database.
 * Only wallet addresses and payment settings are stored in database.
 */

import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

const CRYPTAPI_BASE_URL = 'https://api.cryptapi.io'

// ==================== Helper: Fetch currencies from CryptAPI ====================

async function fetchCurrenciesFromCryptAPI() {
  try {
    const response = await fetch(`${CRYPTAPI_BASE_URL}/info/`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      next: { revalidate: 60 } // Cache for 60 seconds
    })
    
    if (!response.ok) {
      throw new Error(`CryptAPI error: ${response.status}`)
    }
    
    const data = await response.json()
    const currencies: any[] = []
    
    // Get wallet settings to determine which currencies have wallets configured
    const walletSettings = await db.paymentSetting.findMany()
    const walletTickers = new Set<string>()
    let hasDefaultWallet = false
    
    for (const setting of walletSettings) {
      if (setting.key === 'default_wallet_address' && setting.value) {
        hasDefaultWallet = true
      } else if (setting.key.startsWith('wallet_') && setting.value) {
        const ticker = setting.key.replace('wallet_', '').replace(/_/g, '/')
        walletTickers.add(ticker)
      }
    }
    
    // Process main coins
    for (const [ticker, info] of Object.entries(data)) {
      // Skip network containers (bep20, erc20, etc.)
      if (['erc20', 'bep20', 'trc20', 'arbitrum', 'polygon', 'optimism', 'avalanche', 'base', 'solana'].includes(ticker)) {
        continue
      }
      
      // Main coins (btc, eth, ltc, etc.)
      if (info && typeof info === 'object' && (info as any).coin) {
        const i = info as any
        const normalizedTicker = ticker.toLowerCase()
        const hasWallet = hasDefaultWallet || walletTickers.has(normalizedTicker)
        
        currencies.push({
          id: normalizedTicker,
          ticker: normalizedTicker,
          name: i.coin,
          network: null,
          logo: i.logo || '',
          minimum_transaction_coin: i.minimum_transaction_coin || '0',
          minimum_fee_coin: i.minimum_fee_coin || '0',
          fee_percent: i.fee_percent || '1',
          price_usd: parseFloat(i.prices?.USD || '0'),
          hasWallet,
          enabled: hasWallet // Enabled only if wallet is configured
        })
      }
    }
    
    // Add popular tokens from networks
    const networks = ['erc20', 'bep20', 'trc20', 'polygon']
    
    for (const network of networks) {
      if (data[network] && typeof data[network] === 'object') {
        for (const [tokenTicker, tokenInfo] of Object.entries(data[network])) {
          if (tokenInfo && typeof tokenInfo === 'object' && (tokenInfo as any).coin) {
            const t = tokenInfo as any
            const fullTicker = `${network}/${tokenTicker}`.toLowerCase()
            const hasWallet = hasDefaultWallet || walletTickers.has(fullTicker)
            
            currencies.push({
              id: fullTicker,
              ticker: fullTicker,
              name: t.coin,
              network: network.toUpperCase(),
              logo: t.logo || '',
              minimum_transaction_coin: t.minimum_transaction_coin || '0',
              minimum_fee_coin: t.minimum_fee_coin || '0',
              fee_percent: t.fee_percent || '1',
              price_usd: parseFloat(t.prices?.USD || '0'),
              hasWallet,
              enabled: hasWallet // Enabled only if wallet is configured
            })
          }
        }
      }
    }
    
    // Sort by price (popular coins first)
    return currencies.sort((a, b) => b.price_usd - a.price_usd).slice(0, 50)
    
  } catch (error) {
    console.error('[Admin Payment] Failed to fetch currencies:', error)
    return []
  }
}

// ==================== GET: Get Payment Overview ====================

export async function GET(request: NextRequest) {
  try {
    // Check admin authentication
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Admin access required', success: false },
        { status: 403 }
      )
    }

    // Get payment statistics
    const [
      totalOrders,
      pendingOrders,
      paidOrders,
      totalRevenue,
      recentOrders,
      settings
    ] = await Promise.all([
      // Total orders
      db.paymentOrder.count(),
      
      // Pending orders
      db.paymentOrder.count({
        where: { status: 'pending' }
      }),
      
      // Paid orders
      db.paymentOrder.count({
        where: { status: 'paid' }
      }),
      
      // Total revenue
      db.paymentOrder.aggregate({
        where: { status: 'paid' },
        _sum: { amountUsd: true }
      }),
      
      // Recent orders
      db.paymentOrder.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { email: true, name: true }
          }
        }
      }),
      
      // Settings
      db.paymentSetting.findMany()
    ])

    // Fetch currencies LIVE from CryptAPI
    const currencies = await fetchCurrenciesFromCryptAPI()

    // Get revenue by currency ticker
    const revenueByCurrency = await db.paymentOrder.groupBy({
      by: ['currencyTicker'],
      where: { status: 'paid' },
      _sum: { amountUsd: true },
      _count: true
    })

    const revenueBreakdown = revenueByCurrency.map(r => ({
      currency: r.currencyTicker || 'unknown',
      name: r.currencyTicker?.toUpperCase() || 'Unknown',
      amount: r._sum.amountUsd || 0,
      count: r._count
    }))

    return NextResponse.json({
      success: true,
      stats: {
        totalOrders,
        pendingOrders,
        paidOrders,
        totalRevenue: totalRevenue._sum.amountUsd || 0,
        revenueBreakdown
      },
      recentOrders: recentOrders.map(o => ({
        orderId: o.orderId,
        userEmail: o.user.email,
        amountUsd: o.amountUsd,
        currency: o.currencyTicker,
        status: o.status,
        txid: o.txid,
        createdAt: o.createdAt,
        paidAt: o.paidAt
      })),
      currencies, // Live from CryptAPI
      wallets: settings.filter(s => s.key.startsWith('wallet_')).map(s => {
        // Try to parse JSON value (new format) or use as address (old format)
        let address = s.value
        let webhookUrl = null
        let minAmount = null
        
        try {
          const parsed = JSON.parse(s.value)
          if (parsed.address) {
            address = parsed.address
            webhookUrl = parsed.webhookUrl
            minAmount = parsed.minAmount
          }
        } catch {
          // Old format - value is just the address
        }
        
        return {
          id: s.id,
          key: s.key,
          ticker: s.key.replace('wallet_', '').replace(/_/g, '/'),
          address,
          label: s.description,
          webhookUrl,
          minAmount
        }
      }),
      settings: settings.filter(s => !s.key.startsWith('wallet_')).map(s => ({
        key: s.key,
        value: s.isSecret ? '••••••••' : s.value,
        description: s.description,
        isSecret: s.isSecret
      }))
    })

  } catch (error) {
    console.error('[Admin Payment] Error:', error)
    return NextResponse.json(
      { error: 'Failed to get payment data', success: false },
      { status: 500 }
    )
  }
}

// ==================== POST: Update Settings ====================

export async function POST(request: NextRequest) {
  try {
    // Check admin authentication
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Admin access required', success: false },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { action, data } = body

    switch (action) {
      // Add wallet address for a currency
      case 'add_wallet': {
        const { ticker, address, label, webhookUrl, minAmount } = data
        
        if (!ticker || !address) {
          return NextResponse.json(
            { error: 'Ticker and address are required', success: false },
            { status: 400 }
          )
        }
        
        // Store wallet data as JSON (address, webhookUrl, minAmount)
        const key = `wallet_${ticker.replace(/\//g, '_')}`
        const walletData = JSON.stringify({
          address,
          webhookUrl: webhookUrl || null,
          minAmount: minAmount || null
        })
        
        await db.paymentSetting.upsert({
          where: { key },
          create: { 
            key, 
            value: walletData, 
            description: label || `Wallet for ${ticker.toUpperCase()}`,
            isSecret: false 
          },
          update: { 
            value: walletData,
            description: label || `Wallet for ${ticker.toUpperCase()}`
          }
        })
        
        return NextResponse.json({ success: true, message: 'Wallet address saved' })
      }

      // Delete wallet
      case 'delete_wallet': {
        const { ticker } = data
        
        const key = `wallet_${ticker.replace(/\//g, '_')}`
        
        await db.paymentSetting.delete({
          where: { key }
        })
        
        return NextResponse.json({ success: true, message: 'Wallet deleted' })
      }

      // Set default wallet (fallback for all currencies)
      case 'set_default_wallet': {
        const { address } = data
        
        if (!address) {
          return NextResponse.json(
            { error: 'Address is required', success: false },
            { status: 400 }
          )
        }
        
        await db.paymentSetting.upsert({
          where: { key: 'default_wallet_address' },
          create: { 
            key: 'default_wallet_address', 
            value: address, 
            description: 'Default wallet address for all currencies',
            isSecret: false 
          },
          update: { value: address }
        })
        
        return NextResponse.json({ success: true, message: 'Default wallet set' })
      }

      // Update payment setting
      case 'update_setting': {
        const { key, value, description, isSecret } = data
        
        await db.paymentSetting.upsert({
          where: { key },
          create: { key, value, description, isSecret },
          update: { value, description, isSecret }
        })
        
        return NextResponse.json({ success: true, message: 'Setting updated' })
      }

      default:
        return NextResponse.json(
          { error: 'Invalid action', success: false },
          { status: 400 }
        )
    }

  } catch (error) {
    console.error('[Admin Payment] Error:', error)
    return NextResponse.json(
      { error: 'Failed to update payment settings', success: false },
      { status: 500 }
    )
  }
}
