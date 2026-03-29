// Smart Internet Browsing Service
// Handles web search, page reading, and intelligent result aggregation

import ZAI from 'z-ai-web-dev-sdk'
import { db } from './db'

// Types
export interface SearchResult {
  url: string
  title: string
  snippet: string
  host_name: string
  date?: string
}

export interface PageContent {
  url: string
  title: string
  content: string
  publishedTime?: string
}

export interface BrowsingResult {
  answer: string
  sources: Array<{
    title: string
    url: string
    snippet: string
  }>
  mode: 'quick' | 'deep'
  searchTime: number
  sourcesCount: number
}

export interface BrowsingSettings {
  browsingEnabled: boolean
  defaultSearchMode: 'quick' | 'deep' | 'auto'
  quickSearchSources: number
  deepSearchSources: number
  searchTimeout: number
  pageReadTimeout: number
  maxConcurrentRequests: number
  cacheEnabled: boolean
  cacheDuration: number
}

// Cache for search results
const searchCache = new Map<string, { data: BrowsingResult; timestamp: number }>()

// Clean expired cache entries periodically
setInterval(() => {
  const now = Date.now()
  for (const [key, value] of searchCache.entries()) {
    // Default 1 hour cache
    if (now - value.timestamp > 3600000) {
      searchCache.delete(key)
    }
  }
}, 60000) // Clean every minute

export class BrowsingService {
  private zai: Awaited<ReturnType<typeof ZAI.create>> | null = null
  private settings: BrowsingSettings | null = null

  async initialize() {
    if (!this.zai) {
      this.zai = await ZAI.create()
    }
    return this.zai
  }

  // Get browsing settings from database
  async getSettings(): Promise<BrowsingSettings> {
    if (this.settings) return this.settings

    try {
      const settings = await db.browsingSettings.findFirst()
      if (settings) {
        this.settings = {
          browsingEnabled: settings.browsingEnabled,
          defaultSearchMode: settings.defaultSearchMode as 'quick' | 'deep' | 'auto',
          quickSearchSources: settings.quickSearchSources,
          deepSearchSources: settings.deepSearchSources,
          searchTimeout: settings.searchTimeout,
          pageReadTimeout: settings.pageReadTimeout,
          maxConcurrentRequests: settings.maxConcurrentRequests,
          cacheEnabled: settings.cacheEnabled,
          cacheDuration: settings.cacheDuration
        }
        return this.settings
      }
    } catch (error) {
      console.error('Error fetching browsing settings:', error)
    }

    // Default settings
    return {
      browsingEnabled: true,
      defaultSearchMode: 'auto',
      quickSearchSources: 3,
      deepSearchSources: 10,
      searchTimeout: 30000,
      pageReadTimeout: 15000,
      maxConcurrentRequests: 3,
      cacheEnabled: true,
      cacheDuration: 3600
    }
  }

  // Determine if query needs quick or deep search
  private determineSearchMode(query: string): 'quick' | 'deep' {
    const deepIndicators = [
      'compare', 'vs', 'versus', 'difference between',
      'analyze', 'analysis', 'detailed', 'comprehensive',
      'pros and cons', 'advantages', 'disadvantages',
      'research', 'study', 'in-depth', 'thorough',
      'multiple', 'various', 'all options', 'best',
      'top 10', 'top 5', 'review', 'reviews',
      'explain in detail', 'deep dive', 'full breakdown',
      'قارن', 'تحليل', 'تفصيلي', 'شامل', 'أفضل', 'مقارنة'
    ]

    const quickIndicators = [
      'what is', 'who is', 'when', 'where',
      'define', 'definition', 'meaning',
      'simple', 'brief', 'quickly', 'short',
      'ما هو', 'من هو', 'متى', 'أين', 'تعريف'
    ]

    const queryLower = query.toLowerCase()

    // Check for deep search indicators
    for (const indicator of deepIndicators) {
      if (queryLower.includes(indicator)) {
        return 'deep'
      }
    }

    // Check for quick search indicators
    for (const indicator of quickIndicators) {
      if (queryLower.includes(indicator)) {
        return 'quick'
      }
    }

    // Check query complexity by length and structure
    const wordCount = query.split(/\s+/).length
    if (wordCount > 20 || query.includes('?') && query.split('?').length > 2) {
      return 'deep'
    }

    return 'quick'
  }

  // Search the web
  async search(query: string, numResults: number): Promise<SearchResult[]> {
    await this.initialize()

    try {
      const results = await this.zai!.functions.invoke('web_search', {
        query,
        num: numResults
      })

      return results.map((r: any) => ({
        url: r.url,
        title: r.name,
        snippet: r.snippet,
        host_name: r.host_name,
        date: r.date
      }))
    } catch (error) {
      console.error('Search error:', error)
      throw new Error('Failed to search the web')
    }
  }

