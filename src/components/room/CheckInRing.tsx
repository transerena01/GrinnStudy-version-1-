import { motion } from 'framer-motion'

const SIZE = 96
const STROKE = 6
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// "Check-in: the room fills with color and a timer ring draws itself around the
// tile" (DESIGN.md). This plays inside the sheet right after a successful check-in,
// before the real RED-state UI (arriving via realtime) takes over.
export function CheckInRing({ fill }: { fill: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-4">
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{ backgroundColor: fill }}
          initial={{ scale: 0, opacity: 0.5 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        />
        <svg width={SIZE} height={SIZE} className="absolute inset-0 -rotate-90">
          <motion.circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="white"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            initial={{ strokeDashoffset: CIRCUMFERENCE }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 1, ease: 'easeOut' }}
          />
        </svg>
        <motion.svg
          viewBox="0 0 24 24"
          className="absolute inset-0 m-auto h-9 w-9"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.3 }}
        >
          <path
            d="M4 13l5 5L20 6"
            fill="none"
            stroke="white"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </motion.svg>
      </div>
      <p className="text-sm font-medium text-ink">You're checked in!</p>
    </div>
  )
}
