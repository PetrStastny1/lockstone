// Saves under a full storage quota and the daily puzzle across midnight (Codex review 2026-12-18).
import { expect, test, type Page } from '@playwright/test'
import levels from '../src/content/levels.json' with { type: 'json' }
import { dailyLevel } from '../src/game/logic/daily.ts'
import type { Level } from '../src/game/logic/rules.ts'

const all = levels as unknown as Level[]
const save = (extra: Record<string, unknown>) =>
  JSON.stringify({ version: 3, coins: 60, stars: {}, best: {}, owned: ['ivory'], finish: 'ivory', prompted: [], themes: ['atelier'], theme: 'atelier', freeHints: [], opened: [], daily: { last: null, streak: 0, best: 0 }, settings: { sound: false, vibration: false, lang: 'en' }, ...extra })
const cleared = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 3]))
type Saved = { coins: number; daily: { last: string | null; streak: number } }
const saved = (page: Page) => page.evaluate(() => (window as unknown as { __lockstone: { progress: () => Saved } }).__lockstone.progress())

async function tapAll(page: Page, cells: number[]): Promise<void> {
  for (const [i, cell] of cells.entries()) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    if (i < cells.length - 1) await expect(page.locator('[data-moves]')).toHaveText(String(i + 1))
  }
}

test('a full storage quota keeps the saved progress on screen and says once that saving failed', async ({ page }) => {
  await page.addInitScript((data) => {
    localStorage.setItem('lockstone.save.v1', data)
    Storage.prototype.setItem = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    }
  }, save({ coins: 340, stars: cleared(all.slice(0, 6).map((l) => l.id)) }))
  await page.goto('/')
  await expect(page.locator('[data-action="continue"]')).toContainText('Level 7')
  await expect(page.locator('[data-coins] b').first()).toHaveText('340')
  await page.locator('[data-action="continue"]').click()
  await tapAll(page, all[6].solution)
  await expect(page.locator('.toast')).toHaveText("Progress can't be saved in this browser right now. You can keep playing.")
  await expect(page.locator('[data-layer] .sheet')).toBeVisible()
})

test('a daily started before midnight and solved after it is settled as that day, not the new one', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-17T23:59:00Z') })
  await page.goto('/')
  await page.evaluate((d) => localStorage.setItem('lockstone.save.v1', d), save({ stars: cleared(all.slice(0, 6).map((l) => l.id)), daily: { last: '2026-12-16', streak: 4, best: 4 } }))
  await page.reload()
  await page.locator('[data-action="daily"]').click()
  await expect(page.locator('[data-kicker]')).toHaveText('Daily puzzle')
  await expect(page.locator('[data-name]')).toHaveText('Dec 17')
  await page.clock.fastForward('02:00')
  await tapAll(page, dailyLevel('2026-12-17').solution)
  await expect(page.locator('[data-layer] .sheet')).toContainText('Daily solved')
  expect((await saved(page)).daily).toEqual({ last: '2026-12-17', streak: 5, best: 5 })
  // Today's puzzle (the 18th) is still open and continues the streak.
  await page.locator('[data-layer] [data-action="home"]').click()
  await page.locator('[data-action="daily"]').click()
  await expect(page.locator('[data-name]')).toHaveText('Dec 18')
  await tapAll(page, dailyLevel('2026-12-18').solution)
  await expect(page.locator('[data-layer] .sheet')).toContainText('Daily solved')
  expect((await saved(page)).daily).toEqual({ last: '2026-12-18', streak: 6, best: 6 })
})

test('after the clock is set back before the last claimed daily, the title shows it as solved, not as an offer', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-15T10:00:00Z') })
  await page.goto('/')
  await page.evaluate((d) => localStorage.setItem('lockstone.save.v1', d), save({ stars: cleared(all.slice(0, 6).map((l) => l.id)), daily: { last: '2026-12-18', streak: 3, best: 3 } }))
  await page.reload()
  const daily = page.locator('[data-action="daily"]')
  await expect(daily).toContainText('Already solved')
  await expect(daily.locator('.bubble.ok')).toBeVisible()
  await expect(daily).not.toContainText('Start a streak')
  await expect(daily).toHaveAttribute('aria-label', /Already solved/)
  // Playing it anyway pays nothing and leaves the claimed day and the streak alone.
  await daily.click()
  await tapAll(page, dailyLevel('2026-12-15').solution)
  await expect(page.locator('[data-layer] .sheet')).toContainText('Daily solved')
  expect(await saved(page)).toMatchObject({ coins: 60, daily: { last: '2026-12-18', streak: 3 } })
})
