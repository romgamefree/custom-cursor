import type { Point } from '../../lib/cursor-maker.js';
import type { CursorFigure, CursorSlot, PatchSlot, SlotName } from './cursorImage.ts';
import { useLayoutEffect, useRef, useState } from 'react';
import { CURSOR_SITE_URL } from '../../lib/library.js';
import { SIZE, SLOT_NAMES, moveHotspot } from './cursorImage.ts';

interface PictureEditorProps {
  active: SlotName;
  setActive: (slot: SlotName) => void;
  slot: CursorSlot;
  shown: CursorFigure | null;
  setPicture: (file: File | undefined, slot: SlotName) => Promise<void>;
  patch: PatchSlot;
  discardPointer: () => void;
}


export default function PictureEditor({ active, setActive, slot, shown, setPicture, patch, discardPointer }: PictureEditorProps) {
  const [over, setOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const sourceCanvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = sourceCanvas.current;
    if (!canvas || !shown?.cut || !slot.original) return;
    const { cut } = shown;
    canvas.width = cut.width;
    canvas.height = cut.height;
    canvas.getContext('2d')?.putImageData(cut, 0, 0);
  }, [shown?.cut, slot.original]);

  return (
    <section className="panel" aria-label="Picture"
      onDragOver={event => { event.preventDefault(); setOver(true); }}
      onDragLeave={event => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setOver(false); }}
      onDrop={event => { event.preventDefault(); setOver(false); void setPicture(event.dataTransfer.files[0], active); }}>
      <div className="tabs" role="tablist" aria-label="Which image to edit">
        {SLOT_NAMES.map(which => <button key={which} type="button" role="tab" aria-selected={active === which} onClick={() => setActive(which)}>
          {which === 'cursor' ? 'Cursor' : <>Pointer <small>optional</small></>}
        </button>)}
      </div>
      <label className={'dropzone' + (over ? ' over' : '')} hidden={Boolean(slot.original)}>
        <input ref={fileInput} id="file-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
          void setPicture(event.currentTarget.files?.[0], active);
          event.target.value = '';
        }} />
        <strong>Drop a picture here, paste one, or choose a file</strong>
        <span>{active === 'cursor' ? 'PNG, JPEG or WebP' : 'Shown over links and buttons. Leave empty to use the cursor picture.'}</span>
      </label>
      {slot.original && <div id="editor">
        <canvas ref={sourceCanvas} id="source-canvas" className="checker" title="Click an area to erase it" onClick={event => {
          const box = event.currentTarget.getBoundingClientRect();
          const cut = shown?.cut;
          if (!cut) return;
          const point: Point = [(event.clientX - box.left) * cut.width / box.width, (event.clientY - box.top) * cut.height / box.height];
          patch(active, previous => ({ plain: true, points: [...previous.points, point] }));
        }} />
        <fieldset>
          <legend>Background</legend>
          <label className="check"><input type="checkbox" checked={slot.plain} onChange={event => {
            const plain = event.target.checked;
            patch(active, () => ({ plain }));
          }} /> Remove plain background</label>
          <label className="slider">Tolerance <input type="range" min="1" max="60" value={slot.tolerance} disabled={!slot.plain} onChange={event => {
            const tolerance = Number(event.target.value);
            patch(active, () => ({ tolerance }));
          }} /></label>
          <p className="hint">Click the picture to erase another area of the same colour.</p>
          <div className="buttons">
            <button type="button" disabled={!slot.points.length} onClick={() => patch(active, previous => ({ points: previous.points.slice(0, -1) }))}>Undo click</button>
            <a className="button" href={new URL('create.html', CURSOR_SITE_URL).href} target="_blank" rel="noopener">Remove background with AI on the website</a>
            <button type="button" disabled={!slot.plain} onClick={() => patch(active, () => ({ plain: false, points: [] }))}>Use original</button>
          </div>
        </fieldset>
        <fieldset>
          <legend>Fit</legend>
          <label className="slider">Zoom <input type="range" min="40" max="250" value={Math.round(slot.zoom * 100)} onChange={event => {
            const zoom = Number(event.target.value) / 100;
            patch(active, previous => {
              const centre: Point = [SIZE / 2 + previous.dx, SIZE / 2 + previous.dy];
              const hotspot = moveHotspot(previous.hotspot, (value, axis) => centre[axis] + (value - centre[axis]) * zoom / previous.zoom);
              return { zoom, hotspot };
            });
          }} /></label>
          <label className="check"><input type="checkbox" checked={slot.outline} onChange={event => {
            const outline = event.target.checked;
            patch(active, () => ({ outline }));
          }} /> Sticker outline</label>
          <div className="buttons">
            <button type="button" onClick={() => patch(active, previous => ({
              dx: 0, dy: 0, hotspot: moveHotspot(previous.hotspot, (value, axis) => value - (axis === 0 ? previous.dx : previous.dy))
            }))}>Re-centre</button>
            <button type="button" onClick={() => fileInput.current?.click()}>Replace picture</button>
            {active === 'pointer' && <button type="button" onClick={discardPointer}>Remove picture</button>}
          </div>
        </fieldset>
      </div>}
    </section>
  );
}
