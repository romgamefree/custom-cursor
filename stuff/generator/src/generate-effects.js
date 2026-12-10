// Writes the trail and click effect catalogs: libs/trails.json and
// libs/click-effects.json for the website, and the same two files inside
// custom-cursor-2, which falls back to them when the website cannot be reached.
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const artFolder = new URL('./trail-art/', import.meta.url)
const outputs = ['../../../libs/', '../../custom-cursor-2/public/libs/'].map(path => new URL(path, import.meta.url))

function star(cx, cy, outer, inner, points = 5) {
  return Array.from({ length: points * 2 }, (_, index) => {
    const angle = index * Math.PI / points - Math.PI / 2
    const radius = index % 2 ? inner : outer
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]
      .map(point => point.toFixed(2)).join(',')
  }).join(' ')
}

const polygon = (cx, cy, outer, inner, fill, points) =>
  '<polygon points="' + star(cx, cy, outer, inner, points) + '" fill="' + fill + '"/>'
const dot = (x, y, radius, fill) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + radius + '" fill="' + fill + '"/>'
const twinkle = (x, y, size, fill) => polygon(x, y, size, size * 0.27, fill, 4)
const gradient = (light, dark) => '<defs><linearGradient id="shine" x2="1" y2="1" gradientUnits="objectBoundingBox">' +
  '<stop stop-color="' + light + '"/><stop offset="1" stop-color="' + dark + '"/></linearGradient></defs>'
const duo = (name, id, colors, art) => ({ name, id, colors, art })

const drawnCollections = [
  {
    name: 'Celestial Gold',
    trails: [
      duo('Solar Charm', 'solar-charm', ['#ffd970', '#af641e'],
        gradient('#fff3a7', '#cd862b') + polygon(12, 12, 10, 4.5, 'url(#shine)') +
        twinkle(13, 9, 4.4, '#fff7d6') + dot(20, 6, 1, '#eeb345')),
      duo('Honey Crescent', 'honey-crescent', ['#ffde7c', '#d2872e'],
        '<path d="M15 2A10 10 0 1 0 22 16 8 8 0 0 1 15 2Z" fill="#d18a2c"/>' +
        '<path d="M14 3A9 9 0 1 0 20 17C13 19 7 10 14 3Z" fill="#ffe08b"/>' +
        twinkle(19.5, 6.5, 3, '#f6aa3f')),
      duo('Gilded Dust', 'gilded-dust', ['#ffdf78', '#e89634'],
        twinkle(11, 12, 8, '#e89929') + twinkle(11, 12, 5.5, '#ffea94') +
        twinkle(19, 6, 3.2, '#f7bc52') + twinkle(18, 19, 2.2, '#ffdb78') + dot(5, 5, 1.2, '#ffc765')),
      duo('Dawn Comet', 'dawn-comet', ['#ffdb83', '#dc7858'],
        '<path d="M4 20 17 8M3 14 13 7M10 21l9-10" fill="none" stroke="#e69752" stroke-width="1.5" stroke-linecap="round"/>' +
        polygon(17, 7, 6, 2.6, '#ffcc69') + dot(17, 7, 1.5, '#fff3c6')),
    ],
  },
  {
    name: 'Neon Constellations',
    trails: [
      duo('Rose Voltage', 'rose-voltage', ['#ff83cb', '#ad40bd'],
        '<g stroke-linejoin="round"><polygon points="' + star(12, 12, 9, 4.3) + '" fill="#d72b91" stroke="#ad288b" stroke-width="2.5"/>' +
        '<polygon points="' + star(12, 12, 9, 4.3) + '" fill="none" stroke="#ffade2" stroke-width="1.4"/></g>' + twinkle(12, 12, 3.6, '#fff2fc')),
      duo('Iris Spiral', 'iris-spiral', ['#b68cff', '#ee78c1'],
        '<path d="M4 14c0-7 11-10 15-5 4 5-2 10-7 8-4-1-3-6 0-6 2 0 2 2 1 3" fill="none" stroke="#a467e1" stroke-width="2" stroke-linecap="round"/>' +
        twinkle(6, 6, 3.4, '#f08ecf') + twinkle(18, 18, 3.8, '#d588ec')),
      duo('Mint Beacon', 'mint-beacon', ['#7df5d0', '#278f91'],
        polygon(12, 12, 10, 4.2, '#278f91', 6) + polygon(12, 12, 8, 3.3, '#70eed1', 6) + dot(12, 12, 2, '#dffff2')),
      duo('Violet Prism', 'violet-prism', ['#d5a5ff', '#7753df'],
        '<path d="M12 2 21 9l-4 10-5 3-5-3L3 9Z" fill="#7954d6"/><path d="m12 2 4 8-4 12-4-12Z" fill="#c99bfa"/><path d="m3 9 5 1 4 12-5-3Z" fill="#a06ff0"/>' +
        twinkle(18, 6, 3.3, '#f6d8ff')),
    ],
  },
]

const svg = art => '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">' + art + '</svg>'
const drawn = (name, id, colors, file) => ({ name, id, colors, file })
const animated = (name, id, symbol, colors, trail) => ({ name, id, symbol, colors, trail })

