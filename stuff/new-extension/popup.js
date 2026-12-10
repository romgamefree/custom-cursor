const DEFAULT_SIZE = 32;
const storage = chrome.storage.local;
const state = { collections: {}, selected: null, size: DEFAULT_SIZE, openCollections: new Set() };
const elements = {
  collections: document.querySelector('#collections'),
  search: document.querySelector('#search-input'),
  size: document.querySelector('#size-input'),
  output: document.querySelector('#size-output'),
  status: document.querySelector('#status'),
  effects: document.querySelector('#effects-input'),
  create: document.querySelector('#create-button'),
  clear: document.querySelector('#clear-button')
};

function setStatus(message, state = 'info') {
  elements.status.dataset.state = state;
  elements.status.textContent = message;
}

let selectionRequest = 0;

async function askBackground(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (response?.error) throw new Error(response.error);
  return response || {};
}

async function applyPack(pack) {
  const request = ++selectionRequest;
  const source = allPacks().find(item => item.pack.id === pack.id)?.pack || pack;
  // The service worker makes and stores the cursor, so it is applied even if this popup closes first.
  const { applied } = await askBackground({ action: 'apply_cursor', pack: source, size: state.size });
  if (!applied || request !== selectionRequest) return;
  setStatus(`Applied “${pack.name}”`, 'success');
  render();
}

async function clearCursor() {
  selectionRequest++;
  state.selected = null;
  await askBackground({ action: 'clear_cursor' });
  setStatus('Cursor cleared');
  render();
}

// Storage returns collections in key order, so catalog groups carry an explicit
// `order`; collections installed from a web page follow them. The cursors
// people made themselves come first.
function allPacks() {
  const rank = group => group.slug === USER_COLLECTION.slug ? -1 : group.order ?? Infinity;
  const ordered = Object.values(state.collections).sort((a, b) => rank(a) - rank(b));
  return ordered.flatMap(collection =>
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
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const arrow = document.createElementNS(svgNamespace, 'svg');
    arrow.setAttribute('class', 'collection-arrow');
    arrow.setAttribute('viewBox', '0 0 16 16');
    arrow.setAttribute('aria-hidden', 'true');
    const chevron = document.createElementNS(svgNamespace, 'path');
    chevron.setAttribute('d', 'm4 6 4 4 4-4');
    arrow.append(chevron);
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
      card.addEventListener('click', () => applyPack(pack).catch(error => setStatus(error.message)));
      grid.append(card);
    }
    grid.hidden = !state.openCollections.has(name);
    section.append(header, grid);
    elements.collections.append(section);
  }
}

async function init() {
  const saved = await storage.get(['selected', 'size', 'effects', 'collection']);
  elements.effects.checked = saved.effects ?? true;
  state.selected = saved.selected || null;
  state.size = Number(saved.size) || DEFAULT_SIZE;
  elements.size.value = state.size;
  elements.output.value = `${state.size}px`;
  // What was stored last time is shown at once; checking the website for
  // changes goes on behind it, and the storage listener below shows the result.
  const stored = Object.keys(saved.collection || {}).length > 0;
  const check = syncSiteCollections();
  state.collections = stored ? saved.collection : await check;
  state.openCollections = new Set(Object.values(state.collections).map(collection => collection.name));
  render();
  await check;
}

elements.search.addEventListener('input', render);
elements.size.addEventListener('input', async event => {
  state.size = Number(event.target.value);
  elements.output.value = `${state.size}px`;
  if (state.selected) await applyPack(state.selected).catch(error => setStatus(error.message));
});
elements.effects.addEventListener('change', async () => {
  await storage.set({ effects: elements.effects.checked });
  setStatus(elements.effects.checked ? 'Effects on' : 'Effects off');
});
elements.clear.addEventListener('click', clearCursor);
// The creator opens in a tab: a popup closes as soon as a file dialog opens.
elements.create.addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('create.html') }));
storage.onChanged.addListener(changes => {
  if (changes.collection) {
    const previousNames = new Set(Object.values(state.collections).map(group => group.name));
    state.collections = changes.collection.newValue || {};
    for (const group of Object.values(state.collections)) {
      if (!previousNames.has(group.name)) state.openCollections.add(group.name);
    }
  }
  if (changes.selected) state.selected = changes.selected.newValue || null;
  if (changes.collection || changes.selected) render();
});
init().catch(error => setStatus(`Could not load cursors: ${error.message}`));
