import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'
import { buildingNow } from '../lib/countdown'

export interface MyReservationRow {
  id: string
  reservation_date: string // "YYYY-MM-DD"
  start_time: string // "HH:MM:SS"
  end_time: string
}

async function fetchNextReservation(roomId: string, userId: string): Promise<MyReservationRow | null> {
  const { data, error } = await supabase
    .from('reservations')
    .select('id, reservation_date, start_time, end_time')
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .eq('status', 'upcoming')
    .order('reservation_date', { ascending: true })
    .order('start_time', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

// A user's own reservations are the only ones they can read (reservations_select_own
// RLS) — which is exactly what's needed here: "is this my reservation, and has it
// started yet" never requires seeing anyone else's.
export function useMyReservationForRoom(roomId: string) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['my-reservation', roomId, session?.user.id],
    queryFn: () => fetchNextReservation(roomId, session!.user.id),
    enabled: session != null,
  })
}

export function reservationHasStarted(res: MyReservationRow, now: Date = buildingNow()): boolean {
  const start = new Date(`${res.reservation_date}T${res.start_time}`)
  return now >= start
}
