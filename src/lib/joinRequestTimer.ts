export const JOIN_REQUEST_WINDOW_SECONDS = 120

// The database is the source of truth for what "pending" means, but nothing sweeps
// a request to timed-out the instant 2 minutes pass — that's a cron job (a later
// build step), so it can run even with no browser open. Until then, the UI treats a
// pending request older than the window as expired for display purposes only: no
// approve/deny actions, no "waiting" state — without writing anything itself.
export function secondsRemaining(requestedAtIso: string, now: Date = new Date()): number {
  const elapsedMs = now.getTime() - new Date(requestedAtIso).getTime()
  const remaining = JOIN_REQUEST_WINDOW_SECONDS - Math.floor(elapsedMs / 1000)
  return Math.max(0, remaining)
}

export function isPendingExpired(requestedAtIso: string, now: Date = new Date()): boolean {
  return secondsRemaining(requestedAtIso, now) <= 0
}

export function formatMmSs(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
