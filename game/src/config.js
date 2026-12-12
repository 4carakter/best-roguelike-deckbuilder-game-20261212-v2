// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

export const PLAYER = { maxHp: 80, startGold: 0, baseEnergy: 3, handSize: 5, maxHand: 10 };
export const RUN = { acts: 3, mapLayers: 6, restHealPct: 0.4 };

export const PALETTE = {
  backdrop: '#0c0a12',
  panel: '#171224',
  panelEdge: '#3a2f52',
  floor: '#14101f',
  text: '#f2ead8',
  muted: '#a89ec0',
  gold: '#f2c94c',
  ember: '#ff7a3c',
  emberDeep: '#c73e1d',
  green: '#7dc383',
  red: '#e5534b',
  blue: '#5aa9e6',
  purple: '#b388eb',
  cardAttack: '#7a2e22',
  cardSkill: '#23405e',
  cardPower: '#4a3566',
  cardEdge: '#d8c08a',
  enemy: '#8a4b2d',
  block: '#6fb3d8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best score / best floor kept between visits (this browser only). */
export const BEST_KEY = 'emberdeep-delve.best';
export const BEST_FLOOR_KEY = 'emberdeep-delve.best-floor';
