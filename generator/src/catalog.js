// The catalog: which packs exist. Adding a pack is one line in a collection;
// adding a look is one style function; new drawings go in shapes.js.

import { cursors, pointers } from './shapes.js'

const INK = '#141824'

// ----------------------------------------------------------------- styles

// Colour fill, white outline and a faint dark rim: readable on any page.
const solid = primary => ({
  outline: '#ffffff',
  outlineWidth: 5,
  rim: { color: INK, width: 1.5, opacity: 0.4 },
  paints: { primary, ink: INK }
})

const light = primary => ({
  outline: INK,
  outlineWidth: 5,
  rim: { color: '#ffffff', width: 1.5, opacity: 0.7 },
  paints: { primary, ink: INK }
})

const gradient = (from, to) => solid({ from, to })

// The glow breathes (frames). Pressed, the tube colour fills the shape and the
// outline goes dark, so it still reads on a page of the same colour.
const neon = color => {
  const tube = glow => ({
    outline: color,
    outlineWidth: 4,
    glow: { color, blur: 3.2, opacity: glow },
    paints: { primary: '#0b1020', ink: color }
  })
  return {
    ...tube(0.9),
    frames: [tube(0.6), tube(0.3), tube(0.6)],
    fps: 5,
    pressed: { ...tube(1), outline: '#0b1020', paints: { primary: color, ink: '#0b1020' } }
  }
}

// Hard-edged white halo so the dark pixel outline survives on dark pages.
const pixel = primary => ({ outline: '#ffffff', outlineWidth: 3, paints: { primary, ink: INK } })

// Multi-colour drawings keep their own colours: dark outline, white keyline.
const sticker = {
  outline: 'ink',
  outlineWidth: 4,
  rim: { color: '#ffffff', width: 2.5 },
  paints: { ink: '#1f2937' }
}

// ---------------------------------------------------------------- effects

// What the extension draws around the pointer: `click` when the button goes
// down, `trail` while moving, both in `colors`. The names are implemented in
// new-extension/effects.js.
const effects = {
  solid: color => ({ click: 'ripple', trail: 'fade', colors: [color] }),
  gradient: (from, to) => ({ click: 'ripple', trail: 'fade', colors: [from, to] }),
  neon: color => ({ click: 'glow', trail: 'neon', colors: [color] }),
  // White needs a dark partner to show on light pages; the dark outline colour
  // would vanish on dark pages, so the other packs use their own colour only.
  pixel: color => ({ click: 'pixels', trail: 'pixels', colors: color === '#ffffff' ? [color, INK] : [color] })
}

// ------------------------------------------------------------------ packs

const themed = (cursor, pointer, style, effect) => ([slug, name, ...colors]) => ({
  slug,
  name,
  effect: effect(...colors),
  cursor: { art: cursors[cursor], style: style(...colors) },
  pointer: { art: pointers[pointer], style: style(...colors) }
})

const object = (slug, name, cursor, pointer, effect) => ({
  slug,
  name,
  effect,
  cursor: { art: cursors[cursor], style: sticker },
  pointer: { art: pointers[pointer], style: sticker }
})

