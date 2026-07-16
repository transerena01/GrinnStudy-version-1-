import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import { buildingNow } from '../lib/countdown'

export interface ClassScheduleRow {
  id: string
  course_name: string
  start_time: string
  end_time: string
}

function todayIsoDayOfWeek(): number {
  const day = buildingNow().getDay() // 0=Sun..6=Sat
  return day === 0 ? 7 : day
}

async function fetchTodaySchedule(roomId: string): Promise<ClassScheduleRow[]> {
  const { data, error } = await supabase
    .from('class_schedule')
    .select('id, course_name, start_time, end_time')
    .eq('room_id', roomId)
    .eq('day_of_week', todayIsoDayOfWeek())
    .order('start_time')
  if (error) throw error
  return data
}

export function useClassSchedule(roomId: string | null) {
  return useQuery({
    queryKey: ['class-schedule', roomId],
    queryFn: () => fetchTodaySchedule(roomId as string),
    enabled: roomId != null,
  })
}
