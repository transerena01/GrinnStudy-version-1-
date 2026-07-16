import { Link } from 'react-router-dom'
import { MapView } from '../components/map/MapView'

export function Home() {
  return (
    <div className="flex h-svh flex-col bg-cream">
      <header className="flex shrink-0 items-center justify-between px-4 py-3">
        <span className="text-sm font-semibold text-ink">HSSC Room Finder</span>
        <Link
          to="/profile"
          className="rounded-full border border-ink/20 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-brand-pink-soft"
        >
          Profile
        </Link>
      </header>

      <main className="min-h-0 flex-1">
        <MapView />
      </main>
    </div>
  )
}
