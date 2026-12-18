# Lockstone — style bible (approved direction A "Atelier")

Screens: `approved/a-{phone,desktop}-{title,play}.png`. Tokens live only in `src/styles/tokens.css`.

## Palette
| Token | Hex | Role |
|---|---|---|
| `--bg` / `--bg-2` | #efe8dc / #e6dccb | linen page gradient |
| `--ink` | #2b241d | text (AA on bg: 12.9:1) |
| `--ink-2` | #6f6253 | secondary text (AA on bg: 5.0:1) |
| `--tray` / `--tray-deep` | #cbbda6 / #b9a98f | stone tray rim |
| `--well` | #a8977c | tray floor = the gap |
| `--tile` / `--tile-edge` | #fbf7ef / #e4d9c6 | ivory ceramic tile (finish "Ivory") |
| `--wall` | #3f4448 | slate wall, recessed (not wood) |
| `--c0` amber | #e5a21f | cargo 1, lightest |
| `--c1` teal | #17867f | cargo 2, mid |
| `--c2` indigo | #2f3e8f | cargo 3, darkest |
| `--brass` | #b38a3e | locks, stars, coins rim |
| `--accent` | #1f6f68 | the one primary action (white text 5.9:1) |
Cargo colours are separated by lightness (amber L≈72, teal L≈50, indigo L≈30), no symbols (Petr).

## Type
System sans (`-apple-system, system-ui, "Segoe UI", Roboto, sans-serif`) for UI. Display serif from the system stack (`"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`) for the logo, level names and numbers. Nothing bundled. Scale (phone/desktop): 12/13 caption caps +0.08em, 15/17 body, 20/22 button, 24/30 level, 64/104 logo. Weights 400/600.

## Space & size
4 px grid; spacing 4, 8, 12, 16, 24, 32, 48. Radius: tile 16 % of cell, tray 22 px, buttons 16 px, sheets 24 px. Touch targets ≥ 44 px (controls 56 px). Board cell max 150 px; tray fills the free stage on both phone and desktop.

## Materials
Tile: linear gradient top-left light, inner top highlight, bottom 3 px edge, soft drop shadow (light from top-left, warm). Tray: stone rim with inner floor shadow. Sheets: `#fffaf2` with 24 px radius and soft shadow, page dimmed with `#2b241d66`. No glass blur except the top bar on scroll (none in v1).

## Icons
Lucide (ISC), bundled as inline SVG, stroke 2, 22 px.

## Game pieces
- Gap: the tray floor (`--well`), no tile.
- Rail tile: two engraved grooves along its axis.
- Cargo: enamel colour with a shallow dimple; selected → white 3 px outline + 4 chevron buttons (44 px) around it.
- Pad: four rounded corner brackets in cargo colour above the board (visible under tiles); empty pad also gets 12 % colour fill.
- Locked: cargo sinks (inset), brass ring, lock icon, no shadow.
- Docks: exit notch in the tray rim in lane colour; lane slots tinted 14 % lane colour with the next slot pulsing.
- Wall: recessed slate with fine diagonal grain.

## Motion
Slide 110 ms `cubic-bezier(.2,.8,.2,1)`; smart-move steps 70 ms each; lock: 240 ms sink + brass ring pop (`back` overshoot) + 18-particle burst; win: wave over locked tiles 60 ms stagger, stars pop 160 ms each. Sheets: 220 ms rise + fade. `prefers-reduced-motion`: no particles, no shake, fades only.

## Sound & haptics
Web Audio synthesis only (no files): ceramic tick per slide, lower "clack" + brass chime on lock, soft triad on win, muted thud on invalid. Master volume 0.6. Vibration 12 ms slide (off by default), 40 ms lock, [30,40,60] win.

## Layout
Phone portrait: top bar → HUD row → board (transposed to portrait) → control row (Undo, Restart, Hint). Desktop: same column, UI scaled 1.25–1.35×, board as large as fits (cap 150 px cells). Title: phone column (logo, live tray, Continue, 3 secondary tiles); desktop two columns (logo + menu left, live tray right).

