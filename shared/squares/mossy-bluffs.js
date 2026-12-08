/**
 * Map Square: Mossy Bluffs (col: 0, row: 3)
 * South-west outer corner plateau of the 4×4 Low-Level Area.
 * Weathered cliffs, an overgrown corner stone shrine, alpine pool, and boulders.
 * 180° rotational mirror (-x, -z) of Cragwatch Ridge [3, 0].
 */

export default {
  id: 'mossy_bluffs',
  name: 'Mossy Bluffs',
  subtitle: 'Weathered Plateau',
  region: 'low_level',
  levelRange: [3, 5],
  grid: { col: 0, row: 3 },
  type: 'wild',

  groundColor: '#7a876f',
  groundPatchColor: '#69755f',
  pathColor: '#b2a68a',
  cliffColor: '#636961',
  paths: ['north', 'east'],

  clearings: [{ x: 0, z: 0, r: 21 }],

  scenery: {
    exact: [
      // Overgrown octagonal stone shrine where the north & east corner roads bend
      { kind: 'ruin_floor', x: 0, z: 0, radius: 17 },
      { kind: 'ruin_arch', x: 0, z: -15.5, rot: 0 },
      { kind: 'ruin_arch', x: 15.5, z: 0, rot: Math.PI / 2 },

      // Crumbling walls backing the outer cliff corner (west & south)
      { kind: 'ruin_wall', x: -15.5, z: 0, rot: Math.PI / 2, scale: 1.15 },
      { kind: 'ruin_wall', x: 0, z: 15.5, rot: Math.PI, scale: 1.15 },
      { kind: 'ruin_pillar', x: -12, z: -12, scale: 1.15, rot: 0.2 },
      { kind: 'ruin_pillar', x: 12, z: -12, scale: 1.1, rot: -0.3 },
      { kind: 'ruin_pillar', x: -12, z: 12, scale: 1.2, rot: -0.25 },
      { kind: 'ruin_pillar', x: 12, z: 12, scale: 1.05, rot: 0.35 },

      // Waypost lanterns marking the corner turn
      { kind: 'lantern', x: -6.2, z: -86 },
      { kind: 'lantern', x: 86, z: -6.2 },

      // High-bluff clear pond tucked in the outer SW corner
      { kind: 'pond', x: -56, z: 56, radius: 12 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'pine_tree', x: -42, z: -44, rot: 0.25 },
      { kind: 'iron_vein', x: 44, z: -42, rot: -0.3 },
      { kind: 'silver_vein', x: -46, z: 44, rot: 0.2 },
    ],

    scatter: [
      { kind: 'reeds', count: 16, minScale: 0.85, maxScale: 1.2, ringAround: { x: -56, z: 56, minR: 11.4, maxR: 13.8 } },
      { kind: 'boulder', count: 24, minScale: 0.85, maxScale: 1.45, minRadius: 24 },
      { kind: 'moss_rock', count: 28, minScale: 0.8, maxScale: 1.35, minRadius: 22 },
      { kind: 'pine_tree', count: 26, minScale: 0.95, maxScale: 1.5, minRadius: 25 },
      { kind: 'leafy_tree', count: 14, minScale: 0.9, maxScale: 1.35, minRadius: 26 },
      { kind: 'bush', count: 30, minScale: 0.75, maxScale: 1.3, minRadius: 21 },
      { kind: 'flower', count: 50, minScale: 0.85, maxScale: 1.3, minRadius: 18 },
    ],
  },

  // 3 corner frontier groups (Lv. 3–5), 180° rotated in Cragwatch Ridge [3, 0]
  monsterGroups: [
    { id: 'mb_wisps', type: 'brook_wisp', count: 3, x: -42, z: -42, spread: 5.8 },
    { id: 'mb_wolves', type: 'bramble_wolf', count: 3, x: 42, z: -38, spread: 6.0 },
    { id: 'mb_hounds', type: 'timber_hound', count: 3, x: 44, z: 42, spread: 6.0 },
  ],
};
