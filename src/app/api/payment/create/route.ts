import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { nanoid } from 'nanoid'

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { currency, amount } = body

    if (!currency || !amount || amount <= 0) {
      return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 })
    }

    // Get wallet for this currency
    const wallet = await db.wallet.findFirst({
      where: { 
        currency: currency.toLowerCase(),
        status: 'active'
      }
    })

    if (!wallet) {
      return NextResponse.json({ error: 'Currency not supported' }, { status: 400 })
    }

    // Check minimum amount
    if (amount < wallet.minAmount) {
      return NextResponse.json({ 
        error: `Minimum deposit amount is $${wallet.minAmount}` 
      }, { status: 400 })
    }

    // Generate unique order ID
    const orderId = `ORD-${nanoid(8)}-${nanoid(8)}`.toUpperCase()

    // Build callback URL
    // Priority: 1. Wallet's webhookUrl, 2. Auto-generated from request
    let callbackUrl: string
    
    if (wallet.webhookUrl) {
      // Use the webhook URL from wallet settings
      // Append order_id as query parameter
      const separator = wallet.webhookUrl.includes('?') ? '&' : '?'
      callbackUrl = `${wallet.webhookUrl}${separator}order_id=${orderId}`
    } else {
      // Auto-generate from request headers
      const host = request.headers.get('host') || 'localhost:3000'
      const protocol = request.headers.get('x-forwarded-proto') || 'https'
      callbackUrl = `${protocol}://${host}/api/payment/webhook?order_id=${orderId}`
    }

    console.log('========================================')
    console.log('Creating Payment Order')
    console.log(`Order ID: ${orderId}`)
    console.log(`Wallet Webhook URL: ${wallet.webhookUrl || '(auto-generated)'}`)
    console.log(`Final Callback URL: ${callbackUrl}`)
    console.log('========================================')

    // Get current exchange rate from CryptAPI
    let exchangeRate = 0
    let cryptoAmount = 0
    
    try {
      const infoUrl = `https://api.cryptapi.io/${wallet.ticker}/info/`
      console.log('Fetching exchange rate from:', infoUrl)
      
      const infoResponse = await fetch(infoUrl)
      const infoData = await infoResponse.json()
      
      console.log('CryptAPI info:', JSON.stringify(infoData, null, 2))
      
      if (infoData && infoData.prices) {
        const usdPrice = infoData.prices.USD || infoData.prices.usd
        if (usdPrice) {
          exchangeRate = parseFloat(usdPrice)
          cryptoAmount = amount / exchangeRate
          console.log(`Exchange rate: $${exchangeRate}, Crypto: ${cryptoAmount}`)
        }
      }
    } catch (error) {
      console.error('Error fetching exchange rate:', error)
    }

    // Call CryptAPI to create payment address
    const createUrl = new URL(`https://api.cryptapi.io/${wallet.ticker}/create/`)
    createUrl.searchParams.set('address', wallet.address)
    createUrl.searchParams.set('callback', callbackUrl)
    createUrl.searchParams.set('pending', '1') // Enable pending callbacks
    createUrl.searchParams.set('json', '1') // JSON format callbacks
    
    if (cryptoAmount > 0) {
      createUrl.searchParams.set('amount', cryptoAmount.toFixed(8))
    }

    console.log('Calling CryptAPI:', createUrl.toString())

    const response = await fetch(createUrl.toString())
    const data = await response.json()

    console.log('CryptAPI response:', JSON.stringify(data, null, 2))

    if (data.status !== 'success') {
      console.error('CryptAPI error:', data)
      return NextResponse.json({ 
        error: data.error || 'Failed to create payment address' 
      }, { status: 500 })
    }

    // Get QR code
    let qrCodeDataUrl: string | null = null
    try {
      const qrUrl = `https://api.cryptapi.io/${wallet.ticker}/qrcode/?address=${encodeURIComponent(data.address_in)}${cryptoAmount > 0 ? `&amount=${cryptoAmount.toFixed(8)}` : ''}&size=250`
      console.log('Fetching QR from:', qrUrl)
      
      const qrResponse = await fetch(qrUrl)
      const qrData = await qrResponse.json()
      
      if (qrData.status === 'success' && qrData.qr_code) {
        qrCodeDataUrl = `data:image/png;base64,${qrData.qr_code}`
      }
    } catch (error) {
      console.error('Error fetching QR code:', error)
    }

    const finalCryptoAmount = data.amount ? parseFloat(data.amount) : cryptoAmount

    // Create payment order in database
    const paymentOrder = await db.paymentOrder.create({
      data: {
        orderId,
        userId: user.id,
        currency: wallet.currency,
        amount: parseFloat(amount),
        cryptoAmount: finalCryptoAmount,
        address: data.address_in,
        callbackUrl, // Store for logs API queries
        pendingId: data.pending_id || null,
        qrCodeUrl: qrCodeDataUrl,
        status: 'pending',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      }
    })

    console.log('========================================')
    console.log('✅ Payment Order Created')
    console.log(`Order ID: ${paymentOrder.orderId}`)
    console.log(`Address: ${paymentOrder.address}`)
    console.log(`Callback URL: ${paymentOrder.callbackUrl}`)
    console.log('========================================')

    return NextResponse.json({
      success: true,
      order: {
        orderId: paymentOrder.orderId,
        address: paymentOrder.address,
        amount: paymentOrder.amount,
        cryptoAmount: finalCryptoAmount,
        exchangeRate: exchangeRate || null,
        currency: paymentOrder.currency,
        ticker: wallet.ticker,
        qrCodeUrl: paymentOrder.qrCodeUrl,
        callbackUrl: paymentOrder.callbackUrl,
        expiresAt: paymentOrder.expiresAt
      }
    })
  } catch (error) {
    console.error('Error creating payment:', error)
    return NextResponse.json(
      { error: 'Failed to create payment order' },
      { status: 500 }
    )
  }
}
