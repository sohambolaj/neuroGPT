import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useChatStore } from '../store/chatStore'
import { useVoice } from '../hooks/useVoice'
import { useStream } from '../hooks/useStream'
import Orb from '../components/Orb'
import {
  RiMicLine, RiMicOffLine, RiVolumeUpLine, RiVolumeMuteLine,
  RiArrowLeftLine, RiSettingsLine, RiDeleteBinLine,
  RiSendPlane2Line, RiKeyboardLine, RiWifiLine,
  RiCheckLine, RiErrorWarningLine,
} from 'react-icons/ri'

// ── Types ──────────────────────────────────────────────────────────────

type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error'

interface VoiceTurn {
  id: string
  userText: string
  aiText: string
  timestamp: Date
  model: string
}

// ── Waveform Canvas ────────────────────────────────────────────────────

function WaveformCanvas({
  isActive,
  color,
  barCount = 48,
}: {
  isActive: boolean
  color: string
  barCount?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef<number>(0)
  const barsRef = useRef<number[]>(Array(barCount).fill(0.1))

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const draw = () => {
      const { width, height } = canvas
      ctx.clearRect(0, 0, width, height)

      const barW = width / barCount
      const gap = barW * 0.35

      barsRef.current = barsRef.current.map((v, i) => {
        if (!isActive) {
          // decay to idle
          const target = 0.06 + Math.sin(Date.now() * 0.001 + i * 0.4) * 0.04
          return v + (target - v) * 0.08
        }
        // random lively waveform
        const target = 0.1 + Math.random() * 0.9
        return v + (target - v) * 0.25
      })

      barsRef.current.forEach((amp, i) => {
        const x = i * barW + gap / 2
        const barHeight = amp * height * 0.85
        const y = (height - barHeight) / 2

        // Glow
        ctx.shadowBlur = isActive ? 8 : 3
        ctx.shadowColor = color

        const alpha = isActive ? 0.4 + amp * 0.6 : 0.15 + amp * 0.2
        ctx.fillStyle = color.replace(')', `, ${alpha})`).replace('rgb(', 'rgba(').replace('#', '')

        // Use hex → rgba manually
        ctx.fillStyle = hexToRgba(color, alpha)
        ctx.beginPath()
        ctx.roundRect(x, y, barW - gap, barHeight, 2)
        ctx.fill()
      })

      rafRef.current = requestAnimationFrame(draw)
    }

    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio
      canvas.height = canvas.offsetHeight * window.devicePixelRatio
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
    }
    resize()
    window.addEventListener('resize', resize)
    draw()

    return () => {
      cancelAnimationFrame(rafRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [isActive, color, barCount])

  return (
    <canvas
      ref={canvasRef}
      className="w-full"
      style={{ height: 80 }}
    />
  )
}

function hexToRgba(hex: string, alpha: number): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!result) return `rgba(0,245,255,${alpha})`
  return `rgba(${parseInt(result[1], 16)},${parseInt(result[2], 16)},${parseInt(result[3], 16)},${alpha})`
}

// ── State label ────────────────────────────────────────────────────────

const STATE_META: Record<VoiceState, { label: string; color: string; subtext: string }> = {
  idle:       { label: 'READY',       color: '#00f5ff', subtext: 'Hold space or tap mic to speak' },
  listening:  { label: 'LISTENING',   color: '#f472b6', subtext: 'Speak now — release to process' },
  processing: { label: 'PROCESSING',  color: '#fbbf24', subtext: 'Neural processing your request...' },
  speaking:   { label: 'SPEAKING',    color: '#00ff88', subtext: 'Tap to interrupt' },
  error:      { label: 'ERROR',       color: '#f87171', subtext: 'Speech recognition unavailable' },
}

// ── Voice turn card ────────────────────────────────────────────────────

