# Store screenshots — Belot Games

One command renders the App Store / Google Play screenshots from the running
app: real screens, captured headless, framed with the caption and a device
frame. Re-run after any UI change; nothing is hand-made.

```bash
# dev stack must be up: npm run dev (5185), game server (8285), backend (8085)
npm run store:shots                         # everything: ios + android, 5 languages
npm run store:shots -- --platform=ios --lang=hr --scene=table
npm run store:shots -- --only-compose       # re-frame existing captures (new caption/frame)
```

Output (git-ignored):

| Path | What |
|---|---|
| `store-shots/raw/<ios\|android>/<hr\|en\|sl\|sr>/<scene>.png` | the app as captured (device pixels) |
| `store-shots/out/ios-phone/<lang>/NN-<scene>.png` | 1320 × 2868, iPhone 6.9" — upload to App Store Connect |
| `store-shots/out/ios-phone-65/<lang>/…` | 1284 × 2778, iPhone 6.5" (same capture, optional) |
| `store-shots/out/android-phone/<lang>/…` | 1080 × 1920, Play phone |

Languages: `hr en de sl sr` (`captions.mjs`). The app has no German UI, so
`de` frames the English capture under German captions.

## Scenes (`captions.mjs` ORDER = store order)

| # | id | Screen | How |
|---|---|---|---|
| 1 | `room` | room before start, Marko + Ana + Ivan + Josip ready | 4 guest contexts |
| 2 | `table` | deal in progress, classic Hungarian deck, Marko's turn | 4 guests auto-play (`scenes/table.mjs`) |
| 3 | `blok` | scorepad with 8 deals, zvanja, štiglja; offline emulated | drives the keypad (`scenes/blok.mjs`) |
| 4 | `bots` | Marko, Ana, Ivan + one bot | "Dodaj bota" |
| 5 | `live` | **manual** — iOS lock screen with the Live Activity / Android notification | `store-shots/manual/<platform>/live.png` |
| 6 | `code` | Ana entering a private room's code | private room + second context |
| 7 | `learn` | lesson "Stol i cilj" | one tap on "Osnove" |
| 8 | `profile` | **manual** — a signed-in profile with real stats | `store-shots/manual/<platform>/profile.png` |

Manual captures: take them on a real device, drop the PNG at
`store-shots/manual/<platform>/<scene>.png` (or `<scene>.<ui>.png` per
app language) and run `--only-compose`; they get the same caption and frame.
Scenes without a capture are skipped, so the set is complete only when those
two files exist.

## How it works

- `chrome.mjs` starts headless Chrome with `--host-resolver-rules` mapping
  `bela.games` to the local Vite (games-site mode is keyed on the hostname;
  `vite.config.ts` allows that host).
- `cdp.mjs` fakes the Capacitor bridge (`window.webkit.messageHandlers.bridge`
  / `window.androidBridge`) before any script runs, so the web build renders
  like the shell: bottom tab bar, no web header, native sheets. Safe-area
  insets are injected as CSS variables so the status bar / home indicator
  drawn by the frame does not cover content.
- Every scene runs in its own browser context with a seeded guest (`bela.guest`,
  random secret, fixed avatar, locale, quiet game prefs).
- `compose.mjs` renders an HTML template at the exact store size in the same
  Chrome: felt-green background, caption in Bricolage Grotesque, the capture
  inside a rounded frame with an iOS (9:41, Dynamic Island) or Android
  (12:30, punch-hole) status bar. The phone shrinks until its whole screen fits
  the canvas, so the hand of cards is never cropped.

`npm run store:feature` renders the Play feature graphic (1024 × 500) per
language to `store-shots/out/feature/<lang>.png` from the classic deck art
(`feature.mjs`).

Not covered yet: iPad 13" (2064 × 2752) and Android tablet shots (`DEVICES`
has the presets, scenes assume the phone layout).
