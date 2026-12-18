// One attempt at a level: board, tile identities for animation, move count and undo history.
import { GAP, WALL, gapOf, isWon, lockedMask, parseCells, slide, type Cells, type Level } from './rules.ts'

export interface Snapshot {
  cells: Cells
  ids: Int16Array
  moves: number
}

export interface Session extends Snapshot {
  level: Level
  history: Snapshot[]
  /** Slides taken back by undo that still count for stars (chapter 2 on, see assist.ts). */
  wasted: number
}

/** One tile sliding one cell; `locks` when it locks on arrival. */
export interface Step {
  id: number
  from: number
  to: number
  locks: boolean
}

export function startSession(level: Level): Session {
  const cells = parseCells(level)
  const ids = new Int16Array(cells.length)
  let next = 0
  cells.forEach((v, i) => {
    ids[i] = v === GAP || v === WALL ? -1 : next++
  })
  return { level, cells, ids, moves: 0, history: [], wasted: 0 }
}

/** Applies a whole action (one or more slides). Returns null and changes nothing when any slide is illegal. */
export function act(session: Session, slides: readonly number[]): { session: Session; steps: Step[] } | null {
  if (slides.length === 0 || isWon(session.level, session.cells)) return null
  const { limit } = session.level
  if (limit !== undefined && session.moves + slides.length > limit) return null
  let cells = session.cells
  const ids = session.ids.slice()
  const steps: Step[] = []
  for (const from of slides) {
    const gap = gapOf(cells)
    const before = lockedMask(session.level, cells)
    const next = slide(session.level, cells, from)
    if (!next) return null
    const after = lockedMask(session.level, next)
    const id = ids[from]
    ids[gap] = id
    ids[from] = -1
    // A slide can lock more than the moved tile (a Docks lane prefix closing), so report any new lock.
    let locks = false
    for (let i = 0; i < after.length; i++) if (after[i] && !before[i]) locks = true
    steps.push({ id, from, to: gap, locks })
    cells = next
  }
  const history = [...session.history, { cells: session.cells, ids: session.ids, moves: session.moves }]
  return { session: { ...session, cells, ids, moves: session.moves + slides.length, history }, steps }
}

/**
 * Star count after taking the board back to `snap`. A return to the start is a Restart (+0, nothing carried over).
 * Otherwise the slides taken back count, but never more than the moves a Restart would make the player replay to
 * reach the same position, so taking back is never a worse deal than Restart.
 */
function wastedAfter(session: Session, snap: Snapshot, costly: boolean): number {
  if (snap.moves === 0) return 0
  return session.wasted + (costly ? Math.min(session.moves - snap.moves, snap.moves) : 0)
}

/** Takes back the last action. `costly`: the slides taken back still count for stars (see wastedAfter). */
export function undo(session: Session, costly = false): Session | null {
  const last = session.history.at(-1)
  if (!last) return null
  return { ...session, ...last, history: session.history.slice(0, -1), wasted: wastedAfter(session, last, costly) }
}

/** Rewinds to the history entry at `index` (0 = the start). `costly` as for undo. */
export function rewindTo(session: Session, index: number, costly = false): Session {
  const snap = session.history[index]
  if (!snap) return session
  return { ...session, ...snap, history: session.history.slice(0, index), wasted: wastedAfter(session, snap, costly) }
}

/** Moves the stars are measured on: moves on the board plus undone moves that still count. */
export const starMoves = (session: Session): number => session.moves + session.wasted

/** Moves on the board after `depth` actions of the current line. */
export const movesAt = (session: Session, depth: number): number => (depth < session.history.length ? session.history[depth].moves : session.moves)

export function progressOf(session: Session): { done: number; total: number } {
  const locked = lockedMask(session.level, session.cells)
  const done = locked.reduce((n, v) => n + v, 0)
  const total = session.level.mode === 'journey' ? (session.level.targets?.length ?? 0) : (session.level.lanes ?? []).reduce((n, l) => n + l.length, 0)
  return { done, total }
}

export const sessionWon = (session: Session): boolean => isWon(session.level, session.cells)

export const outOfMoves = (session: Session): boolean =>
  session.level.limit !== undefined && session.moves >= session.level.limit && !sessionWon(session)
