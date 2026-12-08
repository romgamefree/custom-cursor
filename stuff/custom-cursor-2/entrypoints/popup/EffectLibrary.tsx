import SearchField from './SearchField.tsx';
import { filterEffectCollections, SVG_COLLECTIONS } from '../../lib/effect-catalog.ts';

interface EffectLibraryProps {
  selectedEffect: string;
  ready: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (id: string) => void;
}

export default function EffectLibrary({ selectedEffect, ready, query, onQueryChange, onSelect }: EffectLibraryProps) {
  const collections = filterEffectCollections(SVG_COLLECTIONS, query);
  return (
    <section className="effects-view library" aria-label="SVG effect collections">
      <div className="library-tools">
        <SearchField id="effect-search" label="Search effects" value={query} onChange={onQueryChange} />
      </div>
      <div className="collections" aria-busy={!ready}>
        {ready && !collections.length && <p className="empty">No SVG effects found.</p>}
        {collections.map(collection => <details className="effect-collection" key={collection.name} open>
          <summary className="effect-collection-title">
            <span>{collection.name} <span className="effect-count">({collection.presets.length})</span></span>
            <svg className="collection-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
          </summary>
          <div className="cursor-grid">
            {collection.presets.map(preset => {
              if (preset.kind !== 'svg') return null;
              const selected = selectedEffect === preset.id;
              return <button type="button" key={preset.id} className={'cursor-card' + (selected ? ' selected' : '')}
                aria-pressed={selected} disabled={!ready} onClick={() => onSelect(preset.id)}>
                <span className="card-preview"><img src={preset.sprite} alt="" /></span>
                <span className="card-name">{preset.name}</span>
                {selected && <span className="effect-check" aria-hidden="true">&#10003;</span>}
              </button>;
            })}
          </div>
        </details>)}
      </div>
    </section>
  );
}
