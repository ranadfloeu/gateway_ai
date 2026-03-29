import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST() {
  try {
    const updates = []
    
    // Fix GLM-5 model - the name should be the full model ID
    const glm5Model = await db.model.findFirst({
      where: { id: { contains: 'glm-5' } }
    })
    
    if (glm5Model) {
      await db.model.update({
        where: { id: glm5Model.id },
        data: { 
          name: 'zai-org/glm-5',  // This is what atlascloud expects
        }
      })
      updates.push(`Updated GLM-5 model name to: zai-org/glm-5`)
    }
    
    // Fix MiniMax M2.5 model
    const minimaxModel = await db.model.findFirst({
      where: { id: 'minimaxai/minimax-m2.5' }
    })
    
    if (minimaxModel) {
      await db.model.update({
        where: { id: minimaxModel.id },
        data: {
          name: 'minimaxai/minimax-m2.5',  // This is what atlascloud expects
        }
      })
      updates.push(`Updated MiniMax M2.5 model name`)
    }
    
    return NextResponse.json({ 
      success: true, 
      updates,
      message: 'Model names updated to match provider API!'
    })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
