import { errorMessage } from '../../lib/cursor-types.ts';
import type { CursorCollections, CursorPack, CursorStorage, CursorStorageChanges, StatusMessage } from '../../lib/cursor-types.ts';
import { browser } from 'wxt/browser';
import { useEffect, useRef, useState } from 'react';
import { syncEffectCatalogs, syncSiteCollections } from '../../lib/library.js';
import { NO_CLICK_EFFECT, NO_TRAIL, availableGroups, findPreset } from '../../lib/effect-catalog.ts';
import type { ClickPreset, EffectCatalog, TrailPreset } from '../../lib/effect-catalog.ts';
import { useSliderWrites } from './useSliderWrites.ts';

type StorageChanges = Parameters<Parameters<typeof storage.onChanged.addListener>[0]>[0];


const storage = browser.storage.local;
// The cursor, the trail and the click effect are chosen separately. Turning
// the extension off puts all three back to these defaults.
const defaultTrailSettings = {
  selectedEffect: NO_TRAIL,
  selectedMotion: '',
  effectOpacity: 100,
  effectSize: 50,
};
const defaultClickSettings: Pick<CursorStorage, 'selectedClickEffect' | 'clickOpacity' | 'clickSize'> = {
  selectedClickEffect: NO_CLICK_EFFECT,
  clickOpacity: 100,
  clickSize: 50,
};
const SAVED_KEYS: (keyof CursorStorage)[] = [
  'collection', 'selected', 'size', 'enabled', 'effects',
  'selectedEffect', 'selectedMotion', 'effectOpacity', 'effectSize',
  'selectedClickEffect', 'clickOpacity', 'clickSize',
  'trails', 'clickEffects', 'removedEffects',
];

async function askBackground(message: { action: string; pack?: CursorPack; size?: number }): Promise<{ applied?: boolean }> {
  const response = await browser.runtime.sendMessage(message);
  if (response?.error) throw new Error(response.error);
  return response ?? {};
}

