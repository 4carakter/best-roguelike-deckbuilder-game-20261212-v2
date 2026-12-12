// Boot and the one loop: input is read every frame, floating damage numbers age, and the
// renderer paints the run's screen. Clicks hit-test the renderer's clickables; keys 1-5 play
// cards, Space/Enter confirms or ends the turn, D toggles the deck view, M mutes.
// ?seed=N fixes the run. ?shot=start|play|map|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_FLOOR_KEY, BEST_KEY } from './config.js';
import {
  SCREEN_COMBAT, SCREEN_GAMEOVER, SCREEN_MAP, SCREEN_REST, SCREEN_REWARD, SCREEN_TITLE,
  SCREEN_TREASURE, SCREEN_VICTORY, aliveEnemies, chooseReward, createRun, endTurn, enterNode,
  playCard, restHeal, restUpgrade, startRun,
} from './run.js';
import { ACTION_CONFIRM, ACTION_DECK, ACTION_MUTE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';
import { cardStats } from './cards.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const run = createRun(seed);
const renderer = createRenderer(canvas);
const sound = createSound();

// Exposed for debugging and automated play-tests (no secrets, just the run state).
window.__emberdeepRun = run;
window.__emberdeepErrors = [];
window.addEventListener('error', (event) => {
  window.__emberdeepErrors.push(String(event.message || event.error || 'unknown error'));
});

/** Transient UI state: which card is selected, which enemy is hovered for targeting. */
const ui = { selectedCard: null, showDeck: false };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function readBestFloor() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_FLOOR_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBestFloor(value) {
  try {
    window.localStorage.setItem(BEST_FLOOR_KEY, String(value));
  } catch {
    // Ignore.
  }
}

function runShot(name) {
  const scene = stageShot(name, run);
  let painted = 0;
  function paint() {
    renderer.draw(run, scene.screen, scene.best, { selectedCard: null, showDeck: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let best = readBest();
  let bestFloor = readBestFloor();
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function recordEnd() {
    if (run.score > best) {
      best = run.score;
      saveBest(best);
    }
    if (run.floor > bestFloor) {
      bestFloor = run.floor;
      saveBestFloor(bestFloor);
    }
  }

  /** Play the selected card, or select it. Self/all cards play at once; attacks need a target. */
  function useCard(handIndex) {
    const c = run.combat;
    if (!c) return;
    const card = c.hand[handIndex];
    if (!card) return;
    const s = cardStats(card);
    if (s.cost > c.energy) {
      announce('Not enough energy.');
      return;
    }
    if (s.target === 'enemy') {
      if (ui.selectedCard === handIndex) {
        ui.selectedCard = null; // cancel targeting
        return;
      }
      ui.selectedCard = handIndex;
      announce(`${s.name}: click an enemy.`);
      return;
    }
    if (playCard(run, handIndex, 0)) {
      sound.playCard();
      afterCombatAction();
    }
  }

  /** After a card play or an end turn, check for win/loss sounds and clear selection. */
  function afterCombatAction() {
    ui.selectedCard = null;
    if (run.screen === SCREEN_GAMEOVER) {
      recordEnd();
      sound.lose();
      announce(`Game over. Score ${run.score}.`);
    } else if (run.screen === SCREEN_REWARD) {
      sound.win();
      announce('Victory! Choose a card.');
    } else if (run.screen === SCREEN_VICTORY) {
      recordEnd();
      sound.win();
      announce(`Victory! Score ${run.score}.`);
    }
  }

  function handleClick(x, y) {
    sound.unlock();
    if (ui.showDeck) {
      // Any click on the close button closes the overlay; other clicks are swallowed.
      for (const box of renderer.clickables) {
        if (box.id === 'deck-close' && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
          ui.showDeck = false;
          sound.click();
          return;
        }
      }
      return;
    }
    let hit = null;
    for (const box of renderer.clickables) {
      if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) hit = box;
    }
    if (!hit) {
      ui.selectedCard = null;
      return;
    }
    const [kind, arg] = hit.id.split(':');
    if (kind === 'start' || kind === 'restart') {
      startRun(run);
      ui.selectedCard = null;
      sound.click();
      announce('The delve begins. Choose a room.');
    } else if (kind === 'node') {
      if (enterNode(run, arg)) sound.click();
    } else if (kind === 'card') {
      useCard(Number(arg));
    } else if (kind === 'enemy') {
      const enemyIndex = Number(arg);
      if (ui.selectedCard !== null && ui.selectedCard !== undefined) {
        const enemy = run.combat ? run.combat.enemies[enemyIndex] : null;
        const alive = aliveEnemies(run);
        const target = enemy ? alive.indexOf(enemy) : -1;
        if (target >= 0 && playCard(run, ui.selectedCard, target)) {
          sound.playCard();
          afterCombatAction();
        } else {
          ui.selectedCard = null;
        }
      }
    } else if (kind === 'endturn') {
      if (endTurn(run)) {
        sound.click();
        afterCombatAction();
        if (run.screen === SCREEN_GAMEOVER) sound.hurt();
      }
    } else if (kind === 'reward') {
      if (chooseReward(run, Number(arg))) sound.coin();
    } else if (kind === 'reward-skip') {
      if (chooseReward(run, -1)) sound.click();
    } else if (kind === 'rest-heal') {
      if (restHeal(run)) sound.coin();
    } else if (kind === 'rest-upgrade') {
      if (restUpgrade(run)) sound.coin();
    } else if (kind === 'treasure-continue') {
      if (run.screen === SCREEN_TREASURE) {
        run.screen = SCREEN_MAP;
        sound.coin();
      }
    } else if (kind === 'deck') {
      ui.showDeck = true;
      sound.click();
    } else if (kind === 'mute') {
      sound.toggleMute();
    }
  }

  const input = createInput(canvas, handleClick, (cx, cy) => renderer.clientToLogical(cx, cy));

  function handleKeys() {
    const actions = input.takeActions();
    const cardKeys = input.takeCardKeys();
    if (actions & ACTION_MUTE) sound.toggleMute();
    if (actions & ACTION_DECK) {
      if (run.screen !== SCREEN_TITLE) ui.showDeck = !ui.showDeck;
      return;
    }
    if (ui.showDeck) {
      if (actions & ACTION_CONFIRM) ui.showDeck = false;
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (run.screen === SCREEN_TITLE || run.screen === SCREEN_GAMEOVER || run.screen === SCREEN_VICTORY) {
        startRun(run);
        ui.selectedCard = null;
        announce('The delve begins. Choose a room.');
      } else if (run.screen === SCREEN_COMBAT) {
        if (endTurn(run)) afterCombatAction();
      } else if (run.screen === SCREEN_TREASURE) {
        run.screen = SCREEN_MAP;
      }
    }
    if (run.screen === SCREEN_COMBAT) {
      for (const key of cardKeys) {
        if (key < run.combat.hand.length) useCard(key);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Age the floating damage numbers.
    for (let i = run.floats.length - 1; i >= 0; i -= 1) {
      run.floats[i].t -= dt * 1.4;
      if (run.floats[i].t <= 0) run.floats.splice(i, 1);
    }
    handleKeys();
    renderer.draw(run, run.screen, best, ui);
  }

  announce('Emberdeep Delve. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
