// The database already raises plain-English messages for rule violations we
// explicitly wrote RAISE EXCEPTION for (quota, class overlap, room not RED, etc.) —
// those pass straight through. But constraint violations (races between two people
// acting at once) surface as raw Postgres text, which we translate here instead.
export function friendlyDbError(error: { code?: string; message: string }): string {
  const msg = error.message

  if (error.code === '23P01') {
    // Exclusion constraint — overlapping reservation or class_schedule slot.
    return 'That time slot was just taken — please pick another.'
  }

  if (error.code === '23505') {
    if (msg.includes('one_active_session_per_room')) {
      return 'Someone just checked into this room — try again.'
    }
    if (msg.includes('one_pending_request_per_room')) {
      return 'Someone is already requesting — try again shortly.'
    }
    if (msg.includes('join_requests_requester_id_room_id_key')) {
      return "You've already used your one request for this room."
    }
    return 'That conflicts with something that just happened — please try again.'
  }

  return msg
}
