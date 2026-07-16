import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'

export interface MyReservationListRow {
  id: string
  room_id: string
  reservation_date: string
  start_time: string
  end_time: string
  party_size: number
}

async function fetchUpcoming(userId: string): Promise<MyReservationListRow[]> {
  const { data, error } = await supabase
    .from('reservations')
    .select('id, room_id, reservation_date, start_time, end_time, party_size')
    .eq('user_id', userId)
    .eq('status', 'upcoming')
    .order('reservation_date', { ascending: true })
    .order('start_time', { ascending: true })
  if (error) throw error
  return data
}

export function useMyUpcomingReservations() {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['my-upcoming-reservations', session?.user.id],
    queryFn: () => fetchUpcoming(session!.user.id),
    enabled: session != null,
  })
}
