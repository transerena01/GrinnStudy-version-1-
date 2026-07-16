import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'
import { friendlyDbError } from '../lib/friendlyDbError'

export function useCheckInReservation(roomId: string) {
  const { session } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (reservationId: string) => {
      if (!session) throw new Error('Not signed in')
      const { error } = await supabase.rpc('check_in_reservation', {
        p_reservation_id: reservationId,
      })
      if (error) throw new Error(friendlyDbError(error))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['room-status'] })
      queryClient.invalidateQueries({ queryKey: ['my-session', roomId] })
      queryClient.invalidateQueries({ queryKey: ['my-reservation', roomId] })
    },
  })
}
