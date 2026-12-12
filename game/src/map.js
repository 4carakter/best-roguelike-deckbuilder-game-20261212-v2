// The map of rooms: a branching path through one act. Layers run left to right; each
// layer holds 2-3 nodes, each node links to 1-2 nodes in the next layer, and the last
// layer is always the act boss. Finishing the boss ends the act (or the run, on act 3).
import { pick } from './random.js';

export const NODE_TYPES = ['battle', 'elite', 'rest', 'treasure'];

/** Build a fresh map for an act. rng is the run's seeded generator. */
export function generateMap(rng, act) {
  const layers = [];
  const layerCount = 6; // layers 0..4 mixed rooms, layer 5 the boss
  for (let layer = 0; layer < layerCount; layer += 1) {
    const nodes = [];
    if (layer === 0) {
      for (let i = 0; i < 3; i += 1) nodes.push(makeNode(rng, 'battle', layer, i));
    } else if (layer === layerCount - 1) {
      nodes.push(makeNode(rng, 'boss', layer, 0));
    } else {
      const count = 2 + (rng() < 0.5 ? 1 : 0);
      for (let i = 0; i < count; i += 1) {
        const roll = rng();
        let type = 'battle';
        if (roll < 0.18) type = 'elite';
        else if (roll < 0.38) type = 'rest';
        else if (roll < 0.56) type = 'treasure';
        nodes.push(makeNode(rng, type, layer, i));
      }
    }
    layers.push(nodes);
  }
  // Links: every node reaches the nearest node(s) of the next layer.
  for (let layer = 0; layer < layerCount - 1; layer += 1) {
    const from = layers[layer];
    const to = layers[layer + 1];
    for (const node of from) {
      node.links = [];
      const nearest = to.slice().sort((a, b) => Math.abs(a.slot - node.slot) - Math.abs(b.slot - node.slot));
      node.links.push(nearest[0].id);
      if (to.length > 1 && rng() < 0.6 && nearest[1]) node.links.push(nearest[1].id);
    }
    // Every node in the next layer must be reachable from somewhere.
    for (const node of to) {
      if (!from.some((f) => f.links.includes(node.id))) {
        const closest = from.slice().sort((a, b) => Math.abs(a.slot - node.slot) - Math.abs(b.slot - node.slot))[0];
        closest.links.push(node.id);
      }
    }
  }
  return { act, layers, currentLayer: -1, currentNodeId: null };
}

function makeNode(rng, type, layer, slot) {
  return { id: `L${layer}N${slot}`, type, layer, slot, links: [], done: false, _seed: rng() };
}

/** Nodes the hero may enter right now: the first layer's nodes, or the links of the node just cleared. */
export function availableNodes(map) {
  if (map.currentLayer < 0) return map.layers[0];
  const current = findNode(map, map.currentNodeId);
  if (!current) return map.layers[0];
  return current.links.map((id) => findNode(map, id)).filter(Boolean);
}

export function findNode(map, id) {
  for (const layer of map.layers) for (const node of layer) if (node.id === id) return node;
  return null;
}

/** Room label and icon for the map legend and node drawing. */
export function nodeInfo(type) {
  switch (type) {
    case 'battle': return { label: 'Battle', glyph: '⚔', color: '#c75b39' };
    case 'elite': return { label: 'Elite', glyph: '💀', color: '#b388eb' };
    case 'rest': return { label: 'Rest', glyph: '🔥', color: '#7dc383' };
    case 'treasure': return { label: 'Treasure', glyph: '💰', color: '#f2c94c' };
    case 'boss': return { label: 'Boss', glyph: '👑', color: '#e5534b' };
    default: return { label: type, glyph: '?', color: '#a89ec0' };
  }
}
