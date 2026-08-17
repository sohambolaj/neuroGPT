import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { motion } from 'framer-motion'
import { RiFileCopyLine, RiCheckLine, RiBrainLine, RiToolsLine } from 'react-icons/ri'
import type { Message } from '../types'
import Orb from './Orb'

interface MessageBubbleProps {
  message: Message
  index: number
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      onClick={copy}
      className="p-1.5 rounded text-neuro-muted hover:text-neuro-cyan transition-colors"
      title="Copy"
    >
      {copied ? <RiCheckLine className="text-neuro-green" size={14} /> : <RiFileCopyLine size={14} />}
    </button>
  )
}

export default function MessageBubble({ message, index }: MessageBubbleProps) {
  const isUser = message.role === 'user'
  const isStreaming = message.isStreaming

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.02 }}
      className={`flex gap-3 group ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
    >
      {/* Avatar */}
      {!isUser ? (
        <div className="shrink-0 mt-1">
          <Orb size="sm" isActive={isStreaming} className="scale-50 -m-3" />
        </div>
      ) : (
        <div
          className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mt-1"
          style={{ background: 'linear-gradient(135deg, #a855f7, #00f5ff)' }}
        >
          U
        </div>
      )}

      {/* Bubble */}
      <div className={`max-w-[75%] ${isUser ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
        {/* Meta: tools / memory used */}
        {!isUser && (message.toolsUsed?.length || message.memoryUsed?.length) ? (
          <div className="flex flex-wrap gap-1.5 mb-1">
            {message.toolsUsed?.map((tool) => (
              <span
                key={tool}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono"
                style={{
                  background: 'rgba(0, 245, 255, 0.08)',
                  border: '1px solid rgba(0, 245, 255, 0.2)',
                  color: '#00f5ff',
                }}
              >
                <RiToolsLine size={10} /> {tool}
              </span>
            ))}
            {message.memoryUsed?.map((mem) => (
              <span
                key={mem}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono"
                style={{
                  background: 'rgba(168, 85, 247, 0.08)',
                  border: '1px solid rgba(168, 85, 247, 0.2)',
                  color: '#a855f7',
                }}
              >
                <RiBrainLine size={10} /> {mem}
              </span>
            ))}
          </div>
        ) : null}

        <div
          className={`relative rounded-2xl px-4 py-3 text-sm leading-relaxed font-body ${
            isUser
              ? 'rounded-tr-sm'
              : 'rounded-tl-sm'
          }`}
          style={
            isUser
              ? {
                  background: 'linear-gradient(135deg, rgba(0,245,255,0.12), rgba(168,85,247,0.12))',
                  border: '1px solid rgba(0,245,255,0.2)',
                  color: '#e0e0f0',
                }
              : {
                  background: 'rgba(10, 10, 20, 0.7)',
                  border: '1px solid rgba(26, 26, 48, 1)',
                  color: '#c8c8e0',
                }
          }
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || '')
                    const isInline = !match && typeof children === 'string' && !String(children).includes('\n')
                    return isInline ? (
                      <code
                        className="px-1.5 py-0.5 rounded text-[13px] font-mono"
                        style={{
                          background: 'rgba(0, 245, 255, 0.08)',
                          color: '#00f5ff',
                          border: '1px solid rgba(0,245,255,0.15)',
                        }}
                        {...props}
                      >
                        {children}
                      </code>
                    ) : (
                      <div className="my-3 rounded-lg overflow-hidden">
                        <div
                          className="flex items-center justify-between px-3 py-1.5"
                          style={{
                            background: 'rgba(0, 245, 255, 0.05)',
                            borderBottom: '1px solid rgba(0,245,255,0.1)',
                          }}
                        >
                          <span className="text-[10px] font-mono text-neuro-muted uppercase tracking-wider">
                            {match?.[1] || 'code'}
                          </span>
                          <CopyButton text={String(children)} />
                        </div>
                        <SyntaxHighlighter
                          style={vscDarkPlus}
                          language={match?.[1] || 'text'}
                          PreTag="div"
                          customStyle={{
                            margin: 0,
                            padding: '12px 16px',
                            fontSize: '13px',
                            background: 'rgba(4, 4, 10, 0.9)',
                          }}
                        >
                          {String(children).replace(/\n$/, '')}
                        </SyntaxHighlighter>
                      </div>
                    )
                  },
                  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                  ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
                  ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
                  li: ({ children }) => <li className="text-neuro-text">{children}</li>,
                  h1: ({ children }) => <h1 className="text-lg font-display font-bold text-neuro-cyan mb-2 mt-3">{children}</h1>,
                  h2: ({ children }) => <h2 className="text-base font-display font-semibold text-neuro-cyan mb-2 mt-3">{children}</h2>,
                  h3: ({ children }) => <h3 className="text-sm font-display font-semibold text-neuro-text mb-1 mt-2">{children}</h3>,
                  blockquote: ({ children }) => (
                    <blockquote
                      className="pl-3 my-2 text-neuro-text-dim italic"
                      style={{ borderLeft: '2px solid rgba(0,245,255,0.3)' }}
                    >
                      {children}
                    </blockquote>
                  ),
                  a: ({ href, children }) => (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="text-neuro-cyan underline underline-offset-2 hover:text-neuro-purple transition-colors">
                      {children}
                    </a>
                  ),
                  table: ({ children }) => (
                    <div className="overflow-x-auto my-2">
                      <table className="w-full text-sm border-collapse" style={{ borderColor: 'rgba(0,245,255,0.1)' }}>{children}</table>
                    </div>
                  ),
                  th: ({ children }) => <th className="px-3 py-2 text-left text-neuro-cyan font-mono text-xs tracking-wider" style={{ borderBottom: '1px solid rgba(0,245,255,0.2)', background: 'rgba(0,245,255,0.05)' }}>{children}</th>,
                  td: ({ children }) => <td className="px-3 py-2 text-xs" style={{ borderBottom: '1px solid rgba(26,26,48,0.8)' }}>{children}</td>,
                }}
              >
                {message.content}
              </ReactMarkdown>
              {isStreaming && <span className="cursor-blink" />}
            </>
          )}
        </div>

        {/* Actions */}
        <div
          className={`flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity ${
            isUser ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <CopyButton text={message.content} />
          <span className="text-[10px] text-neuro-text-dim self-center font-mono">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {message.model && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded self-center"
              style={{
                background: 'rgba(168, 85, 247, 0.08)',
                color: '#a855f7',
              }}
            >
              {message.model}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  )
}

/* Typing indicator component */
export function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex gap-3"
    >
      <div className="shrink-0 mt-1">
        <Orb size="sm" isActive className="scale-50 -m-3" />
      </div>
      <div
        className="flex items-center gap-2 px-4 py-3 rounded-2xl rounded-tl-sm"
        style={{
          background: 'rgba(10, 10, 20, 0.7)',
          border: '1px solid rgba(26, 26, 48, 1)',
        }}
      >
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="typing-dot w-1.5 h-1.5 rounded-full bg-neuro-cyan"
              style={{ animationDelay: `${i * 0.2}s` }}
            />
          ))}
        </div>
        <span className="text-[10px] text-neuro-text-dim font-mono">Thinking...</span>
      </div>
    </motion.div>
  )
}
