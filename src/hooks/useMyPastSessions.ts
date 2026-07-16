import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'

export interface MyPastSessionRow {
  id: string
  room_id: string
  headcount: number
  checked_in_at: string
  ended_at: string | null
}

const PAST_SESSIONS_LIMIT = 20

async function fetchPastSessions(userId: string): Promise<MyPastSessionRow[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, room_id, headcount, checked_in_at, ended_at')
    .eq('owner_id', userId)
    .eq('status', 'ended')
    .order('checked_in_at', { ascending: false })
    .limit(PAST_SESSIONS_LIMIT)
  if (error) throw error
  return data
}

export function useMyPastSessions() {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['my-past-sessions', session?.user.id],
    queryFn: () => fetchPastSessions(session!.user.id),
    enabled: session != null,
  })
}
