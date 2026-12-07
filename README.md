# Cursor Library

This directory is a self-contained static website. Copy its contents into the root of the website repository. The site and Chrome extension both read `libs/collections.json`. Keep image URLs relative to the site root and put the PNGs under `cursors/`.

## Cloudflare Pages

Connect the website repository to Cloudflare Pages. Set the production branch to `main`, choose **None** for the framework, leave the build command empty, and set the output directory to `.`. Each push publishes the HTML, JSON, and PNG files directly.

## Connect the extension

Load `stuff/new-extension` as an unpacked extension. It reads the catalog and images from [the deployed Cloudflare Pages site](https://custom-cursor-4tf.pages.dev/). The bundled catalog is available as a fallback and resolves image paths to the same site.

For **Add**, deploy the updated `app.js` to the website, reload the unpacked extension, then refresh the web page. The website reads the ID announced by the extension.
