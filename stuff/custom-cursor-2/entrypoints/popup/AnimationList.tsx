import { MOTION_PRESETS } from '../../lib/effect-motion.ts';
import { ANIMATION_COLLECTIONS, DEFAULT_EFFECT, filterEffectCollections } from '../../lib/effect-catalog.ts';

interface AnimationListProps {
  selectedEffect: string;
  selectedMotion: string;
  ready: boolean;
  query: string;
  onSelect: (id: string) => void;
  onSelectMotion: (id: string) => void;
}

export default function AnimationList({ selectedEffect, selectedMotion, ready, query, onSelect, onSelectMotion }: AnimationListProps) {
  const collections = filterEffectCollections(ANIMATION_COLLECTIONS, query);
  const search = query.trim().toLowerCase();
  const motions = MOTION_PRESETS.filter(preset => ('Motion styles ' + preset.name).toLowerCase().includes(search));
  return (
    <section className="animation-list" aria-labelledby="animation-list-title">
      <h2 id="animation-list-title">Animations</h2>
      <button type="button" className="animation-option" aria-pressed={selectedEffect === DEFAULT_EFFECT}
        disabled={!ready} onClick={() => onSelect(DEFAULT_EFFECT)}>Use cursor's effect</button>
      {ready && !collections.length && !motions.length && <p className="animation-empty">No animations found.</p>}
      {!!motions.length && <div className="animation-group">
        <h3>Motion styles</h3>
        <div className="motion-options">
          {motions.map(preset => {
            const active = selectedMotion === preset.id;
            return <button type="button" className="animation-option" key={preset.id} aria-pressed={active}
              disabled={!ready} onClick={() => onSelectMotion(active ? '' : preset.id)}>{preset.name}</button>;
          })}
        </div>
      </div>}
      {collections.map(collection => (
        <div className="animation-group" key={collection.name}>
          <h3>{collection.name}</h3>
          {collection.presets.map(preset => {
            if (preset.kind !== 'animation') return null;
            return (
              <button type="button" className="animation-option" key={preset.id} aria-pressed={selectedEffect === preset.id}
                disabled={!ready} onClick={() => onSelect(preset.id)}>
                <span className="animation-symbol" style={{ color: preset.colors[0] }} aria-hidden="true">{preset.symbol}</span>
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>
      ))}
    </section>
  );
}
