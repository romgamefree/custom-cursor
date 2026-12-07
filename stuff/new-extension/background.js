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
  await chrome.storage.local.set({ selected: await scalePack(nextPack, size) });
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

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (message.action === 'get_config') {
    syncSiteCollections().catch(() => undefined).then(() => chrome.storage.local.get(null)).then(sendResponse);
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
