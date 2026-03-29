import { PrismaClient } from '@prisma/client'
import { hash } from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Create admin user
  const adminPassword = await hash('admin123456', 12)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@aigateway.com' },
    update: {},
    create: {
      email: 'admin@aigateway.com',
      name: 'Admin',
      password: adminPassword,
      role: 'admin',
      balance: 1000,
      status: 'active'
    }
  })
  console.log('✅ Created admin user:', admin.email)

  // Create MegaLLM provider
  const provider = await prisma.provider.upsert({
    where: { name: 'MegaLLM' },
    update: {},
    create: {
      name: 'MegaLLM',
      baseUrl: 'https://ai.megallm.io/v1',
      status: 'active',
      priority: 1,
      timeout: 60000,
      maxRetries: 3
    }
  })
  console.log('✅ Created provider:', provider.name)

  // Add provider key if environment variable exists
  const megaLlmKey = process.env.MEGALLM_API_KEY
  if (megaLlmKey) {
    await prisma.providerKey.upsert({
      where: { id: 'megallm-key-1' },
      create: {
        id: 'megallm-key-1',
        providerId: provider.id,
        key: megaLlmKey,
        keyPrefix: megaLlmKey.substring(0, 8),
        status: 'active',
        maxUsage: 10000000
      },
      update: {
        key: megaLlmKey,
        keyPrefix: megaLlmKey.substring(0, 8)
      }
    })
    console.log('✅ Added MegaLLM API key')
  } else {
    console.log('⚠️ MEGALLM_API_KEY not set, skipping provider key creation')
  }

  // Create models
  const models = [
    {
      name: 'deepseek-ai/deepseek-v3.1-terminus',
      displayName: 'DeepSeek V3.1 Terminus',
      description: 'DeepSeek V3.1 Terminus - Advanced reasoning model',
      contextLength: 128000,
      maxOutput: 8192,
      inputPrice: 1.0,
      outputPrice: 2.0,
      priority: 3
    },
    {
      name: 'openai-gpt-oss-120b',
      displayName: 'GPT-OSS 120B',
      description: 'OpenAI GPT-OSS 120B parameter model',
      contextLength: 8192,
      maxOutput: 4096,
      inputPrice: 0.5,
      outputPrice: 1.5,
      priority: 2
    },
    {
      name: 'openai-gpt-oss-20b',
      displayName: 'GPT-OSS 20B',
      description: 'OpenAI GPT-OSS 20B parameter model',
      contextLength: 4096,
      maxOutput: 2048,
      inputPrice: 0.2,
      outputPrice: 0.6,
      priority: 1
    }
  ]

  for (const model of models) {
    await prisma.model.upsert({
      where: { name: model.name },
      update: {
        displayName: model.displayName,
        description: model.description,
        contextLength: model.contextLength,
        maxOutput: model.maxOutput,
        inputPrice: model.inputPrice,
        outputPrice: model.outputPrice
      },
      create: {
        providerId: provider.id,
        ...model,
        status: 'active'
      }
    })
    console.log('✅ Created model:', model.displayName)
  }

  // Create subscription plans
  const plans = [
    {
      name: 'free',
      displayName: 'Free',
      description: 'Get started with free credits',
      price: 0,
      monthlyTokens: 0,
      dailyTokens: 20000,
      rateLimit: 10,
      features: JSON.stringify(['$5 free credit', '20K tokens/day demo', 'Community support'])
    },
    {
      name: 'pro',
      displayName: 'Pro',
      description: 'For power users and small teams',
      price: 29,
      monthlyTokens: 50000000,
      dailyTokens: 0,
      rateLimit: 60,
      features: JSON.stringify(['$50 credit included', 'Unlimited API calls', 'Priority support', 'Analytics dashboard'])
    },
    {
      name: 'enterprise',
      displayName: 'Enterprise',
      description: 'For large organizations',
      price: 0,
      monthlyTokens: 0,
      dailyTokens: 0,
      rateLimit: 1000,
      features: JSON.stringify(['Volume discounts', 'Dedicated support', 'Custom models', 'SLA guarantee'])
    }
  ]

  for (const plan of plans) {
    await prisma.subscription.upsert({
      where: { name: plan.name },
      update: {
        displayName: plan.displayName,
        description: plan.description,
        price: plan.price,
        features: plan.features
      },
      create: plan
    })
    console.log('✅ Created subscription plan:', plan.displayName)
  }

  // Create settings
  const settings = [
    { key: 'site_name', value: 'AI Gateway', description: 'Site name' },
    { key: 'default_daily_tokens', value: '20000', description: 'Default daily token limit for free users' },
    { key: 'min_balance', value: '0', description: 'Minimum balance required for API calls' },
    { key: 'rate_limit_window', value: '60', description: 'Rate limit window in seconds' }
  ]

  for (const setting of settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting
    })
  }
  console.log('✅ Created settings')

  console.log('🎉 Seeding completed!')
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
