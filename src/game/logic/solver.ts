// Breadth-first solver over compact states. Used by the level tools, the tests and the in-game hint worker.
import { COLOUR, GAP, PLAIN, RAIL_H, RAIL_V, WALL, canSlide, isWon, lockedMask, type Cells, type Level } from './rules.ts'

interface Codec {
  encode(cells: Cells): number
  decode(key: number, out: Cells): void
}

function journeyCodec(start: Cells): Codec {
  const n = start.length
  const colours: number[] = []
  let railsH = 0
  let railsV = 0
  for (const v of start) {
    if (v >= COLOUR) colours.push(v - COLOUR)
    else if (v === RAIL_H) railsH++
    else if (v === RAIL_V) railsV++
  }
  colours.sort((a, b) => a - b)
  const cargoAt = new Int8Array(colours.length)
  const hs: number[] = []
  const vs: number[] = []
  return {
    encode(cells) {
      hs.length = 0
      vs.length = 0
      let gap = 0
      for (let i = 0; i < n; i++) {
        const v = cells[i]
        if (v === GAP) gap = i
        else if (v >= COLOUR) cargoAt[colours.indexOf(v - COLOUR)] = i
        else if (v === RAIL_H) hs.push(i)
        else if (v === RAIL_V) vs.push(i)
      }
      // Rails of one axis are interchangeable, so they are kept sorted (ascending scan already sorts them).
      let key = gap
      for (let i = 0; i < cargoAt.length; i++) key = key * 64 + cargoAt[i]
      for (const p of hs) key = key * 64 + p
      for (const p of vs) key = key * 64 + p
      return key
    },
    decode(key, out) {
      for (let i = 0; i < n; i++) out[i] = start[i] === WALL ? WALL : PLAIN
      const digits: number[] = []
      const len = 1 + colours.length + railsH + railsV
      for (let i = 0; i < len; i++) {
        digits.push(key % 64)
        key = Math.floor(key / 64)
      }
      digits.reverse()
      out[digits[0]] = GAP
      let d = 1
      for (const c of colours) out[digits[d++]] = COLOUR + c
      for (let i = 0; i < railsH; i++) out[digits[d++]] = RAIL_H
      for (let i = 0; i < railsV; i++) out[digits[d++]] = RAIL_V
    },
  }
}

function docksCodec(start: Cells): Codec {
  const open: number[] = []
  start.forEach((v, i) => {
    if (v === WALL) return
    if (v !== GAP && v < COLOUR) throw new Error('Docks tiles must all be coloured')
    open.push(i)
  })
  if (open.length > 26) throw new Error('Docks board too large to encode')
  return {
    encode(cells) {
      let key = 0
      for (const i of open) key = key * 4 + (cells[i] === GAP ? 0 : cells[i] - COLOUR + 1)
      return key
    },
    decode(key, out) {
      out.fill(WALL)
      for (let k = open.length - 1; k >= 0; k--) {
        const d = key % 4
        key = (key - d) / 4
        out[open[k]] = d === 0 ? GAP : COLOUR + d - 1
      }
    },
  }
}

export const codecFor = (level: Level, cells: Cells): Codec => (level.mode === 'journey' ? journeyCodec(cells) : docksCodec(cells))

function neighboursOf(w: number, h: number): number[][] {
  const out: number[][] = []
  for (let i = 0; i < w * h; i++) {
    const x = i % w
    const y = (i - x) / w
    const list: number[] = []
    if (y > 0) list.push(i - w)
    if (y < h - 1) list.push(i + w)
    if (x > 0) list.push(i - 1)
    if (x < w - 1) list.push(i + 1)
    out.push(list)
  }
  return out
}

export type SolveResult =
  | { status: 'solved'; path: number[]; states: number }
  | { status: 'stuck'; states: number }
  | { status: 'unknown'; states: number }

/** Shortest solution from `cells`, or `stuck` when no reachable state wins. Stops at `cap` explored states. */
export function solve(level: Level, cells: Cells, cap = 2_000_000): SolveResult {
  const codec = codecFor(level, cells)
  const nb = neighboursOf(level.w, level.h)
  const index = new Map<number, number>()
  let keys = new Float64Array(4096)
  let parent = new Int32Array(4096)
  let moved = new Int8Array(4096)
  let count = 0
  const add = (key: number, p: number, cell: number) => {
    if (count === keys.length) {
      const k2 = new Float64Array(count * 2); k2.set(keys); keys = k2
      const p2 = new Int32Array(count * 2); p2.set(parent); parent = p2
      const m2 = new Int8Array(count * 2); m2.set(moved); moved = m2
    }
    keys[count] = key
    parent[count] = p
    moved[count] = cell
    index.set(key, count++)
  }
  const pathTo = (i: number) => {
    const path: number[] = []
    for (let c = i; parent[c] !== -1; c = parent[c]) path.push(moved[c])
    return path.reverse()
  }
  add(codec.encode(cells), -1, -1)
  if (isWon(level, cells)) return { status: 'solved', path: [], states: 1 }
  const cur = new Int8Array(cells.length)
  for (let qi = 0; qi < count; qi++) {
    codec.decode(keys[qi], cur)
    const locked = lockedMask(level, cur)
    const gap = cur.indexOf(GAP)
    for (const from of nb[gap]) {
      if (!canSlide(cur, locked, level.w, from, gap)) continue
      cur[gap] = cur[from]
      cur[from] = GAP
      const key = codec.encode(cur)
      if (!index.has(key)) {
        add(key, qi, from)
        if (isWon(level, cur)) return { status: 'solved', path: pathTo(count - 1), states: count }
        if (count >= cap) return { status: 'unknown', states: count }
      }
      cur[from] = cur[gap]
      cur[gap] = GAP
    }
  }
  return { status: 'stuck', states: count }
}

