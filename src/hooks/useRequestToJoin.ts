import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'
import { friendlyDbError } from '../lib/friendlyDbError'

export function useRequestToJoin(roomId: string) {
  const { session } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      if (!session) throw new Error('Not signed in')
      const { error } = await supabase.rpc('request_to_join', { p_room_id: roomId })
      if (error) throw new Error(friendlyDbError(error))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-join-request', roomId] })
    },
  })
}
