# Lockstone — game brief (v1)

Working title: **Lockstone** (EN default, CS translation; the title stays the same in both).
Portal: CrazyGames (Basic Launch first, Full Launch build ready). Standalone TypeScript + Vite, no backend.

## Zadání od Petra (doslova, z konverzace)

> Máš hrací pole dejme tomu 6×4, uvnitř máš 23 kostek a těmi kostkami se posouváš tak, abys jednu kostku dal z bodu A do bodu B… obtížnost by se dala řešit třeba více kostkami, které musíš někam dopravit, nebo překážkami v herním poli.

> Posouvání kostek je přesně to co jsem myslel, akorát ano tu kostku, kterou tam dopravím, by to chtělo zamknout… navíc by to chtělo teda hezčí grafiku, odměny za nejmenší počet tahů a taky za dohrání kola, pak třeba nějakou nápovědu, a samozřejmě hodně úrovní a taky obtížnost. Další varianta je tohle udělat se všemi kostkami… rozlišit je barvami a pro každou barvu udělat jiný východ.

Research and prototype: `/home/claude/research/posouvani-kostek.md`, `/home/claude/slide-proto/`.

## One sentence

A full tray of stone tiles with exactly one gap: slide tiles into the gap to carry the coloured tiles onto their pads, where each one locks for good and becomes a wall.

## Rules (Journey and Docks levels)

1. The board is a grid (4×3 up to 7×5). Every cell is a **wall**, the single **gap**, or a **tile**.
2. A tile orthogonally next to the gap slides into it. That is **one move**. The gap is always exactly one cell.
3. **Rail tiles** carry a groove: `rail-h` moves only left/right, `rail-v` only up/down.
4. **Cargo tiles** (Journey) are coloured (amber, teal, coral). Each has its own pad of the same colour.
5. **Lock rule (key rule):** the moment a cargo tile stops on its own pad it locks forever. A locked tile is a wall: it cannot move and the gap cannot pass it. A cargo tile on another colour's pad does not lock.
6. Win: every cargo tile is locked.
7. **Move limit** (some later levels, shown as `moves / limit`): when the limit is reached without a win, the level stops and offers Undo or Retry. Undo always works and gives the move back.
8. **Docks levels** (part of the one campaign, not a separate mode: the first is level 9, right after the lock rule and the first ordering decisions; then about every fourth level). In a Docks level every tile is coloured (2–3 colours, no plain tiles). Each colour has an **exit** in the rim of the tray and a **dock lane** of slots running from the exit straight inward, turning at most twice (straight only in the first three docks), as many slots as tiles of that colour. Lanes are drawn as coloured, numbered sockets in the tray cells (never as lines over other tiles); the next slot pulses. A tile of the lane's colour locks only when it reaches the lane's **next free slot** (the slot at the exit first, then inward). Other tiles may pass through lane cells. Win: every lane full. Nothing ever leaves the board, so the board always keeps exactly one gap (this is the difference from "slide-to-exit" games such as Block Puzzle Slide – Block Jam where blocks disappear and space opens up).

## Controls

- **Tap** a tile next to the gap: it slides (1 move).
- **Tap** a tile in the same row or column as the gap: the whole line slides (n moves).
- **Smart move:** **swipe / drag** any movable tile in a direction, or tap a tile and then one of the direction arrows that appear around it: the gap travels around automatically by the shortest route that moves no locked tile and never parks a cargo tile on its own pad by accident, then the tile steps one cell. Every single slide counts as a real move. The route plays as a fast animation so the cost is visible.
- **Keyboard:** arrows slide the tile on that side of the gap into it (classic 15-puzzle). `Tab` cycles the selected cargo tile; `Shift`+arrow (or `W A S D`) smart-moves it. `Z`/`Backspace` undo, `R` restart, `H` hint, `Esc` pause menu.
- Unlimited free undo and restart.
- Portrait screens show landscape levels transposed (6×4 → 4×6; rails swap axis). Logic always runs in level coordinates.

## Help

- **Stuck detection:** after each move a worker checks whether the level can still be finished. If not, a gentle bar says "No way to finish from here" with **Undo to last good position**. In chapter 1 the bar appears at once; from chapter 2 and in the daily puzzle it appears after 3 more moves, at once on a failed move against a dead line, or immediately when the player asks for a hint. Undone moves count for stars, never more than a Restart would cost (returning to move 0 counts as a Restart).
- **Hint:** shows the next 5 optimal moves one by one (highlight and arrow on the tile). Costs 50 coins; in the Full Launch build also available for a rewarded ad (alternative to coins). On Basic Launch coins only.

