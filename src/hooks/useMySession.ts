import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'

export interface SessionRow {
  id: string
  room_id: string
  owner_id: string
  headcount: number
  checked_in_at: string
  expires_at: string
}

// RLS on `sessions` only returns a row here if the current user is the owner or an
// occupant — so a non-empty result already proves membership; we don't need a
// separate "am I allowed to see this" check client-side.
async function fetchActiveSession(roomId: string): Promise<SessionRow | null> {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, room_id, owner_id, headcount, checked_in_at, expires_at')
    .eq('room_id', roomId)
    .eq('status', 'active')
    .maybeSingle()
  if (error) throw error
  return data
}

export function useMySession(roomId: string | null) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['my-session', roomId],
    queryFn: () => fetchActiveSession(roomId as string),
    enabled: roomId != null && session != null,
  })
}
