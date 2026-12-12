// The game's rules and state, with no drawing and no browser in it: the run, the map, the
// turn-based card combat, rewards, rest sites and treasure rooms. Every function here is
// pure logic over the run object, so the screenshot stager and the node tests drive the
// exact same rules the player plays.
import { PLAYER, RUN } from './config.js';
import { createRandom, shuffled, pick } from './random.js';
import { CARD_DEFS, REWARD_POOL, STARTER_DECK, cardStats, createCard, resetCardUids } from './cards.js';
import { ACT_TABLES, ENEMIES, RELIC_POOL, RELICS } from './enemies.js';
import { availableNodes, findNode, generateMap } from './map.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_COMBAT = 'combat';
export const SCREEN_REWARD = 'reward';
export const SCREEN_REST = 'rest';
export const SCREEN_TREASURE = 'treasure';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_GAMEOVER = 'gameover';

export function createRun(seed) {
  resetCardUids();
  const rng = createRandom(seed);
  const run = {
    seed,
    rng,
    screen: SCREEN_TITLE,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    gold: PLAYER.startGold,
    score: 0,
    deck: STARTER_DECK.map((id) => createCard(id)),
    relics: [],
    act: 1,
    floor: 0,
    map: generateMap(rng, 1),
    combat: null,
    rewardCards: [],
    rewardFromBoss: false,
    treasure: null,
    log: [],
    floats: [],
    stats: { fightsWon: 0, kills: 0, cardsPlayed: 0, damageDealt: 0 },
    message: '',
    overReason: '',
  };
  return run;
}

export function startRun(run) {
  const fresh = createRun(run.seed);
  Object.assign(run, fresh);
  run.screen = SCREEN_MAP;
  run.message = 'Choose your first room.';
  log(run, 'The delve begins. Choose a room.');
}

export function hasRelic(run, id) { return run.relics.includes(id); }

/** ---------- map ---------- */

export function enterNode(run, nodeId) {
  if (run.screen !== SCREEN_MAP) return false;
  const node = findNode(run.map, nodeId);
  if (!node) return false;
  if (!availableNodes(run.map).some((n) => n.id === nodeId)) return false;
  run.map.currentLayer = node.layer;
  run.map.currentNodeId = node.id;
  run.floor += 1;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node);
    return true;
  }
  if (node.type === 'rest') {
    node.done = true;
    run.screen = SCREEN_REST;
    run.message = 'A quiet campfire. Rest a while.';
    log(run, 'Rest site: heal, or hone a card.');
    return true;
  }
  // treasure
  node.done = true;
  const goldGain = 50 + Math.floor(run.rng() * 21);
  run.gold += goldGain;
  const unowned = RELIC_POOL.filter((id) => !hasRelic(run, id));
  let relic = null;
  if (unowned.length > 0 && run.relics.length < 3) {
    relic = pick(run.rng, unowned);
    run.relics.push(relic);
  } else {
    run.gold += 40;
  }
  run.treasure = { goldGain, relic };
  run.screen = SCREEN_TREASURE;
  run.score += 10;
  log(run, `Treasure! +${goldGain} gold${relic ? `, found ${RELICS[relic].name}` : ''}.`);
  return true;
}

export function leaveRoom(run) {
  if (run.screen === SCREEN_REST || run.screen === SCREEN_TREASURE) {
    run.screen = SCREEN_MAP;
    run.message = 'Choose the next room.';
  }
}

export function restHeal(run) {
  if (run.screen !== SCREEN_REST) return false;
  const heal = Math.round(run.maxHp * RUN.restHealPct);
  run.hp = Math.min(run.maxHp, run.hp + heal);
  log(run, `Rested by the fire. Healed ${heal} HP.`);
  leaveRoom(run);
  return true;
}

export function restUpgrade(run) {
  if (run.screen !== SCREEN_REST) return false;
  const candidates = run.deck.filter((c) => !c.upgraded);
  if (candidates.length === 0) {
    run.hp = Math.min(run.maxHp, run.hp + 5);
    log(run, 'Every card is already honed. Healed 5 HP instead.');
  } else {
    const card = pick(run.rng, candidates);
    card.upgraded = true;
    log(run, `Honed ${CARD_DEFS[card.defId].name}+ at the whetstone.`);
  }
  leaveRoom(run);
  return true;
}

