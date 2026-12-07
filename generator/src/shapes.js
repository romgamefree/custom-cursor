// Shape library: every drawing here is original and drawn on a 128×128 canvas.
//
// `hotspot` is the click point in canvas pixels. Use [x, y] when the tip is
// known, or let the generator find it on the rendered image:
//   'diagonal'  first solid pixel walking from the top-left corner
//   'top'       middle of the top-most solid row
//
// Optional extras a drawing can carry:
//   tail     [x, y] where movement trails start (defaults to the hotspot)
//   pressed  variant shown while the mouse button is down (any fields, plus a
//            `style` patch); every drawing is also shrunk towards its hotspot
//   frames   further variants cycled at `fps` to animate the cursor

import { pixels } from './art.js'

const scaled = (points, factor, [dx, dy]) => points.map(([x, y]) => [Number((x * factor + dx).toFixed(1)), Number((y * factor + dy).toFixed(1))])

// Tools are drawn pointing up with the tip at (0, 0) and the body running down
// the y axis, then tilted so the tip lands in the top-left corner.
const tilted = (scale = 1, at = 12) => `translate(${at} ${at}) rotate(-45) scale(${scale})`

function star(cx, cy, outer, inner, spikes = 5) {
  return Array.from({ length: spikes * 2 }, (_, index) => {
    const radius = index % 2 ? inner : outer
    const angle = (Math.PI * index) / spikes - Math.PI / 2
    return [Number((cx + radius * Math.cos(angle)).toFixed(1)), Number((cy + radius * Math.sin(angle)).toFixed(1))]
  })
}

// ---------------------------------------------------------------- cursors

const arrow = {
  parts: [{
    poly: scaled([[0, 0], [0, 16], [3.7, 12.7], [6.4, 18.8], [9, 17.6], [6.3, 11.7], [11.2, 11.7]], 5.5, [13, 11]),
    round: 6
  }],
  hotspot: [10, 5]
}

const dart = {
  parts: [{ poly: [[17, 17], [108, 50], [62, 62], [50, 108]], round: 10 }],
  hotspot: [11, 11]
}

const pixelArrow = {
  crisp: true,
  parts: pixels([
    'X',
    'XX',
    'XoX',
    'XooX',
    'XoooX',
    'XooooX',
    'XoooooX',
    'XooooooX',
    'XoooooooX',
    'XooooooooX',
    'XoooooXXXXX',
    'XooXooX',
    'XoX.XooX',
    'XX..XooX',
    'X....XooX',
    '.....XooX',
    '......XX'
  ], 7, [6, 4]),
  hotspot: [8, 6]
}

const pencil = {
  transform: tilted(0.98),
  parts: [
    { poly: [[0, 0], [12, 30], [-12, 30]], round: 2, fill: '#f3cfa3' },
    { rect: [-12, 30, 24, 78], fill: '#ffc928' },
    { rect: [-12, 108, 24, 12], fill: '#c9ced8' },
    { rect: [-12, 120, 24, 16], r: 6, fill: '#ff8fa3' }
  ],
  details: () => '<path d="M0 0L5.2 13H-5.2Z" fill="#2b2f3a"/><rect x="3" y="30" width="9" height="78" fill="#f5a700"/><rect x="-12" y="30" width="6" height="78" fill="#ffe07a"/><path d="M-12 112H12M-12 116H12" stroke="#8d99ae" stroke-width="1.6"/>',
  hotspot: [9, 9]
}

const wand = {
  transform: tilted(1, 13),
  parts: [
    { line: [0, 42, 0, 130], w: 12, fill: '#3b3f51' },
    { poly: star(0, 22, 22, 10), round: 3, fill: '#ffd23f' }
  ],
  details: () => '<path d="M0 44V56M0 118V130" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M0 8L4 18L-4 18Z" fill="#fff" opacity=".55"/>',
  hotspot: [10, 10],
  tail: [29, 29]
}

