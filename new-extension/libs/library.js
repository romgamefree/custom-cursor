// Shared by the popup (script tag) and the service worker (importScripts).

const BUNDLED_COLLECTIONS = 'libs/collections.json';
const ART_SIZE = 128;

function checksum(text) {
  let hash = 0;
  for (let index = 0; index < text.length; index++) hash = (hash * 31 + text.charCodeAt(index)) | 0;
  return `${text.length}:${hash}`;
}

// Keeps storage in step with the packs shipped in this build. Bundled packs are
// replaced wholesale whenever libs/collections.json changes; packs the user
// installed from a web page are kept. Stores written before versions were
// recorded were seeded with remote-hosted packs, which are dropped as well.
async function syncBundledCollections() {
  const text = await fetch(chrome.runtime.getURL(BUNDLED_COLLECTIONS)).then(response => response.text());
  const version = checksum(text);
  const saved = await chrome.storage.local.get(['collection', 'bundledVersion']);
  if (saved.collection && saved.bundledVersion === version) return saved.collection;

  const firstSync = !saved.bundledVersion;
  const installedByUser = pack => !pack.bundled && !(firstSync && !String(pack.cursor?.path).startsWith('data:'));
  const collection = JSON.parse(text);
  for (const [slug, group] of Object.entries(saved.collection || {})) {
    const items = (group.items || []).filter(installedByUser);
    if (!items.length) continue;
    collection[slug] = collection[slug]
      ? { ...collection[slug], items: [...collection[slug].items, ...items] }
      : { ...group, items };
  }
  await chrome.storage.local.set({ collection, bundledVersion: version });
  return collection;
}

// Pack images are bundled files (paths relative to the extension root), data
// URLs or remote URLs; all three resolve against the extension origin.
async function resizeImage(path, size) {
  const source = await fetch(new URL(path, chrome.runtime.getURL('/'))).then(response => response.blob());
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