// The trail and click effect each bundled cursor pack was designed with. They
// are offered as separate choices: choosing a cursor switches neither of them on.
const packEffects = [
  { id: 'pack-sunset', name: 'Sunset', click: 'ripple', colors: ['#ffb347', '#ff2d78'], trail: 'fade' },
  { id: 'pack-ocean', name: 'Ocean', click: 'ripple', colors: ['#22d3ee', '#1d4ed8'], trail: 'fade' },
  { id: 'pack-aurora', name: 'Aurora', click: 'ripple', colors: ['#34f5c5', '#7c3aed'], trail: 'fade' },
  { id: 'pack-neon-cyan', name: 'Neon Cyan', click: 'glow', colors: ['#22e6ff'], trail: 'neon' },
  { id: 'pack-pixel-gold', name: 'Pixel Gold', click: 'pixels', colors: ['#ffcf40'], trail: 'pixels' },
  { id: 'pack-stargazer-wand', name: 'Stargazer Wand', click: 'stars', colors: ['#ffd23f', '#ffb703', '#fff3b0'], trail: 'stars' },
  { id: 'pack-liftoff', name: 'Liftoff', click: 'sparks', colors: ['#ffe066', '#ff9f1c', '#ff4d5a'], trail: 'flame' },
  { id: 'pack-air-mail', name: 'Air Mail', click: 'ripple', colors: ['#94a3b8'], trail: 'dashes' },
  { id: 'pack-knight', name: 'Knight', click: 'slash', colors: ['#aab4c5', '#ffc928'] },
  { id: 'pack-cupid', name: 'Cupid', click: 'hearts', colors: ['#ff4d6d', '#ff8fa3'] },
]

// A trail is either animated by the extension (`trail` names how) or a picture
// that is scattered along the path: `art` drawn above, or `file` in trail-art/.
const trailCollections = [
  {
    name: 'Color animations',
    trails: [
      animated('Soft glow', 'soft-glow', '\u25CE', ['#ad80e8', '#edbaff'], 'fade'),
      animated('Neon flow', 'neon-flow', '\u224B', ['#6654ec', '#37dfdb'], 'neon'),
    ],
  },
  {
    name: 'Glitter and motion',
    trails: [
      animated('Starlight', 'starlight', '\u2726', ['#a082f5', '#f4c95c'], 'stars'),
      animated('Pixel pop', 'pixel-pop', '\u25A6', ['#a750d2', '#ee83d3'], 'pixels'),
      animated('Ember', 'ember', '\u2666', ['#e86128', '#ffb355'], 'flame'),
      animated('Speed lines', 'speed-lines', '\u2261', ['#4279d5', '#64c6f5'], 'dashes'),
    ],
  },
  {
    name: 'Botanical SVG',
    trails: [
      drawn('Seed pod', 'seed-pod', ['#65cba1', '#a5dc78'], 'seed-pod.svg'),
      drawn('Coral bloom', 'coral-bloom', ['#f38e84', '#853f72'], 'coral-bloom.svg'),
    ],
  },
  {
    name: 'Orbit SVG',
    trails: [
      drawn('Orbit ring', 'orbit-ring', ['#a8a2ff', '#5c3ba3'], 'orbit-ring.svg'),
      drawn('Ice shard', 'ice-shard', ['#82d1ee', '#3a77ae'], 'ice-shard.svg'),
    ],
  },
  {
    name: 'Cursor pack trails',
    trails: packEffects.filter(effect => effect.trail).map(({ name, id, colors, trail }) => animated(name, id, '\u2726', colors, trail)),
  },
  ...drawnCollections,
]

const clickSymbols = { ripple: '\u25CE', glow: '\u25C9', pixels: '\u25A6', stars: '\u2726', hearts: '\u2665', sparks: '\u2737', slash: '\u2571' }
const clickCollections = [
  {
    name: 'Basics',
    effects: Object.keys(clickSymbols).map(burst => ({ id: burst, name: burst[0].toUpperCase() + burst.slice(1), burst })),
  },
  {
    name: 'Cursor pack clicks',
    effects: packEffects.map(({ id, name, click, colors }) => ({ id, name, burst: click, colors })),
  },
]

// Both catalogs have the shape of libs/collections.json: groups keyed by slug, each with its items.
function catalog(groups) {
  const ids = groups.flatMap(group => group.items.map(item => item.id))
  if (new Set(ids).size !== ids.length) throw new Error('IDs must be unique within a catalog.')
  return Object.fromEntries(groups.map(({ name, items }, order) => {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    return [slug, { name, slug, order, items }]
  }))
}

const trails = catalog(await Promise.all(trailCollections.map(async ({ name, trails }) => ({
  name,
  items: await Promise.all(trails.map(async ({ id, name, colors, symbol, trail, art: drawing, file }) => trail
    ? { id, name, trail, colors, symbol }
    : { id, name, trail: 'sprite', colors, svg: drawing ? svg(drawing) : (await readFile(new URL(file, artFolder), 'utf8')).trim() })),
}))))
const clickEffects = catalog(clickCollections.map(({ name, effects }) => ({
  name,
  items: effects.map(effect => ({ ...effect, symbol: clickSymbols[effect.burst] })),
})))

for (const output of outputs) {
  await mkdir(output, { recursive: true })
  await writeFile(new URL('trails.json', output), JSON.stringify(trails, null, 2) + '\n')
  await writeFile(new URL('click-effects.json', output), JSON.stringify(clickEffects, null, 2) + '\n')
}
const count = groups => Object.values(groups).reduce((total, group) => total + group.items.length, 0)
console.log('Wrote ' + count(trails) + ' trails and ' + count(clickEffects) + ' click effects.')
