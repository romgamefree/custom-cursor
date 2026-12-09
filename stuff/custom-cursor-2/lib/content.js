import { findClickEffect } from './click-effects.ts';
import { findParticleMotion } from './effect-motion.ts';
import { findEffectPreset } from './effect-catalog.ts';

export function initializeCursor() {
  if (globalThis.customCursorContentLoaded) return;
  globalThis.customCursorContentLoaded = true;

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

  function applyEffects(pack, presetId, settings) {
    if (!settings.effects || reducedMotion.matches) return;
    const motion = findParticleMotion(settings.selectedMotion);
    const preset = findEffectPreset(presetId) ?? pack?.effect ?? (motion ? { trail: 'fade', click: 'ripple' } : null);
    const clickPreset = settings.clickBurst ? findClickEffect(settings.selectedClickEffect) : undefined;
    const click = settings.clickBurst ? clickPreset?.burst ?? preset?.click : null;
    if (!preset && !click) return;
    globalThis.CursorEffects.set({
      ...preset,
      motion,
      click,
      clickColors: clickPreset?.colors,
      opacity: settings.opacity,
      effectSize: settings.effectSize,
      size: pack?.size || 32
    });
  }

  let refreshVersion = 0;
  async function refresh() {
    const version = ++refreshVersion;
    const { enabled = true, selected, effects = true, effectOpacity = 100, effectSize = 50, clickBurst = false, selectedClickEffect, selectedEffect, selectedMotion } = await chrome.storage.local.get(['enabled', 'selected', 'effects', 'effectOpacity', 'effectSize', 'clickBurst', 'selectedClickEffect', 'selectedEffect', 'selectedMotion']);
    if (version !== refreshVersion) return;
    removeCursorStyle();
    if (!enabled) return;
    applyCursor(selected);
    applyEffects(selected, selectedEffect, {
      effects,
      clickBurst,
      selectedClickEffect,
      selectedMotion,
      opacity: Math.max(0, Math.min(100, effectOpacity)) / 100,
      effectSize: Math.max(25, Math.min(100, effectSize)) / 50
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.enabled || changes.selected || changes.effects || changes.effectOpacity || changes.effectSize || changes.clickBurst || changes.selectedClickEffect || changes.selectedEffect || changes.selectedMotion)) refresh();
  });
  reducedMotion.addEventListener('change', refresh);
  addEventListener('pageshow', refresh);
  refresh();
}
