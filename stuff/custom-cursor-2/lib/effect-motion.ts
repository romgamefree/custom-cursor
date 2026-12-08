interface ParticleMotion {
  x?: number;
  y?: number;
  sway?: number;
  frequency?: number;
  spin?: number;
  scale?: number;
  flash?: number;
}

interface MotionPreset {
  id: string;
  name: string;
  motion: ParticleMotion;
}

export const MOTION_PRESETS: MotionPreset[] = [
  { id: 'flash', name: 'Flash', motion: { flash: 5 } },
  { id: 'storm', name: 'Storm', motion: { x: -45, y: 115, sway: 10, frequency: 5, spin: 3 } },
  { id: 'gust', name: 'Gust', motion: { x: 120, sway: 7, frequency: 2 } },
  { id: 'left-down', name: 'Left down', motion: { x: -54, y: 72 } },
  { id: 'shake', name: 'Shake', motion: { sway: 9, frequency: 10 } },
  { id: 'down', name: 'Down', motion: { y: 94 } },
  { id: 'left-down-scale', name: 'Left down + scale', motion: { x: -55, y: 75, scale: 0.25 } },
  { id: 'down-rotate-1', name: 'Down + rotate 1', motion: { y: 75, spin: 4 } },
  { id: 'down-scawind', name: 'Down + scawind', motion: { x: 42, y: 80, sway: 13, frequency: 3, scale: 0.35 } },
  { id: 'gale', name: 'Gale', motion: { x: -142, y: 18, sway: 12, frequency: 4, spin: -5 } },
  { id: 'rotation', name: 'Rotation', motion: { spin: 8 } },
  { id: 'right-down', name: 'Right down', motion: { x: 54, y: 72 } },
  { id: 'swing', name: 'Swing', motion: { sway: 19, frequency: 2, spin: 2 } },
  { id: 'up', name: 'Up', motion: { y: -115 } },
  { id: 'right-down-scale', name: 'Right down + scale', motion: { x: 55, y: 75, scale: 0.25 } },
  { id: 'down-rotate-2', name: 'Down + rotate 2', motion: { y: 75, spin: -7 } },
];

export function findParticleMotion(id: string | undefined): ParticleMotion | undefined {
  return MOTION_PRESETS.find(preset => preset.id === id)?.motion;
}
