const ROTATION_ALARM = 'cursor-rotation';

function scalePack(pack, size) {
  const ratio = 128 / size;
  const selected = structuredClone(pack);
  for (const part of ['cursor', 'pointer']) {
    if (!selected[part]) continue;
    selected[part].offsetSizeX = Math.floor((selected[part].offsetX || 0) / ratio);
    selected[part].offsetSizeY = Math.floor((selected[part].offsetY || 0) / ratio);
  }
  return selected;
}

async function configureRotation() {
  const { rotator } = await chrome.storage.local.get('rotator');
  await chrome.alarms.clear(ROTATION_ALARM);
  if (rotator?.status && rotator.type === 'time') {
    await chrome.alarms.create(ROTATION_ALARM, { periodInMinutes: Math.max(1, Number(rotator.value) || 1) });
  }
}

async function rotateCursor() {
  const { favorites = [], selected, collection = {}, size = 32 } = await chrome.storage.local.get(['favorites', 'selected', 'collection', 'size']);
  if (!favorites.length) return;
  const packs = Object.values(collection).flatMap(group => group.items || []);
  const currentIndex = favorites.indexOf(selected?.id);
  const nextId = favorites[(currentIndex + 1) % favorites.length];
  const nextPack = packs.find(pack => pack.id === nextId);
  if (!nextPack) return;
  await chrome.storage.local.set({ selected: scalePack(nextPack, size) });
  const tabs = await chrome.tabs.query({});
  await Promise.all(tabs.filter(tab => /^https?:/.test(tab.url || '')).map(tab =>
    chrome.tabs.sendMessage(tab.id, { action: 'changeCursorPack' }).catch(() => undefined)
  ));
}

chrome.runtime.onInstalled.addListener(async () => {
  const saved = await chrome.storage.local.get(['size', 'rotator', 'favorites']);
  await chrome.storage.local.set({
    size: Number(saved.size) || 32,
    favorites: saved.favorites || [],
    rotator: saved.rotator || { status: false, type: 'time', value: 30 }
  });
  await configureRotation();
});

chrome.runtime.onStartup.addListener(configureRotation);
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === ROTATION_ALARM) rotateCursor().catch(() => undefined);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'startRotation' || message.action === 'stopRotation') {
    configureRotation().then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (message.action === 'get_config') {
    chrome.storage.local.get(null).then(sendResponse);
    return true;
  }

  if (message.action === 'install_collection') {
    const collection = message.collection;
    const slug = typeof message.slug === 'string' ? message.slug : '';
    if (!collection || !slug || !/^[a-z0-9-]+$/.test(slug)) {
      sendResponse({ error: 'Invalid collection' });
      return false;
    }

    chrome.storage.local.get('collection').then(({ collection: saved = {} }) => {
      saved[slug] = collection;
      return chrome.storage.local.set({ collection: saved });
    }).then(() => sendResponse({ status: true, action: 'install_collection' }))
      .catch(error => sendResponse({ error: error.message }));
    return true;
  }

  sendResponse({ error: 'Unsupported action' });
  return false;
});
