// Shared <symbol> defs for the four room-state icons, referenced via <use>. Kept as
// plain geometric shapes (no icon library) so each reads clearly at ~14px.
export function RoomIconDefs() {
  return (
    <defs>
      <symbol id="icon-check" viewBox="0 0 24 24">
        <path
          d="M4 13l5 5L20 6"
          fill="none"
          stroke="currentColor"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </symbol>

      <symbol id="icon-clock" viewBox="0 0 24 24">
        <circle cx={12} cy={12} r={8.5} fill="none" stroke="currentColor" strokeWidth={2.6} />
        <path
          d="M12 7v5.5l4 2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </symbol>

      <symbol id="icon-person" viewBox="0 0 24 24">
        <circle cx={12} cy={8} r={4} fill="currentColor" />
        <path
          d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
        />
      </symbol>

      <symbol id="icon-cap" viewBox="0 0 24 24">
        <path d="M12 4 2 9l10 5 10-5-10-5Z" fill="currentColor" />
        <path
          d="M6 11.5V17c0 1.4 2.7 3 6 3s6-1.6 6-3v-5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </symbol>
    </defs>
  )
}
