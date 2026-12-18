// Store media from the real game on the dev server: three covers and two silent 1080p videos that open on the cover
// and cut straight between trays (no menus).
// Usage: npx vite --port 5190 (another shell), then node tools/capture/media.ts http://127.0.0.1:5190 submission
import { chromium, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import levels from '../../src/content/levels.json' with { type: 'json' }

type L = { id: string; solution: number[] }
const [base = 'http://127.0.0.1:5190', outDir = 'submission'] = process.argv.slice(2)
const covers = `${outDir}/covers`
const videos = `${outDir}/video`
mkdirSync(covers, { recursive: true })
mkdirSync(videos, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' })

// The shipped cover variant (see docs/decisions/LOG.md and tools/capture/covers-compare.ts).
const COVER = 'docks-noir'
for (const [name, w, h] of [
  ['cover-1920x1080', 1920, 1080],
  ['cover-800x1200', 800, 1200],
  ['cover-800x800', 800, 800],
  ['frame-1080x1620', 1080, 1620],
] as const) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.goto(`${base}/tools/capture/cover.html?w=${w}&h=${h}&v=${COVER}`)
  await page.waitForSelector('body[data-ready]')
  await page.waitForTimeout(120)
  await page.screenshot({ path: `${covers}/${name}.png` })
  if (!name.startsWith('frame')) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${covers}/${name}.png`, '-q:v', '2', `${covers}/${name}.jpg`])
  await page.close()
}

type Full = L & { mode: string; opt: number; targets?: number[]; lanes?: number[][]; rows: string[]; w: number }
const full = levels as unknown as Full[]
const byId = (id: string) => full.find((l) => l.id === id)!
const journeyIds = full.filter((l) => l.mode === 'journey').map((l) => l.id)
const docksIds = full.filter((l) => l.mode === 'docks').map((l) => l.id)

/** Taps the solution; a tap the board ignored (still animating) is repeated until the counter moves. */
async function tapRoute(page: Page, cells: number[], from: number, gap: number): Promise<void> {
  const counter = () => page.evaluate(() => (document.querySelector('[data-moves]')?.textContent ?? '').split('/')[0])
  for (const [k, cell] of cells.entries()) {
    for (let tries = 0; (await counter()) !== String(from + k + 1); tries++) {
      if (tries > 40) throw new Error(`tap ${cell} not taken`)
      await page.locator(`.play-screen .tile[data-cell="${cell}"]`).click({ force: true })
      await page.waitForFunction((n) => (document.querySelector('[data-moves]')?.textContent ?? '').split('/')[0] === String(n), from + k + 1, { timeout: 700 }).catch(() => null)
    }
    await page.waitForTimeout(gap)
  }
}

// Each segment is recorded alone and cut from the moment its tray is on screen, so no menu is ever shown:
// Docks in Noir (a lock within the first second), a three-cargo Journey tray, and Docks again ending on the stars.
/** skip: moves played before the cut; take: moves shown (the rest of the level when absent, ending on the stars). */
interface Segment { id: string; theme: 'atelier' | 'noir'; skip: number; take?: number; gap: number; hold: number }
const SEGMENTS: Segment[] = [
  { id: 'd20', theme: 'noir', skip: 0, take: 9, gap: 60, hold: 250 },
  { id: 'j18', theme: 'atelier', skip: 4, gap: 60, hold: 900 },
  { id: 'd21', theme: 'noir', skip: 8, gap: 60, hold: 2300 },
]

async function record(seg: Segment, viewport: { width: number; height: number }, touch: boolean, tag: string): Promise<{ webm: string; from: number; to: number }> {
  const level = byId(seg.id)
  const docks = level.mode === 'docks'
  const cleared = docks ? [...journeyIds, ...docksIds.filter((id) => id !== seg.id)] : journeyIds.slice(0, journeyIds.indexOf(seg.id))
  const data = JSON.stringify({ version: 2, coins: 140, stars: Object.fromEntries(cleared.map((id) => [id, 3])), best: {}, owned: ['ivory', 'slate'], finish: 'ivory', prompted: ['slate'], themes: ['atelier', 'noir'], theme: seg.theme, freeHints: [], daily: { last: null, streak: 3, best: 3 }, settings: { sound: false, vibration: false, lang: 'en' } })
  const dir = `/tmp/lockstone-video-${tag}-${seg.id}`
  rmSync(dir, { recursive: true, force: true })
  const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: false, recordVideo: { dir, size: viewport } })
  const page = await context.newPage()
  const started = Date.now()
  page.on('pageerror', (e) => console.error('pageerror', String(e)))
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()))
  await page.addInitScript((d) => localStorage.setItem('lockstone.save.v1', d), data)
  await page.goto(base)
  await page.locator(docks ? '[data-action="docks"]' : '[data-action="continue"]').click()
  await page.waitForSelector('.play-screen .tray .tile')
  await tapRoute(page, level.solution.slice(0, seg.skip), 0, 0)
  await page.waitForTimeout(450)
  const from = (Date.now() - started) / 1000
  const shown = level.solution.slice(seg.skip, seg.take === undefined ? undefined : seg.skip + seg.take)
  await tapRoute(page, shown, seg.skip, seg.gap)
  if (seg.skip + shown.length === level.solution.length) await page.waitForSelector('[data-layer] .bigstars')
  await page.waitForTimeout(seg.hold)
  const to = (Date.now() - started) / 1000
  await context.close()
  return { webm: `${dir}/${readdirSync(dir).find((f) => f.endsWith('.webm'))}`, from, to }
}

for (const [name, viewport, touch, cover] of [
  ['lockstone-landscape-1920x1080', { width: 1920, height: 1080 }, false, `${covers}/cover-1920x1080.png`],
  ['lockstone-portrait-1080x1620', { width: 1080, height: 1620 }, true, `${covers}/frame-1080x1620.png`],
] as const) {
  const parts = []
  for (const seg of SEGMENTS) parts.push(await record(seg, viewport, touch, name))
  const { width: w, height: h } = viewport
  const norm = `scale=${w}:${h},setsar=1,fps=30,format=yuv420p`
  // 1.5 s of the static cover, then the cut segments; H.264, no audio, 30 fps, at most 19.5 s.
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-loop', '1', '-t', '1.5', '-framerate', '30', '-i', cover,
    ...parts.flatMap((p) => ['-ss', p.from.toFixed(2), '-t', (p.to - p.from).toFixed(2), '-i', p.webm]),
    '-filter_complex', `[0:v]${norm}[c];${parts.map((_, i) => `[${i + 1}:v]${norm}[s${i}]`).join(';')};[c]${parts.map((_, i) => `[s${i}]`).join('')}concat=n=${parts.length + 1}:v=1:a=0[v]`,
    '-map', '[v]', '-an', '-t', '19.5', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart',
    `${videos}/${name}.mp4`,
  ])
  console.log(name, parts.map((p) => (p.to - p.from).toFixed(1)).join(' + '), 's after the cover')
}
rmSync(`${covers}/frame-1080x1620.png`, { force: true })
await browser.close()
