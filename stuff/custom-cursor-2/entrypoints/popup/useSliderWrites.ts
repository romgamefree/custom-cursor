import type { InputHTMLAttributes, PointerEvent } from 'react';
import { useEffect, useRef } from 'react';

type SliderKey = 'size' | 'effectOpacity' | 'effectSize' | 'clickOpacity' | 'clickSize';
interface SliderWrite {
  write: () => Promise<void>;
  timer?: ReturnType<typeof setTimeout>;
  writing?: boolean;
}

export type SliderEvents = Pick<InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' |
  'onLostPointerCapture' | 'onKeyUp' | 'onBlur'>;


const KEYBOARD_SAVE_DELAY = 160;
// Half the width of Chrome's own range thumb.
const THUMB_RADIUS = 8;

export function useSliderWrites(showError: (error: unknown) => void) {
  const sliderWrites = useRef(new Map<SliderKey, SliderWrite>());

  useEffect(() => {
    const writes = sliderWrites.current;
    return () => {
      for (const entry of writes.values()) clearTimeout(entry.timer);
      writes.clear();
    };
  }, []);

  function flushSlider(key: SliderKey) {
    const entry = sliderWrites.current.get(key);
    if (!entry || entry.writing) return;
    clearTimeout(entry.timer);
    entry.writing = true;
    Promise.resolve(entry.write()).catch(showError).finally(() => {
      if (sliderWrites.current.get(key) === entry) sliderWrites.current.delete(key);
    });
  }

  function sliderEvents(key: SliderKey, update: (value: number) => void, save: (value: number) => Promise<void>): SliderEvents {
    function stage(value: number, dragging: boolean) {
      update(value);
      clearTimeout(sliderWrites.current.get(key)?.timer);
      const entry: SliderWrite = { write: () => save(value) };
      if (!dragging) entry.timer = setTimeout(() => flushSlider(key), KEYBOARD_SAVE_DELAY);
      sliderWrites.current.set(key, entry);
    }

    function moveThumb(event: PointerEvent<HTMLInputElement>) {
      const input = event.currentTarget;
      const bounds = input.getBoundingClientRect();
      const proportion = Math.max(0, Math.min(1, (event.clientX - bounds.left - THUMB_RADIUS) / Math.max(1, bounds.width - 2 * THUMB_RADIUS)));
      const min = Number(input.min);
      const max = Number(input.max);
      const value = Math.round(min + (max - min) * proportion);
      if (value !== input.valueAsNumber) stage(value, true);
    }

    return {
      onChange: event => stage(event.currentTarget.valueAsNumber, false),
      onPointerDown(event) {
        const input = event.currentTarget;
        if (!event.isPrimary || event.button !== 0 || input.disabled) return;
        event.preventDefault();
        input.focus();
        input.setPointerCapture(event.pointerId);
        moveThumb(event);
      },
      onPointerMove(event) {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) moveThumb(event);
      },
      onLostPointerCapture: () => flushSlider(key),
      onPointerUp: () => flushSlider(key),
      onPointerCancel: () => flushSlider(key),
      onKeyUp: () => flushSlider(key),
      onBlur: () => flushSlider(key)
    };
  }

  function cancelSlider(key: SliderKey) {
    clearTimeout(sliderWrites.current.get(key)?.timer);
    sliderWrites.current.delete(key);
  }

  return { sliderEvents, hasPendingSlider: (key: SliderKey) => sliderWrites.current.has(key), cancelSlider };
}
