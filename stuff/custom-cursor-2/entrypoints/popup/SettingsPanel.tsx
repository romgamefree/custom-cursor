import type { ReactNode } from 'react';
import { MOTION_PRESETS } from '../../lib/effect-motion.ts';
import type { SliderEvents } from './useSliderWrites.ts';

interface SliderProps {
  id: string;
  label: string;
  min: number;
  max: number;
  value: number;
  text: string;
  disabled: boolean;
  events: SliderEvents;
}

function Slider({ id, label, min, max, value, text, disabled, events }: SliderProps) {
  return (
    <div className="slider">
      <div className="size-row"><label htmlFor={id}>{label}</label><output htmlFor={id}>{text}</output></div>
      <input id={id} type="range" min={min} max={max} value={value} disabled={disabled} {...events} />
    </div>
  );
}

interface SettingsPanelProps {
  label: string;
  effects: boolean;
  disabled: boolean;
  onToggleEffects: (effects: boolean) => void;
  children: ReactNode;
}

// The blue box above the list. Its controls belong to the open tab; the
// switch for effects sits under them on every tab.
export default function SettingsPanel({ label, effects, disabled, onToggleEffects, children }: SettingsPanelProps) {
  return (
    <section className="size-panel" aria-label={label}>
      {children}
      <label className="toggle-row" htmlFor="effects-input">
        <span>Effects &amp; animation</span>
        <input id="effects-input" type="checkbox" checked={effects} disabled={disabled} onChange={event => onToggleEffects(event.target.checked)} />
      </label>
    </section>
  );
}

interface CursorControlsProps {
  size: number;
  disabled: boolean;
  sizeSlider: SliderEvents;
}

export function CursorControls({ size, disabled, sizeSlider }: CursorControlsProps) {
  return <Slider id="size-input" label="Cursor size" min={16} max={128} value={size} text={size + 'px'} disabled={disabled} events={sizeSlider} />;
}

interface EffectControlsProps {
  name: 'trail' | 'click';
  title: string;
  active: string | undefined;
  opacity: number;
  effectSize: number;
  disabled: boolean;
  opacitySlider: SliderEvents;
  effectSizeSlider: SliderEvents;
  children?: ReactNode;
}

// Opacity and size of one effect. The trail and the click effect each have
// their own; `name` tells the two apart.
export function EffectControls({
  name, title, active, opacity, effectSize, disabled, opacitySlider, effectSizeSlider, children,
}: EffectControlsProps) {
  return (
    <>
      <div className="size-row active-row"><span>{title}</span><output>{active ?? 'None'}</output></div>
      <div className="slider-pair">
        <Slider id={name + '-opacity'} label="Opacity" min={0} max={100} value={opacity} text={opacity + '%'} disabled={disabled} events={opacitySlider} />
        {/* Stored as 25–100, where 50 is the size the effect was drawn at. */}
        <Slider id={name + '-size'} label="Size" min={25} max={100} value={effectSize} text={effectSize * 2 + '%'} disabled={disabled} events={effectSizeSlider} />
      </div>
      {children}
    </>
  );
}

interface MotionSelectProps {
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
}

export function MotionSelect({ value, disabled, onChange }: MotionSelectProps) {
  return (
    <label className="toggle-row" htmlFor="motion-input">
      <span>Motion style</span>
      <select id="motion-input" value={MOTION_PRESETS.some(preset => preset.id === value) ? value : ''} disabled={disabled}
        onChange={event => onChange(event.target.value)}>
        <option value="">Default</option>
        {MOTION_PRESETS.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
      </select>
    </label>
  );
}
