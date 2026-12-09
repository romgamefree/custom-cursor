# Custom Cursor

Chrome extension built with WXT and React. The popup has three independent choices, each on its own tab: a cursor, a trail and a click effect. Choosing one never changes the other two, and a trail or click effect also works with the browser's own cursor. The creator opens in its own tab for editing pictures and saving cursor packs.

Run these commands from this directory.

```sh
pnpm install
pnpm compile
pnpm build
```

Open `chrome://extensions`, enable Developer mode and use **Load unpacked** to select `.output/chrome-mv3`. For development with WXT, run `pnpm dev`.