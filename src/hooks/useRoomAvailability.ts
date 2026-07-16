import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import type { TimeBlock } from '../lib/reservationSlots'

async function fetchBlockedRanges(roomId: string, date: string): Promise<TimeBlock[]> {
  const { data, error } = await supabase.rpc('room_blocked_ranges', {
    p_room_id: roomId,
    p_date: date,
  })
  if (error) throw error
  return data as TimeBlock[]
}

// `date` is a "YYYY-MM-DD" string. Backed by the room_blocked_ranges() DB function —
// see its migration for why this can't just be a client-side query against
// `reservations` (RLS keeps other users' reservation rows private).
export function useRoomAvailability(roomId: string, date: string | null) {
  return useQuery({
    queryKey: ['room-blocked-ranges', roomId, date],
    queryFn: () => fetchBlockedRanges(roomId, date as string),
    enabled: date != null,
  })
}
