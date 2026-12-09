import { MOTION_PRESETS } from '../../lib/effect-motion.ts';
import { DEFAULT_EFFECT } from '../../lib/effect-catalog.ts';

interface AnimationListProps {
  selectedEffect: string;
  selectedMotion: string;
  ready: boolean;
  disabled: boolean;
  query: string;
  onSelect: (id: string) => void;
  onSelectMotion: (id: string) => void;
}

export default function AnimationList({ selectedEffect, selectedMotion, ready, disabled, query, onSelect, onSelectMotion }: AnimationListProps) {
  const search = query.trim().toLowerCase();
  const motions = MOTION_PRESETS.filter(preset => ('Motion styles ' + preset.name).toLowerCase().includes(search));
  const currentMotion = MOTION_PRESETS.find(preset => preset.id === selectedMotion)?.name ?? 'Default';
  return (
    <section className="animation-list" aria-labelledby="animation-list-title">
      <h2 id="animation-list-title">Animations</h2>
      <button type="button" className="animation-option" aria-pressed={selectedEffect === DEFAULT_EFFECT}
        disabled={disabled} onClick={() => onSelect(DEFAULT_EFFECT)}>Use cursor's effect</button>
      {ready && !motions.length && <p className="animation-empty">No animations found.</p>}
      {!!motions.length && <details className="animation-group" open={search ? true : undefined}>
        <summary>Motion style <span>{currentMotion}</span></summary>
        <div className="motion-options">
          {motions.map(preset => {
            const active = selectedMotion === preset.id;
            return <button type="button" className="animation-option" key={preset.id} aria-pressed={active}
              disabled={disabled} onClick={() => onSelectMotion(active ? '' : preset.id)}>{preset.name}</button>;
          })}
        </div>
      </details>}
    </section>
  );
}
