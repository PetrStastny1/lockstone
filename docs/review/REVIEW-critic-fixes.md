# Review and QA of the critic fixes (branch fix/critic-v1)

Separate passes after development, same session (no subagent tool). Opus.

## Reviewer pass (diff release/lockstone-v1..fix/critic-v1)
- Save v2: v1 parses and migrates in place (same key); unknown theme/finish ids dropped; owned finishes count as already announced. Covered by `save.test.ts`. No finding.
- Economy and rewards: stars use `parOf(level)` (never below opt); limits ≥ par + 3 (test). Hint price shown from `HINT_PRICE` in the control and the sheet. No finding.
- Result sheet focus: `.btn.primary` first, then any button; with the Docks offer the primary is "Try Docks", Next is a ghost button. e2e checks both.
- Docks rendering: sockets z 1 under tiles, slot badges and next-slot ring above tiles, exits inside `--pad`; e2e checks every exit, badge, socket and tile stays inside the tray at four viewports.
- Minor (accepted): `kicker` uses innerHTML, but only with i18n strings and numbers. The `Perfect` badge replaces `New best` on the same result.
- Minor (accepted): the Docks offer bypasses the Full-build midgame ad on that one transition.

## QA pass
- Unit 38/38, e2e 11/11 (phone 390×844 and desktop 1366×768 first minute; hint 50; stuck/undo-to-good; Docks offered after level 8 and Enter opens Dock 1; collection prompt once; Noir purchase and the gap marker; Docks overflow and chapter title at 800×450, 360×740, 390×844, 1440×900).
- Visual: Atelier and Noir at 360×740 and 1440×900 (gap visible as a lit recess in both; walls darker than the gap in Noir); Docks d1, d5, d20, d45 on 360×740, d45 at 800×450.
- Covers: lock moment as the hero (indigo tile mid-lock with shine and burst). Videos 19.5 s each: first lock ~2 s after the cover, Docks from ~12 s.
- Not verified: real CrazyGames SDK, real phones (only emulated viewports), audio by ear.
