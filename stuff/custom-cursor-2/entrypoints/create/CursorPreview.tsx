import type { PointerEvent, ReactNode } from 'react';
import type { Point } from '../../lib/cursor-maker.js';
import type { CursorFigure, CursorSlot, PatchSlot, PreviewImage, SlotName } from './cursorImage.ts';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SIZE, STAGE_SCALE, VIEW_SCALE, PREVIEW_SIZE, SLOT_NAMES, clamp, moveHotspot, previewImage, previewCursor } from './cursorImage.ts';

interface CursorPreviewProps {
  active: SlotName;
  slot: CursorSlot;
  shown: CursorFigure | null;
  cursor: CursorFigure | null;
  pointer: CursorFigure | null;
  patch: PatchSlot;
  showError: (error: unknown) => void;
  children: ReactNode;
}
interface StageDrag {
  id: number;
  which: SlotName;
  x: number;
  y: number;
  dx: number;
  dy: number;
  hotspot: Point | null;
  moved: boolean;
}


export default function CursorPreview({ active, slot, shown, cursor, pointer, patch, showError, children }: CursorPreviewProps) {
  const [dragging, setDragging] = useState(false);
  const [previews, setPreviews] = useState<Partial<Record<SlotName, PreviewImage | null>>>({});
  const artCanvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<StageDrag | null>(null);
  const cursorArt = cursor?.art;
  const pointerArt = pointer?.art;

  useLayoutEffect(() => {
    const canvas = artCanvas.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (shown?.view) context.drawImage(shown.view, 0, 0);
  }, [shown?.view]);

  useEffect(() => {
    let current = true;
    Promise.all([previewImage(cursorArt), previewImage(pointerArt)]).then(([cursor, pointer]) => {
      if (current) setPreviews({ cursor, pointer });
    }).catch(error => { if (current) showError(error); });
    return () => { current = false; };
  }, [cursorArt, pointerArt]);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!slot.original || event.button !== 0 || drag.current) return;
    drag.current = { id: event.pointerId, which: active, x: event.clientX, y: event.clientY, dx: slot.dx, dy: slot.dy, hotspot: slot.hotspot, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const offset: Point = [(event.clientX - start.x) / STAGE_SCALE, (event.clientY - start.y) / STAGE_SCALE];
    if (!start.moved && Math.hypot(...offset) < 2) return;
    start.moved = true;
    setDragging(true);
    patch(start.which, () => ({
      dx: start.dx + offset[0],
      dy: start.dy + offset[1],
      hotspot: moveHotspot(start.hotspot, (value, axis) => value + offset[axis])
    }));
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    if (event.type === 'pointerup' && !start.moved) {
      const box = event.currentTarget.getBoundingClientRect();
      const hotspot: Point = [
        clamp(Math.floor((event.clientX - box.left) / STAGE_SCALE)),
        clamp(Math.floor((event.clientY - box.top) / STAGE_SCALE)),
      ];
      patch(start.which, () => ({ hotspot }));
    }
    drag.current = null;
    setDragging(false);
  }

  const cursorStyle = previewCursor(previews.cursor, cursor, 'auto');
  const pointerStyle = previewCursor(previews.pointer, pointer, 'pointer');

  return (
    <section className="panel" aria-label="Result">
      <div id="stage" className={'stage checker' + (slot.original ? ' editable' : '') + (dragging ? ' dragging' : '')}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}>
        <canvas ref={artCanvas} id="art-canvas" width={SIZE * VIEW_SCALE} height={SIZE * VIEW_SCALE} />
        {shown && <i id="hotspot-marker" style={{ left: (shown.hotspot[0] + 0.5) * STAGE_SCALE, top: (shown.hotspot[1] + 0.5) * STAGE_SCALE }} />}
      </div>
      <p className="hint" id="stage-hint">{slot.original ? 'Drag to move. Click to set the click point (pink dot).' :
        cursor ? 'The pointer uses the cursor picture.' : 'Your cursor appears here.'}</p>
      <div className="buttons"><button type="button" disabled={!slot.hotspot} onClick={() => patch(active, () => ({ hotspot: null }))}>Auto click point</button></div>
      <div className="chips" aria-label="Actual size preview">
        {['light', 'dark'].map(theme => <span key={theme} className={'chip ' + theme}>
          {SLOT_NAMES.map(which => <img key={which} src={previews[which]?.src} srcSet={previews[which]?.srcSet}
            alt={which + ' at 32px on a ' + theme + ' page'} width={PREVIEW_SIZE} height={PREVIEW_SIZE} />)}
        </span>)}
      </div>
      <div className="try" style={{ cursor: cursorStyle }}>
        <p>Move the mouse here to try it.</p>
        <p><a href="#" style={{ cursor: pointerStyle }} onClick={event => event.preventDefault()}>A link</a>{' '}
          <button type="button" style={{ cursor: pointerStyle }}>A button</button></p>
      </div>
      {children}
    </section>
  );
}
