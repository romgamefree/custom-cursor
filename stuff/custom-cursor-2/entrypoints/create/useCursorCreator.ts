import { errorMessage } from '../../lib/cursor-types.ts';
import type { CursorCollections, CursorId, CursorPack, CursorStorage, CursorStorageChanges, StatusMessage } from '../../lib/cursor-types.ts';
import type { PatchSlot, SlotName } from './cursorImage.ts';
import { browser } from 'wxt/browser';
import { useEffect, useRef, useState } from 'react';
import { CursorMaker } from '../../lib/cursor-maker.js';
import { USER_COLLECTION } from '../../lib/library.js';
import { emptySlot, useFigure } from './cursorImage.ts';

type CursorMessage =
  | { action: 'install_pack'; category: typeof USER_COLLECTION; pack: CursorPack; select: true }
  | { action: 'remove_pack'; id: CursorId };


async function send(message: CursorMessage) {
  const response = await browser.runtime.sendMessage({ ...message, slug: USER_COLLECTION.slug });
  if (response?.error) throw new Error(response.error);
  return response;
}

export function useCursorCreator() {
  const [slots, setSlots] = useState(() => ({ cursor: emptySlot(), pointer: emptySlot() }));
  const [active, setActive] = useState<SlotName>('cursor');
  const [name, setName] = useState('');
  const [connection, setConnection] = useState<'checking' | 'ready' | 'error'>('checking');
  const [mine, setMine] = useState<CursorPack[]>([]);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(new Set<CursorId>());
  const [status, setStatus] = useState<StatusMessage>({});
  const suggestedName = useRef('');
  const pictureRequest = useRef({ cursor: 0, pointer: 0 });

  const slot = slots[active];
  const cursor = useFigure(slots.cursor);
  const pointer = useFigure(slots.pointer) ?? cursor;
  const shown = active === 'cursor' ? cursor : pointer;
  const packName = name.trim() || 'My cursor';

  const patch: PatchSlot = (which, update) => {
    setSlots(previous => ({ ...previous, [which]: { ...previous[which], ...update(previous[which]) } }));
  };

  function showError(error: unknown) {
    setStatus({ text: errorMessage(error), type: 'error' });
  }

  useEffect(() => {
    const storage = browser.storage.local;
    let active = true;
    let changed = false;
    const showMine = (collection: CursorCollections | undefined) => setMine(collection?.[USER_COLLECTION.slug]?.items ?? []);
    const onChange: Parameters<typeof storage.onChanged.addListener>[0] = changes => {
      if (!changes.collection) return;
      changed = true;
      showMine((changes as CursorStorageChanges).collection?.newValue);
    };
    storage.onChanged.addListener(onChange);
    storage.get('collection').then(values => {
      if (!active) return;
      if (!changed) showMine((values as Partial<CursorStorage>).collection);
      setConnection('ready');
    }).catch(error => {
      if (!active) return;
      setConnection('error');
      showError(error);
    });
    return () => { active = false; storage.onChanged.removeListener(onChange); };
  }, []);

  async function setPicture(file: File | undefined, which: SlotName) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return showError(new Error('That file is not a picture.'));
    if (file.size > 20 * 1024 * 1024) return showError(new Error('That picture is larger than 20 MB.'));
    const request = ++pictureRequest.current[which];
    try {
      const original = await CursorMaker.load(file);
      if (request !== pictureRequest.current[which]) return;
      patch(which, () => ({ ...emptySlot(), original, plain: !CursorMaker.hasTransparency(original) }));
      if (which === 'cursor') {
        const previousSuggestion = suggestedName.current;
        const suggestion = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 40);
        suggestedName.current = suggestion;
        setName(previous => ['', previousSuggestion].includes(previous.trim()) ? suggestion : previous);
      }
      setStatus({});
    } catch {
      if (request === pictureRequest.current[which]) showError(new Error('The browser could not read that picture.'));
    }
  }

  useEffect(() => {
    function paste(event: ClipboardEvent) {
      const file = Array.from(event.clipboardData?.files ?? []).find(item => item.type.startsWith('image/'));
      if (file) void setPicture(file, active);
    }
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [active]);

  async function add() {
    if (!cursor) return;
    setBusy(true);
    try {
      const pack = await CursorMaker.pack({ name: packName, cursor, pointer });
      await send({ action: 'install_pack', category: USER_COLLECTION, pack, select: true });
      setStatus({ text: '“' + packName + '” added and switched on. Find it under My cursors in the extension.', type: 'success' });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  async function remove(pack: CursorPack) {
    setRemoving(previous => new Set(previous).add(pack.id));
    try {
      await send({ action: 'remove_pack', id: pack.id });
      setStatus({ text: 'Removed “' + pack.name + '”.' });
    } catch (error) {
      showError(error);
    } finally {
      setRemoving(previous => {
        const next = new Set(previous);
        next.delete(pack.id);
        return next;
      });
    }
  }

  async function download() {
    if (!shown) return;
    try {
      const file = packName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cursor';
      const link = document.createElement('a');
      link.href = await CursorMaker.toDataUrl(shown.art);
      link.download = file + '-' + active + '.png';
      link.click();
    } catch (error) {
      showError(error);
    }
  }

  function discardPointer() {
    pictureRequest.current.pointer++;
    patch('pointer', emptySlot);
  }

  return {
    active, setActive, slot, shown, cursor, pointer, patch, showError, setPicture, discardPointer,
    connection, name, setName, busy, add, download, status, mine, removing, remove,
  };
}
