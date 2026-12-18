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
| 2026-12-18 | Desktop/landscape layout | Side panels (HUD left, controls right) instead of the stacked column from the mock | CG iframe 800×450 left the tray tiny in a column | k potvrzení |
| 2026-12-18 | Level difficulty | Generator requires an ordering decision (naive player fails in some order) for multi-cargo levels in chapters 1, 3, 7 | Critic pass: those chapters were routine (Petr dislikes "longer, not harder") | — |
| 2026-12-18 | Czech label for hint | "Rada" instead of "Nápověda" | Fits the 360 px control bar | — |
| 2026-12-18 | Language on portals | Only the SDK locale, else English (browser language only in the plain web build) | CG requirement A5/50 | — |
| 2026-12-18 | Submission | Package prepared, NOT submitted | Needs Petr's consent (portal-submit) | čeká na Petra |
| 2026-12-18 | Critic verdict NEODESÍLAT (`/home/claude/research/lockstone-kritika.md`) | Branch `fix/critic-v1` (local): gameplay, content and a visual pass; no push, no submission | Majors 1–6 rule out sending | — |
| 2026-12-18 | Stars vs smart move | 3★ against **par** = moves of a smart-move player in the best delivery order (smart-move optimum when no direct order works; Docks par = optimum). Absolute optimum = "Perfect" badge. Limits = par + max(3, ⌈12 %⌉) | Old stars needed hand-steering the gap (critic #4); tested for every level | — |
| 2026-12-18 | Onboarding | L1 tap, L2 swipe, L3 lock trap; from L4 every tray has ≥ 2 cargo, an order that fails and ≥ 2 % dead ends | Critic #1: L4–L10 were 7 identical single-cargo boards | — |
| 2026-12-18 | Docks unlock | After Journey level 8; that result sheet offers "Try Docks" as the primary action | Critic #2: first session never reached Docks (unlock at 30) | — |
| 2026-12-18 | Docks lanes | Straight runs from an exit in the rim, ≤ 2 turns (straight in d1–d3); drawn as coloured numbered sockets in the cells, pulsing next slot, exit gates inside the rim; no polylines | Critic #3 (lanes crossed tiles and overflowed at 800×450) | — |
| 2026-12-18 | Journey depth | Generator filters per chapter: naive smart-move delivery must fail in some order (ch. 4, 8, 10: in ≥ half), dead-end share minimums, rails must cost moves, ch. 7 "Detours": direct delivery fails in every order | Critic #5 ("longer, not harder") | — |
| 2026-12-18 | Economy | Level 5 + 3/★ (max 14), hint 50, start 60, daily 25 + streak ≤ 25, finishes 80–700, Noir 400; "ready to collect" once per finish | Critic #8 (hint was nearly free); `tools/economy/simulate.ts` | k potvrzení |
| 2026-12-18 | Save format | v2 (prompted finishes, themes); v1 saves migrate in place under the same key, nothing lost | New fields | — |
| 2026-12-18 | Visual (Petr: Atelier "not bad, just boring"; dark only as paid extra and lighter; poster rejected) | Livelier Atelier (warmer page and tray, saturated cargo, bevel and shadow, lit gap recess, lock snap + shine + burst, slide overshoot, star burst) + paid **Noir** mid-dark slate theme; Plakát not used | Petr's feedback in the coordinator session | k potvrzení |
