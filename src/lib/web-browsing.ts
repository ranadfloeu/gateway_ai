/**
 * Web Browsing Service - Smart Internet Search for AI Chat
 * 
 * Features:
 * - Quick Search (fast, 1-2 sources)
 * - Deep Search (comprehensive, 3-10 sources)
 * - Content extraction and analysis
 * - Source aggregation
 */

import ZAI from 'z-ai-web-dev-sdk'

// ==================== Types ====================

export type SearchMode = 'quick' | 'deep' | 'auto'

export interface BrowsingConfig {
  enabled: boolean
  mode: SearchMode
  maxSourcesQuick: number
  maxSourcesDeep: number
  timeout: number
  enableCaching: boolean
  cacheDuration: number
}

export interface SearchResult {
  title: string
  url: string
  snippet: string
  hostName: string
  content?: string
}

export interface BrowsingResult {
  success: boolean
  query: string
  mode: 'quick' | 'deep'
  summary: string
  detailedAnswer: string
  sources: Array<{
    title: string
    url: string
    relevance: number
  }>
  confidence: number
  processingTime: number
  error?: string
}

// ==================== Default Config ====================

export const DEFAULT_BROWSING_CONFIG: BrowsingConfig = {
  enabled: true,
  mode: 'auto',
  maxSourcesQuick: 2,
  maxSourcesDeep: 10,
  timeout: 15000, // 15 seconds timeout (reduced from 30s)
  enableCaching: true,
  cacheDuration: 3600000
}

// ==================== Web Browsing Service ====================

class WebBrowsingService {
  private zai: Awaited<ReturnType<typeof ZAI.create>> | null = null
  private cache = new Map<string, { data: unknown; timestamp: number }>()
  private config: BrowsingConfig

  constructor(config: Partial<BrowsingConfig> = {}) {
    this.config = { ...DEFAULT_BROWSING_CONFIG, ...config }
  }

  async initialize(): Promise<void> {
    if (!this.zai) {
      this.zai = await ZAI.create()
    }
  }

  updateConfig(config: Partial<BrowsingConfig>): void {
    this.config = { ...this.config, ...config }
  }

  getConfig(): BrowsingConfig {
    return { ...this.config }
  }

  // ==================== Main Browse Method ====================

  async browse(query: string, mode: SearchMode = 'auto'): Promise<BrowsingResult> {
    const startTime = Date.now()

    try {
      await this.initialize()

      // Determine actual mode
      const actualMode = mode === 'auto' ? this.determineSearchMode(query) : mode
      const maxSources = actualMode === 'quick' 
        ? this.config.maxSourcesQuick 
        : this.config.maxSourcesDeep

      console.log(`[WebBrowsing] Mode: ${actualMode}, Max sources: ${maxSources}`)

      // Create timeout promise
      const timeoutMs = this.config.timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Browsing timeout')), timeoutMs)
      })

      // Step 1: Search the web with timeout
      const searchResults = await Promise.race([
        this.searchWeb(query, maxSources),
        timeoutPromise
      ])

      if (searchResults.length === 0) {
        return {
          success: false,
          query,
          mode: actualMode,
          summary: '',
          detailedAnswer: '',
          sources: [],
          confidence: 0,
          processingTime: Date.now() - startTime,
          error: 'لم يتم العثور على نتائج'
        }
      }

      // Step 2: Read content from top sources with timeout
      const sourcesWithContent = await Promise.race([
        this.readSources(searchResults),
        timeoutPromise
      ])

      // Step 3: Analyze and synthesize with timeout
      const analysis = await Promise.race([
        this.analyzeResults(query, sourcesWithContent, actualMode),
        timeoutPromise
      ])

