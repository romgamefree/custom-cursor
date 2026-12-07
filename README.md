# Cursor Library

This directory is a self-contained static website. Copy its contents into the root of the website repository. The site and Chrome extension both read `libs/collections.json`. Keep image URLs relative to the site root and put the PNGs under `cursors/`.

## Cloudflare Pages

Connect the website repository to Cloudflare Pages. Set the production branch to `main`, choose **None** for the framework, leave the build command empty, and set the output directory to `.`. Each push publishes the HTML, JSON, and PNG files directly.

## Connect the extension

Set `CURSOR_SITE_URL` in `new-extension/libs/library.js` to the published site URL with a trailing slash. Add the site hostname to `externally_connectable.matches` in the extension manifest to enable the site's **Add** button, and set `EXTENSION_ID` in `app.js` to the installed extension ID.

For local development, run `python3 -m http.server 8765 --bind 127.0.0.1 --directory web-static` from the parent repo. The extension points to that local URL until the production URL is configured.

To connect an unpacked extension without editing the website, copy its ID from `chrome://extensions` and open `http://127.0.0.1:8765/?extensionId=YOUR_ID` in the same Chrome profile.
