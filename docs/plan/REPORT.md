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

## Opravy po kritice (větev `fix/critic-v1`, 18. 12. 2026)

Zdroj: nezávislá kritika `/home/claude/research/lockstone-kritika.md` (verdikt NEODESÍLAT). Nic se nepushovalo, nemergovalo ani neodesílalo.

### Co se změnilo
- **Úvod:** L1 ťuk, L2 swipe, L3 past zámku, L4 tip „jedno správné pořadí“. Od L4 má každá deska ≥ 2 náklady, pořadí, které selže, a ≥ 2 % slepých stavů (test).
- **Přístavy:** odemčené po 8. úrovni, výsledek 8. úrovně nabízí „Zkusit Přístavy“ jako hlavní akci. Dráhy jsou rovné běhy od východu v rámu (d1–d3 bez ohybu, jinak ≤ 2 ohyby), kreslené jako barevné číslované sloty v polích, pulzující slot na řadě, brána s šipkou uvnitř rámu. Žádné čáry přes kostky, nic nepřetéká (e2e na 800×450, 360×740, 390×844, 1440×900).
- **Hvězdy:** počítají se proti **paru** = tahy hráče, který jen swipuje, v nejlepším pořadí (nebo optimum chytrých tahů, když přímé doručení selže vždy; v Přístavech par = optimum). Absolutní optimum dává odznak „Dokonalé“. Limity = par + max(3, 12 %). Ověřeno testem pro všech 195 úrovní.
- **Hloubka Cesty:** generátor vyžaduje selhání naivního hráče, minimální podíl slepých stavů, drážky, které stojí tahy; kapitola 7 je nově „Oklikou“ (přímé doručení selže v každém pořadí). Metriky níže.
- **Drobnosti:** Enter na výsledku = Další (fokus na `.btn.primary`), výzva „můžeš si vzít“ jen jednou za vzhled, název kapitoly se na úzkém displeji nezkracuje (prefix „Kapitola N ·“ se pod 420 px skryje).
- **Ekonomika:** úroveň 5 + 3/★ (max 14), rada 50, start 60, denní 25 + série ≤ 25, vzhledy 80–700, Noir 400 (`tools/economy/simulate.ts`):
  - dřív (průměrný hráč): 270 mincí po 15 úrovních, 3 415 na konci, rada za 20 = zadarmo;
  - teď: 81 po 15 úrovních, slabší hráč si nekoupí všechny rady, které chce (44 ze 75), pečlivý hráč nasbírá zhruba polovinu kolekce.
- **Ukládání:** verze 2 (zobrazené výzvy, motivy), v1 se převede na místě, nic se neztratí (test).
- **Vzhled:** živější Ateliér (teplejší papír a karamelový podnos, sytější náklady se zachovaným rozlišením jasem, hlubší zkosení a stín, mezera jako osvětlená prohlubeň, zámek se cvaknutím, odleskem a jiskrami, skluz s mírným překmitem, hvězdný výbuch na výsledku) a placený motiv **Noir** (středně tmavá břidlice, světlá mezera s okrajovým světlem). Plakát nepoužit. Před/po: `/mnt/user-data/outputs/lockstone-vzhled-pred-po.jpg`.
- **Média:** nové obálky (zamčení jako hlavní motiv) a videa (první zámek asi 2 s po obálce, Přístavy v druhé polovině), přebalené CG buildy.

### Metriky Cesty a Přístavů (`node tools/levels/metrics.ts`)
Sloupce: slepé stavy, pasti na optimální trase, rozhodnutí s pastí na trase chytrých tahů, větvení (živé chytré tahy na pozici), podíl pořadí, ve kterých naivní hráč selže, optimum, par, hvězdy naivního hráče (3/2/1/nedokončí přímým doručením).

