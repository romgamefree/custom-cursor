import { CURSOR_PACK_EFFECTS } from './cursor-pack-effects.ts';

export const CLICK_EFFECTS = [
  { id: 'ripple', name: 'Ripple', symbol: '\u25CE' },
  { id: 'glow', name: 'Glow', symbol: '\u25C9' },
  { id: 'pixels', name: 'Pixels', symbol: '\u25A6' },
  { id: 'stars', name: 'Stars', symbol: '\u2726' },
  { id: 'hearts', name: 'Hearts', symbol: '\u2665' },
  { id: 'sparks', name: 'Sparks', symbol: '\u2737' },
  { id: 'slash', name: 'Slash', symbol: '\u2571' },
] as const;

type Burst = typeof CLICK_EFFECTS[number]['id'];
type PackEffectId = typeof CURSOR_PACK_EFFECTS[number]['id'];
export const NO_CLICK_EFFECT = 'none';
export type ClickEffectChoice = Burst | PackEffectId | typeof NO_CLICK_EFFECT;

interface ClickPreset {
  id: Exclude<ClickEffectChoice, typeof NO_CLICK_EFFECT>;
  name: string;
  symbol: string;
  burst: Burst;
  colors?: readonly string[];
}

const basicEffects = CLICK_EFFECTS.map(effect => ({ ...effect, burst: effect.id }));
export const CLICK_EFFECT_COLLECTIONS: { name: string; presets: ClickPreset[] }[] = [
  { name: 'Basics', presets: basicEffects },
  {
    name: 'Cursor pack clicks',
    presets: CURSOR_PACK_EFFECTS.map(effect => ({
      id: effect.id,
      name: effect.name,
      burst: effect.click,
      colors: effect.colors,
      symbol: basicEffects.find(basic => basic.id === effect.click)?.symbol ?? '\u2726',
    })),
  },
];

export function findClickEffect(id: string | undefined): ClickPreset | undefined {
  for (const collection of CLICK_EFFECT_COLLECTIONS) {
    const effect = collection.presets.find(preset => preset.id === id);
    if (effect) return effect;
  }
  return undefined;
}
