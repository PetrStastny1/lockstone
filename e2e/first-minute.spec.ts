import { expect, test, type Page } from '@playwright/test'
import levels from '../src/content/levels.json' with { type: 'json' }
import { DIRS, gapOf, neighbour, parseCells, slide, type Level } from '../src/game/logic/rules.ts'
import { solve } from '../src/game/logic/solver.ts'

/** The first move along the optimal route that makes the level unwinnable. */
function firstTrap(level: Level): { prefix: number[]; trap: number } | null {
  let cells = parseCells(level)
  for (let k = 0; k < level.solution.length; k++) {
    const gap = gapOf(cells)
    for (const d of DIRS) {
      const from = neighbour(level.w, level.h, gap, d)
      const next = from < 0 ? null : slide(level, cells, from)
      if (next && solve(level, next).status === 'stuck') return { prefix: level.solution.slice(0, k), trap: from }
    }
    cells = slide(level, cells, level.solution[k])!
  }
  return null
}

type L = { id: string; solution: number[]; opt: number }
const journey = (levels as L[]).filter((l) => l.id.startsWith('j'))

const devices = [
  { name: 'desktop', viewport: { width: 1366, height: 768 }, isMobile: false, hasTouch: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
]

async function solveByTaps(page: Page, level: L): Promise<void> {
  for (const [i, cell] of level.solution.entries()) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    if (i < level.solution.length - 1) await expect(page.locator('[data-moves]')).toHaveText(String(i + 1))
  }
}

for (const device of devices) {
  test.describe(device.name, () => {
    test.use({ viewport: device.viewport, isMobile: device.isMobile, hasTouch: device.hasTouch })

    test('first minute: title, tap-to-lock, a short loop, the lock trap, undo and save', async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(String(e)))
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      await page.goto('/')
      await expect(page.locator('.logo')).toHaveText('Lockstone')
      await expect(page.locator('[data-action="continue"]')).toContainText('Play')

      // Level 1: one tap delivers and locks the cargo.
      await page.locator('[data-action="continue"]').click()
      await expect(page.locator('[data-name]')).toHaveText('Level 1')
      await expect(page.locator('.finger')).toBeVisible()
      await solveByTaps(page, journey[0])
      await expect(page.locator('.tile.locked')).toHaveCount(1)
      const sheet = page.locator('[data-layer] .sheet')
      await expect(sheet).toContainText('Locked in')
      await expect(sheet.locator('.bigstars .star.on')).toHaveCount(3)

      // Level 2: a short loop, solved on the optimum. Enter on the result sheet means Next.
      await expect(sheet.locator('[data-action="next"]')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.locator('[data-name]')).toHaveText('Level 2')
      await solveByTaps(page, journey[1])
      await expect(page.locator('[data-layer] .sheet')).toContainText('Locked in')
      await page.locator('[data-action="next"]').click()

      // Level 3: the lock rule tip, a smart move by drag, then undo.
      await expect(page.locator('[data-name]')).toHaveText('Level 3')
      await expect(page.locator('.banner.tip')).toBeVisible()
      const cargo = page.locator('.tile.cargo').first()
      // Tiles glide into place when a tray opens: measure once the cargo has stopped.
      let box = (await cargo.boundingBox())!
      for (let prev = { x: -1, y: -1 }; Math.abs(prev.x - box.x) + Math.abs(prev.y - box.y) > 0.5; ) {
        prev = box
        await page.waitForTimeout(120)
        box = (await cargo.boundingBox())!
      }
      const cx = box.x + box.width / 2
      const cy = box.y + box.height / 2
      for (const [dx, dy] of [[box.width, 0], [-box.width, 0], [0, box.height], [0, -box.height]]) {
        await page.mouse.move(cx, cy)
        await page.mouse.down()
        await page.mouse.move(cx + dx * 0.5, cy + dy * 0.5, { steps: 4 })
        await page.mouse.up()
        await page.waitForTimeout(450)
        if ((await page.locator('[data-moves]').textContent()) !== '0') break
      }
      await expect(page.locator('[data-moves]')).not.toHaveText('0')
      await page.locator('[data-action="undo"]').click()
      await expect(page.locator('[data-moves]')).toHaveText('0')

      // Progress is saved.
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lockstone.save.v1') ?? '{}'))
      expect(saved.stars).toMatchObject({ j1: 3, j2: 3 })
      expect(saved.coins).toBe(60 + 14 + 14)

      // Pause sheet opens and has a way back to the title.
      await page.locator('[data-action="pause"]').click()
      await page.locator('[data-layer] [data-action="home"]').click()
      await expect(page.locator('[data-action="continue"]')).toContainText('Level 3')
      expect(errors).toEqual([])
    })
  })
}

