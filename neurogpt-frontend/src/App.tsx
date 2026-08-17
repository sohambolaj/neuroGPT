import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Landing from './pages/Landing'
import Chat from './pages/Chat'
import Dashboard from './pages/Dashboard'
import Memory from './pages/Memory'
import Voice from './pages/Voice'

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#0a0a14',
            color: '#c8c8e0',
            border: '1px solid rgba(0, 245, 255, 0.2)',
            fontFamily: 'Sora, sans-serif',
            fontSize: '13px',
          },
          success: { iconTheme: { primary: '#00ff88', secondary: '#0a0a14' } },
          error:   { iconTheme: { primary: '#f472b6', secondary: '#0a0a14' } },
        }}
      />
      <Routes>
        <Route path="/"          element={<Landing />} />
        <Route path="/chat"      element={<Chat />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/memory"    element={<Memory />} />
        <Route path="/voice"     element={<Voice />} />
        <Route path="*"          element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