function VoiceTurnCard({ turn, index, onSpeak }: { turn: VoiceTurn; index: number; onSpeak: (text: string) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ delay: index * 0.06 }}
      className="rounded-xl overflow-hidden"
      style={{ border: '1px solid rgba(26,26,48,1)' }}
    >
      {/* User */}
      <div
        className="px-4 py-3 flex items-start gap-3"
        style={{ background: 'rgba(0,245,255,0.04)' }}
      >
        <div
          className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold"
          style={{ background: 'linear-gradient(135deg, #a855f7, #00f5ff)' }}
        >
          U
        </div>
        <div className="flex-1">
          <p className="text-[10px] text-neuro-muted font-mono mb-1 uppercase tracking-wider">You said</p>
          <p className="text-sm text-neuro-text font-body leading-relaxed">{turn.userText}</p>
        </div>
        <span className="text-[10px] text-neuro-text-dim font-mono shrink-0">
          {new Date(turn.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>

      {/* AI */}
      <div className="px-4 py-3 flex items-start gap-3" style={{ background: 'rgba(4,4,10,0.6)' }}>
        <Orb size="sm" isActive className="scale-[0.38] -mx-3.5 -mt-1 shrink-0" />
        <div className="flex-1">
          <p className="text-[10px] text-neuro-muted font-mono mb-1 uppercase tracking-wider">NeuroGPT</p>
          <p className="text-sm text-neuro-text font-body leading-relaxed">{turn.aiText}</p>
        </div>
        <button
          onClick={() => onSpeak(turn.aiText)}
          className="p-1.5 rounded-lg text-neuro-muted hover:text-neuro-green transition-colors shrink-0 mt-0.5"
          title="Replay audio"
        >
          <RiVolumeUpLine size={14} />
        </button>
      </div>
    </motion.div>
  )
}

// ── Voice settings panel ───────────────────────────────────────────────

