import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'

export function useUpdateHeadcount(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ sessionId, headcount }: { sessionId: string; headcount: number }) => {
      const { error } = await supabase
        .from('sessions')
        .update({ headcount })
        .eq('id', sessionId)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['room-status'] })
      queryClient.invalidateQueries({ queryKey: ['my-session', roomId] })
    },
  })
}
