/**
 * Payment Callback API - Webhook for CryptAPI payment notifications
 * 
 * GET /api/payment/callback
 * 
 * This endpoint receives callbacks from CryptAPI when a payment is made.
 * It verifies the payment and updates the user's balance.
 */

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// CryptAPI callback IPs whitelist
const CRYPTAPI_IPS = ['51.77.105.132', '135.125.112.47']

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    // Get callback parameters from URL
    const { searchParams } = new URL(request.url)
    
    const orderId = searchParams.get('order_id')
    
    // CryptAPI callback parameters
    const addressIn = searchParams.get('address_in')
    const addressOut = searchParams.get('address_out')
    const txidIn = searchParams.get('txid_in')
    const txidOut = searchParams.get('txid_out')
    const value = searchParams.get('value')
    const valueCoin = searchParams.get('value_coin')
    const valueUsd = searchParams.get('value_usd')
    const confirmations = searchParams.get('confirmations')
    const coin = searchParams.get('coin')
    const pending = searchParams.get('pending')
    const nonce = searchParams.get('nonce')
    const fee = searchParams.get('fee')
    const price = searchParams.get('price')
    const time = searchParams.get('time')
    const timeConfirmed = searchParams.get('time_confirmed')

    console.log(`[Callback] Received callback for order: ${orderId}`)
    console.log(`[Callback] TXID: ${txidIn}, Value: ${value}, Confirmations: ${confirmations}`)

    // ==================== Basic Validation ====================

    // Validate order ID
    if (!orderId) {
      console.error('[Callback] Missing order ID')
      return new Response('Missing order ID', { status: 400 })
    }

    // ==================== Find Order ====================

    const order = await db.paymentOrder.findUnique({
      where: { orderId },
      include: {
        user: true
      }
    })

    if (!order) {
      console.error(`[Callback] Order not found: ${orderId}`)
      return new Response('Order not found', { status: 404 })
    }

    // Check if already processed
    if (order.status === 'paid' || order.status === 'confirmed') {
      console.log(`[Callback] Order ${orderId} already processed`)
      return new Response('Already processed', { status: 200 })
    }

    // Check if order expired
    if (order.expiresAt && new Date() > order.expiresAt) {
      console.log(`[Callback] Order ${orderId} has expired`)
      await db.paymentOrder.update({
        where: { id: order.id },
        data: { status: 'expired' }
      })
      return new Response('Order expired', { status: 200 })
    }

    // ==================== Validate Payment Address ====================

    if (addressIn !== order.paymentAddress) {
      console.error(`[Callback] Address mismatch for order ${orderId}`)
      console.error(`[Callback] Expected: ${order.paymentAddress}, Got: ${addressIn}`)
      
      await db.paymentLog.create({
        data: {
          orderId: order.id,
          type: 'warning',
          message: 'Payment address mismatch',
          data: JSON.stringify({ expected: order.paymentAddress, received: addressIn }),
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown'
        }
      })
      
      return new Response('Address mismatch', { status: 400 })
    }

    // ==================== Validate TXID (Prevent Replay) ====================

    if (txidIn) {
      const existingTx = await db.paymentOrder.findFirst({
        where: {
          txid: txidIn,
          NOT: { id: order.id }
        }
      })

      if (existingTx) {
        console.error(`[Callback] TXID already used: ${txidIn}`)
        
        await db.paymentLog.create({
          data: {
            orderId: order.id,
            type: 'error',
            message: 'Duplicate TXID detected',
            data: JSON.stringify({ txid: txidIn, existingOrder: existingTx.orderId }),
            ipAddress: request.headers.get('x-forwarded-for') || 'unknown'
          }
        })
        
        return new Response('Duplicate transaction', { status: 400 })
      }
    }

    // ==================== Validate Amount ====================

    const receivedValue = parseFloat(value || '0')
    
    if (receivedValue <= 0) {
      console.error(`[Callback] Invalid value: ${value}`)
      return new Response('Invalid value', { status: 400 })
    }

    // Check if this is a pending transaction
    const isPending = pending === '1'
    const confirmationCount = parseInt(confirmations || '0')

    // ==================== Store Callback Data ====================

    const callbackData = {
      address_in: addressIn || '',
      address_out: addressOut || '',
      txid_in: txidIn || '',
      txid_out: txidOut || undefined,
      value: value || '',
      value_coin: valueCoin || undefined,
      value_usd: valueUsd || undefined,
      confirmations: confirmationCount,
      coin: coin || '',
      pending: isPending ? 1 : 0,
      nonce: nonce || undefined,
      fee: fee || undefined,
      price: price || undefined,
      time: time || undefined,
      time_confirmed: timeConfirmed || undefined
    }

    // Log the callback
    await db.paymentLog.create({
      data: {
        orderId: order.id,
        type: 'callback',
        message: `Callback received: ${confirmations} confirmations, $${valueUsd || 'N/A'}`,
        data: JSON.stringify(callbackData),
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown'
      }
    })

    // ==================== Update Order Status ====================

    const requiredConfirmations = 1 // Default to 1 confirmation
    
    // Update order with callback data
    await db.paymentOrder.update({
      where: { id: order.id },
      data: {
        txid: txidIn,
        txHash: txidIn,
        confirmations: confirmationCount,
        receivedAmount: receivedValue,
        callbackData: JSON.stringify(callbackData),
        status: isPending ? 'waiting_payment' : (confirmationCount >= requiredConfirmations ? 'confirmed' : 'waiting_payment'),
        paidAt: isPending ? undefined : new Date(),
        confirmedAt: confirmationCount >= requiredConfirmations && !isPending ? new Date() : undefined
      }
    })

    // ==================== Check Confirmations ====================

    if (isPending) {
      console.log(`[Callback] Order ${orderId} has pending transaction`)
      return new Response('Pending transaction recorded', { status: 200 })
    }

    if (confirmationCount < requiredConfirmations) {
      console.log(`[Callback] Order ${orderId} needs more confirmations: ${confirmationCount}/${requiredConfirmations}`)
      return new Response('Waiting for confirmations', { status: 200 })
    }

    // ==================== Credit User Balance ====================

    // Calculate amount in USD
    let creditAmount = order.amountUsd
    
    // If we have actual USD value from callback, use that
    if (valueUsd && parseFloat(valueUsd) > 0) {
      creditAmount = parseFloat(valueUsd)
    }

    // Get current user balance
    const user = await db.user.findUnique({
      where: { id: order.userId },
      select: { balance: true }
    })

    if (!user) {
      console.error(`[Callback] User not found: ${order.userId}`)
      return new Response('User not found', { status: 404 })
    }

    const balanceBefore = user.balance
    const balanceAfter = balanceBefore + creditAmount

    // Update user balance
    await db.user.update({
      where: { id: order.userId },
      data: { balance: balanceAfter }
    })

    // Create transaction record
    await db.transaction.create({
      data: {
        userId: order.userId,
        type: 'deposit',
        amount: creditAmount,
        balanceBefore,
        balanceAfter,
        description: `Deposit via ${order.currencyName || order.currencyTicker.toUpperCase()}`,
        reference: orderId,
        status: 'completed'
      }
    })

    // Update order status to paid
    await db.paymentOrder.update({
      where: { id: order.id },
      data: {
        status: 'paid',
        confirmedAt: new Date()
      }
    })

    // Log successful payment
    await db.paymentLog.create({
      data: {
        orderId: order.id,
        type: 'info',
        message: `Payment confirmed: $${creditAmount.toFixed(2)} credited to user`,
        data: JSON.stringify({
          creditAmount,
          balanceBefore,
          balanceAfter,
          txid: txidIn
        }),
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown'
      }
    })

    console.log(`[Callback] Order ${orderId} paid! Credited $${creditAmount.toFixed(2)} to user ${order.user.email}`)
    console.log(`[Callback] Processing time: ${Date.now() - startTime}ms`)

    return new Response('OK', { status: 200 })

  } catch (error) {
    console.error('[Callback] Error processing callback:', error)
    
    // Try to log the error
    try {
      const orderId = new URL(request.url).searchParams.get('order_id')
      if (orderId) {
        const order = await db.paymentOrder.findUnique({
          where: { orderId }
        })
        
        if (order) {
          await db.paymentLog.create({
            data: {
              orderId: order.id,
              type: 'error',
              message: `Callback processing error: ${error instanceof Error ? error.message : 'Unknown error'}`,
              ipAddress: request.headers.get('x-forwarded-for') || 'unknown'
            }
          })
        }
      }
    } catch (logError) {
      console.error('[Callback] Failed to log error:', logError)
    }

    return new Response('Internal error', { status: 500 })
  }
}
