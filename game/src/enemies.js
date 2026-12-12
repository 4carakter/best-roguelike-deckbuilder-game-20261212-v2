// The dungeon's inhabitants: original monsters for Emberdeep Delve, grouped by act.
// hp: base hit points (jittered at spawn). atk: [min, max] damage of its attack.
// moves: weighted intent table the enemy rolls from each turn.
//   attack: deal damage. defend: gain block. buff: gain strength. hex: apply Weak to the hero.
// glyph: the symbol drawn on the monster's body. color: its body colour.
export const ENEMIES = {
  rat:      { name: 'Cave Rat',       hp: 18, atk: [4, 6],  glyph: '🐀', color: '#7a6a58', moves: [['attack', 3], ['defend', 1]] },
  sprite:   { name: 'Gloom Sprite',   hp: 14, atk: [3, 5],  glyph: '✦',  color: '#8e6fc0', moves: [['attack', 2], ['hex', 1], ['defend', 1]] },
  beetle:   { name: 'Stone Beetle',   hp: 24, atk: [4, 5],  glyph: '🪲', color: '#5f7a6a', moves: [['attack', 2], ['defend', 2]] },
  wolf:     { name: 'Hollow Wolf',    hp: 36, atk: [7, 9],  glyph: '🐺', color: '#6a6f8a', moves: [['attack', 3], ['buff', 1]] },
  troll:    { name: 'Gloom Troll',    hp: 58, atk: [8, 11], glyph: '👹', color: '#4a7a4a', moves: [['attack', 3], ['defend', 1], ['buff', 1]] },
  imp:      { name: 'Ember Imp',      hp: 26, atk: [6, 8],  glyph: '😈', color: '#c75b39', moves: [['attack', 3], ['hex', 1]] },
  bat:      { name: 'Deep Bat',       hp: 22, atk: [5, 7],  glyph: '🦇', color: '#5a4a7a', moves: [['attack', 2], ['defend', 1], ['hex', 1]] },
  spider:   { name: 'Crystal Spider', hp: 30, atk: [6, 8],  glyph: '🕷', color: '#7ab3c7', moves: [['attack', 3], ['defend', 1]] },
  knight:   { name: 'Ash Knight',     hp: 48, atk: [9, 11], glyph: '⚔',  color: '#8a8a9a', moves: [['attack', 3], ['defend', 1], ['buff', 1]] },
  warden:   { name: 'Molten Warden',  hp: 62, atk: [9, 12], glyph: '🔥', color: '#d86a2a', moves: [['attack', 3], ['defend', 1], ['buff', 1]] },
  wisp:     { name: 'Void Wisp',      hp: 32, atk: [8, 10], glyph: '👻', color: '#9ab3d8', moves: [['attack', 2], ['hex', 1], ['defend', 1]] },
  hound:    { name: 'Grave Hound',    hp: 38, atk: [9, 11], glyph: '🐕', color: '#4a4a58', moves: [['attack', 3], ['buff', 1]] },
  golem:    { name: 'Thorn Golem',    hp: 46, atk: [8, 10], glyph: '🗿', color: '#6a7a4a', moves: [['attack', 2], ['defend', 2]] },
  herald:   { name: 'Dread Herald',   hp: 60, atk: [11, 13], glyph: '💀', color: '#b3b3c7', moves: [['attack', 3], ['hex', 1], ['buff', 1]] },
  king:     { name: 'The Hollow King', hp: 84, atk: [11, 14], glyph: '👑', color: '#c7a23a', moves: [['attack', 3], ['defend', 1], ['buff', 1], ['hex', 1]] },
};

/** Which monsters a normal fight, an elite fight and the boss fight can draw from, per act. */
export const ACT_TABLES = {
  1: { normal: ['rat', 'sprite', 'beetle'], elite: ['wolf'], boss: 'troll' },
  2: { normal: ['imp', 'bat', 'spider'], elite: ['knight'], boss: 'warden' },
  3: { normal: ['wisp', 'hound', 'golem'], elite: ['herald'], boss: 'king' },
};

/** Relics: at most three, each a small permanent bonus for the run. */
export const RELICS = {
  emberHeart: { id: 'emberHeart', name: 'Ember Heart', glyph: '❤', text: 'Heal 4 HP after each fight.' },
  lantern:    { id: 'lantern',    name: 'Old Lantern', glyph: '🏮', text: 'Draw 1 extra card each turn.' },
  whetstone:  { id: 'whetstone',  name: 'Whetstone',   glyph: '🪨', text: '+1 Strength at the start of each fight.' },
};
export const RELIC_POOL = ['emberHeart', 'lantern', 'whetstone'];
