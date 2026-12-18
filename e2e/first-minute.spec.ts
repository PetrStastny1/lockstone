import { expect, test, type Page } from '@playwright/test'
import levels from '../src/content/levels.json' with { type: 'json' }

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

      // Level 2: a short loop, solved on the optimum.
      await sheet.locator('[data-action="next"]').click()
      await expect(page.locator('[data-name]')).toHaveText('Level 2')
      await solveByTaps(page, journey[1])
      await expect(page.locator('[data-layer] .sheet')).toContainText('Locked in')
      await page.locator('[data-action="next"]').click()

      // Level 3: the lock rule tip, a smart move by drag, then undo.
      await expect(page.locator('[data-name]')).toHaveText('Level 3')
      await expect(page.locator('.banner.tip')).toBeVisible()
      const cargo = page.locator('.tile.cargo').first()
      const box = (await cargo.boundingBox())!
      const cx = box.x + box.width / 2
      const cy = box.y + box.height / 2
      for (const [dx, dy] of [[box.width, 0], [-box.width, 0], [0, box.height], [0, -box.height]]) {
        await page.mouse.move(cx, cy)
        await page.mouse.down()
        await page.mouse.move(cx + dx * 0.5, cy + dy * 0.5, { steps: 4 })
        await page.mouse.up()
        await page.waitForTimeout(150)
        if ((await page.locator('[data-moves]').textContent()) !== '0') break
      }
      await expect(page.locator('[data-moves]')).not.toHaveText('0')
      await page.locator('[data-action="undo"]').click()
      await expect(page.locator('[data-moves]')).toHaveText('0')

      // Progress is saved.
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lockstone.save.v1') ?? '{}'))
      expect(saved.stars).toMatchObject({ j1: 3, j2: 3 })
      expect(saved.coins).toBe(40 + 25 + 25)

      // Pause sheet opens and has a way back to the title.
      await page.locator('[data-action="pause"]').click()
      await page.locator('[data-layer] [data-action="home"]').click()
      await expect(page.locator('[data-action="continue"]')).toContainText('Level 3')
      expect(errors).toEqual([])
    })
  })
}

test('a hint highlights the next optimal move and costs 20 coins', async ({ page }) => {
  await page.goto('/')
  await page.locator('[data-action="continue"]').click()
  await page.locator('[data-action="hint"]').click()
  await expect(page.locator('.tile.hinted')).toHaveAttribute('data-cell', String(journey[0].solution[0]))
  await expect(page.locator('[data-coins] b')).toHaveText('20')
})

test('stuck detection offers undo to the last good move', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('lockstone.save.v1', JSON.stringify({ version: 1, coins: 40, stars: { j1: 3, j2: 3 }, best: {}, owned: ['ivory'], finish: 'ivory', daily: { last: null, streak: 0, best: 0 }, settings: { sound: false, vibration: false, lang: 'en' } })))
  await page.reload()
  await page.locator('[data-action="continue"]').click()
  await expect(page.locator('[data-name]')).toHaveText('Level 3')
  // Walk the optimal route and find the first move that makes level 3 unwinnable, using the game's own solver.
  const found = await page.evaluate(async () => {
    const rules = await import('/src/game/logic/rules.ts')
    const solver = await import('/src/game/logic/solver.ts')
    const data = (await import('/src/content/levels.json')).default as never[]
    const level = data[2] as Parameters<typeof rules.slide>[0] & { solution: number[] }
    let cells = rules.parseCells(level)
    for (let k = 0; k < level.solution.length; k++) {
      const gap = rules.gapOf(cells)
      for (const d of rules.DIRS) {
        const from = rules.neighbour(level.w, level.h, gap, d)
        if (from < 0) continue
        const next = rules.slide(level, cells, from)
        if (next && solver.solve(level, next).status === 'stuck') return { prefix: level.solution.slice(0, k), trap: from }
      }
      cells = rules.slide(level, cells, level.solution[k])!
    }
    return null
  })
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
