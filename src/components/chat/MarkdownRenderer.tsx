'use client'

import { useState, useCallback, memo, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Copy, Check, Code, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import 'highlight.js/styles/github-dark.css'

// Code Block Component with Copy functionality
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
  const [expanded, setExpanded] = useState(true)
  const lines = code.split('\n')
  const isLongCode = lines.length > 15

  const handleCopy = useCallback(async () => {
    try {
      // Try modern clipboard API
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code)
      } else {
        // Fallback for older browsers
        const textArea = document.createElement('textarea')
        textArea.value = code
        textArea.style.position = 'fixed'
        textArea.style.left = '-999999px'
        textArea.style.top = '-999999px'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()
        document.execCommand('copy')
        document.body.removeChild(textArea)
      }
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }, [code])

  // Inline code
  if (inline) {
    return (
      <code className="bg-gray-700/50 text-pink-400 px-1.5 py-0.5 rounded text-sm font-mono">
        {code}
      </code>
    )
  }

  // Block code
  return (
    <div className="my-3 rounded-lg overflow-hidden border border-gray-700/50 bg-[#0d1117]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-gray-700/50">
        <div className="flex items-center gap-2">
          <Code className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-400 font-medium uppercase">
            {language || 'code'}
          </span>
          <span className="text-xs text-gray-500">
            {lines.length} lines
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isLongCode && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-gray-300 hover:bg-gray-700/50 rounded transition-colors"
            >
              {expanded ? (
                <>
                  <ChevronUp className="w-3 h-3" />
                  Collapse
                </>
              ) : (
                <>
                  <ChevronDown className="w-3 h-3" />
                  Expand
                </>
              )}
            </button>
          )}
          <button
            onClick={handleCopy}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-all duration-200",
              copied
                ? "bg-green-500/20 text-green-400"
                : "bg-gray-700/50 text-gray-300 hover:bg-gray-600/50 hover:text-white"
            )}
          >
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

      {/* Code Content */}
      <div
        className={cn(
          "relative overflow-x-auto",
          !expanded && "max-h-[200px] overflow-hidden"
        )}
      >
        <pre className="!bg-transparent !p-0 !m-0">
          <code
            className={cn(
              "block text-sm font-mono leading-relaxed",
              `language-${language || 'plaintext'}`
            )}
          >
            {isLongCode && !expanded ? (
              <>
                {lines.slice(0, 10).map((line, i) => (
                  <div key={i} className="table-row">
                    <span className="table-cell pr-4 text-right text-gray-600 select-none text-xs w-8">
                      {i + 1}
                    </span>
                    <span className="table-cell">{line}</span>
                  </div>
                ))}
                <div className="text-gray-500 text-center py-2">
                  ... {lines.length - 10} more lines
                </div>
              </>
            ) : (
              lines.map((line, i) => (
                <div key={i} className="table-row hover:bg-gray-800/30">
                  <span className="table-cell pr-4 text-right text-gray-600 select-none text-xs w-8">
                    {i + 1}
                  </span>
                  <span className="table-cell whitespace-pre">{line || ' '}</span>
                </div>
              ))
            )}
          </code>
        </pre>
      </div>
    </div>
  )
})

// Main Markdown Renderer Component
export default function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="markdown-content prose prose-invert max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '')
            const language = match ? match[1] : undefined
            const code = String(children).replace(/\n$/, '')
            const isInline = !match && !String(children).includes('\n')

            return (
              <CodeBlock
                code={code}
                language={language}
                inline={isInline}
              />
            )
          },
          // Custom styling for other elements
          p({ children }) {
            return <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>
          },
          ul({ children }) {
            return <ul className="list-disc list-inside mb-3 space-y-1">{children}</ul>
          },
          ol({ children }) {
            return <ol className="list-decimal list-inside mb-3 space-y-1">{children}</ol>
          },
          li({ children }) {
            return <li className="text-gray-300">{children}</li>
          },
          h1({ children }) {
            return <h1 className="text-xl font-bold mb-3 text-white">{children}</h1>
          },
          h2({ children }) {
            return <h2 className="text-lg font-bold mb-2 text-white">{children}</h2>
          },
          h3({ children }) {
            return <h3 className="text-base font-bold mb-2 text-white">{children}</h3>
          },
          blockquote({ children }) {
            return (
              <blockquote className="border-l-4 border-gray-600 pl-4 py-1 my-3 text-gray-400 italic">
                {children}
              </blockquote>
            )
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 hover:text-blue-300 underline"
              >
                {children}
              </a>
            )
          },
          table({ children }) {
            return (
              <div className="overflow-x-auto my-3">
                <table className="min-w-full border border-gray-700 rounded-lg overflow-hidden">
                  {children}
                </table>
              </div>
            )
          },
          thead({ children }) {
            return <thead className="bg-gray-800">{children}</thead>
          },
          th({ children }) {
            return <th className="px-4 py-2 text-left text-gray-300 font-medium border-b border-gray-700">{children}</th>
          },
          td({ children }) {
            return <td className="px-4 py-2 text-gray-300 border-b border-gray-700/50">{children}</td>
          },
          hr() {
            return <hr className="my-4 border-gray-700" />
          },
          strong({ children }) {
            return <strong className="font-bold text-white">{children}</strong>
          },
          em({ children }) {
            return <em className="italic">{children}</em>
          }
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
