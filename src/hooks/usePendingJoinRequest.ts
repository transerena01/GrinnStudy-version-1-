import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { isPendingExpired } from '../lib/joinRequestTimer'

export interface PendingJoinRequestRow {
  id: string
  status: 'pending' | 'approved' | 'denied' | 'timed_out'
  requested_at: string
  requester: {
    full_name: string
    photo_url: string | null
  } | null
}

// Occupants see the requester's name and photo (never the reverse) — this is the
// asymmetric reveal from Step 1's RLS design: profiles_select allows an occupant to
// read the profile of anyone who has requested to join their session.
async function fetchPendingRequest(sessionId: string): Promise<PendingJoinRequestRow | null> {
  const { data, error } = await supabase
    .from('join_requests')
    .select('id, status, requested_at, requester:profiles!join_requests_requester_id_fkey(full_name, photo_url)')
    .eq('session_id', sessionId)
    .eq('status', 'pending')
    .maybeSingle()
  if (error) throw error
  return data as unknown as PendingJoinRequestRow | null
}

// `sessionId` should only be passed when the current user is a known occupant of it
// (see useMySession) — RLS would return nothing otherwise anyway, so there's no point
// querying without it. Realtime (useJoinRequestRealtime) pushes updates immediately;
// this slow poll is only a safety net for a dropped connection.
export function usePendingJoinRequest(sessionId: string | null) {
  return useQuery({
    queryKey: ['pending-join-request', sessionId],
    queryFn: () => fetchPendingRequest(sessionId as string),
    enabled: sessionId != null,
    refetchInterval: (query) => {
      const data = query.state.data
      if (data?.status === 'pending' && !isPendingExpired(data.requested_at)) return 15000
      return false
    },
  })
}
