// The card pool. Every card is original to Emberdeep Delve: its own names, numbers and
// effects. kind: 'attack' | 'skill' | 'power'. target: 'enemy' | 'all' | 'self'.
// effect fields: damage, block, draw, strength, weak, vulnerable, burn, heal, energy.
// A card with exhaust:true leaves the fight after it is played.
export const CARD_DEFS = {
  strike:   { id: 'strike',   name: 'Strike',       kind: 'attack', cost: 1, damage: 6,  target: 'enemy', glyph: '⚔', text: 'Deal 6 damage.' },
  jab:      { id: 'jab',      name: 'Quick Jab',    kind: 'attack', cost: 0, damage: 3,  target: 'enemy', glyph: '✦', text: 'Deal 3 damage.' },
  heavy:    { id: 'heavy',    name: 'Heavy Blow',   kind: 'attack', cost: 2, damage: 11, target: 'enemy', glyph: '🔨', text: 'Deal 11 damage.' },
  ember:    { id: 'ember',    name: 'Ember Slash',  kind: 'attack', cost: 1, damage: 5,  burn: 3, target: 'enemy', glyph: '🔥', text: 'Deal 5 damage. Apply 3 Burn.' },
  pierce:   { id: 'pierce',   name: 'Pierce',       kind: 'attack', cost: 1, damage: 8,  target: 'enemy', glyph: '➶', text: 'Deal 8 damage.' },
  cleave:   { id: 'cleave',   name: 'Cleave',       kind: 'attack', cost: 1, damage: 4,  target: 'all', glyph: '🪓', text: 'Deal 4 damage to ALL enemies.' },
  fireball: { id: 'fireball', name: 'Fireball',     kind: 'attack', cost: 2, damage: 9,  target: 'all', glyph: '☄', text: 'Deal 9 damage to ALL enemies.' },
  riposte:  { id: 'riposte',  name: 'Riposte',      kind: 'attack', cost: 1, damage: 5,  block: 5, target: 'enemy', glyph: '🗡', text: 'Deal 5 damage. Gain 5 Block.' },
  guard:    { id: 'guard',    name: 'Guard',        kind: 'skill',  cost: 1, block: 5,  target: 'self', glyph: '🛡', text: 'Gain 5 Block.' },
  wall:     { id: 'wall',     name: 'Iron Wall',    kind: 'skill',  cost: 2, block: 11, target: 'self', glyph: '🧱', text: 'Gain 11 Block.' },
  dodge:    { id: 'dodge',    name: 'Sidestep',     kind: 'skill',  cost: 1, block: 4,  draw: 1, target: 'self', glyph: '💨', text: 'Gain 4 Block. Draw 1 card.' },
  focus:    { id: 'focus',    name: 'Focus',        kind: 'skill',  cost: 1, draw: 2,  target: 'self', glyph: '👁', text: 'Draw 2 cards.' },
  kindle:   { id: 'kindle',   name: 'Kindle',       kind: 'power',  cost: 1, strength: 2, target: 'self', glyph: '✧', text: 'Gain 2 Strength.' },
  sharpen:  { id: 'sharpen',  name: 'Sharpen',      kind: 'power',  cost: 0, strength: 1, exhaust: true, target: 'self', glyph: '⚒', text: 'Gain 1 Strength. Exhaust.' },
  hex:      { id: 'hex',      name: 'Hex',          kind: 'skill',  cost: 1, weak: 2,   target: 'enemy', glyph: '☠', text: 'Apply 2 Weak to an enemy.' },
  expose:   { id: 'expose',   name: 'Expose',       kind: 'skill',  cost: 1, vulnerable: 2, target: 'enemy', glyph: '🎯', text: 'Apply 2 Vulnerable to an enemy.' },
  mend:     { id: 'mend',     name: 'Mending Ember', kind: 'skill', cost: 1, heal: 6,   target: 'self', glyph: '💚', text: 'Heal 6 HP.' },
  surge:    { id: 'surge',    name: 'Ember Surge',  kind: 'power',  cost: 1, energy: 1, target: 'self', glyph: '⚡', text: 'Gain 1 Energy this turn.' },
};

/** Cards that can appear as rewards after a fight (starter cards included, rarer cards last). */
export const REWARD_POOL = [
  'strike', 'guard', 'jab', 'ember', 'pierce', 'cleave', 'dodge', 'focus',
  'heavy', 'wall', 'kindle', 'hex', 'expose', 'mend', 'riposte', 'fireball', 'sharpen', 'surge',
];

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard', 'guard', 'kindle',
];

let nextUid = 1;

/** A card instance in a deck / hand: a def plus its upgrade state and a stable uid. */
export function createCard(defId, upgraded = false) {
  return { uid: nextUid, defId, upgraded };
}

export function resetCardUids() { nextUid = 1; }

export function cardDef(card) { return CARD_DEFS[card.defId]; }

/** The numbers a card actually uses, after its upgrade. */
export function cardStats(card) {
  const d = CARD_DEFS[card.defId];
  const s = { ...d };
  if (card.upgraded) {
    if (s.damage) s.damage += 3;
    if (s.block) s.block += 3;
    if (s.draw) s.draw += 1;
    if (s.strength) s.strength += 1;
    if (s.heal) s.heal += 3;
    if (s.burn) s.burn += 2;
    if (s.cost > 0 && (s.id === 'heavy' || s.id === 'wall' || s.id === 'fireball')) s.cost -= 1;
  }
  return s;
}

export function cardLabel(card) {
  const s = cardStats(card);
  return (card.upgraded ? s.name + '+' : s.name);
}
