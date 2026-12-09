import { CURSOR_PACK_EFFECTS } from './cursor-pack-effects.ts';
import { generatedTrailCollections } from './generated-trails.ts';
import seedPod from '../assets/effects/seed-pod.svg?raw';
import coralBloom from '../assets/effects/coral-bloom.svg?raw';
import orbitRing from '../assets/effects/orbit-ring.svg?raw';
import iceShard from '../assets/effects/ice-shard.svg?raw';

type Trail = 'fade' | 'neon' | 'pixels' | 'stars' | 'flame' | 'dashes';
type Burst = 'ripple' | 'glow' | 'pixels' | 'stars' | 'hearts' | 'sparks' | 'slash';

interface EffectPresetBase {
  id: string;
  name: string;
  colors: readonly string[];
  click: Burst;
}

type EffectPreset =
  | (EffectPresetBase & { kind: 'animation'; trail: Trail; symbol: string })
  | (EffectPresetBase & { kind: 'svg'; trail: 'sprite'; sprite: string });

interface EffectCollection {
  name: string;
  presets: EffectPreset[];
}

function spriteUrl(svg: string): string {
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export const EFFECT_COLLECTIONS: EffectCollection[] = [
  {
    name: 'Color animations',
    presets: [
      { kind: 'animation', id: 'soft-glow', name: 'Soft glow', symbol: '\u25CE', colors: ['#ad80e8', '#edbaff'], trail: 'fade', click: 'ripple' },
      { kind: 'animation', id: 'neon-flow', name: 'Neon flow', symbol: '\u224B', colors: ['#6654ec', '#37dfdb'], trail: 'neon', click: 'glow' },
    ],
  },
  {
    name: 'Glitter and motion',
    presets: [
      { kind: 'animation', id: 'starlight', name: 'Starlight', symbol: '\u2726', colors: ['#a082f5', '#f4c95c'], trail: 'stars', click: 'stars' },
      { kind: 'animation', id: 'pixel-pop', name: 'Pixel pop', symbol: '\u25A6', colors: ['#a750d2', '#ee83d3'], trail: 'pixels', click: 'pixels' },
      { kind: 'animation', id: 'ember', name: 'Ember', symbol: '\u2666', colors: ['#e86128', '#ffb355'], trail: 'flame', click: 'sparks' },
      { kind: 'animation', id: 'speed-lines', name: 'Speed lines', symbol: '\u2261', colors: ['#4279d5', '#64c6f5'], trail: 'dashes', click: 'slash' },
    ],
  },
  {
    name: 'Botanical SVG',
    presets: [
      { kind: 'svg', id: 'seed-pod', name: 'Seed pod', sprite: spriteUrl(seedPod), colors: ['#65cba1', '#a5dc78'], trail: 'sprite', click: 'ripple' },
      { kind: 'svg', id: 'coral-bloom', name: 'Coral bloom', sprite: spriteUrl(coralBloom), colors: ['#f38e84', '#853f72'], trail: 'sprite', click: 'hearts' },
    ],
  },
  {
    name: 'Orbit SVG',
    presets: [
      { kind: 'svg', id: 'orbit-ring', name: 'Orbit ring', sprite: spriteUrl(orbitRing), colors: ['#a8a2ff', '#5c3ba3'], trail: 'sprite', click: 'glow' },
      { kind: 'svg', id: 'ice-shard', name: 'Ice shard', sprite: spriteUrl(iceShard), colors: ['#82d1ee', '#3a77ae'], trail: 'sprite', click: 'sparks' },
    ],
  },
  {
    name: 'Cursor pack trails',
    presets: CURSOR_PACK_EFFECTS.flatMap(effect => 'trail' in effect ? [{
      ...effect,
      kind: 'animation' as const,
      symbol: '\u2726',
    }] : []),
  },
  ...generatedTrailCollections.map(({ name, presets }): EffectCollection => ({
    name,
    presets: presets.map(({ svg, colors, ...preset }) => ({
      ...preset,
      kind: 'svg',
      trail: 'sprite',
      colors: [...colors],
      sprite: spriteUrl(svg),
    })),
  })),
];

export const DEFAULT_EFFECT = 'follow-cursor';

export function findEffectPreset(id: string) {
  for (const collection of EFFECT_COLLECTIONS) {
    const preset = collection.presets.find(candidate => candidate.id === id);
    if (preset) return preset;
  }
  return undefined;
}

export function filterEffectCollections(collections: EffectCollection[], query: string): EffectCollection[] {
  const search = query.trim().toLowerCase();
  if (!search) return collections;
  return collections.map(collection => ({
    ...collection,
    presets: collection.presets.filter(preset =>
      (collection.name + ' ' + preset.name).toLowerCase().includes(search)),
  })).filter(collection => collection.presets.length > 0);
}
