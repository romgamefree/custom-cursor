// Turns a picture into cursor art, entirely in the browser: nothing is uploaded.
//
// The website and the extension run this same file. The copy at
// stuff/new-extension/libs/cursor-maker.js must stay identical to the one at
// libs/cursor-maker.js; `npm run sync:creator` in stuff/generator copies it and
// the creator test fails when they differ.
//
// Pictures travel as ImageData; finished art is a 128×128 canvas, the size the
// extension scales hotspots from.

const CursorMaker = (() => {
  const SIZE = 128;
  const CORNER_POINT = [8, 8];

  const CORNER_TIPS = {
    bracket: { shape: 'M0 0H35V9H9V35H0Z', fill: '#ffffff' },
    triangle: { shape: 'M0 0H37L0 37Z', fill: '#ffffff' },
    pixel: { shape: 'M0 0H36V9H27V18H18V27H9V36H0Z', fill: '#ffd166' },
    neon: { shape: 'M0 0H34V6H6V34H0Z', fill: '#5ff8ef', border: '#203075' },
    tab: { shape: 'M0 0H37V12L12 37H0Z', fill: '#bb99ff', fold: 'M12 37V12H37Z' },
  };

  function drawCorner(context, tip, scale) {
    const path = new Path2D(tip.shape);
    context.save();
    context.scale(scale, scale);
    context.translate(...CORNER_POINT);
    context.lineJoin = 'round';
    context.lineWidth = 4;
    context.strokeStyle = tip.border || '#202436';
    context.stroke(path);
    context.fillStyle = tip.fill;
    context.fill(path);
    if (tip.fold) {
      context.fillStyle = '#7447cc';
      context.fill(new Path2D(tip.fold));
    }
    context.restore();
  }
  const MAX_SIDE = 1024;       // uploads are shrunk to this before any work
  const SOLID = 128;           // alpha from which a pixel counts as part of the art
  const MAX_DISTANCE = Math.hypot(255, 255, 255);

  function canvasOf(width, height) {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingQuality = 'high';
    return { canvas, context };
  }

  function toCanvas(image) {
    const { canvas, context } = canvasOf(image.width, image.height);
    context.putImageData(image, 0, 0);
    return canvas;
  }

  const pixelsOf = canvas => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);

  // Decodes an image file; rejects anything the browser cannot read as one.
  async function load(blob) {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const { canvas, context } = canvasOf(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return pixelsOf(canvas);
  }

  // True when the picture already has a cut-out background.
  function hasTransparency(image) {
    let clear = 0;
    for (let index = 3; index < image.data.length; index += 4) if (image.data[index] < 16) clear++;
    return clear > image.width * image.height * 0.01;
  }

  // Erases a plain background: floods outwards from the four corners (and from
  // any extra `points` the user clicked) through pixels close in colour to the
  // starting pixel. `tolerance` runs 0–100. Pixels on the new edge are faded by
  // how much background colour they still carry, which hides the halo.
  function removeBackground(image, { tolerance = 18, points = [] } = {}) {
    const { width, height } = image;
    const source = image.data;
    const data = new Uint8ClampedArray(source);
    const limit = (tolerance / 100) * MAX_DISTANCE;
    const region = new Uint8Array(width * height);   // 0 = kept, n = erased by seed n
    const queue = new Int32Array(width * height);
    const seeds = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1], ...points]
      .map(([x, y]) => [Math.min(width - 1, Math.max(0, Math.round(x))), Math.min(height - 1, Math.max(0, Math.round(y)))])
      .slice(0, 255);
    const colors = [null];

    const distance = (pixel, [r, g, b]) => {
      const offset = pixel * 4;
      return source[offset + 3] < 16 ? 0 : Math.hypot(source[offset] - r, source[offset + 1] - g, source[offset + 2] - b);
    };

    seeds.forEach(([seedX, seedY], seedIndex) => {
      const start = seedY * width + seedX;
      const color = [source[start * 4], source[start * 4 + 1], source[start * 4 + 2]];
      const id = seedIndex + 1;
      colors.push(color);
      if (region[start]) return;
      let length = 0;
      region[start] = id;
      queue[length++] = start;
      while (length) {
        const pixel = queue[--length];
        const x = pixel % width;
        const visit = next => {
          if (!region[next] && distance(next, color) <= limit) {
            region[next] = id;
            queue[length++] = next;
          }
        };
        if (x > 0) visit(pixel - 1);
        if (x < width - 1) visit(pixel + 1);
        if (pixel >= width) visit(pixel - width);
        if (pixel < width * (height - 1)) visit(pixel + width);
      }
    });

    const soft = Math.max(24, limit);
    for (let pixel = 0; pixel < region.length; pixel++) {
      if (region[pixel]) {
        data[pixel * 4 + 3] = 0;
        continue;
      }
      const x = pixel % width;
      const beside = (x > 0 && region[pixel - 1]) || (x < width - 1 && region[pixel + 1]) ||
        (pixel >= width && region[pixel - width]) || (pixel < width * (height - 1) && region[pixel + width]);
      if (!beside) continue;
      const keep = Math.min(1, Math.max(0, (distance(pixel, colors[beside]) - limit) / soft));
      data[pixel * 4 + 3] = Math.round(source[pixel * 4 + 3] * keep);
    }
    return new ImageData(data, width, height);
  }

  // The smallest box holding everything visible, or null for an empty picture.
  // Remembered per picture: it is asked for on every redraw while dragging.
  const knownBounds = new WeakMap();
  function bounds(image) {
    if (!knownBounds.has(image)) knownBounds.set(image, measure(image));
    return knownBounds.get(image);
  }

  function measure(image) {
    const { width, height, data } = image;
    let left = width, top = height, right = -1, bottom = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] < 8) continue;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
    return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
  }

  // The picture's silhouette in one colour, stamped in a ring: an outline.
  function ring(art, color, radius) {
    const size = art.width;
    const shape = canvasOf(size, size);
    shape.context.drawImage(art, 0, 0);
    shape.context.globalCompositeOperation = 'source-in';
    shape.context.fillStyle = color;
    shape.context.fillRect(0, 0, size, size);
    const result = canvasOf(size, size);
    for (let step = 0; step < 20; step++) {
      const angle = (step / 20) * Math.PI * 2;
      result.context.drawImage(shape.canvas, Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    return result.canvas;
  }

  // Lays the picture out on the 128×128 cursor canvas: the visible part is
  // trimmed and fitted inside a margin, then `zoom` and the `dx`/`dy` nudge
  // apply. `outline` adds the white sticker edge the built-in packs have, so
  // the cursor stays readable on any page.
  //
  // `scale` draws the same layout on a canvas that many times larger. The
  // editor uses it to show the cursor enlarged without blur; the cursor itself
  // is always made at scale 1.
  function compose(image, { zoom = 1, dx = 0, dy = 0, outline = false, corner = 'none' } = {}, scale = 1) {
    const size = SIZE * scale;
    const art = canvasOf(size, size);
    const box = bounds(image);
    if (!box) return art.canvas;
    const margin = (outline ? 10 : 5) * scale;
    const tip = CORNER_TIPS[corner];
    const inset = tip ? 22 * scale : 0;
    const available = size - margin * 2 - inset;
    const fit = Math.min(available / box.width, available / box.height) * zoom;
    const width = box.width * fit;
    const height = box.height * fit;
    art.context.drawImage(toCanvas(image), box.x, box.y, box.width, box.height, (size + inset - width) / 2 + dx * scale, (size + inset - height) / 2 + dy * scale, width, height);
    if (tip) drawCorner(art.context, tip, scale);
    if (!outline) return art.canvas;

    const result = canvasOf(size, size);
    result.context.globalAlpha = 0.4;
    result.context.drawImage(ring(art.canvas, '#141824', 5 * scale), 0, 0);
    result.context.globalAlpha = 1;
    result.context.drawImage(ring(art.canvas, '#ffffff', 3.5 * scale), 0, 0);
    result.context.drawImage(art.canvas, 0, 0);
    return result.canvas;
  }

  // A sensible click point: the first solid pixel walking diagonally in from
  // the top-left corner of the art, which is the tip of anything arrow-like and
  // the upper-left edge of anything round. Falls back to the art's topmost pixel.
  function hotspot(art) {
    const { data } = pixelsOf(art);
    const solid = (x, y) => data[(y * SIZE + x) * 4 + 3] >= SOLID;
    let left = SIZE, top = SIZE;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (!solid(x, y)) continue;
        if (x < left) left = x;
        if (y < top) top = y;
      }
    }
    if (left === SIZE) return [0, 0];
    for (let step = 0; left + step < SIZE && top + step < SIZE; step++) if (solid(left + step, top + step)) return [left + step, top + step];
    for (let x = left; x < SIZE; x++) if (solid(x, top)) return [x, top];
    return [left, top];
  }

  // The art's main colour, for the pack's click and trail effects.
  function accent(art) {
    const { data } = pixelsOf(art);
    let red = 0, green = 0, blue = 0, total = 0;
    for (let offset = 0; offset < data.length; offset += 4) {
      if (data[offset + 3] < SOLID) continue;
      const [r, g, b] = [data[offset], data[offset + 1], data[offset + 2]];
      const weight = Math.max(r, g, b) - Math.min(r, g, b) + 1;   // vivid pixels count more
      red += r * weight;
      green += g * weight;
      blue += b * weight;
      total += weight;
    }
    if (!total) return '#3b82f6';
    return '#' + [red, green, blue].map(sum => Math.round(sum / total).toString(16).padStart(2, '0')).join('');
  }

  async function toDataUrl(art, size = SIZE) {
    const { canvas, context } = canvasOf(size, size);
    context.drawImage(art, 0, 0, size, size);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  // Builds the pack the extension stores. `cursor` and `pointer` are
  // { art, hotspot }. No pressed images are included: the extension derives
  // them when the pack is applied, which keeps stored packs small.
  async function pack({ name, cursor, pointer }) {
    const id = `user-${crypto.randomUUID()}`;
    const asset = async (part, { art, hotspot: [offsetX, offsetY] }) => ({
      id: `${id}-${part}`,
      name: `${name} ${part}`,
      path: await toDataUrl(art),
      width: SIZE,
      height: SIZE,
      offsetX,
      offsetY
    });
    return {
      id,
      name,
      image: await toDataUrl(cursor.art, 64),
      count_download: 0,
      bundled: false,
      source: 'user',
      effect: { click: 'ripple', trail: 'fade', colors: [accent(cursor.art)] },
      cursor: await asset('cursor', cursor),
      pointer: await asset('pointer', pointer)
    };
  }

  return { SIZE, CORNER_POINT, load, hasTransparency, removeBackground, bounds, compose, hotspot, accent, toDataUrl, toCanvas, pack };
})();
