import { createContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabaseClient'

interface AuthContextValue {
  session: Session | null
  loading: boolean
  authError: string | null
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

// Supabase reports magic-link problems (expired, already used — e.g. an email
// provider's link-scanner clicking it first) by redirecting back with #error=... or
// ?error=... in the URL, rather than an in-app exception. Without reading this, the
// user just silently lands back on a plain page with no explanation, which is exactly
// the confusing "sent me back to the whole process" symptom.
function readAuthErrorFromUrl(): string | null {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const query = new URLSearchParams(window.location.search)
  const description = hash.get('error_description') || query.get('error_description')
  const error = hash.get('error') || query.get('error')
  if (!description && !error) return null

  window.history.replaceState(null, '', window.location.pathname)

  if (description) return description.replace(/\+/g, ' ')
  return 'That link is no longer valid. Please request a new code.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [authError] = useState<string | null>(() => readAuthErrorFromUrl())

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      setLoading(false)
    })

    return () => subscription.subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider value={{ session, loading, authError }}>{children}</AuthContext.Provider>
  )
}
