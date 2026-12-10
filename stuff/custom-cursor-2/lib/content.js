import { findParticleMotion } from './effect-motion.ts';
import { findPreset, spriteUrl } from './effect-catalog.ts';

export function initializeCursor() {
  if (globalThis.customCursorContentLoaded) return;
  globalThis.customCursorContentLoaded = true;

  // A page outlives the extension's code. When the extension is updated or
  // reloaded, the copy of this script already running in an open tab is cut
  // off from storage and keeps showing the cursor and trail it last heard of,
  // while a new copy is injected beside it: two trails at once. So a copy
  // announces itself with a DOM event, which older copies can still hear, and
  // they retire. A copy also retires on its own once the extension is gone
  // (switched off or removed), when no newer copy will arrive to tell it.
  // The extension's ID is in the name so another cursor extension is left alone.
  const RETIRE_EVENT = 'custom-cursor:retire:' + chrome.runtime.id;
  let retired = false;
  dispatchEvent(new Event(RETIRE_EVENT));

  if (window === window.top && location.origin === 'https://custom-cursor-4tf.pages.dev') {
    const publishExtensionId = () => {
      document.documentElement.setAttribute('data-custom-cursor-extension-id', chrome.runtime.id);
    };
    if (document.documentElement) publishExtensionId();
    else document.addEventListener('DOMContentLoaded', publishExtensionId, { once: true });
  }

  const STYLE_ID = 'vanilla-custom-cursor';
  const POINTER_TARGETS = ['a', 'button', '[role="button"]', 'input', 'textarea', 'select'];
  const DEFAULT_FPS = 6;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let stopFrames = null;

  function removeCursorStyle() {
    stopFrames?.();
    stopFrames = null;
    globalThis.CursorEffects.set(null);
    document.querySelector(`#${STYLE_ID}`)?.remove();
    document.documentElement?.style.removeProperty('cursor');
    document.body?.style.removeProperty('cursor');
  }

  // `sharpPath` is the same image with more pixels, for high-density screens.
  // The hotspot is given in cursor pixels either way.
  const cursorValue = (asset, path, sharpPath, fallback) => {
    const image = sharpPath ? `image-set(url("${path}") 1x, url("${sharpPath}") ${asset.sharp.scale}x)` : `url("${path}")`;
    return `${image} ${asset.offsetSizeX || 0} ${asset.offsetSizeY || 0}, ${fallback}`;
  };
  const baseValue = (asset, fallback) => cursorValue(asset, asset.path, asset.sharp?.path, fallback);
  const pressedValue = (asset, fallback) => cursorValue(asset, asset.pressed, asset.sharp?.pressed, fallback);

  // Chrome does not animate cursor images, so an animated pack is a list of
  // frames swapped on a timer. The rules read the current image from a custom
  // property, and each tick rewrites that property in our own stylesheet. The
  // timer only runs while the pointer is over this document and the tab is visible.
  function animateFrames(declaration, tracks, fps) {
    const animated = tracks
      .map(([name, asset, fallback]) => [name, [baseValue(asset, fallback), ...(asset.frames || []).map((path, frame) => cursorValue(asset, path, asset.sharp?.frames?.[frame], fallback))]])
      .filter(([, values]) => values.length > 1);
    if (!animated.length) return null;

    let timer = 0;
    let index = 0;
    const step = () => {
      index++;
      for (const [name, values] of animated) declaration.setProperty(name, values[index % values.length]);
    };
    const start = () => {
      if (!timer && !document.hidden) timer = setInterval(step, 1000 / fps);
    };
    const stop = () => {
      clearInterval(timer);
      timer = 0;
    };
    const whenHidden = () => document.hidden && stop();

    addEventListener('pointermove', start, { capture: true, passive: true });
    document.documentElement.addEventListener('mouseleave', stop);
    document.addEventListener('visibilitychange', whenHidden);
    return () => {
      stop();
      removeEventListener('pointermove', start, { capture: true });
      document.documentElement.removeEventListener('mouseleave', stop);
      document.removeEventListener('visibilitychange', whenHidden);
    };
  }

  function applyCursor(pack) {
    const hasCursor = pack?.cursor?.path && pack?.pointer?.path;
    if (!hasCursor) return;
    const targets = state => POINTER_TARGETS.map(target => `body ${target}${state}`).join(', ');
    const rules = [
      `:root { --vcc-cursor: ${baseValue(pack.cursor, 'auto')}; --vcc-pointer: ${baseValue(pack.pointer, 'pointer')}; }`,
      'html, body, body select { cursor: var(--vcc-cursor) !important; }',
      `${targets('')} { cursor: var(--vcc-pointer) !important; }`
    ];
    if (pack.cursor.pressed) rules.push(`html:active, html:active body { cursor: ${pressedValue(pack.cursor, 'auto')} !important; }`);
    if (pack.pointer.pressed) rules.push(`${targets(':active')} { cursor: ${pressedValue(pack.pointer, 'pointer')} !important; }`);

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = rules.join(' ');
    (document.head || document.documentElement).append(style);

    if (reducedMotion.matches) return;
    const root = style.sheet?.cssRules[0]?.style;
    if (root) stopFrames = animateFrames(root, [['--vcc-cursor', pack.cursor, 'auto'], ['--vcc-pointer', pack.pointer, 'pointer']], pack.fps || DEFAULT_FPS);
  }

  // The cursor, the trail and the click effect are three separate choices: a
  // trail or click effect shows with any cursor, including the browser's own.
  const WATCHED = ['enabled', 'selected', 'effects', 'selectedEffect', 'selectedMotion', 'effectOpacity', 'effectSize', 'selectedClickEffect', 'clickOpacity', 'clickSize'];
  // The catalogs the two choices are looked up in. They are read with the rest but not watched.
  const CATALOGS = ['trails', 'clickEffects'];
  const opacity = (percent = 100) => Math.max(0, Math.min(100, percent)) / 100;
  const scale = (value = 50) => Math.max(25, Math.min(100, value)) / 50;

  function applyEffects(saved) {
    if (saved.effects === false || reducedMotion.matches) return;
    const trail = findPreset(saved.trails, saved.selectedEffect);
    const click = findPreset(saved.clickEffects, saved.selectedClickEffect);
    if (!trail && !click) return;
    globalThis.CursorEffects.set({
      size: saved.selected?.size || 32,
      trail: trail && {
        type: trail.trail,
        colors: trail.colors,
        sprite: trail.svg && spriteUrl(trail.svg),
        motion: findParticleMotion(saved.selectedMotion),
        // Where a trail leaves the picture belongs to the cursor, not to the trail.
        origin: saved.selected?.effect?.origin,
        opacity: opacity(saved.effectOpacity),
        scale: scale(saved.effectSize)
      },
      click: click && {
        type: click.burst,
        colors: click.colors,
        opacity: opacity(saved.clickOpacity),
        scale: scale(saved.clickSize)
      }
    });
  }

  function retire() {
    if (retired) return;
    retired = true;
    removeCursorStyle();
    globalThis.CursorEffects.destroy();
    removeEventListener(RETIRE_EVENT, retire);
    removeEventListener('pageshow', refresh);
    removeEventListener('focus', retireIfOrphaned);
    document.removeEventListener('visibilitychange', retireIfOrphaned);
    reducedMotion.removeEventListener('change', refresh);
  }

  // `chrome.runtime.id` disappears when this script's extension context is invalidated.
  function retireIfOrphaned() {
    if (!chrome.runtime?.id) retire();
  }

  let refreshVersion = 0;
  async function refresh() {
    retireIfOrphaned();
    if (retired) return;
    const version = ++refreshVersion;
    const saved = await chrome.storage.local.get([...WATCHED, ...CATALOGS]);
    if (retired || version !== refreshVersion) return;
    removeCursorStyle();
    if (saved.enabled === false) return;
    applyCursor(saved.selected);
    applyEffects(saved);
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && WATCHED.some(key => changes[key])) refresh();
  });
  reducedMotion.addEventListener('change', refresh);
  addEventListener('pageshow', refresh);
  addEventListener(RETIRE_EVENT, retire);
  addEventListener('focus', retireIfOrphaned);
  document.addEventListener('visibilitychange', retireIfOrphaned);
  refresh();
}
