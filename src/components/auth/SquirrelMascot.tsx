import { motion } from 'framer-motion'

const FUR = '#c97c4b'
const FUR_DARK = '#a85f36'
const BELLY = '#fdeee0'

// Auth-page mascot per DESIGN.md: "Illustrated squirrel mascot. Idle animation: tail
// flick, occasional blink. Covers eyes when the password field is focused." The tail
// flick and blink are self-looping (pure CSS-timed Framer animations, no JS timers
// needed); eye-covering is driven by the `coveringEyes` prop, set by the password
// field's focus state on the page that renders this.
export function SquirrelMascot({ coveringEyes = false }: { coveringEyes?: boolean }) {
  return (
    <div className="mx-auto h-28 w-28" aria-hidden>
      <svg viewBox="0 0 160 160" className="h-full w-full overflow-visible">
        {/* Tail — flicks slowly side to side, anchored at its base near the body. */}
        <motion.path
          d="M100 120 C 145 120 150 55 110 35 C 140 45 145 100 105 112 Z"
          fill={FUR}
          stroke={FUR_DARK}
          strokeWidth={2}
          style={{ transformOrigin: '102px 118px' }}
          animate={{ rotate: [-6, 6, -6] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Body */}
        <ellipse cx={70} cy={112} rx={34} ry={30} fill={FUR} stroke={FUR_DARK} strokeWidth={2} />
        <ellipse cx={70} cy={122} rx={20} ry={16} fill={BELLY} />

        {/* Ears */}
        <circle cx={48} cy={58} r={11} fill={FUR} stroke={FUR_DARK} strokeWidth={2} />
        <circle cx={82} cy={54} r={11} fill={FUR} stroke={FUR_DARK} strokeWidth={2} />
        <circle cx={48} cy={58} r={5} fill={BELLY} />
        <circle cx={82} cy={54} r={5} fill={BELLY} />

        {/* Head */}
        <circle cx={66} cy={72} r={32} fill={FUR} stroke={FUR_DARK} strokeWidth={2} />
        <ellipse cx={66} cy={84} rx={18} ry={13} fill={BELLY} />

        {/* Eyes (open) */}
        <circle cx={56} cy={68} r={5.5} fill="#1a1a1a" />
        <circle cx={78} cy={68} r={5.5} fill="#1a1a1a" />
        <circle cx={57.5} cy={66} r={1.6} fill="white" />
        <circle cx={79.5} cy={66} r={1.6} fill="white" />

        {/* Blinking eyelids — periodic, independent of the eye-cover gesture. */}
        <motion.rect
          x={49}
          y={62}
          width={14}
          height={12}
          fill={FUR}
          style={{ transformOrigin: '56px 62px' }}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: [0, 0, 1, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 1.5, times: [0, 0.9, 0.95, 1] }}
        />
        <motion.rect
          x={71}
          y={62}
          width={14}
          height={12}
          fill={FUR}
          style={{ transformOrigin: '78px 62px' }}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: [0, 0, 1, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 1.5, times: [0, 0.9, 0.95, 1] }}
        />

        {/* Nose */}
        <ellipse cx={66} cy={80} rx={3.4} ry={2.6} fill="#3a2318" />

        {/* Paws — rest on the belly normally; lift to cover the eyes when the
            password field is focused. */}
        <motion.ellipse
          cx={54}
          cy={104}
          rx={9}
          ry={7}
          fill={FUR}
          stroke={FUR_DARK}
          strokeWidth={1.5}
          animate={coveringEyes ? { x: 2, y: -38, rotate: -20 } : { x: 0, y: 0, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        />
        <motion.ellipse
          cx={80}
          cy={104}
          rx={9}
          ry={7}
          fill={FUR}
          stroke={FUR_DARK}
          strokeWidth={1.5}
          animate={coveringEyes ? { x: -2, y: -38, rotate: 20 } : { x: 0, y: 0, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        />
      </svg>
    </div>
  )
}
