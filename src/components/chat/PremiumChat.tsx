'use client'

import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { 
  MessageSquare, 
  Pencil, 
  Send, 
  Bot, 
  User, 
  Loader2, 
  Trash2,
  Sparkles,
  Copy,
  Check,
  Zap,
  X,
  Menu,
  ChevronDown,
  LayoutDashboard,
  Square,
  AlertTriangle,
  RefreshCw,
  Brain,
  Search,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Globe
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import hljs from 'highlight.js'
import 'highlight.js/styles/atom-one-dark.css'

// ============================================
// 🎨 DESIGN SYSTEM
// ============================================
const design = {
  colors: {
    bg: '#0f0f0f',
    surface: '#1a1a1a',
    surfaceHover: '#252525',
    border: '#2a2a2a',
    textPrimary: '#ffffff',
    textSecondary: '#a0a0a0',
    accent: '#7c3aed',
    success: '#22c55e',
    error: '#ef4444',
    warning: '#f59e0b',
    sidebar: '#090909',
  },
  sidebar: { width: '280px', widthMobile: '300px' },
}

// ============================================
// 💻 CODE BLOCK COMPONENT
// ============================================
const CodeBlock = memo(function CodeBlock({ code, language, inline = false }: { code: string; language?: string; inline?: boolean }) {
  const [copied, setCopied] = useState(false)
  const lines = code.split('\n')

  const { highlightedCode, detectedLanguage } = useMemo(() => {
    if (inline) return { highlightedCode: code, detectedLanguage: '' }
    try {
      if (language && hljs.getLanguage(language)) {
        return { highlightedCode: hljs.highlight(code, { language }).value, detectedLanguage: language }
      }
      const result = hljs.highlightAuto(code)
      return { highlightedCode: result.value, detectedLanguage: result.language || 'code' }
    } catch {
      return { highlightedCode: code, detectedLanguage: language || 'code' }
    }
  }, [code, language, inline])

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      const textArea = document.createElement('textarea')
      textArea.value = code
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [code])

  if (inline) {
    return <code className="px-1.5 py-0.5 rounded-md text-[13px] font-mono" style={{ background: '#161616', color: '#e879f9', fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace' }}>{code}</code>
  }

  return (
    <div className="my-3 rounded-xl overflow-hidden" style={{ background: '#282c34', border: `1px solid ${design.colors.border}` }}>
      <div className="flex items-center justify-between px-4 py-2.5" style={{ background: '#21252b', borderBottom: `1px solid ${design.colors.border}` }}>
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: '#ff5f57' }} />
            <div className="w-3 h-3 rounded-full" style={{ background: '#febc2e' }} />
            <div className="w-3 h-3 rounded-full" style={{ background: '#28c840' }} />
          </div>
          <span className="text-xs font-medium uppercase tracking-wider" style={{ color: design.colors.textSecondary }}>{detectedLanguage || language || 'code'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: design.colors.textSecondary }}>{lines.length} lines</span>
          <button onClick={handleCopy} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200" style={{ background: copied ? 'rgba(34, 197, 94, 0.15)' : design.colors.surface, color: copied ? design.colors.success : design.colors.textSecondary }}>
            {copied ? <><Check className="w-3.5 h-3.5" />Copied!</> : <><Copy className="w-3.5 h-3.5" />Copy</>}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <pre className="p-4 m-0" style={{ background: 'transparent' }}>
          <code className="hljs block text-[13px] leading-relaxed whitespace-pre font-mono" style={{ fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace' }} dangerouslySetInnerHTML={{ __html: highlightedCode }} />
        </pre>
      </div>
    </div>
  )
})

// ============================================
// 📝 MARKDOWN RENDERER
// ============================================
function renderContent(content: string) {
  if (!content) return null
  const parts = content.split(/(```[\s\S]*?```)/g)
  return parts.map((part, index) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const match = part.match(/```(\w*)\n?([\s\S]*?)```/)
      if (match) return <CodeBlock key={index} code={match[2].trim()} language={match[1] || undefined} />
    }
    if (part.includes('`') && !part.includes('```')) {
      const inlineParts = part.split(/(`[^`]+`)/g)
      return <span key={index}>{inlineParts.map((p, i) => p.startsWith('`') && p.endsWith('`') ? <CodeBlock key={i} code={p.slice(1, -1)} inline /> : processText(p, `${index}-${i}`))}</span>
    }
    return processText(part, index.toString())
  })
}

function processText(text: string, key: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|_[^_]+_)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={`${key}-${index}`} className="font-semibold" style={{ color: design.colors.textPrimary }}>{part.slice(2, -2)}</strong>
    if (part.startsWith('__') && part.endsWith('__')) return <strong key={`${key}-${index}`} className="font-semibold" style={{ color: design.colors.textPrimary }}>{part.slice(2, -2)}</strong>
    if (part.startsWith('*') && part.endsWith('*')) return <em key={`${key}-${index}`} className="italic">{part.slice(1, -1)}</em>
    if (part.startsWith('_') && part.endsWith('_')) return <em key={`${key}-${index}`} className="italic">{part.slice(1, -1)}</em>
    return part
  })
}

// ============================================
// 📋 TYPES
// ============================================
interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
  cost?: number
  tokens?: { promptTokens?: number; completionTokens?: number }
  isStreaming?: boolean
  isPartial?: boolean
  warning?: string
}

interface Conversation {
  id: string
  title: string
  totalMessages: number
  lastMessageAt: string | null
  createdAt: string
}

interface Model {
  id: string
  name: string
  displayName: string
  provider: string
  contextLength: number
  pricing: { input: number; output: number }
}

interface PremiumChatProps {
  models: Model[]
  balance: number
  onBalanceUpdate?: () => void
  onBackToDashboard?: () => void
}

const genId = () => `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

// ============================================
// 💬 MESSAGE COMPONENT
// ============================================
const ChatMessage = memo(function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === 'user'
  const isStreaming = message.isStreaming && !message.content
  const hasContent = message.content.length > 0

  return (
    <div id={`msg-${message.id}`} className="py-4 sm:py-5 px-3 sm:px-4 group transition-all duration-300" style={{ background: isUser ? 'transparent' : design.colors.surface }}>
      <div className="max-w-[800px] mx-auto flex gap-3 sm:gap-4">
        <div className="flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center"
          style={{ background: isUser ? `linear-gradient(135deg, ${design.colors.accent}, #a855f7)` : 'linear-gradient(135deg, #3b82f6, #06b6d4)', boxShadow: isUser ? '0 2px 8px rgba(124, 58, 237, 0.3)' : '0 2px 8px rgba(59, 130, 246, 0.3)' }}>
          {isUser ? <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" /> : <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />}
        </div>
        <div className="flex-1 min-w-0 space-y-1 sm:space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="font-medium text-xs sm:text-sm" style={{ color: design.colors.textPrimary }}>{isUser ? 'You' : 'Assistant'}</span>
            <span className="text-[10px] sm:text-xs" style={{ color: design.colors.textSecondary }}>{message.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
            {message.isPartial && (
              <span className="flex items-center gap-1 text-[10px] sm:text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(245, 158, 11, 0.1)', color: design.colors.warning }}>
                <AlertTriangle className="w-3 h-3" /> Partial
              </span>
            )}
          </div>
          
          {isStreaming ? (
            <div className="flex items-center gap-3">
              <div className="relative">
                <Brain className="w-5 h-5 animate-pulse" style={{ color: design.colors.accent }} />
                <div className="absolute inset-0 animate-ping opacity-30">
                  <Brain className="w-5 h-5" style={{ color: design.colors.accent }} />
                </div>
              </div>
              <span className="text-sm" style={{ color: design.colors.textSecondary }}>Thinking...</span>
            </div>
          ) : hasContent ? (
            <>
              <div className="text-[14px] sm:text-[15px] leading-[1.6] sm:leading-[1.75] whitespace-pre-wrap break-words" style={{ color: design.colors.textPrimary }}>
                {isUser ? message.content : renderContent(message.content)}
                {message.isStreaming && (
                  <Brain className="inline-block w-4 h-4 ml-1 animate-pulse align-middle" style={{ color: design.colors.accent }} />
                )}
              </div>
              {message.warning && (
                <div className="text-xs px-2 py-1 rounded-lg mt-2" style={{ background: 'rgba(245, 158, 11, 0.1)', color: design.colors.warning }}>
                  ⚠️ {message.warning}
                </div>
              )}
            </>
          ) : null}
          
          {!isUser && !message.isStreaming && message.cost !== undefined && (
            <div className="flex items-center gap-3 sm:gap-4 pt-1.5 sm:pt-2 text-[10px] sm:text-xs" style={{ color: design.colors.textSecondary }}>
              <span className="flex items-center gap-1 sm:gap-1.5">
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5" style={{ color: '#f59e0b' }} />
                {message.tokens?.promptTokens || 0} / {message.tokens?.completionTokens || 0} tokens
              </span>
              <span style={{ color: design.colors.success }}>${message.cost.toFixed(6)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
})

// ============================================
// 📂 SIDEBAR COMPONENT
// ============================================
const ChatSidebar = memo(function ChatSidebar({ conversations, activeConversationId, onSelectConversation, onNewChat, onDeleteConversation, isLoading, isOpen, onClose, isMobile }: {
  conversations: Conversation[]
  activeConversationId: string | null
  onSelectConversation: (id: string) => void
  onNewChat: () => void
  onDeleteConversation: (id: string) => void
  isLoading: boolean
  isOpen: boolean
  onClose: () => void
  isMobile: boolean
}) {
  const groupedConversations = useMemo(() => {
    const groups: { [key: string]: Conversation[] } = { 'Today': [], 'Yesterday': [], 'This Week': [], 'Older': [] }
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const yesterday = new Date(today.getTime() - 86400000)
    const weekAgo = new Date(today.getTime() - 604800000)
    conversations.forEach(conv => {
      const date = conv.lastMessageAt ? new Date(conv.lastMessageAt) : new Date(conv.createdAt)
      if (date >= today) groups['Today'].push(conv)
      else if (date >= yesterday) groups['Yesterday'].push(conv)
      else if (date >= weekAgo) groups['This Week'].push(conv)
      else groups['Older'].push(conv)
    })
    return groups
  }, [conversations])

  if (isMobile) {
    return (
      <>
        {isOpen && <div className="fixed inset-0 z-40 transition-opacity duration-300" style={{ background: 'rgba(0, 0, 0, 0.6)', backdropFilter: 'blur(4px)' }} onClick={onClose} />}
        <div className={cn("fixed inset-y-0 left-0 z-50 flex flex-col transition-transform duration-300 ease-out", isOpen ? "translate-x-0" : "-translate-x-full")}
          style={{ width: design.sidebar.widthMobile, background: design.colors.sidebar, boxShadow: '4px 0 24px rgba(0, 0, 0, 0.5)' }}>
          <SidebarContent conversations={conversations} activeConversationId={activeConversationId} onSelectConversation={onSelectConversation} onNewChat={onNewChat} onDeleteConversation={onDeleteConversation} isLoading={isLoading} onClose={onClose} groupedConversations={groupedConversations} showCloseButton={true} />
        </div>
      </>
    )
  }

  return (
    <div className="fixed top-0 left-0 h-screen flex flex-col z-30" style={{ width: design.sidebar.width, background: design.colors.sidebar, borderRight: `1px solid ${design.colors.border}`, boxShadow: '4px 0 24px rgba(0, 0, 0, 0.3)' }}>
      <SidebarContent conversations={conversations} activeConversationId={activeConversationId} onSelectConversation={onSelectConversation} onNewChat={onNewChat} onDeleteConversation={onDeleteConversation} isLoading={isLoading} onClose={() => {}} groupedConversations={groupedConversations} showCloseButton={false} />
    </div>
  )
})

const SidebarContent = memo(function SidebarContent({ conversations, activeConversationId, onSelectConversation, onNewChat, onDeleteConversation, isLoading, onClose, groupedConversations, showCloseButton }: {
  conversations: Conversation[]
  activeConversationId: string | null
  onSelectConversation: (id: string) => void
  onNewChat: () => void
  onDeleteConversation: (id: string) => void
  isLoading: boolean
  onClose: () => void
  groupedConversations: { [key: string]: Conversation[] }
  showCloseButton: boolean
}) {
  return (
    <>
      <div className="p-3 flex items-center gap-2 flex-shrink-0">
        <button onClick={() => { onNewChat(); onClose() }} className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl font-medium text-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]" style={{ background: `linear-gradient(135deg, ${design.colors.accent}, #a855f7)`, color: '#fff', boxShadow: '0 2px 8px rgba(124, 58, 237, 0.3)' }}>
          <Pencil className="w-4 h-4" />New chat
        </button>
        {showCloseButton && <button onClick={onClose} className="p-2.5 rounded-xl transition-all duration-200 hover:scale-105 active:scale-95" style={{ background: design.colors.surface, color: design.colors.textSecondary, border: `1px solid ${design.colors.border}` }}><X className="w-5 h-5" /></button>}
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4 scroll-smooth" style={{ scrollbarWidth: 'thin', scrollbarColor: `${design.colors.border} transparent` }}>
        {isLoading ? <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin" style={{ color: design.colors.accent }} /></div> : conversations.length === 0 ? (
          <div className="text-center py-12 px-4">
            <MessageSquare className="w-10 h-10 mx-auto mb-3" style={{ color: design.colors.border }} />
            <p className="text-sm" style={{ color: design.colors.textSecondary }}>No conversations</p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(groupedConversations).map(([group, convs]) => convs.length > 0 && (
              <div key={group}>
                <h3 className="text-[11px] font-medium uppercase tracking-wider px-3 py-2" style={{ color: design.colors.textSecondary, opacity: 0.7 }}>{group}</h3>
                <div className="space-y-0.5">
                  {convs.map((conv) => (
                    <div key={conv.id} className="group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-150" style={{ background: activeConversationId === conv.id ? design.colors.surface : 'transparent' }} onClick={() => { onSelectConversation(conv.id); onClose() }}>
                      <MessageSquare className="w-4 h-4 flex-shrink-0" style={{ color: design.colors.textSecondary }} />
                      <span className="flex-1 truncate text-sm font-medium" style={{ color: design.colors.textPrimary }}>{conv.title || 'New chat'}</span>
                      <button onClick={(e) => { e.stopPropagation(); onDeleteConversation(conv.id) }} className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg transition-opacity duration-150" style={{ background: design.colors.surface }}><Trash2 className="w-3.5 h-3.5" style={{ color: '#ef4444' }} /></button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
})

const ScrollToBottomButton = memo(function ScrollToBottomButton({ visible, onClick }: { visible: boolean; onClick: () => void }) {
  if (!visible) return null
  return (
    <button onClick={onClick} className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-2 rounded-full shadow-lg transition-all duration-300 hover:scale-105" style={{ background: design.colors.surface, border: `1px solid ${design.colors.border}`, color: design.colors.textPrimary, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)' }}>
      <ChevronDown className="w-4 h-4" />Scroll to bottom
    </button>
  )
})

// ============================================
// 🚀 MAIN CHAT COMPONENT - STREAMING VERSION
// ============================================
export default function PremiumChat({ models, balance, onBalanceUpdate, onBackToDashboard }: PremiumChatProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [conversationId, setConversationId] = useState<string | null>(null)
  const conversationIdRef = useRef<string | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [conversationsLoading, setConversationsLoading] = useState(true)
  const [selectedModel, setSelectedModel] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(true)
  const [showScrollButton, setShowScrollButton] = useState(false)
  const [inputFocused, setInputFocused] = useState(false)
  const [canAbort, setCanAbort] = useState(false)
  
  // Web Search state
  const [webSearchEnabled, setWebSearchEnabled] = useState(false)
  
  // Search state
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<{ messageId: string; index: number }[]>([])
  const [currentSearchIndex, setCurrentSearchIndex] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const isSubmittingRef = useRef(false)

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  useEffect(() => {
    if (!selectedModel && models.length > 0) setSelectedModel(models[0].id)
  }, [models, selectedModel])

  const fetchConversations = useCallback(async () => {
    setConversationsLoading(true)
    try {
      const res = await fetch('/api/conversations?limit=50')
      if (res.ok) {
        const data = await res.json()
        setConversations(data.conversations || [])
      }
    } catch (err) {
      console.error('Failed to fetch conversations:', err)
    } finally {
      setConversationsLoading(false)
    }
  }, [])

  useEffect(() => { fetchConversations() }, [fetchConversations])

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    setShowScrollButton(false)
  }, [])

  const handleScroll = useCallback(() => {
    const container = messagesContainerRef.current
    if (!container) return
    const { scrollTop, scrollHeight, clientHeight } = container
    setShowScrollButton(scrollHeight - scrollTop - clientHeight > 100)
  }, [])

  const loadConversation = useCallback(async (convId: string) => {
    try {
      setConversationId(convId)
      setMessages([])
      setError('')
      const res = await fetch(`/api/conversations/${convId}`)
      if (res.ok) {
        const data = await res.json()
        if (data.messages) {
          setMessages(data.messages.map((m: { id: string; role: string; content: string; createdAt?: string }) => ({
            id: m.id || genId(), role: m.role, content: m.content, timestamp: new Date(m.createdAt || Date.now())
          })))
          setTimeout(() => scrollToBottom(), 100)
        }
      }
    } catch (err) {
      console.error('Failed to load conversation:', err)
      toast.error('Failed to load conversation')
    }
  }, [scrollToBottom])

  const createNewConversation = useCallback(() => {
    setMessages([])
    setConversationId(null)
    setError('')
    inputRef.current?.focus()
  }, [])

  const deleteConversation = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/conversations/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setConversations(prev => prev.filter(c => c.id !== id))
        if (conversationId === id) createNewConversation()
        toast.success('Conversation deleted')
      }
    } catch {
      toast.error('Failed to delete conversation')
    }
  }, [conversationId, createNewConversation])

  // Abort streaming
  const abortStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
      setCanAbort(false)
      setLoading(false)
      isSubmittingRef.current = false
      toast.info('Generation stopped')
    }
  }, [])

  // ============================================
  // 🔍 SEARCH FUNCTIONALITY
  // ============================================
  const performSearch = useCallback((query: string) => {
    if (!query.trim()) {
      setSearchResults([])
      setCurrentSearchIndex(0)
      return
    }
    
    const lowerQuery = query.toLowerCase()
    const results: { messageId: string; index: number }[] = []
    
    messages.forEach((msg) => {
      const content = msg.content.toLowerCase()
      let searchPos = 0
      let index = 0
      while ((searchPos = content.indexOf(lowerQuery, searchPos)) !== -1) {
        results.push({ messageId: msg.id, index })
        searchPos += lowerQuery.length
        index++
      }
    })
    
    setSearchResults(results)
    setCurrentSearchIndex(0)
    
    // Scroll to first result
    if (results.length > 0) {
      scrollToMessage(results[0].messageId)
    }
  }, [messages])
  
  const scrollToMessage = useCallback((messageId: string) => {
    const element = document.getElementById(`msg-${messageId}`)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
      element.classList.add('ring-2', 'ring-purple-500/50')
      setTimeout(() => {
        element.classList.remove('ring-2', 'ring-purple-500/50')
      }, 2000)
    }
  }, [])
  
  const navigateSearch = useCallback((direction: 'next' | 'prev') => {
    if (searchResults.length === 0) return
    
    let newIndex = currentSearchIndex
    if (direction === 'next') {
      newIndex = (currentSearchIndex + 1) % searchResults.length
    } else {
      newIndex = (currentSearchIndex - 1 + searchResults.length) % searchResults.length
    }
    
    setCurrentSearchIndex(newIndex)
    scrollToMessage(searchResults[newIndex].messageId)
  }, [searchResults, currentSearchIndex, scrollToMessage])
  
  const openSearch = useCallback(() => {
    setSearchOpen(true)
    setTimeout(() => searchInputRef.current?.focus(), 100)
  }, [])
  
  const closeSearch = useCallback(() => {
    setSearchOpen(false)
    setSearchQuery('')
    setSearchResults([])
    setCurrentSearchIndex(0)
  }, [])
  
  // Keyboard shortcut for search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
        e.preventDefault()
        if (searchOpen) {
          closeSearch()
        } else {
          openSearch()
        }
      }
      
      if (searchOpen) {
        if (e.key === 'Escape') {
          closeSearch()
        } else if (e.key === 'Enter') {
          e.preventDefault()
          if (e.shiftKey) {
            navigateSearch('prev')
          } else {
            navigateSearch('next')
          }
        }
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [searchOpen, openSearch, closeSearch, navigateSearch])

  // ============================================
  // 📡 STREAMING CHAT - THE CORE
  // ============================================
  const sendMessage = useCallback(async () => {
    if (isSubmittingRef.current) return
    if (!input.trim() || loading) return
    if (!selectedModel) { setError('Please select a model'); return }
    if (balance <= 0) { setError('Insufficient balance'); return }

    isSubmittingRef.current = true
    const userMessageContent = input.trim()
    const userMessageId = genId()
    const assistantMessageId = 'stream-' + genId()

    // Add user message immediately
    setMessages(prev => [...prev, { 
      id: userMessageId, 
      role: 'user', 
      content: userMessageContent, 
      timestamp: new Date() 
    }])
    
    // Add streaming placeholder immediately
    setMessages(prev => [...prev, { 
      id: assistantMessageId, 
      role: 'assistant', 
      content: '', 
      timestamp: new Date(),
      isStreaming: true
    }])

    setInput('')
    setLoading(true)
    setError('')
    setCanAbort(true)
    
    setTimeout(() => scrollToBottom(), 50)

    // Track content outside try block for recovery
    let streamedContent = ''
    
    try {
      // Create AbortController
      abortControllerRef.current = new AbortController()
      
      // Build messages for context
      const currentMessages = messages
        .filter(m => !m.isStreaming)
        .map(m => ({ role: m.role, content: m.content }))

      // Make streaming request with retry
      let response: Response | null = null
      let lastError: Error | null = null
      
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              model: selectedModel,
              messages: [...currentMessages, { role: 'user', content: userMessageContent }],
              conversationId: conversationId || null,
              webSearch: webSearchEnabled
            }),
            signal: abortControllerRef.current.signal
          })
          
          if (response.ok || response.status === 401 || response.status === 402) {
            break // Success or client error (don't retry)
          }
          
          // Server error - retry
          lastError = new Error(`Server error: ${response.status}`)
          if (attempt < 3) {
            await new Promise(r => setTimeout(r, 1000 * attempt))
          }
        } catch (e) {
          lastError = e instanceof Error ? e : new Error('Network error')
          if (attempt < 3) {
            await new Promise(r => setTimeout(r, 1000 * attempt))
          }
        }
      }

      if (!response || !response.ok) {
        throw lastError || new Error('Failed to connect')
      }

      if (!response.body) {
        throw new Error('No response body')
      }

      // Stream reader
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let lastHeartbeat = Date.now()

      while (true) {
        const { done, value } = await reader.read()
        
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.trim()) continue
          
          // Skip heartbeats
          if (line.startsWith(':')) {
            lastHeartbeat = Date.now()
            continue
          }

          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            try {
              const parsed = JSON.parse(data)
              
              switch (parsed.type) {
                case 'status':
                  // Status update (connecting, streaming)
                  console.log('[Chat] Status:', parsed.status)
                  if (parsed.conversationId) {
                    conversationIdRef.current = parsed.conversationId
                    setConversationId(parsed.conversationId)
                  }
                  break
                  
                case 'token':
                  // New token arrived
                  streamedContent = parsed.fullContent || streamedContent + parsed.content
                  setMessages(prev => prev.map(m => 
                    m.id === assistantMessageId 
                      ? { ...m, content: streamedContent, isStreaming: true }
                      : m
                  ))
                  // Auto scroll
                  messagesEndRef.current?.scrollIntoView({ behavior: 'instant' })
                  break
                  
                case 'done':
                  // Streaming complete
                  streamedContent = parsed.content || streamedContent
                  setMessages(prev => prev.map(m => 
                    m.id === assistantMessageId 
                      ? { 
                          ...m, 
                          id: m.id.replace('stream-', 'msg-'),
                          content: streamedContent, 
                          isStreaming: false,
                          cost: parsed.cost,
                          tokens: parsed.tokens
                        }
                      : m
                  ))
                  break
                  
                case 'partial':
                  // Partial response (connection lost)
                  streamedContent = parsed.content || streamedContent
                  setMessages(prev => prev.map(m => 
                    m.id === assistantMessageId 
                      ? { 
                          ...m, 
                          content: streamedContent, 
                          isStreaming: false,
                          isPartial: true,
                          warning: parsed.warning
                        }
                      : m
                  ))
                  break
                  
                case 'error':
                  throw new Error(parsed.error || 'Unknown error')
              }
            } catch (parseError) {
              // Skip invalid JSON (might be heartbeat)
              if (!data.includes('heartbeat')) {
                console.warn('[Chat] Parse error:', parseError)
              }
            }
          }
        }
      }

      // Refresh conversations and balance
      fetchConversations()
      onBalanceUpdate?.()

    } catch (err) {
      // Check if aborted by user
      if (err instanceof Error && err.name === 'AbortError') {
        setMessages(prev => prev.map(m => 
          m.id === assistantMessageId 
            ? { ...m, isStreaming: false }
            : m
        ))
      } else {
        // Network/Server error - try to recover the response
        // Use the streamed content that was tracked
        const partialContent = streamedContent
        
        // Wait for server to finish processing
        await new Promise(resolve => setTimeout(resolve, 3000))
        
        // Try to get the conversation and recover the response
        let recovered = false
        let targetConvId = conversationIdRef.current
        
        // If no conversationId, get the most recent one
        if (!targetConvId) {
          try {
            const convRes = await fetch('/api/conversations')
            if (convRes.ok) {
              const convData = await convRes.json()
              if (convData.conversations && convData.conversations.length > 0) {
                targetConvId = convData.conversations[0].id
                conversationIdRef.current = targetConvId
                setConversationId(targetConvId)
              }
            }
          } catch {
            // Silent fail
          }
        }
        
        // Fetch the conversation messages
        if (targetConvId) {
          try {
            const msgRes = await fetch(`/api/conversations/${targetConvId}`)
            if (msgRes.ok) {
              const msgData = await msgRes.json()
              if (msgData.messages && msgData.messages.length > 0) {
                // Get the last assistant message
                const lastAssistant = [...msgData.messages].reverse().find((m: { role: string }) => m.role === 'assistant')
                if (lastAssistant) {
                  // Get only the remaining content (after partial)
                  const fullContent = lastAssistant.content
                  const remainingContent = fullContent.startsWith(partialContent) 
                    ? fullContent.slice(partialContent.length).trim()
                    : fullContent
                  
                  // If there's remaining content to show
                  if (remainingContent) {
                    const words = remainingContent.split(' ')
                    let currentContent = partialContent
                    
                    for (let i = 0; i < words.length; i++) {
                      currentContent += (currentContent ? ' ' : '') + words[i]
                      setMessages(prev => prev.map(m => 
                        m.id === assistantMessageId 
                          ? { ...m, content: currentContent, isStreaming: i < words.length - 1 }
                          : m
                      ))
                      messagesEndRef.current?.scrollIntoView({ behavior: 'instant' })
                      await new Promise(r => setTimeout(r, words.length > 100 ? 10 : 15))
                    }
                  }
                  
                  // Mark as complete
                  setMessages(prev => prev.map(m => 
                    m.id === assistantMessageId 
                      ? { ...m, content: fullContent, isStreaming: false }
                      : m
                  ))
                  
                  recovered = true
                  toast.success('تم استرداد الرد!')
                  
                  // Refresh data
                  fetchConversations()
                  onBalanceUpdate?.()
                }
              }
            }
          } catch {
            // Silent fail
          }
        }
        
        // If recovery failed, keep partial content
        if (!recovered && partialContent) {
          // Keep what we have
          setMessages(prev => prev.map(m => 
            m.id === assistantMessageId 
              ? { ...m, content: partialContent, isStreaming: false }
              : m
          ))
        } else if (!recovered && !partialContent) {
          // No content at all, remove placeholder
          setMessages(prev => prev.filter(m => m.id !== assistantMessageId))
        }
      }
    } finally {
      setLoading(false)
      setCanAbort(false)
      isSubmittingRef.current = false
      abortControllerRef.current = null
      setTimeout(() => scrollToBottom(), 100)
    }
  }, [input, loading, selectedModel, balance, conversationId, messages, onBalanceUpdate, fetchConversations, scrollToBottom, webSearchEnabled])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }, [sendMessage])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    const textarea = e.target
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`
  }, [])

  return (
    <div className="h-screen w-full flex" style={{ background: design.colors.bg }}>
      <ChatSidebar conversations={conversations} activeConversationId={conversationId} onSelectConversation={loadConversation} onNewChat={createNewConversation} onDeleteConversation={deleteConversation} isLoading={conversationsLoading} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} isMobile={isMobile} />
      <div className="flex-1 flex flex-col h-screen relative" style={{ marginLeft: isMobile ? 0 : design.sidebar.width, transition: 'margin-left 0.3s ease' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-3 flex-shrink-0 gap-2" style={{ background: design.colors.bg, borderBottom: `1px solid ${design.colors.border}` }}>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 sm:p-2.5 rounded-xl transition-all duration-200 active:scale-95 touch-manipulation" style={{ color: design.colors.textSecondary, background: design.colors.surface }}><Menu className="w-5 h-5" /></button>
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger className="h-9 sm:h-10 rounded-xl border-0 text-sm font-medium flex-1 sm:flex-none sm:w-48 md:w-56" style={{ background: design.colors.surface, color: design.colors.textPrimary }}>
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent className="max-h-[60vh]" style={{ background: design.colors.surface, border: `1px solid ${design.colors.border}`, borderRadius: '12px' }}>
                {models.map((model) => (
                  <SelectItem key={model.id} value={model.id} className="rounded-lg" style={{ color: design.colors.textPrimary }}>
                    <div className="flex flex-col items-start py-0.5">
                      <span className="font-medium">{model.displayName}</span>
                      <span className="text-xs" style={{ color: design.colors.textSecondary }}>{model.provider}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Web Search Button */}
            <button 
              onClick={() => setWebSearchEnabled(!webSearchEnabled)} 
              className={`p-1.5 sm:p-2 rounded-lg sm:rounded-xl transition-all duration-200 active:scale-95 touch-manipulation ${webSearchEnabled ? 'ring-2 ring-green-500/50' : ''}`}
              style={{ 
                background: webSearchEnabled ? 'rgba(34, 197, 94, 0.2)' : design.colors.surface, 
                color: webSearchEnabled ? design.colors.success : design.colors.textSecondary, 
                border: `1px solid ${webSearchEnabled ? 'rgba(34, 197, 94, 0.3)' : design.colors.border}` 
              }}
              title={webSearchEnabled ? 'Web Search enabled - Click to disable' : 'Enable Web Search'}
            >
              <Globe className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            {/* Search Button */}
            {messages.length > 0 && (
              <button 
                onClick={openSearch} 
                className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl transition-all duration-200 active:scale-95 touch-manipulation" 
                style={{ background: design.colors.surface, color: design.colors.textSecondary, border: `1px solid ${design.colors.border}` }}
                title="Search in chat (Ctrl+F)"
              >
                <Search className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}
            <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-medium" style={{ background: balance > 0 ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: balance > 0 ? design.colors.success : '#ef4444', border: `1px solid ${balance > 0 ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)'}` }}>
              <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="hidden xs:inline">${balance.toFixed(2)}</span>
            </div>
            {onBackToDashboard && (
              <button onClick={onBackToDashboard} className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm font-medium transition-all duration-200 active:scale-95 touch-manipulation" style={{ background: design.colors.surface, color: design.colors.textSecondary, border: `1px solid ${design.colors.border}` }}>
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden sm:inline">Dashboard</span>
              </button>
            )}
          </div>
        </div>

        {/* Search Dialog */}
        {searchOpen && (
          <div 
            className="absolute top-14 right-3 sm:right-4 z-50 animate-in fade-in slide-in-from-top-2 duration-200"
            style={{ 
              background: design.colors.surface, 
              border: `1px solid ${design.colors.border}`,
              borderRadius: '12px',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
              width: '320px',
              maxWidth: 'calc(100vw - 24px)'
            }}
          >
            <div className="p-3">
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: design.colors.bg, border: `1px solid ${design.colors.border}` }}>
                  <Search className="w-4 h-4" style={{ color: design.colors.textSecondary }} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      performSearch(e.target.value)
                    }}
                    placeholder="Search in chat..."
                    className="flex-1 bg-transparent outline-none text-sm"
                    style={{ color: design.colors.textPrimary }}
                  />
                  {searchQuery && (
                    <button 
                      onClick={() => {
                        setSearchQuery('')
                        setSearchResults([])
                        setCurrentSearchIndex(0)
                      }}
                      className="p-0.5 rounded hover:bg-white/10"
                    >
                      <X className="w-3 h-3" style={{ color: design.colors.textSecondary }} />
                    </button>
                  )}
                </div>
                <button 
                  onClick={closeSearch}
                  className="p-2 rounded-lg transition-colors hover:bg-white/5"
                  style={{ color: design.colors.textSecondary }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              
              {searchQuery && (
                <div className="flex items-center justify-between mt-2 pt-2" style={{ borderTop: `1px solid ${design.colors.border}` }}>
                  <span className="text-xs" style={{ color: design.colors.textSecondary }}>
                    {searchResults.length > 0 
                      ? `${currentSearchIndex + 1} of ${searchResults.length} results`
                      : 'No results found'
                    }
                  </span>
                  {searchResults.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => navigateSearch('prev')}
                        className="p-1.5 rounded-lg transition-colors hover:bg-white/10"
                        style={{ color: design.colors.textSecondary }}
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => navigateSearch('next')}
                        className="p-1.5 rounded-lg transition-colors hover:bg-white/10"
                        style={{ color: design.colors.textSecondary }}
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
              
              <div className="mt-2 text-[10px]" style={{ color: design.colors.textSecondary, opacity: 0.6 }}>
                Press Enter to navigate, Escape to close
              </div>
            </div>
          </div>
        )}

        {/* Messages */}
        <div ref={messagesContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto relative scroll-smooth" style={{ scrollbarWidth: 'thin', scrollbarColor: `${design.colors.border} transparent` }}>
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-4 sm:px-6">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center mb-4 sm:mb-6" style={{ background: `linear-gradient(135deg, ${design.colors.accent}, #a855f7)`, boxShadow: '0 4px 20px rgba(124, 58, 237, 0.3)' }}>
                <Sparkles className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold mb-2 sm:mb-3" style={{ color: design.colors.textPrimary }}>How can I help you today?</h2>
              <p className="text-sm sm:text-base max-w-md mb-6 sm:mb-8 leading-relaxed px-2" style={{ color: design.colors.textSecondary }}>Select a model and start chatting. I can help with writing, coding, analysis, and more.</p>
              {models.length === 0 && <div className="px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm" style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.2)' }}>No models available</div>}
            </div>
          ) : (
            <div>
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              {error && (
                <div className="mx-3 sm:mx-4 my-3 sm:my-4 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-sm max-w-[800px] ml-auto mr-auto flex items-center gap-2" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                  <AlertTriangle className="w-4 h-4" />
                  {error}
                  <button onClick={sendMessage} className="ml-auto p-1.5 rounded-lg hover:bg-white/10">
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
          <ScrollToBottomButton visible={showScrollButton} onClick={scrollToBottom} />
        </div>

        {/* Input */}
        <div className="flex-shrink-0 p-3 sm:p-4" style={{ background: design.colors.bg, borderTop: `1px solid ${design.colors.border}` }}>
          <div className="max-w-[800px] mx-auto">
            <div className="flex items-end gap-2 sm:gap-3 p-2 sm:p-3 rounded-2xl transition-all duration-200" style={{ background: design.colors.surface, border: `2px solid ${inputFocused ? design.colors.accent : design.colors.border}`, boxShadow: inputFocused ? `0 0 0 3px rgba(124, 58, 237, 0.1)` : 'none' }}>
              <textarea 
                ref={inputRef} 
                value={input} 
                onChange={handleInputChange} 
                onKeyDown={handleKeyDown} 
                onFocus={() => setInputFocused(true)} 
                onBlur={() => setInputFocused(false)} 
                placeholder="Type your message..." 
                disabled={loading && !canAbort} 
                rows={1} 
                className="flex-1 bg-transparent resize-none outline-none text-sm sm:text-base py-2" 
                style={{ color: design.colors.textPrimary, maxHeight: '200px' }} 
              />
              {canAbort ? (
                <button 
                  onClick={abortStreaming} 
                  className="flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 touch-manipulation" 
                  style={{ background: design.colors.error, color: '#fff', boxShadow: '0 2px 8px rgba(239, 68, 68, 0.3)' }}
                >
                  <Square className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              ) : (
                <button 
                  onClick={sendMessage} 
                  disabled={!input.trim() || loading} 
                  className="flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95 touch-manipulation" 
                  style={{ background: input.trim() ? `linear-gradient(135deg, ${design.colors.accent}, #a855f7)` : design.colors.surface, color: '#fff', boxShadow: input.trim() ? '0 2px 8px rgba(124, 58, 237, 0.3)' : 'none' }}
                >
                  {loading ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> : <Send className="w-4 h-4 sm:w-5 sm:h-5" />}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
