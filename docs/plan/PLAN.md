# Lockstone — plan v1

Goal: CrazyGames-ready puzzle game per `docs/game/BRIEF.md`, local repo only (no push/deploy/submission).

## Acceptance criteria (whole)
1. Lock rule, rails, move limits, Docks lanes implemented in pure logic with unit tests.
2. 150 Journey + 45 Docks levels, each solved by BFS at build time, optimum stored and re-verified by tests; difficulty curve by chapter.
3. Daily puzzle deterministic from UTC date, solvable, streak stored.
4. Smart move, line slide, tap, swipe, keyboard; portrait transpose; undo/restart.
5. Stuck detection + hint via solver in a Web Worker.
6. Stars vs optimum, coins, finishes shop with progress bar, chapter seals.
7. Save versioned in localStorage (or CG data module) with try/catch.
8. CrazyGames adapter in src/platform: Basic (no ads) and Full (rewarded hint/double coins, midgame on Next).
9. EN default + CS, all UI text in i18n.
10. Initial download small (< 300 kB gz JS+CSS, no images except generated covers outside the build).
11. E2E: first minute on phone 390×844 and desktop 1366×768.
12. Covers 1920×1080, 800×1200, 800×800 from real renders; videos 15–20 s landscape + portrait, no audio.

## Areas / packages (run as sequential passes — no subagent tool in this session)
- WP1 logic + solver + generator + level set (src/game/logic, tools/levels)
- WP2 storage + rewards + daily (src/game/storage, src/game/rewards.ts, src/game/daily.ts)
- WP3 UI/render/feel/audio/i18n (src/ui, src/app, src/styles, src/i18n)
- WP4 platform adapter (src/platform)
- WP5 tests unit + e2e
- WP6 critic passes, fixes
- WP7 covers, videos, submission package
