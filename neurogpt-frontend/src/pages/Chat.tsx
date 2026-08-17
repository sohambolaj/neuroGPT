import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useChatStore } from '../store/chatStore'
import { useStream } from '../hooks/useStream'
import { useVoice } from '../hooks/useVoice'
import MessageBubble, { TypingIndicator } from '../components/MessageBubble'
import Sidebar from '../components/Sidebar'
import Orb from '../components/Orb'
import type { PersonalityMode } from '../types'
import {
  RiSendPlane2Line, RiMicLine, RiMicOffLine, RiAttachmentLine,
  RiStopCircleLine, RiBrainLine, RiToolsLine, RiMenuLine,
  RiSparklingLine, RiVolumeUpLine, RiVolumeMuteLine,
  RiSettings3Line,
} from 'react-icons/ri'

const PERSONALITY_OPTIONS: { mode: PersonalityMode; label: string; emoji: string; color: string }[] = [
  { mode: 'jarvis',       label: 'JARVIS',      emoji: '🤖', color: '#00f5ff' },
  { mode: 'professional', label: 'PRO',         emoji: '💼', color: '#60a5fa' },
  { mode: 'tutor',        label: 'TUTOR',       emoji: '🎓', color: '#a855f7' },
  { mode: 'hacker',       label: 'HACKER',      emoji: '💻', color: '#00ff88' },
  { mode: 'funny',        label: 'FUNNY',       emoji: '😄', color: '#fbbf24' },
]

