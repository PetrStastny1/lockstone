// Random level candidates. The level tools and the daily puzzle score them with the solver.
import { COLOUR, GAP, PLAIN, RAIL_H, RAIL_V, WALL, rowsOf, type Cells, type Level, type Mode } from './rules.ts'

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

/** Lanes are snakes that start on the rim; every open cell but one (where the gap ends) belongs to a lane. */
export function docksCandidate(spec: DocksSpec, rng: () => number): Level | null {
  const { w, h } = spec
  const isWall = wallLayout(w, h, spec.walls, rng)
  if (!isWall) return null
  const n = w * h
  const owner = new Int8Array(n).fill(-1)
  const openCells = Array.from({ length: n }, (_, i) => i).filter((i) => !isWall[i])
  const rim = (i: number) => {
    const x = i % w
    const y = (i - x) / w
    return x === 0 || y === 0 || x === w - 1 || y === h - 1
  }
  const around = (c: number) => {
    const x = c % w
    return [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w].filter((d) => d >= 0 && d < n && !isWall[d] && owner[d] === -1)
  }
  const lanes: number[][] = []
  for (let c = 0; c < spec.colours; c++) {
    const starts = openCells.filter((i) => rim(i) && owner[i] === -1)
    if (!starts.length) return null
    const s = pick(starts, rng)
    owner[s] = c
    lanes.push([s])
  }
  // Grow the lanes round-robin until one free cell remains.
  let free = openCells.length - spec.colours
  let stalled = 0
  while (free > 1 && stalled < spec.colours * 4) {
    const c = Math.floor(rng() * spec.colours)
    const lane = lanes[c]
    const next = around(lane[lane.length - 1])
    if (!next.length) {
      stalled++
      continue
    }
    const d = pick(next, rng)
    owner[d] = c
    lane.push(d)
    free--
    stalled = 0
  }
  if (free !== 1) return null
  // Lanes of very different length make dull levels.
  const lengths = lanes.map((l) => l.length)
  if (Math.min(...lengths) < 2) return null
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
  if (lanes.some((lane, c) => cells[lane[0]] === COLOUR + c)) return null
  return asLevel('docks', w, h, cells, { lanes })
}
