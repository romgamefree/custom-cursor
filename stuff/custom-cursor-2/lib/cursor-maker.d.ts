import type { CursorPack } from './cursor-types.ts';

export type Point = [number, number];
interface ComposedCursor {
  art: HTMLCanvasElement;
  hotspot: Point;
}
export const CursorMaker: {
  SIZE: number;
  load(blob: Blob): Promise<ImageData>;
  hasTransparency(image: ImageData): boolean;
  removeBackground(image: ImageData, settings: { tolerance: number; points: Point[] }): ImageData;
  compose(image: ImageData, settings: { zoom: number; dx: number; dy: number; outline: boolean }, scale?: number): HTMLCanvasElement;
  hotspot(art: HTMLCanvasElement): Point;
  toDataUrl(art: HTMLCanvasElement, size?: number): Promise<string>;
  pack(input: { name: string; cursor: ComposedCursor; pointer: ComposedCursor | null }): Promise<CursorPack>;
};
