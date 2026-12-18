// Store covers from the real board renderer: a three-cargo tray with two tiles locked (the second one at the
// moment it locks) and the title as the only text. Opened by tools/capture/media.ts: cover.html?w=1920&h=1080
import '../../src/styles/main.css'
import { JOURNEY } from '../../src/content/index.ts'
import { act, startSession } from '../../src/game/logic/session.ts'
import { BoardView } from '../../src/ui/board.ts'

const params = new URLSearchParams(location.search)
const W = Number(params.get('w') ?? 1920)
const H = Number(params.get('h') ?? 1080)
const landscape = W > H * 1.2
const tall = H > W * 1.2
const style = document.createElement('style')
style.textContent = `
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
  body { background: radial-gradient(90% 80% at ${landscape ? '70% 45%' : '50% 62%'}, #fffaf0 0%, #f3ebdd 45%, #e2d4bd 100%) !important; }
  .cover { width: ${W}px; height: ${H}px; display: grid; ${landscape ? 'grid-template-columns: 44% 56%; align-items: center;' : 'grid-template-rows: auto 1fr; justify-items: center;'} padding: ${Math.round(H * 0.06)}px ${Math.round(W * 0.05)}px; box-sizing: border-box; }
  .cover-logo { font-family: var(--font-display); font-weight: 600; color: var(--ink); line-height: .95; letter-spacing: -0.015em;
    font-size: ${Math.round(landscape ? W * 0.09 : W * (tall ? 0.2 : 0.17))}px; text-align: ${landscape ? 'left' : 'center'}; margin: ${landscape ? '0' : `${Math.round(H * 0.02)}px 0 0`};
    text-shadow: 0 2px 0 #fff, 0 18px 40px #5a463633; }
  .cover-logo em { color: var(--accent); }
  .cover-stage { width: 100%; height: 100%; display: grid; place-items: center; min-height: 0; }
  .cover-stage { padding: ${landscape ? '0' : `${Math.round(H * 0.02)}px 0 0`}; }
  .cover-stage .tray { transform: rotate(${landscape ? -4 : -3}deg) scale(1.0); box-shadow: 0 1px 0 #ffffff80 inset, 0 -2px 0 #00000014 inset, 0 50px 90px -30px #5a46368a, 0 4px 8px #5a463633; }
  .ring, .burst { animation-play-state: paused !important; animation-delay: -70ms !important; }
  .tile.just-locked .face { animation: none !important; box-shadow: 0 0 0 4px var(--brass), 0 0 70px 18px #ffd27acc !important; }
  .burst { width: 14px !important; height: 14px !important; }
`
document.head.append(style)

const level = JOURNEY.find((l) => l.id === 'j114')!
let session = startSession(level)
const host = document.querySelector<HTMLElement>('[data-stage]')!
const view = new BoardView(host, null)
view.load(session, 'ivory', tall)
// Play the optimal route until the second cargo locks.
let locks = 0
let lastLock = -1
for (const cell of level.solution) {
  const res = act(session, [cell])!
  session = res.session
  const step = res.steps[0]
  if (step.locks) {
    locks++
    lastLock = step.to
  }
  if (locks === 2) break
}
view.sync(session)
await new Promise((r) => requestAnimationFrame(() => r(null)))
view.fit()
view.lockEffect(lastLock, session.cells[lastLock] - 8)
await new Promise((r) => setTimeout(r, 60))
document.body.dataset.ready = '1'
