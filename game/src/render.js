// Drawing only: the run's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Every clickable thing registers a
// hit-box in `clickables` (read by main.js after each draw), so mouse and keyboard drive
// the same actions. All art is drawn with canvas shapes and text — no external assets.
import { FIELD, FONT, PALETTE, PLAYER } from './config.js';
import { cardLabel, cardStats } from './cards.js';
import { RELICS } from './enemies.js';
import { aliveEnemies, deckCount } from './run.js';
import { availableNodes, nodeInfo } from './map.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_COMBAT = 'combat';
export const SCREEN_REWARD = 'reward';
export const SCREEN_REST = 'rest';
export const SCREEN_TREASURE = 'treasure';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_GAMEOVER = 'gameover';

const CARD_W = 150;
const CARD_H = 196;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const clickables = [];
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = weight + size;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(String(value), x, y);
  }

  function hot(id, x, y, w, h) { clickables.push({ id, x, y, w, h }); }

  function button(id, x, y, w, h, label, enabled = true, accent = false) {
    context.fillStyle = enabled ? (accent ? '#8a5a1d' : '#2a2140') : '#1c1826';
    roundRect(context, x, y, w, h, 10);
    context.fill();
    context.strokeStyle = enabled ? (accent ? PALETTE.gold : PALETTE.panelEdge) : '#332c44';
    context.lineWidth = 2;
    context.stroke();
    text(label, x + w / 2, y + h / 2 + 7, 20, enabled ? PALETTE.text : PALETTE.muted, 'center', '600');
    if (enabled) hot(id, x, y, w, h);
  }

  function drawBackground() {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#171224');
    g.addColorStop(0.6, '#0e0b18');
    g.addColorStop(1, '#0c0a12');
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Ember motes drifting up from the floor.
    context.fillStyle = 'rgba(255, 122, 60, 0.16)';
    const motes = [[90, 640], [240, 690], [420, 660], [700, 700], [900, 650], [1100, 690], [1220, 640], [560, 680]];
    for (const [mx, my] of motes) {
      context.beginPath();
      context.arc(mx, my, 3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#14101f';
    context.fillRect(0, 676, FIELD.width, 44);
  }

  function drawHud(run) {
    context.fillStyle = 'rgba(10, 8, 16, 0.85)';
    context.fillRect(0, 0, FIELD.width, 56);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 56, FIELD.width, 2);
    // HP bar
    text('HP', 20, 36, 18, PALETTE.muted, 'left', '600');
    context.fillStyle = '#3a1520';
    roundRect(context, 56, 18, 200, 22, 6);
    context.fill();
    const hpFrac = Math.max(0, run.hp / run.maxHp);
    context.fillStyle = hpFrac > 0.5 ? '#c73e1d' : hpFrac > 0.25 ? '#d86a2a' : '#e5534b';
    if (hpFrac > 0) { roundRect(context, 56, 18, 200 * hpFrac, 22, 6); context.fill(); }
    text(`${run.hp} / ${run.maxHp}`, 156, 36, 16, PALETTE.text, 'center', '600');
    // Gold, act, floor, score
    text(`💰 ${run.gold}`, 290, 36, 18, PALETTE.gold, 'left', '600');
    text(`Act ${run.act} / 3`, 430, 36, 18, PALETTE.text, 'left', '600');
    text(`Floor ${run.floor}`, 540, 36, 18, PALETTE.muted, 'left');
    text(`Score ${run.score}`, 650, 36, 18, PALETTE.text, 'left', '600');
    // Relics
    let rx = 800;
    for (const id of run.relics) {
      const relic = RELICS[id];
      context.fillStyle = '#2a2140';
      context.beginPath(); context.arc(rx + 14, 28, 15, 0, Math.PI * 2); context.fill();
      context.strokeStyle = PALETTE.gold; context.lineWidth = 1.5; context.stroke();
      text(relic.glyph, rx + 14, 35, 16, PALETTE.text, 'center');
      rx += 36;
    }
    // Deck button
    button('deck', 1080, 10, 110, 36, `🂠 Deck ${deckCount(run)}`, true);
    button('mute', 1196, 10, 74, 36, '♪', true);
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 32 + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', '700');
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 122 + i * 32, 20, PALETTE.muted, 'center'));
    if (prompt) text(prompt, FIELD.width / 2, y + height - 28, 20, PALETTE.gold, 'center');
    return { x, y, width, height };
  }

  function drawCard(x, y, w, h, card, opts = {}) {
    const s = cardStats(card);
    const kindColor = s.kind === 'attack' ? PALETTE.cardAttack : s.kind === 'skill' ? PALETTE.cardSkill : PALETTE.cardPower;
    context.save();
    if (opts.selected) context.translate(0, -18);
    context.fillStyle = kindColor;
    roundRect(context, x, y, w, h, 10);
    context.fill();
    context.strokeStyle = opts.selected ? PALETTE.gold : PALETTE.cardEdge;
    context.lineWidth = opts.selected ? 4 : 2;
    context.stroke();
    // Cost orb
    context.fillStyle = '#1d6fb8';
    context.beginPath(); context.arc(x + 22, y + 22, 16, 0, Math.PI * 2); context.fill();
    context.strokeStyle = '#bcd9ff'; context.lineWidth = 1.5; context.stroke();
    text(s.cost, x + 22, y + 28, 20, '#fff', 'center', '700');
    // Kind label
    text(s.kind.toUpperCase(), x + w - 10, y + 26, 12, '#d8c9a3', 'right', '600');
    // Name
    text(cardLabel(card), x + w / 2, y + 56, 17, PALETTE.text, 'center', '700');
    // Glyph art
    context.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(context, x + 16, y + 66, w - 32, 62, 8);
    context.fill();
    text(s.glyph, x + w / 2, y + 112, 40, '#ffe9b0', 'center');
    // Rules text
    context.font = `15px ${FONT}`;
    const lines = wrapText(context, s.text, w - 24);
    lines.forEach((line, i) => text(line, x + w / 2, y + 152 + i * 18, 15, '#efe6cf', 'center'));
    if (opts.indexLabel !== undefined) text(`[${opts.indexLabel + 1}]`, x + w / 2, y + h - 8, 12, '#cbbd93', 'center');
    context.restore();
  }

  function drawEnemy(run, enemy, index, total) {
    const cx = total === 1 ? 640 : 500 + index * 280;
    const cy = 300;
    const r = enemy.boss ? 62 : 52;
    if (enemy.dead) return;
    // Intent bubble
    const intent = enemy.intent;
    if (intent) {
      const label = intent.kind === 'attack' ? `⚔ ${intent.amount}`
        : intent.kind === 'defend' ? `🛡 ${intent.amount}`
        : intent.kind === 'buff' ? '▲ +2 STR' : '☠ Weak';
      const iw = 118;
      context.fillStyle = intent.kind === 'attack' ? '#4a1d18' : '#1d2a3a';
      roundRect(context, cx - iw / 2, cy - r - 78, iw, 34, 16);
      context.fill();
      context.strokeStyle = intent.kind === 'attack' ? PALETTE.red : PALETTE.blue;
      context.lineWidth = 2;
      context.stroke();
      text(label, cx, cy - r - 54, 17, '#fff', 'center', '700');
    }
    // Body
    context.fillStyle = enemy.color;
    context.beginPath(); context.arc(cx, cy, r, 0, Math.PI * 2); context.fill();
    context.strokeStyle = 'rgba(0,0,0,0.5)'; context.lineWidth = 3; context.stroke();
    text(enemy.glyph, cx, cy + 16, enemy.boss ? 46 : 38, '#fff', 'center');
    // Eyes
    context.fillStyle = '#fff';
    context.beginPath(); context.arc(cx - 16, cy - 14, 5, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(cx + 16, cy - 14, 5, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#111';
    context.beginPath(); context.arc(cx - 16, cy - 14, 2.5, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(cx + 16, cy - 14, 2.5, 0, Math.PI * 2); context.fill();
    // Name + HP bar
    text(enemy.name + (enemy.boss ? '  👑 BOSS' : ''), cx, cy + r + 26, 17, PALETTE.text, 'center', '600');
    const bw = 130;
    context.fillStyle = '#3a1520';
    roundRect(context, cx - bw / 2, cy + r + 34, bw, 14, 5);
    context.fill();
    const frac = Math.max(0, enemy.hp / enemy.maxHp);
    context.fillStyle = '#e5534b';
    if (frac > 0) { roundRect(context, cx - bw / 2, cy + r + 34, bw * frac, 14, 5); context.fill(); }
    text(`${enemy.hp} / ${enemy.maxHp}`, cx, cy + r + 46, 12, PALETTE.text, 'center', '600');
    // Block + statuses
    let badgeY = cy + r + 62;
    const badges = [];
    if (enemy.block > 0) badges.push([`🛡 ${enemy.block}`, '#6fb3d8']);
    if (enemy.strength > 0) badges.push([`STR ${enemy.strength}`, '#f2c94c']);
    if (enemy.weak > 0) badges.push([`Weak ${enemy.weak}`, '#b388eb']);
    if (enemy.vulnerable > 0) badges.push([`Vuln ${enemy.vulnerable}`, '#ff9f5a']);
    if (enemy.burn > 0) badges.push([`Burn ${enemy.burn}`, '#ff7a3c']);
    if (badges.length > 0) {
      const joined = badges.map((b) => b[0]).join('  ');
      text(joined, cx, badgeY, 14, '#d8c9a3', 'center');
    }
    hot(`enemy:${index}`, cx - r - 8, cy - r - 8, (r + 8) * 2, (r + 8) * 2 + 70);
  }

  function drawHero(run) {
    const c = run.combat;
    const cx = 170;
    const cy = 400;
    // Hooded warden: cloak + ember face
    context.fillStyle = '#3a2f52';
    context.beginPath();
    context.moveTo(cx - 46, cy + 52);
    context.quadraticCurveTo(cx - 52, cy - 30, cx, cy - 58);
    context.quadraticCurveTo(cx + 52, cy - 30, cx + 46, cy + 52);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.gold; context.lineWidth = 2; context.stroke();
    context.fillStyle = '#ff7a3c';
    context.beginPath(); context.arc(cx, cy - 18, 12, 0, Math.PI * 2); context.fill();
    text('🧑', cx, cy + 8, 30, '#fff', 'center');
    text('Ember Warden', cx, cy + 82, 16, PALETTE.text, 'center', '600');
    // Block + statuses
    const badges = [];
    if (c.playerBlock > 0) badges.push(`🛡 ${c.playerBlock}`);
    if (c.playerStrength > 0) badges.push(`STR ${c.playerStrength}`);
    if (c.playerWeak > 0) badges.push(`Weak ${c.playerWeak}`);
    if (badges.length > 0) text(badges.join('   '), cx, cy + 104, 15, '#d8c9a3', 'center');
  }

  // Floating numbers sit beside their target (never over the intent bubble or the
  // turn banner): enemies to the right, the hero to the right of the cloak. Only the
  // six newest are drawn, stacked upward within their own column.
  function drawFloats(run) {
    const recent = run.floats.slice(-6);
    const perTarget = {};
    recent.forEach((f) => {
      const key = `${f.target}:${f.index}`;
      const fi = perTarget[key] || 0;
      perTarget[key] = fi + 1;
      const alpha = Math.max(0, Math.min(1, f.t));
      context.globalAlpha = alpha;
      let x = 640;
      let y = 120;
      if (f.target === 'enemy' && run.combat) {
        const total = run.combat.enemies.length;
        const idx = Math.min(f.index, total - 1);
        const cx = total === 1 ? 640 : 500 + idx * 280;
        const r = run.combat.enemies[idx] && run.combat.enemies[idx].boss ? 62 : 52;
        x = cx + r + 78;
        y = 300 - 10 - fi * 24;
      } else if (f.target === 'player') {
        x = 262;
        y = 380 - fi * 24;
      }
      const rise = (1 - f.t) * 30;
      text(f.text, x, y - rise, 22, f.color, 'center', '700');
      context.globalAlpha = 1;
    });
  }

  function drawTitle(run, best) {
    drawBackground();
    // Big ember sigil
    context.fillStyle = '#ff7a3c';
    context.beginPath(); context.arc(640, 168, 46, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#c73e1d';
    context.beginPath(); context.arc(640, 168, 30, 0, Math.PI * 2); context.fill();
    text('🔥', 640, 184, 40, '#ffe9b0', 'center');
    text('EMBERDEEP DELVE', 640, 268, 64, PALETTE.text, 'center', '800');
    text('A roguelike deckbuilder — descend, fight, and build your deck.', 640, 308, 22, PALETTE.gold, 'center');
    const lines = [
      'Play cards with the mouse, or keys 1–5. Space / Enter ends your turn.',
      'Watch each enemy\'s intent, then strike, guard, or hex it first.',
      'Win fights to add cards, rest at campfires, and beat the boss of each act.',
      'Three acts stand between you and the Hollow King. Good luck, Warden.',
    ];
    lines.forEach((line, i) => text(line, 640, 356 + i * 30, 19, PALETTE.muted, 'center'));
    if (best > 0) text(`Best score: ${best}`, 640, 496, 18, PALETTE.muted, 'center');
    button('start', 540, 520, 200, 56, '▶  Begin the Delve', true, true);
    text('D: view deck   •   M: mute   •   seeded runs: ?seed=N', 640, 620, 15, PALETTE.muted, 'center');
  }

  function drawMap(run) {
    drawBackground();
    drawHud(run);
    text(`Act ${run.act} — Choose your path`, 640, 108, 30, PALETTE.text, 'center', '700');
    text(run.message || 'Click a glowing room to enter it.', 640, 140, 18, PALETTE.muted, 'center');
    const map = run.map;
    const layerX = (layer) => 170 + layer * 188;
    const nodeY = (layer, slot, count) => {
      if (count === 1) return 400;
      return 250 + slot * (300 / (count - 1));
    };
    const available = availableNodes(map).map((n) => n.id);
    // Edges
    context.strokeStyle = 'rgba(168, 158, 192, 0.35)';
    context.lineWidth = 2;
    for (let layer = 0; layer < map.layers.length - 1; layer += 1) {
      for (const node of map.layers[layer]) {
        const x1 = layerX(layer);
        const y1 = nodeY(layer, node.slot, map.layers[layer].length);
        for (const linkId of node.links) {
          const target = map.layers[layer + 1].find((n) => n.id === linkId);
          if (!target) continue;
          const x2 = layerX(layer + 1);
          const y2 = nodeY(layer + 1, target.slot, map.layers[layer + 1].length);
          context.beginPath(); context.moveTo(x1, y1); context.lineTo(x2, y2); context.stroke();
        }
      }
    }
    // Nodes
    for (let layer = 0; layer < map.layers.length; layer += 1) {
      for (const node of map.layers[layer]) {
        const info = nodeInfo(node.type);
        const x = layerX(layer);
        const y = nodeY(layer, node.slot, map.layers[layer].length);
        const isAvailable = available.includes(node.id);
        const isCurrent = map.currentNodeId === node.id;
        const r = node.type === 'boss' ? 34 : 26;
        if (isAvailable) {
          context.fillStyle = 'rgba(242, 201, 76, 0.25)';
          context.beginPath(); context.arc(x, y, r + 10, 0, Math.PI * 2); context.fill();
        }
        context.fillStyle = node.done ? '#2a2438' : info.color;
        context.beginPath(); context.arc(x, y, r, 0, Math.PI * 2); context.fill();
        context.strokeStyle = isCurrent ? PALETTE.gold : isAvailable ? PALETTE.gold : 'rgba(0,0,0,0.5)';
        context.lineWidth = isAvailable || isCurrent ? 3 : 2;
        context.stroke();
        text(node.done ? '✓' : info.glyph, x, y + (node.type === 'boss' ? 12 : 9), node.type === 'boss' ? 28 : 20, '#fff', 'center');
        text(info.label, x, y + r + 20, 13, node.done ? PALETTE.muted : PALETTE.text, 'center', '600');
        if (isAvailable) hot(`node:${node.id}`, x - r - 8, y - r - 8, (r + 8) * 2, (r + 8) * 2 + 24);
      }
    }
    // Legend
    const legend = ['⚔ Battle', '💀 Elite', '🔥 Rest', '💰 Treasure', '👑 Boss'];
    text(legend.join('     '), 640, 668, 16, PALETTE.muted, 'center');
  }

  function drawCombat(run, ui) {
    drawBackground();
    drawHud(run);
    const c = run.combat;
    if (!c) return;
    // Turn banner + log
    text(`Turn ${c.turn} — ${c.nodeType === 'boss' ? 'BOSS FIGHT' : c.nodeType === 'elite' ? 'Elite Fight' : 'Fight'}`, 640, 96, 20, PALETTE.gold, 'center', '700');
    run.log.slice(-3).forEach((line, i) => text(line, 24, 96 + i * 22, 15, PALETTE.muted, 'left'));
    // Enemies
    const alive = c.enemies;
    alive.forEach((enemy, i) => drawEnemy(run, enemy, i, alive.length));
    // Hero
    drawHero(run);
    // Energy orb (left edge, clear of the hand)
    const ex = 72;
    const ey = 606;
    context.fillStyle = '#123a5c';
    context.beginPath(); context.arc(ex, ey, 40, 0, Math.PI * 2); context.fill();
    context.strokeStyle = PALETTE.blue; context.lineWidth = 3; context.stroke();
    text('⚡', ex, ey - 6, 26, '#bcd9ff', 'center');
    text(`${c.energy} / ${c.maxEnergy}`, ex, ey + 58, 16, PALETTE.text, 'center', '700');
    text('ENERGY', ex, ey - 52, 12, PALETTE.muted, 'center', '600');
    // Draw / discard piles
    text(`🂠 Draw ${c.drawPile.length}`, 185, 640, 16, PALETTE.muted, 'center');
    text(`🗑 Discard ${c.discardPile.length}`, 1105, 648, 16, PALETTE.muted, 'center');
    // Hand
    const hand = c.hand;
    const totalW = hand.length * (CARD_W + 10) - 10;
    let hx = (FIELD.width - totalW) / 2;
    const hy = 470;
    hand.forEach((card, i) => {
      const selected = ui.selectedCard === i;
      drawCard(hx, hy, CARD_W, CARD_H, card, { selected, indexLabel: i });
      const s = cardStats(card);
      const playable = s.cost <= c.energy;
      if (!playable) {
        context.fillStyle = 'rgba(10, 8, 16, 0.45)';
        roundRect(context, hx, hy, CARD_W, CARD_H, 10);
        context.fill();
      }
      hot(`card:${i}`, hx, hy - (selected ? 18 : 0), CARD_W, CARD_H + 18);
      hx += CARD_W + 10;
    });
    if (ui.selectedCard !== null && ui.selectedCard !== undefined) {
      const card = hand[ui.selectedCard];
      if (card) {
        const s = cardStats(card);
        const hint = s.target === 'enemy' ? 'Click an enemy to strike it — or click the card again to cancel.'
          : s.target === 'all' ? 'Hits ALL enemies.' : 'Affects you.';
        text(hint, 640, 452, 16, PALETTE.gold, 'center');
      }
    }
    // End Turn
    button('endturn', 1130, 560, 130, 56, 'End Turn ⏎', true, true);
    drawFloats(run);
  }

  function drawReward(run) {
    drawBackground();
    drawHud(run);
    text('Victory! Choose a card for your deck', 640, 130, 30, PALETTE.text, 'center', '700');
    text('Gold earned — pick one card, or skip.', 640, 166, 18, PALETTE.muted, 'center');
    const cards = run.rewardCards;
    const totalW = cards.length * (CARD_W + 24) - 24;
    let x = (FIELD.width - totalW) / 2;
    cards.forEach((card, i) => {
      drawCard(x, 220, CARD_W, CARD_H + 20, card, {});
      hot(`reward:${i}`, x, 220, CARD_W, CARD_H + 20);
      x += CARD_W + 24;
    });
    button('reward-skip', 565, 500, 150, 50, 'Skip', true);
  }

  function drawRest(run) {
    drawBackground();
    drawHud(run);
    const panel = drawPanel('Campfire Rest', [
      `You rest by a quiet fire, deep in the dark. HP ${run.hp} / ${run.maxHp}.`,
      'Choose one:',
    ], '');
    button('rest-heal', 440, panel.y + panel.height - 130, 180, 56, `🔥 Heal ${Math.round(run.maxHp * 0.3)} HP`, true, true);
    button('rest-upgrade', 660, panel.y + panel.height - 130, 180, 56, '⚒ Upgrade a card', true);
  }

  function drawTreasure(run) {
    drawBackground();
    drawHud(run);
    const lines = [`You found a dusty chest: +${run.treasure ? run.treasure.goldGain : 0} gold.`];
    if (run.treasure && run.treasure.relic) lines.push(`Relic found: ${RELICS[run.treasure.relic].name} — ${RELICS[run.treasure.relic].text}`);
    else lines.push('No relic this time — the chest held extra gold instead.');
    const panel = drawPanel('Treasure!', lines, '');
    button('treasure-continue', 565, panel.y + panel.height - 130, 150, 56, 'Continue', true, true);
  }

  function drawEnd(run, best, victory) {
    drawBackground();
    const title = victory ? '🏆 THE DELVE IS YOURS!' : '💀 THE DEEP CLAIMS YOU';
    const lines = victory
      ? [`The Hollow King is dust. You climbed out of Emberdeep alive.`, `Fights won: ${run.stats.fightsWon}   •   Cards played: ${run.stats.cardsPlayed}   •   Damage dealt: ${run.stats.damageDealt}`]
      : [`${run.overReason}`, `You reached Act ${run.act}, Floor ${run.floor}. Fights won: ${run.stats.fightsWon}   •   Cards played: ${run.stats.cardsPlayed}`];
    lines.push(`Score: ${run.score}   •   Best: ${Math.max(best, run.score)}`);
    const panel = drawPanel(title, lines, 'Press Space or click to delve again');
    button('restart', 540, panel.y + panel.height - 116, 200, 52, '↻  Delve Again', true, true);
  }

  function drawDeckOverlay(run) {
    context.fillStyle = 'rgba(8, 6, 12, 0.92)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text(`Your Deck — ${run.deck.length} cards`, 640, 70, 30, PALETTE.text, 'center', '700');
    const perRow = 6;
    const cw = 150;
    const ch = 170;
    const gap = 14;
    const totalW = perRow * (cw + gap) - gap;
    let x0 = (FIELD.width - totalW) / 2;
    run.deck.forEach((card, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const x = x0 + col * (cw + gap);
      const y = 100 + row * (ch + gap);
      // Compact card: reuse drawCard scaled by drawing at smaller height.
      drawCard(x, y, cw, ch, card, {});
    });
    button('deck-close', 565, 640, 150, 50, 'Close (D)', true, true);
  }

  /** Paint one frame. `ui` carries the transient selection/overlay state. */
  function draw(run, screen, best, ui) {
    clickables.length = 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) drawTitle(run, best);
    else if (screen === SCREEN_MAP) drawMap(run);
    else if (screen === SCREEN_COMBAT) drawCombat(run, ui);
    else if (screen === SCREEN_REWARD) drawReward(run);
    else if (screen === SCREEN_REST) drawRest(run);
    else if (screen === SCREEN_TREASURE) drawTreasure(run);
    else if (screen === SCREEN_VICTORY) drawEnd(run, best, true);
    else if (screen === SCREEN_GAMEOVER) drawEnd(run, best, false);
    if (ui.showDeck && screen !== SCREEN_TITLE) drawDeckOverlay(run);
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    clickables,
    /** Map a client (mouse) point to logical 1280x720 coordinates, honouring letterboxing. */
    clientToLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
      const ox = (rect.width - FIELD.width * scale) / 2;
      const oy = (rect.height - FIELD.height * scale) / 2;
      return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
    },
  };
}
