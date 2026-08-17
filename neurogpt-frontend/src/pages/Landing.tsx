import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Orb from '../components/Orb'
import {
  RiBrainLine, RiSearchLine, RiToolsLine, RiMicLine,
  RiFileTextLine, RiFlashlightLine, RiArrowRightLine, RiGithubLine,
} from 'react-icons/ri'

// Floating particle
function Particle({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  return (
    <motion.div
      className="absolute rounded-full pointer-events-none"
      style={{
        left: `${x}%`, top: `${y}%`,
        width: size, height: size,
        background: Math.random() > 0.5 ? '#00f5ff' : '#a855f7',
        boxShadow: `0 0 ${size * 3}px currentColor`,
      }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{
        opacity: [0, 0.8, 0],
        scale: [0, 1, 0],
        y: [0, -60, -120],
      }}
      transition={{
        duration: 4 + Math.random() * 3,
        delay,
        repeat: Infinity,
        repeatDelay: Math.random() * 5,
      }}
    />
  )
}

const features = [
  {
    icon: RiBrainLine,
    title: 'Neural Memory',
    desc: 'Remembers your preferences, past conversations, and context. Gets smarter with every interaction.',
    color: '#00f5ff',
  },
  {
    icon: RiSearchLine,
    title: 'RAG Documents',
    desc: 'Upload PDFs, DOCX, and text files. Ask questions, get answers from your own knowledge base.',
    color: '#a855f7',
  },
  {
    icon: RiToolsLine,
    title: 'Tool Calling Agent',
    desc: 'Web search, calculator, code execution, weather, Wikipedia — AI picks the right tool automatically.',
    color: '#f472b6',
  },
  {
    icon: RiMicLine,
    title: 'Voice Assistant',
    desc: 'Full speech-to-text and text-to-speech. Push-to-talk with live waveform visualization.',
    color: '#00ff88',
  },
  {
    icon: RiFileTextLine,
    title: 'Multimodal Input',
    desc: 'Upload images, run OCR, analyze screenshots and documents in context.',
    color: '#fbbf24',
  },
  {
    icon: RiFlashlightLine,
    title: 'Token Streaming',
    desc: 'Real-time token streaming with markdown rendering, code highlighting, and table support.',
    color: '#60a5fa',
  },
]

const personalities = [
  { name: 'JARVIS', desc: 'Intelligent assistant', color: '#00f5ff' },
  { name: 'TUTOR', desc: 'Patient educator',      color: '#a855f7' },
  { name: 'HACKER', desc: 'Code expert',          color: '#00ff88' },
  { name: 'ANALYST', desc: 'Data-driven',         color: '#fbbf24' },
  { name: 'CREATIVE', desc: 'Imaginative',        color: '#f472b6' },
]

export default function Landing() {
  const navigate = useNavigate()
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Canvas starfield
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.2,
      speed: 0.1 + Math.random() * 0.3,
      opacity: Math.random(),
    }))

    let raf: number
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (const s of stars) {
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(200, 200, 240, ${s.opacity})`
        ctx.fill()
        s.opacity += (Math.random() - 0.5) * 0.02
        s.opacity = Math.max(0.05, Math.min(0.9, s.opacity))
      }
      raf = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  const particles = Array.from({ length: 20 }, (_, i) => ({
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: 2 + Math.random() * 3,
    delay: i * 0.5,
  }))

  return (
    <div className="min-h-screen bg-neuro-bg grid-bg overflow-x-hidden relative">
      {/* Starfield */}
      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none opacity-40" />

      {/* Ambient gradients */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px] opacity-20"
          style={{ width: 600, height: 600, background: 'radial-gradient(circle, #00f5ff, transparent 70%)' }}
        />
        <div
          className="absolute bottom-1/4 right-1/4 rounded-full blur-[160px] opacity-15"
          style={{ width: 500, height: 500, background: 'radial-gradient(circle, #a855f7, transparent 70%)' }}
        />
      </div>

      {/* Particles */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {particles.map((p, i) => <Particle key={i} {...p} />)}
      </div>

      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass-dark border-b border-neuro-border">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Orb size="sm" isActive className="scale-[0.45] -mx-4" />
            <span className="font-display text-base font-bold text-neuro-cyan tracking-[0.2em]">
              NEURO<span className="text-neuro-purple">GPT</span>
            </span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-xs text-neuro-text-dim font-body">
            {['Features', 'Docs', 'Pricing', 'GitHub'].map((link) => (
              <a key={link} href="#" className="hover:text-neuro-cyan transition-colors tracking-wider">
                {link}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              className="text-xs text-neuro-text-dim hover:text-neuro-cyan transition-colors font-body px-4 py-2"
              onClick={() => navigate('/chat')}
            >
              Sign in
            </button>
            <motion.button
              className="btn-primary px-5 py-2 rounded-lg text-xs text-neuro-cyan font-body tracking-wider"
              onClick={() => navigate('/chat')}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
            >
              Launch App →
            </motion.button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative min-h-screen flex flex-col items-center justify-center px-6 pt-24 pb-20">
        {/* Status badge */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-8 inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-mono tracking-widest"
          style={{
            background: 'rgba(0, 245, 255, 0.06)',
            border: '1px solid rgba(0, 245, 255, 0.2)',
            color: '#00f5ff',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full bg-neuro-green animate-pulse"
          />
          SYSTEM ONLINE — v2.0 NEURAL CORE ACTIVE
        </motion.div>

        {/* Orb */}
        <motion.div
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
          className="mb-10"
        >
          <Orb size="xl" isActive />
        </motion.div>

        {/* Headline */}
        <motion.h1
          className="text-center font-display font-black leading-none mb-6"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.7 }}
        >
          <span className="block text-5xl md:text-7xl lg:text-8xl gradient-text mb-2">
            NEURAL
          </span>
          <span className="block text-5xl md:text-7xl lg:text-8xl text-neuro-text">
            INTELLIGENCE
          </span>
          <span
            className="block text-2xl md:text-3xl lg:text-4xl mt-3 font-light tracking-[0.3em]"
            style={{ color: 'rgba(200, 200, 240, 0.4)' }}
          >
            PLATFORM
          </span>
        </motion.h1>

        {/* Subline */}
        <motion.p
          className="text-center text-neuro-text-dim font-body max-w-2xl text-base md:text-lg leading-relaxed mb-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
        >
          Your personal AI powerhouse with <span className="text-neuro-cyan">persistent memory</span>,{' '}
          <span className="text-neuro-purple">RAG documents</span>, autonomous{' '}
          <span className="text-neuro-pink">tool calling</span>, and real-time streaming —
          all in one premium platform.
        </motion.p>

        {/* CTAs */}
        <motion.div
          className="flex flex-col sm:flex-row gap-4 items-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
        >
          <motion.button
            onClick={() => navigate('/chat')}
            className="group flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-body font-medium text-neuro-bg"
            style={{ background: 'linear-gradient(135deg, #00f5ff, #a855f7)' }}
            whileHover={{ scale: 1.04, boxShadow: '0 0 30px rgba(0,245,255,0.4)' }}
            whileTap={{ scale: 0.97 }}
          >
            Start Chatting
            <RiArrowRightLine className="group-hover:translate-x-1 transition-transform" />
          </motion.button>

          <motion.button
            className="btn-primary flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-body text-neuro-cyan"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
          >
            <RiGithubLine />
            View on GitHub
          </motion.button>
        </motion.div>

        {/* Stats bar */}
        <motion.div
          className="mt-16 grid grid-cols-3 gap-8 md:gap-16"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1 }}
        >
          {[
            { num: '8+', label: 'AI Tools' },
            { num: '5',  label: 'Personalities' },
            { num: '∞',  label: 'Memory' },
          ].map(({ num, label }) => (
            <div key={label} className="text-center">
              <div className="font-display text-3xl font-bold gradient-text">{num}</div>
              <div className="text-xs text-neuro-muted font-mono tracking-widest mt-1 uppercase">{label}</div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* Features */}
      <section className="relative py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <p className="text-[11px] font-mono tracking-[0.3em] text-neuro-muted mb-3">CAPABILITIES</p>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-neuro-text">
              Built for the{' '}
              <span className="gradient-text">Future of AI</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="corner-box glass p-6 rounded-xl hover:border-opacity-30 transition-all duration-300 group"
                style={{ borderColor: `${f.color}14` }}
                whileHover={{ y: -4, borderColor: `${f.color}33` }}
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center mb-4"
                  style={{ background: `${f.color}14`, border: `1px solid ${f.color}30` }}
                >
                  <f.icon size={18} style={{ color: f.color }} />
                </div>
                <h3
                  className="font-display text-sm font-bold mb-2 tracking-wider"
                  style={{ color: f.color }}
                >
                  {f.title}
                </h3>
                <p className="text-xs text-neuro-text-dim font-body leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Personalities */}
      <section className="py-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <p className="text-[11px] font-mono tracking-[0.3em] text-neuro-muted mb-3">PERSONALITY MODES</p>
            <h2 className="font-display text-3xl font-bold text-neuro-text mb-12">
              Choose your <span className="gradient-text">AI persona</span>
            </h2>
            <div className="flex flex-wrap justify-center gap-3">
              {personalities.map((p, i) => (
                <motion.div
                  key={p.name}
                  initial={{ opacity: 0, scale: 0.8 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="px-5 py-3 rounded-xl font-mono text-xs cursor-pointer transition-all duration-200"
                  style={{
                    background: `${p.color}0d`,
                    border: `1px solid ${p.color}30`,
                    color: p.color,
                  }}
                  whileHover={{
                    scale: 1.06,
                    boxShadow: `0 0 20px ${p.color}30`,
                  }}
                >
                  <div className="font-bold tracking-widest">{p.name}</div>
                  <div className="opacity-60 text-[10px] mt-0.5">{p.desc}</div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="glass rounded-2xl p-12 corner-box relative overflow-hidden"
          >
            <div
              className="absolute inset-0 opacity-5"
              style={{ background: 'radial-gradient(circle at 50% 50%, #00f5ff, transparent 70%)' }}
            />
            <Orb size="md" isActive className="mx-auto mb-8" />
            <h2 className="font-display text-3xl font-bold gradient-text mb-4">
              Ready to go neural?
            </h2>
            <p className="text-neuro-text-dim font-body mb-8 text-sm">
              Connect your OpenAI key and launch your personal AI platform in minutes.
            </p>
            <motion.button
              onClick={() => navigate('/chat')}
              className="px-10 py-4 rounded-xl text-sm font-body font-medium text-neuro-bg"
              style={{ background: 'linear-gradient(135deg, #00f5ff, #a855f7)' }}
              whileHover={{ scale: 1.05, boxShadow: '0 0 40px rgba(0,245,255,0.4)' }}
              whileTap={{ scale: 0.97 }}
            >
              Launch NeuroGPT →
            </motion.button>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neuro-border py-8 px-6 text-center">
        <p className="text-[11px] text-neuro-text-dim font-mono">
          NEUROGPT © {new Date().getFullYear()} — NEURAL INTELLIGENCE PLATFORM — BUILT FOR THE FUTURE
        </p>
      </footer>
    </div>
  )
}
