import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// CryptAPI Webhook Handler
// Documentation: https://docs.cryptapi.io/webhooks/custom-payment-flow-webhooks
// 
// This endpoint receives webhooks from CryptAPI when payments are made
// CryptAPI sends parameters as GET or POST depending on configuration

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  
  // Log all incoming parameters
  const allParams: Record<string, string> = {}
  searchParams.forEach((value, key) => {
    allParams[key] = value
  })
  
  console.log('\n========================================')
  console.log('=== CryptAPI Webhook GET ===')
  console.log('Time:', new Date().toISOString())
  console.log('All Parameters:', JSON.stringify(allParams, null, 2))
  console.log('========================================\n')

  try {
    // Extract CryptAPI parameters
    const uuid = searchParams.get('uuid')
    const addressIn = searchParams.get('address_in')
    const txidIn = searchParams.get('txid_in')
    const coin = searchParams.get('coin')
    const pending = searchParams.get('pending')
    const valueCoin = searchParams.get('value_coin')
    const confirmations = searchParams.get('confirmations')
    
    // Custom parameter: order_id from our callback URL
    const orderId = searchParams.get('order_id')
    
    console.log('Parsed:', { uuid, addressIn, txidIn, coin, pending, valueCoin, orderId })

    // Must have address_in or order_id to find the order
    if (!addressIn && !orderId) {
      console.log('❌ Missing address_in and order_id')
      return new NextResponse('*ok*', { status: 200 })
    }

    // Find the payment order
    const order = await db.paymentOrder.findFirst({
      where: {
        OR: [
          { orderId: orderId || '' },
          { address: addressIn || '' }
        ]
      }
    })

    if (!order) {
      console.log('❌ Order not found')
      return new NextResponse('*ok*', { status: 200 })
    }

    console.log('✅ Found order:', order.orderId, 'Status:', order.status)

    // Already confirmed = skip
    if (order.status === 'confirmed') {
      console.log('⚠️ Already confirmed')
      return new NextResponse('*ok*', { status: 200 })
    }

    // Check payment status
    // pending=0 means CONFIRMED, pending=1 means PENDING (in mempool)
    const isConfirmed = pending === '0'
    const isPending = pending === '1'
    const paymentAmount = valueCoin ? parseFloat(valueCoin) : 0

    console.log('Status check:', { pending, isPending, isConfirmed, paymentAmount })

    if (isConfirmed) {
      console.log('🎉 PAYMENT CONFIRMED! Processing...')
      
      try {
        await db.$transaction(async (tx) => {
          // Get user
          const user = await tx.user.findUnique({
            where: { id: order.userId }
          })

          if (!user) {
            throw new Error('User not found')
          }

          const oldBalance = user.balance
          const newBalance = oldBalance + order.amount

          console.log(`💰 Balance: ${oldBalance} + ${order.amount} = ${newBalance}`)

          // Update user balance
          await tx.user.update({
            where: { id: order.userId },
            data: { balance: newBalance }
          })

          // Create transaction record
          await tx.transaction.create({
            data: {
              userId: order.userId,
              type: 'deposit',
              amount: order.amount,
              balanceBefore: oldBalance,
              balanceAfter: newBalance,
              description: `Deposit via ${coin?.toUpperCase() || order.currency.toUpperCase()}${txidIn ? ` (TX: ${txidIn.substring(0, 10)}...)` : ''}`,
              reference: order.orderId,
              status: 'completed'
            }
          })

          // Update payment order
          await tx.paymentOrder.update({
            where: { id: order.id },
            data: {
              status: 'confirmed',
              paymentReceived: paymentAmount,
              transactionHash: txidIn,
              paidAt: new Date()
            }
          })
        })

        console.log('✅ SUCCESS! Payment confirmed, balance updated')
      } catch (dbError) {
        console.error('❌ Database error:', dbError)
      }
    } else if (isPending) {
      console.log('⏳ Payment pending in mempool')
      
      await db.paymentOrder.update({
        where: { id: order.id },
        data: {
          paymentReceived: paymentAmount,
          transactionHash: txidIn
        }
      })
    }

    // Always return *ok* to acknowledge receipt
    return new NextResponse('*ok*', { status: 200 })
    
  } catch (error) {
    console.error('❌ Webhook error:', error)
    return new NextResponse('*ok*', { status: 200 })
  }
}

export async function POST(request: NextRequest) {
  console.log('\n========================================')
  console.log('=== CryptAPI Webhook POST ===')
  console.log('Time:', new Date().toISOString())
  console.log('========================================\n')

  try {
    const { searchParams } = new URL(request.url)
    const orderId = searchParams.get('order_id')
    
    // Parse body
    let body: any = {}
    const contentType = request.headers.get('content-type') || ''
    
    if (contentType.includes('application/json')) {
      body = await request.json()
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await request.formData()
      formData.forEach((value, key) => {
        body[key] = value
      })
    }
    
    console.log('POST Body:', JSON.stringify(body, null, 2))
    console.log('Query order_id:', orderId)

    const uuid = body.uuid
    const addressIn = body.address_in
    const txidIn = body.txid_in
    const coin = body.coin
    const pending = body.pending
    const valueCoin = body.value_coin

    if (!addressIn && !orderId) {
      console.log('❌ Missing address_in and order_id')
      return new NextResponse('*ok*', { status: 200 })
    }

    const order = await db.paymentOrder.findFirst({
      where: {
        OR: [
          { orderId: orderId || '' },
          { address: addressIn || '' }
        ]
      }
    })

    if (!order) {
      console.log('❌ Order not found')
      return new NextResponse('*ok*', { status: 200 })
    }

    if (order.status === 'confirmed') {
      console.log('⚠️ Already confirmed')
      return new NextResponse('*ok*', { status: 200 })
    }

    const isConfirmed = pending === 0 || pending === '0'
    const paymentAmount = valueCoin ? parseFloat(valueCoin) : 0

    if (isConfirmed) {
      console.log('🎉 PAYMENT CONFIRMED (POST)!')
      
      await db.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: order.userId }
        })

        if (!user) throw new Error('User not found')

        const newBalance = user.balance + order.amount

        await tx.user.update({
          where: { id: order.userId },
          data: { balance: newBalance }
        })

        await tx.transaction.create({
          data: {
            userId: order.userId,
            type: 'deposit',
            amount: order.amount,
            balanceBefore: user.balance,
            balanceAfter: newBalance,
            description: `Deposit via ${coin?.toUpperCase() || order.currency.toUpperCase()}`,
            reference: order.orderId,
            status: 'completed'
          }
        })

        await tx.paymentOrder.update({
          where: { id: order.id },
          data: {
            status: 'confirmed',
            paymentReceived: paymentAmount,
            transactionHash: txidIn,
            paidAt: new Date()
          }
        })
      })

      console.log('✅ SUCCESS!')
    }

    return new NextResponse('*ok*', { status: 200 })
  } catch (error) {
    console.error('❌ POST webhook error:', error)
    return new NextResponse('*ok*', { status: 200 })
  }
}
