// The trails and click effects the bundled cursor packs were designed with,
// offered as separate choices: a trail in effect-catalog.ts and a click effect
// in click-effects.ts. Choosing a cursor does not switch either of them on.
export const CURSOR_PACK_EFFECTS = [
  {id: 'pack-sunset', name: 'Sunset', click: 'ripple', colors: ['#ffb347', '#ff2d78'], trail: 'fade'},
  {id: 'pack-ocean', name: 'Ocean', click: 'ripple', colors: ['#22d3ee', '#1d4ed8'], trail: 'fade'},
  {id: 'pack-aurora', name: 'Aurora', click: 'ripple', colors: ['#34f5c5', '#7c3aed'], trail: 'fade'},
  {id: 'pack-neon-cyan', name: 'Neon Cyan', click: 'glow', colors: ['#22e6ff'], trail: 'neon'},
  {id: 'pack-pixel-gold', name: 'Pixel Gold', click: 'pixels', colors: ['#ffcf40'], trail: 'pixels'},
  {id: 'pack-stargazer-wand', name: 'Stargazer Wand', click: 'stars', colors: ['#ffd23f', '#ffb703', '#fff3b0'], trail: 'stars'},
  {id: 'pack-liftoff', name: 'Liftoff', click: 'sparks', colors: ['#ffe066', '#ff9f1c', '#ff4d5a'], trail: 'flame'},
  {id: 'pack-air-mail', name: 'Air Mail', click: 'ripple', colors: ['#94a3b8'], trail: 'dashes'},
  {id: 'pack-knight', name: 'Knight', click: 'slash', colors: ['#aab4c5', '#ffc928']},
  {id: 'pack-cupid', name: 'Cupid', click: 'hearts', colors: ['#ff4d6d', '#ff8fa3']},
] as const;
