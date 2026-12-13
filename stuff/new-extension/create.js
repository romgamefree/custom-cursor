// The create-your-cursor page. Runs unchanged on the website and inside the
// extension: keep stuff/new-extension/create.js identical (npm run sync:creator).
//
// Either way a finished pack goes to the extension's service worker as an
// `install_pack` message. On the website that message is addressed to the
// extension's id; inside the extension it is an ordinary internal message.

(() => {
  const DEFAULT_EXTENSION_ID = 'jdmjkpkkhbepkcpeepojhpfbgncopflb';
  const SITE_CREATOR = 'https://custom-cursor-4tf.pages.dev/create.html';
  const COLLECTION = { id: 'user', slug: 'my-cursors', name: 'My cursors' };
  const STAGE_SCALE = 2;                       // the 128px art is shown at 256px
  // The enlarged view is drawn from the picture at the screen's own resolution,
  // not by stretching the 128px art, which would look blurred.
  const VIEW_SCALE = STAGE_SCALE * Math.min(2, Math.ceil(globalThis.devicePixelRatio || 1));
  const PREVIEW_SIZE = 32;
  const MAX_FILE_BYTES = 20 * 1024 * 1024;
  const SIZE = CursorMaker.SIZE;
  const inExtension = Boolean(globalThis.chrome?.runtime?.id);
  const $ = selector => document.querySelector(selector);

  const elements = {
    extension: $('#extension-state'),
    tabs: [...document.querySelectorAll('.tabs [data-slot]')],
    picture: $('.workspace .panel'),
    dropzone: $('#dropzone'),
    dropzoneHint: $('#dropzone-hint'),
    file: $('#file-input'),
    editor: $('#editor'),
    source: $('#source-canvas'),
    plain: $('#plain-input'),
    tolerance: $('#tolerance-input'),
    undo: $('#undo-button'),
    ai: $('#ai-button'),
    aiLink: $('#ai-link'),
    original: $('#original-button'),
    zoom: $('#zoom-input'),
    outline: $('#outline-input'),
    corner: $('#corner-input'),
    center: $('#center-button'),
    replace: $('#replace-button'),
    discard: $('#discard-button'),
    stage: $('#stage'),
    art: $('#art-canvas'),
    marker: $('#hotspot-marker'),
    stageHint: $('#stage-hint'),
    autoHotspot: $('#auto-hotspot-button'),
    chips: { cursor: [$('#chip-cursor-light'), $('#chip-cursor-dark')], pointer: [$('#chip-pointer-light'), $('#chip-pointer-dark')] },
    tryArea: $('#try-area'),
    tryTargets: [$('#try-link'), $('#try-button')],
    name: $('#name-input'),
    add: $('#add-button'),
    download: $('#download-button'),
    status: $('#status'),
    mineEmpty: $('#mine-empty'),
    mineList: $('#mine-list')
  };

  // One slot per image. `cut` is the picture after background removal, `art`
  // the finished 128px canvas and `view` the same thing drawn larger for the
  // editor; all are rebuilt from the settings.
  const emptySlot = () => ({ original: null, ai: null, plain: false, tolerance: 18, points: [], zoom: 1, dx: 0, dy: 0, outline: false, corner: 'none', hotspot: null, cut: null, art: null, view: null });
  const slots = { cursor: emptySlot(), pointer: emptySlot() };
  let active = 'cursor';
  let connected = false;
  let busy = false;
  let suggestedName = '';                      // the name last filled in from a file name

  function setStatus(text, state = 'info') {
    elements.status.dataset.state = state;
    elements.status.textContent = text;
  }

  // ------------------------------------------------------------ extension

  function extensionId() {
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    return (local && new URLSearchParams(location.search).get('extensionId')) ||
      document.documentElement.getAttribute('data-custom-cursor-extension-id') ||
      DEFAULT_EXTENSION_ID;
  }

  function send(message) {
    return new Promise((resolve, reject) => {
      const runtime = globalThis.chrome?.runtime;
      if (!runtime?.sendMessage) return reject(new Error('Extension not found'));
      const done = response => {
        if (runtime.lastError) return reject(new Error(runtime.lastError.message || 'The extension did not respond.'));
        if (response?.error) return reject(new Error(response.error));
        resolve(response || {});
      };
      if (inExtension) runtime.sendMessage(message, done);
      else runtime.sendMessage(extensionId(), message, done);
    });
  }

  async function loadCollections() {
    if (inExtension) return (await chrome.storage.local.get('collection')).collection || {};
    return (await send({ action: 'get_config' })).collection || {};
  }

  function renderMine(collections) {
    const packs = collections?.[COLLECTION.slug]?.items || [];
    elements.mineEmpty.hidden = packs.length > 0;
    elements.mineList.replaceChildren(...packs.map(pack => {
      const item = document.createElement('li');
      const image = Object.assign(new Image(), { src: pack.image, alt: '' });
      const name = Object.assign(document.createElement('span'), { textContent: pack.name, title: pack.name });
      const remove = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Remove' });
      remove.setAttribute('aria-label', `Remove ${pack.name}`);
      remove.addEventListener('click', async () => {
        remove.disabled = true;
        try {
          renderMine((await send({ action: 'remove_pack', slug: COLLECTION.slug, id: pack.id })).collection);
          setStatus(`Removed “${pack.name}”.`);
        } catch (error) {
          remove.disabled = false;
          setStatus(error.message, 'error');
        }
      });
      item.append(image, name, remove);
      return item;
    }));
  }

  async function connect() {
    try {
      renderMine(await loadCollections());
      connected = true;
      elements.extension.textContent = 'Extension connected';
      elements.extension.dataset.state = 'ready';
    } catch {
      connected = false;
      elements.extension.textContent = 'Extension not connected';
      elements.extension.dataset.state = 'error';
      setStatus('Install the Custom Cursor extension to add your cursor. You can still download it as a PNG.');
    }
    elements.extension.hidden = inExtension && connected;
    refreshButtons();
  }

  // ------------------------------------------------------------- pipeline

  function rebuild(slot, cut) {
    if (cut || !slot.cut) {
      const base = slot.ai || slot.original;
      slot.cut = slot.plain ? CursorMaker.removeBackground(base, slot) : base;
    }
    slot.art = CursorMaker.compose(slot.cut, slot);
    slot.view = CursorMaker.compose(slot.cut, slot, VIEW_SCALE);
  }

  // What a cursor or pointer finally is. The pointer falls back to the cursor
  // picture until it gets one of its own.
  function figure(name) {
    const slot = slots[name].original ? slots[name] : slots.cursor;
    return slot.art ? { art: slot.art, view: slot.view, hotspot: slot.hotspot || (slot.corner === 'none' ? CursorMaker.hotspot(slot.art) : CursorMaker.CORNER_POINT) } : null;
  }

  // A click point the user placed follows the picture when it moves or zooms.
  function moveHotspot(slot, map) {
    if (slot.hotspot && slot.corner === 'none') slot.hotspot = map(slot.hotspot).map(value => Math.min(SIZE - 1, Math.max(0, Math.round(value))));
  }

  let frame = 0;
  let cutChanged = false;
  function update({ cut = false } = {}) {
    cutChanged ||= cut;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const slot = slots[active];
      if (slot.original) rebuild(slot, cutChanged);
      cutChanged = false;
      render();
    });
  }

  // --------------------------------------------------------------- render

  function refreshButtons() {
    const ready = Boolean(slots.cursor.art) && !busy;
    elements.add.disabled = !ready || !connected;
    elements.download.disabled = !ready;
  }

  let previewRequest = 0;
  async function refreshPreviews() {
    const request = ++previewRequest;
    const figures = { cursor: figure('cursor'), pointer: figure('pointer') };
    // Like the extension, each preview comes with a version twice as detailed for high-density screens.
    const urls = {};
    const sharp = {};
    for (const name of ['cursor', 'pointer']) {
      urls[name] = figures[name] && await CursorMaker.toDataUrl(figures[name].art, PREVIEW_SIZE);
      sharp[name] = figures[name] && await CursorMaker.toDataUrl(figures[name].art, PREVIEW_SIZE * 2);
    }
    if (request !== previewRequest) return;

    const value = (name, fallback) => {
      if (!urls[name]) return '';
      const [x, y] = figures[name].hotspot.map(point => Math.floor(point / (SIZE / PREVIEW_SIZE)));
      return `image-set(url("${urls[name]}") 1x, url("${sharp[name]}") 2x) ${x} ${y}, ${fallback}`;
    };
    for (const name of ['cursor', 'pointer']) {
      for (const image of elements.chips[name]) {
        if (urls[name]) Object.assign(image, { src: urls[name], srcset: `${urls[name]} 1x, ${sharp[name]} 2x` });
        else for (const attribute of ['src', 'srcset']) image.removeAttribute(attribute);
      }
    }
    elements.tryArea.style.cursor = value('cursor', 'auto');
    for (const target of elements.tryTargets) target.style.cursor = value('pointer', 'pointer');
  }

  function render() {
    const slot = slots[active];
    for (const tab of elements.tabs) tab.setAttribute('aria-selected', String(tab.dataset.slot === active));
    elements.dropzone.hidden = Boolean(slot.original);
    elements.editor.hidden = !slot.original;
    elements.dropzoneHint.textContent = active === 'cursor'
      ? 'PNG, JPEG or WebP'
      : 'Shown over links and buttons. Leave empty to use the cursor picture.';

    if (slot.original) {
      elements.source.width = slot.cut.width;
      elements.source.height = slot.cut.height;
      elements.source.getContext('2d').putImageData(slot.cut, 0, 0);
      elements.plain.checked = slot.plain;
      elements.tolerance.value = slot.tolerance;
      elements.tolerance.disabled = !slot.plain;
      elements.undo.disabled = !slot.points.length;
      elements.original.disabled = !slot.plain && !slot.ai;
      elements.zoom.value = Math.round(slot.zoom * 100);
      elements.outline.checked = slot.outline;
      elements.corner.value = slot.corner;
      elements.discard.hidden = active === 'cursor';
    }

    const shown = figure(active);
    const context = elements.art.getContext('2d');
    context.clearRect(0, 0, elements.art.width, elements.art.height);
    if (shown) context.drawImage(shown.view, 0, 0);
    elements.marker.hidden = !shown;
    if (shown) {
      elements.marker.style.left = `${(shown.hotspot[0] + 0.5) * STAGE_SCALE}px`;
      elements.marker.style.top = `${(shown.hotspot[1] + 0.5) * STAGE_SCALE}px`;
    }
    elements.stage.classList.toggle('editable', Boolean(slot.original));
    elements.stageHint.textContent = !slots.cursor.original
      ? 'Your cursor appears here.'
      : slot.original ? 'Drag to move. Click to set the click point (pink dot).' : 'The pointer uses the cursor picture.';
    elements.autoHotspot.disabled = !slot.original || !slot.hotspot;
    refreshButtons();
    refreshPreviews();
  }

  // -------------------------------------------------------------- picture

  async function setPicture(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setStatus('That file is not a picture.', 'error');
    if (file.size > MAX_FILE_BYTES) return setStatus('That picture is larger than 20 MB.', 'error');
    let original;
    try {
      original = await CursorMaker.load(file);
    } catch {
      return setStatus('The browser could not read that picture.', 'error');
    }
    // A picture that is not already cut out gets its plain background removed.
    slots[active] = { ...emptySlot(), original, plain: !CursorMaker.hasTransparency(original) };
    // The cursor is named after its file until the user types a name of their own.
    if (active === 'cursor' && [suggestedName, ''].includes(elements.name.value.trim())) {
      suggestedName = (file.name || '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 40);
      elements.name.value = suggestedName;
    }
    setStatus('');
    update({ cut: true });
  }

  elements.file.addEventListener('change', () => {
    setPicture(elements.file.files[0]);
    elements.file.value = '';
  });
  for (const type of ['dragenter', 'dragover']) {
    elements.picture.addEventListener(type, event => {
      event.preventDefault();
      elements.dropzone.classList.add('over');
    });
  }
  for (const type of ['dragleave', 'drop']) elements.picture.addEventListener(type, () => elements.dropzone.classList.remove('over'));
  elements.picture.addEventListener('drop', event => {
    event.preventDefault();
    setPicture(event.dataTransfer.files[0]);
  });
  document.addEventListener('paste', event => {
    const file = [...(event.clipboardData?.files || [])].find(item => item.type.startsWith('image/'));
    if (file) setPicture(file);
  });

  for (const tab of elements.tabs) {
    tab.addEventListener('click', () => {
      active = tab.dataset.slot;
      render();
    });
  }

  // ----------------------------------------------------------- background

  elements.source.addEventListener('click', event => {
    const slot = slots[active];
    const scale = slot.cut.width / elements.source.clientWidth;
    slot.points.push([event.offsetX * scale, event.offsetY * scale]);
    slot.plain = true;
    update({ cut: true });
  });
  elements.plain.addEventListener('change', () => {
    slots[active].plain = elements.plain.checked;
    update({ cut: true });
  });
  elements.tolerance.addEventListener('input', () => {
    slots[active].tolerance = Number(elements.tolerance.value);
    update({ cut: true });
  });
  elements.undo.addEventListener('click', () => {
    slots[active].points.pop();
    update({ cut: true });
  });
  elements.original.addEventListener('click', () => {
    Object.assign(slots[active], { plain: false, points: [], ai: null });
    update({ cut: true });
  });

  // The AI tool only exists on the website (create-ai.js); the extension links there.
  if (typeof CursorMakerAI !== 'undefined') {
    elements.ai.hidden = false;
    elements.ai.addEventListener('click', async () => {
      const slot = slots[active];
      elements.ai.disabled = true;
      try {
        const result = await CursorMakerAI.removeBackground(slot.original, text => setStatus(text));
        if (slot !== slots[active]) return;
        Object.assign(slot, { ai: result, plain: false, points: [] });
        setStatus('Background removed.', 'success');
        update({ cut: true });
      } catch (error) {
        setStatus(`AI background removal failed: ${error.message}`, 'error');
      } finally {
        elements.ai.disabled = false;
      }
    });
  } else if (inExtension) {
    elements.aiLink.hidden = false;
    elements.aiLink.href = SITE_CREATOR;
  }

  // ------------------------------------------------------------------ fit

  elements.zoom.addEventListener('input', () => {
    const slot = slots[active];
    const zoom = Number(elements.zoom.value) / 100;
    const ratio = zoom / slot.zoom;
    const centre = [SIZE / 2 + slot.dx, SIZE / 2 + slot.dy];
    moveHotspot(slot, point => point.map((value, axis) => centre[axis] + (value - centre[axis]) * ratio));
    slot.zoom = zoom;
    update();
  });
  elements.outline.addEventListener('change', () => {
    slots[active].outline = elements.outline.checked;
    update();
  });
  elements.corner.addEventListener('change', () => {
    const slot = slots[active];
    slot.corner = elements.corner.value;
    slot.hotspot = null;
    update();
  });
  elements.center.addEventListener('click', () => {
    const slot = slots[active];
    moveHotspot(slot, ([x, y]) => [x - slot.dx, y - slot.dy]);
    Object.assign(slot, { dx: 0, dy: 0 });
    update();
  });
  elements.replace.addEventListener('click', () => elements.file.click());
  elements.discard.addEventListener('click', () => {
    slots[active] = emptySlot();
    render();
  });

  // Dragging the stage moves the picture; a click without movement places the click point.
  let drag = null;
  elements.stage.addEventListener('pointerdown', event => {
    const slot = slots[active];
    if (!slot.original || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, dx: slot.dx, dy: slot.dy, hotspot: slot.hotspot, moved: false };
    elements.stage.setPointerCapture(event.pointerId);
  });
  elements.stage.addEventListener('pointermove', event => {
    if (!drag) return;
    const [byX, byY] = [(event.clientX - drag.x) / STAGE_SCALE, (event.clientY - drag.y) / STAGE_SCALE];
    if (!drag.moved && Math.hypot(byX, byY) < 2) return;
    drag.moved = true;
    elements.stage.classList.add('dragging');
    const slot = slots[active];
    Object.assign(slot, { dx: drag.dx + byX, dy: drag.dy + byY, hotspot: drag.hotspot });
    moveHotspot(slot, ([x, y]) => [x + byX, y + byY]);
    update();
  });
  elements.stage.addEventListener('pointerup', event => {
    if (!drag) return;
    if (!drag.moved) {
      const box = elements.stage.getBoundingClientRect();
      slots[active].hotspot = [event.clientX - box.left, event.clientY - box.top].map(value => Math.min(SIZE - 1, Math.max(0, Math.floor(value / STAGE_SCALE))));
      update();
    }
    drag = null;
    elements.stage.classList.remove('dragging');
  });
  elements.stage.addEventListener('pointercancel', () => {
    drag = null;
    elements.stage.classList.remove('dragging');
  });
  elements.autoHotspot.addEventListener('click', () => {
    slots[active].hotspot = null;
    update();
  });

  // --------------------------------------------------------------- output

  const packName = () => elements.name.value.trim() || 'My cursor';

  elements.add.addEventListener('click', async () => {
    busy = true;
    refreshButtons();
    try {
      const name = packName();
      const pack = await CursorMaker.pack({ name, cursor: figure('cursor'), pointer: figure('pointer') });
      const { collection } = await send({ action: 'install_pack', slug: COLLECTION.slug, category: COLLECTION, pack, select: true });
      renderMine(collection);
      setStatus(`“${name}” added and switched on. Find it under My cursors in the extension.`, 'success');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      busy = false;
      refreshButtons();
    }
  });

  // Saves the image of the open tab. One file per click: a page that starts
  // several downloads at once gets a permission prompt.
  elements.download.addEventListener('click', async () => {
    const file = packName().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cursor';
    Object.assign(document.createElement('a'), { href: await CursorMaker.toDataUrl(figure(active).art), download: `${file}-${active}.png` }).click();
  });

  elements.art.width = elements.art.height = SIZE * VIEW_SCALE;
  render();
  connect();
})();
