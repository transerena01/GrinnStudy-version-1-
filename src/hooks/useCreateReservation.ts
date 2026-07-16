import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'
import { friendlyDbError } from '../lib/friendlyDbError'

interface CreateReservationInput {
  roomId: string
  date: string // "YYYY-MM-DD"
  startTime: string // "HH:MM:SS"
  endTime: string
  partySize: number
}

export function useCreateReservation() {
  const { session } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ roomId, date, startTime, endTime, partySize }: CreateReservationInput) => {
      if (!session) throw new Error('Not signed in')
      const { error } = await supabase.from('reservations').insert({
        room_id: roomId,
        user_id: session.user.id,
        reservation_date: date,
        start_time: startTime,
        end_time: endTime,
        party_size: partySize,
      })
      // Daily quota and class-overlap violations already come back as plain-English
      // exceptions from the database. Double-booking races (two people reserving the
      // same slot at once) surface as a raw exclusion-constraint error, which gets
      // translated to something a user can actually act on.
      if (error) throw new Error(friendlyDbError(error))
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['room-status'] })
      queryClient.invalidateQueries({ queryKey: ['room-blocked-ranges', variables.roomId] })
    },
  })
}
