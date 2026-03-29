'use client'

import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react'
import { Button } from '@/components/ui/button'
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
  ChevronRight,
  Square,
  Zap,
  X,
  Menu
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// ============================================
// 🎨 PREMIUM DESIGN SYSTEM - v3.0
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
    accentHover: '#8b5cf6',
    success: '#22c55e',
    sidebar: '#090909',
    code: {
      bg: '#161616',
      header: '#1e1e1e',
      text: '#e5e5e5',
    }
  },
  sidebar: {
    width: '260px',
    widthMobile: '280px'
  },
  transition: 'all 0.2s ease',
  shadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
  shadowSidebar: '4px 0 12px rgba(0, 0, 0, 0.3)'
}

// ============================================
// 💻 CODE BLOCK COMPONENT
// ============================================
const CodeBlock = memo(function CodeBlock({
  code,
  language,
  inline = false
}: {
  code: string
  language?: string
  inline?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const lines = code.split('\n')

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
    return (
      <code className="px-1.5 py-0.5 rounded-md text-[13px] font-mono"
        style={{ 
          background: design.colors.code.bg, 
          color: '#e879f9',
          fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace'
        }}>
        {code}
      </code>
    )
  }

  return (
    <div className="my-3 rounded-xl overflow-hidden" 
      style={{ background: design.colors.code.bg, border: `1px solid ${design.colors.border}` }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5"
        style={{ background: design.colors.code.header, borderBottom: `1px solid ${design.colors.border}` }}>
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: '#ff5f57' }} />
            <div className="w-3 h-3 rounded-full" style={{ background: '#febc2e' }} />
            <div className="w-3 h-3 rounded-full" style={{ background: '#28c840' }} />
          </div>
          <span className="text-xs font-medium uppercase tracking-wider" 
            style={{ color: design.colors.textSecondary }}>
            {language || 'code'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: design.colors.textSecondary }}>
            {lines.length} lines
          </span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200"
            style={{
              background: copied ? 'rgba(34, 197, 94, 0.15)' : design.colors.surface,
              color: copied ? design.colors.success : design.colors.textSecondary,
              transition: design.transition
            }}>
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <pre className="p-4 m-0" style={{ background: 'transparent' }}>
          <code className="block text-[13px] leading-relaxed whitespace-pre font-mono"
            style={{ color: design.colors.code.text, fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace' }}>
            {code}
          </code>
        </pre>
      </div>
    </div>
  )
})

