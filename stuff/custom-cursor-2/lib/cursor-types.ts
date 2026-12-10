import type { ClickPreset, EffectCatalog, TrailPreset } from './effect-catalog.ts';

export type CursorId = string | number;
export interface CursorAsset {
  path: string;
  offsetSizeX?: number;
  offsetSizeY?: number;
  pressed?: string;
  frames?: string[];
}
export interface CursorPack {
  id: CursorId;
  name: string;
  image?: string;
  cursor: CursorAsset;
  pointer: CursorAsset;
  size?: number;
}
export interface CursorCollection {
  id: CursorId;
  slug: string;
  name: string;
  order?: number;
  items?: CursorPack[];
}
export type CursorCollections = Record<string, CursorCollection>;
export interface StatusMessage {
  text?: string;
  type?: 'error' | 'success';
}
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export interface CursorStorage {
  collection: CursorCollections;
  selected: CursorPack | null;
  size: number | string;
  effects: boolean;
  enabled: boolean;
  // The cursor (`selected`), the trail and the click effect are chosen
  // independently; each of the two effects has its own opacity and size.
  selectedEffect: string;        // trail id, or NO_TRAIL
  selectedMotion: string;        // how the trail's particles move
  effectOpacity: number;
  effectSize: number;
  selectedClickEffect: string;   // click effect id, or NO_CLICK_EFFECT
  clickOpacity: number;
  clickSize: number;
  // The two effect catalogs as read from the website, and the keys (see
  // effectKey) of the effects the user removed from them.
  trails: EffectCatalog<TrailPreset>;
  clickEffects: EffectCatalog<ClickPreset>;
  removedEffects: string[];
}

export type CursorStorageChanges = {
  [Key in keyof CursorStorage]?: { newValue?: CursorStorage[Key] };
};
