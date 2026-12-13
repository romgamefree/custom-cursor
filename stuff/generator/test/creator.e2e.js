// End-to-end check of the create-your-cursor page in a real Chromium, both as
// the extension's own page and as the website page talking to the extension:
// a picture is uploaded, its background removed, the result fitted, given a
// click point, added to the extension, applied on a web page, listed in the
// popup, kept across a catalog sync, and removed again.
//
// Also writes preview/creator-*.png for review.
//
//   node test/creator.e2e.js            (CHROME_PATH=… to pick a browser binary)
//   CREATOR_AI=1 node test/creator.e2e.js   also runs the website's AI background
//                                           removal, which downloads its model

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { chromium } from 'playwright-core'
import { staleCopies } from '../src/sync-creator.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')
const EXTENSION = resolve(ROOT, 'stuff/new-extension')
const PREVIEW = resolve(HERE, '../preview')
const PAGE = '<!doctype html><title>Test page</title><style>html, body { height: 100%; margin: 0 } p { margin: 0; padding: 8px }</style><p id="text">Plain text</p><a id="link" href="#">A link</a> <button id="button">A button</button>'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' }

// --- test pictures ---------------------------------------------------------

const png = svg => Buffer.from(new Resvg(svg).render().asPng())

// 600×400 on a plain off-white background: a red arrow whose tip is the
// top-left corner of everything drawn, and a blue ring. The patch of background
// inside the ring cannot be reached from the picture's corners.
const BACKGROUND = '#f4f1ea'
const ARROW = { tip: [150, 60], inside: [180, 150], box: { x: 150, y: 60, width: 372, height: 280 } }
const RING = { centre: [440, 200] }
const arrowPicture = png(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">
  <rect width="600" height="400" fill="${BACKGROUND}"/>
  <path d="M150 60 L150 300 L210 245 L260 340 L300 320 L250 228 L330 228 Z" fill="#e23b4e"/>
  <circle cx="440" cy="200" r="70" fill="${BACKGROUND}" stroke="#2563eb" stroke-width="24"/>
</svg>`)

// Already cut out: a yellow star on a transparent background.
const starPicture = png(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300">
  <path d="M150 20 L186 110 L282 116 L208 178 L232 272 L150 220 L68 272 L92 178 L18 116 L114 110 Z" fill="#f5b301"/>
</svg>`)