// ============================================
// 📝 MARKDOWN RENDERER
// ============================================
function renderContent(content: string) {
  const parts = content.split(/(```[\s\S]*?```)/g)
  
  return parts.map((part, index) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const match = part.match(/```(\w*)\n?([\s\S]*?)```/)
      if (match) {
        return <CodeBlock key={index} code={match[2].trim()} language={match[1] || undefined} />
      }
    }
    
    if (part.includes('`') && !part.includes('```')) {
      const inlineParts = part.split(/(`[^`]+`)/g)
      return (
        <span key={index}>
          {inlineParts.map((p, i) => {
            if (p.startsWith('`') && p.endsWith('`')) {
              return <CodeBlock key={i} code={p.slice(1, -1)} inline />
            }
            return processText(p, `${index}-${i}`)
          })}
        </span>
      )
    }
    
    return processText(part, index.toString())
  })
}

function processText(text: string, key: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|_[^_]+_)/g)
  
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={`${key}-${index}`} className="font-semibold" style={{ color: design.colors.textPrimary }}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('__') && part.endsWith('__')) {
      return <strong key={`${key}-${index}`} className="font-semibold" style={{ color: design.colors.textPrimary }}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={`${key}-${index}`} className="italic">{part.slice(1, -1)}</em>
    }
    if (part.startsWith('_') && part.endsWith('_')) {
      return <em key={`${key}-${index}`} className="italic">{part.slice(1, -1)}</em>
    }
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
  tokens?: {
    promptTokens?: number
    completionTokens?: number
  }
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
  pricing: {
    input: number
    output: number
  }
}

interface ModernChatProps {
  models: Model[]
  balance: number
  onBalanceUpdate?: () => void
}

const genId = () => `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

// ============================================
// 💬 MESSAGE COMPONENT
// ============================================
const ChatMessage = memo(function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === 'user'
  
  return (
    <div className="py-5 px-4 group" style={{ background: isUser ? 'transparent' : design.colors.surface }}>
      <div className="max-w-[768px] mx-auto flex gap-4">
        {/* Avatar */}
        <div 
          className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ 
            background: isUser 
              ? `linear-gradient(135deg, ${design.colors.accent}, #a855f7)`
              : 'linear-gradient(135deg, #3b82f6, #06b6d4)',
            boxShadow: isUser 
              ? '0 2px 8px rgba(124, 58, 237, 0.3)'
              : '0 2px 8px rgba(59, 130, 246, 0.3)'
          }}>
          {isUser ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-white" />}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm" style={{ color: design.colors.textPrimary }}>
              {isUser ? 'You' : 'Assistant'}
            </span>
            <span className="text-xs" style={{ color: design.colors.textSecondary }}>
              {message.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          
          <div 
            className="text-[15px] leading-[1.75] whitespace-pre-wrap break-words"
            style={{ color: design.colors.textPrimary }}>
            {isUser ? message.content : renderContent(message.content)}
          </div>

          {!isUser && message.cost !== undefined && (
            <div className="flex items-center gap-4 pt-2 text-xs" style={{ color: design.colors.textSecondary }}>
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" style={{ color: '#f59e0b' }} />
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
// 📂 FIXED SIDEBAR COMPONENT
// ============================================
const ChatSidebar = memo(function ChatSidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  isLoading,
  isOpen,
  onClose,
  isMobile
}: {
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
    const groups: { [key: string]: Conversation[] } = {
      'Today': [],
      'Yesterday': [],
      'This Week': [],
      'Older': []
    }
    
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

  // Mobile: Drawer with overlay
  if (isMobile) {
    return (
      <>
        {/* Mobile Overlay */}
        {isOpen && (
          <div 
            className="fixed inset-0 z-40"
            style={{ background: 'rgba(0, 0, 0, 0.6)', backdropFilter: 'blur(4px)' }}
            onClick={onClose}
          />
        )}
        
        {/* Mobile Sidebar */}
        <div 
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex flex-col transition-transform duration-300",
            isOpen ? "translate-x-0" : "-translate-x-full"
          )}
          style={{ 
            width: design.sidebar.widthMobile,
            background: design.colors.sidebar,
            boxShadow: design.shadowSidebar
          }}>
          <SidebarContent 
            conversations={conversations}
            activeConversationId={activeConversationId}
            onSelectConversation={onSelectConversation}
            onNewChat={onNewChat}
            onDeleteConversation={onDeleteConversation}
            isLoading={isLoading}
            onClose={onClose}
            groupedConversations={groupedConversations}
            showCloseButton={true}
          />
        </div>
      </>
    )
  }

  // Desktop: Fixed Sidebar (always visible)
  return (
    <div 
      className="fixed top-0 left-0 h-screen flex flex-col z-30"
      style={{ 
        width: design.sidebar.width,
        background: design.colors.sidebar,
        borderRight: `1px solid ${design.colors.border}`,
        boxShadow: design.shadowSidebar
      }}>
      <SidebarContent 
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={onSelectConversation}
        onNewChat={onNewChat}
        onDeleteConversation={onDeleteConversation}
        isLoading={isLoading}
        onClose={() => {}}
        groupedConversations={groupedConversations}
        showCloseButton={false}
      />
    </div>
  )
})

// ============================================
// 📋 SIDEBAR CONTENT (Shared between mobile/desktop)
// ============================================
const SidebarContent = memo(function SidebarContent({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  isLoading,
  onClose,
  groupedConversations,
  showCloseButton
}: {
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
      {/* Header */}
      <div className="p-3 flex items-center gap-2">
        <button
          onClick={() => { onNewChat(); onClose() }}
          className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl font-medium text-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          style={{ 
            background: `linear-gradient(135deg, ${design.colors.accent}, #a855f7)`,
            color: '#fff',
            boxShadow: '0 2px 8px rgba(124, 58, 237, 0.3)'
          }}>
          <Pencil className="w-4 h-4" />
          New chat
        </button>
        {showCloseButton && (
          <button
            onClick={onClose}
            className="p-2.5 rounded-xl transition-all duration-200 hover:scale-105 active:scale-95"
            style={{ 
              background: design.colors.surface,
              color: design.colors.textSecondary,
              border: `1px solid ${design.colors.border}`
            }}>
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Conversations List - Independent Scroll */}
      <div 
        className="flex-1 overflow-y-auto px-2 pb-4"
        style={{ 
          scrollbarWidth: 'thin',
          scrollbarColor: `${design.colors.border} transparent`
        }}>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: design.colors.accent }} />
          </div>
        ) : conversations.length === 0 ? (
          <div className="text-center py-12 px-4">
            <MessageSquare className="w-10 h-10 mx-auto mb-3" style={{ color: design.colors.border }} />
            <p className="text-sm" style={{ color: design.colors.textSecondary }}>No conversations</p>
            <p className="text-xs mt-1" style={{ color: design.colors.textSecondary, opacity: 0.6 }}>Start a new chat</p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(groupedConversations).map(([group, convs]) => 
              convs.length > 0 && (
                <div key={group}>
                  <h3 className="text-[11px] font-medium uppercase tracking-wider px-3 py-2"
                    style={{ color: design.colors.textSecondary, opacity: 0.7 }}>
                    {group}
                  </h3>
                  <div className="space-y-0.5">
                    {convs.map((conv) => (
                      <div
                        key={conv.id}
                        className="group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-150"
                        style={{
                          background: activeConversationId === conv.id ? design.colors.surface : 'transparent',
                        }}
                        onClick={() => { onSelectConversation(conv.id); onClose() }}
                        onMouseEnter={(e) => {
                          if (activeConversationId !== conv.id) {
                            e.currentTarget.style.background = design.colors.surfaceHover
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (activeConversationId !== conv.id) {
                            e.currentTarget.style.background = 'transparent'
                          }
                        }}>
                        <MessageSquare className="w-4 h-4 flex-shrink-0" style={{ color: design.colors.textSecondary }} />
                        <span className="flex-1 truncate text-sm font-medium" style={{ color: design.colors.textPrimary }}>
                          {conv.title || 'New chat'}
                        </span>
                        <button
                          onClick={(e) => { e.stopPropagation(); onDeleteConversation(conv.id) }}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg transition-opacity duration-150"
                          style={{ background: design.colors.surface }}>
                          <Trash2 className="w-3.5 h-3.5" style={{ color: '#ef4444' }} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </>
  )
})

// ============================================
// 🚀 MAIN CHAT COMPONENT
// ============================================
export default function ModernChat({ models, balance, onBalanceUpdate }: ModernChatProps) {
  // State
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [totalCost, setTotalCost] = useState(0)
  
  // Conversation state
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [conversationsLoading, setConversationsLoading] = useState(true)
  
  // UI State
  const [selectedModel, setSelectedModel] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [inputFocused, setInputFocused] = useState(false)
  const [isMobile, setIsMobile] = useState(true)
  
  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const isSubmittingRef = useRef(false)

  // Check screen size
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024)
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Initialize selected model
  useEffect(() => {
    if (!selectedModel && models.length > 0) {
      setSelectedModel(models[0].id)
    }
  }, [models, selectedModel])

  // Fetch conversations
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

  useEffect(() => {
    fetchConversations()
  }, [fetchConversations])

  // Load conversation
  const loadConversation = useCallback(async (convId: string) => {
    try {
      setConversationId(convId)
      setMessages([])
      setTotalCost(0)
      setError('')
      
      const res = await fetch(`/api/conversations/${convId}`)
      if (res.ok) {
        const data = await res.json()
        if (data.messages) {
          setMessages(data.messages.map((m: { role: string; content: string; createdAt?: string }) => ({
            id: genId(),
            role: m.role,
            content: m.content,
            timestamp: new Date(m.createdAt || Date.now())
          })))
          setTimeout(() => scrollToBottom(), 100)
        }
      }
    } catch (err) {
      console.error('Failed to load conversation:', err)
      toast.error('Failed to load conversation')
    }
  }, [])

  // Create new conversation
  const createNewConversation = useCallback(() => {
    setMessages([])
    setConversationId(null)
    setTotalCost(0)
    setError('')
    inputRef.current?.focus()
  }, [])

  // Delete conversation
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

  // Scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  // Send message
  const sendMessage = useCallback(async () => {
    if (isSubmittingRef.current) return
    if (!input.trim() || loading) return
    
    if (!selectedModel) {
      setError('Please select a model')
      return
    }
    
    if (balance <= 0) {
      setError('Insufficient balance')
      return
    }

    isSubmittingRef.current = true
    const userMessageContent = input.trim()

    const userMessage: Message = {
      id: genId(),
      role: 'user',
      content: userMessageContent,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)
    setError('')

    const assistantMessageId = genId()
    setMessages(prev => [...prev, {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date()
    }])

    try {
      const cleanMessages = messages
        .filter(m => m.content && m.content.trim())
        .map(m => ({ role: m.role, content: m.content }))

      const res = await fetch('/api/chat-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          messages: [...cleanMessages, { role: 'user', content: userMessageContent }],
          ...(conversationId ? { conversationId } : {})
        })
      })

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Server error' }))
        throw new Error(errorData.error || 'Failed to get response')
      }

      const reader = res.body?.getReader()
      if (!reader) throw new Error('No data')

      const decoder = new TextDecoder()
      let buffer = ''
      let totalCost = 0
      let tokens = { promptTokens: 0, completionTokens: 0 }

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            try {
              const parsed = JSON.parse(data)
              
              if (parsed.type === 'conversationId') {
                if (!conversationId) setConversationId(parsed.conversationId)
              } else if (parsed.type === 'content') {
                setMessages(prev => prev.map(m => 
                  m.id === assistantMessageId 
                    ? { ...m, content: m.content + parsed.content }
                    : m
                ))
              } else if (parsed.type === 'done') {
                totalCost = parsed.cost || 0
                tokens = parsed.usage || tokens
              } else if (parsed.type === 'error') {
                throw new Error(parsed.error)
              }
            } catch (e) {
              if (!(e instanceof SyntaxError)) throw e
            }
          }
        }
      }

      setMessages(prev => prev.map(m => 
        m.id === assistantMessageId 
          ? { ...m, cost: totalCost, tokens }
          : m
      ))

      if (totalCost) setTotalCost(prev => prev + totalCost)
      setTimeout(() => fetchConversations(), 300)
      onBalanceUpdate?.()

    } catch (err) {
      console.error('Chat error:', err)
      setError(err instanceof Error ? err.message : 'An error occurred')
      setMessages(prev => prev.filter(m => m.id !== assistantMessageId))
    } finally {
      setLoading(false)
      isSubmittingRef.current = false
    }
  }, [input, loading, selectedModel, balance, messages, conversationId, onBalanceUpdate, fetchConversations])

  // Handle key down
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }, [sendMessage])

  return (
    <div className="h-screen w-full flex" style={{ background: design.colors.bg }}>
      {/* Fixed Sidebar */}
      <ChatSidebar
        conversations={conversations}
        activeConversationId={conversationId}
        onSelectConversation={loadConversation}
        onNewChat={createNewConversation}
        onDeleteConversation={deleteConversation}
        isLoading={conversationsLoading}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isMobile={isMobile}
      />

      {/* Main Chat Area - with margin-left on desktop */}
      <div 
        className="flex-1 flex flex-col h-screen"
        style={{ 
          marginLeft: isMobile ? 0 : design.sidebar.width,
          transition: 'margin-left 0.3s ease'
        }}>
        
        {/* Header */}
        <div 
          className="flex items-center justify-between px-4 py-3 flex-shrink-0"
          style={{ 
            background: design.colors.bg,
            borderBottom: `1px solid ${design.colors.border}`
          }}>
          <div className="flex items-center gap-3">
            {/* Mobile Menu Button */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2.5 rounded-xl transition-all duration-200 hover:scale-105 active:scale-95"
              style={{ 
                color: design.colors.textSecondary,
                background: design.colors.surface
              }}>
              <Menu className="w-5 h-5" />
            </button>

            {/* Model Selector */}
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger 
                className="w-52 h-9 rounded-xl border-0 text-sm font-medium"
                style={{ 
                  background: design.colors.surface,
                  color: design.colors.textPrimary
                }}>
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent 
                style={{ 
                  background: design.colors.surface,
                  border: `1px solid ${design.colors.border}`,
                  borderRadius: '12px'
                }}>
                {models.map((model) => (
                  <SelectItem 
                    key={model.id} 
                    value={model.id}
                    className="rounded-lg"
                    style={{ color: design.colors.textPrimary }}>
                    <div className="flex flex-col items-start py-0.5">
                      <span className="font-medium">{model.displayName}</span>
                      <span className="text-xs" style={{ color: design.colors.textSecondary }}>{model.provider}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Balance */}
          <div 
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium"
            style={{ 
              background: balance > 0 ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
              color: balance > 0 ? design.colors.success : '#ef4444',
              border: `1px solid ${balance > 0 ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`
            }}>
            <Zap className="w-3.5 h-3.5" />
            ${balance.toFixed(2)}
          </div>
        </div>

        {/* Messages Container - Independent Scroll */}
        <div 
          className="flex-1 overflow-y-auto"
          style={{ 
            scrollbarWidth: 'thin',
            scrollbarColor: `${design.colors.border} transparent`
          }}>
          {messages.length === 0 ? (
            // Empty State
            <div className="flex flex-col items-center justify-center h-full text-center px-4">
              <div 
                className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6"
                style={{ 
                  background: `linear-gradient(135deg, ${design.colors.accent}, #a855f7)`,
                  boxShadow: '0 4px 20px rgba(124, 58, 237, 0.3)'
                }}>
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-semibold mb-3" style={{ color: design.colors.textPrimary }}>
                How can I help you today?
              </h2>
              <p className="text-base max-w-md mb-8 leading-relaxed" style={{ color: design.colors.textSecondary }}>
                Select a model and start chatting. I can help with writing, coding, analysis, and more.
              </p>
              {models.length === 0 && (
                <div 
                  className="px-4 py-2 rounded-xl text-sm"
                  style={{ 
                    background: 'rgba(245, 158, 11, 0.1)', 
                    color: '#f59e0b',
                    border: '1px solid rgba(245, 158, 11, 0.2)'
                  }}>
                  No models available
                </div>
              )}
            </div>
          ) : (
            // Messages
            <div>
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              
              {/* Loading */}
              {loading && (
                <div className="py-6 px-4" style={{ background: design.colors.surface }}>
                  <div className="max-w-[768px] mx-auto flex gap-4">
                    <div 
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{ background: 'linear-gradient(135deg, #3b82f6, #06b6d4)' }}>
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 rounded-full animate-bounce" 
                          style={{ background: '#3b82f6', animationDelay: '0ms' }} />
                        <div className="w-2 h-2 rounded-full animate-bounce" 
                          style={{ background: '#3b82f6', animationDelay: '150ms' }} />
                        <div className="w-2 h-2 rounded-full animate-bounce" 
                          style={{ background: '#3b82f6', animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Error */}
              {error && (
                <div className="max-w-[768px] mx-auto px-4 py-4">
                  <div 
                    className="px-4 py-3 rounded-xl text-sm"
                    style={{ 
                      background: 'rgba(239, 68, 68, 0.1)', 
                      color: '#ef4444',
                      border: '1px solid rgba(239, 68, 68, 0.2)'
                    }}>
                    {error}
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} className="h-4" />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div 
          className="p-4 flex-shrink-0"
          style={{ 
            background: design.colors.bg,
            borderTop: `1px solid ${design.colors.border}`
          }}>
          <div className="max-w-[768px] mx-auto">
            <form onSubmit={(e) => { e.preventDefault(); sendMessage() }}
              className="relative flex items-end gap-2 rounded-2xl transition-all duration-200"
              style={{ 
                background: design.colors.surface,
                border: `1px solid ${inputFocused ? design.colors.accent : design.colors.border}`,
                boxShadow: inputFocused ? '0 0 0 2px rgba(124, 58, 237, 0.1)' : 'none'
              }}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                placeholder="Type your message..."
                className="flex-1 bg-transparent px-4 py-3.5 resize-none focus:outline-none min-h-[52px] max-h-[200px] text-[15px] leading-relaxed"
                style={{ color: design.colors.textPrimary }}
                rows={1}
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="m-2 h-10 w-10 rounded-xl flex items-center justify-center transition-all duration-200 disabled:opacity-50 hover:scale-105 active:scale-95"
                style={{ 
                  background: input.trim() 
                    ? `linear-gradient(135deg, ${design.colors.accent}, #a855f7)`
                    : design.colors.surfaceHover,
                  color: '#fff',
                  boxShadow: input.trim() ? '0 2px 8px rgba(124, 58, 237, 0.3)' : 'none'
                }}>
                {loading ? (
                  <Square className="w-4 h-4" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
            
            {totalCost > 0 && (
              <div className="flex items-center justify-center mt-3 text-xs" style={{ color: design.colors.textSecondary }}>
                Session cost: <span style={{ color: design.colors.success }} className="ml-1">${totalCost.toFixed(6)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
