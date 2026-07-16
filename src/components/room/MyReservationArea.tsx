import { useMyReservationForRoom, reservationHasStarted } from '../../hooks/useMyReservationForRoom'
import { useCheckInReservation } from '../../hooks/useCheckInReservation'
import { formatSqlDateLabel, formatSqlTimeRange } from '../../lib/countdown'

export function MyReservationArea({ roomId }: { roomId: string }) {
  const myReservation = useMyReservationForRoom(roomId)
  const checkIn = useCheckInReservation(roomId)

  if (myReservation.isLoading || !myReservation.data) return null

  const res = myReservation.data
  const started = reservationHasStarted(res)

  if (!started) {
    return (
      <p className="rounded-2xl bg-[#c67d12]/10 px-3 py-2 text-sm text-[#8f5a0d]">
        Your reservation: {formatSqlDateLabel(res.reservation_date)},{' '}
        {formatSqlTimeRange(res.start_time, res.end_time)}
      </p>
    )
  }

  return (
    <div>
      <button
        onClick={() => checkIn.mutate(res.id)}
        disabled={checkIn.isPending}
        className="w-full rounded-2xl bg-ink px-4 py-3 font-medium text-white transition hover:bg-black disabled:opacity-60"
      >
        {checkIn.isPending ? 'Checking in…' : 'Check In to Your Reservation'}
      </button>
      {checkIn.isError && <p className="mt-2 text-sm text-red-600">{checkIn.error.message}</p>}
    </div>
  )
}