// `flame` is how far the exhaust reaches; cycling it makes the flame flicker.
const rocketWith = flame => ({
  transform: tilted(1.06),
  parts: [
    { d: `M-9,102Q0,${flame} 9,102Z`, round: 2, fill: '#ff9f1c' },
    { poly: [[-15, 66], [-34, 104], [-15, 98]], round: 3, fill: '#ff4d5a' },
    { poly: [[15, 66], [34, 104], [15, 98]], round: 3, fill: '#ff4d5a' },
    { d: 'M0,0C18,18 20,52 16,100L-16,100C-20,52 -18,18 0,0Z', fill: '#f4f6fb' }
  ],
  details: () => `<path d="M0,0C8.5,8.5 13.3,19 15.6,31L-15.6,31C-13.3,19 -8.5,8.5 0,0Z" fill="#ff4d5a"/><rect x="-16" y="91" width="32" height="9" fill="#c9ced8"/><circle cx="0" cy="56" r="9.5" fill="#4cc9f0" stroke="#2b2f3a" stroke-width="3.5"/><path d="M-4.5,106Q0,${flame - 14} 4.5,106Z" fill="#ffe066"/>`,
  hotspot: [10, 10]
})

const rocket = { ...rocketWith(138), frames: [rocketWith(120), rocketWith(150), rocketWith(128)], fps: 9, tail: [96, 96] }

const sword = {
  transform: tilted(1),
  parts: [
    { poly: [[0, 0], [9, 15], [9, 86], [-9, 86], [-9, 15]], round: 2, fill: '#e3e9f3' },
    { line: [0, 96, 0, 122], w: 10, fill: '#7a4a2b' },
    { line: [-24, 90, 24, 90], w: 11, fill: '#ffc928' },
    { circle: [0, 129, 8], fill: '#ffc928' }
  ],
  details: () => '<path d="M0 17V80" stroke="#aab4c5" stroke-width="3" stroke-linecap="round"/><path d="M-4 102H4M-4 109H4M-4 116H4" stroke="#55301a" stroke-width="2"/>',
  hotspot: [9, 9]
}

const cupidArrow = {
  transform: tilted(1),
  parts: [
    { poly: [[-3, 98], [-17, 110], [-17, 128], [-3, 118]], round: 3, fill: '#ff8fa3' },
    { poly: [[3, 98], [17, 110], [17, 128], [3, 118]], round: 3, fill: '#ff8fa3' },
    { line: [0, 36, 0, 122], w: 7, fill: '#8d5a3b' },
    { d: 'M0,0C-10,10 -24,18 -24,32C-24,45 -8,49 0,37C8,49 24,45 24,32C24,18 10,10 0,0Z', round: 2, fill: '#ff4d6d' }
  ],
  details: () => '<path d="M-14 30C-14 25 -9 20 -5 17" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3.5" stroke-linecap="round"/>',
  hotspot: [9, 9]
}

const paperPlane = {
  parts: [
    { poly: [[60, 60], [46, 114], [72, 84]], round: 4, fill: '#aebbd0' },
    { poly: [[13, 13], [60, 60], [46, 114]], round: 4, fill: '#e6edf7' },
    { poly: [[13, 13], [114, 46], [60, 60]], round: 4, fill: '#ffffff' }
  ],
  details: ({ ink }) => `<path d="M13 13L60 60" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" opacity=".45"/>`,
  hotspot: [9, 9],
  tail: [60, 62]
}

// --------------------------------------------------------------- pointers

const hand = {
  parts: [
    { rect: [41, 64, 74, 52], r: 20 },
    { line: [22, 73, 45, 96], w: 19 },
    { line: [51, 22, 51, 84], w: 20 },
    { line: [71, 52, 71, 88], w: 19 },
    { line: [90, 57, 90, 90], w: 18 },
    { line: [107, 62, 107, 92], w: 16 }
  ],
  details: ({ ink }) => `<path d="M61 58V82M80.5 62V84M98.5 67V86" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" opacity=".28"/>`,
  hotspot: [51, 9]
}

const pixelHand = {
  crisp: true,
  parts: pixels([
    '.....XX',
    '....XooX',
    '....XooX',
    '....XooX',
    '....XooX',
    '....XooXXX',
    '....XooXooXXX',
    '....XooXooXooXX',
    '....XooXooXooXoX',
    'XXX.XooXooXooXoX',
    'XooXXooooooooooX',
    'XoooXooooooooooX',
    '.XooXooooooooooX',
    '..XooooooooooooX',
    '..XooooooooooooX',
    '...XooooooooooX',
    '...XooooooooooX',
    '....XooooooooX',
    '....XooooooooX',
    '....XXXXXXXXXX'
  ], 6, [16, 4]),
  hotspot: [51, 6]
}

