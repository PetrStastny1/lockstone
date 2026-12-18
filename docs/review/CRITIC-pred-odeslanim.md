# Kritik — režim „kontrola před odesláním“ (CrazyGames, Basic Launch) — 2026-12-18

Vstup: `submission/build-crazygames/` (a Full), obálky `submission/covers/`, videa `submission/video/`, srovnání `submission/compare.jpg`. Hru jsem nestavěl (samostatný průchod).
Omezení: stránky crazygames.com/docs.crazygames.com jsou z této session blokované (proxy 403), takže pravidla beru z `PORTALY-POZADAVKY.md` (stav 17. 12. 2026) a aktuální novinky portálu jsem neviděl. Před odesláním je ověř.

Hráno: desktop 1366×768, 1920×1080, iframe 800×450, 1031×580, telefon 390×844 a 360×740 (CS i EN), telefon na šířku 844×390. Snímky `docs/review/shots/`.

## Kontrolní seznam
| Oblast | Stav |
|---|---|
| Načtení | 4 soubory, ~34 kB gzip, titulní obrazovka za ~0,2 s; žádné externí požadavky kromě SDK CG |
| Konzole | bez chyb (dev i produkční build, včetně workeru) |
| Onboarding bez textu | L1 prst + jeden ťuk = zamčení; L2 smyčka; L3 past s krátkým tipem; první úrovně nejdou prohrát |
| Cíl a ovládání | jasné: barevná kostka → rámeček; ťuk, řada, tah/swipe, šipky, klávesnice s nápovědou kláves na desktopu |
| Odezva | každý tah do 110 ms, zamčení se zvukem, kroužkem, jiskrami, vibrací a cuknutím vaničky |
| Obtížnost | měřená řešičem; pořadí rozhoduje od L3; sonda naivního hráče potvrzuje rozhodnutí v kap. 2–10 |
| Rozložení | telefon na výšku, desktop i iframe 800×450 se bočními panely; žádné ořezané prvky (ověřeno i CS texty) |
| Jazyk | EN výchozí; na portálu jen locale ze SDK, jinak EN; CS kompletní |
| Zvuk | syntetizovaný, jednotný; vypínač; respektuje muteAudio z CG |
| SDK / reklamy | Basic bez reklam; Full: odměnová nápověda (alternativa mince), dvojnásobek mincí, midgame jen po „Další“, ne před 4. úrovní, ≥ 3 min; tlačítko videa není zelené a má ikonu |
| CG pravidla UI | bez vlastního fullscreen tlačítka, `user-select: none`, safe-area, orientace nezamčená, Esc/P pauza |
| Ukládání | localStorage s try/catch a validací, anonymní režim nehru nerozbije |
| Obálky | 3 velikosti, jediný text je název, bez rámečku, z reálného rendereru; odpovídají hře (paleta, kostky, zámky) |
| Videa | 18,5 s a 17,9 s, 1920×1080 a 1080×1620, H.264, bez zvuku, začínají statickou obálkou, bez kurzoru, bez zrychlení |

## Nálezy
- **[minor]** Obálky: béžová paleta je klidná; mezi barevnými náhledy na CG může mít nižší CTR. Oprava později: teplejší světlo, víc nasycený jantar a tyrkys (nemění hru).
- **[minor]** Přístavy (Docks): trasy drah přes kostky jsou na 4×4 hustší, ale čitelné; režim je odemčený až po 30. úrovni.
- **[minor]** Přístavy kap. 1: skok obtížnosti d1 (7 tahů) → d2 (30 tahů).
- **[minor]** Progress Save přes SDK Data modul (Full, přihlášení hráči) není zapojený; lokální uložení stačí pro Basic.
- **[minor]** Druhý názor Codexu na ukládání/odměny/reklamy v této session není k dispozici.

Blocker ani major nenacházím (po opravách v tomto průchodu: rozložení 800×450 a telefon na šířku, přetékající tlačítko „Nápověda“ v CS, jazyk na portálu jen ze SDK).

## Šance na schválení (Basic Launch)
**Vysoká pro QA** (technika, kvalita, originalita pravidla — patnáctka se zámkem a pořadím, žádná kopie Block Jam/Roll the Ball: nic neodjíždí, žádná kulička, vždy jedna mezera). **Metriky po spuštění nejisté**: klidný logický žánr, doba hraní bude záviset na udržení přes kapitoly 2–4.

## Verdikt
**ODESLAT** (Basic Launch) — až po Petrově výslovném souhlasu přes skill `portal-submit` a po ověření aktuálních pravidel CG v prohlížeči (z této session nedostupné).
