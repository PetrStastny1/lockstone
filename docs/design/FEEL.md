# Lockstone — feel spec

| Trigger | Visual | Sound | Vibration | Timing |
|---|---|---|---|---|
| Press any button | scale .96, darken 6 % | — | — | 80 ms ease-out |
| Tap movable tile | tile slides into gap | tick (pitch by row) | 0 (opt-in 10 ms) | 110 ms |
| Line slide | tiles slide in sequence | ticks 40 ms apart | — | 70 ms/step |
| Smart move | gap route animates, then tile step | soft ticks | — | 70 ms/step |
| Invalid tap / swipe | tile shakes ±4 px | thud | 8 ms | 160 ms |
| Select cargo | outline + chevrons pop | click | — | 140 ms back-out |
| Cargo locks | sink + brass ring + burst + 4 px board nudge | clack + chime | 40 ms | 240 ms |
| Last cargo locks (win) | wave over locked tiles, then result sheet | chord | [30,40,60] | 600 ms then sheet |
| Stars on result | pop one by one | rising notes | — | 160 ms each |
| Coins added | counter rolls up, coin pill pulses | coin ticks | — | 500 ms |
| Stuck detected | amber bar slides from top with Undo-to-good | low two-note | — | 220 ms |
| Hint | target tile glows + arrow pulses | soft bell | — | loop 900 ms |
| Out of moves | sheet: Undo / Retry | low note | 20 ms | 220 ms |
| Sheet open/close | rise 16 px + fade / reverse | — | — | 220 / 160 ms |
| Screen change | cross-fade | — | — | 180 ms |
| Ad unavailable | toast "No video right now — use coins" | — | — | 2.5 s |
States: buttons default/hover (lift)/pressed/focus (2 px accent ring)/disabled (45 % opacity). Loading: logo + tray skeleton under 1 s. Reduced motion: fades only.
