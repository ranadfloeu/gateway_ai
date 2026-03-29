'use client'

import { useState, useEffect, useRef, createContext, useContext, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import PremiumChat from '@/components/chat/PremiumChat'
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { 
  Key, 
  User, 
  Settings, 
  BarChart3, 
  MessageSquare, 
  Zap, 
  Shield, 
  Globe,
  Copy,
  Trash2,
  Plus,
  LogOut,
  LogIn,
  UserPlus,
  Sparkles,
  DollarSign,
  Clock,
  TrendingUp,
  Users,
  Server,
  Cpu,
  Database,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Menu,
  X,
  ArrowRight,
  Play,
  Code2,
  Rocket,
  Heart,
  Star,
  ChevronRight,
  Send,
  Bot,
  Crown,
  Wallet,
  Activity,
  Eye,
  EyeOff,
  RefreshCw,
  FileText,
  BookOpen
} from 'lucide-react'
import { toast } from 'sonner'

// Types
interface User {
  id: string
  email: string
  name: string | null
  role: string
  balance: number
}

interface ApiKey {
  id: string
  key: string
  name: string
  status: string
  totalTokens: number
  requestCount: number
  lastUsedAt: string | null
  createdAt: string
}

interface Model {
  id: string
  name: string
  displayName: string
  provider: string
  contextLength: number
  maxOutput?: number
  pricing: {
    input: number
    output: number
  }
}

interface UsageLog {
  id: string
  model: { displayName: string }
  inputTokens: number
  outputTokens: number
  totalTokens: number
  totalCost: number
  status: string
  createdAt: string
}

interface Transaction {
  id: string
  type: string
  amount: number
  description: string | null
  createdAt: string
}

// Auth Context
interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name?: string) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [initialized, setInitialized] = useState(false)

  // Check auth on mount only
  useEffect(() => {
    checkAuth()
  }, [])

  // Keep-alive: Silent heartbeat every 2 minutes (no UI updates)
  useEffect(() => {
    if (!initialized) return
    
    // Silent ping to keep connection alive - does NOT update user state
    const heartbeat = async () => {
      try {
        await fetch('/api/health', { credentials: 'include' })
      } catch {
        // Silent fail
      }
    }
    
    // Run heartbeat every 2 minutes (no immediate call to avoid duplicate)
    const heartbeatInterval = setInterval(heartbeat, 2 * 60 * 1000)
    
    return () => {
      clearInterval(heartbeatInterval)
    }
  }, [initialized])

  // Visibility change: silent refresh (no loading state)
  useEffect(() => {
    if (!initialized) return
    
    let lastVisibilityRefresh = 0
    
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now()
        // Debounce: only refresh if 30 seconds passed since last refresh
        if (now - lastVisibilityRefresh < 30000) return
        lastVisibilityRefresh = now
        
        // Silent ping only - don't refresh user data to avoid loading
        fetch('/api/health', { credentials: 'include' }).catch(() => {})
      }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [initialized])

  const checkAuth = async () => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'include',
      })
      
      if (res.ok) {
        const data = await res.json()
        setUser(data.user)
      } else {
        if (res.status === 401) {
          setUser(null)
        }
      }
    } catch (error) {
      console.error('Auth check failed:', error)
    } finally {
      setLoading(false)
      setInitialized(true)
    }
  }

  const refreshSession = async () => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'include',
      })
      
      if (res.ok) {
        const data = await res.json()
        setUser(data.user)
      }
    } catch {
      // Silent fail
    }
  }

  const login = async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      credentials: 'include',
    })
    
    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Login failed')
    }
    
    await checkAuth()
  }

  const register = async (email: string, password: string, name?: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name }),
      credentials: 'include',
    })
    
    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Registration failed')
    }
    
    await checkAuth()
  }

  const logout = async () => {
    await fetch('/api/auth/logout', { 
      method: 'POST',
      credentials: 'include',
    })
    setUser(null)
  }

  // Refresh user data WITHOUT triggering loading state
  const refreshUser = async () => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'include',
      })
      
      if (res.ok) {
        const data = await res.json()
        setUser(data.user)
      }
    } catch {
      // Silent fail
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}

// Animated Background Component
function AnimatedBackground() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[#0a0a0f]" />
      <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-gradient-to-r from-orange-500/20 to-rose-500/20 rounded-full blur-[128px] animate-pulse" />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-gradient-to-r from-amber-500/15 to-orange-500/15 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: '1s' }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-r from-orange-600/10 to-rose-600/10 rounded-full blur-[150px]" />
    </div>
  )
}

