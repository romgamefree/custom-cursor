import type { Point } from '../../lib/cursor-maker.js';
import { useMemo } from 'react';
import { CursorMaker } from '../../lib/cursor-maker.js';

export type SlotName = typeof SLOT_NAMES[number];
export interface CursorSlot {
  original: ImageData | null;
  plain: boolean;
  tolerance: number;
  points: Point[];
  zoom: number;
  dx: number;
  dy: number;
  outline: boolean;
  hotspot: Point | null;
}
export interface CursorFigure {
  cut: ImageData;
  art: HTMLCanvasElement;
  view: HTMLCanvasElement;
  hotspot: Point;
}
export interface PreviewImage {
  src: string;
  sharp: string;
  srcSet: string;
}
export type PatchSlot = (slot: SlotName, update: (previous: CursorSlot) => Partial<CursorSlot>) => void;


export const { SIZE } = CursorMaker;
export const STAGE_SCALE = 2;
export const VIEW_SCALE = STAGE_SCALE * Math.min(2, Math.ceil(devicePixelRatio || 1));
export const PREVIEW_SIZE = 32;
export const SLOT_NAMES = ['cursor', 'pointer'] as const;
export const emptySlot = (): CursorSlot => ({ original: null, plain: false, tolerance: 18, points: [], zoom: 1, dx: 0, dy: 0, outline: false, hotspot: null });
export const clamp = (value: number) => Math.min(SIZE - 1, Math.max(0, value));
export function moveHotspot(point: Point | null, map: (value: number, axis: 0 | 1) => number): Point | null {
  return point && [clamp(Math.round(map(point[0], 0))), clamp(Math.round(map(point[1], 1)))];
}

export function useFigure(slot: CursorSlot): CursorFigure | null {
  const { original, plain, tolerance, points, zoom, dx, dy, outline, hotspot } = slot;
  const cut = useMemo(() => original && (plain ? CursorMaker.removeBackground(original, { tolerance, points }) : original), [original, plain, tolerance, points]);
  const art = useMemo(() => cut && CursorMaker.compose(cut, { zoom, dx, dy, outline }), [cut, zoom, dx, dy, outline]);
  const view = useMemo(() => cut && CursorMaker.compose(cut, { zoom, dx, dy, outline }, VIEW_SCALE), [cut, zoom, dx, dy, outline]);
  const automatic = useMemo(() => art && CursorMaker.hotspot(art), [art]);
  return useMemo(() => cut && art && view && automatic ? { cut, art, view, hotspot: hotspot ?? automatic } : null, [cut, art, view, hotspot, automatic]);
}

export async function previewImage(art: HTMLCanvasElement | undefined): Promise<PreviewImage | null> {
  if (!art) return null;
  const [src, sharp] = await Promise.all([CursorMaker.toDataUrl(art, PREVIEW_SIZE), CursorMaker.toDataUrl(art, PREVIEW_SIZE * 2)]);
  return { src, sharp, srcSet: src + ' 1x, ' + sharp + ' 2x' };
}

export function previewCursor(image: PreviewImage | null | undefined, figure: CursorFigure | null, fallback: string) {
  if (!image || !figure) return undefined;
  const point = figure.hotspot.map(value => Math.floor(value * PREVIEW_SIZE / SIZE)).join(' ');
  return 'image-set(url("' + image.src + '") 1x, url("' + image.sharp + '") 2x) ' + point + ', ' + fallback;
}
