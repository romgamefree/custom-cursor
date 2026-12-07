importScripts('libs/library.js');

const ROTATION_ALARM = 'cursor-rotation';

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
  const nextSelected = await scalePack(nextPack, size);
  await updateCursorCatalog(async () => {
    const latest = await chrome.storage.local.get(['selected', 'favorites']);
    if (latest.selected?.id !== selected?.id || !latest.favorites?.includes(nextId)) return;
    await chrome.storage.local.set({ selected: nextSelected });
  });
}

async function initializeOpenTabs() {
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  await Promise.allSettled(tabs.map(tab => chrome.scripting.executeScript({
    target: { tabId: tab.id, allFrames: true },
    files: ['effects.js', 'content.js']
  })));
}

chrome.runtime.onInstalled.addListener(async () => {
  const saved = await chrome.storage.local.get(['size', 'rotator', 'favorites']);
  await chrome.storage.local.set({
    size: Number(saved.size) || 32,
    favorites: saved.favorites || [],
    rotator: saved.rotator || { status: false, type: 'time', value: 30 }
  });
  await initializeOpenTabs();
  await syncSiteCollections().catch(() => undefined);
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

async function changePackMembership(message) {
  const { action, slug, pack, category } = message;
  const id = action === 'remove_pack' ? message.id : pack?.id;
  if (typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug) ||
      !['string', 'number'].includes(typeof id) || String(id) === '' ||
      (action === 'install_pack' && (!category?.name || !pack?.cursor?.path || !pack?.pointer?.path))) {
    throw new Error('Invalid cursor pack');
  }

  return updateCursorCatalog(async () => {
    const { collection = {}, removedPacks = [], favorites = [], selected } =
      await chrome.storage.local.get(['collection', 'removedPacks', 'favorites', 'selected']);
    const group = Object.hasOwn(collection, slug) ? collection[slug] : null;
    const items = (group?.items || []).filter(item => String(item.id) !== String(id));
    const removed = new Set(removedPacks);
    const key = cursorPackKey(slug, id);
    const changes = { collection };
    if (action === 'remove_pack') {
      removed.add(key);
      if (items.length) collection[slug] = { ...group, items };
      else delete collection[slug];
      changes.favorites = favorites.filter(favorite => String(favorite) !== String(id));
      if (selected && String(selected.id) === String(id)) changes.selected = null;
    } else {
      removed.delete(key);
      collection[slug] = { id: category.id, name: category.name, slug, image: pack.image, ...group, items: [...items, pack] };
    }
    changes.removedPacks = [...removed];
    await chrome.storage.local.set(changes);
    return { collection };
  });
}

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (message.action === 'get_config') {
    syncSiteCollections().catch(() => undefined)
      .then(() => chrome.storage.local.get(null))
      .then(config => sendResponse({ ...config, supportsPackManagement: true }))
      .catch(error => sendResponse({ error: error.message }));
    return true;
  }

  if (message.action === 'install_pack' || message.action === 'remove_pack') {
    changePackMembership(message).then(sendResponse).catch(error => sendResponse({ error: error.message }));
    return true;
  }

  if (message.action === 'install_collection') {
    const collection = message.collection;
    const slug = typeof message.slug === 'string' ? message.slug : '';
    if (!collection || !slug || !/^[a-z0-9-]+$/.test(slug)) {
      sendResponse({ error: 'Invalid collection' });
      return false;
    }

    updateCursorCatalog(async () => {
      const { collection: saved = {}, removedPacks = [] } = await chrome.storage.local.get(['collection', 'removedPacks']);
      saved[slug] = collection;
      const installedKeys = new Set((collection.items || []).map(pack => cursorPackKey(slug, pack.id)));
      return chrome.storage.local.set({ collection: saved, removedPacks: removedPacks.filter(key => !installedKeys.has(key)) });
    }).then(() => sendResponse({ status: true, action: 'install_collection' }))
      .catch(error => sendResponse({ error: error.message }));
    return true;
  }

  sendResponse({ error: 'Unsupported action' });
  return false;
});
