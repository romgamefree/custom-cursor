import type { CursorCollections, CursorPack } from './cursor-types.ts';

export const CURSOR_SITE_URL: string;
export const USER_COLLECTION: { id: string; slug: string; name: string };
export function scalePack(pack: CursorPack, size: number): Promise<CursorPack>;
export function syncSiteCollections(): Promise<CursorCollections>;
export function syncEffectCatalogs(): Promise<void>;