const sparkle = {
  parts: [
    { d: 'M64,12Q71,57 114,64Q71,71 64,116Q57,71 14,64Q57,57 64,12Z', round: 4, fill: '#ffd23f' },
    { d: 'M102,14Q104,26 116,28Q104,30 102,42Q100,30 88,28Q100,26 102,14Z', round: 2, fill: '#fff3b0' }
  ],
  details: () => '<path d="M64,34Q67,60 92,64Q67,68 64,94Q61,68 36,64Q61,60 64,34Z" fill="#fff" opacity=".5"/>',
  hotspot: 'top'
}

const planet = {
  parts: [
    { stroke: 'M18.4,79.5A50,15 -18 0 1 113.6,48.5', w: 7, fill: '#ffd23f' },
    { circle: [66, 64, 33], fill: '#7b6cf6' },
    { stroke: 'M18.4,79.5A50,15 -18 0 0 113.6,48.5', w: 7, fill: '#ffd23f' }
  ],
  // The craters sit under the front half of the ring, so that half is redrawn.
  details: () => '<circle cx="54" cy="50" r="7" fill="#5b4bdb"/><circle cx="78" cy="44" r="4" fill="#5b4bdb"/><circle cx="80" cy="82" r="5" fill="#5b4bdb"/><path d="M44 42A30 30 0 0 1 62 34" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/><path d="M18.4,79.5A50,15 -18 0 0 113.6,48.5" fill="none" stroke="#ffd23f" stroke-width="7" stroke-linecap="round"/>',
  hotspot: 'diagonal'
}

const shield = {
  parts: [
    { d: 'M64,12L106,25V58C106,86 87,103 64,114C41,103 22,86 22,58V25Z', round: 3, fill: '#3b82f6' }
  ],
  details: () => `<path d="M64,12L106,25V58C106,86 87,103 64,114Z" fill="#2563eb"/><path d="M${star(64, 60, 20, 8.5).map(point => point.join(',')).join('L')}Z" fill="#ffd23f" stroke="#ffd23f" stroke-width="3" stroke-linejoin="round"/>`,
  hotspot: 'top'
}

// `lit` switches the bulb on: brighter glass, white-hot filament.
const bulbWith = lit => ({
  parts: [
    { rect: [49, 92, 30, 24], r: 6, fill: '#8d99ae' },
    { rect: [47, 78, 34, 18], r: 4, fill: lit ? '#fff3a6' : '#ffe066' },
    { circle: [64, 50, 37], fill: lit ? '#fff3a6' : '#ffe066' }
  ],
  details: ({ ink }) => `<path d="M49 101H79M49 108H79" stroke="${ink}" stroke-width="2.6" opacity=".45"/><path d="M54 84L58 60L64 70L70 60L74 84" fill="none" stroke="${lit ? '#ffffff' : '#f08c00'}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 44A26 26 0 0 1 58 24" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>`,
  hotspot: 'top'
})

const bulb = { ...bulbWith(false), pressed: { ...bulbWith(true), style: { glow: { color: '#ffd43b', blur: 5, opacity: 0.95 } } } }

const heart = {
  parts: [
    { d: 'M64,113C22,82 11,56 11,39C11,22 24,11 38,11C50,11 59,18 64,27C69,18 78,11 90,11C104,11 117,22 117,39C117,56 106,82 64,113Z', round: 2, fill: '#ff4d6d' }
  ],
  details: () => '<path d="M26 36C27 27 33 21 41 21" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="6" stroke-linecap="round"/>',
  hotspot: 'diagonal'
}

const envelope = {
  parts: [{ rect: [11, 26, 106, 76], r: 9, fill: '#ffffff' }],
  details: ({ ink }) => `<path d="M17 100L50 68M111 100L78 68" stroke="${ink}" stroke-width="3" stroke-linecap="round" opacity=".3"/><path d="M15 32L64 74L113 32" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M64,62C56,56 53,52 53,48C53,44.5 56,42 59,42C61.5,42 63,43.5 64,45.5C65,43.5 66.5,42 69,42C72,42 75,44.5 75,48C75,52 72,56 64,62Z" fill="#ff4d6d"/>`,
  hotspot: 'diagonal'
}

export const cursors = { arrow, dart, pixelArrow, pencil, wand, rocket, sword, cupidArrow, paperPlane }
export const pointers = { hand, pixelHand, sparkle, planet, shield, bulb, heart, envelope }