## Portals
No custom fullscreen button, `user-select:none`, safe-area padding, readable at DPR 1 in 800×450 iframe (min caption 12 px), English default.

## v1.1 — livelier Atelier and Noir (2026-12-18, Petr: Atelier "not bad, just boring"; poster rejected)
Same direction, more life; every value is a token in `src/styles/tokens.css` (reskin = edit tokens only).
- Page: warmer paper `--bg` #f5e7d0 → `--bg-2` #ead3b1 with two soft glows (`--bg-glow`, amber bottom right, teal left).
- Tray: caramel wood `--tray` #dcbf95 / `--tray-deep` #c49e6c, darker floor `--well` #8a6b4c.
- Gap: its own lit recess (`.gapcell`, `--gap-bg`, `--gap-shadow`: deep inner shadow, warm rim light) that follows the empty cell, so it is found at a glance.
- Cargo: more saturated, still split by lightness: amber #f29e00 (light), teal #00998c (mid), indigo #3040c0 (dark); bottom edge per colour (`--cN-edge`).
- Depth: 4 px bevel edge (`--bevel`), inner highlight (`--tile-bevel`), soft two-layer drop shadow (`--tile-drop`).
- Juice: single slides settle with a slight overshoot (`--ease-slide`, 150 ms); lock = snap (scale 1.12 → 0.84 → 0.92), shine sweep across the tile, 22-particle burst, brass ring, tray nudge, lock sound; 3★ result adds a star burst.
- Docks: lanes are coloured sockets in the cells (`--socket-mix`), numbered badges (`--slot-edge`), pulsing corner brackets on the next slot, exit gates with a chevron inside the rim (`--dock-rim`, `--dock-gutter`). Nothing is drawn across other tiles.
- **Noir** (`[data-theme='noir']`, 400 coins in the Collection): mid-dark slate page #36404c, tray #5b6878 lighter than the page, pale slate tiles #b9c4d0, a light blue-grey gap recess with a blue rim light, bright cargo (amber #ffae1a, teal #12c2ae, indigo #5465f0). Not near-black.
- Before/after: `/mnt/user-data/outputs/lockstone-vzhled-pred-po.jpg`.

## v2 — game UI "Harbour dusk" (2026-12-18; friend's feedback "looks like a web form", Petr agrees)
The board (tray, tiles, locks, juice) stays as in v1.1; the chrome around it is new. All values are tokens in `src/styles/tokens.css` (`--scene-*`, `--cta*`, `--btn2*`, `--btn3*`, `--panel*`, `--ribbon*`, `--node*`, `--star*`). Gate and options: `docs/design/variants/game-ui-mockups.jpg`, decision in `docs/decisions/LOG.md`.
- Scene: dusk sky (navy → blue → sunset horizon at 74 %) over harbour water with light lines and three drifting stone outlines; Noir = the same harbour at night. CSS only.
- Type: heaviest rounded system face (`--font-display`, weight 900) for logo, numbers, titles and buttons; no web fonts, no serif. White text on the scene with a short drop (`--text-lift`).
- Buttons: gradient body, 2.5–3 px white rim, a solid 6 px lip in the edge colour; pressing moves the body down into the lip. Amber = the one main action (PLAY, NEXT, Resume, Hint), blue = round icon buttons, cream = secondary.
- Title: logo LOCK (white) / STONE (amber, larger), tagline in spaced caps, live tray, one big PLAY with "Level N", round Daily/Levels with badges.
- Map: chapter ribbon with seal, then a dotted winding trail of round nodes (cream, stars under; current = big amber, pulsing; locked = glass; docks = colour dots on top).
- Result: centred cream panel, red ribbon title, three big stars (middle larger) over a slow sunburst, coin count-up, big NEXT, round Replay/Levels.
- HUD: dark glass badges (moves, target stars, cargo/slots) with icons; round Undo/Restart and a bigger amber Hint with the price tag under it.
- Motion: iris open between screens (340 ms), sheets rise with a slight overshoot, stars pop with a twist; reduced motion = fades only.
