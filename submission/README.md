# Lockstone — submission package (CrazyGames, NOT submitted)

Nothing here has been uploaded. Uploading needs Petr's explicit consent via skill `portal-submit`.

| Item | Path |
|---|---|
| Basic Launch build (no ads, SDK for gameplay events / mute / locale) | `build-crazygames/`, `lockstone-crazygames-basic.zip` |
| Full Launch build (rewarded hint + double coins, midgame between levels) | `build-crazygames-full/`, `lockstone-crazygames-full.zip` |
| Covers 1920×1080, 800×1200, 800×800 (title only, real renders: Docks yard in Noir, big locks, on the night-harbour scene with the game logo) | `covers/*.png|jpg` |
| Videos ~17–18 s, 1080p, 16:9 and 2:3, no audio: cover, a Docks tray in Noir (lock within 1 s), a Journey tray, a Docks tray ending on the stars; new game HUD, no menus | `video/*.mp4` |
| Cover options at grid size (240 px) | `covers-compare-240.jpg` (`node tools/capture/covers-compare.ts <url> <dir>`) |
| Store texts | `STORE.md` |
| Independent pre-submission check | `../docs/review/CRITIC-pred-odeslanim.md` |

Rebuild: `npm run build:crazygames`, `npm run build:crazygames-full`. Media: `npx vite --port 5190` then `node tools/capture/media.ts http://127.0.0.1:5190 submission`.
Orientation: both; initial download ≈ 42 kB gzip (JS+CSS), 4 files (no images or fonts).
