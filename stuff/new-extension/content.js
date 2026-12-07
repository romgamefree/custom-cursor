(() => {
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
    document.documentElement.style.removeProperty('cursor');
    document.body?.style.removeProperty('cursor');
  }

  const cursorValue = (asset, path, fallback) => `url("${path}") ${asset.offsetSizeX || 0} ${asset.offsetSizeY || 0}, ${fallback}`;

  // Chrome does not animate cursor images, so an animated pack is a list of
  // frames swapped on a timer. The rules read the current image from a custom
  // property, and each tick rewrites that property in our own stylesheet. The
  // timer only runs while the pointer is over this document and the tab is visible.
  function animateFrames(declaration, tracks, fps) {
    const animated = tracks
      .map(([name, asset, fallback]) => [name, [asset.path, ...(asset.frames || [])].map(path => cursorValue(asset, path, fallback))])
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

  // `effects` is the popup switch: off means the plain cursor and pointer only.
  // With it on, the pressed images always apply; trails, click bursts and frame
  // animation also respect the system's reduced-motion setting.
  function applyCursor(pack, effects) {
    removeCursorStyle();
    if (!pack?.cursor?.path || !pack?.pointer?.path) return;
    const targets = state => POINTER_TARGETS.map(target => `body ${target}${state}`).join(', ');
    const rules = [
      `:root { --vcc-cursor: ${cursorValue(pack.cursor, pack.cursor.path, 'auto')}; --vcc-pointer: ${cursorValue(pack.pointer, pack.pointer.path, 'pointer')}; }`,
      'html, body, body select { cursor: var(--vcc-cursor) !important; }',
      `${targets('')} { cursor: var(--vcc-pointer) !important; }`
    ];
    if (effects && pack.cursor.pressed) rules.push(`html:active, html:active body { cursor: ${cursorValue(pack.cursor, pack.cursor.pressed, 'auto')} !important; }`);
    if (effects && pack.pointer.pressed) rules.push(`${targets(':active')} { cursor: ${cursorValue(pack.pointer, pack.pointer.pressed, 'pointer')} !important; }`);

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = rules.join(' ');
    (document.head || document.documentElement).append(style);

    if (!effects || reducedMotion.matches) return;
    const root = style.sheet?.cssRules[0]?.style;
    if (root) stopFrames = animateFrames(root, [['--vcc-cursor', pack.cursor, 'auto'], ['--vcc-pointer', pack.pointer, 'pointer']], pack.fps || DEFAULT_FPS);
    if (pack.effect) globalThis.CursorEffects.set({ ...pack.effect, size: pack.size || 32 });
  }

  let refreshVersion = 0;
  async function refresh() {
    const version = ++refreshVersion;
    const { selected, effects = true } = await chrome.storage.local.get(['selected', 'effects']);
    if (version === refreshVersion) applyCursor(selected, effects);
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.selected || changes.effects)) refresh();
  });
  reducedMotion.addEventListener('change', refresh);
  addEventListener('pageshow', refresh);
  refresh();
})();