test('the first hint of a chapter is free and highlights the next optimal move', async ({ page }) => {
  await page.goto('/')
  await page.locator('[data-action="continue"]').click()
  await expect(page.locator('[data-hint-price]')).toHaveText('Free')
  await page.locator('[data-action="hint"]').click()
  await expect(page.locator('.tile.hinted')).toHaveAttribute('data-cell', String(journey[0].solution[0]))
  await expect(page.locator('[data-coins] b')).toHaveText('60')
  await expect(page.locator('[data-hint-price]')).toContainText('50')
})

test('stuck detection offers undo to the last good move', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('lockstone.save.v1', JSON.stringify({ version: 1, coins: 40, stars: { j1: 3, j2: 3 }, best: {}, owned: ['ivory'], finish: 'ivory', daily: { last: null, streak: 0, best: 0 }, settings: { sound: false, vibration: false, lang: 'en' } })))
  await page.reload()
  await page.locator('[data-action="continue"]').click()
  await expect(page.locator('[data-name]')).toHaveText('Level 3')
  // Walk the optimal route and find the first move that makes level 3 unwinnable, using the game's own solver.
  const found = firstTrap(levels[2] as unknown as Level)
  expect(found).not.toBeNull()
  for (const [i, cell] of found!.prefix.entries()) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    await expect(page.locator('[data-moves]')).toHaveText(String(i + 1))
  }
  await page.locator(`.tile[data-cell="${found!.trap}"]`).click()
  await expect(page.locator('.banner.stuck')).toBeVisible()
  await page.locator('[data-action="undo-good"]').click()
  await expect(page.locator('[data-moves]')).toHaveText(String(found!.prefix.length))
  await expect(page.locator('.banner.stuck')).toHaveCount(0)
})

type Full = Level & { exits?: string[] }
const all = levels as unknown as Full[]
const save = (extra: Record<string, unknown>) =>
  JSON.stringify({ version: 2, coins: 60, stars: {}, best: {}, owned: ['ivory'], finish: 'ivory', prompted: [], themes: ['atelier'], theme: 'atelier', daily: { last: null, streak: 0, best: 0 }, settings: { sound: false, vibration: false, lang: 'en' }, ...extra })
const cleared = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 3]))
const journeyIds = all.filter((l) => l.mode === 'journey').map((l) => l.id)
const docksIds = all.filter((l) => l.mode === 'docks').map((l) => l.id)

async function seed(page: Page, data: string): Promise<void> {
  await page.goto('/')
  await page.evaluate((d) => localStorage.setItem('lockstone.save.v1', d), data)
  await page.reload()
}

async function openById(page: Page, id: string): Promise<void> {
  await page.locator('[data-action="levels"]').click()
  await page.locator(`[data-action="open"][data-id="${id}"]`).click()
}

