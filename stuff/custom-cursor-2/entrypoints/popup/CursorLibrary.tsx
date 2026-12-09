import SearchField from './SearchField.tsx';
import type { CursorCollections, CursorPack } from '../../lib/cursor-types.ts';
import { useState } from 'react';
import { USER_COLLECTION } from '../../lib/library.js';

interface CursorLibraryProps {
  collections: CursorCollections;
  hidden: boolean;
  selected: CursorPack | null;
  ready: boolean;
  disabled: boolean;
  onSelect: (pack: CursorPack) => void;
}


export default function CursorLibrary({ collections, hidden, selected, ready, disabled, onSelect }: CursorLibraryProps) {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const search = query.trim().toLowerCase();
  const mineSlug = USER_COLLECTION.slug;
  const builtIn = Object.entries(collections)
    .filter(([slug]) => slug !== mineSlug)
    .sort(([, a], [, b]) => (a.order ?? Infinity) - (b.order ?? Infinity));
  const groups = [
    { slug: mineSlug, name: 'My cursors', packs: collections[mineSlug]?.items ?? [] },
    ...builtIn.map(([slug, group]) => ({ slug, name: group.name, packs: group.items ?? [] })),
  ];
  const visible = groups.map(group => ({
    ...group,
    packs: group.packs.filter(pack => (pack.name + ' ' + group.name).toLowerCase().includes(search)),
  })).filter(group => group.packs.length || (ready && !search && group.slug === mineSlug));

  function toggleCollection(slug: string) {
    setCollapsed(previous => {
      const next = new Set(previous);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  return (
    <section className="library" aria-label="Cursor library" hidden={hidden}>
      <div className="library-tools">
        <SearchField id="search-input" label="Search cursors" value={query} onChange={value => {
          setQuery(value);
          setCollapsed(new Set());
        }} />
      </div>
      <div className="collections" aria-busy={!ready}>
        {!ready && !visible.length && <p className="empty">Loading cursors…</p>}
        {ready && !visible.length && <p className="empty">No cursors found.</p>}
        {visible.map(({ slug, name, packs }) => <section className="collection-section" key={slug}>
          <h2 className="collection-title">
            <button type="button" className="collection-toggle" aria-expanded={!collapsed.has(slug)} onClick={() => toggleCollection(slug)}>
              <span>{name} <span className="effect-count">{packs.length}</span></span><svg className="collection-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
            </button>
          </h2>
          <div className="cursor-grid" hidden={collapsed.has(slug)}>
            {!packs.length && <p className="empty collection-empty">Your saved cursors will appear here.</p>}
            {packs.map(pack => <button type="button" key={pack.id} title={pack.name} aria-pressed={selected?.id === pack.id}
              className={'cursor-card' + (selected?.id === pack.id ? ' selected' : '')} disabled={disabled} onClick={() => onSelect(pack)}>
              <span className="card-preview"><img src={pack.image || pack.cursor?.path} alt="" loading="lazy" /></span>
              <span className="card-name">{pack.name}</span>
              {selected?.id === pack.id && <span className="effect-check" aria-hidden="true">&#10003;</span>}
            </button>)}
          </div>
        </section>)}
      </div>
    </section>
  );
}
