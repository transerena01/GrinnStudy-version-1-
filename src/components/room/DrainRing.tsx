const SIZE = 40
const STROKE = 3.5
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

// "The 2-minute join timer is a draining ring, not a number" (DESIGN.md). Draws its
// remaining-fraction directly from secondsRemaining/JOIN_REQUEST_WINDOW_SECONDS each
// render (driven by the parent's useClockTick), so it needs no animation loop of its
// own — the tick-to-tick redraw of a shrinking arc IS the drain.
export function DrainRing({
  fraction,
  className = '',
}: {
  fraction: number
  className?: string
}) {
  const clamped = Math.max(0, Math.min(1, fraction))
  const urgent = clamped < 0.25

  return (
    <svg width={SIZE} height={SIZE} className={`-rotate-90 ${className}`} aria-hidden>
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.15}
        strokeWidth={STROKE}
      />
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        fill="none"
        stroke={urgent ? '#c1502e' : 'currentColor'}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={CIRCUMFERENCE * (1 - clamped)}
        style={{ transition: 'stroke-dashoffset 1s linear' }}
      />
    </svg>
  )
}
