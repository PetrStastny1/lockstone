# Decision log

| Date | Question | Decision | Why | Status |
|---|---|---|---|---|
| 2026-12-18 | Working title | **Lockstone** | Search found no game named Lockstone on CrazyGames/Poki/App Store/Google Play/Steam/itch (web search; portal pages could not be fetched from this session). "Gaplock" is taken (App Store "Gaplock: Ring Timing Puzzle"). | k potvrzení |
| 2026-12-18 | Visual direction (Petr delegated) | **A — Atelier** | Independent gate pass `docs/review/VISUAL-GATE.md`: adult/premium + bright + readable on phone; B dark/low contrast, C flat/less premium. | k potvrzení |
| 2026-12-18 | Cargo distinction without symbols | Lightness-separated colours amber/teal/indigo | Petr explicitly does not want colour-blind symbols. | k potvrzení |
| 2026-12-18 | Docks mode semantics | Tiles never leave the board; each colour has an exit in the rim and a lane filled from the exit inward; a tile locks only on the lane's next free slot | Keeps the one-gap mechanic (difference from Block Jam slide-to-exit, where blocks disappear). | k potvrzení |
| 2026-12-18 | Smart move semantics | Swipe or tap-then-arrow moves a tile one cell; the gap routes itself by BFS avoiding the tile, locked tiles and accidental locks; each slide counts | Removes gap-circling tedium (prototype critique) without hiding cost. | — |
| 2026-12-18 | Move-limit failure | Stop at limit, offer Undo/Retry (undo returns moves) | Gentle, no ad gate. | — |
| 2026-12-18 | Process | No Agent tool in this session: developer/reviewer/QA/critic roles done as separate passes with written outputs in docs/review | Tool constraint. | — |
| 2026-12-18 | Monetisation | Hint 20 coins or rewarded ad (Full); double coins (Full); midgame on Next from level 4, platform throttled | ODMENY.md, PORTALY A4. | — |