## Rewards

- **Stars** vs. **par**, the smart-move target: the moves a player who only swipes needs in the best delivery order (or the smart-move optimum when no direct order works; in Docks par = optimum, because every slide is a smart move). 3★ at ≤ par, 2★ at ≤ par + max(4, ⌈par × 0.25⌉), otherwise 1★. Solving in the absolute optimum adds a **Perfect** badge. Move limits are par + max(3, ⌈par × 0.12⌉).
- **Coins** (the only currency): first completion +5, each newly earned star +3 (max 14 a level), daily puzzle +25 plus streak bonus (+5 per streak day, max +25). Start with 60 coins. Simulation: `node tools/economy/simulate.ts`.
- **Collection — board themes**: Atelier (free) and Noir (mid-dark slate, 400 coins).
- **Collection — tile finishes** (cosmetic only, never easier): Ivory (free), Slate 80, Walnut 160, Terrazzo 250, Jade 350, Obsidian 450, Brass 550, Marble 700. Result sheet shows progress to the next finish; "ready to collect" is announced once per finish.
- **Chapter seals:** finishing every level of a campaign chapter (Journey and Docks) adds its seal to the collection; 3★ on all adds the gold rim.

## Content

- **One campaign of 195 levels** in 10 chapters (18–20 levels each): the 150 Journey levels, 15 per chapter with one new idea per chapter (each introduced alone, then tested, then combined), and the 45 Docks levels woven in (`src/content/weave.ts`): Docks 1 right after Journey level 8 (campaign level 9), the rest spread evenly so a dock comes about every fourth level, two-colour docks first, then three colours, then walls and rails; the campaign ends on the last Masters level. A Docks level belongs to the chapter of the Journey level before it. The first Docks level shows a one-line tip for the colour-exit rule, the second one for the next-slot rule. Level ids stay `j1..j150` / `d1..d45`; the level number shown is the campaign position.
  1. First steps (tap, swipe, the lock trap in level 3; from level 4 every tray has two cargo and an order that fails)
  2. Passages (walls, two traps on the route, three cargo in the second half)
  3. Rails (rails must cost moves or add dead ends)
  4. Three cargo (at least half of the delivery orders fail)
  5. Move limits
  6. Rails + passages
  7. Detours (delivering straight to the pads fails in every order)
  8. Three cargo + rails
  9. Limits + locks
  10. Masters (everything)
- Docks levels by kind: d1–d15 two colours (d1–d3 straight lanes), d16–d30 three colours, d31–d45 three colours with walls and rails. Stars and par per level as before (par = optimum, no move limits).
- Save version 3 (`src/game/storage/save.ts`): a version 1/2 save keeps every star, best and coin (same level ids); whatever the old separate Journey and Docks lists had open stays open (`opened`), cleared levels always stay open, and Continue goes on after the furthest cleared level. A used free hint of Journey chapter N counts as used for campaign chapter N.
- Daily puzzle: one per UTC day from a seeded generator (seed = date), solver-verified, with streak.
- Every shipped level is solved by the BFS solver at build time; the optimum is stored with the level and checked by tests.
- Difficulty is measured by decisions, not length: trap moves along the optimal route, share of dead states and whether the "naive" routine (smart-move delivery in each order) fails. Every Journey level from 4 on has two or more cargo, an order that fails and ≥ 2 % dead positions (tested). Metrics: `node tools/levels/metrics.ts`.

## Ads (Full Launch build only)

- Midgame: only when the player presses Next after a win, never before level 4, never mid-level, platform throttled (≥ 3 min).
- Rewarded: hint (alternative: 50 coins) and double coins on the result sheet (once per result). Never required to finish a level.
- Basic Launch build: no ad calls at all.

## Screens

Game UI "Harbour dusk" (docs/decisions/LOG.md): every screen sits on a dusk harbour scene (night in Noir), chunky lipped buttons, minimal text, iris transition between screens.

Title (two-line logo, live tray animation, one big Play/Continue, round Daily and Levels buttons with badges, Collection and settings as round icons), Level map (a winding trail of round level nodes with stars, chapters as ribbons with their seal, current level pulsing; Docks levels inline with a small marker, one dot per exit colour), Play (top: pause, level, coins; badges: moves[/limit], target stars, cargo/slots; round undo, restart, hint with price), Result panel (ribbon, big stars, coin count-up, big Next, round Replay/Levels), Pause, Collection, Settings (sound, vibration, language), Daily (play screen + streak). Every sheet has a close button and a way back to the title.

## Out of scope v1

Accounts, leaderboards, purchases, level editor, more than 3 cargo colours in Journey.
