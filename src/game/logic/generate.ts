// Random level candidates. The level tools and the daily puzzle score them with the solver.
import { COLOUR, GAP, PLAIN, RAIL_H, RAIL_V, WALL, rowsOf, type Cells, type Dir, type Level, type Mode } from './rules.ts'

export interface JourneySpec {
  w: number
  h: number
  walls: number
  cargo: number
  railsH: number
  railsV: number
  /** Chance that a pad goes into a choke cell (where a locked tile narrows the tray). */
  choke: number
}

export interface DocksSpec {
  w: number
  h: number
  walls: number
  colours: number
  /** Most turns a lane may take (0 = straight lanes only). */
  bends?: number
}

const pick = <T>(items: readonly T[], rng: () => number): T => items[Math.floor(rng() * items.length)]

function inSquare(open: (i: number) => boolean, w: number, h: number, cell: number): boolean {
  const x = cell % w
  const y = (cell - x) / w
  for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
    const x0 = x + dx
    const y0 = y + dy
    if (x0 < 0 || y0 < 0 || x0 + 1 >= w || y0 + 1 >= h) continue
    const a = y0 * w + x0
    if (open(a) && open(a + 1) && open(a + w) && open(a + w + 1)) return true
  }
  return false
}

function connected(open: (i: number) => boolean, w: number, h: number): boolean {
  const n = w * h
  const start = Array.from({ length: n }, (_, i) => i).find(open)
  if (start === undefined) return false
  const seen = new Uint8Array(n)
  const stack = [start]
  seen[start] = 1
  let count = 0
  while (stack.length) {
    const c = stack.pop()!
    count++
    const x = c % w
    for (const d of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) {
      if (d < 0 || d >= n || seen[d] || !open(d)) continue
      seen[d] = 1
      stack.push(d)
    }
  }
  let total = 0
  for (let i = 0; i < n; i++) if (open(i)) total++
  return count === total
}

/** Every open cell sits in an open 2×2 square (one gap cannot carry a tile down a 1-wide corridor) and the tray is connected. */
export function healthyTray(isWall: Uint8Array, w: number, h: number): boolean {
  const open = (i: number) => !isWall[i]
  for (let i = 0; i < w * h; i++) if (open(i) && !inSquare(open, w, h, i)) return false
  return connected(open, w, h)
}

export function wallLayout(w: number, h: number, count: number, rng: () => number): Uint8Array | null {
  const isWall = new Uint8Array(w * h)
  let placed = 0
  for (let attempt = 0; attempt < count * 30 && placed < count; attempt++) {
    const c = Math.floor(rng() * w * h)
    if (isWall[c]) continue
    isWall[c] = 1
    if (healthyTray(isWall, w, h)) placed++
    else isWall[c] = 0
  }
  return placed === count ? isWall : null
}

/** Cells whose locking would break the tray's health: pads here force an order. */
export function chokeCells(isWall: Uint8Array, w: number, h: number): number[] {
  const out: number[] = []
  for (let i = 0; i < w * h; i++) {
    if (isWall[i]) continue
    isWall[i] = 1
    if (!healthyTray(isWall, w, h)) out.push(i)
    isWall[i] = 0
  }
  return out
}

function freeCell(cells: Cells, rng: () => number, avoid: readonly number[] = []): number {
  for (;;) {
    const i = Math.floor(rng() * cells.length)
    if (cells[i] === PLAIN && !avoid.includes(i)) return i
  }
}

function asLevel(mode: Mode, w: number, h: number, cells: Cells, extra: Partial<Level>): Level {
  return { id: '', mode, w, h, rows: rowsOf(cells, w), opt: 0, solution: [], chapter: 0, ...extra }
}

export function journeyCandidate(spec: JourneySpec, rng: () => number): Level | null {
  const { w, h } = spec
  const isWall = wallLayout(w, h, spec.walls, rng)
  if (!isWall) return null
  const cells = new Int8Array(w * h).fill(PLAIN)
  isWall.forEach((v, i) => {
    if (v) cells[i] = WALL
  })
  const chokes = chokeCells(isWall, w, h)
  const targets: number[] = []
  for (let c = 0; c < spec.cargo; c++) {
    const pool = chokes.filter((i) => !targets.includes(i))
    targets.push(pool.length && rng() < spec.choke ? pick(pool, rng) : freeCell(cells, rng, targets))
  }
  for (let c = 0; c < spec.cargo; c++) cells[freeCell(cells, rng, [targets[c]])] = COLOUR + c
  for (let i = 0; i < spec.railsH; i++) cells[freeCell(cells, rng)] = RAIL_H
  for (let i = 0; i < spec.railsV; i++) cells[freeCell(cells, rng)] = RAIL_V
  cells[freeCell(cells, rng)] = GAP
  return asLevel('journey', w, h, cells, { targets })
}