function SettingsPanel({
  onClose,
  voiceSpeed, setVoiceSpeed,
  voicePitch, setVoicePitch,
  selectedVoice, setSelectedVoice,
  autoSpeak, setAutoSpeak,
  wakeWord, setWakeWord,
}: {
  onClose: () => void
  voiceSpeed: number; setVoiceSpeed: (v: number) => void
  voicePitch: number; setVoicePitch: (v: number) => void
  selectedVoice: string; setSelectedVoice: (v: string) => void
  autoSpeak: boolean; setAutoSpeak: (v: boolean) => void
  wakeWord: boolean; setWakeWord: (v: boolean) => void
}) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.onvoiceschanged = load
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="glass rounded-2xl p-5 w-72 shrink-0 self-start sticky top-24"
    >
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-display text-xs font-bold text-neuro-text tracking-widest">VOICE SETTINGS</h3>
        <button onClick={onClose} className="text-neuro-muted hover:text-neuro-text transition-colors">
          <RiCheckLine size={14} />
        </button>
      </div>

      <div className="space-y-5">
        {/* Speed */}
        <div>
          <div className="flex justify-between text-[10px] font-mono mb-2">
            <span className="text-neuro-muted uppercase tracking-wider">Speed</span>
            <span className="text-neuro-cyan">{voiceSpeed.toFixed(1)}x</span>
          </div>
          <input
            type="range" min="0.5" max="2" step="0.1"
            value={voiceSpeed}
            onChange={(e) => setVoiceSpeed(Number(e.target.value))}
            className="w-full accent-neuro-cyan"
          />
          <div className="flex justify-between text-[9px] text-neuro-text-dim font-mono mt-1">
            <span>0.5x</span><span>1x</span><span>2x</span>
          </div>
        </div>

        {/* Pitch */}
        <div>
          <div className="flex justify-between text-[10px] font-mono mb-2">
            <span className="text-neuro-muted uppercase tracking-wider">Pitch</span>
            <span className="text-neuro-purple">{voicePitch.toFixed(1)}</span>
          </div>
          <input
            type="range" min="0.5" max="2" step="0.1"
            value={voicePitch}
            onChange={(e) => setVoicePitch(Number(e.target.value))}
            className="w-full accent-neuro-purple"
          />
          <div className="flex justify-between text-[9px] text-neuro-text-dim font-mono mt-1">
            <span>Low</span><span>Normal</span><span>High</span>
          </div>
        </div>

        {/* Voice selector */}
        <div>
          <p className="text-[10px] font-mono text-neuro-muted uppercase tracking-wider mb-2">Voice</p>
          <select
            value={selectedVoice}
            onChange={(e) => setSelectedVoice(e.target.value)}
            className="w-full bg-neuro-panel border border-neuro-border text-neuro-text text-xs font-body rounded-lg px-3 py-2 outline-none focus:border-neuro-cyan/40 transition-colors"
          >
            <option value="">System default</option>
            {voices.map((v) => (
              <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
            ))}
          </select>
        </div>

        {/* Toggles */}
        {[
          { label: 'Auto-speak responses', value: autoSpeak, set: setAutoSpeak, color: '#00f5ff' },
          { label: 'Wake word (experimental)', value: wakeWord, set: setWakeWord, color: '#a855f7' },
        ].map(({ label, value, set, color }) => (
          <div key={label} className="flex items-center justify-between">
            <span className="text-xs text-neuro-text font-body">{label}</span>
            <button
              onClick={() => set(!value)}
              className="w-10 h-5 rounded-full transition-all duration-300 relative"
              style={{ background: value ? color : 'rgba(26,26,48,1)' }}
            >
              <motion.div
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white"
                animate={{ left: value ? '22px' : '2px' }}
                transition={{ duration: 0.2 }}
              />
            </button>
          </div>
        ))}

        {/* Status */}
        <div
          className="flex items-center gap-2 p-2.5 rounded-lg"
          style={{ background: 'rgba(0,245,255,0.04)', border: '1px solid rgba(0,245,255,0.1)' }}
        >
          <RiWifiLine size={12} className="text-neuro-cyan" />
          <div>
            <p className="text-[10px] text-neuro-cyan font-mono">Web Speech API</p>
            <p className="text-[10px] text-neuro-text-dim">Browser native STT</p>
          </div>
          <div className="ml-auto w-1.5 h-1.5 rounded-full bg-neuro-green animate-pulse" />
        </div>
      </div>
    </motion.div>
  )
}

// ── Main Voice Page ────────────────────────────────────────────────────

