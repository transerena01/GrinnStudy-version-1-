import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useRoomStatus, type RoomStatusRow } from '../../hooks/useRoomStatus'
import { FloorMap } from './FloorMap'
import { FloorSwitcher } from './FloorSwitcher'
import { ROOM_STATE_STYLE } from './roomState'
import { RoomDetailSheet } from '../room/RoomDetailSheet'

export function MapView() {
  const [floor, setFloor] = useState<1 | 2 | 3>(1)
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [expandOrigin, setExpandOrigin] = useState<DOMRect | null>(null)
  const { data, isLoading, isError, error } = useRoomStatus()
  const prevFloor = useRef(floor)
  const direction = floor > prevFloor.current ? 1 : -1

  const statusByRoomId = useMemo(() => {
    const map = new Map<string, RoomStatusRow>()
    for (const row of data ?? []) map.set(row.room_id, row)
    return map
  }, [data])

  function handleFloorChange(next: 1 | 2 | 3) {
    prevFloor.current = floor
    setFloor(next)
  }

  function handleSelectRoom(roomId: string, tileRect: DOMRect) {
    setExpandOrigin(tileRect)
    setSelectedRoomId(roomId)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-2 px-4 pt-3">
        <FloorSwitcher floor={floor} onChange={handleFloorChange} />
        <Legend />
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden p-2">
        {isLoading && (
          <div className="flex h-full items-center justify-center text-sm text-ink/50">
            Loading room status…
          </div>
        )}
        {isError && (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-red-600">
            Couldn't load room status: {error instanceof Error ? error.message : 'unknown error'}
          </div>
        )}
        {!isLoading && !isError && (
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={floor}
              custom={direction}
              initial={{ y: direction * 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -direction * 40, opacity: 0 }}
              transition={{ duration: 0.28, ease: 'easeInOut' }}
              className="absolute inset-2"
            >
              <FloorMap
                floor={floor}
                statusByRoomId={statusByRoomId}
                selectedRoomId={selectedRoomId}
                onSelectRoom={handleSelectRoom}
              />
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      <AnimatePresence>
        {selectedRoomId && (
          <RoomDetailSheet
            roomId={selectedRoomId}
            status={statusByRoomId.get(selectedRoomId)}
            expandOrigin={expandOrigin}
            onClose={() => setSelectedRoomId(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink/60">
      {(Object.keys(ROOM_STATE_STYLE) as (keyof typeof ROOM_STATE_STYLE)[]).map((state) => (
        <span key={state} className="flex items-center gap-1">
          <span
            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: ROOM_STATE_STYLE[state].fill }}
          />
          {ROOM_STATE_STYLE[state].label}
        </span>
      ))}
    </div>
  )
}
