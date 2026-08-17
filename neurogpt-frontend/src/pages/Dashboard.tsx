import { motion } from 'framer-motion'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar,
} from 'recharts'
import { useChatStore } from '../store/chatStore'
import Orb from '../components/Orb'
import {
  RiMessage3Line, RiBrainLine, RiFlashlightLine, RiTimeLine,
  RiArrowRightLine, RiTrophyLine,
} from 'react-icons/ri'

// Mock data
const activityData = [
  { day: 'Mon', messages: 12, tokens: 2400 },
  { day: 'Tue', messages: 19, tokens: 3800 },
  { day: 'Wed', messages: 8,  tokens: 1600 },
  { day: 'Thu', messages: 26, tokens: 5200 },
  { day: 'Fri', messages: 31, tokens: 6200 },
  { day: 'Sat', messages: 14, tokens: 2800 },
  { day: 'Sun', messages: 22, tokens: 4400 },
]

const modelData = [
  { name: 'GPT-4',   usage: 60, color: '#00f5ff' },
  { name: 'GPT-3.5', usage: 25, color: '#a855f7' },
  { name: 'Whisper', usage: 10, color: '#00ff88' },
  { name: 'Custom',  usage: 5,  color: '#fbbf24' },
]

const CustomTooltip = ({ active, payload, label }: {
  active?: boolean
  payload?: Array<{ value: number; color: string }>
  label?: string
}) => {
  if (!active || !payload?.length) return null
  return (
    <div
      className="glass px-3 py-2 rounded-lg text-xs font-mono"
      style={{ border: '1px solid rgba(0,245,255,0.2)' }}
    >
      <p className="text-neuro-muted mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {p.value}
        </p>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const { conversations, memories, settings } = useChatStore()

  const totalMessages = conversations.reduce((acc, c) => acc + c.messages.length, 0)
  const totalTokens = totalMessages * 200 // rough estimate

  const stats = [
    {
      label: 'Conversations',
      value: conversations.length,
      icon: RiMessage3Line,
      color: '#00f5ff',
      sub: `+${Math.floor(conversations.length * 0.3)} this week`,
    },
    {
      label: 'Messages',
      value: totalMessages,
      icon: RiFlashlightLine,
      color: '#a855f7',
      sub: 'Total exchanged',
    },
    {
      label: 'Memories',
      value: memories.length,
      icon: RiBrainLine,
      color: '#00ff88',
      sub: 'Stored preferences',
    },
    {
      label: 'Tokens Used',
      value: `${(totalTokens / 1000).toFixed(1)}k`,
      icon: RiTimeLine,
      color: '#fbbf24',
      sub: 'of 100k limit',
    },
  ]

  const recentConvs = conversations.slice(0, 5)

  return (
    <div className="min-h-screen bg-neuro-bg grid-bg">
      {/* Navbar */}
      <div className="glass-dark border-b border-neuro-border px-6 h-16 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Orb size="sm" isActive className="scale-[0.45] -mx-3" />
          <div>
            <span className="font-display text-sm font-bold text-neuro-cyan tracking-widest">
              NEURO<span className="text-neuro-purple">GPT</span>
            </span>
            <span className="text-neuro-muted text-[10px] font-mono ml-3">/ DASHBOARD</span>
          </div>
        </div>
        <a
          href="/chat"
          className="flex items-center gap-2 btn-primary px-4 py-2 rounded-lg text-xs text-neuro-cyan font-body"
        >
          Open Chat <RiArrowRightLine />
        </a>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Welcome */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="font-display text-2xl font-bold text-neuro-text">
            MISSION CONTROL
          </h1>
          <p className="text-neuro-text-dim text-sm font-body mt-1">
            {settings.personality.toUpperCase()} mode active —{' '}
            <span className="text-neuro-cyan">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
          </p>
        </motion.div>

        {/* Stats cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              className="glass rounded-xl p-5 corner-box group hover:border-opacity-40 transition-all duration-300"
              style={{ borderColor: `${s.color}14` }}
              whileHover={{ y: -3, borderColor: `${s.color}33` }}
            >
              <div className="flex items-start justify-between mb-3">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center"
                  style={{ background: `${s.color}14`, border: `1px solid ${s.color}25` }}
                >
                  <s.icon size={16} style={{ color: s.color }} />
                </div>
                <div
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{ background: s.color, boxShadow: `0 0 8px ${s.color}` }}
                />
              </div>
              <div className="font-display text-2xl font-bold" style={{ color: s.color }}>
                {s.value}
              </div>
              <div className="text-xs text-neuro-muted font-mono mt-0.5 tracking-wider uppercase">{s.label}</div>
              <div className="text-[10px] text-neuro-text-dim font-body mt-1">{s.sub}</div>
            </motion.div>
          ))}
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Activity chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="lg:col-span-2 glass rounded-xl p-5"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-display text-sm font-bold text-neuro-text tracking-wider">
                  ACTIVITY
                </h3>
                <p className="text-[10px] text-neuro-muted font-mono">Last 7 days</p>
              </div>
              <RiTrophyLine className="text-neuro-cyan" size={16} />
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={activityData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradCyan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#00f5ff" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#00f5ff" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradPurple" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#a855f7" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#6b6b8a', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: '#1a1a30' }}
                  tickLine={false}
                />
                <YAxis tick={{ fill: '#6b6b8a', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="messages" stroke="#00f5ff" strokeWidth={2} fill="url(#gradCyan)" dot={{ fill: '#00f5ff', strokeWidth: 0, r: 3 }} />
                <Area type="monotone" dataKey="tokens"   stroke="#a855f7" strokeWidth={2} fill="url(#gradPurple)" dot={{ fill: '#a855f7', strokeWidth: 0, r: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </motion.div>

          {/* Model usage */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="glass rounded-xl p-5"
          >
            <div className="mb-5">
              <h3 className="font-display text-sm font-bold text-neuro-text tracking-wider">
                MODEL USAGE
              </h3>
              <p className="text-[10px] text-neuro-muted font-mono">Distribution</p>
            </div>
            <div className="space-y-3">
              {modelData.map((m) => (
                <div key={m.name}>
                  <div className="flex justify-between text-[10px] font-mono mb-1">
                    <span style={{ color: m.color }}>{m.name}</span>
                    <span className="text-neuro-muted">{m.usage}%</span>
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ background: 'rgba(26,26,48,1)' }}
                  >
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: m.color, boxShadow: `0 0 6px ${m.color}` }}
                      initial={{ width: 0 }}
                      animate={{ width: `${m.usage}%` }}
                      transition={{ duration: 0.8, delay: 0.5 }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <ResponsiveContainer width="100%" height={80}>
                <BarChart data={modelData} margin={{ top: 0, right: 0, left: -25, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fill: '#6b6b8a', fontSize: 9 }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip content={<CustomTooltip />} />
                  {modelData.map((m) => (
                    <Bar key={m.name} dataKey="usage" fill={m.color} radius={[3, 3, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        </div>

        {/* Recent conversations + Memory */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent convs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="glass rounded-xl p-5"
          >
            <h3 className="font-display text-sm font-bold text-neuro-text tracking-wider mb-4">
              RECENT SESSIONS
            </h3>
            {recentConvs.length === 0 ? (
              <p className="text-neuro-muted text-xs font-body text-center py-6">No conversations yet</p>
            ) : (
              <div className="space-y-2">
                {recentConvs.map((c, i) => (
                  <motion.a
                    key={c.id}
                    href="/chat"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 + i * 0.06 }}
                    className="flex items-center gap-3 p-3 rounded-lg hover:bg-neuro-panel transition-all duration-200 group"
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: 'rgba(0,245,255,0.08)', border: '1px solid rgba(0,245,255,0.15)' }}
                    >
                      <RiMessage3Line size={12} className="text-neuro-cyan" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-neuro-text font-body truncate">{c.title}</p>
                      <p className="text-[10px] text-neuro-muted font-mono">
                        {c.messages.length} messages • {new Date(c.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <RiArrowRightLine size={12} className="text-neuro-muted group-hover:text-neuro-cyan transition-colors" />
                  </motion.a>
                ))}
              </div>
            )}
          </motion.div>

          {/* Memory insights */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="glass rounded-xl p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-sm font-bold text-neuro-text tracking-wider">
                MEMORY BANK
              </h3>
              <div
                className="text-[10px] font-mono px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.25)', color: '#a855f7' }}
              >
                {memories.length} stored
              </div>
            </div>

            {memories.length === 0 ? (
              <div className="text-center py-6">
                <RiBrainLine size={28} className="text-neuro-muted mx-auto mb-2" />
                <p className="text-neuro-muted text-xs font-body">No memories stored yet.</p>
                <p className="text-neuro-text-dim text-[10px] mt-1">Chat to build memory.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {memories.slice(0, 5).map((m, i) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.6 + i * 0.05 }}
                    className="flex items-start gap-2 p-2.5 rounded-lg"
                    style={{ background: 'rgba(168,85,247,0.05)', border: '1px solid rgba(168,85,247,0.1)' }}
                  >
                    <div
                      className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                      style={{
                        background: m.type === 'preference' ? '#00f5ff' : m.type === 'fact' ? '#a855f7' : '#00ff88',
                      }}
                    />
                    <div>
                      <p className="text-[10px] text-neuro-text-dim font-mono uppercase tracking-wider mb-0.5">
                        {m.type}
                      </p>
                      <p className="text-xs text-neuro-text font-body">{m.content}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            {/* Token usage bar */}
            <div className="mt-5 pt-4 border-t border-neuro-border">
              <div className="flex justify-between text-[10px] font-mono mb-2">
                <span className="text-neuro-muted">TOKEN USAGE</span>
                <span className="text-neuro-cyan">{(totalTokens / 1000).toFixed(1)}k / 100k</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(26,26,48,1)' }}>
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    background: 'linear-gradient(90deg, #00f5ff, #a855f7)',
                    boxShadow: '0 0 8px rgba(0,245,255,0.4)',
                  }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min((totalTokens / 100000) * 100, 100)}%` }}
                  transition={{ duration: 1, delay: 0.7 }}
                />
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
