# Lockstone — submission package (CrazyGames, NOT submitted)

Nothing here has been uploaded. Uploading needs Petr's explicit consent via skill `portal-submit`.

| Item | Path |
|---|---|
| Basic Launch build (no ads, SDK for gameplay events / mute / locale) | `build-crazygames/`, `lockstone-crazygames-basic.zip` |
| Full Launch build (rewarded hint + double coins, midgame between levels) | `build-crazygames-full/`, `lockstone-crazygames-full.zip` |
| Covers 1920×1080, 800×1200, 800×800 (title only, real renders) | `covers/*.png|jpg` |
| Videos 18 s, 1080p, 16:9 and 2:3, no audio, open on the static cover | `video/*.mp4` |
| Covers vs game side by side | `compare.jpg` |
| Store texts | `STORE.md` |
| Independent pre-submission check | `../docs/review/CRITIC-pred-odeslanim.md` |

Rebuild: `npm run build:crazygames`, `npm run build:crazygames-full`. Media: `npx vite --port 5190` then `node tools/capture/media.ts http://127.0.0.1:5190 submission`.
Orientation: both; initial download ≈ 34 kB gzip (JS+CSS), 4 files.
