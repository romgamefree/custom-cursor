// End-to-end check of new-extension in a real Chromium: bundled packs load in
// the popup, applying one changes the cursor on a web page, resizing and
// rotation keep working, pressed states, click/trail effects and frame
// animation behave (and switch off), and stale stores are migrated.
//
// Also writes preview/effects.png: every effect caught mid-flight, for review.
//
//   node test/extension.e2e.js          (CHROME_PATH=… to pick a browser binary)

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const HERE = dirname(fileURLToPath(import.meta.url))
const EXTENSION = resolve(HERE, '../../new-extension')
const PREVIEW = resolve(HERE, '../preview')
const PAGE = '<!doctype html><title>Test page</title><style>html, body { height: 100%; margin: 0 } p { margin: 0; padding: 8px }</style><p id="text">Plain text</p><a id="link" href="#">A link</a> <button id="button">A button</button>'

const WEB_ROOT = resolve(HERE, '../../web-static')
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname
  if (path === '/') return response.writeHead(200, { 'content-type': 'text/html' }).end(PAGE)
  if (path !== '/libs/collections.json' && !/^\/cursors\/(?:[a-z0-9-]+\/){2}[a-z0-9-]+\.png$/.test(path)) {
    return response.writeHead(404).end()
  }
  try {
    const file = await readFile(join(WEB_ROOT, path.slice(1)))
    response.writeHead(200, { 'content-type': path.endsWith('.png') ? 'image/png' : 'application/json' }).end(file)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise((done, reject) => server.once('error', reject).listen(8765, '127.0.0.1', done))
const profile = await mkdtemp(join(tmpdir(), 'cursor-e2e-'))
const context = await chromium.launchPersistentContext(profile, {
  headless: false,
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--headless=new', `--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`]
})

// Reads the cursor a page element ends up with: the image size and hotspot.
async function cursorOf(page, selector) {
  return page.evaluate(async selector => {
    const value = getComputedStyle(document.querySelector(selector)).cursor
    // A cursor is a pair of images: this reads the standard one. The second, sharper one is for high-density screens.
    const match = value.match(/^(?:image-set\()?url\("(data:image\/png;base64,[^"]+)"\)(?: 1dppx, url\("[^"]+"\) [\d.]+dppx\))? (\d+) (\d+), (\w+)$/)
    if (!match) return { value: value.slice(0, 80) }
    const image = new Image()
    image.src = match[1]
    await image.decode()
    return { width: image.naturalWidth, height: image.naturalHeight, x: Number(match[2]), y: Number(match[3]), fallback: match[4] }
  }, selector)
}

