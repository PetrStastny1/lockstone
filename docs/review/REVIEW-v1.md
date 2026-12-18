# Review (role reviewer, samostatný průchod nad diffem) — 2026-12-18

Rozsah: celý `src/`, `tools/levels`, `e2e`. Citlivé části: ukládání (`src/game/storage`), odměny (`progress.ts`), reklamy (`src/platform`).

| # | Závažnost | Kde | Nález | Stav |
|---|---|---|---|---|
| 1 | major | `main.ts` onAction | Kontrola řešitelnosti po každém tahu bez odložení: rychlé série tahů v Přístavech (až 550 tis. stavů) řadí výpočty do workeru za sebou, poslední pozice dostane verdikt pozdě. | opraveno (odložení 250 ms) |
| 2 | major | `rules.test.ts` | Test pasti původně nekontroloval nic (1-široká chodba je neřešitelná už od začátku). | opraveno: řešitelné → po zamčení `stuck` |
| 3 | minor | `progress.ts` | Odměnu za denní hádanku nejde získat dvakrát za den; série se láme po vynechaném dni — pokryto testy. | ok |
| 4 | minor | `save.ts` | Validace polí z úložiště, try/catch kolem čtení i zápisu, sonda localStorage (anonymní režim). | ok |
| 5 | minor | `crazygames.ts` | Basic build nevolá reklamní modul; odměna jen při `adFinished`; midgame nejdřív 3 min po startu a 3 min mezi sebou; `gameplayStart/Stop` se neopakují. Pokryto testy s falešným SDK. | ok |
| 6 | minor | `main.ts` | Odměnovaná nápověda, která skončí verdiktem „zaseknuto“, nedá cestu — hráč ale dostane informaci a nabídku vrácení. | přijato |
| 7 | minor | `daily.ts` | `dailyLevel` vyhodí výjimku, když 200 pokusů nenajde hádanku; test 31 dní prošel, v praxi nenastane. | přijato |
Druhý názor Codexu: v této session není k dispozici — **čeká** (citlivé: ukládání, odměny, reklamy).
