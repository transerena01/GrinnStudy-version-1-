import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import type { RoomState } from '../components/map/roomState'

export interface RoomStatusRow {
  room_id: string
  capacity: number
  state: RoomState
  headcount: number | null
  session_expires_at: string | null
  next_blocking_event_at: string | null
}

async function fetchRoomStatus(): Promise<RoomStatusRow[]> {
  const { data, error } = await supabase.from('room_status').select('*')
  if (error) throw error
  return data as RoomStatusRow[]
}

// room_status itself can't be subscribed to directly (it's a view — Realtime needs a
// table with a replication identity). room_live_state is a narrow public mirror of it
// kept in sync by DB triggers/cron (see its migration); listening for ANY change on
// it and refetching the real view keeps the map exactly correct while still updating
// live, on every device, the moment something changes anywhere in the building.
export function useRoomStatus() {
  const queryClient = useQueryClient()

  useEffect(() => {
    const channel = supabase
      .channel('room-live-state-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_live_state' },
        () => queryClient.invalidateQueries({ queryKey: ['room-status'] }),
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [queryClient])

  return useQuery({
    queryKey: ['room-status'],
    queryFn: fetchRoomStatus,
  })
}