  // Read a web page
  async readPage(url: string): Promise<PageContent | null> {
    await this.initialize()

    try {
      const result = await this.zai!.functions.invoke('page_reader', {
        url
      })

      if (!result || !result.data) return null

      // Extract text from HTML
      const content = result.data.html
        ?.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        ?.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        ?.replace(/<[^>]*>/g, ' ')
        ?.replace(/\s+/g, ' ')
        ?.trim() || ''

      return {
        url: result.data.url || url,
        title: result.data.title || 'Unknown',
        content: content.substring(0, 15000), // Limit content length
        publishedTime: result.data.publishedTime
      }
    } catch (error) {
      console.error('Page read error:', error)
      return null
    }
  }

  // Clean and validate URL
  private isValidUrl(url: string): boolean {
    try {
      const parsed = new URL(url)
      // Only allow http and https
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return false
      }
      return true
    } catch {
      return false
    }
  }

  // Filter out low-quality or suspicious sources
  private filterSources(results: SearchResult[]): SearchResult[] {
    const blockedDomains = [
      'pinterest.com', 'facebook.com', 'twitter.com', 'instagram.com',
      'tiktok.com', 'reddit.com/r/', 'youtube.com/watch'
    ]

    return results.filter(r => {
      const url = r.url.toLowerCase()
      
      // Check blocked domains
      for (const blocked of blockedDomains) {
        if (url.includes(blocked)) return false
      }

      // Check for valid URL
      if (!this.isValidUrl(r.url)) return false

      // Check for minimum snippet length
      if (r.snippet && r.snippet.length < 30) return false

      return true
    })
  }

  // Quick search - fast, few sources, concise answer
  async quickSearch(query: string): Promise<BrowsingResult> {
    const startTime = Date.now()
    const settings = await this.getSettings()

    // Check cache
    const cacheKey = `quick:${query}`
    if (settings.cacheEnabled && searchCache.has(cacheKey)) {
      const cached = searchCache.get(cacheKey)!
      if (Date.now() - cached.timestamp < settings.cacheDuration * 1000) {
        return cached.data
      }
    }

    // Search
    const searchResults = await this.search(query, settings.quickSearchSources)
    const filteredResults = this.filterSources(searchResults).slice(0, 3)

    // Read top pages
    const pageContents: PageContent[] = []
    for (const result of filteredResults.slice(0, 2)) {
      const content = await this.readPage(result.url)
      if (content) {
        pageContents.push(content)
      }
    }

    // Generate answer
    const answer = await this.generateAnswer(query, pageContents, 'quick')

    const browsingResult: BrowsingResult = {
      answer,
      sources: filteredResults.map(r => ({
        title: r.title,
        url: r.url,
        snippet: r.snippet
      })),
      mode: 'quick',
      searchTime: Date.now() - startTime,
      sourcesCount: filteredResults.length
    }

    // Cache result
    if (settings.cacheEnabled) {
      searchCache.set(cacheKey, { data: browsingResult, timestamp: Date.now() })
    }

    return browsingResult
  }

  // Deep search - comprehensive, multiple sources, detailed analysis
  async deepSearch(query: string): Promise<BrowsingResult> {
    const startTime = Date.now()
    const settings = await this.getSettings()

    // Check cache
    const cacheKey = `deep:${query}`
    if (settings.cacheEnabled && searchCache.has(cacheKey)) {
      const cached = searchCache.get(cacheKey)!
      if (Date.now() - cached.timestamp < settings.cacheDuration * 1000) {
        return cached.data
      }
    }

    // Search with multiple queries for comprehensive coverage
    const queries = [
      query,
      `${query} guide`,
      `${query} explained`
    ]

    const allSearchResults: SearchResult[] = []
    for (const q of queries) {
      const results = await this.search(q, Math.ceil(settings.deepSearchSources / 3))
      allSearchResults.push(...results)
    }

    // Deduplicate by URL
    const uniqueResults = this.deduplicateResults(allSearchResults)
    const filteredResults = this.filterSources(uniqueResults).slice(0, settings.deepSearchSources)

    // Read pages concurrently with limit
    const pageContents: PageContent[] = []
    const concurrentLimit = settings.maxConcurrentRequests

    for (let i = 0; i < filteredResults.length; i += concurrentLimit) {
      const batch = filteredResults.slice(i, i + concurrentLimit)
      const batchResults = await Promise.allSettled(
        batch.map(r => this.readPage(r.url))
      )

      for (const result of batchResults) {
        if (result.status === 'fulfilled' && result.value) {
          pageContents.push(result.value)
        }
      }
    }

    // Generate comprehensive answer
    const answer = await this.generateAnswer(query, pageContents, 'deep')

    const browsingResult: BrowsingResult = {
      answer,
      sources: filteredResults.map(r => ({
        title: r.title,
        url: r.url,
        snippet: r.snippet
      })),
      mode: 'deep',
      searchTime: Date.now() - startTime,
      sourcesCount: filteredResults.length
    }

    // Cache result
    if (settings.cacheEnabled) {
      searchCache.set(cacheKey, { data: browsingResult, timestamp: Date.now() })
    }

    return browsingResult
  }

  // Deduplicate search results by URL
  private deduplicateResults(results: SearchResult[]): SearchResult[] {
    const seen = new Set<string>()
    const deduped: SearchResult[] = []

    for (const result of results) {
      const normalizedUrl = result.url.split('?')[0].split('#')[0]
      if (!seen.has(normalizedUrl)) {
        seen.add(normalizedUrl)
        deduped.push(result)
      }
    }

    return deduped
  }

  // Generate answer using LLM
  private async generateAnswer(
    query: string,
    pageContents: PageContent[],
    mode: 'quick' | 'deep'
  ): Promise<string> {
    await this.initialize()

    if (pageContents.length === 0) {
      return 'لم أتمكن من العثور على معلومات كافية للإجابة على سؤالك.'
    }

    // Prepare context from pages
    const context = pageContents.map((p, i) => 
      `[المصدر ${i + 1}: ${p.title}]\n${p.content.substring(0, 3000)}`
    ).join('\n\n---\n\n')

    const systemPrompt = mode === 'quick' 
      ? `أنت مساعد ذكي يجيب على الأسئلة بشكل مختصر ومباشر.
استخدم المعلومات المقدمة فقط للإجابة.
إذا لم تجد الإجابة في المصادر، قل ذلك بوضوح.
أجب بلغة السائل أو بالعربية إذا لم تحدد.
كن مختصراً ومباشراً.`
      : `أنت باحث محترف متخصص في تحليل وجمع المعلومات من مصادر متعددة.

قواعد مهمة:
1. قم بتحليل جميع المصادر المقدمة بعناية
2. ادمج المعلومات من مصادر مختلفة في إجابة شاملة
3. تعامل مع التناقضات بين المصادر بذكاء - اذكرها إذا وجدت
4. نظم الإجابة بشكل واضح مع عناوين ونقاط
5. قدم ملخصاً سريعاً أولاً ثم التفاصيل
6. لا تنسخ النصوص حرفياً - أعد صياغتها
7. إذا لم تجد معلومة كافية، اذكر ذلك
8. أجب بلغة السائل أو بالعربية

تنظيم الإجابة:
- ابدأ بملخص سريع (2-3 جمل)
- ثم النقاط الرئيسية
- ثم التفاصيل لكل نقطة
- اختم بخلاصة إذا لزم الأمر`

    try {
      const completion = await this.zai!.chat.completions.create({
        messages: [
          { role: 'assistant', content: systemPrompt },
          { 
            role: 'user', 
            content: `السؤال: ${query}\n\nالمصادر المتاحة:\n${context}\n\nأجب على السؤال بناءً على المصادر المقدمة.` 
          }
        ],
        thinking: { type: 'disabled' }
      })

      return completion.choices[0]?.message?.content || 'لم أتمكن من توليد إجابة.'
    } catch (error) {
      console.error('Answer generation error:', error)
      return 'حدث خطأ أثناء توليد الإجابة.'
    }
  }

  // Main browse function
  async browse(query: string, mode?: 'quick' | 'deep' | 'auto'): Promise<BrowsingResult> {
    const settings = await this.getSettings()

    if (!settings.browsingEnabled) {
      throw new Error('Internet browsing is disabled')
    }

    // Determine search mode
    let searchMode = mode || settings.defaultSearchMode
    if (searchMode === 'auto') {
      searchMode = this.determineSearchMode(query)
    }

    // Execute appropriate search
    if (searchMode === 'quick') {
      return this.quickSearch(query)
    } else {
      return this.deepSearch(query)
    }
  }

  // Check if query needs internet search
  needsInternetSearch(query: string): boolean {
    const internetIndicators = [
      'latest', 'recent', 'news', 'current', 'today', 'yesterday',
      'this week', 'this month', '2024', '2025', 'now',
      'search', 'find', 'look up', 'google', 'internet', 'web',
      'who won', 'what happened', 'when did', 'how much does',
      'price of', 'stock', 'weather', 'score', 'result',
      'أحدث', 'جديد', 'أخبار', 'الآن', 'اليوم', 'أمس',
      'بحث', 'جوغل', 'النت', 'ويب', 'من فاز', 'ماذا حدث',
      'سعر', 'طقس', 'نتيجة'
    ]

    const queryLower = query.toLowerCase()
    
    for (const indicator of internetIndicators) {
      if (queryLower.includes(indicator)) {
        return true
      }
    }

    return false
  }

  // Clear cache
  clearCache() {
    searchCache.clear()
  }
}

// Export singleton instance
export const browsingService = new BrowsingService()