// Public Docs Viewer Component for Landing Page
function PublicDocsViewer({ onClose }: { onClose: () => void }) {
  const [docs, setDocs] = useState<PublicDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDoc, setSelectedDoc] = useState<PublicDoc | null>(null)
  const [loadingDoc, setLoadingDoc] = useState(false)

  useEffect(() => {
    fetchDocs()
  }, [])

  const fetchDocs = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/docs')
      if (res.ok) {
        const data = await res.json()
        setDocs(data.docs || [])
      }
    } catch (error) {
      console.error('Failed to fetch docs:', error)
    } finally {
      setLoading(false)
    }
  }

  const selectDoc = async (doc: PublicDoc) => {
    setLoadingDoc(true)
    try {
      const res = await fetch(`/api/docs/${doc.slug}`)
      if (res.ok) {
        const data = await res.json()
        setSelectedDoc(data.doc)
      } else {
        setSelectedDoc(doc)
      }
    } catch (error) {
      console.error('Failed to fetch doc:', error)
      setSelectedDoc(doc)
    } finally {
      setLoadingDoc(false)
    }
  }

  // Group docs by category
  const groupedDocs = docs.reduce((acc, doc) => {
    if (!acc[doc.category]) {
      acc[doc.category] = []
    }
    acc[doc.category].push(doc)
    return acc
  }, {} as Record<string, PublicDoc[]>)

  // Simple markdown-like rendering
  const renderContent = (content: string) => {
    return content
      .split('\n')
      .map((line, i) => {
        if (line.startsWith('### ')) {
          return <h3 key={i} className="text-lg font-semibold text-white mt-6 mb-2">{line.slice(4)}</h3>
        }
        if (line.startsWith('## ')) {
          return <h2 key={i} className="text-xl font-semibold text-white mt-8 mb-3">{line.slice(3)}</h2>
        }
        if (line.startsWith('# ')) {
          return <h1 key={i} className="text-2xl font-bold text-white mt-8 mb-4">{line.slice(2)}</h1>
        }
        if (line.startsWith('```')) {
          return null
        }
        if (line.startsWith('    ') || line.startsWith('\t')) {
          return <code key={i} className="block bg-white/5 p-1 rounded text-sm font-mono text-gray-300 my-1 overflow-x-auto">{line.trim()}</code>
        }
        if (line.includes('`')) {
          const parts = line.split(/(`[^`]+`)/)
          return (
            <p key={i} className="text-gray-300 leading-relaxed">
              {parts.map((part, j) => 
                part.startsWith('`') 
                  ? <code key={j} className="bg-white/10 px-1.5 py-0.5 rounded text-sm font-mono text-orange-300">{part.slice(1, -1)}</code>
                  : part
              )}
            </p>
          )
        }
        if (line.includes('**')) {
          const parts = line.split(/(\*\*[^*]+\*\*)/)
          return (
            <p key={i} className="text-gray-300 leading-relaxed">
              {parts.map((part, j) => 
                part.startsWith('**') 
                  ? <strong key={j} className="text-white font-medium">{part.slice(2, -2)}</strong>
                  : part
              )}
            </p>
          )
        }
        if (line.startsWith('- ')) {
          return <li key={i} className="text-gray-300 ml-4 list-disc">{line.slice(2)}</li>
        }
        if (!line.trim()) {
          return <div key={i} className="h-2" />
        }
        return <p key={i} className="text-gray-300 leading-relaxed">{line}</p>
      })
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[85vh] bg-[#12121a] rounded-2xl border border-white/10 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-orange-400" />
            <h2 className="text-lg font-semibold text-white">
              {selectedDoc ? selectedDoc.title : 'Documentation'}
            </h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
            </div>
          ) : selectedDoc ? (
            <div className="p-6">
              <Button 
                variant="ghost" 
                onClick={() => setSelectedDoc(null)}
                className="text-gray-400 hover:text-white mb-4"
              >
                <ChevronRight className="w-4 h-4 rotate-180 mr-1" />
                Back to Docs
              </Button>
              {loadingDoc ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
                </div>
              ) : (
                <div className="bg-white/[0.02] rounded-xl border border-white/5 p-6">
                  <div className="flex items-center gap-3 mb-6">
                    <span className="text-3xl">{selectedDoc.icon || '📄'}</span>
                    <div>
                      <h1 className="text-2xl font-bold text-white">{selectedDoc.title}</h1>
                      {selectedDoc.description && (
                        <p className="text-gray-400 mt-1">{selectedDoc.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="prose prose-invert max-w-none">
                    {selectedDoc.content ? renderContent(selectedDoc.content) : (
                      <p className="text-gray-400">No content available.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : docs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <BookOpen className="w-12 h-12 text-gray-600 mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">No Documentation Available</h3>
              <p className="text-gray-400">Documentation will be added soon</p>
            </div>
          ) : (
            <div className="p-6 space-y-8">
              {Object.entries(groupedDocs).map(([category, categoryDocs]) => (
                <div key={category}>
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-orange-400" />
                    {category}
                  </h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    {categoryDocs
                      .sort((a, b) => a.order - b.order)
                      .map((doc) => (
                        <div 
                          key={doc.id}
                          onClick={() => selectDoc(doc)}
                          className="bg-white/[0.02] rounded-xl border border-white/5 p-4 hover:border-white/10 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-start gap-3">
                            <span className="text-2xl">{doc.icon || '📄'}</span>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-white group-hover:text-orange-400 transition-colors">{doc.title}</h4>
                              {doc.description && (
                                <p className="text-gray-400 text-sm mt-1 line-clamp-2">{doc.description}</p>
                              )}
                            </div>
                            <ChevronRight className="w-4 h-4 text-gray-500 group-hover:text-orange-400 transition-colors" />
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Landing Page Component
function LandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  const [scrolled, setScrolled] = useState(false)
  const [showDocs, setShowDocs] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      <AnimatedBackground />
      
      {/* Header */}
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'bg-[#0a0a0f]/80 backdrop-blur-xl border-b border-white/5' : ''}`}>
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 via-rose-500 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-500/25">
                <Zap className="w-6 h-6 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-[#0a0a0f]" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">AI Gateway</span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-gray-400 hover:text-white transition-colors">Features</a>
            <a href="#pricing" className="text-gray-400 hover:text-white transition-colors">Pricing</a>
            <button onClick={() => setShowDocs(true)} className="text-gray-400 hover:text-white transition-colors">Docs</button>
          </nav>
          <div className="flex items-center gap-3">
            <Button variant="ghost" onClick={onGetStarted} className="text-gray-300 hover:text-white hover:bg-white/5">
              Sign In
            </Button>
            <Button onClick={onGetStarted} className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0 shadow-lg shadow-orange-500/25">
              Get Started
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-6">
        <div className="container mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-orange-500/10 to-rose-500/10 border border-orange-500/20 mb-8">
            <Sparkles className="w-4 h-4 text-orange-400" />
            <span className="text-sm text-orange-300">Trusted by 10,000+ developers</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight">
            <span className="bg-gradient-to-r from-white via-gray-200 to-gray-400 bg-clip-text text-transparent">
              One API Key for
            </span>
            <br />
            <span className="bg-gradient-to-r from-orange-400 via-rose-400 to-amber-400 bg-clip-text text-transparent">
              All AI Models
            </span>
          </h1>
          
          <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            Access GPT-4, Claude, DeepSeek, and 50+ models through a single unified API. 
            Built-in load balancing, automatic failover, and pay-per-use pricing.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
            <Button size="lg" onClick={onGetStarted} className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white text-lg px-8 py-6 shadow-xl shadow-orange-500/25 border-0">
              <Rocket className="mr-2 w-5 h-5" />
              Start Building Free
            </Button>
            <Button size="lg" variant="outline" className="border-white/10 text-gray-300 hover:text-white hover:bg-white/5 text-lg px-8 py-6">
              <Play className="mr-2 w-5 h-5" />
              Watch Demo
            </Button>
          </div>
          
          <div className="flex items-center justify-center gap-6 text-sm text-gray-500">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              $5 free credit
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              No credit card
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              Cancel anytime
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-12 px-6 border-y border-white/5">
        <div className="container mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { value: '50+', label: 'AI Models', icon: Cpu },
              { value: '99.9%', label: 'Uptime', icon: Activity },
              { value: '<50ms', label: 'Latency', icon: Zap },
              { value: '10M+', label: 'Requests/Day', icon: Server }
            ].map((stat, i) => (
              <div key={i} className="text-center">
                <stat.icon className="w-6 h-6 text-orange-500 mx-auto mb-2" />
                <div className="text-3xl font-bold text-white mb-1">{stat.value}</div>
                <div className="text-gray-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Code Example */}
      <section className="py-20 px-6">
        <div className="container mx-auto max-w-4xl">
          <div className="relative">
            <div className="absolute -inset-4 bg-gradient-to-r from-orange-500/20 via-rose-500/20 to-amber-500/20 rounded-3xl blur-2xl opacity-50" />
            <div className="relative bg-[#12121a] rounded-2xl border border-white/10 overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-3 bg-white/5 border-b border-white/5">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500/80" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                  <div className="w-3 h-3 rounded-full bg-green-500/80" />
                </div>
                <span className="text-sm text-gray-500 ml-2">quickstart.py</span>
              </div>
              <pre className="p-6 text-sm overflow-x-auto">
                <code className="text-gray-300">
                  <span className="text-rose-400">from</span> <span className="text-amber-300">openai</span> <span className="text-rose-400">import</span> OpenAI{'\n\n'}
                  <span className="text-gray-500"># Use AI Gateway as your OpenAI-compatible endpoint</span>{'\n'}
                  client = OpenAI({'\n'}
                  {'    '}base_url=<span className="text-green-400">&quot;https://gateway.ai/v1&quot;</span>,{'\n'}
                  {'    '}api_key=<span className="text-green-400">&quot;sk-your-gateway-key&quot;</span>{'\n'}
                  ){'\n\n'}
                  response = client.chat.completions.create({'\n'}
                  {'    '}model=<span className="text-green-400">&quot;deepseek-v3.1&quot;</span>,{'\n'}
                  {'    '}messages=[{'{'}&quot;role&quot;: <span className="text-green-400">&quot;user&quot;</span>, &quot;content&quot;: <span className="text-green-400">&quot;Hello!&quot;</span>{'}'}]{'\n'}
                  ){'\n\n'}
                  <span className="text-rose-400">print</span>(response.choices[<span className="text-amber-300">0</span>].message.content)
                </code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-6">
        <div className="container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              Everything You Need
            </h2>
            <p className="text-gray-400 text-lg">Enterprise-grade features without the complexity</p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Globe,
                title: 'Multi-Provider Access',
                description: 'Access 50+ models from OpenAI, Anthropic, Google, and more through a single API.',
                gradient: 'from-blue-500 to-cyan-500'
              },
              {
                icon: Zap,
                title: 'Auto Failover',
                description: 'Automatic switching between providers ensures 99.9% uptime for your applications.',
                gradient: 'from-orange-500 to-rose-500'
              },
              {
                icon: Shield,
                title: 'Enterprise Security',
                description: 'SOC2 compliant with encrypted API keys, rate limiting, and audit logs.',
                gradient: 'from-green-500 to-emerald-500'
              },
              {
                icon: DollarSign,
                title: 'Pay Per Token',
                description: 'Only pay for what you use. Transparent pricing with no hidden fees.',
                gradient: 'from-amber-500 to-yellow-500'
              },
              {
                icon: BarChart3,
                title: 'Real-time Analytics',
                description: 'Track usage, costs, and performance with detailed dashboards and alerts.',
                gradient: 'from-purple-500 to-pink-500'
              },
              {
                icon: Code2,
                title: 'OpenAI Compatible',
                description: 'Drop-in replacement for OpenAI API. No code changes required.',
                gradient: 'from-teal-500 to-cyan-500'
              }
            ].map((feature, i) => (
              <div key={i} className="group relative">
                <div className="absolute -inset-px bg-gradient-to-r opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-2xl" style={{ background: `linear-gradient(to right, var(--tw-gradient-stops))` }} />
                <div className="relative h-full p-6 bg-white/[0.02] rounded-2xl border border-white/5 hover:border-white/10 transition-all duration-300 group-hover:bg-white/[0.04]">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-r ${feature.gradient} flex items-center justify-center mb-4 shadow-lg`}>
                    <feature.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                  <p className="text-gray-400 leading-relaxed">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 px-6">
        <div className="container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              Simple, Transparent Pricing
            </h2>
            <p className="text-gray-400 text-lg">Start free, scale as you grow</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {[
              {
                name: 'Free',
                price: '$0',
                period: 'forever',
                features: ['$5 free credit', '20K tokens/day', 'Community support', 'All models access'],
                popular: false
              },
              {
                name: 'Pro',
                price: '$29',
                period: '/month',
                features: ['$50 credit included', 'Unlimited API calls', 'Priority support', 'Advanced analytics', 'Custom rate limits'],
                popular: true
              },
              {
                name: 'Enterprise',
                price: 'Custom',
                period: '',
                features: ['Volume discounts', 'Dedicated support', 'Custom integrations', 'SLA guarantee', 'On-premise option'],
                popular: false
              }
            ].map((plan, i) => (
              <div key={i} className={`relative ${plan.popular ? 'md:-mt-4 md:mb-4' : ''}`}>
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-gradient-to-r from-orange-500 to-rose-500 rounded-full text-sm font-medium">
                    Most Popular
                  </div>
                )}
                <div className={`h-full p-6 bg-white/[0.02] rounded-2xl border ${plan.popular ? 'border-orange-500/50' : 'border-white/5'} hover:border-white/10 transition-all duration-300`}>
                  <div className="text-center mb-6">
                    <h3 className="text-xl font-semibold text-white mb-2">{plan.name}</h3>
                    <div className="flex items-end justify-center gap-1">
                      <span className="text-4xl font-bold text-white">{plan.price}</span>
                      <span className="text-gray-500 mb-1">{plan.period}</span>
                    </div>
                  </div>
                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature, j) => (
                      <li key={j} className="flex items-center gap-3 text-gray-300">
                        <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button 
                    className={`w-full ${plan.popular ? 'bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0 shadow-lg shadow-orange-500/25' : 'bg-white/5 hover:bg-white/10 text-white border border-white/10'}`}
                    onClick={onGetStarted}
                  >
                    {plan.popular ? 'Get Started' : 'Start Free'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6">
        <div className="container mx-auto max-w-3xl">
          <div className="relative">
            <div className="absolute -inset-4 bg-gradient-to-r from-orange-500/30 via-rose-500/30 to-amber-500/30 rounded-3xl blur-2xl" />
            <div className="relative bg-gradient-to-r from-orange-500/10 via-rose-500/10 to-amber-500/10 rounded-3xl border border-white/10 p-12 text-center">
              <h2 className="text-3xl font-bold text-white mb-4">Ready to Get Started?</h2>
              <p className="text-gray-400 mb-8">Join thousands of developers building with AI Gateway</p>
              <Button size="lg" onClick={onGetStarted} className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white shadow-xl shadow-orange-500/25 border-0">
                Start Building Now
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-12 px-6">
        <div className="container mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-rose-500 flex items-center justify-center">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-semibold text-white">AI Gateway</span>
            </div>
            <div className="flex items-center gap-6 text-gray-500 text-sm">
              <a href="#" className="hover:text-white transition-colors">Privacy</a>
              <a href="#" className="hover:text-white transition-colors">Terms</a>
              <a href="#" className="hover:text-white transition-colors">Contact</a>
            </div>
            <p className="text-gray-600 text-sm">© 2024 AI Gateway. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* Docs Modal */}
      {showDocs && <PublicDocsViewer onClose={() => setShowDocs(false)} />}
    </div>
  )
}

// Auth Form Component
function AuthForm({ onSuccess }: { onSuccess: () => void }) {
  const { login, register } = useAuth()
  const [isLogin, setIsLogin] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: ''
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    
    try {
      if (isLogin) {
        await login(formData.email, formData.password)
      } else {
        await register(formData.email, formData.password, formData.name)
      }
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#0a0a0f]">
      <AnimatedBackground />
      
      <div className="w-full max-w-md relative">
        <div className="absolute -inset-4 bg-gradient-to-r from-orange-500/20 via-rose-500/20 to-amber-500/20 rounded-3xl blur-2xl opacity-50" />
        
        <div className="relative bg-[#12121a]/80 backdrop-blur-xl rounded-3xl border border-white/10 p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-orange-500/25">
              <Zap className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">
              {isLogin ? 'Welcome Back' : 'Create Account'}
            </h1>
            <p className="text-gray-400">
              {isLogin ? 'Sign in to your dashboard' : 'Get started with $5 free credit'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <Alert className="bg-red-500/10 border-red-500/20 text-red-400">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="name" className="text-gray-300">Name</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Your name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-orange-500/50 focus:ring-orange-500/20"
                />
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="email" className="text-gray-300">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-orange-500/50 focus:ring-orange-500/20"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="password" className="text-gray-300">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  minLength={8}
                  className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-orange-500/50 focus:ring-orange-500/20 pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full text-gray-500 hover:text-gray-300"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0 shadow-lg shadow-orange-500/25 py-6"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {isLogin ? <LogIn className="w-5 h-5 mr-2" /> : <UserPlus className="w-5 h-5 mr-2" />}
                  {isLogin ? 'Sign In' : 'Create Account'}
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Button
              type="button"
              variant="link"
              className="text-gray-400 hover:text-white"
              onClick={() => setIsLogin(!isLogin)}
            >
              {isLogin 
                ? "Don't have an account? Sign up" 
                : "Already have an account? Sign in"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Dashboard Component
function Dashboard() {
  const { user, logout } = useAuth()
  const [activeTab, setActiveTab] = useState('overview')
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([])
  const [models, setModels] = useState<Model[]>([])
  const [usageLogs, setUsageLogs] = useState<UsageLog[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [balance, setBalance] = useState(0)
  const [loading, setLoading] = useState(true)
  const [createKeyOpen, setCreateKeyOpen] = useState(false)
  const [newKeyName, setNewKeyName] = useState('')
  const [newKey, setNewKey] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [dataFetched, setDataFetched] = useState(false)

  // Fetch data only once when user is available
  useEffect(() => {
    if (user && !dataFetched) {
      fetchData()
      setDataFetched(true)
    }
  }, [user, dataFetched])

  // Listen for model updates from admin panel
  useEffect(() => {
    const handleModelsUpdate = () => {
      fetchModels()
    }
    window.addEventListener('models-updated', handleModelsUpdate)
    return () => window.removeEventListener('models-updated', handleModelsUpdate)
  }, [])

  const fetchModels = async () => {
    try {
      const res = await fetch('/api/models')
      if (res.ok) {
        const data = await res.json()
        setModels(data.data)
      }
    } catch (error) {
      console.error('Failed to fetch models:', error)
    }
  }

  const fetchData = async () => {
    setLoading(true)
    try {
      const [keysRes, modelsRes, balanceRes, usageRes, transRes] = await Promise.all([
        fetch('/api/keys'),
        fetch('/api/models'),
        fetch('/api/user/balance'),
        fetch('/api/user/usage?limit=10'),
        fetch('/api/user/transactions?limit=10')
      ])

      if (keysRes.ok) {
        const data = await keysRes.json()
        setApiKeys(data.keys)
      }
      
      if (modelsRes.ok) {
        const data = await modelsRes.json()
        setModels(data.data)
      }
      
      if (balanceRes.ok) {
        const data = await balanceRes.json()
        setBalance(data.balance)
      }
      
      if (usageRes.ok) {
        const data = await usageRes.json()
        setUsageLogs(data.logs)
      }
      
      if (transRes.ok) {
        const data = await transRes.json()
        setTransactions(data.transactions)
      }
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  const createApiKey = async () => {
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKeyName || 'API Key' })
      })
      
      if (res.ok) {
        const data = await res.json()
        setNewKey(data.key.key)
        setCreateKeyOpen(false)
        setNewKeyName('')
        fetchData()
        toast.success('API key created successfully!')
      }
    } catch {
      toast.error('Failed to create API key')
    }
  }

  const deleteApiKey = async (id: string) => {
    if (!confirm('Are you sure you want to delete this API key?')) return
    
    try {
      const res = await fetch(`/api/keys?id=${id}`, { method: 'DELETE' })
      if (res.ok) {
        fetchData()
        toast.success('API key deleted')
      }
    } catch {
      toast.error('Failed to delete API key')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  const isAdmin = user?.role === 'admin'

  // Chat tab takes full screen - check this BEFORE loading to prevent unmounting during chat
  if (activeTab === 'chat') {
    return (
      <div className="h-screen bg-[#0a0a0f] text-white overflow-hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <PremiumChat 
          models={models} 
          balance={balance}
          onBalanceUpdate={fetchData}
          onBackToDashboard={() => setActiveTab('overview')}
        />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-orange-500" />
          <p className="text-gray-400">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      <AnimatedBackground />
      
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0a0a0f]/80 backdrop-blur-xl border-b border-white/5">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/25">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">AI Gateway</span>
            </div>
            
            {/* Desktop Nav */}
            <nav className="hidden md:flex items-center gap-1">
              {[
                { id: 'overview', icon: BarChart3, label: 'Overview' },
                { id: 'keys', icon: Key, label: 'API Keys' },
                { id: 'chat', icon: MessageSquare, label: 'Playground' },
                { id: 'docs', icon: BookOpen, label: 'Docs' },
                ...(isAdmin ? [{ id: 'admin', icon: Settings, label: 'Admin' }] : [])
              ].map((item) => (
                <Button
                  key={item.id}
                  variant="ghost"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 ${activeTab === item.id ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </Button>
              ))}
            </nav>
            
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500/10 to-rose-500/10 border border-orange-500/20">
                <Wallet className="w-4 h-4 text-orange-400" />
                <span className="text-sm font-medium text-orange-300">${balance.toFixed(2)}</span>
              </div>
              
              <div className="hidden md:flex items-center gap-2 text-gray-400 text-sm">
                <User className="w-4 h-4" />
                <span>{user?.email}</span>
              </div>
              
              <Button 
                variant="ghost" 
                size="icon"
                onClick={logout}
                className="text-gray-400 hover:text-white hover:bg-white/5"
              >
                <LogOut className="w-5 h-5" />
              </Button>
              
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden text-gray-400"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </Button>
            </div>
          </div>
          
          {/* Mobile Nav */}
          {mobileMenuOpen && (
            <div className="md:hidden mt-4 pt-4 border-t border-white/5 space-y-1">
              {[
                { id: 'overview', icon: BarChart3, label: 'Overview' },
                { id: 'keys', icon: Key, label: 'API Keys' },
                { id: 'chat', icon: MessageSquare, label: 'Playground' },
                { id: 'docs', icon: BookOpen, label: 'Docs' },
                ...(isAdmin ? [{ id: 'admin', icon: Settings, label: 'Admin' }] : [])
              ].map((item) => (
                <Button
                  key={item.id}
                  variant="ghost"
                  onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false) }}
                  className={`w-full justify-start ${activeTab === item.id ? 'bg-white/10 text-white' : 'text-gray-400'}`}
                >
                  <item.icon className="w-4 h-4 mr-2" />
                  {item.label}
                </Button>
              ))}
              <div className="flex items-center justify-between pt-4 border-t border-white/5">
                <span className="text-gray-400 text-sm">{user?.email}</span>
                <span className="text-orange-400 text-sm font-medium">${balance.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="relative">
                <StatCard 
                  title="Balance" 
                  value={`$${balance.toFixed(2)}`}
                  icon={Wallet}
                  gradient="from-orange-500 to-rose-500"
                />
                <div className="absolute top-3 right-3">
                  <DepositButton onDeposit={fetchData} />
                </div>
              </div>
              <StatCard 
                title="API Keys" 
                value={apiKeys.length.toString()}
                icon={Key}
                gradient="from-blue-500 to-cyan-500"
              />
              <StatCard 
                title="Models" 
                value={models.length.toString()}
                icon={Server}
                gradient="from-green-500 to-emerald-500"
              />
              <StatCard 
                title="Total Usage" 
                value={`$${usageLogs.reduce((sum, log) => sum + log.totalCost, 0).toFixed(4)}`}
                icon={Activity}
                gradient="from-purple-500 to-pink-500"
              />
            </div>

            {/* Quick Start */}
            <div className="bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden">
              <div className="p-6 border-b border-white/5">
                <h2 className="text-lg font-semibold text-white">Quick Start</h2>
                <p className="text-gray-400 text-sm">Copy this code to make your first API call</p>
              </div>
              <div className="p-6 bg-[#0d0d12]">
                <pre className="text-sm overflow-x-auto">
                  <code className="text-gray-300">
                    <span className="text-rose-400">curl</span> https://gateway.ai/v1/chat/completions \{'\n'}
                    {'  '}-H <span className="text-green-400">&quot;Authorization: Bearer {apiKeys[0]?.key || 'your-api-key'}&quot;</span> \{'\n'}
                    {'  '}-H <span className="text-green-400">&quot;Content-Type: application/json&quot;</span> \{'\n'}
                    {'  '}-d {'{'}{'\n'}
                    {'    '}<span className="text-amber-300">&quot;model&quot;</span>: <span className="text-green-400">&quot;deepseek-v3.1&quot;</span>,{'\n'}
                    {'    '}<span className="text-amber-300">&quot;messages&quot;</span>: [{'{'}<span className="text-amber-300">&quot;role&quot;</span>: <span className="text-green-400">&quot;user&quot;</span>, <span className="text-amber-300">&quot;content&quot;</span>: <span className="text-green-400">&quot;Hello!&quot;</span>{'}'}]{'\n'}
                    {'  '}{'}'}
                  </code>
                </pre>
              </div>
            </div>

            {/* Recent Usage */}
            <div className="bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden">
              <div className="p-6 border-b border-white/5">
                <h2 className="text-lg font-semibold text-white">Recent Usage</h2>
              </div>
              <div className="p-6">
                {usageLogs.length === 0 ? (
                  <div className="text-center py-12">
                    <Activity className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-white mb-2">No Usage Yet</h3>
                    <p className="text-gray-400">Create an API key and make your first request!</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-white/5 hover:bg-transparent">
                          <TableHead className="text-gray-500">Model</TableHead>
                          <TableHead className="text-gray-500">Input</TableHead>
                          <TableHead className="text-gray-500">Output</TableHead>
                          <TableHead className="text-gray-500">Cost</TableHead>
                          <TableHead className="text-gray-500">Status</TableHead>
                          <TableHead className="text-gray-500">Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {usageLogs.map((log) => (
                          <TableRow key={log.id} className="border-white/5">
                            <TableCell className="text-white font-medium">{log.model?.displayName || 'Unknown'}</TableCell>
                            <TableCell className="text-gray-300">{log.inputTokens.toLocaleString()}</TableCell>
                            <TableCell className="text-gray-300">{log.outputTokens.toLocaleString()}</TableCell>
                            <TableCell className="text-orange-400 font-medium">${log.totalCost.toFixed(6)}</TableCell>
                            <TableCell>
                              <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs ${log.status === 'success' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                                {log.status === 'success' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                                {log.status}
                              </span>
                            </TableCell>
                            <TableCell className="text-gray-500">
                              {new Date(log.createdAt).toLocaleDateString()}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* API Keys Tab */}
        {activeTab === 'keys' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-white">API Keys</h2>
                <p className="text-gray-400">Manage your API keys for accessing the gateway</p>
              </div>
              <Dialog open={createKeyOpen} onOpenChange={setCreateKeyOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0 shadow-lg shadow-orange-500/25">
                    <Plus className="w-4 h-4 mr-2" />
                    Create Key
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-[#12121a] border-white/10 text-white">
                  <DialogHeader>
                    <DialogTitle>Create API Key</DialogTitle>
                    <DialogDescription className="text-gray-400">Give your API key a name for easy identification</DialogDescription>
                  </DialogHeader>
                  <div className="py-4">
                    <Label htmlFor="keyName" className="text-gray-300">Name</Label>
                    <Input
                      id="keyName"
                      placeholder="e.g., Production App"
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                      className="mt-2 bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-orange-500/50"
                    />
                  </div>
                  <DialogFooter>
                    <Button variant="ghost" onClick={() => setCreateKeyOpen(false)} className="text-gray-400">Cancel</Button>
                    <Button onClick={createApiKey} className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">Create</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            {/* New Key Display */}
            {newKey && (
              <div className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5" />
                  <div>
                    <p className="text-green-400 font-medium">Save this key now! It won't be shown again.</p>
                    <div className="mt-2 flex items-center gap-2">
                      <code className="bg-white/5 px-3 py-1.5 rounded-lg text-sm text-gray-300 font-mono">{newKey}</code>
                      <Button size="sm" variant="ghost" onClick={() => copyToClipboard(newKey)} className="text-gray-400 hover:text-white">
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Keys List */}
            <div className="space-y-4">
              {apiKeys.length === 0 ? (
                <div className="bg-white/[0.02] rounded-2xl border border-white/5 p-12 text-center">
                  <Key className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-white mb-2">No API Keys Yet</h3>
                  <p className="text-gray-400 mb-6">Create your first API key to start using the gateway</p>
                  <Button onClick={() => setCreateKeyOpen(true)} className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
                    <Plus className="w-4 h-4 mr-2" />
                    Create API Key
                  </Button>
                </div>
              ) : (
                apiKeys.map((key) => (
                  <div key={key.id} className="bg-white/[0.02] rounded-2xl border border-white/5 p-4 hover:border-white/10 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500/10 to-rose-500/10 flex items-center justify-center">
                          <Key className="w-6 h-6 text-orange-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-white">{key.name}</span>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${key.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'}`}>
                              {key.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-gray-500 mt-1">
                            <span className="font-mono">{key.key}</span>
                            <span>{key.requestCount} requests</span>
                            <span>{key.totalTokens.toLocaleString()} tokens</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="ghost" onClick={() => copyToClipboard(key.key)} className="text-gray-400 hover:text-white">
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => deleteApiKey(key.id)} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Admin Tab */}
        {activeTab === 'admin' && isAdmin && (
          <AdminPanel />
        )}

        {/* Docs Tab */}
        {activeTab === 'docs' && (
          <DocsViewer />
        )}
      </main>
    </div>
  )
}

// Docs Viewer Component (Public)
interface PublicDoc {
  id: string
  slug: string
  title: string
  content?: string
  category: string
  order: number
  icon: string | null
  description?: string | null
}

function DocsViewer() {
  const [docs, setDocs] = useState<PublicDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDoc, setSelectedDoc] = useState<PublicDoc | null>(null)
  const [loadingDoc, setLoadingDoc] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    fetchDocs()
  }, [])

  const fetchDocs = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/docs')
      if (res.ok) {
        const data = await res.json()
        setDocs(data.docs || [])
      }
    } catch (error) {
      console.error('Failed to fetch docs:', error)
    } finally {
      setLoading(false)
    }
  }

  const selectDoc = async (doc: PublicDoc) => {
    setLoadingDoc(true)
    try {
      const res = await fetch(`/api/docs/${doc.slug}`)
      if (res.ok) {
        const data = await res.json()
        setSelectedDoc(data.doc)
      } else {
        // If fetch fails, use the doc as-is (might not have content)
        setSelectedDoc(doc)
      }
    } catch (error) {
      console.error('Failed to fetch doc:', error)
      setSelectedDoc(doc)
    } finally {
      setLoadingDoc(false)
    }
  }

  // Group docs by category
  const groupedDocs = docs.reduce((acc, doc) => {
    if (!acc[doc.category]) {
      acc[doc.category] = []
    }
    acc[doc.category].push(doc)
    return acc
  }, {} as Record<string, PublicDoc[]>)

  // Filter docs by search
  const filteredDocs = searchQuery 
    ? docs.filter(d => 
        d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.content?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : null

  // Simple markdown-like rendering
  const renderContent = (content: string) => {
    return content
      .split('\n')
      .map((line, i) => {
        // Headers
        if (line.startsWith('### ')) {
          return <h3 key={i} className="text-lg font-semibold text-white mt-6 mb-2">{line.slice(4)}</h3>
        }
        if (line.startsWith('## ')) {
          return <h2 key={i} className="text-xl font-semibold text-white mt-8 mb-3">{line.slice(3)}</h2>
        }
        if (line.startsWith('# ')) {
          return <h1 key={i} className="text-2xl font-bold text-white mt-8 mb-4">{line.slice(2)}</h1>
        }
        // Code blocks
        if (line.startsWith('```')) {
          return null // Skip code fence markers
        }
        if (line.startsWith('    ') || line.startsWith('\t')) {
          return <code key={i} className="block bg-white/5 p-1 rounded text-sm font-mono text-gray-300 my-1 overflow-x-auto">{line.trim()}</code>
        }
        // Inline code
        if (line.includes('`')) {
          const parts = line.split(/(`[^`]+`)/)
          return (
            <p key={i} className="text-gray-300 leading-relaxed">
              {parts.map((part, j) => 
                part.startsWith('`') 
                  ? <code key={j} className="bg-white/10 px-1.5 py-0.5 rounded text-sm font-mono text-orange-300">{part.slice(1, -1)}</code>
                  : part
              )}
            </p>
          )
        }
        // Bold
        if (line.includes('**')) {
          const parts = line.split(/(\*\*[^*]+\*\*)/)
          return (
            <p key={i} className="text-gray-300 leading-relaxed">
              {parts.map((part, j) => 
                part.startsWith('**') 
                  ? <strong key={j} className="text-white font-medium">{part.slice(2, -2)}</strong>
                  : part
              )}
            </p>
          )
        }
        // List items
        if (line.startsWith('- ')) {
          return <li key={i} className="text-gray-300 ml-4 list-disc">{line.slice(2)}</li>
        }
        // Empty line
        if (!line.trim()) {
          return <div key={i} className="h-2" />
        }
        // Regular paragraph
        return <p key={i} className="text-gray-300 leading-relaxed">{line}</p>
      })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  // Doc view mode
  if (selectedDoc) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            onClick={() => setSelectedDoc(null)}
            className="text-gray-400 hover:text-white"
          >
            <ChevronRight className="w-4 h-4 rotate-180 mr-1" />
            Back to Docs
          </Button>
        </div>
        {loadingDoc ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        ) : (
          <div className="bg-white/[0.02] rounded-2xl border border-white/5 p-8">
            <div className="flex items-center gap-3 mb-6">
              <span className="text-3xl">{selectedDoc.icon || '📄'}</span>
              <div>
                <h1 className="text-2xl font-bold text-white">{selectedDoc.title}</h1>
                {selectedDoc.description && (
                  <p className="text-gray-400 mt-1">{selectedDoc.description}</p>
                )}
              </div>
            </div>
            <div className="prose prose-invert max-w-none">
              {selectedDoc.content ? renderContent(selectedDoc.content) : (
                <p className="text-gray-400">No content available.</p>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Documentation</h2>
          <p className="text-gray-400">Learn how to use AI Gateway</p>
        </div>
        <div className="relative">
          <Input
            placeholder="Search docs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-orange-500/50 w-64"
          />
        </div>
      </div>

      {docs.length === 0 ? (
        <div className="bg-white/[0.02] rounded-2xl border border-white/5 p-12 text-center">
          <BookOpen className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">No Documentation Available</h3>
          <p className="text-gray-400">Documentation will be added soon</p>
        </div>
      ) : filteredDocs ? (
        // Search results
        <div className="space-y-4">
          <p className="text-gray-400 text-sm">{filteredDocs.length} result(s) for "{searchQuery}"</p>
          <div className="grid gap-4">
            {filteredDocs.map((doc) => (
              <div 
                key={doc.id}
                onClick={() => selectDoc(doc)}
                className="bg-white/[0.02] rounded-2xl border border-white/5 p-4 hover:border-white/10 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-4">
                  <span className="text-2xl">{doc.icon || '📄'}</span>
                  <div>
                    <h3 className="font-medium text-white">{doc.title}</h3>
                    <p className="text-gray-400 text-sm mt-1">{doc.description}</p>
                    <Badge variant="outline" className="mt-2 border-white/10 text-gray-400">{doc.category}</Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        // Grouped docs by category
        <div className="space-y-8">
          {Object.entries(groupedDocs).map(([category, categoryDocs]) => (
            <div key={category}>
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-orange-400" />
                {category}
              </h3>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {categoryDocs
                  .sort((a, b) => a.order - b.order)
                  .map((doc) => (
                    <div 
                      key={doc.id}
                      onClick={() => selectDoc(doc)}
                      className="bg-white/[0.02] rounded-2xl border border-white/5 p-4 hover:border-white/10 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">{doc.icon || '📄'}</span>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-white group-hover:text-orange-400 transition-colors">{doc.title}</h4>
                          {doc.description && (
                            <p className="text-gray-400 text-sm mt-1 line-clamp-2">{doc.description}</p>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-500 group-hover:text-orange-400 transition-colors" />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Stat Card Component
function StatCard({ title, value, icon: Icon, gradient, progress }: { 
  title: string
  value: string
  icon: React.ComponentType<{ className?: string }>
  gradient: string
  progress?: number 
}) {
  return (
    <div className="bg-white/[0.02] rounded-2xl border border-white/5 p-6 hover:border-white/10 transition-colors">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-r ${gradient} flex items-center justify-center`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
      <div className="text-2xl font-bold text-white mb-1">{value}</div>
      <div className="text-gray-500 text-sm">{title}</div>
      {progress !== undefined && (
        <Progress value={progress} className="mt-3 h-1.5 bg-white/5" />
      )}
    </div>
  )
}

// Memory interface
interface UserMemory {
  id: string
  type: string
  text: string
  importance: number
  createdAt: Date
}

// Chat Demo Component
function ChatDemo({ models, balance }: { 
  models: Model[], 
  balance: number
}) {
  const [selectedModel, setSelectedModel] = useState('')
  const [messages, setMessages] = useState<Array<{ role: string; content: string; cost?: number; tokens?: { input: number; output: number }; browsing?: { mode: string; sources: Array<{ title: string; url: string }> }; memory?: { used: boolean; contextTokens: number } }>>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [totalCost, setTotalCost] = useState(0)
  
  // Conversation state for memory system
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [memoryEnabled, setMemoryEnabled] = useState(true)
  const [userMemories, setUserMemories] = useState<UserMemory[]>([])
  const [showMemories, setShowMemories] = useState(false)
  
  // Conversations list
  const [conversations, setConversations] = useState<Array<{
    id: string
    title: string
    totalMessages: number
    lastMessageAt: string | null
    createdAt: string
  }>>([])
  const [showConversations, setShowConversations] = useState(true)
  
  // Browsing states
  const [browsingEnabled, setBrowsingEnabled] = useState(false)
  const [searchMode, setSearchMode] = useState<'auto' | 'quick' | 'deep'>('auto')
  const [searching, setSearching] = useState(false)

  // Update selected model when models change
  useEffect(() => {
    if (!selectedModel && models.length > 0) {
      setSelectedModel(models[0].id)
    }
  }, [models, selectedModel])
  
  // Fetch conversations
  useEffect(() => {
    fetchConversations()
  }, [])
  
  // Fetch user memories
  useEffect(() => {
    if (memoryEnabled) {
      fetchMemories()
    }
  }, [memoryEnabled])
  
  const fetchConversations = async () => {
    try {
      const res = await fetch('/api/conversations?limit=20')
      if (res.ok) {
        const data = await res.json()
        setConversations(data.conversations || [])
      }
    } catch (err) {
      console.error('Failed to fetch conversations:', err)
    }
  }
  
  const createNewConversation = async () => {
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: null })
      })
      if (res.ok) {
        const data = await res.json()
        setConversationId(data.conversation.id)
        setMessages([])
        setTotalCost(0)
        setError('')
        fetchConversations()
      }
    } catch (err) {
      console.error('Failed to create conversation:', err)
    }
  }
  
  const loadConversation = async (convId: string) => {
    try {
      setConversationId(convId)
      setMessages([])
      setTotalCost(0)
      setError('')
      // Fetch messages for this conversation
      const res = await fetch(`/api/conversations/${convId}`)
      if (res.ok) {
        const data = await res.json()
        if (data.messages) {
          setMessages(data.messages.map((m: { role: string; content: string }) => ({
            role: m.role,
            content: m.content
          })))
        }
      }
    } catch (err) {
      console.error('Failed to load conversation:', err)
    }
  }
  
  const fetchMemories = async () => {
    try {
      const res = await fetch('/api/user/memories')
      if (res.ok) {
        const data = await res.json()
        setUserMemories(data.memories || [])
      }
    } catch (err) {
      console.error('Failed to fetch memories:', err)
    }
  }
  
  const deleteMemory = async (memoryId: string) => {
    try {
      const res = await fetch(`/api/user/memories?id=${memoryId}`, { method: 'DELETE' })
      if (res.ok) {
        setUserMemories(prev => prev.filter(m => m.id !== memoryId))
        toast.success('Memory deleted')
      }
    } catch {
      toast.error('Failed to delete memory')
    }
  }
  
  const clearAllMemories = async () => {
    if (!confirm('Are you sure you want to clear all memories? This cannot be undone.')) return
    try {
      const res = await fetch('/api/user/memories?all=true', { method: 'DELETE' })
      if (res.ok) {
        setUserMemories([])
        toast.success('All memories cleared')
      }
    } catch {
      toast.error('Failed to clear memories')
    }
  }
  
  const clearChat = () => {
    setMessages([])
    setConversationId(null)
    setTotalCost(0)
    setError('')
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || loading) return
    
    // Check if model is selected
    if (!selectedModel) {
      setError('Please select a model first. If no models are available, contact the administrator.')
      return
    }
    
    // Check balance before sending
    if (balance <= 0) {
      setError('Insufficient balance. Please add funds to continue.')
      return
    }
    
    const userMessage = { role: 'user', content: input }
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)
    setError('')
    
    // Show searching indicator if browsing is enabled
    if (browsingEnabled) {
      setSearching(true)
    }
    
    try {
      const res = await fetch('/api/chat-v2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          messages: [...messages, userMessage],
          ...(conversationId ? { conversationId } : {}),
          browse: browsingEnabled,
          searchMode: searchMode,
          useMemory: memoryEnabled
        })
      })
      
      const data = await res.json()
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get response')
      }
      
      // Update conversation ID if returned
      if (data.conversationId && !conversationId) {
        setConversationId(data.conversationId)
      }
      
      // Refresh memories if new ones were extracted
      if (data.memory?.used) {
        fetchMemories()
      }
      
      // Add assistant message with cost info
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: data.response,
        cost: data.cost,
        tokens: data.usage,
        browsing: data.browsing,
        memory: data.memory
      }])
      
      // Update total cost
      if (data.cost) {
        setTotalCost(prev => prev + data.cost)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
      setSearching(false)
    }
  }

  return (
    <div className="grid lg:grid-cols-5 gap-6 h-[calc(100vh-200px)]">
      {/* Conversations Sidebar */}
      <div className="lg:col-span-1 bg-white/[0.02] rounded-2xl border border-white/5 p-4 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Chats</h3>
          <Button
            onClick={createNewConversation}
            size="sm"
            className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0"
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto space-y-2">
          {conversations.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="w-10 h-10 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">No conversations yet</p>
              <p className="text-gray-600 text-xs mt-1">Start a new chat</p>
            </div>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => loadConversation(conv.id)}
                className={`w-full text-left p-3 rounded-xl transition-colors ${
                  conversationId === conv.id
                    ? 'bg-purple-500/20 border border-purple-500/30'
                    : 'bg-white/[0.02] border border-white/5 hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-white truncate flex-1">
                    {conv.title || 'New Chat'}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                  <span>{conv.totalMessages} messages</span>
                  {conv.lastMessageAt && (
                    <>
                      <span>•</span>
                      <span>{new Date(conv.lastMessageAt).toLocaleDateString()}</span>
                    </>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
      
      {/* Main Chat Area */}
      <div className="lg:col-span-4 grid lg:grid-cols-4 gap-6">
        {/* Settings Sidebar */}
        <div className="lg:col-span-1 bg-white/[0.02] rounded-2xl border border-white/5 p-4 overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white">Settings</h3>
            <div className="flex gap-2">
              {messages.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearChat}
                  className="text-gray-400 hover:text-white text-xs"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>
        
        <div className="space-y-4">
          <div>
            <Label className="text-gray-400 text-sm mb-2 block">Model</Label>
            {models.length === 0 ? (
              <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-sm">
                <p className="font-medium">No models available</p>
                <p className="text-xs text-yellow-500/70 mt-1">Contact the administrator to add models.</p>
              </div>
            ) : (
              <Select value={selectedModel} onValueChange={setSelectedModel}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white">
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent className="bg-[#12121a] border-white/10">
                  {models.map((model) => (
                    <SelectItem key={model.id} value={model.id} className="text-white hover:bg-white/5 focus:bg-white/5">
                      {model.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Memory Toggle */}
          <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-purple-400" />
                <Label className="text-white text-sm font-medium cursor-pointer">Memory System</Label>
              </div>
              <button
                onClick={() => setMemoryEnabled(!memoryEnabled)}
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  memoryEnabled ? 'bg-purple-600' : 'bg-gray-700'
                }`}
              >
                <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  memoryEnabled ? 'translate-x-5' : ''
                }`} />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-2">
              {memoryEnabled 
                ? 'AI remembers past conversations' 
                : 'No memory of past conversations'}
            </p>
            {memoryEnabled && (
              <div className="flex items-center justify-between pt-2 border-t border-white/5">
                <button
                  onClick={() => setShowMemories(!showMemories)}
                  className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  {userMemories.length} memories stored
                </button>
                {userMemories.length > 0 && (
                  <button
                    onClick={clearAllMemories}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Smart Browsing Toggle */}
          <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-400" />
                <Label className="text-white text-sm font-medium cursor-pointer">Web Browsing</Label>
              </div>
              <button
                onClick={() => setBrowsingEnabled(!browsingEnabled)}
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  browsingEnabled ? 'bg-blue-600' : 'bg-gray-700'
                }`}
              >
                <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  browsingEnabled ? 'translate-x-5' : ''
                }`} />
              </button>
            </div>
            
            {browsingEnabled && (
              <div className="space-y-2 pt-2 border-t border-white/5">
                <Label className="text-gray-400 text-xs block">Search Mode</Label>
                <Select value={searchMode} onValueChange={(v) => setSearchMode(v as 'auto' | 'quick' | 'deep')}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white text-sm h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#12121a] border-white/10">
                    <SelectItem value="auto" className="text-white text-sm">
                      🤖 Auto (AI decides)
                    </SelectItem>
                    <SelectItem value="quick" className="text-white text-sm">
                      ⚡ Quick (fast, few sources)
                    </SelectItem>
                    <SelectItem value="deep" className="text-white text-sm">
                      🧠 Deep (comprehensive)
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">
                  {searchMode === 'auto' && 'AI will choose the best search mode'}
                  {searchMode === 'quick' && 'Fast search with 2-3 sources'}
                  {searchMode === 'deep' && 'Comprehensive analysis with 5-10+ sources'}
                </p>
              </div>
            )}
          </div>

          {/* Balance */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-orange-500/10 to-rose-500/10 border border-orange-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm">Balance</span>
              <Wallet className="w-4 h-4 text-orange-400" />
            </div>
            <div className={`text-2xl font-bold ${balance > 0 ? 'text-white' : 'text-red-400'}`}>
              ${balance.toFixed(2)}
            </div>
            {balance <= 0 && (
              <p className="text-xs text-red-400 mt-2">Add funds to continue</p>
            )}
          </div>

          {/* Session Cost */}
          {totalCost > 0 && (
            <div className="pt-4 border-t border-white/5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-400">Session Cost</span>
                <span className="text-orange-400 font-medium">${totalCost.toFixed(6)}</span>
              </div>
            </div>
          )}
        </div>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-3 flex flex-col bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden relative">
        {/* Memories Panel */}
        {showMemories && (
          <div className="absolute top-0 right-0 w-80 h-full bg-[#12121a]/95 backdrop-blur-xl border-l border-white/5 z-10 overflow-hidden flex flex-col">
            <div className="p-4 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <h3 className="text-sm font-semibold text-white">Stored Memories</h3>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowMemories(false)}
                className="w-6 h-6 text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {userMemories.length === 0 ? (
                <div className="text-center py-8">
                  <Database className="w-10 h-10 text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-500 text-sm">No memories stored yet</p>
                  <p className="text-gray-600 text-xs mt-1">Chat with memory enabled to store memories</p>
                </div>
              ) : (
                userMemories.map((memory) => (
                  <div key={memory.id} className="p-3 rounded-lg bg-white/5 border border-white/5 group">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className="text-xs px-2 py-0 h-5 border-purple-500/30 text-purple-400">
                            {memory.type}
                          </Badge>
                          <span className="text-xs text-gray-600">
                            {new Date(memory.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-300">{memory.text}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMemory(memory.id)}
                        className="w-6 h-6 text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
        
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <Bot className="w-16 h-16 text-gray-600 mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">Start a Conversation</h3>
              <p className="text-gray-500 max-w-md">Select a model and send a message to test the AI Gateway</p>
              {memoryEnabled && (
                <div className="mt-4 flex items-center gap-2 text-sm text-purple-400">
                  <Database className="w-4 h-4" />
                  Memory system is enabled - AI will remember your conversations
                </div>
              )}
            </div>
          ) : (
            messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}
                <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user' 
                    ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white' 
                    : 'bg-white/5 text-gray-300'
                }`}>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.role === 'assistant' && msg.cost !== undefined && (
                    <div className="mt-2 pt-2 border-t border-white/10 flex items-center gap-4 text-xs text-gray-500">
                      <span>Input: {msg.tokens?.promptTokens?.toLocaleString() || msg.tokens?.input?.toLocaleString() || 0} tokens</span>
                      <span>Output: {msg.tokens?.completionTokens?.toLocaleString() || msg.tokens?.output?.toLocaleString() || 0} tokens</span>
                      <span className="text-orange-400">Cost: ${msg.cost.toFixed(6)}</span>
                      {msg.memory?.used && (
                        <span className="text-purple-400 flex items-center gap-1">
                          <Database className="w-3 h-3" />
                          Memory
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-gray-400" />
                  </div>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="bg-white/5 rounded-2xl px-4 py-3">
                <Loader2 className="w-5 h-5 animate-spin text-orange-400" />
              </div>
            </div>
          )}
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-2xl px-4 py-3 text-red-400">
              {error}
            </div>
          )}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-white/5">
          <form onSubmit={sendMessage} className="flex gap-3">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={memoryEnabled ? "Type your message... (Memory enabled)" : "Type your message..."}
              className="flex-1 bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-orange-500/50"
              disabled={loading}
            />
            <Button type="submit" disabled={loading || !input.trim()} className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </div>
        </div>
      </div>
    </div>
  )
}

// Admin Panel Component
function AdminPanel() {
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'providers' | 'keys' | 'models' | 'users' | 'wallets' | 'browsing' | 'docs'>('overview')
  
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Admin Dashboard</h2>
          <p className="text-gray-400">Manage your AI Gateway platform</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/5 pb-4">
        {[
          { id: 'overview', label: 'Overview', icon: BarChart3 },
          { id: 'providers', label: 'Providers', icon: Server },
          { id: 'keys', label: 'API Keys Pool', icon: Key },
          { id: 'models', label: 'Models', icon: Cpu },
          { id: 'users', label: 'Users', icon: Users },
          { id: 'wallets', label: 'Wallets', icon: Wallet },
          { id: 'browsing', label: 'Browsing', icon: Globe },
          { id: 'docs', label: 'Docs', icon: FileText },
        ].map((tab) => (
          <Button
            key={tab.id}
            variant="ghost"
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 ${activeTab === tab.id ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && <AdminOverview />}
      {activeTab === 'providers' && <ProvidersManager />}
      {activeTab === 'keys' && <ProviderKeysManager />}
      {activeTab === 'models' && <ModelsManager />}
      {activeTab === 'users' && <UsersManager />}
      {activeTab === 'wallets' && <WalletsManager />}
      {activeTab === 'browsing' && <BrowsingSettingsManager />}
      {activeTab === 'docs' && <DocsManager />}
    </div>
  )
}

// Admin Overview
function AdminOverview() {
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchStats()
  }, [])

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/admin/stats')
      if (res.ok) {
        const data = await res.json()
        setStats(data)
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Users" value={stats?.totalUsers || '0'} icon={Users} gradient="from-blue-500 to-cyan-500" />
        <StatCard title="Active Keys" value={stats?.activeKeys || '0'} icon={Key} gradient="from-green-500 to-emerald-500" />
        <StatCard title="Total Requests" value={stats?.totalRequests?.toLocaleString() || '0'} icon={Activity} gradient="from-purple-500 to-pink-500" />
        <StatCard title="Revenue" value={`$${stats?.totalRevenue?.toFixed(2) || '0'}`} icon={DollarSign} gradient="from-orange-500 to-rose-500" />
      </div>

      <div className="bg-white/[0.02] rounded-2xl border border-white/5 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">System Status</h3>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="flex items-center gap-3 p-4 bg-white/5 rounded-xl">
            <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
            <div>
              <div className="text-white font-medium">API Status</div>
              <div className="text-gray-500 text-sm">Operational</div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 bg-white/5 rounded-xl">
            <Server className="w-5 h-5 text-orange-400" />
            <div>
              <div className="text-white font-medium">Providers</div>
              <div className="text-gray-500 text-sm">{stats?.activeProviders || 0} Active</div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 bg-white/5 rounded-xl">
            <Database className="w-5 h-5 text-blue-400" />
            <div>
              <div className="text-white font-medium">Database</div>
              <div className="text-gray-500 text-sm">Connected</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Providers Manager
interface Provider {
  id: string
  name: string
  baseUrl: string
  status: string
  priority: number
  timeout: number
  maxRetries: number
  createdAt: string
  _count?: { providerKeys: number; models: number }
  providerKeys?: Array<{
    id: string
    keyPrefix: string
    status: string
    requestCount: number
    successCount: number
    errorCount: number
  }>
}

function ProvidersManager() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingProvider, setEditingProvider] = useState<Provider | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    baseUrl: '',
    status: 'active',
    priority: 1,
    timeout: 30000,
    maxRetries: 3
  })

  useEffect(() => {
    fetchProviders()
  }, [])

  const fetchProviders = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/providers')
      if (res.ok) {
        const data = await res.json()
        setProviders(data.providers)
      }
    } catch (error) {
      console.error('Failed to fetch providers:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const url = '/api/admin/providers'
      const method = editingProvider ? 'PATCH' : 'POST'
      const body = editingProvider 
        ? { id: editingProvider.id, ...formData }
        : formData

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      if (res.ok) {
        toast.success(editingProvider ? 'Provider updated' : 'Provider created')
        setDialogOpen(false)
        resetForm()
        fetchProviders()
      } else {
        const data = await res.json()
        toast.error(data.error || 'Failed to save provider')
      }
    } catch {
      toast.error('Failed to save provider')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this provider?')) return
    
    try {
      const res = await fetch(`/api/admin/providers?id=${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Provider deleted')
        fetchProviders()
      }
    } catch {
      toast.error('Failed to delete provider')
    }
  }

  const resetForm = () => {
    setFormData({
      name: '',
      baseUrl: '',
      status: 'active',
      priority: 1,
      timeout: 30000,
      maxRetries: 3
    })
    setEditingProvider(null)
  }

  const openEditDialog = (provider: Provider) => {
    setEditingProvider(provider)
    setFormData({
      name: provider.name,
      baseUrl: provider.baseUrl,
      status: provider.status,
      priority: provider.priority,
      timeout: provider.timeout,
      maxRetries: provider.maxRetries
    })
    setDialogOpen(true)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">Providers Management</h3>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm() }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
              <Plus className="w-4 h-4 mr-2" />
              Add Provider
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-[#12121a] border-white/10 text-white max-w-md">
            <DialogHeader>
              <DialogTitle>{editingProvider ? 'Edit Provider' : 'Add New Provider'}</DialogTitle>
              <DialogDescription className="text-gray-400">Configure the AI provider settings</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label className="text-gray-300">Name</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., MegaLLM"
                  required
                  className="bg-white/5 border-white/10 text-white mt-1"
                />
              </div>
              <div>
                <Label className="text-gray-300">Base URL</Label>
                <Input
                  value={formData.baseUrl}
                  onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })}
                  placeholder="https://api.example.com/v1"
                  required
                  className="bg-white/5 border-white/10 text-white mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-300">Status</Label>
                  <Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-white mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#12121a] border-white/10">
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-gray-300">Priority</Label>
                  <Input
                    type="number"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) })}
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-300">Timeout (ms)</Label>
                  <Input
                    type="number"
                    value={formData.timeout}
                    onChange={(e) => setFormData({ ...formData, timeout: parseInt(e.target.value) })}
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-gray-300">Max Retries</Label>
                  <Input
                    type="number"
                    value={formData.maxRetries}
                    onChange={(e) => setFormData({ ...formData, maxRetries: parseInt(e.target.value) })}
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => { setDialogOpen(false); resetForm() }} className="text-gray-400">Cancel</Button>
                <Button type="submit" className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
                  {editingProvider ? 'Update' : 'Create'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {providers.length === 0 ? (
          <div className="bg-white/[0.02] rounded-2xl border border-white/5 p-12 text-center">
            <Server className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">No Providers Yet</h3>
            <p className="text-gray-400">Add your first AI provider to get started</p>
          </div>
        ) : (
          providers.map((provider) => (
            <div key={provider.id} className="bg-white/[0.02] rounded-2xl border border-white/5 p-6 hover:border-white/10 transition-colors">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
                    <Server className="w-6 h-6 text-blue-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-semibold text-white">{provider.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs ${provider.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'}`}>
                        {provider.status}
                      </span>
                    </div>
                    <p className="text-gray-500 text-sm font-mono">{provider.baseUrl}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="ghost" onClick={() => openEditDialog(provider)} className="text-gray-400 hover:text-white">
                    <Settings className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(provider.id)} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-gray-500">Priority</div>
                  <div className="text-white font-medium">{provider.priority}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-gray-500">API Keys</div>
                  <div className="text-white font-medium">{provider._count?.providerKeys || 0}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-gray-500">Models</div>
                  <div className="text-white font-medium">{provider._count?.models || 0}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-gray-500">Timeout</div>
                  <div className="text-white font-medium">{provider.timeout}ms</div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// Provider Keys Manager
interface ProviderKey {
  id: string
  keyPrefix: string
  status: string
  currentUsage: number
  maxUsage: number
  requestCount: number
  successCount: number
  errorCount: number
  lastError: string | null
  lastUsedAt: string | null
  providerId: string
  provider?: { name: string }
}

function ProviderKeysManager() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [keys, setKeys] = useState<ProviderKey[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [newKeyData, setNewKeyData] = useState({
    providerId: '',
    key: ''
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/providers')
      if (res.ok) {
        const data = await res.json()
        setProviders(data.providers)
        // Extract all keys from providers
        const allKeys: ProviderKey[] = []
        data.providers.forEach((p: Provider) => {
          if (p.providerKeys) {
            p.providerKeys.forEach((k: any) => {
              allKeys.push({ ...k, providerId: p.id, provider: { name: p.name } })
            })
          }
        })
        setKeys(allKeys)
      }
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleAddKey = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/admin/providers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newKeyData)
      })

      if (res.ok) {
        toast.success('API key added successfully')
        setDialogOpen(false)
        setNewKeyData({ providerId: '', key: '' })
        fetchData()
      } else {
        const data = await res.json()
        toast.error(data.error || 'Failed to add key')
      }
    } catch {
      toast.error('Failed to add key')
    }
  }

  const handleDeleteKey = async (keyId: string) => {
    if (!confirm('Are you sure you want to delete this key?')) return
    
    try {
      const res = await fetch(`/api/admin/provider-keys?id=${keyId}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Key deleted')
        fetchData()
      }
    } catch {
      toast.error('Failed to delete key')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Provider Keys Pool</h3>
          <p className="text-gray-400 text-sm">Manage API keys for each provider</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
              <Plus className="w-4 h-4 mr-2" />
              Add Key
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-[#12121a] border-white/10 text-white max-w-md">
            <DialogHeader>
              <DialogTitle>Add Provider Key</DialogTitle>
              <DialogDescription className="text-gray-400">Add an API key to the pool</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddKey} className="space-y-4">
              <div>
                <Label className="text-gray-300">Provider</Label>
                <Select value={newKeyData.providerId} onValueChange={(v) => setNewKeyData({ ...newKeyData, providerId: v })}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white mt-1">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#12121a] border-white/10">
                    {providers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-gray-300">API Key</Label>
                <Input
                  value={newKeyData.key}
                  onChange={(e) => setNewKeyData({ ...newKeyData, key: e.target.value })}
                  placeholder="sk-..."
                  required
                  className="bg-white/5 border-white/10 text-white mt-1"
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)} className="text-gray-400">Cancel</Button>
                <Button type="submit" className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
                  Add Key
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden">
        {keys.length === 0 ? (
          <div className="p-12 text-center">
            <Key className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">No Keys in Pool</h3>
            <p className="text-gray-400">Add API keys to enable load balancing</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-gray-500">Provider</TableHead>
                <TableHead className="text-gray-500">Key Prefix</TableHead>
                <TableHead className="text-gray-500">Status</TableHead>
                <TableHead className="text-gray-500">Requests</TableHead>
                <TableHead className="text-gray-500">Success/Error</TableHead>
                <TableHead className="text-gray-500">Usage</TableHead>
                <TableHead className="text-gray-500"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {keys.map((key) => (
                <TableRow key={key.id} className="border-white/5">
                  <TableCell className="text-white font-medium">{key.provider?.name}</TableCell>
                  <TableCell className="text-gray-300 font-mono">{key.keyPrefix}...</TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded-full text-xs ${key.status === 'active' ? 'bg-green-500/10 text-green-400' : key.status === 'rate_limited' ? 'bg-yellow-500/10 text-yellow-400' : 'bg-red-500/10 text-red-400'}`}>
                      {key.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-gray-300">{key.requestCount.toLocaleString()}</TableCell>
                  <TableCell className="text-gray-300">
                    <span className="text-green-400">{key.successCount}</span>
                    <span className="text-gray-500">/</span>
                    <span className="text-red-400">{key.errorCount}</span>
                  </TableCell>
                  <TableCell className="text-gray-300">
                    <div className="flex items-center gap-2">
                      <Progress value={(key.currentUsage / key.maxUsage) * 100} className="w-16 h-1.5" />
                      <span className="text-xs text-gray-500">{Math.round((key.currentUsage / key.maxUsage) * 100)}%</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" onClick={() => handleDeleteKey(key.id)} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}

// Models Manager
interface Model {
  id: string
  providerId: string
  name: string
  displayName: string
  description: string | null
  contextLength: number | null
  maxOutput: number | null
  inputPrice: number | null
  outputPrice: number | null
  priority: number | null
  status: string
  provider?: { id: string; name: string; status: string }
  _count?: { usageLogs: number }
}

function ModelsManager() {
  const [models, setModels] = useState<Model[]>([])
  const [providers, setProviders] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingModel, setEditingModel] = useState<Model | null>(null)
  const [formData, setFormData] = useState({
    providerId: '',
    name: '',
    displayName: '',
    description: '',
    contextLength: 4096,
    maxOutput: 4096,
    inputPrice: 0,
    outputPrice: 0,
    priority: 1,
    status: 'active'
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [modelsRes, providersRes] = await Promise.all([
        fetch('/api/admin/models'),
        fetch('/api/admin/providers')
      ])
      
      if (modelsRes.ok) {
        const data = await modelsRes.json()
        setModels(data.models)
      }
      
      if (providersRes.ok) {
        const data = await providersRes.json()
        setProviders(data.providers)
      }
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const method = editingModel ? 'PATCH' : 'POST'
      const body = editingModel 
        ? { id: editingModel.id, ...formData, inputPrice: Number(formData.inputPrice), outputPrice: Number(formData.outputPrice), contextLength: Number(formData.contextLength), maxOutput: Number(formData.maxOutput) }
        : { ...formData, inputPrice: Number(formData.inputPrice), outputPrice: Number(formData.outputPrice), contextLength: Number(formData.contextLength), maxOutput: Number(formData.maxOutput) }

      const res = await fetch('/api/admin/models', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      if (res.ok) {
        toast.success(editingModel ? 'Model updated' : 'Model created')
        setDialogOpen(false)
        resetForm()
        fetchData()
        // Notify Dashboard to refresh models
        window.dispatchEvent(new CustomEvent('models-updated'))
      } else {
        const data = await res.json()
        toast.error(data.error || 'Failed to save model')
      }
    } catch {
      toast.error('Failed to save model')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this model?')) return
    
    try {
      const res = await fetch(`/api/admin/models?id=${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Model deleted')
        fetchData()
        // Notify Dashboard to refresh models
        window.dispatchEvent(new CustomEvent('models-updated'))
      }
    } catch {
      toast.error('Failed to delete model')
    }
  }

  const resetForm = () => {
    setFormData({
      providerId: '',
      name: '',
      displayName: '',
      description: '',
      contextLength: 4096,
      maxOutput: 4096,
      inputPrice: 0,
      outputPrice: 0,
      priority: 1,
      status: 'active'
    })
    setEditingModel(null)
  }

  const openEditDialog = (model: Model) => {
    setEditingModel(model)
    setFormData({
      providerId: model.providerId || '',
      name: model.name || '',
      displayName: model.displayName || '',
      description: model.description || '',
      contextLength: model.contextLength ?? 4096,
      maxOutput: model.maxOutput ?? 4096,
      inputPrice: model.inputPrice ?? 0,
      outputPrice: model.outputPrice ?? 0,
      priority: model.priority ?? 1,
      status: model.status || 'active'
    })
    setDialogOpen(true)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Models Management</h3>
          <p className="text-gray-400 text-sm">Configure available AI models</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm() }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
              <Plus className="w-4 h-4 mr-2" />
              Add Model
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-[#12121a] border-white/10 text-white max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingModel ? 'Edit Model' : 'Add New Model'}</DialogTitle>
              <DialogDescription className="text-gray-400">Configure the AI model settings</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label className="text-gray-300">Provider</Label>
                <Select value={formData.providerId} onValueChange={(v) => setFormData({ ...formData, providerId: v })}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white mt-1">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#12121a] border-white/10">
                    {providers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-300">Model ID</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="deepseek-v3.1"
                    required
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-gray-300">Display Name</Label>
                  <Input
                    value={formData.displayName}
                    onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                    placeholder="DeepSeek V3.1"
                    required
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-gray-300">Description</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Model description..."
                  className="bg-white/5 border-white/10 text-white mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-300">Context Length</Label>
                  <Input
                    type="number"
                    value={formData.contextLength ?? ''}
                    onChange={(e) => setFormData({ ...formData, contextLength: parseInt(e.target.value) || 4096 })}
                    placeholder="4096"
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-gray-300">Max Output</Label>
                  <Input
                    type="number"
                    value={formData.maxOutput ?? ''}
                    onChange={(e) => setFormData({ ...formData, maxOutput: parseInt(e.target.value) || 4096 })}
                    placeholder="4096"
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-300">Priority</Label>
                  <Input
                    type="number"
                    value={formData.priority ?? ''}
                    onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 1 })}
                    placeholder="1"
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-300">Input Price ($/1M tokens)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.inputPrice ?? ''}
                    onChange={(e) => setFormData({ ...formData, inputPrice: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-gray-300">Output Price ($/1M tokens)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.outputPrice ?? ''}
                    onChange={(e) => setFormData({ ...formData, outputPrice: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-gray-300">Status</Label>
                <Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#12121a] border-white/10">
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => { setDialogOpen(false); resetForm() }} className="text-gray-400">Cancel</Button>
                <Button type="submit" className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
                  {editingModel ? 'Update' : 'Create'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden">
        {models.length === 0 ? (
          <div className="p-12 text-center">
            <Cpu className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">No Models Yet</h3>
            <p className="text-gray-400">Add your first AI model to get started</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-gray-500">Model</TableHead>
                <TableHead className="text-gray-500">Provider</TableHead>
                <TableHead className="text-gray-500">Context</TableHead>
                <TableHead className="text-gray-500">Max Output</TableHead>
                <TableHead className="text-gray-500">Pricing ($/1M)</TableHead>
                <TableHead className="text-gray-500">Status</TableHead>
                <TableHead className="text-gray-500">Usage</TableHead>
                <TableHead className="text-gray-500"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {models.map((model) => (
                <TableRow key={model.id} className="border-white/5">
                  <TableCell>
                    <div>
                      <div className="text-white font-medium">{model.displayName}</div>
                      <div className="text-gray-500 text-xs font-mono">{model.name}</div>
                    </div>
                  </TableCell>
                  <TableCell className="text-gray-300">{model.provider?.name || 'N/A'}</TableCell>
                  <TableCell className="text-gray-300">{((model.contextLength ?? 4096) / 1000).toFixed(0)}K</TableCell>
                  <TableCell className="text-gray-300">{((model.maxOutput ?? 4096) / 1000).toFixed(0)}K</TableCell>
                  <TableCell className="text-gray-300">
                    <span className="text-green-400">${model.inputPrice ?? 0}</span>
                    <span className="text-gray-500">/</span>
                    <span className="text-amber-400">${model.outputPrice ?? 0}</span>
                  </TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded-full text-xs ${model.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'}`}>
                      {model.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-gray-300">{model._count?.usageLogs || 0}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEditDialog(model)} className="text-gray-400 hover:text-white">
                        <Settings className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(model.id)} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}

// Users Manager
interface AdminUser {
  id: string
  email: string
  name: string | null
  role: string
  balance: number
  status: string
  createdAt: string
  _count?: { apiKeys: number; usageLogs: number }
}

function UsersManager() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/users')
      if (res.ok) {
        const data = await res.json()
        setUsers(data.users)
      }
    } catch (error) {
      console.error('Failed to fetch users:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-white">Users Management</h3>
        <p className="text-gray-400 text-sm">View and manage platform users</p>
      </div>

      <div className="bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-white/5 hover:bg-transparent">
              <TableHead className="text-gray-500">User</TableHead>
              <TableHead className="text-gray-500">Role</TableHead>
              <TableHead className="text-gray-500">Balance</TableHead>
              <TableHead className="text-gray-500">API Keys</TableHead>
              <TableHead className="text-gray-500">Requests</TableHead>
              <TableHead className="text-gray-500">Status</TableHead>
              <TableHead className="text-gray-500">Joined</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id} className="border-white/5">
                <TableCell>
                  <div>
                    <div className="text-white font-medium">{user.name || user.email}</div>
                    <div className="text-gray-500 text-xs">{user.email}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${user.role === 'admin' ? 'bg-purple-500/10 text-purple-400' : 'bg-gray-500/10 text-gray-400'}`}>
                    {user.role}
                  </span>
                </TableCell>
                <TableCell className="text-gray-300">${user.balance.toFixed(2)}</TableCell>
                <TableCell className="text-gray-300">{user._count?.apiKeys || 0}</TableCell>
                <TableCell className="text-gray-300">{user._count?.usageLogs || 0}</TableCell>
                <TableCell>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${user.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                    {user.status}
                  </span>
                </TableCell>
                <TableCell className="text-gray-500">
                  {new Date(user.createdAt).toLocaleDateString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

// Deposit Button Component
function DepositButton({ onDeposit }: { onDeposit?: () => void }) {
  const [open, setOpen] = useState(false)
  const [currencies, setCurrencies] = useState<any[]>([])
  const [selectedCurrency, setSelectedCurrency] = useState<any>(null)
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [paymentInfo, setPaymentInfo] = useState<any>(null)
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null)
  const [checkingStatus, setCheckingStatus] = useState(false)
  const pollingRef = useRef<NodeJS.Timeout | null>(null)

  // Cleanup polling on unmount or when dialog closes
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current)
        pollingRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (open) {
      fetchCurrencies()
    } else {
      // Clear polling when dialog closes
      if (pollingRef.current) {
        clearInterval(pollingRef.current)
        pollingRef.current = null
      }
    }
  }, [open])

  const fetchCurrencies = async () => {
    try {
      const res = await fetch('/api/payment/currencies')
      if (res.ok) {
        const data = await res.json()
        setCurrencies(data.currencies || [])
        if (data.currencies?.length > 0) {
          setSelectedCurrency(data.currencies[0])
        }
      }
    } catch (error) {
      console.error('Failed to fetch currencies:', error)
    }
  }

  const handleCreatePayment = async () => {
    if (!selectedCurrency || !amount || parseFloat(amount) <= 0) return
    
    setLoading(true)
    try {
      const res = await fetch('/api/payment/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currency: selectedCurrency.currency,
          amount: parseFloat(amount)
        })
      })

      const data = await res.json()
      if (res.ok && data.success) {
        setPaymentInfo(data.order)
        startStatusPolling(data.order.orderId)
      } else {
        toast.error(data.error || 'Failed to create payment order')
      }
    } catch (error) {
      toast.error('Failed to create payment order')
    } finally {
      setLoading(false)
    }
  }

  const startStatusPolling = (orderId: string) => {
    console.log('[Deposit] Starting status polling for order:', orderId)
    
    // Clear any existing polling
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
    }
    
    let pollCount = 0
    const maxPolls = 720 // 60 minutes at 5 second intervals
    
    pollingRef.current = setInterval(async () => {
      pollCount++
      if (pollCount > maxPolls) {
        console.log('[Deposit] Max polls reached, stopping')
        if (pollingRef.current) {
          clearInterval(pollingRef.current)
          pollingRef.current = null
        }
        return
      }
      
      console.log(`[Deposit] Polling #${pollCount} for order:`, orderId)
      
      try {
        setCheckingStatus(true)
        const res = await fetch(`/api/payment/status?orderId=${orderId}`)
        const data = await res.json()
        
        console.log('[Deposit] Status response:', JSON.stringify(data, null, 2))
        
        if (data.order) {
          const newStatus = data.order.status
          console.log('[Deposit] New status:', newStatus)
          
          setPaymentStatus(newStatus)
          
          if (newStatus === 'confirmed') {
            console.log('[Deposit] ✅ Payment confirmed! Stopping polling.')
            if (pollingRef.current) {
              clearInterval(pollingRef.current)
              pollingRef.current = null
            }
            setCheckingStatus(false)
            toast.success('Payment confirmed! Balance updated.')
            
            // Call onDeposit callback to refresh balance
            if (onDeposit) {
              console.log('[Deposit] Calling onDeposit callback')
              onDeposit()
            }
          }
        }
      } catch (error) {
        console.error('[Deposit] Status check error:', error)
      } finally {
        setCheckingStatus(false)
      }
    }, 5000)
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  const resetState = () => {
    setPaymentInfo(null)
    setPaymentStatus(null)
    setAmount('')
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetState() }}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0 shadow-lg shadow-orange-500/25">
          <Plus className="w-4 h-4 mr-2" />
          Deposit
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-[#12121a] border-white/10 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-orange-400" />
            Deposit Funds
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            Add funds to your account using cryptocurrency
          </DialogDescription>
        </DialogHeader>

        {!paymentInfo ? (
          <div className="space-y-4 py-4">
            {currencies.length === 0 ? (
              <div className="text-center py-8">
                <AlertCircle className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400">No payment methods available</p>
                <p className="text-gray-500 text-sm mt-2">Contact administrator to set up payment methods</p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label className="text-gray-300">Currency</Label>
                  <Select value={selectedCurrency?.currency || ''} onValueChange={(v) => {
                    const currency = currencies.find(c => c.currency === v)
                    setSelectedCurrency(currency)
                  }}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-white">
                      <SelectValue placeholder="Select currency" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#12121a] border-white/10">
                      {currencies.map((c) => (
                        <SelectItem key={c.currency} value={c.currency} className="text-white hover:bg-white/10">
                          {c.name} ({c.ticker.toUpperCase()})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-gray-300">Amount (USD)</Label>
                  <Input
                    type="number"
                    placeholder={`Min: $${selectedCurrency?.admin_min_amount || 1}`}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-gray-500"
                    min={selectedCurrency?.admin_min_amount || 1}
                  />
                  {selectedCurrency && (
                    <p className="text-xs text-gray-500">Minimum deposit: ${selectedCurrency.admin_min_amount}</p>
                  )}
                </div>

                <Button
                  onClick={handleCreatePayment}
                  disabled={loading || !amount || parseFloat(amount) < (selectedCurrency?.admin_min_amount || 1)}
                  className="w-full bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    'Generate Payment Address'
                  )}
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4 py-4">
            {/* QR Code */}
            {paymentInfo.qrCodeUrl && (
              <div className="flex justify-center">
                <div className="p-4 bg-white rounded-xl">
                  <img src={paymentInfo.qrCodeUrl} alt="Payment QR Code" className="w-48 h-48" />
                </div>
              </div>
            )}

            {/* Payment Address */}
            <div className="space-y-2">
              <Label className="text-gray-300">Payment Address</Label>
              <div className="flex gap-2">
                <Input
                  value={paymentInfo.address}
                  readOnly
                  className="bg-white/5 border-white/10 text-white font-mono text-sm"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(paymentInfo.address)}
                  className="border-white/10 text-gray-400 hover:text-white"
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Amount Info */}
            <div className="space-y-3 p-4 bg-white/5 rounded-xl">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-gray-500 text-sm">USD Amount</p>
                  <p className="text-white font-semibold">${paymentInfo.amount}</p>
                </div>
                <div>
                  <p className="text-gray-500 text-sm">Currency</p>
                  <p className="text-white font-semibold">{paymentInfo.ticker?.toUpperCase()}</p>
                </div>
              </div>
              
              {/* Crypto Amount */}
              {paymentInfo.cryptoAmount && (
                <div className="pt-3 border-t border-white/5">
                  <div className="flex items-center justify-between">
                    <p className="text-gray-500 text-sm">Amount to Send</p>
                    <p className="text-orange-400 font-semibold font-mono">
                      {paymentInfo.cryptoAmount.toFixed(8)} {paymentInfo.ticker?.toUpperCase()}
                    </p>
                  </div>
                </div>
              )}
              
              {/* Exchange Rate */}
              {paymentInfo.exchangeRate && (
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>Exchange Rate</span>
                  <span>1 {paymentInfo.ticker?.toUpperCase()} ≈ ${paymentInfo.exchangeRate.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Status */}
            <div className="space-y-3">
              <div className="flex items-center justify-center p-4 bg-white/5 rounded-xl">
                <div className="flex items-center gap-2">
                  {paymentStatus === 'confirmed' ? (
                    <CheckCircle2 className="w-5 h-5 text-green-400" />
                  ) : (
                    <Loader2 className="w-5 h-5 text-orange-400 animate-spin" />
                  )}
                  <span className={paymentStatus === 'confirmed' ? 'text-green-400 font-medium' : 'text-orange-400'}>
                    {paymentStatus === 'confirmed' ? 'Payment Confirmed!' : 'Waiting for payment...'}
                  </span>
                </div>
              </div>
              
              {paymentStatus === 'confirmed' && (
                <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-xl">
                  <p className="text-green-400 text-sm text-center font-medium">
                    ✓ Balance has been added to your account!
                  </p>
                </div>
              )}
            </div>

            <p className="text-xs text-gray-500 text-center">
              Send the exact amount to the address above. Payment will be confirmed automatically.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// Wallets Manager for Admin
function WalletsManager() {
  const [wallets, setWallets] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingWallet, setEditingWallet] = useState<any>(null)
  const [formData, setFormData] = useState({
    currency: '',
    ticker: '',
    address: '',
    webhookUrl: '',
    minAmount: '1'
  })

  useEffect(() => {
    fetchWallets()
  }, [])

  const fetchWallets = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/wallets')
      if (res.ok) {
        const data = await res.json()
        setWallets(data.wallets || [])
      }
    } catch (error) {
      console.error('Failed to fetch wallets:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/admin/wallets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (res.ok) {
        toast.success(editingWallet ? 'Wallet updated' : 'Wallet added')
        setDialogOpen(false)
        resetForm()
        fetchWallets()
      } else {
        const data = await res.json()
        toast.error(data.error || 'Failed to save wallet')
      }
    } catch {
      toast.error('Failed to save wallet')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this wallet?')) return
    
    try {
      const res = await fetch(`/api/admin/wallets?id=${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Wallet deleted')
        fetchWallets()
      }
    } catch {
      toast.error('Failed to delete wallet')
    }
  }

  const resetForm = () => {
    setFormData({ currency: '', ticker: '', address: '', webhookUrl: '', minAmount: '1' })
    setEditingWallet(null)
  }

  const openEditDialog = (wallet: any) => {
    setEditingWallet(wallet)
    setFormData({
      currency: wallet.currency,
      ticker: wallet.ticker,
      address: wallet.address,
      webhookUrl: wallet.webhookUrl || '',
      minAmount: wallet.minAmount.toString()
    })
    setDialogOpen(true)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Payment Wallets</h3>
          <p className="text-gray-400 text-sm">Manage cryptocurrency payment wallets</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(v) => { setDialogOpen(v); if (!v) resetForm() }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
              <Plus className="w-4 h-4 mr-2" />
              Add Wallet
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-[#12121a] border-white/10 text-white">
            <DialogHeader>
              <DialogTitle>{editingWallet ? 'Edit Wallet' : 'Add Wallet'}</DialogTitle>
              <DialogDescription className="text-gray-400">
                Configure a cryptocurrency wallet for deposits
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-gray-300">Currency Name</Label>
                  <Input
                    placeholder="e.g., bitcoin"
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value.toLowerCase() })}
                    className="bg-white/5 border-white/10 text-white"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-gray-300">Ticker</Label>
                  <Input
                    placeholder="e.g., btc"
                    value={formData.ticker}
                    onChange={(e) => setFormData({ ...formData, ticker: e.target.value.toLowerCase() })}
                    className="bg-white/5 border-white/10 text-white"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-gray-300">Wallet Address</Label>
                <Input
                  placeholder="Your wallet address"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="bg-white/5 border-white/10 text-white font-mono"
                  required
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Label className="text-gray-300">Webhook URL</Label>
                  <span className="text-xs text-gray-500">(مطلوب لعمل webhooks)</span>
                </div>
                <Input
                  placeholder="https://your-domain.com/api/payment/webhook"
                  value={formData.webhookUrl}
                  onChange={(e) => setFormData({ ...formData, webhookUrl: e.target.value })}
                  className="bg-white/5 border-white/10 text-white"
                />
                <p className="text-xs text-gray-500">
                  CryptAPI سيرسل إشعارات الدفع لهذا الرابط. يجب أن يكون HTTPS ومتاح للعامة.
                </p>
              </div>
              <div className="space-y-2">
                <Label className="text-gray-300">Minimum Amount (USD)</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="1"
                  value={formData.minAmount}
                  onChange={(e) => setFormData({ ...formData, minAmount: e.target.value })}
                  className="bg-white/5 border-white/10 text-white"
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => { setDialogOpen(false); resetForm() }} className="text-gray-400">Cancel</Button>
                <Button type="submit" className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
                  {editingWallet ? 'Update' : 'Add'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden">
        {wallets.length === 0 ? (
          <div className="p-12 text-center">
            <Wallet className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">No Wallets Configured</h3>
            <p className="text-gray-400">Add a wallet to start accepting cryptocurrency deposits</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-gray-500">Currency</TableHead>
                <TableHead className="text-gray-500">Ticker</TableHead>
                <TableHead className="text-gray-500">Address</TableHead>
                <TableHead className="text-gray-500">Webhook URL</TableHead>
                <TableHead className="text-gray-500">Min Amount</TableHead>
                <TableHead className="text-gray-500">Status</TableHead>
                <TableHead className="text-gray-500">Orders</TableHead>
                <TableHead className="text-gray-500"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {wallets.map((wallet) => (
                <TableRow key={wallet.id} className="border-white/5">
                  <TableCell className="text-white font-medium capitalize">{wallet.currency}</TableCell>
                  <TableCell className="text-gray-300 uppercase">{wallet.ticker}</TableCell>
                  <TableCell className="text-gray-300 font-mono text-sm">{wallet.address.slice(0, 20)}...</TableCell>
                  <TableCell className="text-gray-300 text-xs font-mono max-w-[200px] truncate" title={wallet.webhookUrl || '-'}>
                    {wallet.webhookUrl ? wallet.webhookUrl.replace('https://', '').slice(0, 25) + '...' : '—'}
                  </TableCell>
                  <TableCell className="text-gray-300">${wallet.minAmount}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded-full text-xs ${wallet.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'}`}>
                      {wallet.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-gray-300">{wallet._count?.paymentOrders || 0}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEditDialog(wallet)} className="text-gray-400 hover:text-white">
                        <Settings className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(wallet.id)} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}

// Docs Manager for Admin
interface Doc {
  id: string
  slug: string
  title: string
  content: string
  category: string
  order: number
  icon: string | null
  description: string | null
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

function DocsManager() {
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingDoc, setEditingDoc] = useState<Doc | null>(null)
  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    content: '',
    category: 'Getting Started',
    order: 0,
    icon: '📄',
    description: '',
    isPublished: false
  })

  useEffect(() => {
    fetchDocs()
  }, [])

  const fetchDocs = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/docs')
      if (res.ok) {
        const data = await res.json()
        setDocs(data.docs || [])
      }
    } catch (error) {
      console.error('Failed to fetch docs:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const url = '/api/admin/docs'
      const method = editingDoc ? 'PUT' : 'POST'
      const body = editingDoc 
        ? { id: editingDoc.id, ...formData, order: Number(formData.order) }
        : { ...formData, order: Number(formData.order) }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      if (res.ok) {
        toast.success(editingDoc ? 'Doc updated' : 'Doc created')
        setDialogOpen(false)
        resetForm()
        fetchDocs()
      } else {
        const data = await res.json()
        toast.error(data.error || 'Failed to save doc')
      }
    } catch {
      toast.error('Failed to save doc')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this documentation?')) return
    
    try {
      const res = await fetch(`/api/admin/docs/${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Doc deleted')
        fetchDocs()
      }
    } catch {
      toast.error('Failed to delete doc')
    }
  }

  const resetForm = () => {
    setFormData({
      title: '',
      slug: '',
      content: '',
      category: 'Getting Started',
      order: 0,
      icon: '📄',
      description: '',
      isPublished: false
    })
    setEditingDoc(null)
  }

  const openEditDialog = (doc: Doc) => {
    setEditingDoc(doc)
    setFormData({
      title: doc.title,
      slug: doc.slug,
      content: doc.content,
      category: doc.category,
      order: doc.order,
      icon: doc.icon || '📄',
      description: doc.description || '',
      isPublished: doc.isPublished
    })
    setDialogOpen(true)
  }

  // Auto-generate slug from title
  const handleTitleChange = (title: string) => {
    setFormData({ 
      ...formData, 
      title,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Documentation Management</h3>
          <p className="text-gray-400 text-sm">Create and manage documentation pages</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm() }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
              <Plus className="w-4 h-4 mr-2" />
              New Doc
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-[#12121a] border-white/10 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingDoc ? 'Edit Documentation' : 'Create New Documentation'}</DialogTitle>
              <DialogDescription className="text-gray-400">Write documentation content in markdown format</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-300">Title</Label>
                  <Input
                    value={formData.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Getting Started"
                    required
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-gray-300">Slug</Label>
                  <Input
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    placeholder="getting-started"
                    required
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label className="text-gray-300">Category</Label>
                  <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-white mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#12121a] border-white/10">
                      <SelectItem value="Getting Started" className="text-white">Getting Started</SelectItem>
                      <SelectItem value="API Reference" className="text-white">API Reference</SelectItem>
                      <SelectItem value="Models" className="text-white">Models</SelectItem>
                      <SelectItem value="Guides" className="text-white">Guides</SelectItem>
                      <SelectItem value="FAQ" className="text-white">FAQ</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-gray-300">Icon (emoji)</Label>
                  <Input
                    value={formData.icon}
                    onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                    placeholder="📄"
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
                <div>
                  <Label className="text-gray-300">Order</Label>
                  <Input
                    type="number"
                    value={formData.order}
                    onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
                    className="bg-white/5 border-white/10 text-white mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-gray-300">Description</Label>
                <Input
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief description for the doc list"
                  className="bg-white/5 border-white/10 text-white mt-1"
                />
              </div>
              <div>
                <Label className="text-gray-300">Content (Markdown)</Label>
                <Textarea
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="# Getting Started&#10;&#10;Write your content in markdown..."
                  required
                  rows={12}
                  className="bg-white/5 border-white/10 text-white mt-1 font-mono text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isPublished"
                  checked={formData.isPublished}
                  onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                  className="rounded border-white/10 bg-white/5"
                />
                <Label htmlFor="isPublished" className="text-gray-300">Published</Label>
              </div>
              <DialogFooter>
                <Button type="submit" className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0">
                  {editingDoc ? 'Update' : 'Create'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Docs Table */}
      <div className="bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden">
        <div className="overflow-x-auto">
          {docs.length === 0 ? (
            <div className="text-center py-16">
              <FileText className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">No Documentation Yet</h3>
              <p className="text-gray-400">Create your first documentation page</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-white/5 hover:bg-transparent">
                  <TableHead className="text-gray-500">Title</TableHead>
                  <TableHead className="text-gray-500">Category</TableHead>
                  <TableHead className="text-gray-500">Slug</TableHead>
                  <TableHead className="text-gray-500">Status</TableHead>
                  <TableHead className="text-gray-500">Order</TableHead>
                  <TableHead className="text-gray-500"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {docs.map((doc) => (
                  <TableRow key={doc.id} className="border-white/5">
                    <TableCell className="text-white font-medium">
                      <div className="flex items-center gap-2">
                        <span>{doc.icon || '📄'}</span>
                        {doc.title}
                      </div>
                    </TableCell>
                    <TableCell className="text-gray-300">{doc.category}</TableCell>
                    <TableCell className="text-gray-300 font-mono text-sm">{doc.slug}</TableCell>
                    <TableCell>
                      <span className={`px-2 py-0.5 rounded-full text-xs ${doc.isPublished ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'}`}>
                        {doc.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </TableCell>
                    <TableCell className="text-gray-300">{doc.order}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => openEditDialog(doc)} className="text-gray-400 hover:text-white">
                          <Settings className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleDelete(doc.id)} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </div>
  )
}

// Browsing Settings Manager for Admin
function BrowsingSettingsManager() {
  const [settings, setSettings] = useState<any>(null)
  const [siteFilters, setSiteFilters] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/browsing-settings')
      if (res.ok) {
        const data = await res.json()
        setSettings(data.settings)
        setSiteFilters(data.siteFilters || [])
      }
    } catch (error) {
      console.error('Failed to fetch browsing settings:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateSettings = async (key: string, value: any) => {
    if (!settings) return
    setSaving(true)
    try {
      const res = await fetch('/api/admin/browsing-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value })
      })
      if (res.ok) {
        const data = await res.json()
        setSettings(data.settings)
        toast.success('Settings updated')
      } else {
        toast.error('Failed to update settings')
      }
    } catch {
      toast.error('Failed to update settings')
    } finally {
      setSaving(false)
    }
  }

  const addSiteFilter = async (type: string, domain: string, reason?: string) => {
    try {
      const res = await fetch('/api/admin/browsing-filters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, domain, reason })
      })
      if (res.ok) {
        toast.success('Site filter added')
        fetchSettings()
      } else {
        const data = await res.json()
        toast.error(data.error || 'Failed to add filter')
      }
    } catch {
      toast.error('Failed to add filter')
    }
  }

  const deleteSiteFilter = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/browsing-filters?id=${id}`, { method: 'DELETE' })
      if (res.ok) {
        toast.success('Filter deleted')
        fetchSettings()
      }
    } catch {
      toast.error('Failed to delete filter')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Enable/Disable Browsing */}
      <div className="bg-white/[0.02] rounded-2xl border border-white/5 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-blue-400" />
              Smart Web Browsing
            </h3>
            <p className="text-gray-400 text-sm">Enable AI to search the internet for up-to-date information</p>
          </div>
          <button
            onClick={() => updateSettings('browsingEnabled', !settings?.browsingEnabled)}
            disabled={saving}
            className={`relative w-14 h-7 rounded-full transition-colors ${
              settings?.browsingEnabled ? 'bg-blue-600' : 'bg-gray-700'
            }`}
          >
            <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
              settings?.browsingEnabled ? 'translate-x-8' : ''
            }`} />
          </button>
        </div>

        {/* Search Mode */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div>
            <Label className="text-gray-400 text-sm mb-2 block">Default Search Mode</Label>
            <Select 
              value={settings?.defaultSearchMode || 'auto'} 
              onValueChange={(v) => updateSettings('defaultSearchMode', v)}
            >
              <SelectTrigger className="bg-white/5 border-white/10 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#12121a] border-white/10">
                <SelectItem value="auto" className="text-white">🤖 Auto (AI decides)</SelectItem>
                <SelectItem value="quick" className="text-white">⚡ Quick</SelectItem>
                <SelectItem value="deep" className="text-white">🧠 Deep</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-gray-400 text-sm mb-2 block">Quick Search Sources</Label>
            <Input
              type="number"
              value={settings?.quickSearchSources || 3}
              onChange={(e) => updateSettings('quickSearchSources', parseInt(e.target.value))}
              className="bg-white/5 border-white/10 text-white"
            />
          </div>
          <div>
            <Label className="text-gray-400 text-sm mb-2 block">Deep Search Sources</Label>
            <Input
              type="number"
              value={settings?.deepSearchSources || 10}
              onChange={(e) => updateSettings('deepSearchSources', parseInt(e.target.value))}
              className="bg-white/5 border-white/10 text-white"
            />
          </div>
        </div>

        {/* Performance Settings */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-gray-400 text-sm mb-2 block">Search Timeout (ms)</Label>
            <Input
              type="number"
              value={settings?.searchTimeout || 30000}
              onChange={(e) => updateSettings('searchTimeout', parseInt(e.target.value))}
              className="bg-white/5 border-white/10 text-white"
            />
          </div>
          <div>
            <Label className="text-gray-400 text-sm mb-2 block">Page Read Timeout (ms)</Label>
            <Input
              type="number"
              value={settings?.pageReadTimeout || 15000}
              onChange={(e) => updateSettings('pageReadTimeout', parseInt(e.target.value))}
              className="bg-white/5 border-white/10 text-white"
            />
          </div>
        </div>
      </div>

      {/* Site Filters */}
      <div className="bg-white/[0.02] rounded-2xl border border-white/5 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Site Filters</h3>
        <p className="text-gray-400 text-sm mb-4">Block or allow specific websites</p>
        
        {/* Add Filter Form */}
        <div className="flex gap-2 mb-4">
          <Select defaultValue="blacklist">
            <SelectTrigger className="bg-white/5 border-white/10 text-white w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#12121a] border-white/10">
              <SelectItem value="blacklist" className="text-white">🚫 Block</SelectItem>
              <SelectItem value="whitelist" className="text-white">✅ Allow</SelectItem>
            </SelectContent>
          </Select>
          <Input
            placeholder="example.com or *.example.com"
            className="flex-1 bg-white/5 border-white/10 text-white"
            id="filterDomain"
          />
          <Button
            onClick={() => {
              const type = (document.querySelector('[data-state]') as HTMLSelectElement)?.value || 'blacklist'
              const domain = (document.getElementById('filterDomain') as HTMLInputElement)?.value
              if (domain) {
                addSiteFilter(type, domain)
              }
            }}
            className="bg-gradient-to-r from-orange-500 to-rose-500 text-white"
          >
            Add
          </Button>
        </div>

        {/* Existing Filters */}
        {siteFilters.length > 0 && (
          <div className="space-y-2">
            {siteFilters.map((filter) => (
              <div key={filter.id} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-1 rounded text-xs ${filter.type === 'blacklist' ? 'bg-red-500/10 text-red-400' : 'bg-green-500/10 text-green-400'}`}>
                    {filter.type === 'blacklist' ? '🚫 Block' : '✅ Allow'}
                  </span>
                  <span className="text-white">{filter.domain}</span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteSiteFilter(filter.id)}
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Main App Component
function AppContent() {
  const { user, loading, refreshUser } = useAuth()
  const [showAuth, setShowAuth] = useState(false)
  const [serverError, setServerError] = useState(false)
  const [retrying, setRetrying] = useState(false)

  // Check server health - refresh data without page reload
  const checkServer = async () => {
    setRetrying(true)
    setServerError(false)
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000)
      
      const res = await fetch('/api/health', { signal: controller.signal })
      clearTimeout(timeoutId)
      
      if (res.ok) {
        // Server is back - refresh user data without page reload
        setServerError(false)
        refreshUser()
      } else {
        setServerError(true)
      }
    } catch {
      setServerError(true)
    } finally {
      setRetrying(false)
    }
  }

  // If loading takes too long, show error
  useEffect(() => {
    const timer = setTimeout(() => {
      if (loading) {
        setServerError(true)
      }
    }, 8000)
    return () => clearTimeout(timer)
  }, [loading])

  if (serverError && !user) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <AnimatedBackground />
        <div className="flex flex-col items-center gap-6 text-center px-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/25">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Server Unavailable</h2>
            <p className="text-gray-400 max-w-md">
              The server is starting up or temporarily unavailable. 
              This happens in sandbox environments where the server goes to sleep.
            </p>
          </div>
          <Button 
            onClick={checkServer}
            disabled={retrying}
            className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0 shadow-lg shadow-orange-500/25"
          >
            {retrying ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Connecting...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Retry Connection
              </>
            )}
          </Button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <AnimatedBackground />
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/25 animate-pulse">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <p className="text-gray-400">Connecting to server...</p>
        </div>
      </div>
    )
  }

  if (showAuth && !user) {
    return <AuthForm onSuccess={() => setShowAuth(false)} />
  }

  if (user) {
    return <Dashboard />
  }

  return <LandingPage onGetStarted={() => setShowAuth(true)} />
}

// Home Component
export default function Home() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
