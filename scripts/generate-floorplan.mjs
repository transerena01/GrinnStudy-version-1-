// Generates src/data/floorplan.json — the PLACEHOLDER isometric room geometry.
// Run with: node scripts/generate-floorplan.mjs
//
// This produces a deterministic layout (each wing a compact 5x2 grid of rooms,
// projected isometrically, North wing stacked above South wing) purely so every one
// of the 60 rooms has SVG coordinates to render. It is not a real measured floor
// plan — see LIMITATIONS.md.
// Re-running this script regenerates the whole file from scratch; once real
// coordinates exist, floorplan.json should be hand-edited directly and this script
// should no longer be run.

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT_PATH = join(__dirname, '../src/data/floorplan.json')

const FLOORS = [1, 2, 3]
const WINGS = ['N', 'S']
const ROOMS_PER_WING = 10
const CAPACITIES = [2, 4, 6, 8]

// Isometric tile stride: moving one "column" shifts the projected point by
// (halfTileW, halfTileH); moving one "row" shifts it by (-halfTileW, halfTileH).
const HALF_TILE_W = 60
const HALF_TILE_H = 30

// Each wing is a compact 5-column x 2-row grid (row-major room numbering: 1-5 top
// row, 6-10 bottom row) rather than a single long line — a much tighter bounding
// box, which matters on a narrow mobile viewport. Wings are stacked vertically
// (North above South) with a fixed gap, computed once the North wing's block
// height is known.
const WING_COLS = 5
const WING_ROWS = 2

// Room top-face footprint (isometric diamond), in px, well inside the tile stride
// so neighboring rooms never touch — that gap is what reads as a corridor.
const ROOM_HALF_W = 34
const ROOM_HALF_H = 17
const WALL_HEIGHT = 22
const WING_GAP = 46

function isoProject(col, row) {
  return {
    x: (col - row) * HALF_TILE_W,
    y: (col + row) * HALF_TILE_H,
  }
}

function roomDiamond(cx, cy) {
  return [
    [cx, cy - ROOM_HALF_H], // top
    [cx + ROOM_HALF_W, cy], // right
    [cx, cy + ROOM_HALF_H], // bottom
    [cx - ROOM_HALF_W, cy], // left
  ]
}

function wallQuads(diamond) {
  const [, right, bottom, left] = diamond
  const drop = ([x, y]) => [x, y + WALL_HEIGHT]
  return {
    // Left wall: the face under the left→bottom edge (shaded darkest — faces away from light).
    left: [left, bottom, drop(bottom), drop(left)],
    // Right wall: the face under the bottom→right edge (mid shade).
    right: [bottom, right, drop(right), drop(bottom)],
  }
}

// Local (wing-relative) center for room index i (0-based), row-major: rooms 1-5 in
// the top row, 6-10 in the bottom row.
function wingLocalCenter(i) {
  const col = i % WING_COLS
  const row = Math.floor(i / WING_COLS)
  return isoProject(col, row)
}

// Compute one wing's local bounding box (including wall extrusion) once, so the
// South wing can be stacked directly beneath the North wing with a fixed gap —
// a pure vertical translation, not another isoProject row offset (which would
// reintroduce a diagonal spread).
let wingLocalMinY = Infinity
let wingLocalMaxY = -Infinity
for (let i = 0; i < ROOMS_PER_WING; i++) {
  const { y } = wingLocalCenter(i)
  wingLocalMinY = Math.min(wingLocalMinY, y - ROOM_HALF_H)
  wingLocalMaxY = Math.max(wingLocalMaxY, y + ROOM_HALF_H + WALL_HEIGHT)
}
const WING_BLOCK_HEIGHT = wingLocalMaxY - wingLocalMinY
const WING_ORIGIN_Y = { N: 0, S: WING_BLOCK_HEIGHT + WING_GAP }

const rooms = {}
const wingLabels = []

for (const floor of FLOORS) {
  for (const wing of WINGS) {
    const originY = WING_ORIGIN_Y[wing]
    for (let i = 0; i < ROOMS_PER_WING; i++) {
      const roomNumber = i + 1
      const id = `${floor}${wing}${String(roomNumber).padStart(2, '0')}`
      const local = wingLocalCenter(i)
      const cx = local.x
      const cy = local.y + originY
      const top = roomDiamond(cx, cy)
      const walls = wallQuads(top)
      const capacity = CAPACITIES[(roomNumber - 1) % CAPACITIES.length]

      rooms[id] = {
        floor,
        wing,
        roomNumber,
        capacity,
        top,
        wallLeft: walls.left,
        wallRight: walls.right,
        labelAnchor: [cx, cy - 3],
        badgeAnchor: [cx, cy + 9],
      }
    }

    // Anchor the wing label above the wing's top-left room, per floor.
    const first = wingLocalCenter(0)
    wingLabels.push({
      floor,
      wing,
      text: wing === 'N' ? 'North Wing' : 'South Wing',
      x: first.x,
      y: first.y + originY - ROOM_HALF_H - 18,
    })
  }
}

// Compute a tight bounding box across every point we generated, then pad it —
// this is what makes the SVG viewBox correct regardless of the constants above.
let minX = Infinity
let minY = Infinity
let maxX = -Infinity
let maxY = -Infinity

function extend(points) {
  for (const [x, y] of points) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
}

for (const room of Object.values(rooms)) {
  extend(room.top)
  extend(room.wallLeft)
  extend(room.wallRight)
}
for (const label of wingLabels) {
  minX = Math.min(minX, label.x)
  maxX = Math.max(maxX, label.x)
  minY = Math.min(minY, label.y)
  maxY = Math.max(maxY, label.y)
}

const PAD = 40
const viewBox = {
  minX: Math.floor(minX - PAD),
  minY: Math.floor(minY - PAD),
  width: Math.ceil(maxX - minX + PAD * 2),
  height: Math.ceil(maxY - minY + PAD * 2),
}

const floorplan = {
  _comment:
    'PLACEHOLDER geometry generated by scripts/generate-floorplan.mjs — real measured ' +
    'floor-plan coordinates are not available yet. Replace these room polygons with ' +
    'real ones (same shape: top/wallLeft/wallRight point arrays) once measured; no ' +
    'component code needs to change. See LIMITATIONS.md.',
  viewBox,
  wingLabels,
  rooms,
}

writeFileSync(OUT_PATH, JSON.stringify(floorplan, null, 2) + '\n')
console.log(`Wrote ${Object.keys(rooms).length} rooms to ${OUT_PATH}`)
