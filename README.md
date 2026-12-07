# Custom Cursor

A Chrome extension that replaces the mouse cursor on web pages, plus the tooling that produces its cursor packs.

The extension ships with 44 original cursor packs. Each pack has a cursor, a pointer, pressed states, and optional click effects, movement trails and frame animation. All bundled artwork is generated from code in this repository; nothing is downloaded at runtime.

## Repository layout

| Folder | What it is |
| --- | --- |
| `new-extension/` | The extension (Manifest V3, plain JavaScript, no build step). |
| `generator/` | Draws the cursor packs and writes them into `new-extension/`. Also holds the end-to-end test. |
| `web-static/` | Static page that lists packs from a JSON file and installs them into the extension. |
| `website/` | Nuxt app with an admin UI for packs, backed by Cloudflare D1 and R2. |
| `tool/` | Scraper that reads pack listings from custom-cursor.com into `web-static/data/cursors.json`. |
| `source-web-static/` | Saved HTML pages used as input for `tool/`. |
| `ogdlpmhglpejoiomcodnpjnfgcpmgale_v4.1.5/` | Unpacked copy of a third-party extension, kept as a reference for the storage and messaging format. |

## Quick start

Requires Node.js and Chrome. Developed and tested with Node.js 24.

```bash
cd generator
npm install
npm run generate
```

Then load the extension:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `new-extension` folder.
3. Open the extension popup and pick a pack.

After regenerating packs or editing extension files, click the reload button on the extension card and refresh any open tabs. Tabs keep running the old content script until they are reloaded.

## The extension

| File | Role |
| --- | --- |
| `manifest.json` | Manifest V3 definition. |
| `index.html`, `popup.js`, `styles.css` | Popup: search, cursor size (16–128px), effects switch, pack grid. |
| `content.js` | Applies the selected pack to each page with an injected stylesheet. |
| `effects.js` | Click bursts and movement trails, drawn on a transparent canvas above the page. |
| `background.js` | Service worker: favourite rotation and messages from web pages. |
| `libs/library.js` | Code shared by the popup and the service worker. |
| `libs/collections.json` | Bundled packs. Generated; do not edit by hand. |
| `cursors/` | Bundled pack images. Generated; do not edit by hand. |

### How a pack is applied

1. The popup resizes every image of the chosen pack to the selected cursor size and stores the result as `selected` in `chrome.storage.local`. Images are stored as data URLs, so pages never need access to extension files.
2. The content script reads `selected` and injects CSS rules that set `cursor` for the page and for clickable elements.
3. While the mouse button is down, `:active` rules switch to the pressed images.

### Effects and animation

| Feature | How it works |
| --- | --- |
| Click effect | A burst drawn at the pointer on `pointerdown`. |
| Trail | Particles spawned as the pointer moves. |
| Pressed state | A second image per cursor and pointer, swapped by CSS `:active`. |
| Frame animation | Chrome does not animate cursor images, so frames are swapped on a timer. |

The effects canvas is created on first use and its drawing loop stops when nothing is on screen. Frame animation only runs while the pointer is over the document and the tab is visible.

The **Effects & animation** switch in the popup turns all four off. When the operating system asks for reduced motion, only the pressed state remains.

Known limits:

- Effects are not drawn over fullscreen video or modal dialogs, which sit in the browser's top layer.
- Packs installed from a web page have no effects unless their data includes an `effect` entry.
- Frame animation forces a style recalculation on every frame and may be noticeable on very large pages.

### Storage

| Key | Content |
| --- | --- |
| `collection` | All packs, grouped by collection slug. |
| `bundledVersion` | Checksum of `libs/collections.json`, used to detect a new build. |
| `selected` | The active pack, resized, with images inlined. |
| `size` | Cursor size in pixels. |
| `effects` | Whether effects and animation are on (default `true`). |
| `favorites`, `rotator` | Favourite pack ids and the rotation schedule. |

When `libs/collections.json` changes, bundled packs in storage are replaced with the new set. Packs installed from a web page are kept.

### Messages from web pages

Pages listed under `externally_connectable` in the manifest can call `chrome.runtime.sendMessage(extensionId, message)`:

| `action` | Result |
| --- | --- |
| `get_config` | Returns everything in `chrome.storage.local`. |
| `install_collection` | Stores `message.collection` under `message.slug`. |

The manifest currently allows `localhost`, `127.0.0.1` and `custom-cursor.com`. Review this list before publishing: every origin on it can read the extension's storage and add packs.

## The generator

