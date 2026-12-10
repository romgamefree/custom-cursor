// Trails and click effects are two catalogs with the shape of the cursor
// catalog: groups keyed by slug, each with its items. Both are read from the
// website (libs/trails.json and libs/click-effects.json) and kept in storage;
// see syncEffectCatalogs in library.js.

export type TrailType = 'fade' | 'neon' | 'pixels' | 'stars' | 'flame' | 'dashes' | 'sprite';
export type Burst = 'ripple' | 'glow' | 'pixels' | 'stars' | 'hearts' | 'sparks' | 'slash';

interface EffectPreset {
  id: string;
  name: string;
  colors?: string[];
  symbol?: string;
}
// A 'sprite' trail scatters the picture in `svg`; every other kind is drawn by effects.js.
export interface TrailPreset extends EffectPreset {
  trail: TrailType;
  svg?: string;
}
export interface ClickPreset extends EffectPreset {
  burst: Burst;
}

export interface EffectGroup<Preset> {
  name: string;
  slug: string;
  order?: number;
  items: Preset[];
}
export type EffectCatalog<Preset> = Record<string, EffectGroup<Preset>>;
export type EffectKind = 'trail' | 'click';

export const NO_TRAIL = 'none';
export const NO_CLICK_EFFECT = 'none';

// How a removed effect is remembered in `removedEffects`.
export function effectKey(kind: EffectKind, id: string): string {
  return kind + '/' + id;
}

export function findPreset<Preset extends EffectPreset>(catalog: EffectCatalog<Preset> | undefined, id: string | undefined): Preset | undefined {
  for (const group of Object.values(catalog ?? {})) {
    const preset = group.items.find(candidate => candidate.id === id);
    if (preset) return preset;
  }
  return undefined;
}

// The groups in catalog order, without the effects the user removed.
export function availableGroups<Preset extends EffectPreset>(
  catalog: EffectCatalog<Preset>, kind: EffectKind, removed: readonly string[],
): EffectGroup<Preset>[] {
  return Object.values(catalog)
    .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity))
    .map(group => ({ ...group, items: group.items.filter(item => !removed.includes(effectKey(kind, item.id))) }))
    .filter(group => group.items.length > 0);
}

export function spriteUrl(svg: string): string {
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