export const collections = [
  {
    slug: 'solid',
    name: 'Solid',
    packs: [
      // Two ring colours so the ripple shows on light and dark pages alike.
      { ...themed('arrow', 'hand', solid, effects.solid)(['ink', 'Ink', '#111827']), effect: { click: 'ripple', trail: 'fade', colors: ['#111827', '#9ca3af'] } },
      { ...themed('arrow', 'hand', light, effects.solid)(['snow', 'Snow', '#ffffff']), effect: { click: 'ripple', trail: 'fade', colors: ['#ffffff', '#94a3b8'] } },
      ...[
        ['slate', 'Slate', '#64748b'],
        ['cherry', 'Cherry', '#ef4444'],
        ['tangerine', 'Tangerine', '#f97316'],
        ['honey', 'Honey', '#f5b301'],
        ['lime', 'Lime', '#84cc16'],
        ['emerald', 'Emerald', '#10b981'],
        ['lagoon', 'Lagoon', '#06b6d4'],
        ['sky', 'Sky', '#3b82f6'],
        ['grape', 'Grape', '#8b5cf6'],
        ['bubblegum', 'Bubblegum', '#ec4899']
      ].map(themed('arrow', 'hand', solid, effects.solid))
    ]
  },
  {
    slug: 'gradient',
    name: 'Gradient',
    packs: [
      ['sunset', 'Sunset', '#ffb347', '#ff2d78'],
      ['ocean', 'Ocean', '#22d3ee', '#1d4ed8'],
      ['aurora', 'Aurora', '#34f5c5', '#7c3aed'],
      ['candy', 'Candy', '#ff9ac8', '#8f7bff'],
      ['citrus', 'Citrus', '#fde047', '#f9572a'],
      ['mint', 'Mint', '#bbf7a0', '#059669'],
      ['berry', 'Berry', '#d946ef', '#e11d48'],
      ['midnight', 'Midnight', '#6d8bff', '#131a3a'],
      ['peach', 'Peach', '#ffe1a8', '#ff6f91'],
      ['flame', 'Flame', '#ffd000', '#e3170a']
    ].map(themed('dart', 'hand', gradient, effects.gradient))
  },
  {
    slug: 'neon',
    name: 'Neon',
    packs: [
      ['cyan', 'Neon Cyan', '#22e6ff'],
      ['magenta', 'Neon Magenta', '#ff3df2'],
      ['lime', 'Neon Lime', '#a3ff12'],
      ['orange', 'Neon Orange', '#ff9d0a'],
      ['violet', 'Neon Violet', '#a67cff'],
      ['yellow', 'Neon Yellow', '#fff01f'],
      ['red', 'Neon Red', '#ff3b4e'],
      ['ice', 'Neon Ice', '#eaf6ff']
    ].map(themed('dart', 'hand', neon, effects.neon))
  },
  {
    slug: 'pixel',
    name: 'Pixel',
    packs: [
      ['classic', 'Pixel Classic', '#ffffff'],
      ['leaf', 'Pixel Leaf', '#8bd450'],
      ['ruby', 'Pixel Ruby', '#ff5d5d'],
      ['sapphire', 'Pixel Sapphire', '#4d9bff'],
      ['gold', 'Pixel Gold', '#ffcf40'],
      ['amethyst', 'Pixel Amethyst', '#b085ff'],
      ['rose', 'Pixel Rose', '#ff8ac4'],
      ['ember', 'Pixel Ember', '#ff9547']
    ].map(themed('pixelArrow', 'pixelHand', pixel, effects.pixel))
  },
  {
    slug: 'objects',
    name: 'Objects',
    packs: [
      object('stargazer', 'Stargazer Wand', 'wand', 'sparkle', { click: 'stars', trail: 'stars', colors: ['#ffd23f', '#ffb703', '#fff3b0'] }),
      object('liftoff', 'Liftoff', 'rocket', 'planet', { click: 'sparks', trail: 'flame', colors: ['#ffe066', '#ff9f1c', '#ff4d5a'] }),
      object('knight', 'Knight', 'sword', 'shield', { click: 'slash', colors: ['#aab4c5', '#ffc928'] }),
      object('bright-idea', 'Bright Idea', 'pencil', 'bulb', { click: 'sparks', colors: ['#ffd43b', '#ff9f1c'] }),
      object('cupid', 'Cupid', 'cupidArrow', 'heart', { click: 'hearts', colors: ['#ff4d6d', '#ff8fa3'] }),
      object('air-mail', 'Air Mail', 'paperPlane', 'envelope', { click: 'ripple', trail: 'dashes', colors: ['#94a3b8'] })
    ]
  }
]