const STEP: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const BACK: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }
const TURNS: Record<Dir, Dir[]> = { up: ['left', 'right'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] }

/**
 * Lanes are short runs from an exit in the rim straight inward, turning at most `bends` times, so a player reads
 * them at a glance. Every open cell but one (where the gap ends) belongs to a lane.
 */
export function docksCandidate(spec: DocksSpec, rng: () => number): Level | null {
  const { w, h } = spec
  const isWall = wallLayout(w, h, spec.walls, rng)
  if (!isWall) return null
  const n = w * h
  const openCells = Array.from({ length: n }, (_, i) => i).filter((i) => !isWall[i])
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x)
  const bends = spec.bends ?? 1
  for (let attempt = 0; attempt < 400; attempt++) {
    const owner = new Int8Array(n).fill(-1)
    const lanes: number[][] = []
    const exits: Dir[] = []
    const free = (c: number) => c >= 0 && !isWall[c] && owner[c] === -1
    let ok = true
    for (let c = 0; c < spec.colours && ok; c++) {
      // Starts: a free cell whose outside neighbour in some direction is off the board; the lane runs the other way.
      const starts: [number, Dir][] = []
      for (const cell of openCells) {
        if (!free(cell)) continue
        const x = cell % w
        const y = (cell - x) / w
        for (const side of ['up', 'down', 'left', 'right'] as Dir[]) {
          const [dx, dy] = STEP[side]
          if (at(x + dx, y + dy) !== -1) continue
          const [ix, iy] = STEP[BACK[side]]
          if (free(at(x + ix, y + iy))) starts.push([cell, side])
        }
      }
      if (!starts.length) {
        ok = false
        break
      }
      const [s, side] = pick(starts, rng)
      const lane = [s]
      owner[s] = c
      let dir = BACK[side]
      let turns = 0
      const remaining = () => openCells.filter(free).length
      const share = Math.ceil((remaining() - 1) / (spec.colours - c))
      for (;;) {
        if (c === spec.colours - 1 ? remaining() <= 1 : lane.length >= share && rng() < 0.7) break
        const last = lane[lane.length - 1]
        const x = last % w
        const y = (last - x) / w
        const ahead = at(x + STEP[dir][0], y + STEP[dir][1])
        const turnOptions = turns < bends ? TURNS[dir].filter((d) => free(at(x + STEP[d][0], y + STEP[d][1]))) : []
        let next = -1
        if (free(ahead) && (turnOptions.length === 0 || rng() < 0.75)) next = ahead
        else if (turnOptions.length) {
          dir = pick(turnOptions, rng)
          turns++
          next = at(x + STEP[dir][0], y + STEP[dir][1])
        }
        if (next < 0) break
        owner[next] = c
        lane.push(next)
      }
      lanes.push(lane)
      exits.push(side)
    }
    if (!ok || openCells.filter(free).length !== 1) continue
    const lengths = lanes.map((l) => l.length)
    if (Math.min(...lengths) < 2 || Math.max(...lengths) > Math.min(...lengths) * 2 + 1) continue
    const tiles: number[] = []
    lanes.forEach((lane, c) => lane.forEach(() => tiles.push(COLOUR + c)))
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
    }
    const cells = new Int8Array(n).fill(WALL)
    const slots = [...openCells]
    const gapAt = Math.floor(rng() * slots.length)
    cells[slots[gapAt]] = GAP
    slots.splice(gapAt, 1)
    slots.forEach((cell, k) => {
      cells[cell] = tiles[k]
    })
    // No lane may start already filled.
    if (lanes.some((lane, c) => cells[lane[0]] === COLOUR + c)) continue
    return asLevel('docks', w, h, cells, { lanes, exits })
  }
  return null
}

/** Number of direction changes along a lane. */
export function laneBends(lane: readonly number[]): number {
  let bends = 0
  for (let i = 2; i < lane.length; i++) if (lane[i] - lane[i - 1] !== lane[i - 1] - lane[i - 2]) bends++
  return bends
}