/** ---------- combat ---------- */

function spawnEnemy(run, defId, boss) {
  const def = ENEMIES[defId];
  const jitter = boss ? 0 : Math.floor(run.rng() * 5);
  return {
    defId, name: def.name, glyph: def.glyph, color: def.color,
    hp: def.hp + jitter, maxHp: def.hp + jitter,
    block: 0, strength: 0, weak: 0, vulnerable: 0, burn: 0,
    atk: def.atk, moves: def.moves, intent: null, dead: false, boss: !!boss,
  };
}

export function startCombat(run, node) {
  const table = ACT_TABLES[run.act];
  const enemies = [];
  if (node.type === 'boss') {
    enemies.push(spawnEnemy(run, table.boss, true));
    if (run.act >= 3) enemies.push(spawnEnemy(run, pick(run.rng, table.normal), false));
  } else if (node.type === 'elite') {
    enemies.push(spawnEnemy(run, table.elite, true));
    enemies.push(spawnEnemy(run, pick(run.rng, table.normal), false));
  } else {
    const count = run.rng() < 0.35 ? 2 : 1;
    const first = pick(run.rng, table.normal);
    enemies.push(spawnEnemy(run, first, false));
    if (count === 2) {
      let second = pick(run.rng, table.normal);
      if (second === first) second = table.normal[(table.normal.indexOf(first) + 1) % table.normal.length];
      enemies.push(spawnEnemy(run, second, false));
    }
  }
  const maxEnergy = PLAYER.baseEnergy;
  const combat = {
    nodeType: node.type,
    nodeId: node.id,
    enemies,
    drawPile: shuffled(run.rng, run.deck.slice()),
    discardPile: [],
    hand: [],
    energy: maxEnergy,
    maxEnergy,
    turn: 1,
    playerBlock: 0,
    playerStrength: hasRelic(run, 'whetstone') ? 1 : 0,
    playerWeak: 0,
    goldReward: node.type === 'boss' ? 45 + Math.floor(run.rng() * 16)
      : node.type === 'elite' ? 25 + Math.floor(run.rng() * 11)
      : 12 + Math.floor(run.rng() * 9),
  };
  run.combat = combat;
  run.screen = SCREEN_COMBAT;
  run.message = `${enemies.map((e) => e.name).join(' & ')} block the way!`;
  log(run, `Fight! ${enemies.map((e) => e.name).join(' & ')}`);
  for (const enemy of enemies) rollIntent(run, enemy);
  drawCards(run, PLAYER.handSize + (hasRelic(run, 'lantern') ? 1 : 0));
}

function rollIntent(run, enemy) {
  const total = enemy.moves.reduce((s, m) => s + m[1], 0);
  let roll = run.rng() * total;
  let kind = 'attack';
  for (const [move, weight] of enemy.moves) {
    roll -= weight;
    if (roll <= 0) { kind = move; break; }
  }
  if (kind === 'attack') {
    let dmg = Math.floor(enemy.atk[0] + run.rng() * (enemy.atk[1] - enemy.atk[0] + 1)) + enemy.strength;
    if (enemy.weak > 0) dmg = Math.max(0, Math.floor(dmg * 0.75));
    enemy.intent = { kind: 'attack', amount: dmg };
  } else if (kind === 'defend') {
    enemy.intent = { kind: 'defend', amount: 5 + run.act * 2 };
  } else if (kind === 'buff') {
    enemy.intent = { kind: 'buff', amount: 2 };
  } else {
    enemy.intent = { kind: 'hex', amount: 2 };
  }
}

export function aliveEnemies(run) {
  if (!run.combat) return [];
  return run.combat.enemies.filter((e) => !e.dead);
}

function drawCards(run, count) {
  const c = run.combat;
  for (let i = 0; i < count; i += 1) {
    if (c.hand.length >= PLAYER.maxHand) return;
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) return;
      c.drawPile = shuffled(run.rng, c.discardPile);
      c.discardPile = [];
      log(run, 'Reshuffled the discard pile.');
    }
    c.hand.push(c.drawPile.pop());
  }
}

