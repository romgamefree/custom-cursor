import type { SliderEvents } from './useSliderWrites.ts';

interface EffectSettingsProps {
  opacity: number;
  effectSize: number;
  clickBurst: boolean;
  disabled: boolean;
  opacitySlider: SliderEvents;
  effectSizeSlider: SliderEvents;
  onToggleClickBurst: (enabled: boolean) => void;
}

export default function EffectSettings({
  opacity, effectSize, clickBurst, disabled, opacitySlider, effectSizeSlider, onToggleClickBurst,
}: EffectSettingsProps) {
  return (
    <>
      <details className="effect-panel" open>
        <summary>Effect settings</summary>
        <div className="effect-fields">
          <div className="size-row">
            <label htmlFor="effect-opacity">Opacity</label>
            <output htmlFor="effect-opacity">{opacity}%</output>
          </div>
          <input id="effect-opacity" type="range" min="0" max="100" value={opacity} disabled={disabled}
            {...opacitySlider} />
          <div className="size-row effect-size-row">
            <label htmlFor="effect-size">Effect size</label>
            <output htmlFor="effect-size">{effectSize}</output>
          </div>
          <input id="effect-size" type="range" min="25" max="100" value={effectSize} disabled={disabled}
            {...effectSizeSlider} />
        </div>
      </details>
      <details className="effect-panel" open>
        <summary>Click burst</summary>
        <div className="effect-fields">
          <label className="burst-label">
            <span>Burst on click</span>
            <input type="checkbox" checked={clickBurst} disabled={disabled}
              onChange={event => onToggleClickBurst(event.target.checked)} />
          </label>
        </div>
      </details>
    </>
  );
}
