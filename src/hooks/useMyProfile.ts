import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'

export interface MyProfileRow {
  full_name: string
  photo_url: string | null
  email: string
}

async function fetchMyProfile(userId: string): Promise<MyProfileRow> {
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, photo_url, email')
    .eq('id', userId)
    .single()
  if (error) throw error
  return data
}

export function useMyProfile() {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['my-profile', session?.user.id],
    queryFn: () => fetchMyProfile(session!.user.id),
    enabled: session != null,
  })
}
