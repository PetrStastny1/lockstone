# Kritik — režim „hratelná verze“ (2026-12-18)

Vstup: dev build, nový profil, desktop 1366×768 (myš) a telefon 390×844 (dotyk). Snímky: `docs/review/shots/{desktop,phone}-0*.png`. Konzole bez chyb.

## Co se děje v první minutě
- 0–5 s: úvodní obrazovka, vanička sama hraje krátkou úroveň (pohyb, pravidlo bez textu). Jedno hlavní tlačítko „Play“.
- L1: prst ukazuje na jantarovou kostku, ťuk → kostka zacvakne do rámečku, kroužek, jiskry, zvuk, výsledek 3★ +25 mincí. Pravidlo pochopené do 10 s.
- L2: 8 ťuků, smyčka mezery. Tip „táhni kostkou, mezera ji obejde sama“ — chytrý tah odstraní dřinu.
- L3: první past. Tip „Zamčená kostka je zeď. Záleží na pořadí.“ Když hráč doručí tyrkysovou do průchodu dřív, hra to do 250 ms pozná a nabídne „Vrátit na poslední dobrý tah“. Funguje to jako „aha“, ne jako trest.

## Rozhodování (měřeno sondou naivního hráče `tools/levels/naive.ts`)
Naivní hráč doručuje kostky jednu po druhé po nejkratší cestě v každém pořadí. Po úpravě generátoru (kapitoly 1, 3 a 7 přegenerované s podmínkou „aspoň jedno pořadí selže“):

| Kapitola | Úrovně, kde projde každé pořadí | Průměrná úspěšnost pořadí |
|---|---|---|
| 1 První kroky | 10/15 (výuka, 1 náklad) | 80 % |
| 2 Průchody | 0/15 | 50 % |
| 3 Drážky | 0/15 | 43 % |
| 4 Tři náklady | 3/15 | 60 % |
| 5 Počítané tahy | 0/15 | 50 % |
| 6–10 | 0–2/15 | 28–54 % |

Přístavy (Docks) mají 17–81 % mrtvých stavů: tam je rozhodnutí v každém tahu, spíš riziko přílišné tvrdosti (zmírněno detekcí zaseknutí a nápovědou).

## Verdikt: **Jádro funguje**
Důvody: pravidlo je čitelné bez textu, zámek dává skutečné pasti od 3. úrovně, chytrý tah odstranil hlavní slabinu prototypu (mechanické kroužení mezerou), odezva je okamžitá a zamčení má výrazný moment (zvuk, kroužek, jiskry, vibrace, cuknutí vaničky).

## Co bylo změněno po tomto průchodu
1. Kapitoly 3 (Drážky) a 7 (Široké podnosy) byly bez rozhodnutí (12/15 a 11/15 triviálních) → přegenerovány s podmínkou pořadí. Kapitola 1 dostala pořadí do druhé poloviny.
2. Prst v L1 byl na slonovinové kostce málo vidět → akcentní kruh.
3. „1 moves“ → „Moves 1 · 3★ at 1“.
4. Když hráč na další vzhled už má, výsledek nabízí „Slate is ready to collect“ (vede do Sbírky) místo plného pruhu.
5. Kontrola řešitelnosti se spouští 250 ms po posledním tahu (rychlé série tahů nezahlcují worker).

## Zbývající rizika (minor)
- Hra je klidná; Petrovo „pohyb a odjezd autobusu“ nahrazuje vlna přes zamčené kostky na konci — menší show než Bus Fever.
- Přístavy 3. kapitoly jsou tvrdé (opt 24–56, až 81 % mrtvých stavů). Sledovat po Basic Launch.
