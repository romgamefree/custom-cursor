const DEFAULT_SIZE = 32;
const storage = chrome.storage.local;
const state = { collections: {}, selected: null, size: DEFAULT_SIZE, openCollections: new Set() };
const elements = {
  collections: document.querySelector('#collections'),
  search: document.querySelector('#search-input'),
  size: document.querySelector('#size-input'),
  output: document.querySelector('#size-output'),
  status: document.querySelector('#status'),
  clear: document.querySelector('#clear-button')
};

function setStatus(message) { elements.status.textContent = message; }

function resizeImage(path, size) {
  return fetch(path)
    .then(response => response.blob())
    .then(blob => createImageBitmap(blob))
    .then(image => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, size, size);
      image.close();
      return canvas.toDataURL('image/png');
    });
}

async function scalePack(pack, size) {
  const ratio = 128 / size;
  const selected = structuredClone(pack);
  for (const part of ['cursor', 'pointer']) {
    if (!selected[part]) continue;
    selected[part].originalPath ||= selected[part].path;
    selected[part].path = await resizeImage(selected[part].originalPath, size);
    selected[part].offsetSizeX = Math.floor((selected[part].offsetX || 0) / ratio);
    selected[part].offsetSizeY = Math.floor((selected[part].offsetY || 0) / ratio);
  }
  return selected;
}

async function sendToTabs(message) {
  const tabs = await chrome.tabs.query({});
  await Promise.all(tabs.filter(tab => /^https?:/.test(tab.url || '')).map(tab =>
    chrome.tabs.sendMessage(tab.id, message).catch(() => undefined)
  ));
}

async function applyPack(pack) {
  state.selected = pack;
  const selected = await scalePack(pack, state.size);
  await storage.set({ selected, size: state.size });
  await sendToTabs({ action: 'changeCursorPack' });
  setStatus(`Applied “${pack.name}”`);
  render();
}

async function clearCursor() {
  state.selected = null;
  await storage.remove('selected');
  await sendToTabs({ action: 'clear' });
  setStatus('Cursor cleared');
  render();
}

function allPacks() {
  return Object.values(state.collections).flatMap(collection =>
    (collection.items || []).map(pack => ({ pack, collection: collection.name }))
  );
}

function render() {
  const query = elements.search.value.trim().toLowerCase();
  const groups = new Map();
  for (const item of allPacks()) {
    if (query && !`${item.pack.name} ${item.collection}`.toLowerCase().includes(query)) continue;
    if (!groups.has(item.collection)) groups.set(item.collection, []);
    groups.get(item.collection).push(item.pack);
  }
  elements.collections.replaceChildren();
  if (!groups.size) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'No cursors found.';
    elements.collections.append(empty);
    return;
  }
  for (const [name, packs] of groups) {
    const section = document.createElement('section');
    section.className = 'collection-section';
    const header = document.createElement('h2');
    header.className = 'collection-title';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'collection-toggle';
    toggle.setAttribute('aria-expanded', String(state.openCollections.has(name)));
    const label = document.createElement('span');
    label.textContent = name;
    const arrow = document.createElement('span');
    arrow.className = 'collection-arrow';
    arrow.textContent = '⌄';
    toggle.append(label, arrow);
    toggle.addEventListener('click', () => {
      state.openCollections.has(name) ? state.openCollections.delete(name) : state.openCollections.add(name);
      render();
    });
    header.append(toggle);
    const grid = document.createElement('div');
    grid.className = 'cursor-grid';
    for (const pack of packs) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'cursor-card' + (state.selected?.id === pack.id ? ' selected' : '');
      card.title = pack.name;
      card.setAttribute('aria-label', pack.name);
      const image = document.createElement('img');
      image.src = pack.image || pack.cursor?.path || '';
      image.alt = pack.name;
      image.loading = 'lazy';
      const label = document.createElement('span');
      label.textContent = pack.name;
      card.append(image, label);
      card.addEventListener('click', () => applyPack(pack));
      grid.append(card);
    }
    grid.hidden = !state.openCollections.has(name);
    section.append(header, grid);
    elements.collections.append(section);
  }
}

async function init() {
  const saved = await storage.get(['selected', 'size', 'collection']);
  state.selected = saved.selected || null;
  state.size = Number(saved.size) || DEFAULT_SIZE;
  elements.size.value = state.size;
  elements.output.value = `${state.size}px`;
  state.collections = saved.collection || await fetch(chrome.runtime.getURL('libs/collections.json')).then(response => response.json());
  if (!saved.collection) await storage.set({ collection: state.collections });
  state.openCollections = new Set(Object.values(state.collections).map(collection => collection.name));
  render();
}

elements.search.addEventListener('input', render);
elements.size.addEventListener('input', async event => {
  state.size = Number(event.target.value);
  elements.output.value = `${state.size}px`;
  if (state.selected) await applyPack(state.selected);
});
elements.clear.addEventListener('click', clearCursor);
storage.onChanged.addListener(changes => {
  if (changes.selected) { state.selected = changes.selected.newValue || null; render(); }
});
init().catch(error => setStatus(`Could not load cursors: ${error.message}`));