export interface Analysis {
  opt: number
  path: number[]
  states: number
  /** Share of reachable states from which the level can no longer be won. */
  deadShare: number
  /** Legal moves along the optimal route that lead into a dead state. */
  trapMoves: number
  /** Distinct optimal first moves (fewer = less obvious start). */
  firstOptimalMoves: number
  /** Optimal route steps where more than one move keeps the optimum. */
  freeSteps: number
  /** Moves left to win from a reachable position, or -1 when it is dead (or not reachable from the start). */
  toGoal(cells: Cells): number
}

/** Full state-graph analysis for level generation. Returns null when unsolvable or over `cap`. */
export function analyse(level: Level, cells: Cells, cap = 1_500_000): Analysis | null {
  const codec = codecFor(level, cells)
  const nb = neighboursOf(level.w, level.h)
  const index = new Map<number, number>()
  const keys: number[] = []
  const edgeFrom: number[] = []
  const edgeTo: number[] = []
  const won: number[] = []
  const firstEdge: number[] = []
  const push = (key: number) => {
    index.set(key, keys.length)
    keys.push(key)
    return keys.length - 1
  }
  push(codec.encode(cells))
  const cur = new Int8Array(cells.length)
  for (let qi = 0; qi < keys.length; qi++) {
    if (keys.length > cap) return null
    codec.decode(keys[qi], cur)
    firstEdge.push(edgeFrom.length)
    if (isWon(level, cur)) {
      won.push(qi)
      continue
    }
    const locked = lockedMask(level, cur)
    const gap = cur.indexOf(GAP)
    for (const from of nb[gap]) {
      if (!canSlide(cur, locked, level.w, from, gap)) continue
      cur[gap] = cur[from]
      cur[from] = GAP
      const key = codec.encode(cur)
      const to = index.get(key) ?? push(key)
      edgeFrom.push(qi)
      edgeTo.push(to)
      cur[from] = cur[gap]
      cur[gap] = GAP
    }
  }
  firstEdge.push(edgeFrom.length)
  if (won.length === 0) return null
  const n = keys.length
  // Reverse adjacency for the distance-to-goal sweep.
  const inCount = new Int32Array(n + 1)
  for (const t of edgeTo) inCount[t + 1]++
  for (let i = 0; i < n; i++) inCount[i + 1] += inCount[i]
  const inList = new Int32Array(edgeTo.length)
  const fill = inCount.slice()
  for (let e = 0; e < edgeTo.length; e++) inList[fill[edgeTo[e]]++] = edgeFrom[e]
  const toGoal = new Int32Array(n).fill(-1)
  const queue: number[] = []
  for (const g of won) {
    toGoal[g] = 0
    queue.push(g)
  }
  for (let qi = 0; qi < queue.length; qi++) {
    const s = queue[qi]
    for (let k = inCount[s]; k < inCount[s + 1]; k++) {
      const p = inList[k]
      if (toGoal[p] !== -1) continue
      toGoal[p] = toGoal[s] + 1
      queue.push(p)
    }
  }
  let dead = 0
  for (let i = 0; i < n; i++) if (toGoal[i] === -1) dead++
  const opt = toGoal[0]
  const path: number[] = []
  let trapMoves = 0
  let freeSteps = 0
  let firstOptimalMoves = 0
  let s = 0
  while (toGoal[s] > 0) {
    let chosen = -1
    let chosenCell = -1
    let optimal = 0
    for (let e = firstEdge[s]; e < firstEdge[s + 1]; e++) {
      const t = edgeTo[e]
      if (toGoal[t] === -1) trapMoves++
      if (toGoal[t] === toGoal[s] - 1) {
        optimal++
        if (chosen === -1) {
          chosen = t
          codec.decode(keys[t], cur)
          chosenCell = cur.indexOf(GAP)
          codec.decode(keys[s], cur)
        }
      }
    }
    if (s === 0) firstOptimalMoves = optimal
    if (optimal > 1) freeSteps++
    path.push(chosenCell)
    s = chosen
  }
  const lookup = (c: Cells) => {
    const i = index.get(codec.encode(c))
    return i === undefined ? -1 : toGoal[i]
  }
  return { opt, path, states: n, deadShare: dead / n, trapMoves, firstOptimalMoves, freeSteps, toGoal: lookup }
}
