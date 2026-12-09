// The create-your-cursor page runs on the website and inside the extension from
// the same files. The website's copies are the originals; this copies them into
// the extension. An extension cannot load code from a website, so it needs its
// own copies.
//
//   node src/sync-creator.js           copy
//   node src/sync-creator.js --check   exit 1 if any copy differs
//
// create.html is copied without what only the website has: the AI script and
// the site's stylesheet, header and footer.

import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const EXTENSION = resolve(ROOT, 'stuff/new-extension')
const SITE_ONLY = [
  '  <script src="create-ai.js"></script>\n',
  '  <link rel="stylesheet" href="site.css">\n',
  /  <header class="site-header">.*?<\/header>\n\n/s,
  /\n  <footer class="site-footer">.*?<\/footer>\n\n/s
]
const FILES = ['libs/cursor-maker.js', 'create.js', 'create.css', 'create.html']

export async function staleCopies() {
  const stale = []
  for (const file of FILES) {
    const original = await readFile(resolve(ROOT, file), 'utf8')
    const expected = file === 'create.html' ? SITE_ONLY.reduce((page, part) => page.replace(part, ''), original) : original
    const copy = await readFile(resolve(EXTENSION, file), 'utf8').catch(() => null)
    if (copy !== expected) stale.push({ file, expected })
  }
  return stale
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stale = await staleCopies()
  if (process.argv.includes('--check')) {
    for (const { file } of stale) console.error(`stuff/new-extension/${file} differs from ${file}`)
    process.exit(stale.length ? 1 : 0)
  }
  for (const { file, expected } of stale) await writeFile(resolve(EXTENSION, file), expected)
  console.log(stale.length ? `Updated ${stale.map(({ file }) => file).join(', ')}` : 'Extension copies are up to date')
}