const cursorImage = (page, selector) => page.evaluate(selector => getComputedStyle(document.querySelector(selector)).cursor.match(/^(?:image-set\()?url\("([^"]+)"\)/)?.[1], selector)

// How much the effects canvas is showing: -1 when there is no canvas at all.
const paintedPixels = page => page.evaluate(() => {
  const canvas = document.querySelector('html > canvas')
  if (!canvas) return -1
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  let count = 0
  for (let index = 3; index < data.length; index += 4) if (data[index]) count++
  return count
})

// Distinct cursor images the page goes through while the pointer rests on it.
async function framesSeen(page, selector = 'body') {
  const seen = new Set()
  for (let sample = 0; sample < 12; sample++) {
    seen.add(await cursorImage(page, selector))
    await page.waitForTimeout(70)
  }
  return seen.size
}

async function sweep(page, from, to, steps = 14) {
  for (let step = 0; step <= steps; step++) {
    const t = step / steps
    await page.mouse.move(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 30)
    await page.waitForTimeout(8)
  }
}

const scaled = (asset, size, fallback) => ({
  width: size,
  height: size,
  x: Math.floor(asset.offsetX / (128 / size)),
  y: Math.floor(asset.offsetY / (128 / size)),
  fallback
})

try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker')
  const id = new URL(worker.url()).host
  const library = await worker.evaluate(() => fetch(new URL('libs/collections.json', CURSOR_SITE_URL)).then(response => response.json()))
  const packs = Object.values(library).flatMap(group => group.items)
  const sunset = packs.find(pack => pack.id === 'gen-gradient-sunset')

  const site = await context.newPage()
  await site.goto(`http://127.0.0.1:${server.address().port}/`)
  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${id}/index.html`)

  // 1. Every bundled pack is listed and its thumbnail loads from the site.
  await popup.waitForSelector('.cursor-card')
  assert.equal(await popup.locator('.collection-section').count(), Object.keys(library).length, 'collections shown')
  assert.equal(await popup.locator('.cursor-card').count(), packs.length, 'packs shown')
  const titles = () => popup.locator('.collection-toggle span:first-child').allTextContents()
  assert.deepEqual(await titles(), Object.values(library).map(group => group.name), 'catalog order')
  await popup.reload()
  await popup.waitForSelector('.cursor-card')
  assert.deepEqual(await titles(), Object.values(library).map(group => group.name), 'catalog order after reopening')
  const broken = await popup.evaluate(async () => {
    const images = [...document.images]
    await Promise.all(images.map(image => { image.loading = 'eager'; return image.decode().catch(() => undefined) }))
    return images.filter(image => !image.naturalWidth).map(image => image.alt)
  })
  assert.deepEqual(broken, [], 'thumbnails load')
  console.log(`ok  popup lists ${packs.length} packs in ${Object.keys(library).length} collections, all thumbnails load`)

  // 2. Applying a pack changes the cursor on an ordinary web page.
  await popup.getByRole('button', { name: 'Sunset', exact: true }).click()
  await popup.waitForFunction(() => document.querySelector('#status').textContent.includes('Applied'))
  await site.waitForSelector('#vanilla-custom-cursor', { state: 'attached' })
  assert.deepEqual(await cursorOf(site, '#text'), scaled(sunset.cursor, 32, 'auto'))
  assert.deepEqual(await cursorOf(site, '#link'), scaled(sunset.pointer, 32, 'pointer'))
  assert.equal((await cursorOf(site, '#button')).fallback, 'pointer')
  console.log('ok  applying a pack sets cursor and pointer on a web page at 32px')

  // 3. The size slider re-renders the selected pack.
  await popup.locator('#size-input').fill('64')
  await popup.waitForFunction(() => document.querySelector('#size-output').value === '64px')
  const bigger = scaled(sunset.pointer, 64, 'pointer')
  await site.waitForFunction(hotspot => getComputedStyle(document.querySelector('#link')).cursor.includes(hotspot), ` ${bigger.x} ${bigger.y},`)
  assert.deepEqual(await cursorOf(site, '#link'), bigger)
  console.log('ok  resizing to 64px rescales image and hotspot')

  // 4. Rotation (service worker, no DOM) produces a usable pack too.
  await worker.evaluate(() => chrome.storage.local.set({ favorites: ['gen-gradient-sunset', 'gen-objects-knight'] }))
  await worker.evaluate(() => rotateCursor())
  const rotated = await worker.evaluate(() => chrome.storage.local.get('selected'))
  assert.equal(rotated.selected.id, 'gen-objects-knight')
  assert.match(rotated.selected.cursor.path, /^data:image\/png;base64,/)
  await site.waitForFunction(path => document.querySelector('#vanilla-custom-cursor')?.textContent.includes(path), rotated.selected.cursor.path)
  assert.equal((await cursorOf(site, '#text')).width, 64)
  console.log('ok  rotation in the service worker applies the next favourite')

  // 5. Clearing restores the page's own cursor.
  await popup.locator('#clear-button').click()
  await site.waitForSelector('#vanilla-custom-cursor', { state: 'detached' })
  assert.equal(await site.evaluate(() => getComputedStyle(document.body).cursor), 'auto')
  console.log('ok  default-cursor button removes the custom cursor')

  const choose = async name => {
    await popup.getByRole('button', { name, exact: true }).click()
    await popup.waitForFunction(name => document.querySelector('#status').textContent.includes(name), name)
    const { selected } = await worker.evaluate(() => chrome.storage.local.get('selected'))
    await site.waitForFunction(path => document.querySelector('#vanilla-custom-cursor')?.textContent.includes(path), selected.cursor.path)
    return selected
  }
  const setEffects = async on => {
    await popup.locator('#effects-input').setChecked(on)
    await popup.waitForFunction(on => document.querySelector('#status').textContent === (on ? 'Effects on' : 'Effects off'), on)
    await site.waitForTimeout(150)
  }
  const rest = { x: 200, y: 260 }
  await popup.locator('#size-input').fill('32')
  await site.bringToFront()

  // 6. Holding the button shows the pressed image, on plain content and on links.
  const sunsetNow = await choose('Sunset')
  await site.mouse.move(20, 16)
  await site.mouse.down()
  assert.equal(await cursorImage(site, '#text'), sunsetNow.cursor.pressed)
  await site.mouse.up()
  assert.equal(await cursorImage(site, '#text'), sunsetNow.cursor.path)
  const link = await site.locator('#link').boundingBox()
  await site.mouse.move(link.x + 5, link.y + 5)
  await site.mouse.down()
  assert.equal(await cursorImage(site, '#link'), sunsetNow.pointer.pressed)
  await site.mouse.up()
  console.log('ok  pressed images show while the mouse button is down')

  // 7. Clicks and movement draw on the overlay, which empties itself afterwards.
  await site.waitForTimeout(1200)
  await site.mouse.move(rest.x, rest.y)
  await site.mouse.down()
  await site.mouse.up()
  await site.waitForTimeout(120)
  assert.ok(await paintedPixels(site) > 0, 'click effect draws')
  await site.waitForTimeout(1200)
  assert.equal(await paintedPixels(site), 0, 'overlay is empty once the effect ends')
  await sweep(site, { x: 60, y: 300 }, { x: 300, y: 180 })
  assert.ok(await paintedPixels(site) > 0, 'trail draws')
  console.log('ok  click burst and movement trail draw, then clear')

  // 8. Animated packs cycle their frames while the pointer is over the page.
  const liftoff = await choose('Liftoff')
  assert.equal(liftoff.cursor.frames.length, 3)
  await site.mouse.move(rest.x + 4, rest.y)
  assert.equal(await framesSeen(site), 4, 'rocket cycles 4 frames')
  assert.equal(await framesSeen(site, '#link'), 1, 'its pointer has no frames')
  await choose('Neon Cyan')
  await site.mouse.move(rest.x, rest.y)
  assert.equal(await framesSeen(site), 3, 'neon cycles 3 distinct images')
  assert.equal(await framesSeen(site, '#link'), 3, 'and so does its pointer')
  console.log('ok  animated packs swap cursor frames on a timer')

  // 9. The popup switch turns all of it off…
  await setEffects(false)
  await site.mouse.move(rest.x + 2, rest.y)
  await site.mouse.down()
  assert.equal(await cursorImage(site, 'body'), (await worker.evaluate(() => chrome.storage.local.get('selected'))).selected.cursor.path, 'no pressed image')
  await site.mouse.up()
  assert.equal(await paintedPixels(site), -1, 'no overlay')
  assert.equal(await framesSeen(site), 1, 'no frame animation')
  // …and reduced motion keeps only the pressed image.
  await setEffects(true)
  await site.emulateMedia({ reducedMotion: 'reduce' })
  await site.waitForTimeout(200)
  await site.mouse.move(rest.x, rest.y)
  await site.mouse.down()
  assert.match(await cursorImage(site, 'body'), /^data:image\/png/)
  assert.notEqual(await cursorImage(site, 'body'), (await worker.evaluate(() => chrome.storage.local.get('selected'))).selected.cursor.path, 'pressed image still shows')
  await site.mouse.up()
  assert.equal(await paintedPixels(site), -1, 'no overlay under reduced motion')
  assert.equal(await framesSeen(site), 1, 'no frame animation under reduced motion')
  await site.emulateMedia({ reducedMotion: 'no-preference' })
  await site.waitForTimeout(200)
  console.log('ok  the effects switch and reduced motion turn effects off')

  // Review sheet: each effect photographed mid-flight, with the cursor image
  // drawn in (screenshots never include the real cursor).
  const shots = []
  for (const [name, dark] of [['Cherry', false], ['Sunset', false], ['Neon Cyan', true], ['Neon Magenta', false], ['Pixel Ruby', false], ['Pixel Gold', true], ['Stargazer Wand', true], ['Liftoff', false], ['Knight', false], ['Bright Idea', true], ['Cupid', false], ['Air Mail', false]]) {
    const pack = await choose(name)
    await site.evaluate(dark => { document.documentElement.style.background = dark ? '#12151d' : '#ffffff' }, dark)
    const capture = async (label, at) => {
      await site.evaluate(([path, x, y]) => {
        const image = document.querySelector('#fake-cursor') || document.documentElement.appendChild(Object.assign(new Image(), { id: 'fake-cursor' }))
        image.src = path
        image.style.cssText = `position: fixed; left: ${x}px; top: ${y}px; pointer-events: none;`
      }, [pack.cursor.path, at.x - pack.cursor.offsetSizeX, at.y - pack.cursor.offsetSizeY])
      shots.push({ label: `${name} · ${label}`, dark, image: (await site.screenshot({ clip: { x: 20, y: 110, width: 300, height: 200 } })).toString('base64') })
    }
    await site.waitForTimeout(950)
    await sweep(site, { x: 60, y: 280 }, { x: 250, y: 190 })
    await capture('trail', { x: 250, y: 190 })
    await site.waitForTimeout(950)
    await site.mouse.down()
    await site.mouse.up()
    await site.waitForTimeout(150)
    await capture('click', { x: 250, y: 190 })
  }
  await site.evaluate(() => { document.querySelector('#fake-cursor')?.remove(); document.documentElement.style.background = '' })
  const sheet = await context.newPage()
  await sheet.setViewportSize({ width: 1240, height: 800 })
  await sheet.setContent(`<body style="margin:12px;font:12px Helvetica,Arial,sans-serif;color:#3b4252;display:grid;grid-template-columns:repeat(4,300px);gap:6px 8px">${shots.map(shot => `<figure style="margin:0"><img src="data:image/png;base64,${shot.image}" style="display:block;border:1px solid #e3e7ee;border-radius:6px"><figcaption style="padding:2px 0 6px">${shot.label}</figcaption></figure>`).join('')}</body>`)
  await mkdir(PREVIEW, { recursive: true })
  await sheet.screenshot({ path: join(PREVIEW, 'effects.png'), fullPage: true })
  await sheet.close()

  // 10. A store seeded by the old build is migrated; user-installed packs survive.
  const migrated = await worker.evaluate(async dataUrl => {
    await chrome.storage.local.remove('catalogUrl')
    await chrome.storage.local.set({ collection: {
      cursors: { id: 1, name: 'Starter', slug: 'cursors', items: [{ id: 2, name: 'Old seed', cursor: { path: 'https://cdn.example.com/a.png' }, pointer: { path: 'https://cdn.example.com/b.png' } }] },
      mine: { id: 'mine', name: 'Mine', slug: 'mine', items: [{ id: 'u1', name: 'Installed from web', cursor: { path: dataUrl }, pointer: { path: dataUrl } }] }
    } })
    return syncSiteCollections()
  }, rotated.selected.cursor.path)
  assert.deepEqual(Object.keys(migrated).sort(), [...Object.keys(library), 'mine'].sort())
  assert.equal(migrated.mine.items[0].id, 'u1')
  const again = await worker.evaluate(async () => {
    const { collection } = await chrome.storage.local.get('collection')
    collection.solid.items.push({ id: 'u2', name: 'Added later', cursor: { path: 'data:,' }, pointer: { path: 'data:,' } })
    await chrome.storage.local.set({ collection, catalogUrl: 'stale' })
    return syncSiteCollections()
  })
  assert.equal(again.solid.items.length, library.solid.items.length + 1, 'user pack kept inside a bundled collection')
  assert.equal(again.solid.items.at(-1).id, 'u2')
  console.log('ok  old seed data is dropped, bundled packs refreshed, user packs kept')

  // Back to a fresh install for the popup screenshot.
  await worker.evaluate(async () => {
    await chrome.storage.local.clear()
    await syncSiteCollections()
  })
  await popup.bringToFront()
  await popup.setViewportSize({ width: 340, height: 600 })
  await popup.reload()
  await popup.waitForSelector('.cursor-card')
  await popup.screenshot({ path: join(PREVIEW, 'popup.png'), fullPage: true })
  console.log('\nAll checks passed. Review images → preview/effects.png, preview/popup.png')
} finally {
  await context.close()
  server.close()
  await rm(profile, { recursive: true, force: true })
}
