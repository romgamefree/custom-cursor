import type { ReactNode } from 'react';
import { CLICK_EFFECT_COLLECTIONS, findClickEffect } from '../../lib/click-effects.ts';
import type { ClickEffectChoice } from '../../lib/click-effects.ts';

interface ClickLibraryProps {
  choice: ClickEffectChoice;
  enabled: boolean;
  disabled: boolean;
  onSelect: (choice: ClickEffectChoice) => void;
  children: ReactNode;
}

export default function ClickLibrary({ choice, enabled, disabled, onSelect, children }: ClickLibraryProps) {
  const active = choice === 'automatic' ? 'Follow trail or cursor' : findClickEffect(choice)?.name;
  return (
    <>
      <section className="library click-library" aria-label="Click effect library">
        <h2 className="collection-title">Click effects</h2>
        <div className="collections">
          <button className="workspace-button click-auto" type="button" disabled={disabled}
            aria-pressed={enabled && choice === 'automatic'} onClick={() => onSelect('automatic')}>
            Follow trail or cursor
          </button>
          {CLICK_EFFECT_COLLECTIONS.map(collection => (
            <details className="effect-collection" key={collection.name} open>
              <summary className="effect-collection-title">
                <span>{collection.name} <span className="effect-count">({collection.presets.length})</span></span>
                <svg className="collection-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
              </summary>
              <div className="cursor-grid">
                {collection.presets.map(effect => {
              const pressed = enabled && effect.id === choice;
              return (
                <button type="button" key={effect.id} disabled={disabled} aria-pressed={pressed}
                  className={pressed ? 'cursor-card selected' : 'cursor-card'} onClick={() => onSelect(effect.id)}>
                  <span className="card-preview click-preview" aria-hidden="true" style={{ color: effect.colors?.[0] }}>{effect.symbol}</span>
                  <span className="card-name">{effect.name}</span>
                  {pressed && <span className="effect-check" aria-hidden="true">&#10003;</span>}
                </button>
              );
                })}
              </div>
            </details>
          ))}
        </div>
      </section>
      <aside className="settings" aria-label="Click settings">
        <section className="effect-inspector">
          <span className="effect-inspector-icon" aria-hidden="true">{findClickEffect(choice)?.symbol ?? '\u25CE'}</span>
          <div className="effect-inspector-label">
            <h2>Active click effect</h2>
            <p>{enabled ? active : 'Off'}</p>
          </div>
        </section>
        {children}
      </aside>
    </>
  );
}
