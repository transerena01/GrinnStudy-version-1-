import { useEffect, useState } from 'react'

// Forces a re-render once a second so mm:ss / live countdowns update smoothly without
// needing a network refetch on every tick — the underlying data still only refreshes
// via its own query/realtime subscription.
export function useClockTick() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [])
}
