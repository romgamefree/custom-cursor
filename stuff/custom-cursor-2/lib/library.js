const CURSOR_SITE_URL = 'https://custom-cursor-4tf.pages.dev/';
const ART_SIZE = 128;
const PRESSED_SCALE = 0.88;

// Cursors people make on the create page live in one collection of their own.
// They are stored whole (images inlined), so both count and size are capped:
// a full collection stays under 8 MB of the extension's 10 MB of storage. A
// cursor made on the create page weighs 20–150 KB.
const USER_COLLECTION = { id: 'user', slug: 'my-cursors', name: 'My cursors' };
const MAX_USER_PACKS = 30;
const MAX_USER_PACK_BYTES = 256 * 1024;

function validateUserPack(pack) {
  const images = [pack.image, pack.cursor?.path, pack.pointer?.path, pack.cursor?.pressed, pack.pointer?.pressed, ...(pack.cursor?.frames || []), ...(pack.pointer?.frames || [])]
    .filter(image => image !== undefined);
  if (typeof pack.name !== 'string' || !pack.name.trim() || pack.name.length > 80) throw new Error('Give the cursor a name.');
  if (!images.every(image => typeof image === 'string' && image.startsWith('data:image/png;base64,'))) throw new Error('A cursor made here must contain PNG images only.');
  if (JSON.stringify(pack).length > MAX_USER_PACK_BYTES) throw new Error('That cursor is too large to store.');
}

function resolveSiteImage(path) {
  const url = new URL(path, CURSOR_SITE_URL);
  if (typeof path !== 'string' || !path || url.origin !== new URL(CURSOR_SITE_URL).origin) {
    throw new Error('Invalid catalog image URL');
  }
  return url.href;
}

function resolveSiteAsset(asset) {
  return {
    ...asset,
    path: resolveSiteImage(asset.path),
    ...(asset.pressed && { pressed: resolveSiteImage(asset.pressed) }),
    ...(asset.frames && { frames: asset.frames.map(resolveSiteImage) })
  };
}

async function loadCatalog(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
  const groups = await response.json();
  return Object.fromEntries(Object.entries(groups).map(([slug, group]) => [
    slug,
    {
      ...group,
      image: resolveSiteImage(group.image),
      items: group.items.map(pack => ({
        ...pack,
        bundled: true,
        image: resolveSiteImage(pack.image),
        cursor: resolveSiteAsset(pack.cursor),
        pointer: resolveSiteAsset(pack.pointer)
      }))
    }
  ]));
}

function updateCursorCatalog(update) {
  return navigator.locks.request('cursor-catalog', update);
}

function cursorPackKey(slug, id) {
  return `${slug}/${id}`;
}

function syncSiteCollections() {
  return updateCursorCatalog(refreshSiteCollections);
}

