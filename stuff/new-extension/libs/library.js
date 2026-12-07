// Shared by the popup (script tag) and the service worker (importScripts).
const CURSOR_SITE_URL = 'https://custom-cursor-4tf.pages.dev/';
const ART_SIZE = 128;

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

async function resizeImage(path, size) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Image request failed (${response.status})`);
  const source = await response.blob();
  const image = await createImageBitmap(source);
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, size, size);
  image.close();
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
// match. The unscaled sources are kept so the pack can be resized again.
async function scalePack(pack, size) {
  const ratio = ART_SIZE / size;
  const selected = structuredClone(pack);
  selected.size = size;
  for (const part of ['cursor', 'pointer']) {
    const asset = selected[part];
    if (!asset) continue;
    asset.originalPath ||= asset.path;
    asset.path = await resizeImage(asset.originalPath, size);
    if (asset.pressed) {
      asset.originalPressed ||= asset.pressed;
      asset.pressed = await resizeImage(asset.originalPressed, size);
    }
    if (asset.frames?.length) {
      asset.originalFrames ||= asset.frames;
      asset.frames = await Promise.all(asset.originalFrames.map(frame => resizeImage(frame, size)));
    }
    asset.offsetSizeX = Math.floor((asset.offsetX || 0) / ratio);
    asset.offsetSizeY = Math.floor((asset.offsetY || 0) / ratio);
  }
  return selected;
}
