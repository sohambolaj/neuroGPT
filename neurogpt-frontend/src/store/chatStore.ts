import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Message, Conversation, AppSettings, Memory, PersonalityMode } from '../types'

interface ChatState {
  // Conversations
  conversations: Conversation[]
  activeConversationId: string | null
  
  // UI State
  sidebarOpen: boolean
  isLoading: boolean
  isListening: boolean
  isSpeaking: boolean
  
  // Settings
  settings: AppSettings
  
  // Memory
  memories: Memory[]
  
  // Actions
  setActiveConversation: (id: string | null) => void
  createConversation: () => string
  deleteConversation: (id: string) => void
  renameConversation: (id: string, title: string) => void
  pinConversation: (id: string) => void
  
  addMessage: (conversationId: string, message: Message) => void
  updateLastMessage: (conversationId: string, content: string) => void
  finalizeMessage: (conversationId: string) => void
  
  setSidebarOpen: (open: boolean) => void
  setIsLoading: (loading: boolean) => void
  setIsListening: (listening: boolean) => void
  setIsSpeaking: (speaking: boolean) => void
  
  updateSettings: (settings: Partial<AppSettings>) => void
  setPersonality: (mode: PersonalityMode) => void
  
  addMemory: (memory: Memory) => void
  deleteMemory: (id: string) => void
  
  getActiveConversation: () => Conversation | undefined
}

const defaultSettings: AppSettings = {
  personality: 'jarvis',
  streamingEnabled: true,
  voiceEnabled: false,
  memoryEnabled: true,
  ragEnabled: true,
  selectedModel: 'gpt-4-turbo-preview',
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      activeConversationId: null,
      sidebarOpen: true,
      isLoading: false,
      isListening: false,
      isSpeaking: false,
      settings: defaultSettings,
      memories: [],

      setActiveConversation: (id) => set({ activeConversationId: id }),

      createConversation: () => {
        const id = `conv_${Date.now()}`
        const newConversation: Conversation = {
          id,
          title: 'New Conversation',
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          pinned: false,
        }
        set((s) => ({ conversations: [newConversation, ...s.conversations], activeConversationId: id }))
        return id
      },

      deleteConversation: (id) =>
        set((s) => ({
          conversations: s.conversations.filter((c) => c.id !== id),
          activeConversationId: s.activeConversationId === id ? null : s.activeConversationId,
        })),

      renameConversation: (id, title) =>
        set((s) => ({
          conversations: s.conversations.map((c) => (c.id === id ? { ...c, title } : c)),
        })),

      pinConversation: (id) =>
        set((s) => ({
          conversations: s.conversations.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
        })),

      addMessage: (conversationId, message) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === conversationId
              ? { ...c, messages: [...c.messages, message], updatedAt: new Date() }
              : c
          ),
        })),

      updateLastMessage: (conversationId, content) =>
        set((s) => ({
          conversations: s.conversations.map((c) => {
            if (c.id !== conversationId) return c
            const msgs = [...c.messages]
            if (msgs.length > 0) {
              msgs[msgs.length - 1] = { ...msgs[msgs.length - 1], content }
            }
            return { ...c, messages: msgs }
          }),
        })),

      finalizeMessage: (conversationId) =>
        set((s) => ({
          conversations: s.conversations.map((c) => {
            if (c.id !== conversationId) return c
            const msgs = [...c.messages]
            if (msgs.length > 0) {
              msgs[msgs.length - 1] = { ...msgs[msgs.length - 1], isStreaming: false }
            }
            return { ...c, messages: msgs }
          }),
        })),

      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setIsLoading: (loading) => set({ isLoading: loading }),
      setIsListening: (listening) => set({ isListening: listening }),
      setIsSpeaking: (speaking) => set({ isSpeaking: speaking }),

      updateSettings: (newSettings) =>
        set((s) => ({ settings: { ...s.settings, ...newSettings } })),

      setPersonality: (mode) =>
        set((s) => ({ settings: { ...s.settings, personality: mode } })),

      addMemory: (memory) =>
        set((s) => ({ memories: [memory, ...s.memories] })),

      deleteMemory: (id) =>
        set((s) => ({ memories: s.memories.filter((m) => m.id !== id) })),

      getActiveConversation: () => {
        const { conversations, activeConversationId } = get()
        return conversations.find((c) => c.id === activeConversationId)
      },
    }),
    {
      name: 'neurogpt-store',
      partialize: (s) => ({
        conversations: s.conversations,
        settings: s.settings,
        memories: s.memories,
        sidebarOpen: s.sidebarOpen,
      }),
    }
  )
)
