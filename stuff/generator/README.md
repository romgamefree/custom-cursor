# Cursor pack generator

Draws original cursor and pointer artwork (nothing scraped, no third-party images) and writes it straight into `new-extension`:

- `web-static/cursors/<collection>/<pack>/` — 128×128 PNGs: `cursor.png`, `pointer.png`, `pack.png` (thumbnail), `<part>-pressed.png` (shown while the mouse button is down) and `<part>-<n>.png` (animation frames, if any)
- `web-static/libs/collections.json` — same schema as the original extension (`path`, `width`, `height`, `offsetX`, `offsetY`), with `path` relative to the website root

## Usage

```bash
cd stuff/generator
npm install
npm run generate          # render every pack, plus contact sheets in preview/
npm run test:extension    # end-to-end test of the extension in Chromium
npm run sync:creator      # copy the create-your-cursor page from the site into the extension
npm run test:creator      # end-to-end test of the create-your-cursor page (extension and website)
```

`CREATOR_AI=1 npm run test:creator` also runs the website's AI background removal, which downloads its model.

The tests need Playwright's Chromium (`npx playwright install chromium`), or point it at an existing binary with `CHROME_PATH=...`.

After generating, open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and choose the `new-extension` folder (or click reload if it is already loaded). The popup picks up the new bundled packs on its own; packs the user installed from a web page are kept.

## Adding packs

| Goal | Change |
| --- | --- |
| New colour or variant of an existing look | One line in `src/catalog.js` |
| New look (outline, gradient, glow) | A style function in `src/catalog.js` |
| New drawing | `src/shapes.js` — describe it as `part`s on a 128×128 canvas |

Each drawing declares a `hotspot` (the click point): `[x, y]`, or `'diagonal'` / `'top'` to have the generator find it on the rendered image. Generation stops with an error if the hotspot does not sit on the drawing or if the drawing is cut off at the canvas edge.

## Effects and animation

A pack can carry four things, which the extension reads from `collections.json`:

| What | Declared in | What the extension does |
| --- | --- | --- |
| Click effect, trail | `effect: { click, trail, colors }` on the pack in `src/catalog.js` | Draws on a canvas above the page (`new-extension/effects.js`) |
| Trail origin | `tail: [x, y]` on the drawing in `src/shapes.js` | Starts the trail at the drawing's tail instead of the hotspot |
| Pressed state | Automatic (shrinks towards the hotspot); override with `pressed` on the drawing or the style | Swaps the image with CSS `:active` |
| Frame animation | `frames: [...]` and `fps` on the drawing or the style | Swaps the cursor image on a timer |

Available effect names — click: `ripple`, `glow`, `pixels`, `stars`, `hearts`, `sparks`, `slash`; trail: `fade`, `neon`, `pixels`, `stars`, `flame`, `dashes`. Add new ones in `clicks` / `trails` in `effects.js`.

The **Effects & animation** switch in the popup turns all four off. When the operating system asks for reduced motion, only the pressed state remains.

## Reviewing output

- `preview/<collection>.png` — each pack on a light and a dark background with the hotspot marked in magenta, then the real 32px size, the pressed images and the next animation frame.
- `preview/effects.png` — effects captured mid-flight, written by `npm run test:extension`.
- `preview/creator-*.png` — the create-your-cursor page in the extension and on the website, written by `npm run test:creator`.

## Trails and click effects

Run `npm run generate:effects` from this directory to write the two effect catalogs, `libs/trails.json` and `libs/click-effects.json`, to the website and to `custom-cursor-2/public/libs`. Edit `src/generate-effects.js` to add an effect or a collection; a hand-drawn trail picture goes in `src/trail-art`. Keep IDs stable so saved selections continue to work.
