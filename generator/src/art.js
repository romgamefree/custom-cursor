// Drawing engine. An "art" is a list of parts on a 128×128 canvas:
//
//   { poly: [[x, y], ...], round, fill }   polygon; `round` rounds the corners
//   { d: 'M…Z', round, fill }              free path
//   { stroke: 'M…', w, fill }              open path drawn as a stroke of width w
//   { line: [x1, y1, x2, y2], w, fill }    capsule (round-capped line)
//   { rect: [x, y, w, h], r, fill }
//   { circle: [cx, cy, r], fill }
//
// Every part is drawn twice: first grown by the outline width in the outline
// paint, then on top in its own paint. Overlapping parts therefore merge into
// one silhouette with a single clean outline, whatever they are made of.
//
// `fill` is a paint token ('primary', 'ink', …) resolved by the style, or a
// literal colour. A style paint is a colour or a gradient { from, to }.

export const SIZE = 128

const n = value => Number(value.toFixed(2))

function shape(part, paint, grow) {
  const extra = 2 * grow
  if (part.line) {
    const [x1, y1, x2, y2] = part.line
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${paint}" stroke-width="${n(part.w + extra)}" stroke-linecap="round"/>`
  }
  if (part.stroke) {
    return `<path d="${part.stroke}" fill="none" stroke="${paint}" stroke-width="${n(part.w + extra)}" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  if (part.circle) {
    const [cx, cy, r] = part.circle
    return `<circle cx="${cx}" cy="${cy}" r="${n(r + grow)}" fill="${paint}"/>`
  }
  const join = part.sharp ? 'miter' : 'round'
  const width = n((part.round || 0) + extra)
  const outline = width ? ` stroke="${paint}" stroke-width="${width}" stroke-linejoin="${join}"` : ''
  if (part.rect) {
    const [x, y, w, h] = part.rect
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${part.r || 0}" fill="${paint}"${outline}/>`
  }
  const d = part.d || `M${part.poly.map(point => point.join(',')).join('L')}Z`
  return `<path d="${d}" fill="${paint}"${outline}/>`
}

// Returns the inner SVG markup for one art in one style. `id` prefixes every
// definition so several drawings can share a document (thumbnails, previews).
export function draw(art, style, id) {
  const defs = []
  const paints = { ...style.paints, ...art.paints }

  const resolve = token => {
    const paint = paints[token] ?? token
    if (typeof paint === 'string') return paint
    const ref = `${id}-${token}`
    if (!defs.some(def => def.includes(`id="${ref}"`))) {
      const [x1, y1, x2, y2] = paint.axis || [16, 8, 112, 120]
      defs.push(`<linearGradient id="${ref}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${paint.from}"/><stop offset="1" stop-color="${paint.to}"/></linearGradient>`)
    }
    return `url(#${ref})`
  }

  const layer = (paint, grow) => art.parts.map(part => shape(part, paint, grow)).join('')
  const layers = []
  const outline = style.outlineWidth || 0

  if (style.glow) {
    defs.push(`<filter id="${id}-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${style.glow.blur}"/></filter>`)
    layers.push(`<g filter="url(#${id}-glow)" opacity="${style.glow.opacity}">${layer(style.glow.color, outline + 1)}</g>`)
  }
  if (style.rim) {
    layers.push(`<g opacity="${style.rim.opacity ?? 1}">${layer(style.rim.color, outline + style.rim.width)}</g>`)
  }
  if (outline) layers.push(layer(resolve(style.outline), outline))
  layers.push(art.parts.map(part => shape(part, resolve(part.fill || 'primary'), 0)).join(''))
  if (art.details) layers.push(art.details({ ink: resolve(style.ink || 'ink'), paint: resolve }))

  const attributes = [
    art.transform ? ` transform="${art.transform}"` : '',
    art.crisp ? ' shape-rendering="crispEdges"' : ''
  ].join('')
  return `${defs.length ? `<defs>${defs.join('')}</defs>` : ''}<g${attributes}>${layers.join('')}</g>`
}

export function svg(inner, size = SIZE) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${SIZE} ${SIZE}">${inner}</svg>`
}

// Turns rows of characters into rect parts: 'X' is ink, 'o' is the primary
// paint, anything else is transparent. Horizontal runs become one rect.
export function pixels(rows, cell, [left, top]) {
  const parts = []
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const symbol = row[x]
      let end = x
      while (row[end] === symbol) end++
      if (symbol === 'X' || symbol === 'o') {
        parts.push({ rect: [left + x * cell, top + y * cell, (end - x) * cell, cell], fill: symbol === 'X' ? 'ink' : 'primary', sharp: true })
      }
      x = end
    }
  })
  return parts
}
