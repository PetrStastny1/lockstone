# Lockstone — game brief (v1)

Working title: **Lockstone** (EN default, CS translation; the title stays the same in both).
Portal: CrazyGames (Basic Launch first, Full Launch build ready). Standalone TypeScript + Vite, no backend.

## Zadání od Petra (doslova, z konverzace)

> Máš hrací pole dejme tomu 6×4, uvnitř máš 23 kostek a těmi kostkami se posouváš tak, abys jednu kostku dal z bodu A do bodu B… obtížnost by se dala řešit třeba více kostkami, které musíš někam dopravit, nebo překážkami v herním poli.

> Posouvání kostek je přesně to co jsem myslel, akorát ano tu kostku, kterou tam dopravím, by to chtělo zamknout… navíc by to chtělo teda hezčí grafiku, odměny za nejmenší počet tahů a taky za dohrání kola, pak třeba nějakou nápovědu, a samozřejmě hodně úrovní a taky obtížnost. Další varianta je tohle udělat se všemi kostkami… rozlišit je barvami a pro každou barvu udělat jiný východ.

Research and prototype: `/home/claude/research/posouvani-kostek.md`, `/home/claude/slide-proto/`.

## One sentence

A full tray of stone tiles with exactly one gap: slide tiles into the gap to carry the coloured tiles onto their pads, where each one locks for good and becomes a wall.

## Rules (both modes)

1. The board is a grid (4×3 up to 7×5). Every cell is a **wall**, the single **gap**, or a **tile**.
2. A tile orthogonally next to the gap slides into it. That is **one move**. The gap is always exactly one cell.
3. **Rail tiles** carry a groove: `rail-h` moves only left/right, `rail-v` only up/down.
4. **Cargo tiles** (Journey) are coloured (amber, teal, coral). Each has its own pad of the same colour.
5. **Lock rule (key rule):** the moment a cargo tile stops on its own pad it locks forever. A locked tile is a wall: it cannot move and the gap cannot pass it. A cargo tile on another colour's pad does not lock.
6. Win: every cargo tile is locked.
7. **Move limit** (some later levels, shown as `moves / limit`): when the limit is reached without a win, the level stops and offers Undo or Retry. Undo always works and gives the move back.
8. **Docks mode** (unlocks after Journey level 30): every tile is coloured (2–3 colours, no plain tiles). Each colour has an **exit** in the rim of the tray and a **dock lane** of slots running from the exit inward (as many slots as tiles of that colour). A tile of the lane's colour locks only when it reaches the lane's **next free slot** (the slot at the exit first, then inward). Other tiles may pass through lane cells. Win: every lane full. Nothing ever leaves the board, so the board always keeps exactly one gap (this is the difference from "slide-to-exit" games such as Block Puzzle Slide – Block Jam where blocks disappear and space opens up).

## Controls

- **Tap** a tile next to the gap: it slides (1 move).
- **Tap** a tile in the same row or column as the gap: the whole line slides (n moves).
- **Smart move:** **swipe / drag** any movable tile in a direction, or tap a tile and then one of the direction arrows that appear around it: the gap travels around automatically by the shortest route that moves no locked tile and never parks a cargo tile on its own pad by accident, then the tile steps one cell. Every single slide counts as a real move. The route plays as a fast animation so the cost is visible.
- **Keyboard:** arrows slide the tile on that side of the gap into it (classic 15-puzzle). `Tab` cycles the selected cargo tile; `Shift`+arrow (or `W A S D`) smart-moves it. `Z`/`Backspace` undo, `R` restart, `H` hint, `Esc` pause menu.
- Unlimited free undo and restart.
- Portrait screens show landscape levels transposed (6×4 → 4×6; rails swap axis). Logic always runs in level coordinates.

## Help

- **Stuck detection:** after each move a worker checks whether the level can still be finished. If not, a gentle bar says "No way to finish from here" with **Undo to last good position** (free).
- **Hint:** shows the next 5 optimal moves one by one (highlight and arrow on the tile). Costs 20 coins; in the Full Launch build also available for a rewarded ad (alternative to coins). On Basic Launch coins only.

## Rewards

- **Stars** vs. solver optimum: 3★ at ≤ optimum, 2★ at ≤ optimum + max(4, ⌈optimum × 0.25⌉), otherwise 1★.
- **Coins** (the only currency): first completion +10, each newly earned star +5, daily puzzle +30 plus streak bonus (+5 per streak day, max +50). Start with 40 coins.
- **Collection — tile finishes** (cosmetic only, never easier): Ivory (free), Slate 50, Walnut 100, Terrazzo 150, Jade 200, Obsidian 300, Brass 400, Marble 500. Result sheet shows progress to the next finish.
- **Chapter seals:** finishing all 15 levels of a chapter adds its seal to the collection; 3★ on all adds the gold rim.

## Content

- Journey: **150 levels**, 10 chapters × 15. One new idea per chapter, each introduced alone, then tested, then combined.
  1. First steps (1 cargo, lock shown in level 3 with 2 cargo)
  2. Passages (walls, targets in 2-wide passages: order matters)
  3. Rails
  4. Three cargo
  5. Move limits
  6. Rails + passages
  7. Bigger trays (7×5)
  8. Three cargo + rails
  9. Limits + locks
  10. Masters (everything)
- Docks: **45 levels**, 3 chapters (2 colours, 3 colours, 3 colours + walls/rails).
- Daily puzzle: one per UTC day from a seeded generator (seed = date), solver-verified, with streak.
- Every shipped level is solved by the BFS solver at build time; the optimum is stored with the level and checked by tests.
- Difficulty is measured by decisions, not length: trap moves along the optimal route, share of dead states and whether the "naive" routine (greedy) fails.

## Ads (Full Launch build only)

- Midgame: only when the player presses Next after a win, never before level 4, never mid-level, platform throttled (≥ 3 min).
- Rewarded: hint (alternative: 20 coins) and double coins on the result sheet (once per result). Never required to finish a level.
- Basic Launch build: no ad calls at all.

## Screens

Title (logo, live tray animation, Play/Continue, Daily, Docks, Collection, settings), Level map (chapters, stars), Play (top: back, level, moves[/limit], target stars; bottom: undo, restart, hint), Result sheet, Pause, Collection, Settings (sound, vibration, language), Daily (play screen + streak). Every sheet has a close button and a way back to the title.

## Out of scope v1

Accounts, leaderboards, purchases, level editor, more than 3 cargo colours in Journey.
