import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const modelId = searchParams.get('model') || 'zai-org/glm-5'
  
  try {
    // Try to find model like the gateway does
    const model = await db.model.findFirst({
      where: {
        OR: [
          { id: modelId },
          { name: modelId },
          { displayName: modelId }
        ],
        status: 'active'
      },
      include: {
        provider: true
      }
    })
    
    if (!model) {
      const allModels = await db.model.findMany({
        where: { status: 'active' },
        select: { id: true, name: true, displayName: true, providerId: true }
      })
      return NextResponse.json({ 
        error: 'Model not found',
        searchId: modelId,
        allModels
      })
    }
    
    return NextResponse.json({
      found: true,
      model: {
        id: model.id,
        name: model.name,
        displayName: model.displayName,
        providerId: model.providerId,
        provider: model.provider
      }
    })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
