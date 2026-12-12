// The screenshot scenes behind ?shot=start|play|map|end. Each one plays the real rules
// forward from a fresh run, so the frame is what a real game looks like and the same seed
// always gives the same frame. No scene is a mock-up: the combat hand, energy, enemy
// intents and map are all live state.
// - start: the title screen.
// - play: mid-combat in the first fight, hand drawn, energy and intents visible.
// - map: the map after the first fight is won, the next rooms glowing.
// - end: a whole run played out by a reckless autopilot until it ends (death or victory).
import { aliveEnemies, chooseReward, createRun, endTurn, enterNode, playCard, startRun } from './run.js';
import { availableNodes } from './map.js';
import { SCREEN_COMBAT, SCREEN_GAMEOVER, SCREEN_MAP, SCREEN_REST, SCREEN_REWARD, SCREEN_TITLE, SCREEN_TREASURE, SCREEN_VICTORY } from './render.js';

/** A decent autopilot: play every affordable attack on the strongest enemy, guard when hurt. */
function autopilotTurn(run) {
  const c = run.combat;
  if (!c) return;
  let guard = 0;
  for (let i = 0; i < 40 && run.screen === SCREEN_COMBAT; i += 1) {
    const hand = run.combat ? run.combat.hand : [];
    let played = false;
    // Guard first if the hero is below half HP and a guard is affordable.
    if (run.hp < run.maxHp / 2) {
      const gi = hand.findIndex((card) => card.defId === 'guard' || card.defId === 'wall');
      if (gi >= 0 && guard < 1) { playCard(run, gi, 0); guard += 1; played = true; }
    }
    if (played) continue;
    const alive = aliveEnemies(run);
    if (alive.length === 0) return;
    const strongest = alive.reduce((a, b) => (a.hp > b.hp ? a : b));
    const target = run.combat.enemies.indexOf(strongest);
    const ai = hand.findIndex((card) => {
      const s = card.defId;
      return s === 'strike' || s === 'jab' || s === 'ember' || s === 'heavy' || s === 'pierce' || s === 'cleave' || s === 'fireball' || s === 'riposte';
    });
    if (ai < 0) return;
    if (!playCard(run, ai, target)) return;
  }
}

/** A reckless autopilot: plays the first affordable card, never guards, ends turns early. */
function recklessTurn(run) {
  const c = run.combat;
  if (!c) return;
  for (let i = 0; i < 6 && run.screen === SCREEN_COMBAT; i += 1) {
    const hand = run.combat ? run.combat.hand : [];
    const ai = hand.findIndex((card) => card.defId !== 'guard' && card.defId !== 'wall');
    if (ai < 0) return;
    const alive = aliveEnemies(run);
    if (alive.length === 0) return;
    if (!playCard(run, ai, 0)) return;
  }
}

function playFight(run, reckless) {
  let turns = 0;
  while (run.screen === SCREEN_COMBAT && turns < 30) {
    if (reckless) recklessTurn(run); else autopilotTurn(run);
    if (run.screen !== SCREEN_COMBAT) break;
    endTurn(run);
    turns += 1;
  }
  // After a win, take the first reward card.
  if (run.screen === SCREEN_REWARD) chooseReward(run, 0);
}

function firstNodeOfType(run, type) {
  const nodes = availableNodes(run.map);
  return nodes.find((n) => n.type === type) || nodes[0];
}

export function stageShot(name, run) {
  startRun(run);
  if (name === 'start') {
    // Title screen over a fresh run.
    const fresh = createRun(run.seed);
    Object.assign(run, fresh);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    const node = firstNodeOfType(run, 'battle');
    enterNode(run, node.id);
    // Two real turns: play some cards, let the enemy hit back once.
    autopilotTurn(run);
    if (run.screen === SCREEN_COMBAT) endTurn(run);
    if (run.screen === SCREEN_COMBAT) autopilotTurn(run);
    return { screen: run.screen === SCREEN_COMBAT ? SCREEN_COMBAT : SCREEN_MAP, best: 0 };
  }
  if (name === 'map') {
    const node = firstNodeOfType(run, 'battle');
    enterNode(run, node.id);
    playFight(run, false);
    return { screen: run.screen === SCREEN_MAP ? SCREEN_MAP : run.screen, best: 0 };
  }
  // end: play the whole run recklessly until it ends.
  let steps = 0;
  while (run.screen !== SCREEN_GAMEOVER && run.screen !== SCREEN_VICTORY && steps < 400) {
    steps += 1;
    if (run.screen === SCREEN_MAP) {
      const node = firstNodeOfType(run, 'battle');
      if (!node) break;
      enterNode(run, node.id);
    } else if (run.screen === SCREEN_COMBAT) {
      playFight(run, true);
    } else if (run.screen === SCREEN_REWARD) {
      chooseReward(run, 0);
    } else if (run.screen === SCREEN_REST || run.screen === SCREEN_TREASURE) {
      // Rest/treasure rooms are only entered from the map by picking them; the reckless
      // path only picks battles, so this is a safety net, not a real branch.
      run.screen = SCREEN_MAP;
    } else break;
  }
  const over = run.screen === SCREEN_GAMEOVER || run.screen === SCREEN_VICTORY;
  return { screen: over ? run.screen : SCREEN_MAP, best: run.score };
}