function attackDamage(run, base, target) {
  const c = run.combat;
  let dmg = base + c.playerStrength;
  if (c.playerWeak > 0) dmg = Math.floor(dmg * 0.75);
  if (target && target.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

function damageEnemy(run, enemy, raw) {
  const absorbed = Math.min(enemy.block, raw);
  enemy.block -= absorbed;
  const dealt = raw - absorbed;
  enemy.hp -= dealt;
  run.stats.damageDealt += dealt;
  if (dealt > 0) addFloat(run, 'enemy', run.combat.enemies.indexOf(enemy), `-${dealt}`, '#ffd166');
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.dead = true;
    run.stats.kills += 1;
    run.score += 10;
    log(run, `${enemy.name} is defeated!`);
  }
  return dealt;
}

function damagePlayer(run, raw) {
  const c = run.combat;
  const absorbed = Math.min(c.playerBlock, raw);
  c.playerBlock -= absorbed;
  const dealt = raw - absorbed;
  run.hp -= dealt;
  if (dealt > 0) addFloat(run, 'player', 0, `-${dealt}`, '#ff6b6b');
  if (run.hp <= 0) {
    run.hp = 0;
    gameOver(run, 'Your ember went out in the deep.');
  }
  return dealt;
}

/** Play the card at handIndex, aimed at enemy index targetIndex (ignored for self/all cards). */
export function playCard(run, handIndex, targetIndex = 0) {
  const c = run.combat;
  if (!c || run.screen !== SCREEN_COMBAT) return false;
  const card = c.hand[handIndex];
  if (!card) return false;
  const s = cardStats(card);
  if (s.cost > c.energy) return false;
  const targets = s.target === 'all' ? aliveEnemies(run)
    : s.target === 'enemy' ? [aliveEnemies(run)[targetIndex] ?? aliveEnemies(run)[0]].filter(Boolean)
    : [];
  if (s.target === 'enemy' && targets.length === 0) return false;

  c.energy -= s.cost;
  run.stats.cardsPlayed += 1;
  if (s.damage) {
    for (const enemy of targets) damageEnemy(run, enemy, attackDamage(run, s.damage, enemy));
  }
  if (s.block) {
    c.playerBlock += s.block;
    addFloat(run, 'player', 0, `+${s.block} block`, '#6fb3d8');
  }
  if (s.draw) drawCards(run, s.draw);
  if (s.strength) {
    c.playerStrength += s.strength;
    addFloat(run, 'player', 0, `+${s.strength} STR`, '#f2c94c');
  }
  if (s.weak && targets[0]) { targets[0].weak += s.weak; addFloat(run, 'enemy', c.enemies.indexOf(targets[0]), 'Weak', '#b388eb'); }
  if (s.vulnerable && targets[0]) { targets[0].vulnerable += s.vulnerable; addFloat(run, 'enemy', c.enemies.indexOf(targets[0]), 'Vulnerable', '#ff9f5a'); }
  if (s.burn && targets[0]) { targets[0].burn += s.burn; addFloat(run, 'enemy', c.enemies.indexOf(targets[0]), `Burn ${s.burn}`, '#ff7a3c'); }
  if (s.heal) {
    const healed = Math.min(run.maxHp - run.hp, s.heal);
    run.hp += healed;
    addFloat(run, 'player', 0, `+${healed} HP`, '#7dc383');
  }
  if (s.energy) c.energy += s.energy;

  c.hand.splice(handIndex, 1);
  if (s.exhaust) { /* card leaves the fight */ } else c.discardPile.push(card);
  log(run, `Played ${card.upgraded ? s.name + '+' : s.name}.`);
  if (aliveEnemies(run).length === 0) winCombat(run);
  return true;
}

/** End the hero's turn: every living enemy acts on its intent, then a fresh turn begins. */
export function endTurn(run) {
  const c = run.combat;
  if (!c || run.screen !== SCREEN_COMBAT) return false;
  // Discard the hand.
  while (c.hand.length > 0) c.discardPile.push(c.hand.pop());
  // Enemies act.
  for (const enemy of c.enemies) {
    if (enemy.dead) continue;
    if (enemy.burn > 0) {
      const burnDmg = enemy.burn;
      enemy.burn -= 1;
      damageEnemy(run, enemy, burnDmg);
      if (enemy.dead) continue;
    }
    const intent = enemy.intent;
    if (!intent) continue;
    if (intent.kind === 'attack') {
      let dmg = intent.amount;
      damagePlayer(run, dmg);
      if (run.screen === SCREEN_GAMEOVER) return true;
    } else if (intent.kind === 'defend') {
      enemy.block += intent.amount;
      addFloat(run, 'enemy', c.enemies.indexOf(enemy), `+${intent.amount} block`, '#6fb3d8');
    } else if (intent.kind === 'buff') {
      enemy.strength += intent.amount;
      addFloat(run, 'enemy', c.enemies.indexOf(enemy), `+${intent.amount} STR`, '#f2c94c');
    } else if (intent.kind === 'hex') {
      c.playerWeak = Math.max(c.playerWeak, intent.amount);
      addFloat(run, 'player', 0, 'Weak', '#b388eb');
      log(run, `${enemy.name} hexes you. Your attacks are weakened.`);
    }
    if (aliveEnemies(run).length === 0) { winCombat(run); return true; }
  }
  // All enemies may have died to burn before any of them acted.
  if (aliveEnemies(run).length === 0) { winCombat(run); return true; }
  if (run.screen !== SCREEN_COMBAT) return true;
  // Fresh turn.
  c.turn += 1;
  c.playerBlock = 0;
  if (c.playerWeak > 0) c.playerWeak -= 1;
  for (const enemy of c.enemies) {
    if (enemy.dead) continue;
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
    rollIntent(run, enemy);
  }
  c.energy = c.maxEnergy;
  drawCards(run, PLAYER.handSize + (hasRelic(run, 'lantern') ? 1 : 0));
  return true;
}

function winCombat(run) {
  const c = run.combat;
  const node = findNode(run.map, c.nodeId);
  if (node) node.done = true;
  run.stats.fightsWon += 1;
  run.gold += c.goldReward;
  // Catch your breath after every fight.
  run.hp = Math.min(run.maxHp, run.hp + 5);
  run.score += c.nodeType === 'boss' ? 150 : c.nodeType === 'elite' ? 40 : 15;
  if (hasRelic(run, 'emberHeart')) run.hp = Math.min(run.maxHp, run.hp + 4);
  log(run, `Victory! +${c.goldReward} gold.`);
  run.combat = null;
  if (c.nodeType === 'boss' && run.act >= RUN.acts) {
    run.score += 500;
    run.screen = SCREEN_VICTORY;
    run.message = 'The Hollow King is dust. The delve is yours.';
    return;
  }
  run.rewardFromBoss = c.nodeType === 'boss';
  run.rewardCards = rollRewardCards(run);
  run.screen = SCREEN_REWARD;
}

function rollRewardCards(run) {
  const pool = shuffled(run.rng, REWARD_POOL.slice());
  return pool.slice(0, 3).map((id) => createCard(id));
}

/** Take one of the three reward cards (or skip with index -1). */
export function chooseReward(run, index) {
  if (run.screen !== SCREEN_REWARD) return false;
  if (index >= 0 && run.rewardCards[index]) {
    run.deck.push(run.rewardCards[index]);
    log(run, `Added ${CARD_DEFS[run.rewardCards[index].defId].name} to the deck.`);
  } else {
    log(run, 'Skipped the reward.');
  }
  run.rewardCards = [];
  if (run.rewardFromBoss) {
    run.rewardFromBoss = false;
    run.act += 1;
    run.map = generateMap(run.rng, run.act);
    run.message = `Act ${run.act} — deeper still. Choose a room.`;
    log(run, `Act ${run.act} begins.`);
  }
  run.screen = SCREEN_MAP;
  run.message = 'Choose the next room.';
  return true;
}

function gameOver(run, reason) {
  run.screen = SCREEN_GAMEOVER;
  run.overReason = reason;
  run.combat = null;
  log(run, reason);
}

/** ---------- helpers for render / tests ---------- */

export function log(run, message) {
  run.log.push(message);
  if (run.log.length > 6) run.log.shift();
}

export function addFloat(run, target, index, text, color) {
  run.floats.push({ target, index, text, color, t: 1 });
  if (run.floats.length > 12) run.floats.shift();
}

export function deckCount(run) { return run.deck.length; }
