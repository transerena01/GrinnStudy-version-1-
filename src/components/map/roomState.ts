// Room-state colors, per DESIGN.md: deliberately distinct from the brand pink (never
// pink for status) and validated colorblind-safe as a set — run:
//   node <dataviz skill>/scripts/validate_palette.js "#3F9142,#C67D12,#C1502E,#6B7280" --mode light
// CVD separation and contrast-vs-surface both PASS. Slate fails the validator's
// "chroma floor" check by design — DESIGN.md calls for it to read as gray/dead
// on purpose, distinct from the three saturated, "alive" states. That's exactly why
// every state also gets a distinct icon (never color alone) — see RoomIconDefs.tsx.
export type RoomState = 'black' | 'red' | 'yellow' | 'green'

interface StateStyle {
  label: string
  fill: string
  wallLeft: string
  wallRight: string
  icon: 'cap' | 'person' | 'clock' | 'check'
}

export const ROOM_STATE_STYLE: Record<RoomState, StateStyle> = {
  black: {
    label: 'Class in session',
    fill: '#6b7280',
    wallLeft: '#3b3f46',
    wallRight: '#4d525c',
    icon: 'cap',
  },
  red: {
    label: 'Occupied',
    fill: '#c1502e',
    wallLeft: '#6a2c19',
    wallRight: '#8b3a21',
    icon: 'person',
  },
  yellow: {
    label: 'Reserved',
    fill: '#c67d12',
    wallLeft: '#6d450a',
    wallRight: '#8f5a0d',
    icon: 'clock',
  },
  green: {
    label: 'Available',
    fill: '#3f9142',
    wallLeft: '#235024',
    wallRight: '#2d6830',
    icon: 'check',
  },
}
