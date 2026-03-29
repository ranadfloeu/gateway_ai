import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  try {
    const providers = await db.provider.findMany({
      include: {
        models: { 
          select: { name: true, displayName: true },
          where: { status: 'active' }
        },
        providerKeys: { 
          select: { keyPrefix: true, status: true },
          where: { status: 'active' }
        }
      }
    })
    
    const result = providers.map(p => ({
      name: p.name,
      baseUrl: p.baseUrl,
      status: p.status,
      models: p.models.map(m => m.name),
      keys: p.providerKeys.map(k => ({ prefix: k.keyPrefix, status: k.status }))
    }))
    
    return NextResponse.json({ providers: result })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
