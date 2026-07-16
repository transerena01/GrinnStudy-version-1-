import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabaseClient'

const GRINNELL_EMAIL = /^[^\s@]+@grinnell\.edu$/i

interface MagicLinkFormProps {
  mode: 'signup' | 'login'
}

type Status = 'idle' | 'sending' | 'code-entry' | 'verifying' | 'error'

export function MagicLinkForm({ mode }: MagicLinkFormProps) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  async function sendCode(e: FormEvent) {
    e.preventDefault()

    if (!GRINNELL_EMAIL.test(email)) {
      setStatus('error')
      setErrorMessage('Please use your @grinnell.edu email address.')
      return
    }

    setStatus('sending')

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: mode === 'signup',
        // Still sent in case someone prefers tapping the link, but the code below is
        // the primary path — it doesn't depend on redirect-URL config and isn't
        // vulnerable to email providers "clicking" the link before a person does.
        emailRedirectTo: window.location.origin,
      },
    })

    if (error) {
      setStatus('error')
      setErrorMessage(
        mode === 'login' && /not found|invalid/i.test(error.message)
          ? "We couldn't find an account for that email. Try signing up instead."
          : /rate limit/i.test(error.message)
            ? "We've sent a few codes recently and hit the email limit — wait a few minutes and try again."
            : error.message,
      )
      return
    }

    setStatus('code-entry')
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault()
    setStatus('verifying')

    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: 'email',
    })

    if (error) {
      setStatus('code-entry')
      setErrorMessage(/expired|invalid/i.test(error.message) ? 'That code is wrong or expired. Check your email and try again, or resend.' : error.message)
      return
    }
    // On success, AuthProvider's onAuthStateChange picks up the new session and the
    // page-level redirect (if session -> /home) takes it from here.
  }

  if (status === 'code-entry' || status === 'verifying') {
    return (
      <form onSubmit={verifyCode} className="flex flex-col gap-3">
        <p className="text-sm text-ink/70">
          We sent a 6-digit code to <strong>{email}</strong>. Enter it below — no need to open
          the email on this device.
        </p>
        <label htmlFor="code" className="text-sm font-medium text-ink/70">
          Verification code
        </label>
        <input
          id="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="123456"
          className="rounded-xl border border-ink/15 px-4 py-2.5 text-center text-lg tracking-[0.3em] outline-none focus:border-ink focus:ring-2 focus:ring-brand-pink"
        />
        {status !== 'verifying' && errorMessage && (
          <p className="text-sm text-red-600">{errorMessage}</p>
        )}
        <button
          type="submit"
          disabled={status === 'verifying' || code.length !== 6}
          className="rounded-full bg-ink px-4 py-2.5 font-medium text-white transition hover:bg-black disabled:opacity-60"
        >
          {status === 'verifying' ? 'Verifying…' : 'Verify & continue'}
        </button>
        <button
          type="button"
          onClick={() => {
            setStatus('idle')
            setCode('')
            setErrorMessage('')
          }}
          className="text-sm text-ink/40 hover:text-ink/70"
        >
          Use a different email
        </button>
      </form>
    )
  }

  return (
    <form onSubmit={sendCode} className="flex flex-col gap-3">
      <label htmlFor="email" className="text-sm font-medium text-ink/70">
        Grinnell email
      </label>
      <input
        id="email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@grinnell.edu"
        className="rounded-xl border border-ink/15 px-4 py-2.5 text-base outline-none focus:border-ink focus:ring-2 focus:ring-brand-pink"
      />
      {status === 'error' && <p className="text-sm text-red-600">{errorMessage}</p>}
      <button
        type="submit"
        disabled={status === 'sending'}
        className="rounded-full bg-ink px-4 py-2.5 font-medium text-white transition hover:bg-black disabled:opacity-60"
      >
        {status === 'sending' ? 'Sending code…' : 'Send verification code'}
      </button>
    </form>
  )
}
