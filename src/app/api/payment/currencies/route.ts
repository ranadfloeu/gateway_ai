import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// Get available currencies for deposit
export async function GET(request: NextRequest) {
  try {
    // Get wallets configured by admin
    const wallets = await db.wallet.findMany({
      where: { status: 'active' },
      orderBy: { currency: 'asc' }
    })

    if (wallets.length === 0) {
      return NextResponse.json({
        currencies: [],
        message: 'No payment methods configured'
      })
    }

    // Get currency info from CryptAPI
    const tickerToCurrency: Record<string, string> = {
      'btc': 'Bitcoin',
      'eth': 'Ethereum',
      'ltc': 'Litecoin',
      'usdt': 'Tether (TRC20)',
      'usdc': 'USD Coin',
      'doge': 'Dogecoin',
      'bch': 'Bitcoin Cash',
      'trx': 'Tron'
    }

    const currencies = wallets.map(wallet => ({
      ticker: wallet.ticker,
      currency: wallet.currency,
      name: tickerToCurrency[wallet.ticker] || wallet.currency.toUpperCase(),
      min_amount: wallet.minAmount,
      admin_min_amount: wallet.minAmount
    }))

    return NextResponse.json({ currencies })
  } catch (error) {
    console.error('Error fetching currencies:', error)
    return NextResponse.json(
      { error: 'Failed to fetch currencies' },
      { status: 500 }
    )
  }
}
