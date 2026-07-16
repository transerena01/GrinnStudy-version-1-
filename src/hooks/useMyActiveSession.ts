import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'

export interface MyActiveSessionRow {
  id: string
  room_id: string
  headcount: number
  checked_in_at: string
  expires_at: string
}

async function fetchMyActiveSession(userId: string): Promise<MyActiveSessionRow | null> {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, room_id, headcount, checked_in_at, expires_at')
    .eq('owner_id', userId)
    .eq('status', 'active')
    .maybeSingle()
  if (error) throw error
  return data
}

export function useMyActiveSession() {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['my-active-session', session?.user.id],
    queryFn: () => fetchMyActiveSession(session!.user.id),
    enabled: session != null,
  })
}
