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

## Opravy po 2. kritice (větev `fix/critic-v1`, 18. 12. 2026)

Zdroj: `/home/claude/research/lockstone-kritika-2.md` (verdikt NEODESÍLAT, těsně). Větev je na originu, nic se nemergovalo ani neodesílalo.

### Co se změnilo
- **Obálky (major 1):** nový motiv je přístav 4×3 v Noir. Má 12 velkých kostek, asi 60 % slotů je zamčených, zámek je přes polovinu kostky a poslední zámek září. Pozadí je tmavá břidlice a název má dva řádky („stone“ jantarově). Čtyři varianty jsem porovnal ve 240 px: `submission/covers-compare-240.jpg` = `/mnt/user-data/outputs/lockstone-obalky-v2.jpg`. Zdůvodnění je v LOG.md. Generuje se přes `tools/capture/cover.html?v=…` a `tools/capture/covers-compare.ts`.
- **Videa:** obálka, pak přístav v Noir (první zámek do 0,3 s), úroveň Cesty a nakonec přístav, který skončí na 3★. Každý úsek je natočený zvlášť a sestříhaný, takže ve videu není žádné menu. Délka je asi 17–18 s.
- **Rozhodnutí o pořadí něco stojí (major 2):** kapitola 1 zůstává shovívavá. Od kapitoly 2 a v denní hádance se slepá ulička ukáže až po 3 dalších tazích, nebo hned po stisku Rady (zdarma). Tahy vrácené přes Zpět i „Vrátit na poslední dobrý tah“ se počítají do hvězd (u počítadla „+N“). Limit tahů počítá jen tahy na desce, takže hráče nic nezablokuje. Pravidla jsou v `src/game/logic/assist.ts`.
- **Rada:** ukáže celou cestu k dalšímu zámku a pořadí zamykání jako barevné čipy. Na kapitolu je jedna rada zdarma. Rada stojí 50 mincí, ale nejvýš 10 za každý zbývající tah.
- **Desktop:** HUD a tlačítka jsou u desky, na 1440×900 asi 30 px od ní (e2e). Titulní obrazovka je svisle vycentrovaná.
- **Denní hádanka:** na dlaždici je „Další za N h“. Výsledek ukáže sérii a „Další hádanka za N h“ a jako hlavní akci nabídne „Pokračovat · Úroveň N“.
- **Drobnosti:** nákup nad 200 mincí se potvrzuje. Výchozí vzhled se jmenuje „Klasika“. Řádek „čeká v Kolekci“ zmizel. Poslední úroveň už nemá dvakrát „Úrovně“. Store text uvádí „150 solver-checked levels plus 45 Docks“ a pauzu na P místo Esc. Na úzkém telefonu se ceník rady vejde.

### Simulace naivního hráče (`node tools/levels/assist-sim.ts`)
Hráč doručuje náklady jeden po druhém chytrými tahy a první pořadí volí náhodně. Když zamkne špatně, zaplatí podle pravidel a dohraje nejlepším naivním pořadím. Sloupce s odhady: „low“ vrací jen zamykací tah a tahy navíc, „likely“ přesně simuluje „vrátit na poslední dobrý tah“ (těsně před zámek) a „high“ vrací celé špatné doručení.

| kap. | jen oklikou | špatná první volba % | správná volba → 3★ % | po špatné volbě dřív 3/2/1★ % | teď low | teď likely | teď high |
|---|---|---|---|---|---|---|---|
| 1 | 2 | 46 | 100 | 100/0/0 | 100/0/0 | 100/0/0 | 100/0/0 |
| 2 | 3 | 69 | 57 | 91/6/2 | 0/96/4 | 0/83/17 | 0/57/43 |
| 3 | 3 | 57 | 100 | 100/0/0 | 0/100/0 | 6/56/38 | 0/19/81 |
| 4 | 3 | 67 | 54 | 94/2/4 | 0/96/4 | 0/71/29 | 0/38/63 |
| 5 | 3 | 63 | 50 | 88/8/5 | 0/93/8 | 10/63/28 | 0/43/57 |
| 6 | 5 | 54 | 91 | 92/8/0 | 0/100/0 | 8/85/8 | 0/46/54 |
| 7 | 15 | – | – | – | – | – | – |
| 8 | 7 | 67 | 63 | 94/3/3 | 0/94/6 | 0/47/53 | 0/22/78 |
| 9 | 3 | 74 | 74 | 98/2/0 | 0/100/0 | 4/79/17 | 0/62/38 |
| 10 | 5 | 72 | 65 | 95/2/2 | 0/98/2 | 0/60/40 | 0/44/56 |