Every drawing is described in code as a list of geometric parts on a 128×128 canvas, turned into SVG, and rendered to PNG with [`@resvg/resvg-js`](https://github.com/yisibl/resvg-js). No image model or external asset is involved, so the output is the same on every run.

```bash
cd generator
npm run generate          # render all packs into ../new-extension, plus contact sheets
npm run test:extension    # end-to-end test in Chromium
```

| File | Role |
| --- | --- |
| `src/shapes.js` | The drawings: arrows, hands and objects. |
| `src/catalog.js` | Styles, effect settings, and the list of collections and packs. |
| `src/art.js` | Turns a drawing and a style into SVG. |
| `src/index.js` | Renders PNGs, validates them, writes `collections.json` and contact sheets. |
| `test/extension.e2e.js` | Loads the extension in Chromium and checks its behaviour. |

Generation stops with an error if a hotspot does not sit on the drawing or if a drawing is cut off at the canvas edge. Packs are rendered into a staging folder and swapped in at the end, so a loaded extension never sees a half-written `cursors/` folder.

### Bundled collections

| Collection | Packs | Look |
| --- | --- | --- |
| Solid | 12 | Arrow and hand in one colour. |
| Gradient | 10 | Dart-shaped arrow and hand with a two-colour gradient. |
| Neon | 8 | Dark body with a glowing outline; animated. |
| Pixel | 8 | Pixel art. |
| Objects | 6 | Wand, rocket (animated), sword and shield, pencil and bulb, cupid arrow and heart, paper plane and envelope. |

### Adding packs

| Goal | Change |
| --- | --- |
| New colour of an existing look | One line in a collection in `src/catalog.js`. |
| New look (outline, gradient, glow) | A style function in `src/catalog.js`. |
| New drawing | An entry in `src/shapes.js`. |
| New click or trail effect | A function in `clicks` or `trails` in `new-extension/effects.js`. |

A drawing declares its click point as `hotspot`: either `[x, y]`, or `'diagonal'` / `'top'` to have the generator find it on the rendered image. Optional fields:

| Field | Meaning |
| --- | --- |
| `tail` | Where trails start, instead of the hotspot. |
| `pressed` | Overrides for the pressed image. By default the drawing shrinks towards its hotspot. |
| `frames`, `fps` | Extra variants cycled to animate the cursor. |

Available effect names:

- Click: `ripple`, `glow`, `pixels`, `stars`, `hearts`, `sparks`, `slash`
- Trail: `fade`, `neon`, `pixels`, `stars`, `flame`, `dashes`

### Reviewing output

`npm run generate` writes one contact sheet per collection to `generator/preview/`. Each pack is shown on a light and a dark background with its hotspot marked, followed by the 32px size, the pressed images and the next animation frame.

`npm run test:extension` writes `preview/effects.png` (effects captured mid-flight) and `preview/popup.png`.

### Pack format

`libs/collections.json` maps a collection slug to a collection:

```json
{
  "objects": {
    "id": "gen-objects",
    "name": "Objects",
    "slug": "objects",
    "order": 4,
    "image": "cursors/objects/stargazer/pack.png",
    "items": [
      {
        "id": "gen-objects-liftoff",
        "name": "Liftoff",
        "image": "cursors/objects/liftoff/pack.png",
        "bundled": true,
        "fps": 9,
        "effect": { "click": "sparks", "trail": "flame", "colors": ["#ffe066", "#ff9f1c", "#ff4d5a"], "origin": [86, 86] },
        "cursor": {
          "path": "cursors/objects/liftoff/cursor.png",
          "width": 128,
          "height": 128,
          "offsetX": 10,
          "offsetY": 10,
          "pressed": "cursors/objects/liftoff/cursor-pressed.png",
          "frames": ["cursors/objects/liftoff/cursor-1.png", "cursors/objects/liftoff/cursor-2.png", "cursors/objects/liftoff/cursor-3.png"]
        },
        "pointer": {
          "path": "cursors/objects/liftoff/pointer.png",
          "width": 128,
          "height": 128,
          "offsetX": 38,
          "offsetY": 38,
          "pressed": "cursors/objects/liftoff/pointer-pressed.png"
        }
      }
    ]
  }
}
```

`offsetX` and `offsetY` are the hotspot in 128px art units. `path` may be a file inside the extension, a data URL or a remote URL. `pressed`, `frames`, `fps` and `effect` are optional.

## Testing

```bash
cd generator
npx playwright install chromium   # once
npm run test:extension
```

To use a browser binary that is already installed, set `CHROME_PATH` to its executable.

The test loads `new-extension` in Chromium and checks that:

- the popup lists every bundled pack and all thumbnails load
- applying a pack sets the cursor and pointer on a web page
- changing the size rescales images and hotspots
- favourite rotation works from the service worker
- the default-cursor button removes the custom cursor
- pressed images show while the mouse button is down
- click effects and trails draw, then clear
- animated packs cycle their frames
- the effects switch and reduced motion turn effects off
- storage from an older build is migrated without losing user-installed packs

Screenshots never include the real mouse cursor, so the test verifies animation and pressed states through computed styles. Check their appearance by hand in Chrome.

## Other folders

- `web-static/` and `website/` install packs into the extension through the messages described above. Each has its own README. Both hard-code an extension id that must match the id Chrome assigns to your build.
- `tool/` and `source-web-static/` collect pack data from custom-cursor.com. Artwork and character designs obtained that way belong to their owners; confirm you have the right to use them before distributing any. The packs bundled in `new-extension/` do not come from this path.