Před:
| mode | ch | dead % | traps (opt route) | trap decisions (smart route) | branching | naive order fail % | opt | par | naive 3★/2★/1★/fail |
|---|---|---|---|---|---|---|---|---|---|
| journey | 1 | 1.9 | 0.1 | 0.3 | 3.8 | 20 | 12 | 13 | 12/2/0/1 |
| journey | 2 | 4.0 | 1.0 | 2.1 | 5.5 | 50 | 27 | 27 | 4/8/3/0 |
| journey | 3 | 3.4 | 0.3 | 1.1 | 5.7 | 57 | 26 | 27 | 3/10/0/2 |
| journey | 4 | 2.6 | 0.3 | 1.2 | 7.9 | 38 | 26 | 26 | 1/8/5/1 |
| journey | 5 | 3.3 | 1.1 | 2.3 | 5.1 | 50 | 23 | 24 | 3/9/3/0 |
| journey | 6 | 4.6 | 1.1 | 2.1 | 5.0 | 63 | 30 | 32 | 5/3/2/5 |
| journey | 7 | 2.1 | 0.1 | 0.6 | 5.4 | 53 | 38 | 39 | 3/9/2/1 |
| journey | 8 | 4.1 | 0.3 | 1.6 | 7.5 | 44 | 26 | 26 | 3/7/3/2 |
| journey | 9 | 5.7 | 1.4 | 3.1 | 6.8 | 66 | 31 | 32 | 3/7/3/2 |
| journey | 10 | 5.6 | 1.3 | 3.3 | 6.8 | 72 | 32 | 34 | 0/9/3/3 |
| docks | 1 | 49.3 | 2.7 | 4.6 | 15.0 | – | 17 | 17 | – |
| docks | 2 | 47.4 | 3.5 | 6.5 | 15.4 | – | 29 | 27 | – |
| docks | 3 | 59.2 | 4.8 | 10.3 | 16.2 | – | 37 | 37 | – |

Po (par v Přístavech = optimum; sloupec par u kapitoly 3 Přístavů ukazuje průměr s jednou úrovní nad limitem měření):
| mode | ch | dead % | traps (opt route) | trap decisions (smart route) | branching | naive order fail % | opt | par | naive 3★/2★/1★/fail |
|---|---|---|---|---|---|---|---|---|---|
| journey | 1 | 4.2 | 0.9 | 2.1 | 4.7 | 50 | 16 | 16 | 13/0/0/2 |
| journey | 2 | 8.1 | 2.2 | 4.5 | 6.5 | 74 | 31 | 31 | 12/0/0/3 |
| journey | 3 | 5.1 | 0.7 | 2.3 | 5.3 | 62 | 28 | 28 | 12/0/0/3 |
| journey | 4 | 7.4 | 1.1 | 3.3 | 7.2 | 73 | 34 | 34 | 12/0/0/3 |
| journey | 5 | 7.2 | 1.2 | 3.0 | 7.0 | 69 | 29 | 30 | 12/0/0/3 |
| journey | 6 | 7.6 | 1.5 | 3.0 | 4.9 | 68 | 27 | 29 | 10/0/0/5 |
| journey | 7 | 8.5 | 0.2 | 1.7 | 7.0 | 100 | 32 | 33 | 0/0/0/15 |
| journey | 8 | 8.5 | 0.3 | 1.7 | 7.3 | 82 | 34 | 36 | 8/0/0/7 |
| journey | 9 | 9.0 | 2.5 | 5.7 | 7.0 | 81 | 32 | 32 | 12/0/0/3 |
| journey | 10 | 9.4 | 2.2 | 4.3 | 6.3 | 82 | 29 | 31 | 10/0/0/5 |
| docks | 1 | 46.3 | 1.7 | 3.4 | 10.6 | – | 16 | 16 | – |
| docks | 2 | 41.3 | 2.3 | 6.6 | 14.1 | – | 26 | 26 | – |
| docks | 3 | 53.1 | 3.3 | 6.3 | 11.9 | – | 35 | 25 | – |

### Kontroly
- lint, typecheck: OK; unit 38/38; e2e 11/11 (E2E_PORT=43517); build OK (dist/, oba CG buildy).

### Otevřené
- Nový průchod nezávislého kritika (prvních 5 minut, telefon + desktop) před odesláním.
- Kritik #9 (prázdná plocha vlevo na desktopu) a #10 (odpočet denní hádanky, návrat do Cesty) zůstávají.
- Generování kapitol 6 a 10 trvá 10–14 min (přísné filtry).
- Ekonomika a vzhled k potvrzení Petrem.
