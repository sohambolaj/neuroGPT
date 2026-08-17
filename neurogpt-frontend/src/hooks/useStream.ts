import { useCallback, useRef } from 'react'
import { useChatStore } from '../store/chatStore'
import type { Message } from '../types'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

export function useStream() {
  const { addMessage, updateLastMessage, finalizeMessage, setIsLoading, settings } = useChatStore()
  const abortRef = useRef<AbortController | null>(null)

  const sendMessage = useCallback(
    async (conversationId: string, userContent: string, history: Message[]) => {
      if (abortRef.current) abortRef.current.abort()
      abortRef.current = new AbortController()

      setIsLoading(true)

      // Add user message
      const userMessage: Message = {
        id: `msg_${Date.now()}`,
        role: 'user',
        content: userContent,
        timestamp: new Date(),
      }
      addMessage(conversationId, userMessage)

      // Add placeholder assistant message
      const assistantMessage: Message = {
        id: `msg_${Date.now() + 1}`,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        isStreaming: true,
        model: settings.selectedModel,
      }
      addMessage(conversationId, assistantMessage)

      try {
        const response = await fetch(`${API_BASE}/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('neurogpt_token') || ''}`,
          },
          body: JSON.stringify({
            conversation_id: conversationId,
            message: userContent,
            history: history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
            personality: settings.personality,
            model: settings.selectedModel,
            memory_enabled: settings.memoryEnabled,
            rag_enabled: settings.ragEnabled,
          }),
          signal: abortRef.current.signal,
        })

        if (!response.ok) throw new Error(`HTTP ${response.status}`)

        const reader = response.body?.getReader()
        if (!reader) throw new Error('No readable stream')

        const decoder = new TextDecoder()
        let accumulated = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          const lines = chunk.split('\n')

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6).trim()
              if (data === '[DONE]') continue
              try {
                const parsed = JSON.parse(data)
                const delta = parsed?.choices?.[0]?.delta?.content || parsed?.delta || ''
                if (delta) {
                  accumulated += delta
                  updateLastMessage(conversationId, accumulated)
                }
              } catch {
                // non-JSON chunk, skip
              }
            }
          }
        }

        finalizeMessage(conversationId)
      } catch (err: unknown) {
        if ((err as Error).name !== 'AbortError') {
          updateLastMessage(conversationId, '⚠️ Connection error. Please check your backend is running.')
          finalizeMessage(conversationId)
        }
      } finally {
        setIsLoading(false)
      }
    },
    [addMessage, updateLastMessage, finalizeMessage, setIsLoading, settings]
  )

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort()
    setIsLoading(false)
  }, [setIsLoading])

  return { sendMessage, stopGeneration }
}
