// Store covers from the real board renderer, tuned to read at CrazyGames grid size (~240 px wide): a small tray with
// few large tiles, a big lock on the tile that just locked, bold colour and the title as the only text.
// Opened by tools/capture/media.ts: cover.html?w=1920&h=1080&v=docks-noir
//   v = docks-noir (shipped), docks-atelier, journey-noir, journey-atelier (the round-2 cover)
import '../../src/styles/main.css'
import { DOCKS, JOURNEY } from '../../src/content/index.ts'
import { lockedMask } from '../../src/game/logic/rules.ts'
import { act, startSession } from '../../src/game/logic/session.ts'
import { BoardView } from '../../src/ui/board.ts'

const params = new URLSearchParams(location.search)
const W = Number(params.get('w') ?? 1920)
const H = Number(params.get('h') ?? 1080)
const variant = params.get('v') ?? 'docks-noir'
const [mode, theme] = variant.split('-') as ['docks' | 'journey', 'noir' | 'atelier']
const bold = variant !== 'journey-atelier'
document.documentElement.dataset.theme = theme
const landscape = W > H * 1.2
const tall = H > W * 1.2
const dark = theme === 'noir'
// Noir backdrop: a deeper slate with amber and teal light, so the coloured tray is the brightest thing in the frame.
const backdrop = dark
  ? `radial-gradient(55% 60% at ${landscape ? '72% 50%' : '50% 62%'}, #f2a83b40, transparent 70%), radial-gradient(45% 50% at ${landscape ? '8% 90%' : '10% 100%'}, #2fd3c03a, transparent 70%), radial-gradient(90% 80% at 50% 40%, #3b4655, #222932 70%, #1a2027)`
  : `var(--bg-glow), radial-gradient(90% 80% at ${landscape ? '70% 45%' : '50% 62%'}, var(--bg-hi) 0%, var(--bg) 45%, var(--bg-2) 100%)`
const logoSize = Math.round(landscape ? W * (bold ? 0.105 : 0.09) : W * (tall ? 0.21 : 0.175))
const style = document.createElement('style')
style.textContent = `
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
  body { background: ${backdrop} !important; }
  .cover { width: ${W}px; height: ${H}px; display: grid; ${landscape ? `grid-template-columns: ${bold ? '36% 64%' : '42% 58%'}; align-items: center;` : 'grid-template-rows: auto 1fr; justify-items: center;'} padding: ${Math.round(H * (bold ? 0.04 : 0.06))}px ${Math.round(W * 0.04)}px; box-sizing: border-box; }
  .cover-logo { font-family: var(--font-display); font-weight: 700; color: var(--ink); line-height: .92; letter-spacing: -0.02em;
    font-size: ${logoSize}px; text-align: ${landscape ? 'left' : 'center'}; margin: ${landscape ? '0' : `${Math.round(H * 0.025)}px 0 0`};
    text-shadow: ${dark ? '0 4px 0 #0006, 0 18px 50px #000a' : '0 2px 0 #fff, 0 18px 40px #6b431b40'}; }
  ${landscape && bold ? '.cover-logo span { display: block; }' : ''}
  .cover-logo em { color: ${dark ? 'var(--c0)' : 'var(--accent)'}; }
  .cover-stage { width: 100%; height: 100%; display: grid; place-items: center; min-height: 0; }
  .cover-stage { padding: ${landscape ? '0' : `${Math.round(H * 0.02)}px 0 ${Math.round(H * (bold ? 0.035 : 0))}px`}; }
  .cover-stage .tray { transform: rotate(${landscape ? -5 : -4}deg); box-shadow: 0 1px 0 #ffffff60 inset, 0 -3px 0 #0003 inset, 0 60px 110px -30px ${dark ? '#000000d0' : '#6b431b99'}, 0 4px 10px #0005; }
  .ring, .burst { animation-play-state: paused !important; animation-delay: -70ms !important; }
  .burst { width: ${bold ? 20 : 14}px !important; height: ${bold ? 20 : 14}px !important; }
  .tile.just-locked .face { animation: none !important; box-shadow: 0 0 0 5px var(--brass), 0 0 90px 30px color-mix(in srgb, var(--hot) 85%, transparent) !important; }
  .tile.just-locked .face::before { animation: none !important; left: 35% !important; }
  ${bold ? `
  .tile.locked .lockmark .ic { width: 58%; height: 58%; stroke-width: 2.6; filter: drop-shadow(0 3px 4px #0006); }
  .slotno, .slotring { display: none !important; }
  .tile.locked .face { transform: scale(0.94); }` : ''}
`
document.head.append(style)

// Docks: the smallest three-colour yard (4×3, twelve big tiles), played until most slots are locked.
// Journey: a three-cargo tray with two cargo locked.
const level = mode === 'docks'
  ? DOCKS.find((l) => (l.lanes?.length ?? 0) === 3 && l.w * l.h === 12 && l.opt >= 20)!
  : JOURNEY.find((l) => (l.targets?.length ?? 0) === 3 && l.w * l.h >= 20 && !/[-|]/.test(l.rows.join('')))!
let session = startSession(level)
const host = document.querySelector<HTMLElement>('[data-stage]')!
const view = new BoardView(host, null)
view.load(session, 'ivory', tall)
const total = mode === 'docks' ? (level.lanes ?? []).reduce((n, l) => n + l.length, 0) : 3
const want = mode === 'docks' ? Math.ceil(total * 0.6) : 2
let lastLock = -1
for (const cell of level.solution) {
  const res = act(session, [cell])!
  session = res.session
  const step = res.steps[0]
  if (step.locks) lastLock = step.to
  if (lockedMask(level, session.cells).reduce((a, b) => a + b, 0) >= want && step.locks) break
}
view.sync(session)
await new Promise((r) => requestAnimationFrame(() => r(null)))
view.fit()
const colour = session.cells[lastLock] - 8
document.documentElement.style.setProperty('--hot', `var(--c${colour}-hi)`)
view.lockEffect(lastLock, colour)
await new Promise((r) => setTimeout(r, 60))
document.body.dataset.ready = '1'
