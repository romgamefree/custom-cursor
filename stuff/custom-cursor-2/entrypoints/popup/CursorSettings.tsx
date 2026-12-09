import type { CursorPack } from '../../lib/cursor-types.ts';
import type { SliderEvents } from './useSliderWrites.ts';

interface CursorSettingsProps {
  selected: CursorPack | null;
  size: number;
  disabled: boolean;
  sizeSlider: SliderEvents;
  onReset: () => void;
}

export default function CursorSettings({ selected, size, disabled, sizeSlider, onReset }: CursorSettingsProps) {
  return (
    <aside className="settings" aria-label="Cursor settings">
      <section className="active-panel">
        <div className="panel-heading">
          <h2>Active cursor</h2>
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
        <input id="size-input" type="range" min="16" max="128" value={size} disabled={disabled} {...sizeSlider} />
        <div className="size-limits" aria-hidden="true"><span>16 px</span><span>128 px</span></div>
      </section>

      <button className="reset-button" type="button" disabled={disabled} onClick={onReset}>Use default cursor</button>
    </aside>
  );
}
