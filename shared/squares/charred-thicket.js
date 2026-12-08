/**
 * Map Square: Charred Thicket (col: 3, row: 1)
 * Outer eastern low-level bogland north of Mire Wilds [3, 2].
 * Murky pools, smoldering vents, twisted swamp trees, and fungi.
 * Exact 180° rotational mirror (-x, -z) of Cloverbrook [0, 2].
 */

export default {
  id: 'charred_thicket',
  name: 'Charred Thicket',
  subtitle: 'Smoldering Bog',
  region: 'low_level',
  levelRange: [1, 3],
  grid: { col: 3, row: 1 },
  type: 'wild',

  groundColor: '#4f4f42',
  groundPatchColor: '#424236',
  pathColor: '#6e6352',
  cliffColor: '#3b3c35',
  paths: ['south', 'north', 'west'],

  clearings: [{ x: 0, z: 0, r: 16 }],

  scenery: {
    exact: [
      { kind: 'clearing_pad', x: 0, z: 0, radius: 13.5, color: '#5c5b4c' },

      // Iron braziers along the trail junction
      { kind: 'brazier', x: 6.2, z: 14 },
      { kind: 'brazier', x: 6.2, z: -14 },
      { kind: 'brazier', x: -86, z: 6.2 },

      // Eastern chain of murky bog pools + smoldering vent
      { kind: 'murky_pool', x: 56, z: 44, radius: 13 },
      { kind: 'murky_pool', x: 54, z: -14, radius: 14 },
      { kind: 'murky_pool', x: 48, z: -58, radius: 11 },
      { kind: 'ember_pit', x: 26, z: -58, radius: 5.0 },

      // Mossy rocks & fallen log framing the clearing
      { kind: 'moss_rock', x: 12.5, z: 11.5, scale: 1.25, rot: -0.3 },
      { kind: 'ash_rock', x: -13.0, z: -12.0, scale: 1.15, rot: 0.4 },
      { kind: 'fallen_log', x: 13.0, z: -12.0, rot: -0.55, scale: 1.15 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'oak_tree', x: 40, z: -40, rot: 0.2 },
      { kind: 'copper_vein', x: -40, z: 40, rot: -0.2 },
    ],

    scatter: [
      { kind: 'reeds', count: 20, minScale: 0.85, maxScale: 1.25, ringAround: { x: 56, z: 44, minR: 12.4, maxR: 15.0 } },
      { kind: 'reeds', count: 20, minScale: 0.9, maxScale: 1.3, ringAround: { x: 54, z: -14, minR: 13.4, maxR: 16.0 } },
      { kind: 'reeds', count: 14, minScale: 0.85, maxScale: 1.25, ringAround: { x: 48, z: -58, minR: 10.5, maxR: 13.0 } },
      { kind: 'twisted_tree', count: 28, minScale: 0.92, maxScale: 1.48, minRadius: 21 },
      { kind: 'dead_tree', count: 16, minScale: 0.9, maxScale: 1.4, minRadius: 24 },
      { kind: 'dry_bush', count: 32, minScale: 0.75, maxScale: 1.3, minRadius: 19 },
      { kind: 'mushroom', count: 40, minScale: 0.85, maxScale: 1.35, minRadius: 15 },
      { kind: 'moss_rock', count: 18, minScale: 0.8, maxScale: 1.3, minRadius: 24 },
    ],
  },

  // 3 low-level bog-wing groups (Lv. 1–3) — exact 180° rotational mirror (-x, -z) of Cloverbrook
  monsterGroups: [
    { id: 'ct_slimes', type: 'bog_slime', count: 3, x: -40, z: 40, spread: 5.5 },
    { id: 'ct_beetles', type: 'mire_beetle', count: 3, x: -42, z: -36, spread: 5.5 },
    { id: 'ct_wisps', type: 'mire_wisp', count: 3, x: 24, z: 56, spread: 5.8 },
  ],
};
