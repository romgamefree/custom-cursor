import type { ClickEffectChoice } from './click-effects.ts';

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
  effectOpacity: number;
  effectSize: number;
  clickBurst: boolean;
  selectedClickEffect: ClickEffectChoice;
  selectedEffect: string;
  selectedMotion: string;
}

export type CursorStorageChanges = {
  [Key in keyof CursorStorage]?: { newValue?: CursorStorage[Key] };
};
