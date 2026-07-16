import { Link, Navigate } from 'react-router-dom'
import { MagicLinkForm } from '../components/MagicLinkForm'
import { SquirrelMascot } from '../components/auth/SquirrelMascot'
import { useAuth } from '../auth/useAuth'

export function SignUp() {
  const { session } = useAuth()
  if (session) return <Navigate to="/home" replace />

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-cream px-5 py-10">
      <div className="w-full max-w-sm">
        <SquirrelMascot />
        <h1 className="mt-4 text-center text-2xl font-bold text-ink">Sign up</h1>
        <p className="mt-1 text-center text-sm text-ink/70">
          Only @grinnell.edu addresses can create an account. We'll email you a 6-digit code —
          no password needed.
        </p>
        <div className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
          <MagicLinkForm mode="signup" />
        </div>
        <p className="mt-6 text-center text-sm text-ink/50">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-ink hover:opacity-70">
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}