      return {
        success: true,
        query,
        mode: actualMode,
        summary: analysis.summary,
        detailedAnswer: analysis.detailedAnswer,
        sources: analysis.sources,
        confidence: analysis.confidence,
        processingTime: Date.now() - startTime
      }

    } catch (error) {
      console.error('[WebBrowsing] Error:', error)
      const isTimeout = error instanceof Error && error.message === 'Browsing timeout'
      return {
        success: false,
        query,
        mode: mode === 'auto' ? 'quick' : mode,
        summary: '',
        detailedAnswer: '',
        sources: [],
        confidence: 0,
        processingTime: Date.now() - startTime,
        error: isTimeout ? 'انتهت مهلة البحث. يرجى المحاولة مرة أخرى.' : (error instanceof Error ? error.message : 'Unknown error')
      }
    }
  }

  // ==================== Helper Methods ====================

  private determineSearchMode(query: string): 'quick' | 'deep' {
    const deepIndicators = [
      'قارن', 'compare', 'فرق', 'difference',
      'تحليل', 'analyze', 'analysis',
      'تفصيل', 'detailed',
      'مراجعة', 'review', 'تقييم',
      'الأفضل', 'best', 'top',
      'كيف', 'how to', 'لماذا', 'why',
      'شرح', 'explain',
      'research', 'بحث', 'دراسة'
    ]

    const queryLower = query.toLowerCase()
    const hasDeepIndicator = deepIndicators.some(i => queryLower.includes(i))
    
    // Long or complex queries favor deep search
    if (query.length > 100 || query.split(' ').length > 15) {
      return 'deep'
    }

    return hasDeepIndicator ? 'deep' : 'quick'
  }

  private async searchWeb(query: string, limit: number): Promise<SearchResult[]> {
    if (!this.zai) throw new Error('Service not initialized')

    try {
      // Check cache
      const cacheKey = `search:${query}:${limit}`
      if (this.config.enableCaching) {
        const cached = this.getFromCache(cacheKey)
        if (cached) return cached as SearchResult[]
      }

      // Enhance query with current year for time-sensitive topics
      const currentYear = new Date().getFullYear()
      const enhancedQuery = query.includes(currentYear.toString()) 
        ? query 
        : `${query} ${currentYear}`

      // Use web_search function
      const results = await this.zai.functions.invoke('web_search', {
        query: enhancedQuery,
        num: limit * 2 // Get more to filter
      })

      // Process and filter results
      const processed: SearchResult[] = (results || [])
        .filter((r: any) => r.snippet && r.snippet.length > 20)
        .map((r: any) => ({
          title: r.name || r.title || 'Untitled',
          url: r.url,
          snippet: r.snippet || '',
          hostName: r.host_name || new URL(r.url).hostname
        }))
        .slice(0, limit)

      // Cache results
      if (this.config.enableCaching) {
        this.setCache(cacheKey, processed)
      }

      return processed
    } catch (error) {
      console.error('[WebBrowsing] Search error:', error)
      return []
    }
  }

  private async readSources(sources: SearchResult[]): Promise<SearchResult[]> {
    if (!this.zai) throw new Error('Service not initialized')

    const results: SearchResult[] = []
    const pageReadTimeout = 5000 // 5 seconds per page

    // Read pages in parallel for faster results
    const readPromises = sources.map(async (source) => {
      try {
        // Check cache
        const cacheKey = `page:${source.url}`
        if (this.config.enableCaching) {
          const cached = this.getFromCache(cacheKey)
          if (cached) {
            return cached as SearchResult
          }
        }

        // Read page content with timeout
        const timeoutPromise = new Promise<null>((_, reject) => {
          setTimeout(() => reject(new Error('Page read timeout')), pageReadTimeout)
        })

        const pageResult = await Promise.race([
          this.zai!.functions.invoke('page_reader', { url: source.url }),
          timeoutPromise
        ]) as any

        if (pageResult?.data?.html) {
          const content = this.extractText(pageResult.data.html)
          
          const enhanced: SearchResult = {
            ...source,
            content: content.slice(0, 5000) // Reduced from 8000 to 5000 for faster processing
          }

          // Cache
          if (this.config.enableCaching) {
            this.setCache(cacheKey, enhanced)
          }
          
          return enhanced
        }
        
        return source
      } catch (error) {
        // Keep source without content
        return source
      }
    })

    const settled = await Promise.allSettled(readPromises)
    for (const result of settled) {
      if (result.status === 'fulfilled' && result.value) {
        results.push(result.value)
      }
    }

    return results
  }

  private extractText(html: string): string {
    return html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, '')
      .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim()
  }

  private async analyzeResults(
    query: string,
    sources: SearchResult[],
    mode: 'quick' | 'deep'
  ): Promise<{
    summary: string
    detailedAnswer: string
    sources: Array<{ title: string; url: string; relevance: number }>
    confidence: number
  }> {
    if (!this.zai) throw new Error('Service not initialized')

    // Prepare context from sources
    const sourcesContext = sources
      .map((s, i) => `[المصدر ${i + 1}: ${s.title}]\n${s.content || s.snippet}`)
      .join('\n\n---\n\n')

    const systemPrompt = mode === 'quick' 
      ? `أنت مساعد بحث سريع. قدم إجابة مختصرة ومباشرة بناءً على المصادر المتوفرة.
قواعد:
- أجب بشكل مختصر (2-4 جمل)
- استخدم المعلومات من المصادر فقط
- إذا كانت المعلومات غير كافية، قل ذلك`
      : `أنت باحث متخصص. قدم تحليلاً شاملاً ومفصلاً بناءً على المصادر المتوفرة.
قواعد:
- قدم ملخصاً سريعاً أولاً
- ثم تحليل مفصل مع نقاط رئيسية
- قارن بين المصادر إذا كان هناك اختلاف
- قيم موثوقية المعلومات`

    try {
      const completion = await this.zai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `السؤال: ${query}\n\nالمصادر:\n${sourcesContext}` }
        ],
        temperature: 0.3,
        max_tokens: mode === 'quick' ? 500 : 2000
      })

      const response = completion.choices[0]?.message?.content || ''
      const lines = response.split('\n')
      const summary = lines.slice(0, 3).join(' ')
      
      const citedSources = sources.slice(0, mode === 'quick' ? 2 : 5).map((s, i) => ({
        title: s.title,
        url: s.url,
        relevance: 100 - (i * 10)
      }))

      const avgQuality = sources.length > 0 ? 70 : 40
      const confidence = Math.min(95, Math.max(50, avgQuality))

      return {
        summary,
        detailedAnswer: response,
        sources: citedSources,
        confidence
      }
    } catch (error) {
      const summary = sources[0]?.snippet || 'لم يتم العثور على معلومات كافية'
      return {
        summary,
        detailedAnswer: sources.map(s => `${s.title}:\n${s.snippet}`).join('\n\n'),
        sources: sources.slice(0, 3).map((s, i) => ({
          title: s.title,
          url: s.url,
          relevance: 100 - (i * 20)
        })),
        confidence: 40
      }
    }
  }

  // ==================== Cache Methods ====================

  private getFromCache(key: string): unknown | null {
    const cached = this.cache.get(key)
    if (cached && Date.now() - cached.timestamp < this.config.cacheDuration) {
      return cached.data
    }
    this.cache.delete(key)
    return null
  }

  private setCache(key: string, data: unknown): void {
    this.cache.set(key, { data, timestamp: Date.now() })
    
    // Clean old entries
    if (this.cache.size > 100) {
      const now = Date.now()
      for (const [k, v] of this.cache.entries()) {
        if (now - v.timestamp > this.config.cacheDuration) {
          this.cache.delete(k)
        }
      }
    }
  }

  clearCache(): void {
    this.cache.clear()
  }
}

// ==================== Singleton Export ====================

export const webBrowsingService = new WebBrowsingService()
