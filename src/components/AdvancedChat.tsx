'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { 
  Send, 
  Bot, 
  User, 
  Loader2, 
  Square, 
  RotateCcw, 
  Copy, 
  Check,
  Sparkles,
  Zap,
  Brain,
  Globe,
  Plus,
  FileText,
  AlertCircle
} from 'lucide-react'
import { toast } from 'sonner'

// ==================== Types ====================

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  status: 'sending' | 'thinking' | 'streaming' | 'done' | 'error'
  tokens?: number
  model?: string
}

interface Model {
  id: string
  name: string
  displayName: string
  provider: string
  contextLength: number
}

interface ChatProps {
  models: Model[]
  balance: number
  hasSufficientBalance: boolean
  onNavigateToAdminKeys?: () => void
}

// ==================== Thinking States ====================

const THINKING_STATES = [
  '🧠 Thinking...',
  '🔍 Analyzing your question...',
  '⚡ Preparing response...',
  '✨ Generating answer...',
  '📝 Refining output...',
  '🎯 Almost done...',
]

// =================--- Chat Component ------------------- 

export default function AdvancedChat({ models, balance, hasSufficientBalance, onNavigateToAdminKeys }: ChatProps) {
  // State
  const [selectedModel, setSelectedModel] = useState(models[0]?.id || '')
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState<string | null>(null)
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null)
  const [conversationTitle, setConversationTitle] = useState<string>('')
  
  // Web search state
  const [webSearchEnabled, setWebSearchEnabled] = useState(false)
  const [webSearchMode, setWebSearchMode] = useState<'auto' | 'quick' | 'deep'>('auto')
  
  // Chat mode
  const [chatMode, setChatMode] = useState<'quick' | 'deep'>('deep')
  
  // Thinking state
  const [thinkingStep, setThinkingStep] = useState(0)
  const [isThinking, setIsThinking] = useState(false)
  
  // UI state
  const [copied, setCopied] = useState<string | null>(null)
  
  // Stop generation
  const [abortController, setAbortController] = useState<AbortController | null>(null)
  
  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Scroll to bottom when new messages come in
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isThinking])

  // Thinking animation
  useEffect(() => {
    if (!isThinking) return
    
    const interval = setInterval(() => {
      setThinkingStep(prev => Math.min(prev + 1, THINKING_STATES.length - 1))
    }, 1000)
    
    return () => clearInterval(interval)
  }, [isThinking])

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('current_chat')
      if (saved) {
        const data = JSON.parse(saved)
        if (data.messages?.length > 0) {
          setMessages(data.messages.map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp)
          })))
          setCurrentConversationId(data.conversationId)
          setConversationTitle(data.title || '')
        }
      }
    } catch (e) {
      console.error('Failed to load saved chat:', e)
    }
  }, [])
  
  // Save to localStorage on change
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('current_chat', JSON.stringify({
        messages,
        conversationId: currentConversationId,
        title: conversationTitle,
        model: selectedModel
      }))
    }
  }, [messages, currentConversationId, conversationTitle, selectedModel])

  // Clear chat
  const clearChat = () => {
    setMessages([])
    setCurrentConversationId(null)
    setConversationTitle('')
    localStorage.removeItem('current_chat')
    setError('')
    setErrorCode(null)
  }

  // Stop generation
  const stopGeneration = () => {
    if (abortController) {
      abortController.abort()
      setAbortController(null)
    }
    setIsLoading(false)
    setIsThinking(false)
    setMessages(prev => {
      if (prev.length > 0 && prev[prev.length - 1].status === 'streaming') {
        const updated = [...prev]
        updated[updated.length - 1] = {
          ...updated[updated.length - 1],
          status: 'done'
        }
        return updated
      }
      return prev
    })
  }

  // Copy to clipboard
  const copyToClipboard = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
    toast.success('Copied to clipboard!')
  }

  // Send message
  const sendMessage = async () => {
    if (!input.trim() || isLoading || !hasSufficientBalance || !selectedModel) return

    const userMessage = input.trim()
    setInput('')
    setError('')
    setErrorCode(null)
    setIsThinking(true)
    setThinkingStep(0)

    const userMsg: Message = {
      id: `${Date.now()}-user`,
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
      status: 'done'
    }
    
    setMessages(prev => [...prev, userMsg])

    const assistantMsg: Message = {
      id: `${Date.now()}-assistant`,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      status: 'thinking'
    }
    
    setMessages(prev => [...prev, assistantMsg])
    
    const controller = new AbortController()
    setAbortController(controller)
    setIsLoading(true)
    
    const assistantIndex = messages.length + 1

    try {
      const res = await fetch('/api/chat-v2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          message: userMessage,
          conversationId: currentConversationId,
          browsing: {
            enabled: webSearchEnabled,
            mode: webSearchMode
          },
          chatMode: chatMode
        }),
        signal: controller.signal
      })

      if (!res.ok) {
        let errorMessage = 'Server error. Please try again.'
        let errCode: string | null = null
        try {
          const errorData = await res.json()
          errorMessage = errorData.error || errorMessage
          errCode = errorData.code || null
        } catch {
          // Use default message
        }
        const err = new Error(errorMessage)
        ;(err as any).code = errCode
        throw err
      }

      const reader = res.body?.getReader()
      if (!reader) throw new Error('No response stream')
      
      const decoder = new TextDecoder('utf-8')
      let buffer = ''
      let fullContent = ''
      let firstChunkReceived = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split('\n\n')
        buffer = parts.pop() || ''

        for (const part of parts) {
          const line = part.trim()
          if (!line) continue
          
          let data = ''
          if (line.startsWith('data:')) {
            data = line.replace('data:', '').trim()
          } else {
            data = line
          }
          
          if (data === '[DONE]') continue

          try {
            const parsed = JSON.parse(data)
            
            if (parsed.type === 'chunk' && parsed.content) {
              if (!firstChunkReceived) {
                setIsThinking(false)
                firstChunkReceived = true
              }
              
              fullContent += parsed.content
              
              setMessages(prev => {
                const updated = [...prev]
                if (updated.length > 0 && updated[updated.length - 1].role === 'assistant') {
                  updated[updated.length - 1] = {
                    ...updated[updated.length - 1],
                    content: fullContent,
                    status: 'streaming'
                  }
                }
                return updated
              })
            } else if (parsed.type === 'done') {
              setIsThinking(false)
              setMessages(prev => {
                const updated = [...prev]
                if (updated.length > 0 && updated[updated.length - 1].role === 'assistant') {
                  updated[updated.length - 1] = {
                    ...updated[updated.length - 1],
                    content: parsed.response || fullContent,
                    status: 'done',
                    tokens: parsed.usage?.totalTokens
                  }
                }
                return updated
              })
              
              if (parsed.conversationId) {
                setCurrentConversationId(parsed.conversationId)
              }
              if (parsed.title) {
                setConversationTitle(parsed.title)
              }
            } else if (parsed.type === 'error') {
              throw new Error(parsed.error)
            } else if (parsed.choices?.[0]?.delta?.content) {
              if (!firstChunkReceived) {
                setIsThinking(false)
                firstChunkReceived = true
              }
              
              const content = parsed.choices[0].delta.content
              fullContent += content
              
              setMessages(prev => {
                const updated = [...prev]
                if (updated.length > 0 && updated[updated.length - 1].role === 'assistant') {
                  updated[updated.length - 1] = {
                    ...updated[updated.length - 1],
                    content: fullContent,
                    status: 'streaming'
                  }
                }
                return updated
              })
            } else if (parsed.choices?.[0]?.message?.content) {
              const content = parsed.choices[0].message.content
              fullContent = content
              setIsThinking(false)
              
              setMessages(prev => {
                const updated = [...prev]
                if (updated.length > 0 && updated[updated.length - 1].role === 'assistant') {
                  updated[updated.length - 1] = {
                    ...updated[updated.length - 1],
                    content: content,
                    status: 'done'
                  }
                }
                return updated
              })
            }
          } catch {
            // Skip invalid JSON
          }
        }
      }
      
      // Final cleanup
      if (fullContent) {
        setIsThinking(false)
        setMessages(prev => {
          const updated = [...prev]
          if (updated.length > 0 && updated[updated.length - 1].role === 'assistant') {
            updated[updated.length - 1] = {
              ...updated[updated.length - 1],
              status: 'done'
            }
          }
          return updated
        })
      }
      
    } catch (err) {
      console.error('Chat error:', err)
      setIsThinking(false)
      
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'An error occurred')
        setErrorCode((err as any)?.code || null)
        setMessages(prev => prev.slice(0, -1))
      }
    } finally {
      setIsLoading(false)
      setAbortController(null)
    }
  }

  // Regenerate last response
  const regenerate = () => {
    if (messages.length < 2) return
    
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')
    if (!lastUserMsg) return
    
    setMessages(prev => prev.slice(0, -1))
    setInput(lastUserMsg.content)
    setTimeout(() => sendMessage(), 100)
  }

  // Handle Enter key
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!isLoading && input.trim() && hasSufficientBalance && selectedModel) {
        sendMessage()
      }
    }
  }

  return (
    <div className="flex h-[calc(100vh-180px)] flex-col bg-white/[0.02] rounded-2xl border border-white/5 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-white/5 bg-white/[0.02]">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={clearChat}
            className="text-gray-400 hover:text-white hover:bg-white/10"
          >
            <Plus className="w-4 h-4 mr-2" />
            New Chat
          </Button>
          
          {conversationTitle && (
            <span className="text-sm text-gray-400 truncate max-w-[200px]">
              {conversationTitle}
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          <Select value={selectedModel} onValueChange={setSelectedModel}>
            <SelectTrigger className="w-40 h-8 bg-white/5 border-white/10 text-white text-sm">
              <SelectValue placeholder="Select model" />
            </SelectTrigger>
            <SelectContent className="bg-[#12121a] border-white/10">
              {models.map(model => (
                <SelectItem key={model.id} value={model.id} className="text-white">
                  {model.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <div className="flex items-center bg-white/5 rounded-lg p-0.5">
            <Button
              variant="ghost"
              size="sm"
              className={`h-7 px-2 text-xs ${chatMode === 'quick' ? 'bg-white/10 text-white' : 'text-gray-400'}`}
              onClick={() => setChatMode('quick')}
            >
              <Zap className="w-3 h-3 mr-1" />
              Quick
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={`h-7 px-2 text-xs ${chatMode === 'deep' ? 'bg-white/10 text-white' : 'text-gray-400'}`}
              onClick={() => setChatMode('deep')}
            >
              <Brain className="w-3 h-3 mr-1" />
              Deep
            </Button>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            className={`h-8 px-2 ${webSearchEnabled ? 'bg-green-500/20 text-green-400' : 'text-gray-400'}`}
            onClick={() => setWebSearchEnabled(!webSearchEnabled)}
          >
            <Globe className="w-4 h-4 mr-1" />
            <span className="text-xs">Search</span>
          </Button>
        </div>
      </div>
      
      {/* Messages Area */}
      <ScrollArea className="flex-1 p-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-r from-orange-500/20 to-rose-500/20 flex items-center justify-center mb-4">
              <Sparkles className="w-8 h-8 text-orange-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              How can I help you today?
            </h3>
            <p className="text-gray-500 max-w-md mb-4">
              I'm an AI assistant ready to help you with questions, analysis, coding, and more.
            </p>
            <div className="flex gap-2 flex-wrap justify-center">
              <Badge variant="outline" className="text-xs bg-white/5 border-white/10">💡 Ask questions</Badge>
              <Badge variant="outline" className="text-xs bg-white/5 border-white/10">📝 Write content</Badge>
              <Badge variant="outline" className="text-xs bg-white/5 border-white/10">💻 Code help</Badge>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg, i) => (
              <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}
                
                <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user' 
                    ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white' 
                    : 'bg-white/5 text-gray-200'
                }`}>
                  {msg.role === 'assistant' && msg.status === 'thinking' && isThinking && i === messages.length - 1 && (
                    <div className="flex items-center gap-2 text-gray-400">
                      <Loader2 className="w-4 h-4 animate-spin text-orange-400" />
                      <span className="text-sm">{THINKING_STATES[thinkingStep]}</span>
                    </div>
                  )}
                  
                  {(msg.status !== 'thinking' || msg.content) && (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  )}
                  
                  {msg.role === 'assistant' && msg.status === 'streaming' && (
                    <span className="inline-block w-2 h-4 bg-orange-400 animate-pulse ml-1" />
                  )}
                  
                  {msg.role === 'assistant' && msg.status === 'done' && (
                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/5">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs text-gray-400 hover:text-white"
                        onClick={() => copyToClipboard(msg.id, msg.content)}
                      >
                        {copied === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        Copy
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs text-gray-400 hover:text-white"
                        onClick={regenerate}
                      >
                        <RotateCcw className="w-3 h-3" />
                        Regenerate
                      </Button>
                    </div>
                  )}
                </div>
                
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-gray-400" />
                  </div>
                )}
              </div>
            ))}
            
            <div ref={messagesEndRef} />
          </div>
        )}
      </ScrollArea>
      
      {/* Error Display */}
      {error && (
        <div className="mx-4 mb-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
          <div className="flex flex-col gap-2">
            <p>{error}</p>
            {errorCode === 'NO_API_KEYS' && onNavigateToAdminKeys && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setError('')
                  setErrorCode(null)
                  onNavigateToAdminKeys()
                }}
                className="w-fit bg-white/5 border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300"
              >
                Go to API Keys Pool
              </Button>
            )}
          </div>
        </div>
      )}
      
      {/* Input Area */}
      <div className="p-4 border-t border-white/5 bg-white/[0.02]">
        {!hasSufficientBalance && (
          <div className="mb-3 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>Insufficient balance - Add funds to continue</span>
          </div>
        )}
        
        <div className="flex gap-3 items-end">
          <div className="flex-1 relative">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={hasSufficientBalance ? "Type your message... (Enter to send)" : "Add funds to continue..."}
              className="w-full bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-orange-500/50"
              disabled={isLoading || !hasSufficientBalance || !selectedModel}
            />
            
            {messages.length >= 2 && !isLoading && (
              <Button
                variant="ghost"
                size="sm"
                onClick={regenerate}
                className="absolute right-14 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
              >
                <RotateCcw className="w-4 h4" />
              </Button>
            )}
          </div>
          
          {isLoading ? (
            <Button
              onClick={stopGeneration}
              className="bg-red-500 hover:bg-red-600 text-white border-0 h-10 px-4"
            >
              <Square className="w-4 h-4 mr-2" />
              Stop
            </Button>
          ) : (
            <Button
              onClick={sendMessage}
              disabled={!input.trim() || !hasSufficientBalance || !selectedModel}
              className="bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white border-0 h-10 px-4"
            >
              <Send className="w-4 h-4" />
            </Button>
          )}
        </div>
        
        <div className="flex items-center justify-between mt-2 px-1 text-xs text-gray-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${selectedModel ? 'bg-green-500' : 'bg-gray-500'}`} />
              {selectedModel && models.find(m => m.id === selectedModel)?.displayName || 'Select a model'}
            </span>
            <span className="flex items-center gap-1">
              <FileText className="w-3 h-3" />
              {messages.length} messages
            </span>
          </div>
          <span>
            Balance: ${balance.toFixed(4)}
          </span>
        </div>
      </div>
    </div>
  )
}
