import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'

// Unlike room state, join_requests RLS already matches exactly who needs live
// updates here (the requester sees their own row; occupants see rows for their
// session) — Realtime's RLS-aware broadcast filtering does the right thing with no
// extra cache table needed. This replaces the short-interval polling from Step 6.
export function useJoinRequestRealtime(roomId: string) {
  const queryClient = useQueryClient()

  useEffect(() => {
    const channel = supabase
      .channel(`join-requests-${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'join_requests', filter: `room_id=eq.${roomId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['my-join-request', roomId] })
          queryClient.invalidateQueries({ queryKey: ['pending-join-request'] })
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [roomId, queryClient])
}
