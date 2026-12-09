import type { ReactNode } from 'react';
import AnimationList from './AnimationList.tsx';
import { findEffectPreset } from '../../lib/effect-catalog.ts';

interface EffectInspectorProps {
  selectedEffect: string;
  selectedMotion: string;
  ready: boolean;
  disabled: boolean;
  query: string;
  onReset: () => void;
  onSelect: (id: string) => void;
  onSelectMotion: (id: string) => void;
  children: ReactNode;
}

export default function EffectInspector({
  selectedEffect, selectedMotion, ready, disabled, query, onReset, onSelect, onSelectMotion, children,
}: EffectInspectorProps) {
  const preset = findEffectPreset(selectedEffect);
  return (
    <aside className="settings" aria-label="Trail settings">
      <section className="effect-inspector">
        <span className="effect-inspector-icon" aria-hidden="true" style={{ color: preset?.colors[0] }}>
          {preset?.kind === 'svg' ? <img src={preset.sprite} alt="" /> : preset?.symbol ?? '\u25CE'}
        </span>
        <div className="effect-inspector-label">
          <h2>Active trail</h2>
          <p>{preset?.name ?? 'No trail'}</p>
        </div>
      </section>
      <AnimationList selectedEffect={selectedEffect} selectedMotion={selectedMotion} ready={ready} disabled={disabled} query={query}
        onSelect={onSelect} onSelectMotion={onSelectMotion} />
      {children}
      <button className="reset-button" type="button" disabled={disabled} onClick={onReset}>Reset trail</button>
    </aside>
  );
}
