// One campaign: the Docks levels woven into the Journey. Pure; used by the level build (tools/levels/build.ts merge)
// and checked by src/content/levels.test.ts against the shipped order.
import type { Level } from '../game/logic/rules.ts'

/** The first dock comes right after this Journey level: the cover shows the colourful docks, so a new player meets one within the first minutes (QA gate 2026-12-21). */
export const FIRST_DOCK_AFTER = 4

/**
 * Journey order stays as built (chapters of 15 = one new idea each). Dock k (0-based) follows Journey level
 * FIRST_DOCK_AFTER for k = 0, then the rest are spread evenly up to the second-to-last Journey level, so the
 * campaign ends on the last Masters level and the Docks difficulty (2 colours -> 3 colours -> walls and rails)
 * rises with the Journey. Each dock joins the chapter of the Journey level before it.
 */
export function weave(journey: readonly Level[], docks: readonly Level[]): Level[] {
  const lastAfter = journey.length - 1
  const after = (k: number) => (docks.length < 2 ? FIRST_DOCK_AFTER : Math.round(FIRST_DOCK_AFTER + (k * (lastAfter - FIRST_DOCK_AFTER)) / (docks.length - 1)))
  const out: Level[] = []
  let k = 0
  journey.forEach((level, i) => {
    out.push(level)
    while (k < docks.length && after(k) === i + 1) out.push({ ...docks[k++], chapter: level.chapter })
  })
  while (k < docks.length) out.push({ ...docks[k++], chapter: journey[journey.length - 1].chapter })
  return out
}
