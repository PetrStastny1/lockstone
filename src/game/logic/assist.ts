// Help rules: when a dead end is announced, what undo costs, and what a hint shows. Pure, no DOM.
// Chapter 1 of the campaign is forgiving: the dead end shows at once and undo is free. From chapter 2 on, and in
// the daily puzzle (chapter 0), a dead end shows only after STUCK_GRACE more moves or when the player asks (Hint),
// and undone moves still count for stars, so the order decision costs something without blocking anyone.
import { HINT_PRICE } from './progress.ts'
import { colourOf, lockedMask, slide, type Cells, type Level } from './rules.ts'

/** Board moves after the move that made the level unwinnable before the dead end is announced (chapter 2+). */
export const STUCK_GRACE = 3
/** Price of a hint per remaining move when the whole rest of the level is shorter than a hint is worth. */
export const HINT_PRICE_PER_MOVE = 10

export const forgiving = (level: Pick<Level, 'chapter'>): boolean => level.chapter === 1

/** Failed moves (a tile that only shakes) on a dead line before the dead end is announced: the first one. */
export const STUCK_FAILS = 1

/**
 * Should the dead-end banner show now? `deadMoves` = moves on the board when the level became unwinnable.
 * `failed` = moves since then that only shook a tile (walled-in cargo): they never add board moves, so the grace
 * would never run out for a player who keeps pulling the same stuck tile.
 */
export function stuckVisible(level: Pick<Level, 'chapter'>, movesNow: number, deadMoves: number, asked: boolean, failed = 0): boolean {
  return asked || forgiving(level) || failed >= STUCK_FAILS || movesNow - deadMoves >= STUCK_GRACE
}

/**
 * The hint's order chips after an action that locked `colours` (in lock order): a matching lock takes off the first
 * chip, any other lock means the player left the hint's route and the chips no longer hold, so they go.
 */
export function followOrder(order: readonly number[], colours: readonly number[]): number[] {
  let rest = [...order]
  for (const c of colours) {
    if (rest[0] !== c) return []
    rest = rest.slice(1)
  }
  return rest
}

/** Colours that lock between two positions, in cell order. */
export function newLocks(level: Level, before: Cells, after: Cells): number[] {
  const a = lockedMask(level, before)
  const b = lockedMask(level, after)
  const out: number[] = []
  for (let i = 0; i < b.length; i++) if (b[i] && !a[i]) out.push(colourOf(after[i]))
  return out
}

/** Whether undo counts for stars at all: not in forgiving chapters. The amount is capped in session.ts (never above Restart). */
export function undoCost(level: Pick<Level, 'chapter'>, slidesTakenBack: number): number {
  return forgiving(level) ? 0 : Math.max(0, slidesTakenBack)
}

/** One free hint per campaign chapter (Journey and Docks levels alike); the daily puzzle has none. */
export function freeHintKey(level: Pick<Level, 'chapter'>): string | null {
  return level.chapter > 0 ? `chapter-${level.chapter}` : null
}

/** Coins a hint costs when `remaining` moves finish the level: full price, or less near the end. */
export function hintPrice(remaining: number): number {
  return Math.min(HINT_PRICE, Math.max(1, remaining) * HINT_PRICE_PER_MOVE)
}

export interface HintPlan {
  /** Slides up to and including the one that makes the next lock. */
  steps: number[]
  /** Colours in the order they lock along the solver's route (Journey: every cargo left; Docks: the next locks). */
  order: number[]
}

/** Splits a solver route into the path to the next lock and the delivery order of the whole route. */
export function hintPlan(level: Level, cells: Cells, path: readonly number[]): HintPlan {
  let cur = cells
  let locked = lockedMask(level, cur)
  let cut = -1
  const order: number[] = []
  for (let i = 0; i < path.length; i++) {
    const next = slide(level, cur, path[i])
    if (!next) break
    const after = lockedMask(level, next)
    for (let c = 0; c < after.length; c++) {
      if (after[c] && !locked[c]) {
        order.push(colourOf(next[c]))
        if (cut < 0) cut = i
      }
    }
    cur = next
    locked = after
  }
  const steps = path.slice(0, cut < 0 ? path.length : cut + 1)
  return { steps, order: level.mode === 'docks' ? order.slice(0, 4) : order }
}