- Dřív chyba v pořadí nestála nic: 88–100 % hráčů po ní pořád dostalo 3★. Teď jedna chyba stojí zhruba jednu hvězdu, v těžších kapitolách (3, 8) často dvě.
- Hratelnost hvězd se nezměnila: par je stejný a správné pořadí dává 3★ jako dřív. Křivka obtížnosti je taky stejná, úrovně se negenerovaly znovu.
- 6 tahů navíc (číslo z kritiky) by stálo dvě hvězdy ve většině kapitol, proto jsem zvolil 3.

### Ekonomika (`node tools/economy/simulate.ts`)
| profil | mince po 15 | 50 | 100 | 150 | 195 | rady zdarma + koupené / chtěné |
|---|---|---|---|---|---|---|
| pečlivý | 202 | 600 | 999 | 1577 | 2052 | 12 + 14 / 26 |
| průměrný | 81 | 334 | 558 | 752 | 701 | 13 + 37 / 50 |
| slabší | 63 | 111 | 48 | 251 | 35 | 13 + 44 / 75 |

Slabší hráč dřív dostal 44 rad ze 75, teď 57. Každá rada navíc ukáže mnohem víc než dřív. Příjem z úrovní se neměnil.

### Kontroly
- lint a typecheck OK, unit 44/44, e2e 16/16 (E2E_PORT=43651), build `dist/` a oba CG buildy OK, ZIPy přebalené (Basic: 5 souborů, 149 kB).
- Nové testy: pravidla pomoci, cena vracení, plán rady, cena rady, rada zdarma, uložení `freeHints` (unit) a pozdní varování, rada na mrtvé linii zdarma, rada s pořadím a cestou k zámku, rozložení na 1440×900, denní výsledek s odpočtem a „Pokračovat“, potvrzení nákupu (e2e).

### Otevřené
- Kritik #3: kapitola 1 je pořád stejnorodá (L4–L15). Oprava potřebuje přegenerovat úrovně.
- Uložení se změnilo (pole `freeHints`), proto podle pravidel kitu potřebuje review na Opusu a druhý názor Codexu. V této session to nešlo.
- Krátké 3. kolo kritika: obálka v mřížce a 10 minut hry od kapitoly 2.

## Přístavy v hlavní cestě a herní vzhled (větev `fix/critic-v1`, 18. 12. 2026)

Podnět: Petrovi připadalo tlačítko „Přístavy" zbytečné. Kamarád-hráč řekl, že hra „vypadá jako webový formulář". Větev je na originu, nic se nemergovalo ani neodesílalo.

