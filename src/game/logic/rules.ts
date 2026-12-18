// Pure rules of Lockstone. No DOM, no clock, no randomness.

export const GAP = 0
export const PLAIN = 1
export const RAIL_H = 2
export const RAIL_V = 3
export const WALL = 4
/** Coloured tile of colour c is COLOUR + c (cargo in Journey, every tile in Docks). */
export const COLOUR = 8

export type Mode = 'journey' | 'docks'
export type Dir = 'up' | 'down' | 'left' | 'right'
export const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right']

export interface Level {
  id: string
  mode: Mode
  w: number
  h: number
  /** '#' wall, '_' gap, '.' plain, '-' rail moving left/right, '|' rail moving up/down, 'A'..'C' coloured tile. */
  rows: string[]
  /** Journey: pad cell index for each cargo colour (index = colour). */
  targets?: number[]
  /** Docks: per colour, the lane slots in fill order; slot 0 touches the exit in the tray rim. */
  lanes?: number[][]
  /** Docks: the rim side of each lane's exit (slot 0 is the cell just inside it). */
  exits?: Dir[]
  /** Move limit, when the level has one. */
  limit?: number
  /** Fewest moves, from the solver. */
  opt: number
  /** 3★ target in moves for a player who only uses smart moves (tools/levels; never below `opt`). */
  par?: number
  /** One optimal solution as the cells moved into the gap, in order. */
  solution: number[]
  chapter: number
}

export type Cells = Int8Array

export function parseCells(level: Pick<Level, 'rows' | 'w' | 'h'>): Cells {
  const cells = new Int8Array(level.w * level.h)
  level.rows.forEach((row, y) => {
    for (let x = 0; x < level.w; x++) cells[y * level.w + x] = codeOf(row[x])
  })
  return cells
}

function codeOf(ch: string): number {
  switch (ch) {
    case '_': return GAP
    case '.': return PLAIN
    case '-': return RAIL_H
    case '|': return RAIL_V
    case '#': return WALL
    default: {
      const c = ch.charCodeAt(0) - 65
      if (c < 0 || c > 3) throw new Error(`Unknown cell "${ch}"`)
      return COLOUR + c
    }
  }
}

export function rowsOf(cells: Cells, w: number): string[] {
  const rows: string[] = []
  for (let y = 0; y < cells.length / w; y++) {
    let row = ''
    for (let x = 0; x < w; x++) {
      const v = cells[y * w + x]
      row += v === GAP ? '_' : v === PLAIN ? '.' : v === RAIL_H ? '-' : v === RAIL_V ? '|' : v === WALL ? '#' : String.fromCharCode(65 + v - COLOUR)
    }
    rows.push(row)
  }
  return rows
}

export const colourOf = (v: number): number => (v >= COLOUR ? v - COLOUR : -1)

export function gapOf(cells: Cells): number {
  return cells.indexOf(GAP)
}

export function neighbour(w: number, h: number, cell: number, dir: Dir): number {
  const x = cell % w
  const y = (cell - x) / w
  switch (dir) {
    case 'up': return y > 0 ? cell - w : -1
    case 'down': return y < h - 1 ? cell + w : -1
    case 'left': return x > 0 ? cell - 1 : -1
    case 'right': return x < w - 1 ? cell + 1 : -1
  }
}

export function dirBetween(w: number, from: number, to: number): Dir {
  if (to === from - w) return 'up'
  if (to === from + w) return 'down'
  if (to === from - 1) return 'left'
  return 'right'
}

/**
 * Locked cells. Journey: a cargo tile on its own pad. Docks: the longest prefix of each lane whose slots all
 * hold the lane's colour (the lane fills from the exit inward). Locking depends on positions only.
 */
export function lockedMask(level: Level, cells: Cells): Uint8Array {
  const locked = new Uint8Array(cells.length)
  if (level.mode === 'journey') {
    level.targets?.forEach((pad, colour) => {
      if (cells[pad] === COLOUR + colour) locked[pad] = 1
    })
  } else {
    level.lanes?.forEach((lane, colour) => {
      for (const slot of lane) {
        if (cells[slot] !== COLOUR + colour) break
        locked[slot] = 1
      }
    })
  }
  return locked
}

/** Can the tile at `from` slide into the gap at `gap` (orthogonal neighbours)? */
export function canSlide(cells: Cells, locked: Uint8Array, w: number, from: number, gap: number): boolean {
  const v = cells[from]
  if (v === GAP || v === WALL || locked[from]) return false
  const horizontal = Math.abs(from - gap) === 1
  if (v === RAIL_H && !horizontal) return false
  if (v === RAIL_V && horizontal) return false
  const dx = Math.abs((from % w) - (gap % w))
  const dy = Math.abs(Math.floor(from / w) - Math.floor(gap / w))
  return dx + dy === 1
}

