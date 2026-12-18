// Help rules from chapter 2 on (src/game/logic/assist.ts), the hint content, the daily result and the desktop layout.
import { expect, test, type Page } from '@playwright/test'
import levels from '../src/content/levels.json' with { type: 'json' }
import { STUCK_GRACE } from '../src/game/logic/assist.ts'
import { dailyLevel, dayKey } from '../src/game/logic/daily.ts'
import { DIRS, PLAIN, gapOf, locksAt, lockedMask, neighbour, parseCells, play, slide, type Level } from '../src/game/logic/rules.ts'
import { solve } from '../src/game/logic/solver.ts'

const all = levels as unknown as Level[]
const journeyIds = all.filter((l) => l.mode === 'journey').map((l) => l.id)
const save = (extra: Record<string, unknown>) =>
  JSON.stringify({ version: 2, coins: 60, stars: {}, best: {}, owned: ['ivory'], finish: 'ivory', prompted: [], themes: ['atelier'], theme: 'atelier', daily: { last: null, streak: 0, best: 0 }, settings: { sound: false, vibration: false, lang: 'en' }, ...extra })
const cleared = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 3]))

async function seed(page: Page, data: string): Promise<void> {
  await page.goto('/')
  await page.evaluate((d) => localStorage.setItem('lockstone.save.v1', d), data)
  await page.reload()
}

async function tapAll(page: Page, cells: number[]): Promise<void> {
  for (const [i, cell] of cells.entries()) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    if (i < cells.length - 1) await expect(page.locator('[data-moves]')).toHaveText(String(i + 1))
  }
}

/** The first move along the optimal route that makes the level unwinnable, and plain tiles to shuffle after it. */
function trapAndShuffle(level: Level): { prefix: number[]; trap: number; shuffle: number[] } | null {
  let cells = parseCells(level)
  for (let k = 0; k < level.solution.length; k++) {
    const gap = gapOf(cells)
    for (const d of DIRS) {
      const from = neighbour(level.w, level.h, gap, d)
      const next = from < 0 ? null : slide(level, cells, from)
      if (!next || solve(level, next).status !== 'stuck') continue
      // Toggle a plain neighbour of the new gap back and forth: moves that change nothing.
      const g = gapOf(next)
      const locked = lockedMask(level, next)
      for (const e of DIRS) {
        const n = neighbour(level.w, level.h, g, e)
        if (n < 0 || next[n] !== PLAIN || locksAt(level, next, locked, n, g)) continue
        const shuffle = Array.from({ length: STUCK_GRACE }, (_, i) => (i % 2 === 0 ? n : g))
        if (play(level, next, shuffle)) return { prefix: level.solution.slice(0, k), trap: from, shuffle }
      }
    }
    cells = slide(level, cells, level.solution[k])!
  }
  return null
}

test('from chapter 2 a dead end shows only after a few more moves, and undoing it costs stars', async ({ page }) => {
  const index = all.findIndex((l, i) => l.mode === 'journey' && l.chapter === 2 && i >= 15 && trapAndShuffle(l))
  const level = all[index]
  const found = trapAndShuffle(level)!
  await seed(page, save({ stars: cleared(journeyIds.slice(0, index)) }))
  await page.locator('[data-action="continue"]').click()
  await expect(page.locator('[data-name]')).toHaveText(`Level ${index + 1}`)
  for (const cell of [...found.prefix, found.trap]) await page.locator(`.tile[data-cell="${cell}"]`).click()
  await expect(page.locator('[data-moves]')).toHaveText(String(found.prefix.length + 1))
  await page.waitForTimeout(900)
  await expect(page.locator('.banner.stuck')).toHaveCount(0)
  for (const [i, cell] of found.shuffle.entries()) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    await expect(page.locator('[data-moves]')).toHaveText(String(found.prefix.length + 2 + i))
    if (i < found.shuffle.length - 1) {
      await page.waitForTimeout(500)
      await expect(page.locator('.banner.stuck')).toHaveCount(0)
    }
  }
  await expect(page.locator('.banner.stuck')).toContainText('Undone moves still count')
  await page.locator('[data-action="undo-good"]').click()
  await expect(page.locator('.banner.stuck')).toHaveCount(0)
  // Everything after the last good position was taken back (the trap and the shuffle). It counts by the counter, but
  // never more than a Restart: going back to move 0 is a Restart (+0), elsewhere at most the moves kept.
  await expect(page.locator('[data-moves]')).toHaveText(String(found.prefix.length))
  const cost = Math.min(STUCK_GRACE + 1, found.prefix.length)
  if (cost === 0) await expect(page.locator('[data-wasted]')).toBeHidden()
  else await expect(page.locator('[data-wasted]')).toHaveText(`+${cost}`)
})

