import { buildingNow, formatSqlTimeRange } from './countdown'

// Building hours + block model for the reservation dropdown. Placeholder defaults —
// no building-hours data exists yet, so this assumes a normal academic building day.
// Easy to tune later without touching the slot-computation logic.
export const BUILDING_OPEN_MINUTES = 8 * 60 // 8:00 AM
export const BUILDING_CLOSE_MINUTES = 22 * 60 // 10:00 PM

// Slot model: fixed, back-to-back, NON-OVERLAPPING blocks — not a sliding 30-minute
// start-time grid. A sliding grid (e.g. offering both 8:00–9:00 and 8:30–9:30 as
// independent-looking options) reads as if two different things are bookable when
// really picking one always removes the other; discrete blocks make that structurally
// impossible instead of relying on the overlap filter to paper over it after the
// fact. It also matches how class_schedule already works (fixed periods) and keeps
// the overlap-checking logic trivial to reason about and test: a block is either
// blocked or it isn't, there's no partial-slide case to get wrong.
//
// Blocks are 1 hour before 4pm (classes are still likely running, so shorter blocks
// free the room up for more people) and 2 hours from 4pm on (classes are done for the
// day per the seeded schedule, so evening study sessions get a longer block).
export const EVENING_CUTOFF_MINUTES = 16 * 60 // 4:00 PM
export const DAYTIME_BLOCK_MINUTES = 60
export const EVENING_BLOCK_MINUTES = 120

export interface TimeBlock {
  start_time: string // "HH:MM:SS"
  end_time: string
}

export interface Slot {
  startTime: string // "HH:MM:SS" — ready to insert as reservations.start_time
  endTime: string
  label: string
}

function timeStrToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function minutesToTimeStr(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd
}

// The fixed daily block grid, computed once: each block starts exactly where the
// previous one ended, so by construction no two blocks can ever overlap.
function buildDailyBlocks(): { start: number; end: number }[] {
  const blocks: { start: number; end: number }[] = []
  let start = BUILDING_OPEN_MINUTES
  while (start < BUILDING_CLOSE_MINUTES) {
    const duration = start >= EVENING_CUTOFF_MINUTES ? EVENING_BLOCK_MINUTES : DAYTIME_BLOCK_MINUTES
    const end = start + duration
    if (end > BUILDING_CLOSE_MINUTES) break
    blocks.push({ start, end })
    start = end
  }
  return blocks
}

const DAILY_BLOCKS = buildDailyBlocks()

// `date` is a "YYYY-MM-DD" string (matches an <input type="date"> value and a
// Postgres `date` column). `now` is injectable for testing; defaults to the
// building's current wall-clock time (see countdown.ts), not the viewer's own.
export function computeAvailableSlots(
  date: string,
  blockedRanges: TimeBlock[],
  now: Date = buildingNow(),
): Slot[] {
  const isToday = date === formatDateInput(now)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  const slots: Slot[] = []
  for (const block of DAILY_BLOCKS) {
    if (isToday && block.start <= nowMinutes) continue

    // A true interval-overlap test, not an exact-start-time match — a block is
    // excluded the moment it overlaps a blocked range AT ALL, even partially (e.g.
    // an existing 8:30–9:30 reservation correctly excludes both the 8:00–9:00 and
    // 9:00–10:00 blocks, not just one aligned exactly to it).
    const blocked = blockedRanges.some((b) =>
      rangesOverlap(block.start, block.end, timeStrToMinutes(b.start_time), timeStrToMinutes(b.end_time)),
    )
    if (blocked) continue

    const startTime = minutesToTimeStr(block.start)
    const endTime = minutesToTimeStr(block.end)
    slots.push({ startTime, endTime, label: formatSqlTimeRange(startTime, endTime) })
  }
  return slots
}

export function formatDateInput(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
