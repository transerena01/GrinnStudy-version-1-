import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'
import { friendlyDbError } from '../lib/friendlyDbError'

export function useCheckIn(roomId: string) {
  const { session } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      if (!session) throw new Error('Not signed in')
      const { error } = await supabase.from('sessions').insert({
        room_id: roomId,
        owner_id: session.user.id,
        source: 'walkin',
      })
      // The database raises plain-English errors for most rules that matter here
      // (daily quota, room in class) — those pass through as-is. Race-condition
      // constraint violations (e.g. someone else checked in first) get translated.
      if (error) throw new Error(friendlyDbError(error))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['room-status'] })
      queryClient.invalidateQueries({ queryKey: ['my-session', roomId] })
    },
  })
}
