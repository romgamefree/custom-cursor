import Collections from './Collections.tsx';
import { NO_CLICK_EFFECT } from '../../lib/effect-catalog.ts';
import type { ClickPreset, EffectGroup } from '../../lib/effect-catalog.ts';

interface ClickLibraryProps {
  groups: EffectGroup<ClickPreset>[];
  selectedId: string | undefined;
  query: string;
  ready: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
}

export default function ClickLibrary({ groups, selectedId, query, ready, disabled, onSelect }: ClickLibraryProps) {
  const cards = groups.map(group => ({
    key: group.slug,
    name: group.name,
    cards: group.items.map(({ id, name, symbol, colors }) => ({ id, name, symbol, colors })),
  }));
  return <Collections label="Click effects" groups={cards} query={query} selectedId={selectedId}
    noneLabel="No click effect" emptyText="No click effects found." ready={ready} disabled={disabled}
    onSelect={card => onSelect(card.id)} onSelectNone={() => onSelect(NO_CLICK_EFFECT)} />;
}
