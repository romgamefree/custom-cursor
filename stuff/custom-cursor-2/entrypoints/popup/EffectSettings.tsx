import type { SliderEvents } from './useSliderWrites.ts';

// Opacity and size of one effect. The trail and the click effect each have
// their own; `name` tells the two panels apart.
interface EffectSettingsProps {
  name: 'trail' | 'click';
  title: string;
  opacity: number;
  effectSize: number;
  disabled: boolean;
  opacitySlider: SliderEvents;
  effectSizeSlider: SliderEvents;
}

export default function EffectSettings({
  name, title, opacity, effectSize, disabled, opacitySlider, effectSizeSlider,
}: EffectSettingsProps) {
  const opacityId = name + '-opacity';
  const sizeId = name + '-size';
  return (
    <details className="effect-panel" open>
        <summary>{title}</summary>
        <div className="effect-fields">
          <div className="size-row">
            <label htmlFor={opacityId}>Opacity</label>
            <output htmlFor={opacityId}>{opacity}%</output>
          </div>
          <input id={opacityId} type="range" min="0" max="100" value={opacity} disabled={disabled}
            {...opacitySlider} />
          <div className="size-row effect-size-row">
            <label htmlFor={sizeId}>Size</label>
            <output htmlFor={sizeId}>{effectSize}</output>
          </div>
          <input id={sizeId} type="range" min="25" max="100" value={effectSize} disabled={disabled}
            {...effectSizeSlider} />
        </div>
    </details>
  );
}
