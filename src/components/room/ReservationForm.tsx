import { useEffect, useMemo, useState } from 'react'
import { useRoomAvailability } from '../../hooks/useRoomAvailability'
import { useCreateReservation } from '../../hooks/useCreateReservation'
import { computeAvailableSlots, formatDateInput } from '../../lib/reservationSlots'
import { buildingNow, buildingTimeOfDayMinutes } from '../../lib/countdown'

interface ReservationFormProps {
  roomId: string
  capacity: number | null
  // Set only when the room is currently RED with a known expiry. Used purely to hide
  // slots that would fail the database's 30-minute anti-sniping rule before the user
  // even picks one — the database trigger is the actual enforcement either way, this
  // is just to avoid a "why was that rejected" moment.
  activeSessionExpiresAt: string | null
  onCancel: () => void
  onSuccess: () => void
}

const MAX_ADVANCE_DAYS = 13
const SNIPE_PROTECTION_MINUTES = 30

export function ReservationForm({
  roomId,
  capacity,
  activeSessionExpiresAt,
  onCancel,
  onSuccess,
}: ReservationFormProps) {
  const today = useMemo(() => formatDateInput(buildingNow()), [])
  const maxDate = useMemo(() => {
    const d = buildingNow()
    d.setDate(d.getDate() + MAX_ADVANCE_DAYS)
    return formatDateInput(d)
  }, [])

  const [date, setDate] = useState(today)
  const [selectedSlot, setSelectedSlot] = useState('')
  const [partySize, setPartySize] = useState(1)

  const availability = useRoomAvailability(roomId, date)
  const slots = useMemo(() => {
    if (!availability.data) return []
    const base = computeAvailableSlots(date, availability.data)
    if (!activeSessionExpiresAt || date !== today) return base

    const nowMinutes = buildingNow().getHours() * 60 + buildingNow().getMinutes()
    const expiresAtMinutes = buildingTimeOfDayMinutes(activeSessionExpiresAt)
    const snipeWindowEnd = Math.min(expiresAtMinutes, nowMinutes + SNIPE_PROTECTION_MINUTES)

    return base.filter((s) => {
      const [h, m] = s.startTime.split(':').map(Number)
      return h * 60 + m >= snipeWindowEnd
    })
  }, [date, today, availability.data, activeSessionExpiresAt])

  // Reset the selected slot whenever the date (and therefore the slot list) changes.
  useEffect(() => {
    setSelectedSlot('')
  }, [date])

  const createReservation = useCreateReservation()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const slot = slots.find((s) => s.startTime === selectedSlot)
    if (!slot) return
    createReservation.mutate(
      { roomId, date, startTime: slot.startTime, endTime: slot.endTime, partySize },
      { onSuccess },
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl bg-brand-pink-soft/50 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Reserve {roomId}</h3>
        <button type="button" onClick={onCancel} className="text-xs text-ink/50 hover:text-ink">
          Cancel
        </button>
      </div>

      <label className="block text-sm">
        <span className="text-ink/70">Date</span>
        <input
          type="date"
          value={date}
          min={today}
          max={maxDate}
          onChange={(e) => setDate(e.target.value)}
          className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 outline-none focus:border-ink"
        />
      </label>

      <label className="block text-sm">
        <span className="text-ink/70">Time slot</span>
        <select
          value={selectedSlot}
          onChange={(e) => setSelectedSlot(e.target.value)}
          disabled={availability.isLoading || slots.length === 0}
          className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 outline-none focus:border-ink disabled:bg-ink/5 disabled:text-ink/40"
        >
          <option value="" disabled>
            {availability.isLoading
              ? 'Loading available slots…'
              : slots.length === 0
                ? 'No open slots this day'
                : 'Select a time'}
          </option>
          {slots.map((s) => (
            <option key={s.startTime} value={s.startTime}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm">
        <span className="text-ink/70">Expected party size</span>
        <input
          type="number"
          min={1}
          max={capacity ?? undefined}
          value={partySize}
          onChange={(e) => setPartySize(Math.max(1, Number(e.target.value) || 1))}
          className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 outline-none focus:border-ink"
        />
      </label>

      <button
        type="submit"
        disabled={!selectedSlot || createReservation.isPending}
        className="w-full rounded-2xl bg-ink px-4 py-3 font-medium text-white transition hover:bg-black disabled:opacity-60"
      >
        {createReservation.isPending ? 'Reserving…' : 'Confirm Reservation'}
      </button>

      {createReservation.isError && (
        <p className="text-sm text-red-600">{createReservation.error.message}</p>
      )}
    </form>
  )
}
