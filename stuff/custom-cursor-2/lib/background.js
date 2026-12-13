import { USER_COLLECTION, MAX_USER_PACKS, EFFECT_KINDS, validateUserPack, updateCursorCatalog, cursorPackKey, syncSiteCollections, updateEffectCatalogs, syncEffectCatalogs, scalePack } from './library.js';
import { effectKey, findPreset } from './effect-catalog.ts';

export function initializeBackground() {
  chrome.runtime.onInstalled.addListener(async () => {
    const saved = await chrome.storage.local.get(['size', 'favorites']);
    await chrome.storage.local.set({
      size: Number(saved.size) || 32,
      favorites: saved.favorites || [],
    });
    await syncSiteCollections().catch(() => undefined);
    await syncEffectCatalogs().catch(() => undefined);
  });

  // Cursors are applied here, not in the popup: a popup closes as soon as the
  // user clicks on the page, and would take a half-made cursor with it. The
  // newest request wins; clearing the cursor or switching the extension off
  // overtakes anything still being made.
  let applySerial = 0;

  async function applyCursor({ pack, size }) {
    const serial = ++applySerial;
    const pixels = Math.max(16, Math.min(128, Math.round(Number(size)) || 32));
    if (!pack?.cursor?.path || !pack?.pointer?.path) throw new Error('Invalid cursor pack');
    const selected = await scalePack(pack, pixels);
    const { enabled } = await chrome.storage.local.get('enabled');
    if (serial !== applySerial || enabled === false) return { applied: false };
    await chrome.storage.local.set({ selected, size: pixels });
    return { applied: true };
  }

  async function clearCursor() {
    applySerial++;
    await chrome.storage.local.remove('selected');
    return { applied: true };
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // The extension's own create page adds and removes cursors the same way the
    // website does. Content scripts share this channel, so only the extension's
    // own pages are listened to.
    const ownPage = sender.url?.startsWith(chrome.runtime.getURL(''));
    if ((message.action === 'install_pack' || message.action === 'remove_pack') && ownPage) {
      changePackMembership(message).then(sendResponse).catch(error => sendResponse({ error: error.message }));
      return true;
    }
    if ((message.action === 'apply_cursor' || message.action === 'clear_cursor') && ownPage) {
      (message.action === 'apply_cursor' ? applyCursor(message) : clearCursor())
        .then(sendResponse).catch(error => sendResponse({ error: error.message }));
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
    const userMade = slug === USER_COLLECTION.slug;
    if (action === 'install_pack' && userMade) validateUserPack(pack);
    // `select` switches the new cursor on straight away; it is resized before the catalog is locked.
    const selectNow = action === 'install_pack' && message.select
      ? await scalePack(pack, Number((await chrome.storage.local.get('size')).size) || 32)
      : null;

    return updateCursorCatalog(async () => {
      const { collection = {}, removedPacks = [], favorites = [], selected } =
        await chrome.storage.local.get(['collection', 'removedPacks', 'favorites', 'selected']);
      const group = Object.hasOwn(collection, slug) ? collection[slug] : null;
      const items = (group?.items || []).filter(item => String(item.id) !== String(id));
      const removed = new Set(removedPacks);
      const key = cursorPackKey(slug, id);
      const changes = { collection };
      if (action === 'remove_pack') {
        // A catalog pack is remembered as removed so the next sync leaves it out; a user-made one never comes back.
        if (!userMade) removed.add(key);
        if (items.length) collection[slug] = { ...group, items };
        else delete collection[slug];
        changes.favorites = favorites.filter(favorite => String(favorite) !== String(id));
        if (selected && String(selected.id) === String(id)) changes.selected = null;
      } else {
        if (userMade && items.length >= MAX_USER_PACKS) throw new Error(`You can keep ${MAX_USER_PACKS} cursors of your own. Remove one to add another.`);
        removed.delete(key);
        collection[slug] = { id: category.id, name: category.name, slug, image: pack.image, ...group, items: [...items, pack] };
        if (selectNow) changes.selected = selectNow;
      }
      changes.removedPacks = [...removed];
      await chrome.storage.local.set(changes);
      return { collection };
    });
  }

  // The website's trail and click effect pages add and remove effects by id.
  // An effect's definition always comes from the catalog, never from the page.
  async function changeEffectMembership({ action, kind, id }) {
    const settings = Object.hasOwn(EFFECT_KINDS, kind) ? EFFECT_KINDS[kind] : null;
    if (!settings || typeof id !== 'string') throw new Error('Invalid effect');
    return updateEffectCatalogs(async () => {
      const saved = await chrome.storage.local.get(['removedEffects', settings.key, settings.selected]);
      if (!findPreset(saved[settings.key], id)) throw new Error('That effect is not in the extension\u2019s catalog.');
      const removed = new Set(saved.removedEffects);
      const changes = {};
      if (action === 'remove_effect') {
        removed.add(effectKey(kind, id));
        if (saved[settings.selected] === id) changes[settings.selected] = 'none';
      } else {
        removed.delete(effectKey(kind, id));
      }
      changes.removedEffects = [...removed];
      await chrome.storage.local.set(changes);
      return { removedEffects: changes.removedEffects };
    });
  }

  function catalogIds(catalog = {}) {
    return Object.fromEntries(Object.entries(catalog)
      .filter(([slug]) => slug !== USER_COLLECTION.slug)
      .map(([slug, group]) => [slug, { items: (group.items || []).map(({ id }) => ({ id })) }]));
  }

  async function installWebsiteCursor({ pack, select }) {
    const id = `user-${crypto.randomUUID()}`;
    const asset = (image, part) => ({
      id: `${id}-${part}`,
      name: `${pack.name} ${part}`,
      path: image.path,
      width: 128,
      height: 128,
      offsetX: image.offsetX,
      offsetY: image.offsetY,
    });
    const validAsset = image => typeof image?.path === 'string' &&
      [image.offsetX, image.offsetY].every(value => Number.isInteger(value) && value >= 0 && value < 128);
    if (typeof pack?.image !== 'string' || !validAsset(pack.cursor) || !validAsset(pack.pointer)) {
      throw new Error('Invalid cursor pack');
    }

    const color = pack.effect?.colors?.[0];
    const cursor = {
      id,
      name: pack.name,
      image: pack.image,
      count_download: 0,
      bundled: false,
      source: 'user',
      effect: {
        click: 'ripple',
        trail: 'fade',
        colors: typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? [color] : [],
      },
      cursor: asset(pack.cursor, 'cursor'),
      pointer: asset(pack.pointer, 'pointer'),
    };

    await changePackMembership({
      action: 'install_pack',
      slug: USER_COLLECTION.slug,
      category: USER_COLLECTION,
      pack: cursor,
      select: select === true,
    });
    return { status: true };
  }

  chrome.runtime.onMessageExternal.addListener((message, _sender, sendResponse) => {
    if (message.slug === USER_COLLECTION.slug && message.action === 'install_pack') {
      installWebsiteCursor(message).then(sendResponse).catch(error => sendResponse({ error: error.message }));
      return true;
    }
    if (message.slug === USER_COLLECTION.slug) {
      sendResponse({ error: 'Manage personal cursors from the extension creator.' });
      return false;
    }
    if (message.action === 'get_config') {
      Promise.all([syncSiteCollections().catch(() => undefined), syncEffectCatalogs().catch(() => undefined)])
        .then(() => chrome.storage.local.get(['collection', 'trails', 'clickEffects', 'removedEffects']))
        .then(({ collection, trails, clickEffects, removedEffects = [] }) => sendResponse({
          collection: catalogIds(collection),
          trails: catalogIds(trails),
          clickEffects: catalogIds(clickEffects),
          removedEffects,
          supportsPackManagement: true,
          supportsEffectLibrary: true,
        }))
        .catch(error => sendResponse({ error: error.message }));
      return true;
    }

    if (message.action === 'install_effect' || message.action === 'remove_effect') {
      changeEffectMembership(message).then(sendResponse).catch(error => sendResponse({ error: error.message }));
      return true;
    }

    if (message.action === 'install_pack' || message.action === 'remove_pack') {
      changePackMembership(message).then(({ collection }) => sendResponse({ collection: catalogIds(collection) })).catch(error => sendResponse({ error: error.message }));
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
}