// A picture no flood fill can cut out: the arrow on a busy striped background.
const busyPicture = png(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9bd3f7"/><stop offset="1" stop-color="#2f6f4e"/></linearGradient></defs>
  <rect width="480" height="480" fill="url(#sky)"/>
  ${Array.from({ length: 12 }, (_, index) => `<rect x="0" y="${index * 40}" width="480" height="14" fill="#ffffff" opacity="${0.08 + (index % 3) * 0.06}"/>`).join('')}
  <circle cx="240" cy="240" r="150" fill="#e23b4e" stroke="#7a1020" stroke-width="10"/>
  <circle cx="190" cy="200" r="22" fill="#fff"/><circle cx="290" cy="200" r="22" fill="#fff"/>
  <path d="M170 290 Q240 350 310 290" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/>
</svg>`)

const upload = (page, name, buffer) => page.setInputFiles('#file-input', { name, mimeType: 'image/png', buffer })

// --- servers and browser ---------------------------------------------------

// Serves the website (the repository root) the way Cloudflare Pages does.
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)
  if (path === '/test-page') return response.writeHead(200, { 'content-type': 'text/html' }).end(PAGE)
  const file = path === '/' ? 'index.html' : path.slice(1)
  if (!/^[\w./-]+$/.test(file) || file.includes('..') || file.startsWith('stuff/') || !TYPES[extname(file)]) return response.writeHead(404).end()
  const body = await readFile(join(ROOT, file)).catch(() => null)
  if (!body) return response.writeHead(404).end()
  response.writeHead(200, { 'content-type': TYPES[extname(file)] }).end(body)
})
await new Promise((done, reject) => server.once('error', reject).listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
const profile = await mkdtemp(join(tmpdir(), 'cursor-creator-'))
const context = await chromium.launchPersistentContext(profile, {
  headless: false,
  acceptDownloads: true,
  viewport: { width: 1180, height: 900 },
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--headless=new', `--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`]
})

// --- helpers ---------------------------------------------------------------

const alphaAt = (page, selector, [x, y]) => page.evaluate(([selector, x, y]) => {
  const canvas = document.querySelector(selector)
  return canvas.getContext('2d').getImageData(x, y, 1, 1).data[3]
}, [selector, x, y])

// The box holding everything visible on the stage, in 128px art pixels. The
// stage canvas is drawn larger than the art so that it stays sharp.
const artBox = page => page.evaluate(() => {
  const canvas = document.querySelector('#art-canvas')
  const side = canvas.width
  const { data } = canvas.getContext('2d').getImageData(0, 0, side, side)
  let left = side, top = side, right = -1, bottom = -1
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    if (data[(y * side + x) * 4 + 3] < 8) continue
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
  }
  const unit = side / 128
  return { left: Math.floor(left / unit), top: Math.floor(top / unit), right: Math.floor(right / unit), bottom: Math.floor(bottom / unit) }
})

// Where the pink click-point dot sits, in art pixels.
const markerAt = page => page.evaluate(() => {
  const marker = document.querySelector('#hotspot-marker')
  return marker.hidden ? null : [parseFloat(marker.style.left) / 2 - 0.5, parseFloat(marker.style.top) / 2 - 0.5]
})

// Waits until the page has redrawn after a change (it redraws once per frame).
const settled = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))

const near = (actual, expected, slack, message) => assert.ok(Math.abs(actual - expected) <= slack, `${message}: expected ${expected} ± ${slack}, got ${actual}`)

const decoded = (page, url) => page.evaluate(async url => {
  const image = new Image()
  image.src = url
  await image.decode()
  return { width: image.naturalWidth, height: image.naturalHeight }
}, url)

async function cursorOf(page, selector) {
  const value = await page.evaluate(selector => getComputedStyle(document.querySelector(selector)).cursor, selector)
  const match = value.match(/^image-set\(url\("(data:image\/png;base64,[^"]+)"\) 1dppx, url\("(data:image\/png;base64,[^"]+)"\) ([\d.]+)dppx\) (\d+) (\d+), (\w+)$/)
  return match ? { image: match[1], sharp: match[2], scale: Number(match[3]), x: Number(match[4]), y: Number(match[5]), fallback: match[6] } : { value: value.slice(0, 80) }
}

async function clickSource(page, [x, y]) {
  const scale = await page.evaluate(() => document.querySelector('#source-canvas').clientWidth / document.querySelector('#source-canvas').width)
  await page.locator('#source-canvas').click({ position: { x: x * scale, y: y * scale } })
  await settled(page)
}

try {
  await mkdir(PREVIEW, { recursive: true })
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker')
  const id = new URL(worker.url()).host
  const stored = keys => worker.evaluate(keys => chrome.storage.local.get(keys), keys)
  const mine = async () => (await stored('collection')).collection?.['my-cursors']?.items || []
  // The selected cursor, once it satisfies `ready` (it is written after an asynchronous resize).
  const selectedWhen = async ready => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const { selected } = await stored('selected')
      if (ready(selected)) return selected
      await new Promise(done => setTimeout(done, 50))
    }
    throw new Error('The selected cursor never reached the expected state')
  }

  // 0. The extension runs the same creator code as the website.
  assert.deepEqual((await staleCopies()).map(({ file }) => file), [], 'extension copies of the creator are stale: run npm run sync:creator')
  console.log('ok  extension and website share identical creator files')

  const site = await context.newPage()
  await site.goto(`${origin}/test-page`)

  // ------------------------------------------------------------ extension
  const creator = await context.newPage()
  const errors = []
  creator.on('pageerror', error => errors.push(error.message))
  await creator.goto(`chrome-extension://${id}/create.html`)
  await creator.waitForFunction(() => document.querySelector('#extension-state').dataset.state === 'ready')
  assert.equal(await creator.locator('#add-button').isDisabled(), true, 'nothing to add yet')
  assert.equal(await creator.locator('#ai-button').isHidden(), true, 'no AI inside the extension')
  assert.equal(await creator.locator('#ai-link').getAttribute('href'), 'https://custom-cursor-4tf.pages.dev/create.html')

  // 1. Upload: the plain background goes, enclosed patches stay until clicked.
  await upload(creator, 'red-arrow.png', arrowPicture)
  await creator.waitForSelector('#editor:not([hidden])')
  await settled(creator)
  assert.equal(await creator.locator('#name-input').inputValue(), 'red arrow', 'name taken from the file')
  assert.equal(await creator.locator('#plain-input').isChecked(), true, 'plain background removal switched on for an opaque picture')
  assert.equal(await alphaAt(creator, '#source-canvas', [5, 5]), 0, 'background erased')
  assert.equal(await alphaAt(creator, '#source-canvas', ARROW.inside), 255, 'subject kept')
  assert.equal(await alphaAt(creator, '#source-canvas', RING.centre), 255, 'enclosed background kept')
  await clickSource(creator, RING.centre)
  assert.equal(await alphaAt(creator, '#source-canvas', RING.centre), 0, 'clicked area erased')
  await creator.locator('#undo-button').click()
  await settled(creator)
  assert.equal(await alphaAt(creator, '#source-canvas', RING.centre), 255, 'undo restores it')
  await clickSource(creator, RING.centre)
  await creator.locator('#original-button').click()
  await settled(creator)
  assert.equal(await alphaAt(creator, '#source-canvas', [5, 5]), 255, 'original picture back')
  await creator.locator('#plain-input').check()
  await settled(creator)
  assert.equal(await alphaAt(creator, '#source-canvas', [5, 5]), 0)
  console.log('ok  upload removes the plain background; click erases an enclosed area; undo and original work')

  // 2. Fit: trimmed, scaled to the 128px canvas with a margin, centred.
  const fit = 118 / ARROW.box.width
  const expectedTop = (128 - ARROW.box.height * fit) / 2
  let box = await artBox(creator)
  near(box.left, 5, 1, 'left margin')
  near(box.right, 122, 1, 'right margin')
  near(box.top, expectedTop, 1.5, 'vertically centred (top)')
  near(box.bottom, 127 - expectedTop, 1.5, 'vertically centred (bottom)')
  // The stage is drawn from the picture at twice the art's size or more, not stretched from 128px:
  // the arrow's straight left edge is one pixel of blur wide, not several.
  assert.ok(await creator.evaluate(() => document.querySelector('#art-canvas').width) >= 256, 'stage drawn at its displayed size')
  const edgeBlur = await creator.evaluate(() => {
    const canvas = document.querySelector('#art-canvas')
    const y = Math.round(canvas.height * 0.4)
    const { data } = canvas.getContext('2d').getImageData(0, y, canvas.width, 1)
    let soft = 0
    for (let x = 0; x < canvas.width / 4; x++) if (data[x * 4 + 3] > 20 && data[x * 4 + 3] < 235) soft++
    return soft
  })
  assert.ok(edgeBlur <= 2, `stage picture is sharp (${edgeBlur} half-transparent pixels across an edge)`)
  // The automatic click point is the arrow's tip.
  let marker = await markerAt(creator)
  near(marker[0], 5, 2, 'auto click point x')
  near(marker[1], expectedTop, 2, 'auto click point y')
  const tip = marker

  await creator.locator('#outline-input').check()
  await settled(creator)
  const outlined = await artBox(creator)
  assert.ok(outlined.left >= 3 && outlined.right <= 124, `outline stays inside the canvas: ${JSON.stringify(outlined)}`)
  const whiteRim = await creator.evaluate(() => {
    const canvas = document.querySelector('#art-canvas')
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
    let count = 0
    for (let offset = 0; offset < data.length; offset += 4) if (data[offset + 3] > 200 && data[offset] > 240 && data[offset + 1] > 240 && data[offset + 2] > 240) count++
    return count
  })
  assert.ok(whiteRim > 200, `sticker outline drawn (${whiteRim} white pixels)`)
  await creator.screenshot({ path: join(PREVIEW, 'creator-extension-outline.png'), fullPage: true })
  await creator.locator('#outline-input').uncheck()

  await creator.locator('#zoom-input').fill('60')
  await settled(creator)
  box = await artBox(creator)
  near(box.right - box.left + 1, 118 * 0.6, 2, 'zoomed width')
  await creator.locator('#zoom-input').fill('100')
  await settled(creator)
  console.log('ok  picture is trimmed, fitted and centred; outline and zoom work; auto click point finds the tip')

  // 3. Click point and moving: a click on the stage sets it, a drag moves the picture and the point with it.
  const stage = await creator.locator('#stage').boundingBox()
  await creator.mouse.click(stage.x + 101, stage.y + 81)
  await settled(creator)
  assert.deepEqual(await markerAt(creator), [50, 40], 'click sets the click point')
  await creator.mouse.move(stage.x + 140, stage.y + 140)
  await creator.mouse.down()
  await creator.mouse.move(stage.x + 150, stage.y + 150, { steps: 3 })
  await creator.mouse.move(stage.x + 160, stage.y + 148, { steps: 3 })
  await creator.mouse.up()
  await settled(creator)
  assert.deepEqual(await markerAt(creator), [60, 44], 'click point follows the picture')
  box = await artBox(creator)
  near(box.left, 15, 1, 'picture moved right')
  await creator.locator('#center-button').click()
  await settled(creator)
  assert.deepEqual(await markerAt(creator), [50, 40], 'click point follows re-centring')
  await creator.locator('#auto-hotspot-button').click()
  await settled(creator)
  assert.deepEqual(await markerAt(creator), tip, 'auto click point restored')
  console.log('ok  click sets the click point; dragging moves the picture and its click point')

  // 4. Previews: real-size chips and a try-it area using the cursor.
  await creator.waitForFunction(() => document.querySelector('#chip-cursor-dark').src.startsWith('data:image/png'))
  assert.deepEqual(await decoded(creator, await creator.locator('#chip-cursor-light').getAttribute('src')), { width: 32, height: 32 })
  const tried = await cursorOf(creator, '#try-area')
  assert.deepEqual([tried.x, tried.y, tried.fallback], [Math.floor(tip[0] / 4), Math.floor(tip[1] / 4), 'auto'], 'try area uses the cursor')
  assert.deepEqual([tried.scale, await decoded(creator, tried.sharp)], [2, { width: 64, height: 64 }], 'try area has the high-density image')
  assert.match(await creator.locator('#chip-cursor-light').getAttribute('srcset'), / 1x, data:image\/png;base64,\S+ 2x$/, 'real-size preview has the high-density image')
  assert.equal((await cursorOf(creator, '#try-link')).fallback, 'pointer')
  await creator.screenshot({ path: join(PREVIEW, 'creator-extension.png'), fullPage: true })

  // 5. Add: stored whole, switched on, applied to web pages.
  await creator.locator('#add-button').click()
  await creator.waitForFunction(() => document.querySelector('#status').dataset.state === 'success')
  assert.deepEqual(await creator.locator('#mine-list li span').allTextContents(), ['red arrow'])
  const [pack] = await mine()
  assert.ok(pack.id.startsWith('user-') && pack.source === 'user' && pack.bundled === false)
  assert.deepEqual([pack.cursor.offsetX, pack.cursor.offsetY], tip, 'stored click point')
  assert.deepEqual(await decoded(creator, pack.cursor.path), { width: 128, height: 128 }, 'stored at 128px')
  assert.equal(pack.cursor.pressed, undefined, 'no pressed image stored')
  let { selected } = await stored('selected')
  assert.equal(selected.id, pack.id, 'new cursor switched on')
  assert.deepEqual(await decoded(creator, selected.cursor.pressed), { width: 32, height: 32 }, 'pressed image derived')
  assert.notEqual(selected.cursor.pressed, selected.cursor.path)
  await site.waitForSelector('#vanilla-custom-cursor', { state: 'attached' })
  const applied = await cursorOf(site, '#text')
  assert.deepEqual([applied.x, applied.y, applied.fallback], [Math.floor(tip[0] / 4), Math.floor(tip[1] / 4), 'auto'], 'cursor applied on a web page')
  assert.deepEqual(await decoded(site, applied.image), { width: 32, height: 32 })
  assert.deepEqual([applied.scale, await decoded(site, applied.sharp)], [2, { width: 64, height: 64 }], 'high-density screens get an image with twice the pixels')
  assert.deepEqual(await decoded(site, selected.cursor.sharp.pressed), { width: 64, height: 64 }, 'pressed image too')
  assert.equal((await cursorOf(site, '#link')).fallback, 'pointer')
  assert.ok(await site.evaluate(pressed => document.querySelector('#vanilla-custom-cursor').textContent.includes(pressed), selected.cursor.pressed), 'pressed image used while the mouse button is down')
  console.log('ok  Add stores the cursor, switches it on and applies it to a web page, with a derived pressed image')

  // 6. Popup: listed first, resizable, re-appliable; the + button opens the creator.
  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${id}/index.html`)
  await popup.waitForSelector('.cursor-card')
  assert.equal(await popup.locator('.collection-toggle span:first-child').first().textContent(), 'My cursors', 'own cursors come first')
  await popup.locator('#size-input').fill('64')
  await popup.waitForFunction(() => document.querySelector('#size-output').value === '64px')
  selected = await selectedWhen(value => value?.size === 64)
  assert.deepEqual(await decoded(popup, selected.cursor.pressed), { width: 64, height: 64 }, 'pressed image re-derived at the new size')
  assert.deepEqual(await decoded(popup, selected.cursor.path), { width: 64, height: 64 })
  assert.deepEqual([selected.cursor.sharp.scale, await decoded(popup, selected.cursor.sharp.path)], [2, { width: 128, height: 128 }], 'at 64px the high-density image is the full 128px art')
  await popup.locator('#size-input').fill('32')
  await popup.waitForFunction(() => document.querySelector('#size-output').value === '32px')
  await popup.locator('#clear-button').click()
  await site.waitForSelector('#vanilla-custom-cursor', { state: 'detached' })
  await popup.getByRole('button', { name: 'red arrow', exact: true }).click()
  await popup.waitForFunction(() => document.querySelector('#status').textContent.includes('Applied'))
  await site.waitForSelector('#vanilla-custom-cursor', { state: 'attached' })
  assert.equal((await stored('selected')).selected.id, pack.id)
  await popup.screenshot({ path: join(PREVIEW, 'creator-popup.png') })
  const [opened] = await Promise.all([context.waitForEvent('page'), popup.locator('#create-button').click()])
  assert.equal(opened.url(), `chrome-extension://${id}/create.html`, 'popup button opens the creator')
  await opened.close()
  console.log('ok  popup lists My cursors first, resizes and re-applies it, and opens the creator')

  // 7. A catalog sync keeps user-made cursors.
  await worker.evaluate(() => syncSiteCollections())
  assert.deepEqual((await mine()).map(item => item.id), [pack.id], 'kept across a catalog sync')
  console.log('ok  user-made cursor survives a catalog sync')

  // ------------------------------------------------------------- website
  const web = await context.newPage()
  web.on('pageerror', error => errors.push(error.message))
  await web.goto(`${origin}/create.html?extensionId=${id}`)
  await web.waitForFunction(() => document.querySelector('#extension-state').dataset.state === 'ready')
  assert.equal(await web.locator('#extension-state').textContent(), 'Extension connected')
  assert.equal(await web.locator('#ai-link').isHidden(), true)
  assert.equal(await web.locator('#ai-button').isVisible(), false, 'AI button waits for a picture')
  assert.deepEqual(await web.locator('#mine-list li span').allTextContents(), ['red arrow'], 'website lists what the extension holds')

  // 8. A cut-out picture is left alone; the pointer can have its own picture.
  await upload(web, 'yellow_star.png', starPicture)
  await web.waitForSelector('#editor:not([hidden])')
  await settled(web)
  assert.equal(await web.locator('#plain-input').isChecked(), false, 'already transparent: nothing removed')
  box = await artBox(web)
  near(box.left, 5, 1, 'star fitted')
  await web.getByRole('tab', { name: /Pointer/ }).click()
  assert.equal(await web.locator('#dropzone').isVisible(), true)
  assert.equal(await web.locator('#stage-hint').textContent(), 'The pointer uses the cursor picture.')
  await upload(web, 'red-arrow.png', arrowPicture)
  await web.waitForSelector('#editor:not([hidden])')
  await settled(web)
  assert.equal(await web.locator('#name-input').inputValue(), 'yellow star', 'pointer picture does not rename the cursor')
  await web.locator('#corner-input').selectOption('neon')
  await settled(web)
  const weight = await web.evaluate(async () => {
    const art = document.querySelector('#art-canvas')
    return JSON.stringify(await CursorMaker.pack({ name: 'x', cursor: { art, hotspot: [0, 0] }, pointer: { art, hotspot: [0, 0] } })).length
  })
  assert.ok(weight < 256 * 1024, `a cursor fits the size limit (${weight} bytes)`)
  const [download] = await Promise.all([web.waitForEvent('download'), web.locator('#download-button').click()])
  assert.equal(download.suggestedFilename(), 'yellow-star-pointer.png')
  await web.screenshot({ path: join(PREVIEW, 'creator-web.png'), fullPage: true })
  await web.locator('#add-button').click()
  await web.waitForFunction(() => document.querySelector('#status').dataset.state === 'success')
  const star = (await mine()).find(item => item.name === 'yellow star')
  assert.ok(star, 'website added the cursor to the extension')
  assert.notEqual(star.cursor.path, star.pointer.path, 'pointer has its own picture')
  assert.deepEqual([star.pointer.offsetX, star.pointer.offsetY], [8, 8], 'installed pointer uses the corner hotspot')
  assert.ok(star.cursor.offsetX !== 8 || star.cursor.offsetY !== 8, 'pointer corner leaves cursor hotspot intact')
  assert.equal((await stored('selected')).selected.id, star.id)
  assert.deepEqual(await web.locator('#mine-list li span').allTextContents(), ['red arrow', 'yellow star'])
  await site.waitForFunction(pressed => document.querySelector('#vanilla-custom-cursor')?.textContent.includes(pressed), (await stored('selected')).selected.pointer.pressed)
  console.log('ok  website page adds a cursor with its own pointer picture through the extension; download saves the open tab')

  // 9. Limits: only PNG data, bounded size, bounded count.
  const send = message => creator.evaluate(message => new Promise(done => chrome.runtime.sendMessage(message, done)), message)
  const install = changes => send({ action: 'install_pack', slug: 'my-cursors', category: { id: 'user', slug: 'my-cursors', name: 'My cursors' }, pack: { ...star, ...changes } })
  assert.match((await install({ id: 'user-remote', cursor: { ...star.cursor, path: 'https://example.com/a.png' } })).error, /PNG images only/)
  assert.match((await install({ id: 'user-svg', image: 'data:image/svg+xml;base64,PHN2Zy8+' })).error, /PNG images only/)
  assert.match((await install({ id: 'user-big', note: 'x'.repeat(500 * 1024) })).error, /too large/)
  assert.match((await install({ id: 'user-nameless', name: ' ' })).error, /name/)
  for (let index = 2; index < 30; index++) assert.equal((await install({ id: `user-fill-${index}` })).error, undefined)
  assert.equal((await mine()).length, 30)
  assert.match((await install({ id: 'user-one-too-many' })).error, /30 cursors/)
  assert.equal((await install({ id: 'user-fill-2', name: 'Renamed' })).error, undefined, 'replacing an existing cursor is still allowed at the cap')
  for (let index = 2; index < 30; index++) await send({ action: 'remove_pack', slug: 'my-cursors', id: `user-fill-${index}` })
  assert.equal((await mine()).length, 2)
  // A content script (any web page) cannot use the extension's internal channel to add cursors.
  const before = (await mine()).length
  const fromPage = await worker.evaluate(async ([url, pack]) => {
    const [tab] = await chrome.tabs.query({ url })
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [pack],
      func: pack => Promise.race([
        chrome.runtime.sendMessage({ action: 'install_pack', slug: 'my-cursors', category: { id: 'user', slug: 'my-cursors', name: 'My cursors' }, pack }).then(reply => reply ?? 'ignored', () => 'ignored'),
        new Promise(done => setTimeout(done, 1000, 'ignored'))
      ])
    })
    return result
  }, [`${origin}/test-page`, { ...star, id: 'user-from-a-page' }])
  assert.equal(fromPage, 'ignored', 'install_pack from a content script is not answered')
  assert.equal((await mine()).length, before, 'and adds nothing')
  console.log('ok  user-made cursors must be PNG data, under 256 KB each, and at most 30; web pages cannot add them through a content script')

  // 10. Remove: gone from the extension, and switched off if it was on.
  await web.getByRole('button', { name: 'Remove yellow star' }).click()
  await web.waitForFunction(() => document.querySelectorAll('#mine-list li').length === 1)
  assert.equal((await stored('selected')).selected, null, 'removed cursor switched off')
  await site.waitForSelector('#vanilla-custom-cursor', { state: 'detached' })
  await creator.reload()
  await creator.getByRole('button', { name: 'Remove red arrow' }).click()
  await creator.waitForFunction(() => !document.querySelector('#mine-empty').hidden)
  const after = await stored(['collection', 'removedPacks'])
  assert.equal(after.collection['my-cursors'], undefined, 'empty collection dropped')
  assert.deepEqual((after.removedPacks || []).filter(key => key.startsWith('my-cursors/')), [], 'no tombstones for user-made cursors')
  console.log('ok  Remove works from both pages and switches a removed cursor off')

  // 11. Without the extension the page still works as a PNG maker.
  const alone = await context.newPage()
  await alone.goto(`${origin}/create.html?extensionId=${'a'.repeat(32)}`)
  await alone.waitForFunction(() => document.querySelector('#extension-state').dataset.state === 'error')
  await upload(alone, 'star.png', starPicture)
  await alone.waitForSelector('#editor:not([hidden])')
  await settled(alone)
  assert.equal(await alone.locator('#add-button').isDisabled(), true)
  assert.equal(await alone.locator('#download-button').isDisabled(), false)
  const corner = alone.locator('#corner-input')
  const stageImage = () => alone.locator('#art-canvas').evaluate(canvas => canvas.toDataURL())
  const noCorner = await artBox(alone)
  const samples = new Set()
  for (const style of ['bracket', 'triangle', 'pixel', 'neon', 'tab']) {
    await corner.selectOption(style)
    await settled(alone)
    assert.deepEqual(await markerAt(alone), [8, 8], `${style} uses the top-left tip`)
    assert.equal(await alphaAt(alone, '#art-canvas', [16, 16]), 255)
    samples.add(await stageImage())
  }
  assert.equal(samples.size, 5, 'each corner draws a distinct image')
  await corner.selectOption('none')
  await settled(alone)
  assert.deepEqual(await artBox(alone), noCorner, 'removing the corner restores the original picture bounds')
  assert.equal(await alphaAt(alone, '#art-canvas', [16, 16]), 0, 'removing the corner clears the tip')
  await alone.close()
  console.log('ok  without the extension: Add is disabled, Download works')

  // 12. A file that is not a picture is refused with a message.
  await creator.locator('#file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not really a png') })
  await creator.waitForFunction(() => document.querySelector('#status').dataset.state === 'error')
  assert.match(await creator.locator('#status').textContent(), /could not read/)
  console.log('ok  an unreadable picture is refused')

  // 13. The library page links to the creator.
  const home = await context.newPage()
  await home.goto(`${origin}/`)
  assert.equal(await home.locator('.create-link').getAttribute('href'), './create.html')
  await home.screenshot({ path: join(PREVIEW, 'creator-site-link.png') })
  await home.close()
  console.log('ok  library page links to the creator')

  // 14. Optional: the website's AI background removal on a picture no flood fill can cut out.
  if (process.env.CREATOR_AI) {
    await web.reload()
    await web.waitForFunction(() => document.querySelector('#extension-state').dataset.state === 'ready')
    await upload(web, 'face.png', busyPicture)
    await web.waitForSelector('#editor:not([hidden])')
    await settled(web)
    await web.locator('#original-button').click()
    await settled(web)
    const started = Date.now()
    await web.locator('#ai-button').click()
    await web.waitForFunction(() => ['success', 'error'].includes(document.querySelector('#status').dataset.state), null, { timeout: 180000 })
    assert.equal(await web.locator('#status').textContent(), 'Background removed.')
    await settled(web)
    assert.ok(await alphaAt(web, '#source-canvas', [6, 6]) < 40, 'AI erased the background')
    assert.ok(await alphaAt(web, '#source-canvas', [240, 120]) > 215, 'AI kept the subject')
    await web.screenshot({ path: join(PREVIEW, 'creator-web-ai.png'), fullPage: true })
    console.log(`ok  AI background removal cuts out a picture on a busy background (${((Date.now() - started) / 1000).toFixed(1)}s including model download)`)
  } else {
    console.log('--  AI background removal not run (set CREATOR_AI=1; it downloads the model)')
  }

  assert.deepEqual(errors, [], 'no script errors on the creator pages')
  console.log('\nAll creator checks passed')
} finally {
  await context.close()
  server.close()
  await rm(profile, { recursive: true, force: true })
}