test('Docks are part of the campaign: level 9 is the first dock with its one-line tip, no separate mode anywhere', async ({ page }) => {
  await seed(page, save({ stars: cleared(journeyIds.slice(0, 7)) }))
  await expect(page.locator('[data-action="docks"]')).toHaveCount(0)
  await page.locator('[data-action="continue"]').click()
  await expect(page.locator('[data-name]')).toHaveText('Level 8')
  await solveByTaps(page, all.find((l) => l.id === 'j8')! as unknown as L)
  const sheet = page.locator('[data-layer] .sheet')
  await expect(sheet.locator('[data-action="next"]')).toBeFocused()
  await expect(sheet.locator('[data-action="docks"]')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-name]')).toHaveText('Level 9')
  await expect(page.locator('.tip')).toContainText('Fill each coloured lane from its exit')
  await expect(page.locator('.exit')).toHaveCount(2)
  await expect(page.locator('.lanes')).toHaveCount(0)
  // The level map is one list: the dock sits inline with its colour marker, no tabs.
  await page.locator('[data-action="pause"]').click()
  await page.locator('[data-layer] [data-action="levels"]').click()
  await expect(page.locator('[data-action="tab"]')).toHaveCount(0)
  const dock = page.locator('[data-action="open"][data-id="d1"]')
  await expect(dock).toHaveText(/^9/)
  await expect(dock.locator('.dockmark i')).toHaveCount(2)
  await expect(dock).toHaveAttribute('aria-label', 'Level 9 · Docks')
})

test('a version 2 save with Journey and Docks progress keeps every star and every open level', async ({ page }) => {
  const stars = cleared([...journeyIds.slice(0, 40), ...docksIds.slice(0, 20)])
  await seed(page, save({ stars, freeHints: ['journey-2'] }))
  const saved = await page.evaluate(() => (window as unknown as { __lockstone: { progress: () => { version: number; stars: object; opened: string[] } } }).__lockstone.progress())
  expect(saved.version).toBe(3)
  expect(saved.stars).toEqual(stars)
  // Continue goes on after the furthest cleared level, not back to an early dock.
  const at = all.findIndex((l) => l.id === 'j40')
  const label = await page.locator('[data-action="continue"]').textContent()
  expect(Number(label!.match(/Level (\d+)/)![1])).toBeGreaterThan(at + 1)
  await page.locator('[data-action="levels"]').click()
  for (const id of ['j41', 'd21', 'j1', 'd1', 'd20']) await expect(page.locator(`[data-action="open"][data-id="${id}"]`)).toBeEnabled()
  await expect(page.locator('.lvlbtn.locked').first()).toBeVisible()
})

test('the "ready to collect" prompt shows once, not after every level', async ({ page }) => {
  await seed(page, save({ coins: 200 }))
  await page.locator('[data-action="continue"]').click()
  await solveByTaps(page, journey[0])
  await expect(page.locator('[data-layer] .sheet')).toContainText('ready to collect')
  await page.keyboard.press('Enter')
  await solveByTaps(page, journey[1])
  await expect(page.locator('[data-layer] .sheet')).toContainText('Locked in')
  await expect(page.locator('[data-layer] .sheet')).not.toContainText('ready to collect')
})

test('title and map polish: star total as a star chip, Noir preview until Noir is owned, pinned chapter ribbon, solid locked levels', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  // A new player: no star chip yet; the preview board plays the cover's Noir dock with its caption.
  await expect(page.locator('[data-demo]')).toHaveAttribute('data-theme', 'noir')
  await expect(page.locator('.tease')).toContainText('Noir')
  await expect(page.locator('.starcount')).toHaveCount(0)
  await seed(page, save({ stars: cleared(journeyIds.slice(0, 3)) }))
  await expect(page.locator('[data-action="levels"] .starcount')).toHaveText('9')
  await expect(page.locator('[data-action="levels"] .starcount .star.on')).toHaveCount(1)
  await expect(page.locator('[data-action="levels"] .bubble')).toHaveCount(0)
  await page.locator('[data-action="levels"]').click()
  const locked = page.locator('.lvlbtn.locked').first()
  expect(await locked.evaluate((e) => getComputedStyle(e).opacity)).toBe('1')
  const ribbon = page.locator('.mapscreen .ribbon').first()
  expect(await ribbon.evaluate((e) => getComputedStyle(e).position)).toBe('sticky')
  await page.locator('.mapscreen').evaluate((e) => { e.style.scrollBehavior = 'auto'; e.scrollTop = 500 })
  // Chapter 1 is still in view: its ribbon stays below the header instead of scrolling away.
  const bar = (await page.locator('.mapscreen > .topbar').boundingBox())!
  const r = (await ribbon.boundingBox())!
  expect(r.y).toBeGreaterThanOrEqual(bar.y + bar.height - 8)
  expect(r.y).toBeLessThan(bar.y + bar.height + 24)
  // An owner of Noir sees the preview in their own theme.
  await seed(page, save({ themes: ['atelier', 'noir'] }))
  await expect(page.locator('[data-demo]')).not.toHaveAttribute('data-theme', 'noir')
  await expect(page.locator('.tease')).toHaveCount(0)
})

