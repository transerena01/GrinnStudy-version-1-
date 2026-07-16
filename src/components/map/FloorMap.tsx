import { motion } from 'framer-motion'
import floorplan from '../../data/floorplan.json'
import { RoomIconDefs } from './RoomIconDefs'
import { ROOM_STATE_STYLE, type RoomState } from './roomState'
import type { RoomStatusRow } from '../../hooks/useRoomStatus'

// floorplan.json holds PLACEHOLDER geometry (see its _comment and LIMITATIONS.md) —
// every room's polygon points are data, not code, so real measured coordinates can
// replace them later without touching this component.
type FloorplanRoom = {
  floor: number
  wing: 'N' | 'S'
  roomNumber: number
  capacity: number
  top: [number, number][]
  wallLeft: [number, number][]
  wallRight: [number, number][]
  labelAnchor: [number, number]
  badgeAnchor: [number, number]
}

const rooms = floorplan.rooms as unknown as Record<string, FloorplanRoom>
const wingLabels = floorplan.wingLabels as {
  floor: number
  wing: 'N' | 'S'
  text: string
  x: number
  y: number
}[]
const { viewBox } = floorplan

const ICON_COLOR: Record<RoomState, string> = {
  black: '#ffffff',
  red: '#ffffff',
  yellow: '#1a1a19',
  green: '#ffffff',
}

function pointsAttr(points: [number, number][]) {
  return points.map(([x, y]) => `${x},${y}`).join(' ')
}

interface FloorMapProps {
  floor: 1 | 2 | 3
  statusByRoomId: Map<string, RoomStatusRow>
  selectedRoomId: string | null
  onSelectRoom: (roomId: string, tileRect: DOMRect) => void
}

export function FloorMap({ floor, statusByRoomId, selectedRoomId, onSelectRoom }: FloorMapProps) {
  const floorRoomIds = Object.keys(rooms).filter((id) => rooms[id].floor === floor)
  const floorWingLabels = wingLabels.filter((w) => w.floor === floor)
  const roomIsSelected = selectedRoomId != null

  return (
    <svg
      viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
      className="h-full w-full touch-manipulation select-none"
      role="img"
      aria-label={`Floor ${floor} room map`}
    >
      <defs>
        <RoomIconDefs />
        <filter id="room-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity="0.25" />
        </filter>
      </defs>

      {/* Floor plane — gives the whole scene a "surface" instead of floating shapes.
          Recedes (desaturates + dims) once a room is tapped, per DESIGN.md, so the
          expanding detail panel reads as coming FROM the tile, not a modal from
          nowhere. */}
      <motion.rect
        x={viewBox.minX}
        y={viewBox.minY}
        width={viewBox.width}
        height={viewBox.height}
        fill="#ffeaf0"
        rx={24}
        animate={{ opacity: roomIsSelected ? 0.5 : 1, filter: roomIsSelected ? 'saturate(0.3)' : 'saturate(1)' }}
        transition={{ duration: 0.35 }}
      />

      {floorWingLabels.map((w) => (
        <text
          key={`${w.wing}-label`}
          x={w.x}
          y={w.y}
          textAnchor="middle"
          className="fill-slate-500"
          style={{ fontSize: 15, fontWeight: 600, letterSpacing: 0.3 }}
        >
          {w.text}
        </text>
      ))}

      {floorRoomIds.map((roomId) => {
        const room = rooms[roomId]
        const status = statusByRoomId.get(roomId)
        const state = status?.state ?? 'green'
        const style = ROOM_STATE_STYLE[state]
        const isSelected = selectedRoomId === roomId

        return (
          <motion.g
            key={roomId}
            onClick={(e) => onSelectRoom(roomId, e.currentTarget.getBoundingClientRect())}
            className="cursor-pointer"
            filter="url(#room-shadow)"
            whileTap={{ scale: 1.08 }}
            animate={{
              opacity: roomIsSelected && !isSelected ? 0.35 : 1,
              filter: roomIsSelected && !isSelected ? 'saturate(0.3)' : 'saturate(1)',
            }}
            transition={{ duration: 0.35 }}
            style={{ transformOrigin: `${room.labelAnchor[0]}px ${room.labelAnchor[1]}px` }}
          >
            <title>
              {roomId} — {style.label}
              {state === 'red' && status?.headcount != null ? ` · ${status.headcount} here` : ''}
              {` · seats ${room.capacity}`}
            </title>

            <polygon points={pointsAttr(room.wallLeft)} fill={style.wallLeft} />
            <polygon points={pointsAttr(room.wallRight)} fill={style.wallRight} />
            {/* Available rooms pulse slowly to draw the eye — the loudest state, per
                DESIGN.md. Occupied (and every other state) stays still. */}
            <motion.polygon
              points={pointsAttr(room.top)}
              fill={style.fill}
              stroke={isSelected ? '#1a1a1a' : 'rgba(255,255,255,0.35)'}
              strokeWidth={isSelected ? 2.5 : 1}
              animate={state === 'green' ? { opacity: [1, 0.8, 1] } : { opacity: 1 }}
              transition={
                state === 'green'
                  ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0.2 }
              }
            />

            <use
              href={`#icon-${style.icon}`}
              x={room.labelAnchor[0] - 6}
              y={room.labelAnchor[1] - 9}
              width={12}
              height={12}
              color={ICON_COLOR[state]}
            />

            <text
              x={room.badgeAnchor[0]}
              y={room.badgeAnchor[1] + 3}
              textAnchor="middle"
              style={{ fontSize: 7, fontWeight: 600 }}
              fill="rgba(255,255,255,0.9)"
            >
              {String(room.roomNumber).padStart(2, '0')}
            </text>
          </motion.g>
        )
      })}
    </svg>
  )
}
