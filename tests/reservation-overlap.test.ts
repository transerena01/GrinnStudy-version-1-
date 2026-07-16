// Integration test against the LIVE Supabase project (no local/mock DB in this
// project — see SETUP.md). It proves overlap protection is enforced by the
// DATABASE, not the client: every insert here goes straight through
// @supabase/supabase-js, bypassing the app's UI and its discrete-block slot
// generator entirely, the same way a malicious or buggy client would.
//
// Uses two dedicated, permanent test-fixture accounts (see the
// 20260720091000_qa_test_fixtures.sql migration) signed in via password auth, each
// on its OWN Supabase client instance — a single client can only hold one session at
// a time, and testing a real race between two different users requires two really
// independent sessions acting concurrently.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

const ALPHA = { email: 'qa.tester.alpha@grinnell.edu', password: 'QaFixture!2026' }
const BETA = { email: 'qa.tester.beta@grinnell.edu', password: 'QaFixture!2026' }

// A room with no seeded activity, and a date far enough out that it can't collide
// with any real seed data (which only ever seeds "today"/"tomorrow"/"day after").
const TEST_ROOM = '2S08'
function testDate(): string {
  const d = new Date()
  d.setDate(d.getDate() + 10)
  return d.toISOString().slice(0, 10)
}
const DATE = testDate()

async function newSignedInClient(creds: { email: string; password: string }) {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  const { data, error } = await client.auth.signInWithPassword(creds)
  if (error) throw new Error(`Failed to sign in as ${creds.email}: ${error.message}`)
  return { client, userId: data.user!.id }
}

function bookSlot(client: SupabaseClient, userId: string, startTime: string, endTime: string) {
  return client
    .from('reservations')
    .insert({
      room_id: TEST_ROOM,
      user_id: userId,
      reservation_date: DATE,
      start_time: startTime,
      end_time: endTime,
      party_size: 2,
    })
    .select()
    .single()
}

// RLS gives ordinary users cancel (UPDATE), not delete, on reservations — same as any
// real user would have. This cleans up via the app's own permitted path rather than
// requiring elevated access the test shouldn't need.
async function cancelTestReservations(client: SupabaseClient) {
  await client
    .from('reservations')
    .update({ status: 'cancelled' })
    .eq('room_id', TEST_ROOM)
    .eq('reservation_date', DATE)
    .eq('status', 'upcoming')
}

describe('reservation overlap protection', () => {
  let alpha: Awaited<ReturnType<typeof newSignedInClient>>
  let beta: Awaited<ReturnType<typeof newSignedInClient>>

  beforeAll(async () => {
    alpha = await newSignedInClient(ALPHA)
    beta = await newSignedInClient(BETA)
  })

  afterAll(async () => {
    await cancelTestReservations(alpha.client)
    await cancelTestReservations(beta.client)
    await alpha.client.auth.signOut()
    await beta.client.auth.signOut()
  })

  it('accepts the first booking for an open slot', async () => {
    const result = await bookSlot(alpha.client, alpha.userId, '10:00:00', '11:00:00')
    expect(result.error).toBeNull()
    expect(result.data?.room_id).toBe(TEST_ROOM)
  })

  it('rejects a second reservation for the exact same slot', async () => {
    const result = await bookSlot(beta.client, beta.userId, '10:00:00', '11:00:00')
    expect(result.error).not.toBeNull()
    expect(result.error?.code).toBe('23P01') // GiST exclusion constraint violation
  })

  it('rejects a PARTIALLY overlapping reservation with a different start time — not an exact-match check', async () => {
    // 10:30–11:30 shares no start time with the 10:00–11:00 booking above, but
    // genuinely overlaps it for 30 minutes.
    const result = await bookSlot(beta.client, beta.userId, '10:30:00', '11:30:00')
    expect(result.error).not.toBeNull()
    expect(result.error?.code).toBe('23P01')
  })

  it('allows a genuinely non-overlapping, back-to-back reservation', async () => {
    // Starts exactly when the first booking ends — must NOT be rejected.
    const result = await bookSlot(beta.client, beta.userId, '11:00:00', '12:00:00')
    expect(result.error).toBeNull()
  })

  it('rejects a truly concurrent double-booking of the same slot (the race)', async () => {
    // Two different, independent, already-authenticated sessions submit the same
    // slot at the same moment — this is the scenario a sequential test can't prove.
    const [alphaResult, betaResult] = await Promise.allSettled([
      bookSlot(alpha.client, alpha.userId, '13:00:00', '14:00:00'),
      bookSlot(beta.client, beta.userId, '13:00:00', '14:00:00'),
    ])

    const outcomes = [alphaResult, betaResult].map((r) =>
      r.status === 'fulfilled' ? r.value : { error: r.reason, data: null },
    )
    const succeeded = outcomes.filter((o) => !o.error)
    const failed = outcomes.filter((o) => o.error)

    expect(succeeded.length).toBe(1)
    expect(failed.length).toBe(1)
  })
})