### Přístavy v jedné kampani
- 195 úrovní v 10 kapitolách po 18–20 (kapitoly drží nápady Cesty a jejich názvy). První přístav je úroveň 9, hned po pravidle zámku (tam, kde bylo „Zkusit Přístavy"). Pak přijde přístav zhruba každou 4. úroveň (35×), občas až 5. (9×). Kampaň končí poslední úrovní Mistrů. Pořadí skládá `src/content/weave.ts` při `npm run levels -- merge`.
- Tlačítko Přístavy, záložky v seznamu úrovní i nabídka na výsledku zmizely. Na mapě má přístav nad uzlem tečky v barvách východů. První přístav ukáže jednořádkový tip na barevné východy, druhý tip na slot, který je na řadě.
- Hvězdy, par i limity zůstávají po úrovních. Denní hádanka se nemění.
- Uložení verze 3: id úrovní se nemění, takže hvězdy a nejlepší výsledky zůstanou. Co bylo otevřené ve staré Cestě nebo v Přístavech, zůstane otevřené (`opened`), a dohrané úrovně jsou otevřené vždy. Pokračovat naváže za nejvzdálenější dohranou úroveň. Použitá rada zdarma z kapitoly Cesty N platí pro kapitolu N. Testy: unit pro 5 tvarů postupu plus e2e se starým uložením.
- Důsledky k potvrzení: přístavy d4–d15 už nejsou ve shovívavé kapitole 1. Rad zdarma je 10 místo 13, takže průměrný hráč má na konci asi o 150 mincí méně.

### Metriky sloučené kampaně (`node tools/levels/metrics.ts`)
| campaign ch | levels | docks | dead % | trap decisions (smart route) | journey par | docks par | max par jump dock vs. level before | naive journey 3★/2★/1★/fail |
|---|---|---|---|---|---|---|---|---|
| 1 | 18 | 3 | 11.3 | 1.8 | 17 | 8 | -9 | 13/0/0/2 |
| 2 | 20 | 5 | 15.2 | 3.6 | 35 | 13 | -8 | 12/0/0/3 |
| 3 | 19 | 4 | 14.5 | 3.1 | 32 | 22 | +18 | 12/0/0/3 |
| 4 | 20 | 5 | 17.0 | 3.9 | 41 | 23 | -4 | 12/0/0/3 |
| 5 | 20 | 5 | 13.0 | 4.0 | 34 | 24 | +4 | 12/0/0/3 |
| 6 | 19 | 4 | 14.6 | 3.8 | 30 | 27 | +16 | 10/0/0/5 |
| 7 | 20 | 5 | 21.0 | 3.4 | 33 | 32 | +4 | 0/0/0/15 |
| 8 | 20 | 5 | 18.8 | 3.1 | 38 | 32 | +3 | 8/0/0/7 |
| 9 | 19 | 4 | 18.3 | 5.2 | 39 | 36 | +7 | 12/0/0/3 |
| 10 | 20 | 5 | 21.8 | 4.8 | 34 | 36 | +18 | 10/0/0/5 |

Přístavy jsou na začátku oddechové (par 8–22 proti 17–35 u Cesty) a od kapitoly 6 jsou stejně těžké jako Cesta. Největší skok proti předchozí úrovni je +18 (d9 v kapitole 3 a d41 v kapitole 10). Nechal jsem ho být, protože úrovně jsem negeneroval znovu. Naivní hráč v Cestě dopadá stejně jako dřív, protože úrovně Cesty se nezměnily.

### Herní vzhled
- Gate: tři makety (titul, mapa, výsledek, hra), `docs/design/variants/game-ui-mockups.jpg`. Srovnával jsem je se zvyklostmi top puzzle her (Royal Match, Block Blast, dřevěné block puzzle). Vybral jsem **A „Přístav za soumraku"** a zdůvodnění je v LOG.md.
- Na všech obrazovkách je scéna: soumrak nad přístavem, v Noir noc. Jen CSS, žádné obrázky ani fonty. Tlačítka jsou masivní, mají spodní hranu a při stisku se do ní zamáčknou. Titul má dvouřádkové logo, jedno velké HRÁT/POKRAČOVAT a kulatá tlačítka Denní a Úrovně s odznaky. Mapa je klikatá stezka kulatých uzlů s hvězdami a kapitoly jsou stuhy. Výsledek je oslavný panel s velkými hvězdami (prostřední větší), načítáním mincí a velkým DALŠÍ. HUD tvoří odznaky a kulatá tlačítka. Mezi obrazovkami je přechod clonou.
- Deska, Ateliér i Noir zůstaly. tokens.css je dál jediný zdroj barev. Fokus i klávesnice fungují. Úvodní stažení má 41,5 kB gzip (dřív asi 36).
- Obálky i videa jsem přetočil (nové logo a scéna, nový HUD, popisky kampaně). Před a po: `/mnt/user-data/outputs/lockstone-game-ui.jpg`.

### Kontroly
- lint a typecheck OK, unit 50/50, e2e 20/20 (E2E_PORT=43815), build a oba CG buildy se zipy.

## Drobnosti z finální kritiky (19. 12., větev `polish/final-critic`)
- Mapa: stuha kapitoly zůstává přilepená pod hlavičkou na všech velikostech, zamčené úrovně jsou plné tmavomodré kameny se světlým okrajem, stezka je o kousek výraznější a na šířku je sloupec mapy širší (34 rem).
- Tlačítko Úrovně: součet hvězd je tmavý štítek se zlatou hvězdou na spodní hraně tlačítka, ne oranžová bublina v rohu. Ukáže se až od první hvězdy. Panel výsledku má na telefonu boční okraj 12 px.
- Načítání: než odpoví SDK (nejvýš 5 s), je vidět logo a malý spinner. Spinner se objeví až po 400 ms, takže běžný start nebliká.
- Obálka vs. hra: dokud hráč Noir nevlastní, ukázková deska na titulu hraje malý přístav (d2) v Noir s popiskem „Deska Noir · v Kolekci“. Zbytek obrazovky i hra zůstávají v Ateliéru. Obálky jsem neměnil.
- Kapitola 1: odloženo na verzi 1.1. Bez nového generování úrovní to levně nejde. Rozhodnout podle metrik z CG.
- Kontroly: lint, typecheck, unit 62/62, e2e 29/29 (E2E_PORT=44717), build, oba CG buildy a zipy.
