import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

// This endpoint checks CryptAPI logs for payment status
// It's used when webhooks might not be delivered (sandbox environment)

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const orderId = searchParams.get('orderId')
    const forceCheck = searchParams.get('force') === 'true'

    if (!orderId) {
      return NextResponse.json({ error: 'Order ID required' }, { status: 400 })
    }

    const order = await db.paymentOrder.findFirst({
      where: {
        orderId,
        userId: user.id
      }
    })

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    console.log(`[Payment Status] Order: ${order.orderId}, Status: ${order.status}`)

    // Check if order is expired
    if (order.status === 'pending' && order.expiresAt && new Date() > order.expiresAt) {
      await db.paymentOrder.update({
        where: { id: order.id },
        data: { status: 'expired' }
      })
      return NextResponse.json({
        order: {
          orderId: order.orderId,
          status: 'expired',
          amount: order.amount,
          cryptoAmount: order.cryptoAmount,
          currency: order.currency,
          address: order.address,
          createdAt: order.createdAt,
          expiresAt: order.expiresAt
        }
      })
    }

    // If already confirmed, return immediately
    if (order.status === 'confirmed') {
      return NextResponse.json({
        order: {
          orderId: order.orderId,
          status: 'confirmed',
          amount: order.amount,
          cryptoAmount: order.cryptoAmount,
          currency: order.currency,
          address: order.address,
          paymentReceived: order.paymentReceived,
          transactionHash: order.transactionHash,
          createdAt: order.createdAt,
          paidAt: order.paidAt
        }
      })
    }

    // For pending orders, check CryptAPI logs
    if (order.status === 'pending' && order.address) {
      console.log(`[Payment Status] Checking CryptAPI logs for pending order...`)
      
      try {
        const wallet = await db.wallet.findFirst({
          where: { currency: order.currency }
        })

        if (wallet && order.callbackUrl) {
          // Call CryptAPI logs endpoint
          // The callback URL must match exactly what was used when creating the payment
          const logsUrl = `https://api.cryptapi.io/${wallet.ticker}/logs/?callback=${encodeURIComponent(order.callbackUrl)}`
          
          console.log(`[Payment Status] Fetching logs: ${logsUrl}`)
          
          const logsResponse = await fetch(logsUrl, {
            headers: {
              'User-Agent': 'AI-Gateway/1.0'
            }
          })
          
          const logsData = await logsResponse.json()
          
          console.log(`[Payment Status] CryptAPI logs response:`, JSON.stringify(logsData, null, 2))

          if (logsData.status === 'success') {
            const callbacks = logsData.callbacks || []
            
            console.log(`[Payment Status] Found ${callbacks.length} callbacks`)

            for (const callback of callbacks) {
              const valueCoin = callback.value_coin || 0
              const txidIn = callback.txid_in
              const confirmations = callback.confirmations || 0
              
              // Check callback result: pending, sent, or done
              const result = callback.result
              
              // Check pending field: 0 = confirmed, 1 = pending
              const pendingField = callback.pending
              const confirmedField = callback.confirmed
              
              console.log(`[Payment Status] Callback:`, {
                txid: txidIn?.substring(0, 10),
                valueCoin,
                confirmations,
                result,
                pendingField,
                confirmedField
              })
              
              // Payment is confirmed if:
              // - result is 'done' or 'sent' (sent means payment received but webhook didn't respond)
              // - pending is 0
              // - confirmed is 1
              const isConfirmed = 
                result === 'done' || 
                result === 'sent' ||
                pendingField === 0 || 
                pendingField === '0' ||
                confirmedField === 1 ||
                confirmedField === '1'
              
              if (isConfirmed && order.status !== 'confirmed') {
                console.log(`[Payment Status] ✅ CONFIRMED! Processing payment...`)
                
                // Credit user's balance
                await db.$transaction(async (tx) => {
                  const currentUser = await tx.user.findUnique({
                    where: { id: order.userId }
                  })

                  if (!currentUser) {
                    throw new Error('User not found')
                  }

                  const newBalance = currentUser.balance + order.amount
                  console.log(`[Payment Status] Balance update: ${currentUser.balance} + ${order.amount} = ${newBalance}`)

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
                      balanceBefore: currentUser.balance,
                      balanceAfter: newBalance,
                      description: `Deposit via ${order.currency.toUpperCase()} - TX: ${txidIn?.substring(0, 10)}...`,
                      reference: order.orderId,
                      status: 'completed'
                    }
                  })

                  // Update payment order
                  await tx.paymentOrder.update({
                    where: { id: order.id },
                    data: {
                      status: 'confirmed',
                      paymentReceived: valueCoin,
                      transactionHash: txidIn,
                      paidAt: new Date()
                    }
                  })
                })

                console.log(`[Payment Status] ✅ Payment confirmed and balance updated!`)
                
                return NextResponse.json({
                  order: {
                    orderId: order.orderId,
                    status: 'confirmed',
                    amount: order.amount,
                    cryptoAmount: order.cryptoAmount,
                    currency: order.currency,
                    address: order.address,
                    paymentReceived: valueCoin,
                    transactionHash: txidIn,
                    createdAt: order.createdAt,
                    paidAt: new Date()
                  },
                  message: 'Payment confirmed! Balance updated.'
                })
              } else if (result === 'pending' || pendingField === 1 || pendingField === '1') {
                // Payment is pending (in mempool)
                console.log(`[Payment Status] Payment pending in mempool`)
                
                await db.paymentOrder.update({
                  where: { id: order.id },
                  data: {
                    paymentReceived: valueCoin,
                    transactionHash: txidIn
                  }
                })
                
                return NextResponse.json({
                  order: {
                    orderId: order.orderId,
                    status: 'pending',
                    amount: order.amount,
                    cryptoAmount: order.cryptoAmount,
                    currency: order.currency,
                    address: order.address,
                    paymentReceived: valueCoin,
                    transactionHash: txidIn,
                    createdAt: order.createdAt,
                    expiresAt: order.expiresAt
                  },
                  message: 'Payment detected, waiting for confirmations...'
                })
              }
            }
          }
        }
      } catch (error) {
        console.error('[Payment Status] Error checking CryptAPI:', error)
      }
    }

    // Return current status
    return NextResponse.json({
      order: {
        orderId: order.orderId,
        status: order.status,
        amount: order.amount,
        cryptoAmount: order.cryptoAmount,
        currency: order.currency,
        address: order.address,
        paymentReceived: order.paymentReceived,
        transactionHash: order.transactionHash,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
        expiresAt: order.expiresAt
      }
    })
  } catch (error) {
    console.error('[Payment Status] Error:', error)
    return NextResponse.json(
      { error: 'Failed to check payment status' },
      { status: 500 }
    )
  }
}
