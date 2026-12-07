// Renders every pack in the catalog to PNG and writes the collections file the
// extension bundles.
//
//   node src/index.js [--out ../new-extension] [--no-preview]
//
// Output, inside --out:
//   cursors/<collection>/<pack>/cursor.png, pointer.png   128×128
//                               <part>-pressed.png        shown while the button is down
//                               <part>-<n>.png            extra animation frames, if any
//                               pack.png                  thumbnail
//   libs/collections.json                                 paths relative to --out
// Contact sheets for review go to generator/preview/.

import { existsSync } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { SIZE, draw, svg } from './art.js'
import { collections } from './catalog.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const MARKER = '.generated'
const PRESSED_SCALE = 0.88
const DEFAULT_FPS = 6

function option(name, fallback) {
  const index = process.argv.indexOf(name)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback
}

// Scanning system fonts takes about a second per call, so only the contact
// sheets (the one place with text) ask for it.
function rasterize(markup, width, withText = false) {
  const image = new Resvg(markup, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: withText } }).render()
  return { png: image.asPng(), pixels: image.pixels, width: image.width, height: image.height }
}

// Finds the click point on the rendered image and checks the drawing is usable:
// the hotspot must sit on the drawing, and nothing solid may touch the edge
// (that would mean the drawing is cut off).
function inspect(image, hotspot, label) {
  const alpha = (x, y) => image.pixels[(y * SIZE + x) * 4 + 3]
  const solid = (x, y) => alpha(x, y) >= 128
  let point = hotspot

  if (hotspot === 'diagonal') {
    point = undefined
    for (let step = 0; step < SIZE && !point; step++) if (solid(step, step)) point = [step + 1, step + 1]
  } else if (hotspot === 'top') {
    point = undefined
    for (let y = 0; y < SIZE && !point; y++) {
      const row = []
      for (let x = 0; x < SIZE; x++) if (solid(x, y)) row.push(x)
      if (row.length) point = [Math.round((row[0] + row.at(-1)) / 2), y + 1]
    }
  }

  const problems = []
  if (!point) problems.push('no hotspot found')
  else if (!solid(...point)) problems.push(`hotspot ${point} is not on the drawing`)
  for (let i = 0; i < SIZE; i++) {
    if ([alpha(i, 0), alpha(i, SIZE - 1), alpha(0, i), alpha(SIZE - 1, i)].some(value => value > 200)) {
      problems.push('drawing touches the canvas edge')
      break
    }
  }
  if (problems.length) throw new Error(`${label}: ${problems.join('; ')}`)
  return point
}

// A variant is the base figure with the art's and the style's overrides for
// that state merged in; an art variant may patch the style as well.
function variant(figure, pick) {
  const art = pick(figure.art) || figure.art
  return { art, style: { ...(pick(figure.style) || figure.style), ...art.style } }
}

const frameCount = figure => Math.max(figure.art.frames?.length || 0, figure.style.frames?.length || 0)
const frameRate = figure => figure.art.fps || figure.style.fps || DEFAULT_FPS

// Everything one cursor or pointer can look like. The pressed state shrinks
// towards the hotspot so the click point stays where it is.
function states(figure, id) {
  const base = draw(figure.art, figure.style, id)
  const frames = Array.from({ length: frameCount(figure) }, (_, index) => {
    const frame = variant(figure, source => source.frames?.[index])
    return draw(frame.art, frame.style, `${id}f${index}`)
  })
  const pressed = ([x, y]) => {
    const down = variant(figure, source => source.pressed)
    return `<g transform="translate(${x} ${y}) scale(${PRESSED_SCALE}) translate(${-x} ${-y})">${draw(down.art, down.style, `${id}p`)}</g>`
  }
  return { base, frames, pressed }
}

function thumbnail(pack, id) {
  return svg(
    `<g transform="translate(52 52) scale(.59)">${draw(pack.pointer.art, pack.pointer.style, `${id}-p`)}</g>` +
    `<g transform="scale(.62)">${draw(pack.cursor.art, pack.cursor.style, `${id}-c`)}</g>`
  )
}

