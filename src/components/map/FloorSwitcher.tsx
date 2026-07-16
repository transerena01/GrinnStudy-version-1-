interface FloorSwitcherProps {
  floor: 1 | 2 | 3
  onChange: (floor: 1 | 2 | 3) => void
}

export function FloorSwitcher({ floor, onChange }: FloorSwitcherProps) {
  return (
    <div className="inline-flex rounded-full bg-white p-1 shadow-sm">
      {([1, 2, 3] as const).map((f) => (
        <button
          key={f}
          type="button"
          onClick={() => onChange(f)}
          aria-pressed={floor === f}
          className={`h-9 w-9 rounded-full text-sm font-semibold transition ${
            floor === f
              ? 'bg-ink text-white'
              : 'text-ink/60 hover:bg-brand-pink-soft'
          }`}
        >
          {f}
        </button>
      ))}
    </div>
  )
}
