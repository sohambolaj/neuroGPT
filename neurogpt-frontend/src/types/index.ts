export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
  isStreaming?: boolean
  toolsUsed?: string[]
  memoryUsed?: string[]
  model?: string
}

export interface Conversation {
  id: string
  title: string
  messages: Message[]
  createdAt: Date
  updatedAt: Date
  pinned?: boolean
}

export interface User {
  id: string
  name: string
  email: string
  avatar?: string
  tokensUsed: number
  tokensLimit: number
  plan: 'free' | 'pro' | 'enterprise'
}

export interface Memory {
  id: string
  content: string
  type: 'preference' | 'fact' | 'context'
  createdAt: Date
  importance?: number
}

export interface Tool {
  name: string
  description: string
  icon: string
  active: boolean
}

export type PersonalityMode = 'professional' | 'tutor' | 'funny' | 'hacker' | 'jarvis'

export interface AppSettings {
  personality: PersonalityMode
  streamingEnabled: boolean
  voiceEnabled: boolean
  memoryEnabled: boolean
  ragEnabled: boolean
  selectedModel: string
}