/** Slides the tile at `from` into the gap. Returns null when the move is illegal. */
export function slide(level: Level, cells: Cells, from: number): Cells | null {
  const gap = gapOf(cells)
  if (!canSlide(cells, lockedMask(level, cells), level.w, from, gap)) return null
  const next = cells.slice()
  next[gap] = cells[from]
  next[from] = GAP
  return next
}

export function isWon(level: Level, cells: Cells): boolean {
  if (level.mode === 'journey') return (level.targets ?? []).every((pad, colour) => cells[pad] === COLOUR + colour)
  return (level.lanes ?? []).every((lane, colour) => lane.every((slot) => cells[slot] === COLOUR + colour))
}

/** Tapping a tile in the gap's row or column slides the whole line toward the gap. Returns the cells moved, in order. */
export function lineMoves(level: Level, cells: Cells, tapped: number): number[] | null {
  const { w } = level
  const gap = gapOf(cells)
  if (tapped === gap || cells[tapped] === WALL) return null
  const sameRow = Math.floor(tapped / w) === Math.floor(gap / w)
  const sameCol = tapped % w === gap % w
  if (!sameRow && !sameCol) return null
  const step = sameCol ? (tapped < gap ? -w : w) : tapped < gap ? -1 : 1
  const seq: number[] = []
  let cur = cells
  for (let p = gap + step; ; p += step) {
    const next = slide(level, cur, p)
    if (!next) return null
    seq.push(p)
    cur = next
    if (p === tapped) return seq
  }
}

/** Would the tile now at `from`, moved into `to`, lock there? */
export function locksAt(level: Level, cells: Cells, locked: Uint8Array, from: number, to: number): boolean {
  const colour = colourOf(cells[from])
  if (colour < 0) return false
  if (level.mode === 'journey') return level.targets?.[colour] === to
  const lane = level.lanes?.[colour]
  if (!lane) return false
  const next = lane.findIndex((slot) => !locked[slot])
  return next >= 0 && lane[next] === to
}

/**
 * Smart move: the tile at `tile` steps one cell in `dir`. The gap first travels to that cell by the shortest route
 * that never moves `tile`, never moves a locked tile and never parks a tile where it would lock by accident.
 * Returns every single slide (cells moved into the gap, in order) or null when impossible.
 */
export function smartMoves(level: Level, cells: Cells, tile: number, dir: Dir): number[] | null {
  const { w, h } = level
  const locked = lockedMask(level, cells)
  const dest = neighbour(w, h, tile, dir)
  if (dest < 0 || cells[dest] === WALL || locked[dest] || locked[tile]) return null
  const v = cells[tile]
  if (v === GAP || v === WALL) return null
  if (v === RAIL_H && (dir === 'up' || dir === 'down')) return null
  if (v === RAIL_V && (dir === 'left' || dir === 'right')) return null
  const gap = gapOf(cells)
  // BFS over gap positions. Along a shortest route no cell repeats, so each step moves an original tile.
  const prev = new Int32Array(cells.length).fill(-2)
  prev[gap] = -1
  const queue = [gap]
  for (let qi = 0; qi < queue.length && prev[dest] === -2; qi++) {
    const p = queue[qi]
    for (const d of DIRS) {
      const q = neighbour(w, h, p, d)
      if (q < 0 || prev[q] !== -2 || q === tile) continue
      if (!canSlide(cells, locked, w, q, p)) continue
      if (locksAt(level, cells, locked, q, p)) continue
      prev[q] = p
      queue.push(q)
    }
  }
  if (prev[dest] === -2) return null
  const route: number[] = []
  for (let p = dest; prev[p] !== -1; p = prev[p]) route.push(p)
  route.reverse()
  route.push(tile)
  return route
}

/** Plays a list of slides; null if any is illegal. */
export function play(level: Level, cells: Cells, moves: readonly number[]): Cells | null {
  let cur: Cells | null = cells
  for (const m of moves) {
    if (!cur) return null
    cur = slide(level, cur, m)
  }
  return cur
}

/** Stars against the level's par (the smart-move target, see par.ts). */
export function stars(moves: number, par: number): 1 | 2 | 3 {
  if (moves <= par) return 3
  if (moves <= twoStarLimit(par)) return 2
  return 1
}

export const twoStarLimit = (par: number): number => par + Math.max(4, Math.ceil(par * 0.25))

/** Rim side of a lane's exit: stored, or derived from where slot 0 touches the rim. */
export function exitSide(level: Pick<Level, 'w' | 'h' | 'lanes' | 'exits'>, colour: number): Dir {
  const stored = level.exits?.[colour]
  if (stored) return stored
  const slot = level.lanes![colour][0]
  const x = slot % level.w
  const y = (slot - x) / level.w
  return x === 0 ? 'left' : x === level.w - 1 ? 'right' : y === 0 ? 'up' : 'down'
}
