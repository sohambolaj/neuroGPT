import { useCallback, useRef, useEffect } from 'react'
import { useChatStore } from '../store/chatStore'

export function useVoice() {
  const { setIsListening, setIsSpeaking } = useChatStore()
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const synthRef = useRef<SpeechSynthesis | null>(null)

  useEffect(() => {
    synthRef.current = window.speechSynthesis
    return () => {
      recognitionRef.current?.stop()
      synthRef.current?.cancel()
    }
  }, [])

  const startListening = useCallback(
    (onResult: (transcript: string) => void, onEnd?: () => void) => {
      const SpeechRecognition =
        window.SpeechRecognition || (window as unknown as { webkitSpeechRecognition: typeof SpeechRecognition }).webkitSpeechRecognition

      if (!SpeechRecognition) {
        console.warn('SpeechRecognition not supported in this browser.')
        return
      }

      const recognition = new SpeechRecognition()
      recognition.continuous = false
      recognition.interimResults = false
      recognition.lang = 'en-US'

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0][0].transcript
        onResult(transcript)
      }

      recognition.onerror = () => {
        setIsListening(false)
        onEnd?.()
      }

      recognition.onend = () => {
        setIsListening(false)
        onEnd?.()
      }

      recognitionRef.current = recognition
      setIsListening(true)
      recognition.start()
    },
    [setIsListening]
  )

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop()
    setIsListening(false)
  }, [setIsListening])

  const speak = useCallback(
    (text: string) => {
      if (!synthRef.current) return
      synthRef.current.cancel()

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 1.0
      utterance.pitch = 1.0
      utterance.volume = 1.0

      // Pick a voice
      const voices = synthRef.current.getVoices()
      const preferred = voices.find(
        (v) => v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Premium')
      )
      if (preferred) utterance.voice = preferred

      utterance.onstart = () => setIsSpeaking(true)
      utterance.onend = () => setIsSpeaking(false)
      utterance.onerror = () => setIsSpeaking(false)

      synthRef.current.speak(utterance)
    },
    [setIsSpeaking]
  )

  const stopSpeaking = useCallback(() => {
    synthRef.current?.cancel()
    setIsSpeaking(false)
  }, [setIsSpeaking])

  return { startListening, stopListening, speak, stopSpeaking }
}
