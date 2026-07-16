import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '../../auth/useAuth'
import { useClassSchedule } from '../../hooks/useClassSchedule'
import { useMySession } from '../../hooks/useMySession'
import { useCheckIn } from '../../hooks/useCheckIn'
import { useUpdateHeadcount } from '../../hooks/useUpdateHeadcount'
import type { RoomStatusRow } from '../../hooks/useRoomStatus'
import { ROOM_STATE_STYLE } from '../map/roomState'
import {
  buildingNow,
  formatClockDateTime,
  formatClockTime,
  formatDuration,
  formatSqlTime,
  formatSqlTimeRange,
  minutesUntil,
} from '../../lib/countdown'
import { ReservationForm } from './ReservationForm'
import { JoinRequestArea } from './JoinRequestArea'
import { MyReservationArea } from './MyReservationArea'
import { CheckInRing } from './CheckInRing'

interface RoomDetailSheetProps {
  roomId: string
  status: RoomStatusRow | undefined
  expandOrigin: DOMRect | null
  onClose: () => void
}

export function RoomDetailSheet({ roomId, status, expandOrigin, onClose }: RoomDetailSheetProps) {
  const { session } = useAuth()
  const state = status?.state ?? 'green'
  const style = ROOM_STATE_STYLE[state]
  const [reserving, setReserving] = useState(false)
  const [justCheckedIn, setJustCheckedIn] = useState(false)

  const classSchedule = useClassSchedule(roomId)
  const mySession = useMySession(roomId)
  const checkIn = useCheckIn(roomId)
  const updateHeadcount = useUpdateHeadcount(roomId)

  const isOccupant = mySession.data != null
  const isOwner =
    isOccupant && session != null && mySession.data!.owner_id === session.user.id

  const currentClass = useMemo(() => {
    if (state !== 'black' || !classSchedule.data) return null
    const now = buildingNow()
    const hhmm = now.toTimeString().slice(0, 8)
    return classSchedule.data.find((c) => hhmm >= c.start_time && hhmm <= c.end_time) ?? null
  }, [state, classSchedule.data])

  const countdown = describeCountdown(state, status, currentClass)

  return (
    <div className="fixed inset-0 z-40">
      <motion.div
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 bg-black/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      {/* Ghost: a plain color block that visually grows from the tapped tile toward
          the sheet's footprint, then fades — "the detail panel expands from the tile
          itself. No modals appearing from nowhere," per DESIGN.md. Purely decorative;
          the real content (below) fades/slides in over it. */}
      {expandOrigin && (
        <motion.div
          aria-hidden
          className="fixed rounded-2xl"
          style={{ backgroundColor: style.fill }}
          initial={{
            top: expandOrigin.top,
            left: expandOrigin.left,
            width: expandOrigin.width,
            height: expandOrigin.height,
            borderRadius: 16,
            opacity: 1,
          }}
          animate={{
            top: '15vh',
            left: 0,
            width: '100vw',
            height: '85vh',
            borderRadius: 24,
            opacity: 0,
          }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
      )}

      <motion.div
        className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-white p-5 pb-8 shadow-xl"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.26, delay: expandOrigin ? 0.18 : 0, ease: 'easeOut' }}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-ink/10" />

        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-ink">{roomId}</h2>
            <span
              className="mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-white"
              style={{ backgroundColor: style.fill }}
            >
              {style.label}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-ink/40 hover:bg-brand-pink-soft hover:text-ink"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <p className="mt-3 text-sm text-ink/70">{countdown}</p>

        <div className="mt-3 flex items-center gap-4 text-sm text-ink/80">
          <span>Capacity {status?.capacity ?? '—'}</span>
          {state === 'red' && status?.headcount != null && (
            <span>
              {status.headcount} {status.headcount === 1 ? 'person' : 'people'} here
            </span>
          )}
        </div>

        {isOwner && mySession.data && (
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-brand-pink-soft/60 p-3">
            <div>
              <p className="text-sm font-medium text-ink">Your session</p>
              <p className="text-xs text-ink/50">You can update the headcount anytime.</p>
            </div>
            <HeadcountStepper
              value={mySession.data.headcount}
              disabled={updateHeadcount.isPending}
              onChange={(next) =>
                updateHeadcount.mutate({ sessionId: mySession.data!.id, headcount: next })
              }
            />
          </div>
        )}

        <div className="mt-5">
          <h3 className="text-sm font-semibold text-ink">Today's classes</h3>
          {classSchedule.isLoading && (
            <p className="mt-1 text-sm text-ink/50">Loading…</p>
          )}
          {classSchedule.data && classSchedule.data.length === 0 && (
            <p className="mt-1 text-sm text-ink/50">No classes scheduled today.</p>
          )}
          {classSchedule.data && classSchedule.data.length > 0 && (
            <ul className="mt-1 space-y-1 text-sm text-ink/70">
              {classSchedule.data.map((c) => (
                <li key={c.id}>
                  {formatSqlTimeRange(c.start_time, c.end_time)} — {c.course_name}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5">
          {justCheckedIn ? (
            <CheckInRing fill={ROOM_STATE_STYLE.red.fill} />
          ) : reserving ? (
            <ReservationForm
              roomId={roomId}
              capacity={status?.capacity ?? null}
              activeSessionExpiresAt={status?.state === 'red' ? (status?.session_expires_at ?? null) : null}
              onCancel={() => setReserving(false)}
              onSuccess={() => {
                setReserving(false)
                onClose()
              }}
            />
          ) : (
            <div className="space-y-2">
              <ActionArea
                state={state}
                status={status}
                checkIn={checkIn}
                onCheckedIn={() => {
                  setJustCheckedIn(true)
                  setTimeout(() => setJustCheckedIn(false), 1300)
                }}
              />
              {state === 'red' && (
                <JoinRequestArea
                  roomId={roomId}
                  isOccupant={isOccupant}
                  sessionId={mySession.data?.id ?? null}
                />
              )}
              {state === 'yellow' && <MyReservationArea roomId={roomId} />}
              <button
                onClick={() => setReserving(true)}
                className="w-full rounded-2xl border border-ink/15 px-4 py-3 font-medium text-ink transition hover:bg-brand-pink-soft"
              >
                Reserve for later
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}

function ActionArea({
  state,
  status,
  checkIn,
  onCheckedIn,
}: {
  state: RoomStatusRow['state']
  status: RoomStatusRow | undefined
  checkIn: ReturnType<typeof useCheckIn>
  onCheckedIn: () => void
}) {
  if (state !== 'green') return null

  const shortWindow =
    status?.next_blocking_event_at != null && minutesUntil(status.next_blocking_event_at) < 120

  return (
    <div>
      {shortWindow && status?.next_blocking_event_at && (
        <p className="mb-2 rounded-2xl bg-[#c67d12]/10 px-3 py-2 text-xs text-[#8f5a0d]">
          Free for {formatDuration(minutesUntil(status.next_blocking_event_at))} — you'll be
          checked out automatically at {formatClockTime(status.next_blocking_event_at)} when the
          room is needed again.
        </p>
      )}
      <button
        onClick={() => checkIn.mutate(undefined, { onSuccess: onCheckedIn })}
        disabled={checkIn.isPending}
        className="w-full rounded-2xl bg-ink px-4 py-3 font-medium text-white transition hover:bg-black disabled:opacity-60"
      >
        {checkIn.isPending ? 'Checking in…' : 'Check In'}
      </button>
      {checkIn.isError && <p className="mt-2 text-sm text-red-600">{checkIn.error.message}</p>}
    </div>
  )
}

function HeadcountStepper({
  value,
  disabled,
  onChange,
}: {
  value: number
  disabled: boolean
  onChange: (next: number) => void
}) {
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={disabled || value <= 1}
        className="h-8 w-8 rounded-full border border-ink/15 text-ink/70 disabled:opacity-40"
        aria-label="Decrease headcount"
      >
        −
      </button>
      <span className="w-4 text-center font-semibold text-ink">{value}</span>
      <button
        onClick={() => onChange(value + 1)}
        disabled={disabled}
        className="h-8 w-8 rounded-full border border-ink/15 text-ink/70 disabled:opacity-40"
        aria-label="Increase headcount"
      >
        +
      </button>
    </div>
  )
}

function describeCountdown(
  state: RoomStatusRow['state'],
  status: RoomStatusRow | undefined,
  currentClass: { end_time: string } | null,
): string {
  if (state === 'black') {
    return currentClass
      ? `In class until ${formatSqlTime(currentClass.end_time)}`
      : 'Class in session'
  }

  if (state === 'red' && status?.session_expires_at) {
    const mins = minutesUntil(status.session_expires_at)
    return `Occupied — frees up in ${formatDuration(mins)} (at ${formatClockTime(status.session_expires_at)})`
  }

  if (state === 'yellow' && status?.next_blocking_event_at) {
    const mins = minutesUntil(status.next_blocking_event_at)
    return `Reserved — starts in ${formatDuration(mins)} (at ${formatClockDateTime(status.next_blocking_event_at)})`
  }

  if (state === 'green') {
    if (!status?.next_blocking_event_at) return 'Free for the rest of the day'
    const mins = minutesUntil(status.next_blocking_event_at)
    return `Free for ${formatDuration(mins)}`
  }

  return ''
}
