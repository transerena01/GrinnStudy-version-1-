import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'

export interface QuotaToday {
  sessions_used: number
  minutes_used: number
  sessions_remaining: number
  minutes_remaining: number
}

async function fetchQuota(): Promise<QuotaToday> {
  const { data, error } = await supabase.rpc('my_quota_today').single()
  if (error) throw error
  return data as QuotaToday
}

export function useMyQuotaToday() {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['my-quota-today', session?.user.id],
    queryFn: fetchQuota,
    enabled: session != null,
  })
}
