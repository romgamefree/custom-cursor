export function initializeEffects() {
  // Pointer effects: click bursts and movement trails drawn on a transparent
  // canvas above the page. The real cursor is untouched, so it never lags. The
  // canvas is created on first use and the drawing loop only runs while something
  // is on screen.
  //
  // The trail and the click burst are two independent parts, each with its own
  // kind, colours, opacity and scale. Either may be absent:
  //   { size: 32,
  //     trail: { type: 'fade', colors: ['#ff7a18', '#ff2d78'], sprite, motion, origin: [dx, dy], opacity: 1, scale: 1 },
  //     click: { type: 'ripple', colors: ['#3b82f6'], opacity: 1, scale: 1 } }
  // `size` is the cursor's size in pixels: both parts grow with it. `origin` is
  // where the trail leaves the cursor's picture (a rocket's exhaust), measured
  // from the hotspot in 128px art units.

  globalThis.CursorEffects ||= (() => {
    const POINTER_TARGETS = 'a, button, [role="button"], input, textarea, select';
    const DEFAULT_COLORS = ['#3b82f6'];
    const MAX_PARTICLES = 320;
    const TAU = Math.PI * 2;
    const random = (min, max) => min + Math.random() * (max - min);
    const pick = list => list[Math.floor(Math.random() * list.length)];

    let config = null;  // { trail, click }, or null while there is nothing to draw
    let source = null;  // the part whose particles are being emitted
    let sprite = null;
    let canvas = null;
    let context = null;
    let particles = [];
    let frame = 0;
    let previous = 0;
    let last = null;    // previous pointer position, for trails
    let travel = 0;     // distance moved since the last trail particle
    let serial = 0;

    // ------------------------------------------------------------ particles

    const shapes = {
      sprite(p) {
        context.translate(p.x, p.y);
        context.rotate(p.angle);
        context.drawImage(p.image, -p.size / 2, -p.size / 2, p.size, p.size);
      },
      dot(p, t) {
        context.beginPath();
        context.arc(p.x, p.y, Math.max(0, p.size * (1 + (p.grow || 0) * t)), 0, TAU);
        context.fill();
      },
      square(p) {
        context.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
      },
      star(p, t) {
        const size = p.size * (1 - t * 0.6);
        context.translate(p.x, p.y);
        context.rotate(p.angle);
        context.beginPath();
        context.moveTo(0, -size);
        context.quadraticCurveTo(0, 0, size, 0);
        context.quadraticCurveTo(0, 0, 0, size);
        context.quadraticCurveTo(0, 0, -size, 0);
        context.quadraticCurveTo(0, 0, 0, -size);
        context.fill();
      },
      heart(p, t) {
        const size = (p.size / 10) * Math.min(1, 0.5 + t * 4);
        context.translate(p.x, p.y);
        context.scale(size, size);
        context.beginPath();
        context.moveTo(0, 9);
        context.bezierCurveTo(-13, 0, -10, -10, -5, -10);
        context.bezierCurveTo(-2, -10, 0, -8, 0, -5);
        context.bezierCurveTo(0, -8, 2, -10, 5, -10);
        context.bezierCurveTo(10, -10, 13, 0, 0, 9);
        context.fill();
      },
      ring(p, t, ease) {
        context.lineWidth = p.width * (1 - t) + 0.5;
        context.beginPath();
        context.arc(p.x, p.y, p.size + (p.reach - p.size) * ease, 0, TAU);
        context.stroke();
      },
      line(p) {
        context.lineWidth = p.width;
        context.beginPath();
        context.moveTo(p.x, p.y);
        context.lineTo(p.x2, p.y2);
        context.stroke();
      },
      // A short stroke flying outwards from the centre.
      ray(p, t, ease) {
        const from = p.size + p.reach * ease;
        const to = from + p.length * (1 - t);
        const [cos, sin] = [Math.cos(p.angle), Math.sin(p.angle)];
        context.lineWidth = p.width;
        context.beginPath();
        context.moveTo(p.x + cos * from, p.y + sin * from);
        context.lineTo(p.x + cos * to, p.y + sin * to);
        context.stroke();
      },
      arc(p, t, ease) {
        context.lineWidth = p.width * (1 - t) + 1;
        context.beginPath();
        context.arc(p.x, p.y, p.size, p.angle, p.angle + p.sweep * ease);
        context.stroke();
      }
    };

    function ensureCanvas() {
      if (canvas?.isConnected) return;
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'all: initial !important; position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; pointer-events: none !important; z-index: 2147483647 !important;';
      document.documentElement.append(canvas);
      context = canvas.getContext('2d');
      resize();
    }

    function resize() {
      if (!canvas) return;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function emit(particle) {
      ensureCanvas();
      if (particles.length >= MAX_PARTICLES) particles.shift();
      particles.push({ vx: 0, vy: 0, angle: 0, opacity: source.opacity, motion: source.motion, ...particle, age: -(particle.delay || 0) });
      if (!frame) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    function applyParticleMotion(particle, progress) {
      const motion = particle.motion;
      if (!motion) return 1;
      const seconds = particle.age / 1000;
      const phase = seconds * (motion.frequency ?? 0) * TAU;
      const sway = (motion.sway ?? 0) * Math.sin(phase);
      const offsetX = (motion.x ?? 0) * seconds + sway;
      const offsetY = (motion.y ?? 0) * seconds;
      context.translate(particle.x + offsetX, particle.y + offsetY);
      context.rotate((motion.spin ?? 0) * seconds);
      const factor = 1 + ((motion.scale ?? 1) - 1) * progress;
      context.scale(factor, factor);
      context.translate(-particle.x, -particle.y);
      return motion.flash ? 0.25 + 0.75 * (1 + Math.cos(motion.flash * TAU * seconds)) / 2 : 1;
    }

    function tick(now) {
      const delta = Math.min(now - previous, 50);
      const seconds = delta / 1000;
      previous = now;
      context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      particles = particles.filter(particle => (particle.age += delta) < particle.life);

      for (const p of particles) {
        if (p.age < 0) continue;
        const t = p.age / p.life;
        p.vy += (p.gravity || 0) * seconds;
        p.x += p.vx * seconds;
        p.y += p.vy * seconds;
        p.angle += (p.spin || 0) * seconds;
        context.save();
        const motionAlpha = applyParticleMotion(p, t);
        context.globalAlpha = (p.alpha ?? 1) * (1 - t) * p.opacity * motionAlpha;
        context.fillStyle = context.strokeStyle = p.color;
        context.lineCap = 'round';
        if (p.glow) {
          context.shadowColor = p.color;
          context.shadowBlur = p.glow;
        }
        shapes[p.shape](p, t, 1 - (1 - t) ** 3);
        context.restore();
      }
      frame = particles.length ? requestAnimationFrame(tick) : 0;
    }

    // --------------------------------------------------------------- clicks

    const clicks = {
      ripple(x, y, colors, s) {
        colors.forEach((color, index) => emit({ shape: 'ring', x, y, color, size: 3 * s, reach: (22 + index * 7) * s, width: 3 * s, life: 460, delay: index * 90 }));
      },
      glow(x, y, colors, s) {
        emit({ shape: 'ring', x, y, color: colors[0], size: 4 * s, reach: 28 * s, width: 3.5 * s, glow: 12, life: 520 });
        emit({ shape: 'dot', x, y, color: colors[0], size: 9 * s, grow: -1, glow: 14, alpha: 0.9, life: 240 });
      },
      pixels(x, y, colors, s) {
        for (let index = 0; index < 8; index++) {
          const angle = (index * TAU) / 8;
          emit({ shape: 'square', x, y, vx: Math.cos(angle) * 150 * s, vy: Math.sin(angle) * 150 * s, size: Math.round(4 * s), color: colors[index % colors.length], life: 380 });
        }
      },
      stars(x, y, colors, s) {
        for (let index = 0; index < 8; index++) {
          const angle = random(0, TAU);
          const speed = random(50, 170) * s;
          emit({ shape: 'star', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, gravity: 160, spin: random(-6, 6), size: random(4, 7) * s, color: pick(colors), life: random(450, 750) });
        }
      },
      hearts(x, y, colors, s) {
        for (let index = 0; index < 6; index++) {
          emit({ shape: 'heart', x, y, vx: random(-55, 55) * s, vy: random(-130, -60) * s, gravity: -20, size: random(6, 10) * s, color: pick(colors), life: random(650, 950), delay: index * 35 });
        }
      },
      sparks(x, y, colors, s) {
        for (let index = 0; index < 9; index++) {
          emit({ shape: 'ray', x, y, angle: (index * TAU) / 9 + random(-0.15, 0.15), size: 6 * s, reach: random(12, 20) * s, length: 8 * s, width: 2.4 * s, color: colors[index % colors.length], life: 380 });
        }
      },
      // A blade swing arcing over the pointer, with a thinner echo behind it.
      slash(x, y, colors, s) {
        emit({ shape: 'arc', x, y, angle: -2.9, sweep: 2.6, size: 20 * s, width: 6 * s, color: colors[0], life: 280 });
        emit({ shape: 'arc', x, y, angle: -2.9, sweep: 2.6, size: 27 * s, width: 3 * s, color: colors.at(-1), life: 320, delay: 40 });
      }
    };

    // --------------------------------------------------------------- trails

    // `step` is how far the pointer travels between particles; `minSpeed`
    // (px per ms) keeps a trail from showing during slow, precise movement.
    const trails = {
      sprite: {
        step: 16,
        spawn(from, to, colors, s) {
          if (!sprite?.complete || !sprite.naturalWidth) return;
          emit({
            shape: 'sprite', image: sprite,
            x: to.x + random(-4, 4) * s, y: to.y + random(-4, 4) * s,
            vy: random(8, 30), gravity: 28, angle: random(-0.6, 0.6), spin: random(-2, 2),
            size: random(12, 18) * s, life: random(520, 780)
          });
        }
      },
      fade: {
        step: 9,
        minSpeed: 0.35,
        spawn(from, to, colors, s, index) {
          emit({ shape: 'dot', x: to.x, y: to.y, color: colors[index % colors.length], size: 3.2 * s, grow: -1, alpha: 0.7, life: 340 });
        }
      },
      neon: {
        step: 4,
        spawn(from, to, colors, s) {
          emit({ shape: 'line', x: from.x, y: from.y, x2: to.x, y2: to.y, color: colors[0], width: 3 * s, glow: 8, life: 300 });
        }
      },
      pixels: {
        step: 12,
        spawn(from, to, colors, s, index) {
          emit({ shape: 'square', x: to.x + random(-3, 3), y: to.y + random(-3, 3), vy: random(20, 60), gravity: 220, size: Math.round(random(3, 4.4) * s), color: colors[index % colors.length], life: 520 });
        }
      },
      stars: {
        step: 14,
        spawn(from, to, colors, s) {
          emit({ shape: 'star', x: to.x + random(-6, 6) * s, y: to.y + random(-6, 6) * s, vy: random(10, 40), gravity: 70, spin: random(-4, 4), size: random(3, 6) * s, color: pick(colors), life: random(500, 800) });
        }
      },
      // Exhaust: flame blown backwards along the movement, with thin smoke.
      flame: {
        step: 5,
        spawn(from, to, colors, s, index) {
          const back = { x: (from.x - to.x) * 8, y: (from.y - to.y) * 8 };
          emit({ shape: 'dot', x: to.x, y: to.y, vx: back.x + random(-25, 25), vy: back.y + random(-25, 25), color: pick(colors), size: random(2.6, 4.4) * s, grow: -1, life: random(260, 420) });
          if (index % 3 === 0) emit({ shape: 'dot', x: to.x, y: to.y, vx: back.x * 0.5, vy: back.y * 0.5 - 12, color: '#9aa3b2', size: 3 * s, grow: 1.6, alpha: 0.3, life: 700 });
        }
      },
      dashes: {
        step: 14,
        spawn(from, to, colors, s) {
          emit({ shape: 'line', x: from.x, y: from.y, x2: (from.x + to.x) / 2, y2: (from.y + to.y) / 2, color: colors[0], width: 2 * s, life: 900 });
        }
      }
    };

    // --------------------------------------------------------------- events

    // Trails start at the cursor's tail (a rocket's exhaust) while the arrow is
    // showing, and at the hotspot over anything that shows the pointer instead.
    function trailStart(event, part) {
      const [dx, dy] = part.origin && !event.target?.closest?.(POINTER_TARGETS) ? part.origin : [0, 0];
      const unit = part.size / 128;
      return { x: event.clientX + dx * unit, y: event.clientY + dy * unit, time: event.timeStamp };
    }

    function onMove(event) {
      const part = config?.trail;
      if (!part || event.pointerType !== 'mouse') return;
      const trail = trails[part.type];
      if (!trail) return;
      const point = trailStart(event, part);
      if (last) {
        const distance = Math.hypot(point.x - last.x, point.y - last.y);
        const speed = distance / Math.max(point.time - last.time, 1);
        // A long jump is the pointer coming back into the page, not a movement.
        if (distance < 300 && speed >= (trail.minSpeed || 0)) {
          travel += distance;
          const count = Math.floor(travel / trail.step);
          travel -= count * trail.step;
          const along = fraction => ({ x: last.x + (point.x - last.x) * fraction, y: last.y + (point.y - last.y) * fraction });
          source = part;
          for (let index = 0; index < count; index++) trail.spawn(along(index / count), along((index + 1) / count), part.colors, part.scale, serial++);
        }
      }
      last = point;
    }

    function onDown(event) {
      const part = config?.click;
      if (!part || event.pointerType !== 'mouse' || event.button !== 0) return;
      source = part;
      clicks[part.type]?.(event.clientX, event.clientY, part.colors, part.scale);
    }

    addEventListener('pointermove', onMove, { capture: true, passive: true });
    addEventListener('pointerdown', onDown, { capture: true, passive: true });
    addEventListener('resize', resize, { passive: true });

    // Pass the parts to draw (see the top of this file), or nothing to switch
    // effects off and remove the canvas. A part without a type, or with no
    // opacity, is off.
    function set(effect) {
      const size = effect?.size || 32;
      const cursorScale = Math.min(2.2, Math.max(0.8, size / 32));
      const part = settings => settings?.type && settings.opacity !== 0 ? {
        ...settings,
        size,
        colors: settings.colors?.length ? settings.colors : DEFAULT_COLORS,
        opacity: settings.opacity ?? 1,
        scale: cursorScale * (settings.scale ?? 1)
      } : null;
      const trail = part(effect?.trail);
      const click = part(effect?.click);
      config = trail || click ? { trail, click } : null;
      if (trail?.sprite !== sprite?.src) {
        sprite = trail?.sprite ? new Image() : null;
        if (sprite) sprite.src = trail.sprite;
      }
      last = null;
      travel = 0;
      if (config) return;
      cancelAnimationFrame(frame);
      frame = 0;
      particles = [];
      canvas?.remove();
      canvas = null;
    }

    // Stops for good: nothing is drawn or listened to afterwards. See `retire` in content.js.
    function destroy() {
      set(null);
      removeEventListener('pointermove', onMove, { capture: true });
      removeEventListener('pointerdown', onDown, { capture: true });
      removeEventListener('resize', resize);
    }

    return { set, destroy };
  })();
}
