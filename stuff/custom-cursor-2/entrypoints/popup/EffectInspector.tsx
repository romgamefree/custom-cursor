import type { ReactNode } from 'react';
import AnimationList from './AnimationList.tsx';
import { findEffectPreset } from '../../lib/effect-catalog.ts';

interface EffectInspectorProps {
  selectedEffect: string;
  selectedMotion: string;
  ready: boolean;
  query: string;
  expanded: boolean;
  onExpand: () => void;
  onReset: () => void;
  onSelect: (id: string) => void;
  onSelectMotion: (id: string) => void;
  children: ReactNode;
}

export default function EffectInspector({
  selectedEffect, selectedMotion, ready, query, expanded, onExpand, onReset, onSelect, onSelectMotion, children,
}: EffectInspectorProps) {
  const preset = findEffectPreset(selectedEffect);
  return (
    <aside className="settings" aria-label="Effect settings">
      <section className="effect-inspector">
        <span className="effect-inspector-icon" aria-hidden="true" style={{ color: preset?.colors[0] }}>
          {preset?.kind === 'svg' ? <img src={preset.sprite} alt="" /> : preset?.symbol ?? '\u25CE'}
        </span>
        <div className="effect-inspector-label">
          <h2>Active effect</h2>
          <p>{preset?.name ?? "Cursor's effect"}</p>
        </div>
        {!expanded && <button className="expand-button" type="button" title="Open full workspace" aria-label="Open full workspace"
          onClick={onExpand}>&#8599;</button>}
      </section>
      <AnimationList selectedEffect={selectedEffect} selectedMotion={selectedMotion} ready={ready} query={query}
        onSelect={onSelect} onSelectMotion={onSelectMotion} />
      {children}
      <button className="reset-button" type="button" disabled={!ready} onClick={onReset}>Reset effects</button>
    </aside>
  );
}
