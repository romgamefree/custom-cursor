import Collections from './Collections.tsx';
import { NO_TRAIL, spriteUrl } from '../../lib/effect-catalog.ts';
import type { EffectGroup, TrailPreset } from '../../lib/effect-catalog.ts';

interface EffectLibraryProps {
  groups: EffectGroup<TrailPreset>[];
  selectedId: string | undefined;
  query: string;
  ready: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
}

export default function EffectLibrary({ groups, selectedId, query, ready, disabled, onSelect }: EffectLibraryProps) {
  const cards = groups.map(group => ({
    key: group.slug,
    name: group.name,
    cards: group.items.map(({ id, name, svg, symbol, colors }) => svg ? { id, name, image: spriteUrl(svg) } : { id, name, symbol, colors }),
  }));
  return <Collections label="Trails" groups={cards} query={query} selectedId={selectedId}
    noneLabel="No trail" emptyText="No trails found." ready={ready} disabled={disabled}
    onSelect={card => onSelect(card.id)} onSelectNone={() => onSelect(NO_TRAIL)} />;
}
