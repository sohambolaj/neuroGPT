/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        neuro: {
          bg:       '#04040a',
          surface:  '#0a0a14',
          panel:    '#0f0f1e',
          border:   '#1a1a30',
          cyan:     '#00f5ff',
          purple:   '#a855f7',
          pink:     '#f472b6',
          green:    '#00ff88',
          muted:    '#4a4a6a',
          text:     '#c8c8e0',
          'text-dim': '#6b6b8a',
        },
      },
      fontFamily: {
        display: ['Orbitron', 'monospace'],
        body:    ['Sora', 'sans-serif'],
        mono:    ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'neon-cyan':   '0 0 20px rgba(0, 245, 255, 0.4), 0 0 60px rgba(0, 245, 255, 0.15)',
        'neon-purple': '0 0 20px rgba(168, 85, 247, 0.4), 0 0 60px rgba(168, 85, 247, 0.15)',
        'neon-pink':   '0 0 20px rgba(244, 114, 182, 0.4), 0 0 60px rgba(244, 114, 182, 0.15)',
        'panel':       '0 0 0 1px rgba(0, 245, 255, 0.08), 0 8px 32px rgba(0, 0, 0, 0.6)',
        'orb':         '0 0 80px rgba(0, 245, 255, 0.3), 0 0 160px rgba(168, 85, 247, 0.2)',
      },
      animation: {
        'pulse-slow':   'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'spin-slow':    'spin 12s linear infinite',
        'float':        'float 6s ease-in-out infinite',
        'scan':         'scan 3s linear infinite',
        'glow-pulse':   'glowPulse 2s ease-in-out infinite',
        'typing':       'typing 1.2s steps(3) infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%':      { transform: 'translateY(-20px)' },
        },
        scan: {
          '0%':   { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
        glowPulse: {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0.5' },
        },
        typing: {
          '0%':        { content: '"."' },
          '33%':       { content: '".."' },
          '66%, 100%': { content: '"..."' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
}
