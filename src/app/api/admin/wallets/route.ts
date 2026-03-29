import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

// Get all wallets
export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const wallets = await db.wallet.findMany({
      orderBy: { currency: 'asc' },
      include: {
        _count: {
          select: { paymentOrders: true }
        }
      }
    })

    return NextResponse.json({ wallets })
  } catch (error) {
    console.error('Error fetching wallets:', error)
    return NextResponse.json(
      { error: 'Failed to fetch wallets' },
      { status: 500 }
    )
  }
}

// Create or update wallet
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { currency, ticker, address, webhookUrl, minAmount } = body

    if (!currency || !ticker || !address) {
      return NextResponse.json({ 
        error: 'Currency, ticker, and address are required' 
      }, { status: 400 })
    }

    // Upsert wallet
    const wallet = await db.wallet.upsert({
      where: { currency: currency.toLowerCase() },
      create: {
        currency: currency.toLowerCase(),
        ticker: ticker.toLowerCase(),
        address,
        webhookUrl,
        minAmount: parseFloat(minAmount) || 1,
        status: 'active'
      },
      update: {
        ticker: ticker.toLowerCase(),
        address,
        webhookUrl,
        minAmount: parseFloat(minAmount) || 1
      }
    })

    return NextResponse.json({ success: true, wallet })
  } catch (error) {
    console.error('Error saving wallet:', error)
    return NextResponse.json(
      { error: 'Failed to save wallet' },
      { status: 500 }
    )
  }
}

// Delete wallet
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Wallet ID required' }, { status: 400 })
    }

    await db.wallet.delete({
      where: { id }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting wallet:', error)
    return NextResponse.json(
      { error: 'Failed to delete wallet' },
      { status: 500 }
    )
  }
}