export default function Chat() {
  const {
    conversations, activeConversationId, sidebarOpen, setSidebarOpen,
    isLoading, isListening, isSpeaking,
    settings, updateSettings, setPersonality,
    createConversation, setActiveConversation,
    getActiveConversation,
  } = useChatStore()

  const { sendMessage, stopGeneration } = useStream()
  const { startListening, stopListening, speak, stopSpeaking } = useVoice()

  const [input, setInput] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [showTools, setShowTools] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const activeConv = getActiveConversation()

  // Auto-create conversation on mount
  useEffect(() => {
    if (!activeConversationId && conversations.length === 0) {
      const id = createConversation()
      setActiveConversation(id)
    } else if (!activeConversationId && conversations.length > 0) {
      setActiveConversation(conversations[0].id)
    }
  }, [])

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConv?.messages])

  const handleSend = useCallback(async () => {
    if (!input.trim() || isLoading || !activeConversationId) return
    const text = input.trim()
    setInput('')
    await sendMessage(activeConversationId, text, activeConv?.messages || [])
  }, [input, isLoading, activeConversationId, activeConv?.messages, sendMessage])

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleVoice = () => {
    if (isListening) {
      stopListening()
    } else {
      startListening((transcript) => {
        setInput(transcript)
        inputRef.current?.focus()
      })
    }
  }

  const handleTTS = () => {
    if (isSpeaking) {
      stopSpeaking()
      return
    }
    const last = activeConv?.messages.findLast((m) => m.role === 'assistant')
    if (last) speak(last.content)
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files?.length) return
    const names = Array.from(files).map((f) => f.name).join(', ')
    setInput((prev) => prev + (prev ? '\n' : '') + `[Attached: ${names}]`)
  }

  const isEmpty = !activeConv?.messages.length

  return (
    <div className="flex h-screen bg-neuro-bg overflow-hidden">
      {/* Ambient BG */}
      <div className="fixed inset-0 pointer-events-none">
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full blur-[200px] opacity-10"
          style={{ width: 800, height: 400, background: 'radial-gradient(ellipse, #00f5ff, transparent 70%)' }}
        />
      </div>

      <Sidebar />

      {/* Main area */}
      <div
        className="flex-1 flex flex-col min-w-0 transition-all duration-300"
        style={{ marginLeft: sidebarOpen ? 260 : 0 }}
      >
        {/* Header */}
        <div className="glass-dark border-b border-neuro-border px-4 h-14 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 rounded-lg text-neuro-muted hover:text-neuro-cyan transition-colors"
              >
                <RiMenuLine size={16} />
              </button>
            )}
            <div className="flex items-center gap-2">
              <Orb size="sm" isActive={isLoading} isListening={isListening} isSpeaking={isSpeaking} className="scale-[0.45] -mx-3" />
              <div>
                <p className="font-display text-xs text-neuro-cyan tracking-widest">
                  {activeConv?.title || 'NEUROGPT'}
                </p>
                <p className="text-[10px] text-neuro-text-dim font-mono">
                  {isLoading ? 'PROCESSING...' : isListening ? 'LISTENING...' : isSpeaking ? 'SPEAKING...' : 'READY'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Personality selector */}
            <div className="hidden md:flex items-center gap-1">
              {PERSONALITY_OPTIONS.map((p) => (
                <button
                  key={p.mode}
                  onClick={() => setPersonality(p.mode)}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-mono tracking-wider transition-all duration-200"
                  style={
                    settings.personality === p.mode
                      ? {
                          background: `${p.color}18`,
                          border: `1px solid ${p.color}40`,
                          color: p.color,
                        }
                      : {
                          background: 'transparent',
                          border: '1px solid transparent',
                          color: '#6b6b8a',
                        }
                  }
                  title={p.label}
                >
                  {p.emoji} {p.label}
                </button>
              ))}
            </div>

            {/* TTS toggle */}
            <button
              onClick={handleTTS}
              className={`p-2 rounded-lg transition-all duration-200 ${
                isSpeaking
                  ? 'text-neuro-green bg-neuro-green/10'
                  : 'text-neuro-muted hover:text-neuro-text'
              }`}
              title={isSpeaking ? 'Stop speaking' : 'Speak last message'}
            >
              {isSpeaking ? <RiVolumeMuteLine size={16} /> : <RiVolumeUpLine size={16} />}
            </button>

            {/* Memory / RAG toggles */}
            <button
              onClick={() => updateSettings({ memoryEnabled: !settings.memoryEnabled })}
              className={`p-2 rounded-lg transition-all duration-200 ${
                settings.memoryEnabled ? 'text-neuro-purple bg-neuro-purple/10' : 'text-neuro-muted hover:text-neuro-text'
              }`}
              title={`Memory ${settings.memoryEnabled ? 'ON' : 'OFF'}`}
            >
              <RiBrainLine size={16} />
            </button>

            <button
              onClick={() => setShowTools(!showTools)}
              className={`p-2 rounded-lg transition-all duration-200 ${
                showTools ? 'text-neuro-cyan bg-neuro-cyan/10' : 'text-neuro-muted hover:text-neuro-text'
              }`}
              title="Tools"
            >
              <RiToolsLine size={16} />
            </button>

            <button
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 rounded-lg text-neuro-muted hover:text-neuro-text transition-colors"
            >
              <RiSettings3Line size={16} />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {isEmpty ? (
            <EmptyState personality={settings.personality} onPrompt={(p) => setInput(p)} />
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              <AnimatePresence>
                {activeConv!.messages.map((msg, i) => (
                  <MessageBubble key={msg.id} message={msg} index={i} />
                ))}
              </AnimatePresence>
              <AnimatePresence>
                {isLoading && !activeConv?.messages.at(-1)?.isStreaming && (
                  <TypingIndicator />
                )}
              </AnimatePresence>
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="shrink-0 p-4 border-t border-neuro-border glass-dark">
          <div className="max-w-3xl mx-auto">
            {/* Listening indicator */}
            <AnimatePresence>
              {isListening && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-3 mb-3 px-4 py-2 rounded-lg"
                  style={{
                    background: 'rgba(244, 114, 182, 0.08)',
                    border: '1px solid rgba(244,114,182,0.2)',
                  }}
                >
                  <div className="flex gap-1 items-end h-5">
                    {[...Array(7)].map((_, i) => (
                      <div key={i} className="wave-bar rounded-full bg-neuro-pink" style={{ width: 3, height: 20 }} />
                    ))}
                  </div>
                  <span className="text-neuro-pink text-xs font-mono animate-pulse">Listening...</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Input box */}
            <div
              className="relative flex items-end gap-2 rounded-xl p-3"
              style={{
                background: 'rgba(10, 10, 20, 0.8)',
                border: `1px solid ${isListening ? 'rgba(244,114,182,0.4)' : isLoading ? 'rgba(0,245,255,0.3)' : 'rgba(26,26,48,1)'}`,
                transition: 'border-color 0.3s ease',
              }}
            >
              {/* File upload */}
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
                className="hidden"
                onChange={handleFileUpload}
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="p-1.5 text-neuro-muted hover:text-neuro-cyan transition-colors shrink-0 self-end mb-0.5"
                title="Attach file"
              >
                <RiAttachmentLine size={18} />
              </button>

              {/* Textarea */}
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value)
                  e.target.style.height = 'auto'
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`
                }}
                onKeyDown={handleKey}
                placeholder={`Message NeuroGPT [${settings.personality.toUpperCase()} mode]...`}
                rows={1}
                className="flex-1 bg-transparent outline-none resize-none text-sm text-neuro-text font-body placeholder-neuro-muted leading-relaxed"
                style={{ minHeight: 24, maxHeight: 160 }}
                disabled={isLoading && !isListening}
              />

              {/* Voice */}
              <motion.button
                onClick={handleVoice}
                className={`p-1.5 rounded-lg transition-all duration-200 shrink-0 self-end mb-0.5 ${
                  isListening
                    ? 'text-neuro-pink bg-neuro-pink/15'
                    : 'text-neuro-muted hover:text-neuro-cyan'
                }`}
                whileTap={{ scale: 0.9 }}
                title={isListening ? 'Stop listening' : 'Voice input'}
              >
                {isListening ? <RiMicOffLine size={18} /> : <RiMicLine size={18} />}
              </motion.button>

              {/* Send / Stop */}
              <motion.button
                onClick={isLoading ? stopGeneration : handleSend}
                disabled={!isLoading && !input.trim()}
                className={`p-2 rounded-lg shrink-0 self-end transition-all duration-200 ${
                  isLoading
                    ? 'text-red-400 bg-red-400/10 hover:bg-red-400/20'
                    : input.trim()
                    ? 'text-neuro-bg bg-neuro-cyan hover:shadow-neon-cyan'
                    : 'text-neuro-muted'
                }`}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.9 }}
              >
                {isLoading ? <RiStopCircleLine size={18} /> : <RiSendPlane2Line size={18} />}
              </motion.button>
            </div>

            <p className="text-[10px] text-neuro-text-dim text-center mt-2 font-mono">
              NeuroGPT can make mistakes. Memory: {settings.memoryEnabled ? '✓' : '✗'} &nbsp;|&nbsp;
              RAG: {settings.ragEnabled ? '✓' : '✗'} &nbsp;|&nbsp;
              Model: {settings.selectedModel}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// Empty state with suggestions
function EmptyState({
  personality,
  onPrompt,
}: {
  personality: PersonalityMode
  onPrompt: (p: string) => void
}) {
  const suggestions: Record<PersonalityMode, { text: string; icon: string }[]> = {
    jarvis: [
      { text: 'What can you help me with today?', icon: '🤖' },
      { text: 'Summarize my uploaded document', icon: '📄' },
      { text: 'Search the web for latest AI news', icon: '🔍' },
      { text: 'Write a Python script to process CSV files', icon: '🐍' },
    ],
    professional: [
      { text: 'Draft a professional email to my team', icon: '✉️' },
      { text: 'Create a project status report', icon: '📊' },
      { text: 'Analyze this business proposal', icon: '💼' },
      { text: 'Schedule optimization suggestions', icon: '📅' },
    ],
    tutor: [
      { text: 'Explain neural networks simply', icon: '🧠' },
      { text: 'Quiz me on machine learning', icon: '📚' },
      { text: 'What is the difference between AI and ML?', icon: '🎓' },
      { text: 'Help me understand recursion', icon: '🔄' },
    ],
    hacker: [
      { text: 'Debug this code for me', icon: '🐛' },
      { text: 'Write a REST API in FastAPI', icon: '⚡' },
      { text: 'Explain this algorithm', icon: '💻' },
      { text: 'Optimize my SQL query', icon: '🗄️' },
    ],
    funny: [
      { text: 'Tell me a tech joke', icon: '😄' },
      { text: 'Explain quantum computing as a comedy', icon: '🎭' },
      { text: 'Roast my code (gently)', icon: '🔥' },
      { text: 'What would happen if AI ruled the world?', icon: '🌍' },
    ],
  }

  const prompts = suggestions[personality] || suggestions.jarvis

  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[60vh] px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="text-center mb-10"
      >
        <Orb size="lg" isActive className="mx-auto mb-6" />
        <h2 className="font-display text-2xl font-bold gradient-text mb-2">
          NEUROGPT ONLINE
        </h2>
        <p className="text-neuro-text-dim text-sm font-body">
          Neural intelligence activated. How can I assist?
        </p>
        <div
          className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full text-[11px] font-mono"
          style={{
            background: 'rgba(0,245,255,0.06)',
            border: '1px solid rgba(0,245,255,0.15)',
            color: '#00f5ff',
          }}
        >
          <RiSparklingLine size={10} />
          {personality.toUpperCase()} MODE ACTIVE
        </div>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
        {prompts.map((p, i) => (
          <motion.button
            key={p.text}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + i * 0.08 }}
            onClick={() => onPrompt(p.text)}
            className="btn-primary text-left px-4 py-3 rounded-xl transition-all duration-200"
            whileHover={{ y: -2 }}
          >
            <span className="text-base mr-2">{p.icon}</span>
            <span className="text-xs text-neuro-text font-body">{p.text}</span>
          </motion.button>
        ))}
      </div>
    </div>
  )
}
