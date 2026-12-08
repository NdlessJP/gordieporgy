/**
 * Map Square: Whispering Pines (col: 2, row: 0)
 * Northern shaded pine timberland along the highway between North Crossing and Cragwatch Ridge.
 * Tall evergreens, mossy boulders, fallen trunks, and quiet mushroom clearings.
 * 180° rotational mirror (-x, -z) of Duskwood Fringe [1, 3].
 */

export default {
  id: 'whispering_pines',
  name: 'Whispering Pines',
  subtitle: 'Shaded Timberland',
  region: 'low_level',
  levelRange: [3, 4],
  grid: { col: 2, row: 0 },
  type: 'wild',

  groundColor: '#426943',
  groundPatchColor: '#375938',
  pathColor: '#998462',
  cliffColor: '#566163',
  paths: ['west', 'east'],

  clearings: [{ x: 0, z: 0, r: 17 }],

  scenery: {
    exact: [
      { kind: 'clearing_pad', x: 0, z: 0, radius: 14, color: '#557a52' },

      // Old road waypost lanterns & a small traveler's rest bench off the road
      { kind: 'lantern', x: -86, z: -6.2 },
      { kind: 'lantern', x: 86, z: -6.2 },
      { kind: 'lantern', x: -14, z: -6.2 },
      { kind: 'lantern', x: 14, z: 6.2 },
      { kind: 'log_bench', x: 0, z: -10.2, rot: Math.PI / 2 },

      // Standing mossy stones & old stumps framing the rest stop
      { kind: 'moss_rock', x: -12, z: -12, scale: 1.35, rot: 0.35 },
      { kind: 'moss_rock', x: 12, z: -11, scale: 1.25, rot: -0.4 },
      { kind: 'fallen_log', x: -9, z: 12.5, rot: 0.2, scale: 1.2 },
      { kind: 'stump', x: 10, z: 12, scale: 1.25 },
      { kind: 'ruin_pillar', x: -56, z: -50, scale: 1.15, rot: 0.2 },
      { kind: 'ruin_pillar', x: -48, z: -56, scale: 0.95, rot: -0.5 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'pine_tree', x: -40, z: 36, rot: 0.2 },
      { kind: 'copper_vein', x: 42, z: -36, rot: -0.25 },
      { kind: 'iron_vein', x: 38, z: 42, rot: 0.3 },
    ],

    scatter: [
      { kind: 'pine_tree', count: 60, minScale: 1.0, maxScale: 1.65, minRadius: 21 },
      { kind: 'leafy_tree', count: 16, minScale: 0.9, maxScale: 1.4, minRadius: 24 },
      { kind: 'bush', count: 36, minScale: 0.8, maxScale: 1.35, minRadius: 19 },
      { kind: 'moss_rock', count: 22, minScale: 0.8, maxScale: 1.35, minRadius: 22 },
      { kind: 'stump', count: 14, minScale: 0.85, maxScale: 1.3, minRadius: 22 },
      { kind: 'mushroom', count: 36, minScale: 0.85, maxScale: 1.35, minRadius: 15 },
      { kind: 'fallen_log', count: 7, minScale: 0.9, maxScale: 1.3, minRadius: 30 },
    ],
  },

  // 3 mid-starter groups (Lv. 3–4), 180° rotated in Duskwood Fringe [1, 3]
  monsterGroups: [
    { id: 'wp_crawlers', type: 'fern_crawler', count: 3, x: -44, z: 38, spread: 5.8 },
    { id: 'wp_wolves_n', type: 'bramble_wolf', count: 3, x: 40, z: -38, spread: 6.0 },
    { id: 'wp_wolves_s', type: 'bramble_wolf', count: 3, x: 46, z: 40, spread: 6.0 },
  ],
};
