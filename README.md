# Patreon Video Quality

Chrome extension (Manifest V3) that forces a fixed video resolution on Patreon.

## How it works

Patreon videos are streamed over HLS (a `.m3u8` file listing multiple resolutions). The extension intercepts this file as the player downloads it and rewrites it to keep only the chosen resolution, before the player makes its own automatic choice.

## Installation

This extension isn't on the Chrome Web Store — install it manually from this repo (works in Chrome, Edge, Brave, and other Chromium-based browsers).

1. Download this repo:
   - **Option A (no git):** click the green **Code** button on GitHub → **Download ZIP**, then extract it somewhere on your computer.
   - **Option B (git):** `git clone` this repository.
2. Open `chrome://extensions` in your browser.
3. Enable **Developer mode** (toggle, top right).
4. Click **Load unpacked**.
5. Select the extracted/cloned folder (the one containing `manifest.json`).
6. The extension is now installed. Go to a Patreon video page, click the extension icon, pick a quality, click **Apply and reload**.

### Updating

- Downloaded a ZIP: download the latest ZIP again, replace the old folder's contents, then click the refresh icon on the extension's card in `chrome://extensions`.
- Cloned with git: run `git pull` in the folder, then click the refresh icon on the extension's card in `chrome://extensions`.

## Does it drop quality on a slow connection?

No. Once you force a resolution (e.g. 1080p), the extension strips every other rendition out of the HLS manifest, so the player only ever sees that one option — there's nothing left for it to fall back to. On a slow connection the video will buffer/stutter rather than silently switching to a lower quality. Set it back to "Auto" if you'd rather let Patreon adapt automatically.

## Known limitations

- Works with HLS-based players (hls.js). If Patreon changes its player or stream format, interception may stop working and the extension will need an update.
- If the exact requested resolution isn't available for a given video, the extension picks the closest one.
- "Auto" disables all interception and restores Patreon's native behavior.
- Not extensively tested against every Patreon post — open an issue if something breaks.

## Files

- `manifest.json` — extension manifest
- `content.js` — relay between extension storage and the page (isolated world)
- `inject.js` — actual network interception (MAIN world, same JS objects as the page)
- `popup.html` / `style.css` / `popup.js` — quality selection UI (dark theme, orange accents) and a built-in "how it works" guide
- `icon.svg` / `icon16.png` / `icon48.png` / `icon128.png` — unused draft icons, not referenced by the manifest, safe to delete