export default function VoicePage() {
  const { settings, createConversation, activeConversationId, setActiveConversation, getActiveConversation } = useChatStore()
  const { startListening, stopListening, speak, stopSpeaking } = useVoice()
  const { sendMessage } = useStream()

  const [voiceState, setVoiceState] = useState<VoiceState>('idle')
  const [transcript, setTranscript] = useState('')
  const [turns, setTurns] = useState<VoiceTurn[]>([])
  const [showSettings, setShowSettings] = useState(false)
  const [showKeyboard, setShowKeyboard] = useState(false)
  const [keyboardInput, setKeyboardInput] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  // Voice settings
  const [voiceSpeed, setVoiceSpeed] = useState(1.0)
  const [voicePitch, setVoicePitch] = useState(1.0)
  const [selectedVoice, setSelectedVoice] = useState('')
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [wakeWord, setWakeWord] = useState(false)

  const turnsEndRef = useRef<HTMLDivElement>(null)
  const holdTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Ensure conversation exists
  useEffect(() => {
    if (!activeConversationId) {
      const id = createConversation()
      setActiveConversation(id)
    }
  }, [])

  // Scroll to bottom
  useEffect(() => {
    turnsEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [turns])

  // Keyboard shortcut: Space to talk
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !showKeyboard && voiceState === 'idle') {
        e.preventDefault()
        handleStartListening()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && voiceState === 'listening') {
        e.preventDefault()
        handleStopListening()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [voiceState, showKeyboard])

  const handleStopListening = useCallback(() => {
    stopListening()
  }, [stopListening])

  const handleStartListening = useCallback(() => {
    setErrorMsg('')
    setTranscript('')

    const SpeechRecognition =
      window.SpeechRecognition ||
      (window as unknown as Record<string, typeof SpeechRecognition>).webkitSpeechRecognition

    if (!SpeechRecognition) {
      setVoiceState('error')
      setErrorMsg('Speech recognition not supported in this browser. Try Chrome.')
      return
    }

    startListening(
      async (result) => {
        setTranscript(result)
        await processVoiceInput(result)
      },
      () => {
        if (voiceState === 'listening') setVoiceState('idle')
      }
    )
    setVoiceState('listening')
  }, [startListening, voiceState])

  const processVoiceInput = async (text: string) => {
    if (!text.trim() || !activeConversationId) return

    setVoiceState('processing')

    const conv = getActiveConversation()
    const history = conv?.messages || []

    let aiResponse = ''

    // Intercept the stream to capture full response
    const originalAddMsg = useChatStore.getState().addMessage
    const originalUpdateMsg = useChatStore.getState().updateLastMessage
    const originalFinalize = useChatStore.getState().finalizeMessage

    // Use streaming — watch for last assistant message
    await sendMessage(activeConversationId, text, history)

    // After stream, grab last assistant message
    const updatedConv = useChatStore.getState().getActiveConversation()
    const lastMsg = updatedConv?.messages.findLast((m) => m.role === 'assistant')
    aiResponse = lastMsg?.content || ''

    const newTurn: VoiceTurn = {
      id: `turn_${Date.now()}`,
      userText: text,
      aiText: aiResponse,
      timestamp: new Date(),
      model: settings.selectedModel,
    }
    setTurns((prev) => [...prev, newTurn])
    setTranscript('')

    if (autoSpeak && aiResponse) {
      setVoiceState('speaking')
      speakText(aiResponse)
    } else {
      setVoiceState('idle')
    }
  }

  const speakText = useCallback(
    (text: string) => {
      if (!window.speechSynthesis) return
      window.speechSynthesis.cancel()

      // Strip markdown for cleaner TTS
      const clean = text
        .replace(/#{1,6}\s/g, '')
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/`{1,3}[^`]*`{1,3}/g, 'code block')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim()
        .slice(0, 1000)

      const utterance = new SpeechSynthesisUtterance(clean)
      utterance.rate = voiceSpeed
      utterance.pitch = voicePitch

      if (selectedVoice) {
        const voices = window.speechSynthesis.getVoices()
        const v = voices.find((v) => v.name === selectedVoice)
        if (v) utterance.voice = v
      }

      utterance.onstart = () => setVoiceState('speaking')
      utterance.onend = () => setVoiceState('idle')
      utterance.onerror = () => setVoiceState('idle')

      window.speechSynthesis.speak(utterance)
    },
    [voiceSpeed, voicePitch, selectedVoice]
  )

  const handleInterrupt = () => {
    if (voiceState === 'speaking') {
      window.speechSynthesis.cancel()
      setVoiceState('idle')
    } else if (voiceState === 'listening') {
      handleStopListening()
      setVoiceState('idle')
    }
  }

  const handleKeyboardSend = async () => {
    if (!keyboardInput.trim()) return
    const text = keyboardInput.trim()
    setKeyboardInput('')
    setTranscript(text)
    await processVoiceInput(text)
  }

  const handleClearHistory = () => {
    setTurns([])
    setTranscript('')
    setVoiceState('idle')
  }

  const meta = STATE_META[voiceState]
  const isActive = voiceState === 'listening'
  const isSpeakingState = voiceState === 'speaking'

  return (
    <div className="min-h-screen bg-neuro-bg grid-bg flex flex-col">
      {/* Ambient BG */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[200px]"
          animate={{
            background: isActive
              ? 'radial-gradient(circle, rgba(244,114,182,0.12), transparent 70%)'
              : isSpeakingState
              ? 'radial-gradient(circle, rgba(0,255,136,0.1), transparent 70%)'
              : 'radial-gradient(circle, rgba(0,245,255,0.07), transparent 70%)',
          }}
          transition={{ duration: 0.8 }}
          style={{ width: 700, height: 700 }}
        />
      </div>

      {/* Navbar */}
      <nav className="glass-dark border-b border-neuro-border px-6 h-16 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-4">
          <a href="/chat" className="flex items-center gap-1.5 text-neuro-muted hover:text-neuro-cyan transition-colors text-xs font-mono">
            <RiArrowLeftLine size={14} /> BACK
          </a>
          <div className="w-px h-4 bg-neuro-border" />
          <div className="flex items-center gap-2">
            <RiMicLine className="text-neuro-pink" size={16} />
            <span className="font-display text-sm font-bold text-neuro-text tracking-widest">
              VOICE <span className="text-neuro-pink">ENGINE</span>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {turns.length > 0 && (
            <button
              onClick={handleClearHistory}
              className="p-2 rounded-lg text-neuro-muted hover:text-red-400 transition-colors"
              title="Clear history"
            >
              <RiDeleteBinLine size={15} />
            </button>
          )}
          <button
            onClick={() => setShowKeyboard(!showKeyboard)}
            className={`p-2 rounded-lg transition-all duration-200 ${showKeyboard ? 'text-neuro-cyan bg-neuro-cyan/10' : 'text-neuro-muted hover:text-neuro-text'}`}
            title="Type instead"
          >
            <RiKeyboardLine size={15} />
          </button>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-lg transition-all duration-200 ${showSettings ? 'text-neuro-cyan bg-neuro-cyan/10' : 'text-neuro-muted hover:text-neuro-text'}`}
            title="Voice settings"
          >
            <RiSettingsLine size={15} />
          </button>
        </div>
      </nav>

      {/* Body */}
      <div className="flex-1 flex gap-6 px-6 py-6 overflow-hidden max-w-6xl mx-auto w-full">
        {/* Main column */}
        <div className="flex-1 flex flex-col gap-6 min-w-0">

          {/* Orb + controls card */}
          <motion.div
            className="glass rounded-3xl p-8 flex flex-col items-center relative overflow-hidden"
            layout
          >
            <div className="absolute inset-0 pointer-events-none">
              <div className="scan-line" />
            </div>

            {/* Status badge */}
            <motion.div
              className="mb-6 inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-mono tracking-widest"
              animate={{
                borderColor: `${meta.color}40`,
                background: `${meta.color}0d`,
                color: meta.color,
              }}
              transition={{ duration: 0.4 }}
              style={{ border: '1px solid' }}
            >
              <motion.span
                className="w-1.5 h-1.5 rounded-full"
                animate={{ background: meta.color, opacity: [1, 0.4, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
              />
              {meta.label}
            </motion.div>

            {/* Orb */}
            <div className="relative mb-6">
              {/* Click ripple on listening */}
              <AnimatePresence>
                {isActive && (
                  <>
                    {[0, 1, 2].map((i) => (
                      <motion.div
                        key={i}
                        className="absolute inset-0 rounded-full border"
                        style={{ borderColor: 'rgba(244,114,182,0.3)' }}
                        initial={{ scale: 1, opacity: 0.8 }}
                        animate={{ scale: 2 + i * 0.4, opacity: 0 }}
                        transition={{
                          duration: 1.5,
                          repeat: Infinity,
                          delay: i * 0.4,
                          ease: 'easeOut',
                        }}
                      />
                    ))}
                  </>
                )}
              </AnimatePresence>

              <motion.div
                animate={{ scale: voiceState === 'processing' ? [1, 1.04, 1] : 1 }}
                transition={{ duration: 0.6, repeat: voiceState === 'processing' ? Infinity : 0 }}
              >
                <Orb
                  size="xl"
                  isActive={voiceState !== 'idle' && voiceState !== 'error'}
                  isListening={isActive}
                  isSpeaking={isSpeakingState}
                  className="cursor-pointer"
                />
              </motion.div>
            </div>

            {/* Subtext */}
            <motion.p
              className="text-sm font-body mb-6 text-center"
              animate={{ color: meta.color + '99' }}
            >
              {meta.subtext}
            </motion.p>

            {/* Transcript live display */}
            <AnimatePresence>
              {transcript && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="w-full max-w-lg mb-5 px-4 py-3 rounded-xl text-sm text-neuro-text font-body text-center"
                  style={{
                    background: 'rgba(0,245,255,0.05)',
                    border: '1px solid rgba(0,245,255,0.15)',
                  }}
                >
                  <span className="italic">&ldquo;{transcript}&rdquo;</span>
                  <span className="cursor-blink" />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Error */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl mb-4 text-xs font-body"
                  style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)', color: '#f87171' }}
                >
                  <RiErrorWarningLine size={14} />
                  {errorMsg}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Waveform */}
            <div className="w-full max-w-lg mb-6">
              <WaveformCanvas
                isActive={isActive || isSpeakingState}
                color={isActive ? '#f472b6' : isSpeakingState ? '#00ff88' : '#00f5ff'}
              />
            </div>

            {/* Control buttons */}
            <div className="flex items-center gap-4">
              {/* Stop/interrupt */}
              <AnimatePresence>
                {(voiceState === 'listening' || voiceState === 'speaking') && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0 }}
                    onClick={handleInterrupt}
                    className="w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200"
                    style={{
                      background: 'rgba(248,113,113,0.1)',
                      border: '1px solid rgba(248,113,113,0.3)',
                      color: '#f87171',
                    }}
                    whileHover={{ scale: 1.1, boxShadow: '0 0 20px rgba(248,113,113,0.3)' }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <RiVolumeMuteLine size={18} />
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Main mic button */}
              <motion.button
                onMouseDown={() => voiceState === 'idle' && handleStartListening()}
                onMouseUp={() => voiceState === 'listening' && handleStopListening()}
                onTouchStart={(e) => { e.preventDefault(); voiceState === 'idle' && handleStartListening() }}
                onTouchEnd={(e) => { e.preventDefault(); voiceState === 'listening' && handleStopListening() }}
                className="w-20 h-20 rounded-full flex items-center justify-center relative select-none"
                animate={
                  isActive
                    ? { boxShadow: ['0 0 0px rgba(244,114,182,0)', '0 0 40px rgba(244,114,182,0.5)', '0 0 0px rgba(244,114,182,0)'] }
                    : voiceState === 'processing'
                    ? { boxShadow: '0 0 30px rgba(251,191,36,0.4)' }
                    : {}
                }
                transition={{ duration: 1, repeat: isActive ? Infinity : 0 }}
                style={{
                  background: isActive
                    ? 'linear-gradient(135deg, #f472b6, #a855f7)'
                    : voiceState === 'processing'
                    ? 'linear-gradient(135deg, #fbbf24, #f59e0b)'
                    : 'linear-gradient(135deg, #00f5ff, #a855f7)',
                }}
                whileHover={{ scale: voiceState === 'idle' ? 1.08 : 1 }}
                whileTap={{ scale: 0.95 }}
              >
                <AnimatePresence mode="wait">
                  {voiceState === 'processing' ? (
                    <motion.div key="proc" className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : isActive ? (
                    <motion.div key="active" initial={{ scale: 0 }} animate={{ scale: 1 }}>
                      <RiMicOffLine size={28} color="white" />
                    </motion.div>
                  ) : (
                    <motion.div key="idle" initial={{ scale: 0 }} animate={{ scale: 1 }}>
                      <RiMicLine size={28} color="rgba(4,4,10,0.9)" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>

              {/* TTS replay last */}
              <AnimatePresence>
                {turns.length > 0 && voiceState === 'idle' && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0 }}
                    onClick={() => speakText(turns.at(-1)!.aiText)}
                    className="w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200"
                    style={{
                      background: 'rgba(0,255,136,0.1)',
                      border: '1px solid rgba(0,255,136,0.3)',
                      color: '#00ff88',
                    }}
                    whileHover={{ scale: 1.1, boxShadow: '0 0 20px rgba(0,255,136,0.3)' }}
                    whileTap={{ scale: 0.95 }}
                    title="Replay last response"
                  >
                    <RiVolumeUpLine size={18} />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            {/* Spacebar hint */}
            <p className="text-[10px] text-neuro-text-dim font-mono mt-5 tracking-wider">
              HOLD <kbd className="px-1.5 py-0.5 rounded" style={{ background: 'rgba(26,26,48,1)', border: '1px solid rgba(74,74,106,0.5)' }}>SPACE</kbd> TO SPEAK
            </p>
          </motion.div>

          {/* Keyboard input */}
          <AnimatePresence>
            {showKeyboard && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="glass rounded-2xl p-4"
              >
                <p className="text-[10px] font-mono text-neuro-muted mb-3 uppercase tracking-wider">Type your message</p>
                <div className="flex gap-2">
                  <input
                    value={keyboardInput}
                    onChange={(e) => setKeyboardInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleKeyboardSend() }}
                    placeholder="Type here and press Enter..."
                    className="flex-1 bg-neuro-panel border border-neuro-border rounded-xl px-4 py-2.5 text-sm text-neuro-text font-body outline-none focus:border-neuro-cyan/40 placeholder-neuro-muted transition-colors"
                  />
                  <motion.button
                    onClick={handleKeyboardSend}
                    disabled={!keyboardInput.trim()}
                    className="px-4 py-2.5 rounded-xl text-sm transition-all"
                    style={
                      keyboardInput.trim()
                        ? { background: 'linear-gradient(135deg, #00f5ff, #a855f7)', color: '#04040a' }
                        : { background: 'rgba(26,26,48,1)', color: '#4a4a6a' }
                    }
                    whileHover={keyboardInput.trim() ? { scale: 1.04 } : {}}
                    whileTap={keyboardInput.trim() ? { scale: 0.96 } : {}}
                  >
                    <RiSendPlane2Line size={16} />
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Turn history */}
          {turns.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="glass rounded-2xl overflow-hidden"
            >
              <div className="px-5 py-3 border-b border-neuro-border flex items-center justify-between">
                <span className="font-display text-xs font-bold text-neuro-text tracking-widest">
                  VOICE HISTORY
                </span>
                <span
                  className="text-[10px] font-mono px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(244,114,182,0.08)', border: '1px solid rgba(244,114,182,0.2)', color: '#f472b6' }}
                >
                  {turns.length} turns
                </span>
              </div>
              <div className="p-4 space-y-3 max-h-[40vh] overflow-y-auto">
                <AnimatePresence>
                  {turns.map((t, i) => (
                    <VoiceTurnCard key={t.id} turn={t} index={i} onSpeak={speakText} />
                  ))}
                </AnimatePresence>
                <div ref={turnsEndRef} />
              </div>
            </motion.div>
          )}
        </div>

        {/* Settings panel */}
        <AnimatePresence>
          {showSettings && (
            <SettingsPanel
              onClose={() => setShowSettings(false)}
              voiceSpeed={voiceSpeed} setVoiceSpeed={setVoiceSpeed}
              voicePitch={voicePitch} setVoicePitch={setVoicePitch}
              selectedVoice={selectedVoice} setSelectedVoice={setSelectedVoice}
              autoSpeak={autoSpeak} setAutoSpeak={setAutoSpeak}
              wakeWord={wakeWord} setWakeWord={setWakeWord}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
