import { motion } from 'framer-motion'

interface OrbProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  isActive?: boolean
  isListening?: boolean
  isSpeaking?: boolean
  className?: string
}

const sizes = {
  sm:  { orb: 60,  ring1: 80,  ring2: 100, ring3: 120 },
  md:  { orb: 100, ring1: 130, ring2: 160, ring3: 190 },
  lg:  { orb: 160, ring1: 210, ring2: 260, ring3: 310 },
  xl:  { orb: 240, ring1: 310, ring2: 380, ring3: 450 },
}

export default function Orb({
  size = 'md',
  isActive = false,
  isListening = false,
  isSpeaking = false,
  className = '',
}: OrbProps) {
  const s = sizes[size]
  const glowColor = isListening
    ? 'rgba(244, 114, 182, 0.8)'
    : isSpeaking
    ? 'rgba(0, 255, 136, 0.8)'
    : isActive
    ? 'rgba(0, 245, 255, 0.8)'
    : 'rgba(0, 245, 255, 0.5)'

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      style={{ width: s.ring3, height: s.ring3 }}
    >
      {/* Outer glow halo */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: s.ring3 * 1.2,
          height: s.ring3 * 1.2,
          background: `radial-gradient(circle, ${glowColor.replace('0.8', '0.06')} 0%, transparent 70%)`,
        }}
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Ring 3 — slow outer orbit */}
      <motion.div
        className="absolute rounded-full orb-ring-3"
        style={{
          width: s.ring3,
          height: s.ring3,
          border: '1px solid rgba(168, 85, 247, 0.15)',
        }}
      >
        {/* Dot on ring 3 */}
        <div
          className="absolute rounded-full"
          style={{
            width: 5,
            height: 5,
            top: '50%',
            right: -2,
            marginTop: -2,
            background: '#a855f7',
            boxShadow: '0 0 8px rgba(168, 85, 247, 0.8)',
          }}
        />
      </motion.div>

      {/* Ring 2 — medium reverse orbit */}
      <motion.div
        className="absolute rounded-full orb-ring-2"
        style={{
          width: s.ring2,
          height: s.ring2,
          border: '1px solid rgba(0, 245, 255, 0.12)',
        }}
      >
        <div
          className="absolute rounded-full"
          style={{
            width: 4,
            height: 4,
            top: -2,
            left: '50%',
            marginLeft: -2,
            background: '#00f5ff',
            boxShadow: '0 0 8px rgba(0, 245, 255, 0.8)',
          }}
        />
      </motion.div>

      {/* Ring 1 — fast inner orbit */}
      <motion.div
        className="absolute rounded-full orb-ring-1"
        style={{
          width: s.ring1,
          height: s.ring1,
          border: '1px dashed rgba(0, 245, 255, 0.2)',
        }}
      />

      {/* Core orb */}
      <motion.div
        className="absolute rounded-full orb"
        style={{
          width: s.orb,
          height: s.orb,
          background: `radial-gradient(circle at 35% 35%, 
            ${isListening ? '#f472b6' : isSpeaking ? '#00ff88' : '#00f5ff'} 0%, 
            rgba(0, 50, 80, 0.9) 40%, 
            rgba(168, 85, 247, 0.6) 70%, 
            rgba(10, 0, 30, 0.95) 100%)`,
        }}
        animate={isListening || isSpeaking ? { scale: [1, 1.08, 1] } : {}}
        transition={{ duration: 0.5, repeat: Infinity }}
      >
        {/* Scan line inside orb */}
        <div className="absolute inset-0 rounded-full overflow-hidden">
          <div className="scan-line" />
        </div>

        {/* Inner shine */}
        <div
          className="absolute rounded-full"
          style={{
            width: '40%',
            height: '40%',
            top: '15%',
            left: '18%',
            background: 'radial-gradient(circle, rgba(255,255,255,0.25) 0%, transparent 100%)',
          }}
        />
      </motion.div>

      {/* Listening waveform */}
      {(isListening || isSpeaking) && (
        <motion.div
          className="absolute flex items-end gap-[3px]"
          style={{ bottom: -s.orb * 0.1 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {[...Array(7)].map((_, i) => (
            <div
              key={i}
              className="wave-bar rounded-full"
              style={{
                width: 3,
                height: 20,
                background: isListening ? '#f472b6' : '#00ff88',
                boxShadow: isListening
                  ? '0 0 6px rgba(244,114,182,0.8)'
                  : '0 0 6px rgba(0,255,136,0.8)',
                transformOrigin: 'bottom',
              }}
            />
          ))}
        </motion.div>
      )}
    </div>
  )
}