// One sheet per collection. Per pack: cursor and pointer on a light and a dark
// page with the hotspot in magenta, then the 32px size people actually use —
// thumbnail, cursor, pointer, both pressed states and the first animation frames.
function contactSheet(collection, built) {
  const columns = 6
  const cell = { width: 152, height: 248 }
  const rows = Math.ceil(built.length / columns)
  const width = columns * cell.width + 16
  const height = rows * cell.height + 56
  const inner = markup => markup.replace(/^<svg[^>]*>|<\/svg>$/g, '')
  const place = (markup, x, y, size) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 ${SIZE} ${SIZE}">${markup}</svg>`
  const mark = ([hx, hy], x, y) => `<circle cx="${x + hx / 2}" cy="${y + hy / 2}" r="2.2" fill="#ff00c8" stroke="#fff" stroke-width=".8"/>`
  const caption = (text, x, y) => `<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="8" fill="#8b93a5">${text}</text>`

  const cells = built.map(({ pack, hotspots }, index) => {
    const x = 8 + (index % columns) * cell.width
    const y = 48 + Math.floor(index / columns) * cell.height
    // Each placement gets its own ids, so every copy is drawn separately.
    const figure = (part, copy) => states(pack[part], `s${index}${part[0]}${copy}`)
    const frames = [...figure('cursor', 'f').frames.slice(0, 1), ...figure('pointer', 'f').frames.slice(0, 1)]
    return [
      `<rect x="${x + 4}" y="${y}" width="144" height="72" rx="8" fill="#f4f6fa"/>`,
      `<rect x="${x + 4}" y="${y + 76}" width="144" height="72" rx="8" fill="#12151d"/>`,
      place(figure('cursor', 'l').base, x + 8, y + 4, 64), place(figure('pointer', 'l').base, x + 80, y + 4, 64),
      place(figure('cursor', 'd').base, x + 8, y + 80, 64), place(figure('pointer', 'd').base, x + 80, y + 80, 64),
      mark(hotspots.cursor, x + 8, y + 4), mark(hotspots.pointer, x + 80, y + 4),
      place(inner(thumbnail(pack, `s${index}t`)), x + 8, y + 152, 32),
      place(figure('cursor', 's').base, x + 60, y + 152, 32), place(figure('pointer', 's').base, x + 104, y + 152, 32),
      caption('pressed', x + 8, y + 198),
      place(figure('cursor', 'p').pressed(hotspots.cursor), x + 8, y + 200, 32),
      place(figure('pointer', 'p').pressed(hotspots.pointer), x + 40, y + 200, 32),
      frames.length ? caption(`next frame · ${frameRate(pack.cursor)} fps`, x + 84, y + 198) : '',
      ...frames.map((frame, slot) => place(frame, x + 84 + slot * 32, y + 200, 32)),
      `<text x="${x + 76}" y="${y + 244}" font-family="Helvetica, Arial, sans-serif" font-size="12" text-anchor="middle" fill="#3b4252">${pack.name}</text>`
    ].join('')
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#ffffff"/><text x="12" y="30" font-family="Helvetica, Arial, sans-serif" font-size="20" font-weight="700" fill="#141824">${collection.name}</text>${cells}</svg>`
}

async function main() {
  const out = resolve(HERE, '..', option('--out', '../new-extension'))
  const assets = join(out, 'cursors')
  const previewDir = resolve(HERE, '../preview')
  const withPreview = !process.argv.includes('--no-preview')

  if (existsSync(assets) && !existsSync(join(assets, MARKER))) {
    throw new Error(`${assets} exists but was not created by this generator; refusing to replace it.`)
  }
  // Packs are rendered into a staging folder and swapped in at the end, so a
  // loaded extension never sees a half-written cursors/ folder.
  const staging = `${assets}.staging`
  await rm(staging, { recursive: true, force: true })
  await mkdir(staging, { recursive: true })
  await writeFile(join(staging, MARKER), 'Generated by generator/src/index.js. Do not edit by hand.\n')
  if (withPreview) await mkdir(previewDir, { recursive: true })

  const library = {}
  const totals = { packs: 0, images: 0, animated: 0 }

  for (const collection of collections) {
    const built = []
    const items = []
    for (const pack of collection.packs) {
      const id = `gen-${collection.slug}-${pack.slug}`
      const directory = join(staging, collection.slug, pack.slug)
      await mkdir(directory, { recursive: true })
      const local = file => `cursors/${collection.slug}/${pack.slug}/${file}`
      const save = async (file, markup, check) => {
        const image = rasterize(svg(markup), SIZE)
        const point = check(image)
        await writeFile(join(directory, file), image.png)
        totals.images++
        return point
      }
      const hotspots = {}
      const entry = { id, name: pack.name, image: local('pack.png'), count_download: 0, bundled: true }

      for (const part of ['cursor', 'pointer']) {
        const figure = pack[part]
        const { base, frames, pressed } = states(figure, 'a')
        const point = hotspots[part] = await save(`${part}.png`, base, image => inspect(image, figure.art.hotspot, `${id} ${part}`))
        const same = label => image => inspect(image, point, `${id} ${part} ${label}`)
        entry[part] = { id: `${id}-${part}`, name: `${pack.name} ${part}`, path: local(`${part}.png`), width: SIZE, height: SIZE, offsetX: point[0], offsetY: point[1] }

        await save(`${part}-pressed.png`, pressed(point), same('pressed'))
        entry[part].pressed = local(`${part}-pressed.png`)

        for (const [index, frame] of frames.entries()) await save(`${part}-${index + 1}.png`, frame, same(`frame ${index + 1}`))
        if (frames.length) {
          entry[part].frames = frames.map((_, index) => local(`${part}-${index + 1}.png`))
          entry.fps = frameRate(figure)
        }
      }

      // Trails start at the cursor's tail when it has one, measured from the hotspot.
      if (pack.effect) {
        const tail = pack.cursor.art.tail
        entry.effect = tail ? { ...pack.effect, origin: [tail[0] - hotspots.cursor[0], tail[1] - hotspots.cursor[1]] } : pack.effect
      }

      await writeFile(join(directory, 'pack.png'), rasterize(thumbnail(pack, 't'), SIZE).png)
      totals.images++
      totals.packs++
      if (entry.fps) totals.animated++
      items.push(entry)
      built.push({ pack, hotspots })
    }

    library[collection.slug] = { id: `gen-${collection.slug}`, name: collection.name, slug: collection.slug, order: collections.indexOf(collection), image: items[0].image, items }
    if (withPreview) await writeFile(join(previewDir, `${collection.slug}.png`), rasterize(contactSheet(collection, built), 1856, true).png)
  }

  await rm(assets, { recursive: true, force: true })
  await rename(staging, assets)
  await mkdir(join(out, 'libs'), { recursive: true })
  await writeFile(join(out, 'libs/collections.json'), `${JSON.stringify(library, null, 2)}\n`)
  console.log(`${totals.packs} packs (${totals.animated} animated) in ${collections.length} collections, ${totals.images} images → ${relative(process.cwd(), out) || '.'}`)
  if (withPreview) console.log(`Contact sheets → ${relative(process.cwd(), previewDir)}`)
}

main().catch(error => {
  console.error(error.message)
  process.exit(1)
})
