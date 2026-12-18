# Lockstone v1 — report

## K potvrzení (Petr)
- Název **Lockstone** (volný podle webového hledání; stránky CG/Poki z této session nešly otevřít).
- Vizuální směr **A — Atelier** (vybráno nezávislým průchodem, `docs/review/VISUAL-GATE.md`; kontaktní listy `/mnt/user-data/outputs/kostky-smer-{1,2,3}.jpg`).
- Přístavy: kostky nikdy neopouštějí desku, dráha se plní od východu (odlišení od Block Jam / Roll the Ball).
- Boční panely na šířku, barvy nákladů bez symbolů (jas), CS „Rada“.
- Odeslání na CrazyGames: připraveno, **neodesláno** (čeká na souhlas).

## Hotovo
- Pravidla: jedna mezera, zámek po doručení (klíčové pravidlo), drážky, limit tahů, Přístavy s drahami; chytrý tah, řada, swipe, klávesnice, zpět/znovu, otočení na výšku.
- Obsah: 150 úrovní Cesty (10 kapitol) + 45 Přístavů (3 kapitoly), každá ověřená BFS řešičem s uloženým optimem (`docs/game/LEVELS.md`); denní hádanka ze seedu data se sérií.
- Pomoc: detekce zaseknutí ve workeru s „Vrátit na poslední dobrý tah“, rada (20 mincí / video ve Full).
- Odměny: hvězdy vs. optimum, mince za dohrání a hvězdy, 8 vzhledů kostek s ukazatelem do dalšího, pečetě kapitol.
- Platforma: CrazyGames adaptér (Basic bez reklam, Full s odměnovou radou, dvojnásobkem mincí a midgame mezi úrovněmi), EN + CS, ukládání s try/catch.
- Velikost: ~34 kB gzip, 4 soubory.

## Kontroly
- `check.sh lint typecheck test build test:e2e`: vše OK (29 unit testů, 4 e2e: první minuta telefon + desktop, rada, zaseknutí).
- Kritik „hratelná verze“: **Jádro funguje** (`docs/review/CRITIC-hratelna-verze.md`).
- Kritik „kontrola před odesláním“: **ODESLAT** (Basic) po souhlasu a ověření aktuálních pravidel CG (`docs/review/CRITIC-pred-odeslanim.md`).
- Review: `docs/review/REVIEW-v1.md`; vizuální kontrola buildu: `docs/review/VISUAL-BUILD-CHECK.md`.

## Neověřeno / omezení
- Žádný GitHub, PR, CI ani Pages (zadání: jen lokálně). Druhý názor Codexu není k dispozici (citlivé: ukládání, odměny, reklamy).
- V session nebyl nástroj na subagenty: role vývojáře, revieweru, QA, designéra a kritika proběhly jako oddělené průchody (Opus).
- Skutečné SDK CrazyGames netestováno (jen falešné SDK v testech).

## Otevřené body (minor)
Barevnější obálky, hustota drah v Přístavech 4×4, skok d1→d2, Data modul CG pro Full.
