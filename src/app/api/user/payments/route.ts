/**
 * User Payment History API
 * 
 * GET /api/user/payments - Get user's payment orders
 */

import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '20')
    const status = searchParams.get('status')

    const where: any = { userId: user.id }
    if (status) {
      where.status = status
    }

    const orders = await db.paymentOrder.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        currency: {
          select: {
            ticker: true,
            name: true
          }
        }
      }
    })

    // Get totals
    const stats = await db.paymentOrder.aggregate({
      where: { userId: user.id, status: 'paid' },
      _sum: { amountUsd: true },
      _count: true
    })

    return NextResponse.json({
      orders: orders.map(o => ({
        orderId: o.orderId,
        amountUsd: o.amountUsd,
        amountCrypto: o.amountCrypto,
        currency: o.currency.ticker,
        currencyName: o.currency.name,
        status: o.status,
        paymentAddress: o.paymentAddress,
        txid: o.txid,
        confirmations: o.confirmations,
        createdAt: o.createdAt,
        paidAt: o.paidAt,
        expiresAt: o.expiresAt
      })),
      stats: {
        totalDeposited: stats._sum.amountUsd || 0,
        totalOrders: stats._count || 0
      }
    })

  } catch (error) {
    console.error('Get payment history error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