async function refreshSiteCollections() {
  const catalogUrl = new URL('libs/collections.json', CURSOR_SITE_URL).href;
  let collection;
  let cachedCatalogUrl = catalogUrl;
  try {
    collection = await loadCatalog(catalogUrl, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
  } catch {
    const cached = await chrome.storage.local.get(['collection', 'catalogUrl']);
    if (cached.catalogUrl === catalogUrl && cached.collection) return cached.collection;
    collection = await loadCatalog(chrome.runtime.getURL('libs/collections.json'));
    cachedCatalogUrl = null;
  }

  const saved = await chrome.storage.local.get(['collection', 'removedPacks']);
  for (const [slug, group] of Object.entries(saved.collection || {})) {
    const remote = Object.hasOwn(collection, slug) ? collection[slug] : null;
    const remoteIds = new Set((remote?.items || []).map(pack => String(pack.id)));
    const items = (group.items || []).filter(pack =>
      !pack.bundled && String(pack.cursor?.path).startsWith('data:') && !remoteIds.has(String(pack.id))
    );
    if (!items.length) continue;
    Object.defineProperty(collection, slug, {
      enumerable: true,
      configurable: true,
      value: remote ? { ...remote, items: [...remote.items, ...items] } : { ...group, items }
    });
  }
  const removed = new Set(saved.removedPacks);
  for (const [slug, group] of Object.entries(collection)) {
    group.items = group.items.filter(pack => !removed.has(cursorPackKey(slug, pack.id)));
    if (!group.items.length) delete collection[slug];
  }
  await chrome.storage.local.set({ collection, catalogUrl: cachedCatalogUrl });
  return collection;
}

// Trails and click effects: two catalogs on the website, with a copy of each
// bundled for when the site cannot be reached. `key` is where a catalog is
// stored, `selected` where the user's choice is, and `type` the field of an
// item that says how effects.js draws it.
const EFFECT_KINDS = {
  trail: { file: 'libs/trails.json', key: 'trails', selected: 'selectedEffect', type: 'trail', types: ['fade', 'neon', 'pixels', 'stars', 'flame', 'dashes', 'sprite'] },
  click: { file: 'libs/click-effects.json', key: 'clickEffects', selected: 'selectedClickEffect', type: 'burst', types: ['ripple', 'glow', 'pixels', 'stars', 'hearts', 'sparks', 'slash'] }
};
const SLUG = /^[a-z0-9-]+$/;
const COLOR = /^#[0-9a-f]{3,8}$/i;

// Keeps the items this version can draw, so a newer catalog never breaks an older extension.
function readEffectCatalog(groups, { type, types }) {
  const valid = item => typeof item?.id === 'string' && SLUG.test(item.id) &&
    typeof item.name === 'string' && item.name.length <= 80 && types.includes(item[type]) &&
    (item.colors === undefined || (Array.isArray(item.colors) && item.colors.length <= 8 && item.colors.every(color => COLOR.test(color)))) &&
    (item.symbol === undefined || (typeof item.symbol === 'string' && item.symbol.length <= 4)) &&
    (item[type] !== 'sprite' || (typeof item.svg === 'string' && item.svg.startsWith('<svg') && item.svg.length <= 20000));
  const catalog = {};
  for (const [slug, group] of Object.entries(groups)) {
    if (!SLUG.test(slug) || typeof group?.name !== 'string' || !Array.isArray(group.items)) continue;
    const items = group.items.filter(valid).map(({ id, name, colors, symbol, svg, ...item }) =>
      ({ id, name, [type]: item[type], ...(colors && { colors }), ...(symbol && { symbol }), ...(svg && { svg }) }));
    if (items.length) catalog[slug] = { name: group.name, slug, order: Number(group.order) || 0, items };
  }
  if (!Object.keys(catalog).length) throw new Error('Empty effect catalog');
  return catalog;
}

async function loadEffectCatalog(url, kind, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
  return readEffectCatalog(await response.json(), kind);
}

function updateEffectCatalogs(update) {
  return navigator.locks.request('effect-catalogs', update);
}

// The whole catalogs are stored; what the user removed is kept apart in
// `removedEffects`, so adding an effect back needs no network.
function syncEffectCatalogs() {
  return updateEffectCatalogs(async () => {
    const saved = await chrome.storage.local.get(Object.values(EFFECT_KINDS).map(kind => kind.key));
    const changes = {};
    await Promise.all(Object.values(EFFECT_KINDS).map(async kind => {
      let catalog;
      try {
        catalog = await loadEffectCatalog(new URL(kind.file, CURSOR_SITE_URL).href, kind, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
      } catch {
        if (saved[kind.key]) return;
        catalog = await loadEffectCatalog(chrome.runtime.getURL(kind.file), kind);
      }
      // Writing an unchanged catalog would wake every listener for nothing.
      if (JSON.stringify(catalog) !== JSON.stringify(saved[kind.key])) changes[kind.key] = catalog;
    }));
    if (Object.keys(changes).length) await chrome.storage.local.set(changes);
  });
}

// A pack's source art is downloaded once and kept: decoded in memory for as
// long as this context lives, and in the Cache API across sessions. So choosing
// a cursor again, or changing its size, costs no network at all, and a cursor
// used before can be applied without a connection. A kept copy is used at once
// and refreshed in the background, so new art shows from the next time on.
const ART_CACHE = 'cursor-art';
const ART_TIMEOUT = 10000;
const MAX_ART_IN_MEMORY = 80;
const artInMemory = new Map();  // image URL -> promise of its ImageBitmap

async function downloadArt(path) {
  let response;
  try {
    response = await fetch(path, { signal: AbortSignal.timeout(ART_TIMEOUT) });
  } catch {
    throw new Error('Could not download the cursor. Check your connection and try again.');
  }
  if (!response.ok) throw new Error(`Image request failed (${response.status})`);
  return response;
}

async function loadArtFile(path) {
  // A cursor someone made is stored whole (data:), so there is nothing to keep.
  if (!/^https?:/.test(path)) return (await downloadArt(path)).blob();
  const cache = await caches.open(ART_CACHE);
  const kept = await cache.match(path);
  const fresh = downloadArt(path).then(async response => {
    await cache.put(path, response.clone());
    return response;
  });
  if (!kept) return (await fresh).blob();
  fresh.catch(() => undefined);
  return kept.blob();
}

function loadArt(path) {
  let image = artInMemory.get(path);
  if (!image) {
    if (artInMemory.size >= MAX_ART_IN_MEMORY) artInMemory.clear();
    image = loadArtFile(path).then(file => createImageBitmap(file));
    artInMemory.set(path, image);
    image.catch(() => artInMemory.delete(path));
  }
  return image;
}

// `press`, a point in the resized image, draws the pressed look instead: the
// same picture shrunk towards that point, so the click point stays put.
async function resizeImage(path, size, press) {
  const image = await loadArt(path);
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  if (press) {
    context.translate(press.x, press.y);
    context.scale(PRESSED_SCALE, PRESSED_SCALE);
    context.translate(-press.x, -press.y);
  }
  context.drawImage(image, 0, 0, size, size);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// What gets stored as `selected`: every image of the pack (base, pressed and
// animation frames) resized to the chosen cursor size and inlined as a data URL
// (so pages need no access to extension files), with the hotspot scaled to
// match. The unscaled sources are kept so the pack can be resized again. A
// cursor someone made themselves ships no pressed image, so one is derived
// from its base image.
//
// Each asset also gets `sharp`: the same images with up to twice the pixels,
// which high-density (Retina) screens use so the cursor is not blurred there.
// `sharp.scale` says how many image pixels it has per cursor pixel. Art is
// 128px, so a cursor larger than 64px has less than twice, and one at 128px
// has no sharper version at all.
//
// Every image of both sizes is made at the same time: the time this takes is
// the slowest download, not the sum of them.
async function scalePack(pack, size) {
  const ratio = ART_SIZE / size;
  const sharpSize = Math.min(size * 2, ART_SIZE);
  const selected = structuredClone(pack);
  selected.size = size;
  await Promise.all(['cursor', 'pointer'].map(async part => {
    const asset = selected[part];
    if (!asset) return;
    asset.originalPath ||= asset.path;
    asset.offsetSizeX = Math.floor((asset.offsetX || 0) / ratio);
    asset.offsetSizeY = Math.floor((asset.offsetY || 0) / ratio);
    if (asset.pressed && !asset.pressedDerived) asset.originalPressed ||= asset.pressed;
    if (asset.frames?.length) asset.originalFrames ||= asset.frames;
    const derivePressed = !asset.originalPressed && pack.source === 'user';

    const render = async side => {
      const scale = side / size;
      const [path, pressed, frames] = await Promise.all([
        resizeImage(asset.originalPath, side),
        asset.originalPressed ? resizeImage(asset.originalPressed, side)
          : derivePressed ? resizeImage(asset.originalPath, side, { x: asset.offsetSizeX * scale, y: asset.offsetSizeY * scale }) : undefined,
        asset.originalFrames && Promise.all(asset.originalFrames.map(frame => resizeImage(frame, side)))
      ]);
      return { path, ...(pressed && { pressed }), ...(frames && { frames }) };
    };
    const [base, sharp] = await Promise.all([render(size), sharpSize > size ? render(sharpSize) : null]);
    Object.assign(asset, base);
    if (derivePressed) asset.pressedDerived = true;
    if (sharp) asset.sharp = { scale: sharpSize / size, ...sharp };
    else delete asset.sharp;
  }));
  return selected;
}

export { CURSOR_SITE_URL, USER_COLLECTION, MAX_USER_PACKS, EFFECT_KINDS, validateUserPack, updateCursorCatalog, cursorPackKey, syncSiteCollections, updateEffectCatalogs, syncEffectCatalogs, scalePack };
