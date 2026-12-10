# Custom Cursor

Chrome extension built with WXT and React. The popup keeps the compact layout of the first extension: a search box, a settings panel and collapsible groups of thumbnails. Its three tabs, **Cursors**, **Trails** and **Click effects**, swap what the panel and the groups show. The three are independent choices: choosing one never changes the other two, and a trail or click effect also works with the browser's own cursor. The power button switches everything off and restores the defaults.

Trails and click effects come from the website's catalogs, `libs/trails.json` and `libs/click-effects.json`, the way cursors come from `libs/collections.json`. The copies in `public/libs` are used when the site cannot be reached. The website's trail and click effect pages remove effects from the tabs and add them back. The creator opens in its own tab for editing pictures and saving cursor packs.

Run these commands from this directory.

```sh
pnpm install
pnpm compile
pnpm build
```

Open `chrome://extensions`, enable Developer mode and use **Load unpacked** to select `.output/chrome-mv3`. For development with WXT, run `pnpm dev`.