export function useCursorWorkspace() {
  const [collections, setCollections] = useState<CursorCollections>({});
  const [selected, setSelected] = useState<CursorPack | null>(null);
  const [size, setSize] = useState(32);
  const [enabled, setEnabled] = useState(true);
  const [powerChanging, setPowerChanging] = useState(false);
  const [effects, setEffects] = useState(true);
  const [opacity, setOpacity] = useState(100);
  const [effectSize, setEffectSize] = useState(50);
  const [clickOpacity, setClickOpacity] = useState(100);
  const [clickSize, setClickSize] = useState(50);
  const [selectedClickEffect, setSelectedClickEffect] = useState(NO_CLICK_EFFECT);
  const [trails, setTrails] = useState<EffectCatalog<TrailPreset>>({});
  const [clickEffects, setClickEffects] = useState<EffectCatalog<ClickPreset>>({});
  const [removedEffects, setRemovedEffects] = useState<string[]>([]);
  const [selectedEffect, setSelectedEffect] = useState(NO_TRAIL);
  const [selectedMotion, setSelectedMotion] = useState('');
  const [status, setStatus] = useState<StatusMessage>({});
  const [ready, setReady] = useState(false);
  const request = useRef(0);
  const pendingPack = useRef<CursorPack | null>(null);
  const { sliderEvents, hasPendingSlider, cancelSlider } = useSliderWrites(showError);

  useEffect(() => {
    let active = true;
    const changed = new Set();
    function onChange(rawChanges: StorageChanges) {
      const changes = rawChanges as CursorStorageChanges;
      for (const key of Object.keys(changes)) changed.add(key);
      if (changes.collection) setCollections(changes.collection.newValue ?? {});
      if (changes.selected) setSelected(changes.selected.newValue ?? null);
      if (changes.size && !hasPendingSlider('size')) setSize(Number(changes.size.newValue) || 32);
      if (changes.enabled) setEnabled(changes.enabled.newValue ?? true);
      if (changes.effects) setEffects(changes.effects.newValue ?? true);
      if (changes.effectOpacity && !hasPendingSlider('effectOpacity')) setOpacity(changes.effectOpacity.newValue ?? 100);
      if (changes.effectSize && !hasPendingSlider('effectSize')) setEffectSize(changes.effectSize.newValue ?? 50);
      if (changes.selectedMotion) setSelectedMotion(changes.selectedMotion.newValue ?? '');
      if (changes.selectedEffect) setSelectedEffect(changes.selectedEffect.newValue ?? NO_TRAIL);
      if (changes.selectedClickEffect) setSelectedClickEffect(changes.selectedClickEffect.newValue ?? NO_CLICK_EFFECT);
      if (changes.clickOpacity && !hasPendingSlider('clickOpacity')) setClickOpacity(changes.clickOpacity.newValue ?? 100);
      if (changes.clickSize && !hasPendingSlider('clickSize')) setClickSize(changes.clickSize.newValue ?? 50);
      if (changes.trails) setTrails(changes.trails.newValue ?? {});
      if (changes.clickEffects) setClickEffects(changes.clickEffects.newValue ?? {});
      if (changes.removedEffects) setRemovedEffects(changes.removedEffects.newValue ?? []);
    }
    storage.onChanged.addListener(onChange);
    storage.get(SAVED_KEYS).then(values => {
      if (!active) return;
      const saved = values as Partial<CursorStorage>;
      if (!changed.has('collection')) setCollections(saved.collection ?? {});
      if (!changed.has('selected')) setSelected(saved.selected ?? null);
      if (!changed.has('size')) setSize(Number(saved.size) || 32);
      if (!changed.has('enabled')) setEnabled(saved.enabled ?? true);
      if (!changed.has('effects')) setEffects(saved.effects ?? true);
      if (!changed.has('effectOpacity')) setOpacity(saved.effectOpacity ?? 100);
      if (!changed.has('effectSize')) setEffectSize(saved.effectSize ?? 50);
      if (!changed.has('selectedMotion')) setSelectedMotion(saved.selectedMotion ?? '');
      if (!changed.has('selectedEffect')) setSelectedEffect(saved.selectedEffect ?? NO_TRAIL);
      if (!changed.has('selectedClickEffect')) setSelectedClickEffect(saved.selectedClickEffect ?? NO_CLICK_EFFECT);
      if (!changed.has('clickOpacity')) setClickOpacity(saved.clickOpacity ?? 100);
      if (!changed.has('clickSize')) setClickSize(saved.clickSize ?? 50);
      if (!changed.has('trails')) setTrails(saved.trails ?? {});
      if (!changed.has('clickEffects')) setClickEffects(saved.clickEffects ?? {});
      if (!changed.has('removedEffects')) setRemovedEffects(saved.removedEffects ?? []);
      // What was stored last time can be used at once; checking the website
      // for changes goes on behind it and must not hold the popup up.
      if (Object.keys(saved.collection ?? {}).length) setReady(true);
    }).then(() => Promise.all([syncSiteCollections(), syncEffectCatalogs()])).catch(error => {
      if (active) setStatus({ text: 'Could not load cursors: ' + errorMessage(error), type: 'error' });
    }).finally(() => { if (active) setReady(true); });
    return () => { active = false; storage.onChanged.removeListener(onChange); };
  }, []);

  async function apply(pack: CursorPack, pixels: number) {
    const current = ++request.current;
    pendingPack.current = pack;
    setStatus({ text: 'Applying ' + pack.name + '\u2026' });
    try {
      const source = Object.values(collections).flatMap(group => group.items ?? []).find(item => item.id === pack.id) ?? pack;
      // The service worker makes and stores the cursor, so it is applied even if this popup closes first.
      const { applied } = await askBackground({ action: 'apply_cursor', pack: source, size: pixels });
      if (applied && current === request.current) setStatus({ text: 'Applied "' + pack.name + '"', type: 'success' });
    } catch (error) {
      if (current === request.current) showError(error);
    } finally {
      if (current === request.current) pendingPack.current = null;
    }
  }

  function showError(error: unknown) {
    setStatus({ text: errorMessage(error), type: 'error' });
  }

  function resetCursor() {
    request.current++;
    pendingPack.current = null;
    cancelSlider('size');
    askBackground({ action: 'clear_cursor' }).then(() => setStatus({ text: 'Default cursor restored' })).catch(showError);
  }

  function saveCursorSize(pixels: number) {
    const pack = pendingPack.current ?? selected;
    return pack ? apply(pack, pixels) : storage.set({ size: pixels });
  }

  async function toggleEnabled(nextEnabled: boolean) {
    setPowerChanging(true);
    try {
      if (nextEnabled) {
        await storage.set({ enabled: true, effects: true });
        setStatus({ text: 'Custom Cursor is on' });
        return;
      }
      request.current++;
      pendingPack.current = null;
      cancelSlider('size');
      cancelSlider('effectOpacity');
      cancelSlider('effectSize');
      cancelSlider('clickOpacity');
      cancelSlider('clickSize');
      await askBackground({ action: 'clear_cursor' });
      await storage.set({
        enabled: false, selected: null, size: 32, effects: true,
        rotator: { status: false, type: 'time', value: 30 },
        ...defaultTrailSettings,
        ...defaultClickSettings,
      });
      setSize(32);
      setOpacity(defaultTrailSettings.effectOpacity);
      setEffectSize(defaultTrailSettings.effectSize);
      setClickOpacity(defaultClickSettings.clickOpacity);
      setClickSize(defaultClickSettings.clickSize);
      setStatus({ text: 'Off \u2014 defaults restored' });
    } catch (error) {
      showError(error);
    } finally {
      setPowerChanging(false);
    }
  }

  function selectCursor(pack: CursorPack) {
    cancelSlider('size');
    void apply(pack, size);
  }

  // Choosing one of the three never changes the other two.
  function selectClickEffect(choice: string) {
    const values: Partial<CursorStorage> = choice === NO_CLICK_EFFECT ? { selectedClickEffect: choice } : { selectedClickEffect: choice, effects: true };
    const name = findPreset(clickEffects, choice)?.name;
    storage.set(values).then(() => setStatus(name ? { text: 'Applied "' + name + '" click effect', type: 'success' } : { text: 'Click effect removed' })).catch(showError);
  }

  function selectEffect(id: string) {
    const values: Partial<CursorStorage> = id === NO_TRAIL ? { selectedEffect: id } : { selectedEffect: id, effects: true };
    const name = findPreset(trails, id)?.name;
    storage.set(values).then(() => setStatus(name ? { text: 'Applied "' + name + '" trail', type: 'success' } : { text: 'Trail removed' })).catch(showError);
  }

  function selectMotion(id: string) {
    storage.set({ selectedMotion: id, effects: true }).catch(showError);
  }

  // Switches trails and click effects off together without forgetting which ones were chosen.
  function toggleEffects(nextEffects: boolean) {
    storage.set({ effects: nextEffects }).then(() => setStatus({ text: nextEffects ? 'Effects on' : 'Effects off' })).catch(showError);
  }

  return {
    trail: findPreset(trails, selectedEffect),
    click: findPreset(clickEffects, selectedClickEffect),
    trailGroups: availableGroups(trails, 'trail', removedEffects),
    clickGroups: availableGroups(clickEffects, 'click', removedEffects),
    collections, selected, size, enabled, powerChanging, effects, opacity, effectSize, clickOpacity, clickSize, selectedMotion, ready, status,
    sliders: {
      size: sliderEvents('size', setSize, saveCursorSize),
      opacity: sliderEvents('effectOpacity', setOpacity, value => storage.set({ effectOpacity: value })),
      effectSize: sliderEvents('effectSize', setEffectSize, value => storage.set({ effectSize: value })),
      clickOpacity: sliderEvents('clickOpacity', setClickOpacity, value => storage.set({ clickOpacity: value })),
      clickSize: sliderEvents('clickSize', setClickSize, value => storage.set({ clickSize: value })),
    },
    selectCursor, selectClickEffect, selectEffect, selectMotion, resetCursor, toggleEnabled, toggleEffects, showError,
  };
}