test('a wrong first lock: Undo to last good move costs the same as Restart (+0)', async ({ page }) => {
  const index = all.findIndex((l, i) => l.mode === 'journey' && l.chapter === 2 && i >= 15 && trapAndShuffle(l)?.prefix.length === 0)
  expect(index).toBeGreaterThan(0)
  const found = trapAndShuffle(all[index])!
  await seed(page, save({ stars: cleared(journeyIds.slice(0, index)) }))
  await page.locator('[data-action="continue"]').click()
  for (const cell of [found.trap, ...found.shuffle]) await page.locator(`.tile[data-cell="${cell}"]`).click()
  await expect(page.locator('.banner.stuck')).toBeVisible()
  await page.locator('[data-action="undo-good"]').click()
  await expect(page.locator('[data-moves]')).toHaveText('0')
  await expect(page.locator('[data-wasted]')).toBeHidden()
})

test('walled-in cargo: a move that only shakes on a dead line shows the dead end at once', async ({ page }) => {
  const index = all.findIndex((l, i) => l.mode === 'journey' && l.chapter === 2 && i >= 15 && trapAndShuffle(l))
  const found = trapAndShuffle(all[index])!
  await seed(page, save({ stars: cleared(journeyIds.slice(0, index)) }))
  await page.locator('[data-action="continue"]').click()
  for (const cell of [...found.prefix, found.trap]) await page.locator(`.tile[data-cell="${cell}"]`).click()
  await expect(page.locator('[data-moves]')).toHaveText(String(found.prefix.length + 1))
  await page.waitForTimeout(900)
  await expect(page.locator('.banner.stuck')).toHaveCount(0)
  // Pulling a tile that cannot move only shakes it and adds no move; the banner must not wait for the grace.
  await page.locator('.tile.locked').first().click()
  await expect(page.locator('.banner.stuck')).toBeVisible({ timeout: 1500 })
  await expect(page.locator('[data-moves]')).toHaveText(String(found.prefix.length + 1))
})

test('the hint order chips clear on Restart and on Undo', async ({ page }) => {
  const level = all.find((l) => l.mode === 'journey' && l.chapter === 4)!
  const index = all.indexOf(level)
  await seed(page, save({ coins: 200, stars: cleared(journeyIds.slice(0, index)), freeHints: ['journey-4'] }))
  await page.locator('[data-action="continue"]').click()
  await page.locator('[data-action="hint"]').click()
  await expect(page.locator('.banner.order .chip')).toHaveCount(level.targets!.length)
  await page.locator('.ctl[data-action="restart"]').click()
  await expect(page.locator('.banner.order')).toHaveCount(0)
  await page.locator('[data-action="hint"]').click()
  await expect(page.locator('.banner.order .chip')).toHaveCount(level.targets!.length)
  const cell = await page.locator('.tile.hinted').getAttribute('data-cell')
  await page.locator(`.tile[data-cell="${cell}"]`).click()
  await expect(page.locator('[data-moves]')).toHaveText('1')
  await page.locator('[data-action="undo"]').click()
  await expect(page.locator('[data-moves]')).toHaveText('0')
  await expect(page.locator('.banner.order')).toHaveCount(0)
})

