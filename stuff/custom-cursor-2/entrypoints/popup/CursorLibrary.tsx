import Collections from './Collections.tsx';
import type { CursorCollections, CursorPack } from '../../lib/cursor-types.ts';
import { USER_COLLECTION } from '../../lib/library.js';

interface CursorLibraryProps {
  collections: CursorCollections;
  query: string;
  selected: CursorPack | null;
  ready: boolean;
  disabled: boolean;
  onSelect: (pack: CursorPack) => void;
  onReset: () => void;
}

export default function CursorLibrary({ collections, query, selected, ready, disabled, onSelect, onReset }: CursorLibraryProps) {
  const mine = USER_COLLECTION.slug;
  const card = (pack: CursorPack) => ({ id: pack.id, name: pack.name, image: pack.image || pack.cursor?.path, pack });
  // The cursors people made themselves come first, then the catalog in its own order.
  const builtIn = Object.entries(collections)
    .filter(([slug]) => slug !== mine)
    .sort(([, a], [, b]) => (a.order ?? Infinity) - (b.order ?? Infinity));
  const groups = [
    { key: mine, name: 'My cursors', cards: (collections[mine]?.items ?? []).map(card), placeholder: 'Your saved cursors will appear here.' },
    ...builtIn.map(([slug, group]) => ({ key: slug, name: group.name, cards: (group.items ?? []).map(card) })),
  ];
  return <Collections label="Cursors" groups={groups} query={query} selectedId={selected?.id}
    noneLabel="Default cursor" emptyText="No cursors found." ready={ready} disabled={disabled}
    onSelect={chosen => onSelect(chosen.pack)} onSelectNone={onReset} />;
}
