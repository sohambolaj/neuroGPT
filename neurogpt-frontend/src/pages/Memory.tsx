import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useChatStore } from '../store/chatStore'
import type { Memory } from '../types'
import {
  RiBrainLine, RiDeleteBinLine, RiAddLine, RiSearchLine,
  RiFlashlightLine, RiTimeLine, RiArrowLeftLine, RiFilterLine,
  RiCheckLine, RiCloseLine, RiInformationLine, RiPushpinLine,
  RiBarChartLine, RiShieldLine,
} from 'react-icons/ri'
import { RadialBarChart, RadialBar, ResponsiveContainer, Tooltip, PieChart, Pie, Cell } from 'recharts'

// ── Types ─────────────────────────────────────────────────────────────

type MemoryType = 'all' | 'preference' | 'fact' | 'context'

const TYPE_META: Record<string, { color: string; bg: string; border: string; label: string; icon: string }> = {
  preference: { color: '#00f5ff', bg: 'rgba(0,245,255,0.07)',   border: 'rgba(0,245,255,0.2)',   label: 'Preference', icon: '⭐' },
  fact:       { color: '#a855f7', bg: 'rgba(168,85,247,0.07)',  border: 'rgba(168,85,247,0.2)',  label: 'Fact',       icon: '🔮' },
  context:    { color: '#00ff88', bg: 'rgba(0,255,136,0.07)',   border: 'rgba(0,255,136,0.2)',   label: 'Context',    icon: '🌐' },
}

// ── Animated token ring ───────────────────────────────────────────────

function TokenRing({
  used,
  limit,
  size = 180,
}: {
  used: number
  limit: number
  size?: number
}) {
  const pct = Math.min((used / limit) * 100, 100)
  const color = pct > 80 ? '#f472b6' : pct > 50 ? '#fbbf24' : '#00f5ff'
  const strokeWidth = 10
  const r = (size - strokeWidth * 2) / 2
  const circ = 2 * Math.PI * r
  const dash = (pct / 100) * circ

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      {/* BG ring */}
      <svg width={size} height={size} className="absolute inset-0 rotate-[-90deg]">
        <circle
          cx={size / 2} cy={size / 2} r={r}
          strokeWidth={strokeWidth}
          stroke="rgba(26,26,48,1)"
          fill="none"
        />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r}
          strokeWidth={strokeWidth}
          stroke={color}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ - dash }}
          transition={{ duration: 1.5, ease: 'easeOut', delay: 0.3 }}
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      {/* Center text */}
      <div className="relative text-center z-10">
        <motion.div
          className="font-display font-bold leading-none"
          style={{ fontSize: size * 0.16, color }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {(used / 1000).toFixed(1)}k
        </motion.div>
        <div className="font-mono text-neuro-muted" style={{ fontSize: size * 0.07 }}>
          / {(limit / 1000).toFixed(0)}k
        </div>
        <div className="font-mono mt-1" style={{ fontSize: size * 0.085, color }}>
          {pct.toFixed(1)}%
        </div>
      </div>
    </div>
  )
}

// ── Mini spark bar ─────────────────────────────────────────────────────

