# Cursor Library

This directory is a self-contained static website. Copy its contents into the root of the website repository. The site and Chrome extension both read `libs/collections.json`. Keep image URLs relative to the site root and put the PNGs under `cursors/`.

## Cloudflare Pages

Connect the website repository to Cloudflare Pages. Set the production branch to `main`, choose **None** for the framework, leave the build command empty, and set the output directory to `.`. Each push publishes the HTML, JSON, and PNG files directly.

## Connect the extension

Load `stuff/new-extension` as an unpacked extension. It reads the catalog and images from [the deployed Cloudflare Pages site](https://custom-cursor-4tf.pages.dev/). The bundled catalog is available as a fallback and resolves image paths to the same site.

For **Add**, deploy the updated `app.js` to the website, reload the unpacked extension, then refresh the web page. The website reads the ID announced by the extension.

## Trails and click effects

`trail.html` and `click-effect.html` are the libraries for the two effects, laid out like the cursor library. They need the `stuff/custom-cursor-2` extension, where the cursor, the trail and the click effect are separate choices.

| File | Role |
| --- | --- |
| `libs/trails.json`, `libs/click-effects.json` | The two catalogs: groups of effects, in the shape of `libs/collections.json` |
| `trail.html`, `click-effect.html`, `effects.js` | The pages. One script serves both; `<body data-kind>` says which catalog |
| `extension.js` | How every library page reaches the extension |

The extension reads both catalogs from this site, so an effect published here appears in its **Trails** or **Click effects** tab without a new release. **Remove** hides an effect from the extension and **Add** brings it back; a page only ever sends the effect's ID, and the extension takes the definition from the catalog. The catalogs are written by `npm run generate:effects` in `stuff/generator`. An effect must use a kind of trail or click the extension already knows how to draw; a new kind needs a new release.

## Create your cursor

`create.html` turns a picture into a cursor: upload, remove the background, fit it to the 128×128 canvas, set the click point, then **Add to extension**. The picture is processed in the browser and never uploaded. The same page ships inside the extension (the **+** button in the popup opens it), so it also works offline.

| File | Role |
| --- | --- |
| `libs/cursor-maker.js` | Image processing: plain-background removal, trim and fit, sticker outline, click point, pack building |
| `create.html`, `create.css`, `create.js` | The page |
| `create-ai.js` | AI background removal. Website only |

The website's files are the originals. The extension cannot load code from a website, so it keeps copies in `stuff/new-extension`. After editing any of them, run `npm run sync:creator` in `stuff/generator`; `npm run test:creator` fails when the copies differ.

Cursors made here are stored in the extension as the `my-cursors` collection, with their images inlined as PNG data. The extension accepts at most 30 of them, 256 KB each, and derives the pressed image itself.

When a cursor is switched on, the extension resizes its 128px art to the chosen size and also keeps a version with up to twice the pixels, which high-density (Retina) screens use. This applies to every pack, not only user-made ones. The service worker does this work, so a cursor is applied even if the popup closes first. Each picture is downloaded once, all of them at the same time, and kept for later: choosing a cursor again or changing its size needs no network, and a cursor used before can be applied offline.

AI background removal runs [U²-Netp](https://github.com/xuebinqin/U-2-Net) (Apache-2.0) on [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT) in the browser. Both are downloaded on first use, about 20 MB, from the pinned jsDelivr and Hugging Face addresses at the top of `create-ai.js`. Chrome does not allow an extension to run downloaded code, so the extension's page links to the website for this step.
