import Collections from './Collections.tsx';
import { CLICK_EFFECT_COLLECTIONS, NO_CLICK_EFFECT, findClickEffect } from '../../lib/click-effects.ts';
import type { ClickEffectChoice } from '../../lib/click-effects.ts';

interface ClickLibraryProps {
  choice: ClickEffectChoice;
  query: string;
  ready: boolean;
  disabled: boolean;
  onSelect: (choice: ClickEffectChoice) => void;
}

const groups = CLICK_EFFECT_COLLECTIONS.map(collection => ({
  key: collection.name,
  name: collection.name,
  cards: collection.presets.map(({ id, name, symbol, colors }) => ({ id, name, symbol, colors })),
}));

export default function ClickLibrary({ choice, query, ready, disabled, onSelect }: ClickLibraryProps) {
  return <Collections label="Click effects" groups={groups} query={query} selectedId={findClickEffect(choice)?.id}
    noneLabel="No click effect" emptyText="No click effects found." ready={ready} disabled={disabled}
    onSelect={card => onSelect(card.id)} onSelectNone={() => onSelect(NO_CLICK_EFFECT)} />;
}