test('asking for a hint on a dead line shows the dead end for free', async ({ page }) => {
  const index = all.findIndex((l, i) => l.mode === 'journey' && l.chapter === 2 && i >= 15 && trapAndShuffle(l))
  const found = trapAndShuffle(all[index])!
  await seed(page, save({ coins: 100, stars: cleared(journeyIds.slice(0, index)) }))
  await page.locator('[data-action="continue"]').click()
  for (const cell of [...found.prefix, found.trap]) await page.locator(`.tile[data-cell="${cell}"]`).click()
  await page.waitForTimeout(600)
  await expect(page.locator('.banner.stuck')).toHaveCount(0)
  await page.locator('[data-action="hint"]').click()
  await expect(page.locator('.banner.stuck')).toBeVisible()
  await expect(page.locator('[data-coins] b')).toHaveText('100')
})

test('a paid hint shows the delivery order and the whole path to the next lock', async ({ page }) => {
  const level = all.find((l) => l.mode === 'journey' && l.chapter === 4)!
  const index = all.indexOf(level)
  await seed(page, save({ coins: 120, stars: cleared(journeyIds.slice(0, index)), freeHints: ['journey-4'] }))
  await page.locator('[data-action="continue"]').click()
  await page.locator('[data-action="hint"]').click()
  await expect(page.locator('.banner.order .chip')).toHaveCount(level.targets!.length)
  await expect(page.locator('[data-coins] b')).toHaveText('70')
  // Follow the highlighted tile until the first lock: the hint never runs out before it.
  for (let k = 0; k < 60 && (await page.locator('.tile.locked').count()) === 0; k++) {
    const cell = await page.locator('.tile.hinted').getAttribute('data-cell')
    expect(cell).not.toBeNull()
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    await page.waitForTimeout(120)
  }
  await expect(page.locator('.tile.locked')).toHaveCount(1)
  await expect(page.locator('.banner.order .chip')).toHaveCount(level.targets!.length - 1)
})

test('1440×900: the HUD and the controls sit next to the tray', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seed(page, save({ stars: cleared(journeyIds.slice(0, 3)) }))
  await page.locator('[data-action="continue"]').click()
  await page.waitForTimeout(400)
  const tray = (await page.locator('.tray').boundingBox())!
  const moves = (await page.locator('[data-moves]').boundingBox())!
  const undo = (await page.locator('[data-action="undo"]').boundingBox())!
  expect(tray.x - (moves.x + moves.width)).toBeLessThan(80)
  expect(tray.x - (moves.x + moves.width)).toBeGreaterThan(0)
  expect(undo.x - (tray.x + tray.width)).toBeLessThan(80)
  expect(undo.x - (tray.x + tray.width)).toBeGreaterThan(0)
})

test('the daily result offers the Journey and the time to the next puzzle; the title shows the countdown', async ({ page }) => {
  await seed(page, save({ stars: cleared(journeyIds.slice(0, 6)) }))
  await page.locator('[data-action="daily"]').click()
  await expect(page.locator('[data-kicker]')).toHaveText('Daily puzzle')
  const { solution } = dailyLevel(dayKey(Date.now()))
  await tapAll(page, solution)
  const sheet = page.locator('[data-layer] .sheet')
  await expect(sheet).toContainText('Daily solved')
  await expect(sheet).toContainText(/Next puzzle in \d+ h/)
  await expect(sheet.locator('.btn.primary')).toContainText('Level 7')
  await sheet.locator('[data-action="home"]').click()
  await expect(page.locator('[data-action="daily"]')).toContainText(/Next in \d+ h/)
  await page.locator('[data-action="daily"]').click()
  await expect(page.locator('[data-kicker]')).toHaveText('Daily puzzle')
  await tapAll(page, solution)
  await page.locator('[data-layer] [data-action="continue"]').click()
  await expect(page.locator('[data-name]')).toHaveText('Level 7')
})
