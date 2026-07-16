import { useMyJoinRequest } from '../../hooks/useMyJoinRequest'
import { usePendingJoinRequest, type PendingJoinRequestRow } from '../../hooks/usePendingJoinRequest'
import { useRequestToJoin } from '../../hooks/useRequestToJoin'
import { useRespondToJoinRequest } from '../../hooks/useRespondToJoinRequest'
import { useJoinRequestRealtime } from '../../hooks/useJoinRequestRealtime'
import { useClockTick } from '../../hooks/useClockTick'
import { JOIN_REQUEST_WINDOW_SECONDS, isPendingExpired, secondsRemaining } from '../../lib/joinRequestTimer'
import { DrainRing } from './DrainRing'

interface JoinRequestAreaProps {
  roomId: string
  isOccupant: boolean
  sessionId: string | null
}

export function JoinRequestArea({ roomId, isOccupant, sessionId }: JoinRequestAreaProps) {
  useClockTick()
  useJoinRequestRealtime(roomId)

  const pendingIncoming = usePendingJoinRequest(isOccupant ? sessionId : null)
  const respond = useRespondToJoinRequest(sessionId, roomId)
  const myRequest = useMyJoinRequest(!isOccupant ? roomId : null)
  const requestToJoin = useRequestToJoin(roomId)

  if (isOccupant) {
    return (
      <div className="space-y-3">
        <p className="rounded-2xl bg-brand-pink-soft/60 px-3 py-2 text-sm text-ink/70">You're in this room.</p>
        {pendingIncoming.data && (
          <IncomingRequestCard
            request={pendingIncoming.data}
            pending={respond.isPending}
            error={respond.error?.message}
            onRespond={(approve) => respond.mutate({ requestId: pendingIncoming.data!.id, approve })}
          />
        )}
      </div>
    )
  }

  if (myRequest.isLoading) return null

  if (!myRequest.data) {
    return (
      <div>
        <button
          onClick={() => requestToJoin.mutate()}
          disabled={requestToJoin.isPending}
          className="w-full rounded-2xl bg-ink px-4 py-3 font-medium text-white transition hover:bg-black disabled:opacity-60"
        >
          {requestToJoin.isPending ? 'Requesting…' : 'Request to Join'}
        </button>
        {requestToJoin.isError && (
          <p className="mt-2 text-sm text-red-600">{requestToJoin.error.message}</p>
        )}
      </div>
    )
  }

  const req = myRequest.data

  if (req.status === 'pending' && !isPendingExpired(req.requested_at)) {
    const remaining = secondsRemaining(req.requested_at)
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-brand-pink-soft px-3 py-2 text-ink">
        <DrainRing fraction={remaining / JOIN_REQUEST_WINDOW_SECONDS} />
        <p className="text-sm">Request sent — waiting for a response</p>
      </div>
    )
  }

  if (req.status === 'approved') {
    return (
      <p className="rounded-2xl bg-[#3f9142]/10 px-3 py-2 text-sm font-medium text-[#235024]">
        Approved — head to Room {roomId}.
      </p>
    )
  }

  return (
    <div>
      <button
        disabled
        className="w-full cursor-not-allowed rounded-2xl bg-ink/10 px-4 py-3 font-medium text-ink/40"
      >
        Request to Join
      </button>
      <p className="mt-2 text-xs text-ink/40">
        {req.status === 'pending'
          ? 'No response — request expired.'
          : "You've already used your one request for this room. No access."}
      </p>
    </div>
  )
}

function IncomingRequestCard({
  request,
  pending,
  error,
  onRespond,
}: {
  request: PendingJoinRequestRow
  pending: boolean
  error: string | undefined
  onRespond: (approve: boolean) => void
}) {
  const expired = isPendingExpired(request.requested_at)
  const remaining = secondsRemaining(request.requested_at)

  return (
    <div className="rounded-2xl bg-brand-pink-soft p-3">
      <div className="flex items-center gap-3">
        {!expired && <DrainRing fraction={remaining / JOIN_REQUEST_WINDOW_SECONDS} className="text-ink shrink-0" />}
        {request.requester?.photo_url && (
          <img
            src={request.requester.photo_url}
            alt=""
            className="h-8 w-8 rounded-full object-cover"
          />
        )}
        <div>
          <p className="text-sm font-medium text-ink">
            {request.requester?.full_name ?? 'Someone'} wants to join
          </p>
          <p className="text-xs text-ink/50">
            {expired ? 'Request expired' : 'Respond before the ring runs out'}
          </p>
        </div>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          onClick={() => onRespond(true)}
          disabled={pending || expired}
          className="flex-1 rounded-2xl bg-ink px-3 py-2 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50"
        >
          Approve
        </button>
        <button
          onClick={() => onRespond(false)}
          disabled={pending || expired}
          className="flex-1 rounded-2xl border border-ink/15 px-3 py-2 text-sm font-medium text-ink transition hover:bg-white disabled:opacity-50"
        >
          Deny
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