function SparkBar({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(...data, 1)
  return (
    <div className="flex items-end gap-0.5 h-8">
      {data.map((v, i) => (
        <motion.div
          key={i}
          className="rounded-sm flex-1"
          style={{ background: color, opacity: 0.3 + (v / max) * 0.7 }}
          initial={{ height: 0 }}
          animate={{ height: `${(v / max) * 100}%` }}
          transition={{ duration: 0.5, delay: i * 0.04 }}
        />
      ))}
    </div>
  )
}

// ── Memory card ────────────────────────────────────────────────────────

function MemoryCard({
  memory,
  onDelete,
  index,
}: {
  memory: Memory
  onDelete: (id: string) => void
  index: number
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const meta = TYPE_META[memory.type] || TYPE_META.fact

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, y: -8 }}
      transition={{ duration: 0.3, delay: index * 0.04 }}
      className="group relative rounded-xl p-4 transition-all duration-300"
      style={{
        background: meta.bg,
        border: `1px solid ${meta.border}`,
      }}
      whileHover={{ y: -2, borderColor: meta.color.replace(')', ', 0.4)').replace('rgb', 'rgba') }}
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-sm">{meta.icon}</span>
          <span
            className="text-[10px] font-mono tracking-widest px-2 py-0.5 rounded-full uppercase"
            style={{ background: meta.bg, border: `1px solid ${meta.border}`, color: meta.color }}
          >
            {meta.label}
          </span>
        </div>

        {/* Delete controls */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          {confirmDelete ? (
            <>
              <button
                onClick={() => onDelete(memory.id)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono text-red-400 bg-red-400/10 border border-red-400/30 hover:bg-red-400/20 transition-colors"
              >
                <RiCheckLine size={10} /> confirm
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="p-1 rounded-lg text-neuro-muted hover:text-neuro-text transition-colors"
              >
                <RiCloseLine size={14} />
              </button>
            </>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="p-1.5 rounded-lg text-neuro-muted hover:text-red-400 transition-colors"
              title="Delete memory"
            >
              <RiDeleteBinLine size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <p className="text-sm text-neuro-text font-body leading-relaxed">{memory.content}</p>

      {/* Footer */}
      <div className="flex items-center justify-between mt-3">
        <span className="text-[10px] text-neuro-text-dim font-mono">
          {new Date(memory.createdAt).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', year: 'numeric',
          })}
        </span>
        {/* Importance dots */}
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((dot) => (
            <div
              key={dot}
              className="w-1 h-1 rounded-full"
              style={{
                background: dot <= 3 ? meta.color : 'rgba(74,74,106,0.4)',
                boxShadow: dot <= 3 ? `0 0 4px ${meta.color}` : 'none',
              }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  )
}

// ── Token breakdown item ───────────────────────────────────────────────

function TokenBreakdownRow({
  label, value, total, color, delay,
}: {
  label: string; value: number; total: number; color: string; delay: number
}) {
  const pct = total > 0 ? (value / total) * 100 : 0
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
    >
      <div className="flex items-center justify-between text-xs mb-1.5">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
          <span className="text-neuro-text font-body">{label}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-neuro-text-dim">{(value / 1000).toFixed(1)}k</span>
          <span className="font-mono w-10 text-right" style={{ color }}>{pct.toFixed(1)}%</span>
        </div>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden mb-3" style={{ background: 'rgba(26,26,48,1)' }}>
        <motion.div
          className="h-full rounded-full"
          style={{ background: color, boxShadow: `0 0 6px ${color}40` }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, delay: delay + 0.2, ease: 'easeOut' }}
        />
      </div>
    </motion.div>
  )
}

// ── Main Memory Page ───────────────────────────────────────────────────

export default function MemoryPage() {
  const { memories, addMemory, deleteMemory } = useChatStore()

  const [filter, setFilter] = useState<MemoryType>('all')
  const [search, setSearch] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [newContent, setNewContent] = useState('')
  const [newType, setNewType] = useState<'preference' | 'fact' | 'context'>('fact')
  const [addSuccess, setAddSuccess] = useState(false)

  // Mock token data (would come from API)
  const tokenData = {
    used:        memories.length * 420 + 12800,
    limit:       100000,
    chatTokens:  memories.length * 200 + 8400,
    ragTokens:   memories.length * 120 + 2800,
    memTokens:   memories.length * 80  + 1200,
    toolTokens:  400,
  }

  // Daily usage spark (mock)
  const dailyUsage = [120, 340, 280, 560, 420, 680, 510, 390, 720, 460, 830, 640, 500, 610]

  const filtered = memories.filter((m) => {
    const matchType = filter === 'all' || m.type === filter
    const matchSearch = !search || m.content.toLowerCase().includes(search.toLowerCase())
    return matchType && matchSearch
  })

  const counts = {
    all:        memories.length,
    preference: memories.filter((m) => m.type === 'preference').length,
    fact:       memories.filter((m) => m.type === 'fact').length,
    context:    memories.filter((m) => m.type === 'context').length,
  }

  const handleAdd = () => {
    if (!newContent.trim()) return
    const mem: Memory = {
      id: `mem_${Date.now()}`,
      content: newContent.trim(),
      type: newType,
      createdAt: new Date(),
    }
    addMemory(mem)
    setNewContent('')
    setAddSuccess(true)
    setTimeout(() => {
      setAddSuccess(false)
      setShowAddModal(false)
    }, 1000)
  }

  const handleDelete = (id: string) => {
    deleteMemory(id)
  }

  const pieData = [
    { name: 'Chat',   value: tokenData.chatTokens,  color: '#00f5ff' },
    { name: 'RAG',    value: tokenData.ragTokens,   color: '#a855f7' },
    { name: 'Memory', value: tokenData.memTokens,   color: '#00ff88' },
    { name: 'Tools',  value: tokenData.toolTokens,  color: '#fbbf24' },
  ]

  return (
    <div className="min-h-screen bg-neuro-bg grid-bg">
      {/* Ambient glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute top-0 left-1/3 rounded-full blur-[160px] opacity-10"
          style={{ width: 500, height: 500, background: 'radial-gradient(circle, #a855f7, transparent 70%)' }}
        />
        <div
          className="absolute bottom-0 right-1/4 rounded-full blur-[120px] opacity-8"
          style={{ width: 400, height: 400, background: 'radial-gradient(circle, #00f5ff, transparent 70%)' }}
        />
      </div>

      {/* Navbar */}
      <nav className="glass-dark border-b border-neuro-border px-6 h-16 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <a
            href="/chat"
            className="flex items-center gap-1.5 text-neuro-muted hover:text-neuro-cyan transition-colors text-xs font-mono"
          >
            <RiArrowLeftLine size={14} /> BACK
          </a>
          <div className="w-px h-4 bg-neuro-border" />
          <div className="flex items-center gap-2">
            <RiBrainLine className="text-neuro-purple" size={16} />
            <span className="font-display text-sm font-bold text-neuro-text tracking-widest">
              MEMORY <span className="text-neuro-purple">BANK</span>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono"
            style={{ background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.2)', color: '#a855f7' }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-neuro-purple animate-pulse" />
            {memories.length} STORED
          </div>
          <motion.button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center gap-2 px-4 py-2 rounded-lg text-xs text-neuro-cyan font-body"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
          >
            <RiAddLine size={14} />
            Add Memory
          </motion.button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Top stats row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">

          {/* Token ring card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-6 flex flex-col items-center relative overflow-hidden corner-box"
          >
            <div className="absolute inset-0 opacity-5" style={{ background: 'radial-gradient(circle at 50% 30%, #00f5ff, transparent 60%)' }} />
            <p className="font-mono text-[10px] text-neuro-muted tracking-widest uppercase mb-4 self-start">
              Token Usage
            </p>
            <TokenRing used={tokenData.used} limit={tokenData.limit} size={160} />
            <div className="mt-4 grid grid-cols-2 gap-3 w-full">
              {[
                { label: 'Used',      val: `${(tokenData.used / 1000).toFixed(1)}k`,  color: '#00f5ff' },
                { label: 'Remaining', val: `${((tokenData.limit - tokenData.used) / 1000).toFixed(1)}k`, color: '#00ff88' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="text-center p-2 rounded-lg"
                  style={{ background: 'rgba(10,10,20,0.6)', border: '1px solid rgba(26,26,48,1)' }}
                >
                  <div className="font-display text-lg font-bold" style={{ color: s.color }}>{s.val}</div>
                  <div className="text-[10px] text-neuro-muted font-mono">{s.label}</div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Token breakdown */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass rounded-2xl p-6 corner-box"
          >
            <div className="flex items-center justify-between mb-5">
              <p className="font-mono text-[10px] text-neuro-muted tracking-widest uppercase">Breakdown</p>
              <RiBarChartLine size={14} className="text-neuro-muted" />
            </div>
            <TokenBreakdownRow label="Chat"   value={tokenData.chatTokens} total={tokenData.used} color="#00f5ff" delay={0.2} />
            <TokenBreakdownRow label="RAG"    value={tokenData.ragTokens}  total={tokenData.used} color="#a855f7" delay={0.3} />
            <TokenBreakdownRow label="Memory" value={tokenData.memTokens}  total={tokenData.used} color="#00ff88" delay={0.4} />
            <TokenBreakdownRow label="Tools"  value={tokenData.toolTokens} total={tokenData.used} color="#fbbf24" delay={0.5} />

            {/* Mini pie */}
            <div className="mt-3 h-16">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={20}
                    outerRadius={30}
                    dataKey="value"
                    strokeWidth={0}
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} opacity={0.85} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => [`${(val / 1000).toFixed(1)}k tokens`, '']}
                    contentStyle={{
                      background: '#0a0a14',
                      border: '1px solid rgba(0,245,255,0.2)',
                      borderRadius: '8px',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono',
                      color: '#c8c8e0',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Daily usage + memory stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="glass rounded-2xl p-6 corner-box flex flex-col gap-5"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="font-mono text-[10px] text-neuro-muted tracking-widest uppercase">Daily Usage</p>
                <RiTimeLine size={14} className="text-neuro-muted" />
              </div>
              <SparkBar data={dailyUsage} color="#00f5ff" />
              <p className="text-[10px] text-neuro-text-dim font-mono mt-1.5">Last 14 days</p>
            </div>

            <div className="h-px bg-neuro-border" />

            {/* Memory type stats */}
            <div>
              <p className="font-mono text-[10px] text-neuro-muted tracking-widest uppercase mb-3">Memory Types</p>
              <div className="grid grid-cols-3 gap-2">
                {(['preference', 'fact', 'context'] as const).map((type) => {
                  const meta = TYPE_META[type]
                  return (
                    <div
                      key={type}
                      className="text-center p-2.5 rounded-lg"
                      style={{ background: meta.bg, border: `1px solid ${meta.border}` }}
                    >
                      <div className="text-lg mb-0.5">{meta.icon}</div>
                      <div className="font-display font-bold text-lg" style={{ color: meta.color }}>
                        {counts[type]}
                      </div>
                      <div className="text-[9px] text-neuro-muted font-mono tracking-wider uppercase">
                        {type}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Plan info */}
            <div
              className="flex items-center gap-2 p-3 rounded-lg"
              style={{ background: 'rgba(0,245,255,0.04)', border: '1px solid rgba(0,245,255,0.1)' }}
            >
              <RiShieldLine className="text-neuro-cyan shrink-0" size={14} />
              <div>
                <p className="text-[10px] text-neuro-cyan font-mono font-semibold">PRO PLAN</p>
                <p className="text-[10px] text-neuro-text-dim font-body">100k tokens / month</p>
              </div>
              <div
                className="ml-auto text-[10px] font-mono px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(0,245,255,0.1)', color: '#00f5ff' }}
              >
                {((tokenData.used / tokenData.limit) * 100).toFixed(0)}%
              </div>
            </div>
          </motion.div>
        </div>

        {/* Memory bank section */}
        <div className="glass rounded-2xl overflow-hidden">
          {/* Section header */}
          <div className="px-6 py-4 border-b border-neuro-border flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex items-center gap-2 mr-auto">
              <RiBrainLine className="text-neuro-purple" size={16} />
              <h2 className="font-display text-sm font-bold text-neuro-text tracking-wider">
                STORED MEMORIES
              </h2>
              <span
                className="text-[10px] font-mono px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.2)', color: '#a855f7' }}
              >
                {filtered.length}
              </span>
            </div>

            {/* Search */}
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-lg flex-1 sm:max-w-xs"
              style={{ background: 'rgba(10,10,20,0.8)', border: '1px solid rgba(26,26,48,1)' }}
            >
              <RiSearchLine size={13} className="text-neuro-muted shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search memories..."
                className="bg-transparent outline-none text-xs text-neuro-text font-body placeholder-neuro-muted flex-1"
              />
              {search && (
                <button onClick={() => setSearch('')} className="text-neuro-muted hover:text-neuro-text">
                  <RiCloseLine size={13} />
                </button>
              )}
            </div>

            {/* Filter tabs */}
            <div className="flex items-center gap-1">
              <RiFilterLine size={12} className="text-neuro-muted mr-1" />
              {(['all', 'preference', 'fact', 'context'] as const).map((t) => {
                const meta = t === 'all' ? null : TYPE_META[t]
                const isActive = filter === t
                return (
                  <button
                    key={t}
                    onClick={() => setFilter(t)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-mono tracking-wider transition-all duration-200 capitalize"
                    style={
                      isActive
                        ? {
                            background: meta ? meta.bg : 'rgba(0,245,255,0.08)',
                            border: `1px solid ${meta ? meta.border : 'rgba(0,245,255,0.2)'}`,
                            color: meta ? meta.color : '#00f5ff',
                          }
                        : {
                            background: 'transparent',
                            border: '1px solid transparent',
                            color: '#6b6b8a',
                          }
                    }
                  >
                    {meta?.icon} {t === 'all' ? `ALL (${counts.all})` : `${t} (${counts[t]})`}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Grid */}
          <div className="p-6">
            {filtered.length === 0 ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-16"
              >
                <RiBrainLine size={40} className="text-neuro-muted mx-auto mb-4" />
                <p className="text-neuro-muted font-body text-sm">
                  {search ? `No memories matching "${search}"` : 'No memories stored yet.'}
                </p>
                <p className="text-neuro-text-dim text-xs mt-2 font-body">
                  Chat with NeuroGPT to build your memory bank automatically.
                </p>
                <motion.button
                  onClick={() => setShowAddModal(true)}
                  className="mt-6 btn-primary px-5 py-2 rounded-lg text-xs text-neuro-cyan font-body inline-flex items-center gap-2"
                  whileHover={{ scale: 1.04 }}
                >
                  <RiAddLine size={13} /> Add manually
                </motion.button>
              </motion.div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <AnimatePresence mode="popLayout">
                  {filtered.map((m, i) => (
                    <MemoryCard key={m.id} memory={m} onDelete={handleDelete} index={i} />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Footer info bar */}
          {memories.length > 0 && (
            <div
              className="px-6 py-3 border-t border-neuro-border flex items-center gap-3"
              style={{ background: 'rgba(4,4,10,0.5)' }}
            >
              <RiInformationLine size={12} className="text-neuro-muted shrink-0" />
              <p className="text-[10px] text-neuro-text-dim font-mono">
                Memories are embedded in ChromaDB and injected as context automatically during chat.
                Each memory consumes ~{Math.round(tokenData.memTokens / Math.max(memories.length, 1))} tokens on average.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Add Memory Modal */}
      <AnimatePresence>
        {showAddModal && (
          <>
            <motion.div
              className="fixed inset-0 bg-black/70 z-40 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
            />
            <motion.div
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.div
                className="glass rounded-2xl p-6 w-full max-w-md corner-box relative overflow-hidden"
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="absolute inset-0 opacity-5" style={{ background: 'radial-gradient(circle at 50% 0, #a855f7, transparent 60%)' }} />

                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-display text-sm font-bold text-neuro-text tracking-wider">
                    ADD MEMORY
                  </h3>
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="p-1.5 rounded-lg text-neuro-muted hover:text-neuro-text transition-colors"
                  >
                    <RiCloseLine size={16} />
                  </button>
                </div>

                {/* Type selector */}
                <div className="flex gap-2 mb-4">
                  {(['preference', 'fact', 'context'] as const).map((t) => {
                    const meta = TYPE_META[t]
                    return (
                      <button
                        key={t}
                        onClick={() => setNewType(t)}
                        className="flex-1 py-2 rounded-lg text-[11px] font-mono transition-all duration-200 capitalize"
                        style={
                          newType === t
                            ? { background: meta.bg, border: `1px solid ${meta.border}`, color: meta.color }
                            : { background: 'rgba(10,10,20,0.6)', border: '1px solid rgba(26,26,48,1)', color: '#6b6b8a' }
                        }
                      >
                        {meta.icon} {t}
                      </button>
                    )
                  })}
                </div>

                {/* Textarea */}
                <textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Enter a memory, preference, or fact about yourself..."
                  rows={4}
                  className="w-full bg-transparent rounded-xl px-4 py-3 text-sm text-neuro-text font-body placeholder-neuro-muted outline-none resize-none"
                  style={{ border: '1px solid rgba(26,26,48,1)', background: 'rgba(10,10,20,0.8)' }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey) handleAdd() }}
                />
                <p className="text-[10px] text-neuro-text-dim font-mono mt-1.5 mb-4">
                  Ctrl+Enter to save · ~{Math.ceil(newContent.split(' ').length * 1.5)} tokens
                </p>

                <motion.button
                  onClick={handleAdd}
                  disabled={!newContent.trim()}
                  className="w-full py-3 rounded-xl text-sm font-body font-medium transition-all duration-200"
                  style={
                    newContent.trim()
                      ? { background: 'linear-gradient(135deg, #a855f7, #00f5ff)', color: '#04040a' }
                      : { background: 'rgba(26,26,48,1)', color: '#4a4a6a' }
                  }
                  whileHover={newContent.trim() ? { scale: 1.02 } : {}}
                  whileTap={newContent.trim() ? { scale: 0.98 } : {}}
                >
                  {addSuccess ? '✅ Saved!' : '🧠 Store Memory'}
                </motion.button>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
