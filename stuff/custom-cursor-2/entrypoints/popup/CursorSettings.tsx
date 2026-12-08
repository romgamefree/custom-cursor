import type { ReactNode } from 'react';
import type { CursorPack } from '../../lib/cursor-types.ts';
import type { SliderEvents } from './useSliderWrites.ts';

interface CursorSettingsProps {
  expanded: boolean;
  selected: CursorPack | null;
  size: number;
  ready: boolean;
  sizeSlider: SliderEvents;
  effectSettings?: ReactNode;
  onExpand: () => void;
  onReset: () => void;
}

export default function CursorSettings({ expanded, selected, size, ready, sizeSlider, effectSettings, onExpand, onReset }: CursorSettingsProps) {
  return (
    <aside className="settings" aria-label="Cursor settings">
      <section className="active-panel">
        <div className="panel-heading">
          <h2>Active cursor</h2>
          {!expanded && <button className="expand-button" type="button" title="Open full workspace" aria-label="Open full workspace"
            onClick={onExpand}>↗</button>}
        </div>
        <div className="active-preview">
          {selected
            ? <img src={selected.image || selected.cursor?.path} alt="" />
            : <span className="default-preview" aria-hidden="true" />}
        </div>
        <p className="active-name">{selected?.name ?? 'Default cursor'}</p>
      </section>

      <section className="size-panel">
        <div className="size-row"><label htmlFor="size-input">Cursor size</label><output id="size-output" htmlFor="size-input">{size} px</output></div>
        <input id="size-input" type="range" min="16" max="128" value={size} disabled={!ready} {...sizeSlider} />
        <div className="size-limits" aria-hidden="true"><span>16 px</span><span>128 px</span></div>
      </section>

      {effectSettings}

      <button className="reset-button" type="button" title="Default Cursor" disabled={!ready} onClick={onReset}>Restore default</button>
    </aside>
  );
}