test('Noir is bought in the Collection and the gap stays marked on the board', async ({ page }) => {
  await seed(page, save({ coins: 500, stars: cleared(journeyIds.slice(0, 3)) }))
  await page.locator('[data-action="collection"]').click()
  await page.locator('[data-action="buy-theme"][data-id="noir"]').click()
  // Purchases above 200 coins ask once more.
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'noir')
  await page.locator('[data-layer] [data-action="buy-theme"][data-ok="1"]').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'noir')
  await expect(page.locator('[data-coins] b').first()).toHaveText('100')
  await page.locator('[data-action="home"]').click()
  await page.locator('[data-action="continue"]').click()
  const gap = all[3].rows.join('').indexOf('_')
  const w = all[3].w
  // Tiles glide into place when a tray opens: measure once the tray has stopped.
  let box = (await page.locator('.gapcell').boundingBox())!
  for (let prev = { x: -1, y: -1 }; Math.abs(prev.x - box.x) + Math.abs(prev.y - box.y) > 0.5; ) {
    prev = box
    await page.waitForTimeout(120)
    box = (await page.locator('.gapcell').boundingBox())!
  }
  await page.waitForTimeout(400)
  box = (await page.locator('.gapcell').boundingBox())!
  const tile = (await page.locator('.tile').first().boundingBox())!
  expect(Math.abs(box.width - tile.width)).toBeLessThan(2)
  // The marker sits on the gap: no tile overlaps it.
  for (const t of await page.locator('.tile').all()) {
    const b = (await t.boundingBox())!
    expect(Math.abs(b.x - box.x) < 2 && Math.abs(b.y - box.y) < 2, `tile on the gap ${gap % w},${Math.floor(gap / w)}`).toBe(false)
  }
})

const sizes = [
  { width: 800, height: 450 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]
for (const size of sizes) {
  test(`${size.width}×${size.height}: docks lanes, exits and slot numbers stay inside the tray; chapter titles are not cut`, async ({ page }) => {
    await page.setViewportSize(size)
    await seed(page, save({ stars: cleared([...journeyIds, ...docksIds]) }))
    for (const id of [docksIds[0], docksIds[3], docksIds[20], docksIds[docksIds.length - 1]]) {
      await openById(page, id)
      await page.waitForTimeout(250)
      const tray = (await page.locator('.tray').boundingBox())!
      expect(tray.x >= 0 && tray.y >= 0 && tray.x + tray.width <= size.width + 0.5 && tray.y + tray.height <= size.height + 0.5, `${id} tray inside the viewport`).toBe(true)
      for (const sel of ['.exit', '.slotno', '.tile', '.socket']) {
        for (const el of await page.locator(sel).all()) {
          const b = (await el.boundingBox())!
          expect(b.x >= tray.x - 0.5 && b.y >= tray.y - 0.5 && b.x + b.width <= tray.x + tray.width + 0.5 && b.y + b.height <= tray.y + tray.height + 0.5, `${id} ${sel} overflows the tray`).toBe(true)
        }
      }
      const clipped = await page.locator('[data-kicker]').evaluate((el) => el.scrollWidth > el.clientWidth + 1)
      expect(clipped, `${id} chapter title clipped`).toBe(false)
      await page.locator('[data-action="pause"]').click()
      await page.locator('[data-layer] [data-action="home"]').click()
    }
    for (let ch = 0; ch < 10; ch++) {
      await openById(page, journeyIds[ch * 15])
      const clipped = await page.locator('[data-kicker]').evaluate((el) => el.scrollWidth > el.clientWidth + 1)
      expect(clipped, `chapter ${ch + 1} title clipped`).toBe(false)
      await page.locator('[data-action="pause"]').click()
      await page.locator('[data-layer] [data-action="home"]').click()
    }
  })
}
