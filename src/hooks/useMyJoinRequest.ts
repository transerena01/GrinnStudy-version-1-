import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'
import { isPendingExpired } from '../lib/joinRequestTimer'

export interface JoinRequestRow {
  id: string
  room_id: string
  status: 'pending' | 'approved' | 'denied' | 'timed_out'
  requested_at: string
}

async function fetchMyJoinRequest(roomId: string, userId: string): Promise<JoinRequestRow | null> {
  const { data, error } = await supabase
    .from('join_requests')
    .select('id, room_id, status, requested_at')
    .eq('room_id', roomId)
    .eq('requester_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

// Realtime (useJoinRequestRealtime) pushes updates the moment a response happens.
// This slow poll is only a safety net for a dropped realtime connection — while a
// request is genuinely pending and within its 2-minute window.
export function useMyJoinRequest(roomId: string | null) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['my-join-request', roomId, session?.user.id],
    queryFn: () => fetchMyJoinRequest(roomId as string, session!.user.id),
    enabled: roomId != null && session != null,
    refetchInterval: (query) => {
      const data = query.state.data
      if (data?.status === 'pending' && !isPendingExpired(data.requested_at)) return 15000
      return false
    },
  })
}
