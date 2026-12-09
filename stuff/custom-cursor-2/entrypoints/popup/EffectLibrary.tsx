import SearchField from './SearchField.tsx';
import { filterEffectCollections, EFFECT_COLLECTIONS } from '../../lib/effect-catalog.ts';

interface EffectLibraryProps {
  selectedEffect: string;
  ready: boolean;
  disabled: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (id: string) => void;
}

export default function EffectLibrary({ selectedEffect, ready, disabled, query, onQueryChange, onSelect }: EffectLibraryProps) {
  const collections = filterEffectCollections(EFFECT_COLLECTIONS, query);
  return (
    <section className="effects-view library" aria-label="Effect collections">
      <div className="library-tools">
        <SearchField id="effect-search" label="Search trails" value={query} onChange={onQueryChange} />
      </div>
      <div className="collections" aria-busy={!ready}>
        {ready && !collections.length && <p className="empty">No effects found.</p>}
        {collections.map(collection => <details className="effect-collection" key={collection.name + Boolean(query.trim())} open>
          <summary className="effect-collection-title">
            <span>{collection.name} <span className="effect-count">({collection.presets.length})</span></span>
            <svg className="collection-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
          </summary>
          <div className="cursor-grid">
            {collection.presets.map(preset => {
              const selected = selectedEffect === preset.id;
              return <button type="button" key={preset.id} className={'cursor-card' + (selected ? ' selected' : '')}
                aria-pressed={selected} disabled={disabled} onClick={() => onSelect(preset.id)}>
                <span className="card-preview">
                  {preset.kind === 'svg' ? <img src={preset.sprite} alt="" /> :
                    <span className="animation-card-symbol" style={{ color: preset.colors[0] }} aria-hidden="true">{preset.symbol}</span>}
                </span>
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
