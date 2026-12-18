// Renders every cover variant in the three store sizes and a contact sheet at CrazyGames grid size (240 px wide).
// Usage: npx vite --port <port> (another shell), then node tools/capture/covers-compare.ts http://127.0.0.1:<port> <outDir>
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const [base = 'http://127.0.0.1:5190', out = '/tmp/lockstone-covers'] = process.argv.slice(2)
const VARIANTS = ['journey-atelier', 'journey-noir', 'docks-atelier', 'docks-noir'] as const
const SIZES = [[1920, 1080], [800, 1200], [800, 800]] as const
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' })
for (const v of VARIANTS) {
  for (const [w, h] of SIZES) {
    const page = await browser.newPage({ viewport: { width: w, height: h } })
    await page.goto(`${base}/tools/capture/cover.html?w=${w}&h=${h}&v=${v}`)
    await page.waitForSelector('body[data-ready]')
    await page.waitForTimeout(120)
    await page.screenshot({ path: `${out}/${v}-${w}x${h}.png` })
    await page.close()
  }
}
await browser.close()
// Contact sheet: one row per variant, each cover scaled to 240 px wide (the grid tile), labelled underneath.
const rows = VARIANTS.map((v) => `[${v}]`)
const inputs: string[] = []
const filters: string[] = []
VARIANTS.forEach((v, r) => {
  SIZES.forEach(([w, h], c) => {
    const i = r * SIZES.length + c
    inputs.push('-i', `${out}/${v}-${w}x${h}.png`)
    filters.push(`[${i}:v]scale=240:-1:flags=lanczos,pad=260:396:10:10:color=0xf4f4f4,drawtext=text='${v} ${w}x${h}':x=10:y=h-22:fontsize=13:fontcolor=0x333333[t${i}]`)
  })
  filters.push(`${SIZES.map((_, c) => `[t${r * SIZES.length + c}]`).join('')}hstack=inputs=${SIZES.length}${rows[r]}`)
})
filters.push(`${rows.join('')}vstack=inputs=${VARIANTS.length}[sheet]`)
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filters.join(';'), '-map', '[sheet]', '-q:v', '2', `${out}/compare-240.jpg`])
console.log(`${out}/compare-240.jpg`)
