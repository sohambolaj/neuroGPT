import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useChatStore } from '../store/chatStore'
import Orb from './Orb'
import {
  RiAddLine,
  RiChat3Line,
  RiPushpinLine,
  RiDeleteBinLine,
  RiPencilLine,
  RiDashboardLine,
  RiBrainLine,
  RiSettings3Line,
  RiMenuLine,
  RiCloseLine,
  RiCheckLine,
  RiMicLine,
} from 'react-icons/ri'

export default function Sidebar() {
  const {
    conversations,
    activeConversationId,
    sidebarOpen,
    setSidebarOpen,
    createConversation,
    setActiveConversation,
    deleteConversation,
    renameConversation,
    pinConversation,
    isListening,
    isSpeaking,
  } = useChatStore()

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const handleNew = () => {
    const id = createConversation()
    setActiveConversation(id)
  }

  const handleRename = (id: string) => {
    if (editTitle.trim()) renameConversation(id, editTitle.trim())
    setEditingId(null)
  }

  const pinned = conversations.filter((c) => c.pinned)
  const recent = conversations.filter((c) => !c.pinned)

  const ConvItem = ({ c }: { c: (typeof conversations)[0] }) => {
    const isActive = c.id === activeConversationId
    return (
      <motion.div
        key={c.id}
        layout
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -10 }}
        className="relative group"
        onMouseEnter={() => setHoveredId(c.id)}
        onMouseLeave={() => setHoveredId(null)}
      >
        <div
          onClick={() => setActiveConversation(c.id)}
          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-200 ${
            isActive
              ? 'bg-neuro-cyan/10 border border-neuro-cyan/20 text-neuro-cyan'
              : 'hover:bg-neuro-panel border border-transparent text-neuro-text-dim hover:text-neuro-text'
          }`}
        >
          <RiChat3Line className="shrink-0 text-sm" />

          {editingId === c.id ? (
            <input
              autoFocus
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRename(c.id)
                if (e.key === 'Escape') setEditingId(null)
              }}
              className="flex-1 bg-transparent outline-none text-xs font-body text-neuro-cyan border-b border-neuro-cyan/40 pb-0.5"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span className="flex-1 text-xs truncate font-body">{c.title}</span>
          )}

          {/* Action buttons */}
          <AnimatePresence>
            {(hoveredId === c.id || isActive) && editingId !== c.id && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-1 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => pinConversation(c.id)}
                  className={`p-1 rounded text-xs transition-colors ${
                    c.pinned ? 'text-neuro-cyan' : 'text-neuro-muted hover:text-neuro-text'
                  }`}
                  title="Pin"
                >
                  <RiPushpinLine />
                </button>
                <button
                  onClick={() => { setEditingId(c.id); setEditTitle(c.title) }}
                  className="p-1 rounded text-xs text-neuro-muted hover:text-neuro-text transition-colors"
                  title="Rename"
                >
                  <RiPencilLine />
                </button>
                <button
                  onClick={() => deleteConversation(c.id)}
                  className="p-1 rounded text-xs text-neuro-muted hover:text-red-400 transition-colors"
                  title="Delete"
                >
                  <RiDeleteBinLine />
                </button>
              </motion.div>
            )}
            {editingId === c.id && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={(e) => { e.stopPropagation(); handleRename(c.id) }}
                className="p-1 rounded text-xs text-neuro-cyan"
              >
                <RiCheckLine />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    )
  }

  return (
    <>
      {/* Mobile overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            className="fixed inset-0 bg-black/60 z-30 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Toggle button (mobile) */}
      <button
        className="fixed top-4 left-4 z-50 lg:hidden p-2 glass rounded-lg text-neuro-cyan"
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        {sidebarOpen ? <RiCloseLine size={18} /> : <RiMenuLine size={18} />}
      </button>

      <motion.aside
        className="fixed top-0 left-0 h-full z-40 flex flex-col glass-dark overflow-hidden"
        animate={{ width: sidebarOpen ? 260 : 0, opacity: sidebarOpen ? 1 : 0 }}
        transition={{ duration: 0.25, ease: 'easeInOut' }}
        style={{ minWidth: 0 }}
      >
        <div className="flex flex-col h-full w-[260px]">
          {/* Header */}
          <div className="p-4 border-b border-neuro-border">
            <div className="flex items-center gap-3 mb-4">
              <Orb size="sm" isActive isListening={isListening} isSpeaking={isSpeaking} />
              <div>
                <h1 className="font-display text-sm font-bold text-neuro-cyan tracking-widest">
                  NEURO<span className="text-neuro-purple">GPT</span>
                </h1>
                <p className="text-[10px] text-neuro-text-dim font-mono tracking-wider">
                  v2.0 — NEURAL CORE
                </p>
              </div>
            </div>

            <motion.button
              onClick={handleNew}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-neuro-cyan text-sm font-body"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <RiAddLine />
              <span>New Chat</span>
            </motion.button>
          </div>

          {/* Conversation list */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {pinned.length > 0 && (
              <>
                <p className="text-[10px] text-neuro-muted font-mono tracking-widest px-2 py-1.5 uppercase">
                  📌 Pinned
                </p>
                <AnimatePresence>
                  {pinned.map((c) => <ConvItem key={c.id} c={c} />)}
                </AnimatePresence>
                <div className="h-px bg-neuro-border my-2" />
              </>
            )}

            {recent.length > 0 && (
              <>
                <p className="text-[10px] text-neuro-muted font-mono tracking-widest px-2 py-1.5 uppercase">
                  Recent
                </p>
                <AnimatePresence>
                  {recent.map((c) => <ConvItem key={c.id} c={c} />)}
                </AnimatePresence>
              </>
            )}

            {conversations.length === 0 && (
              <div className="text-center py-8">
                <p className="text-neuro-muted text-xs font-body">No conversations yet.</p>
                <p className="text-neuro-text-dim text-[10px] mt-1">Start chatting to begin.</p>
              </div>
            )}
          </div>

          {/* Bottom nav */}
          <div className="p-3 border-t border-neuro-border">
            <div className="space-y-1">
              {[
                { icon: RiDashboardLine, label: 'Dashboard', href: '/dashboard' },
                { icon: RiBrainLine,     label: 'Memory',    href: '/memory' },
                { icon: RiMicLine,       label: 'Voice',     href: '/voice' },
                { icon: RiSettings3Line, label: 'Settings',  href: '/settings' },
              ].map(({ icon: Icon, label, href }) => (
                <a
                  key={href}
                  href={href}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-neuro-text-dim hover:text-neuro-text hover:bg-neuro-panel transition-all duration-200 text-xs font-body"
                >
                  <Icon className="text-sm" />
                  {label}
                </a>
              ))}
            </div>

            {/* User info */}
            <div className="mt-3 p-2.5 rounded-lg bg-neuro-panel border border-neuro-border flex items-center gap-2.5">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                style={{ background: 'linear-gradient(135deg, #00f5ff, #a855f7)' }}
              >
                N
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-neuro-text font-body truncate">NeuroUser</p>
                <p className="text-[10px] text-neuro-muted">Pro Plan</p>
              </div>
            </div>
          </div>
        </div>
      </motion.aside>
    </>
  )
}
