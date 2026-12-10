import Collections from './Collections.tsx';
import { EFFECT_COLLECTIONS, NO_TRAIL, findEffectPreset } from '../../lib/effect-catalog.ts';

interface EffectLibraryProps {
  selectedEffect: string;
  query: string;
  ready: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
}

const groups = EFFECT_COLLECTIONS.map(collection => ({
  key: collection.name,
  name: collection.name,
  cards: collection.presets.map(preset => preset.kind === 'svg'
    ? { id: preset.id, name: preset.name, image: preset.sprite }
    : { id: preset.id, name: preset.name, symbol: preset.symbol, colors: preset.colors }),
}));

export default function EffectLibrary({ selectedEffect, query, ready, disabled, onSelect }: EffectLibraryProps) {
  return <Collections label="Trails" groups={groups} query={query} selectedId={findEffectPreset(selectedEffect)?.id}
    noneLabel="No trail" emptyText="No trails found." ready={ready} disabled={disabled}
    onSelect={card => onSelect(card.id)} onSelectNone={() => onSelect(NO_TRAIL)} />;
}
