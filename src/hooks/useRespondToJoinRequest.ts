import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { friendlyDbError } from '../lib/friendlyDbError'

export function useRespondToJoinRequest(sessionId: string | null, roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ requestId, approve }: { requestId: string; approve: boolean }) => {
      const { error } = await supabase.rpc('respond_to_join_request', {
        p_request_id: requestId,
        p_approve: approve,
      })
      if (error) throw new Error(friendlyDbError(error))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-join-request', sessionId] })
      queryClient.invalidateQueries({ queryKey: ['room-status'] })
      queryClient.invalidateQueries({ queryKey: ['my-session', roomId] })
    },
  })
}
