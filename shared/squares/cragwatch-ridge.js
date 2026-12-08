/**
 * Map Square: Cragwatch Ridge (col: 3, row: 0)
 * North-east outer corner highland of the 4×4 Low-Level Area.
 * Dry stone crags, shattered watchtower ruins, ember vents, and boulders.
 * Exact 180° rotational mirror (-x, -z) of Mossy Bluffs [0, 3].
 */

export default {
  id: 'cragwatch_ridge',
  name: 'Cragwatch Ridge',
  subtitle: 'Highland Outcrop',
  region: 'low_level',
  levelRange: [3, 5],
  grid: { col: 3, row: 0 },
  type: 'wild',

  groundColor: '#858272',
  groundPatchColor: '#737061',
  pathColor: '#9e927c',
  cliffColor: '#59554e',
  paths: ['south', 'west'],

  clearings: [{ x: 0, z: 0, r: 21 }],

  scenery: {
    exact: [
      // Shattered watchtower courtyard where the south & west corner roads bend
      { kind: 'ruin_floor', x: 0, z: 0, radius: 17 },
      { kind: 'ruin_arch', x: 0, z: 15.5, rot: 0 },
      { kind: 'ruin_arch', x: -15.5, z: 0, rot: Math.PI / 2 },

      // Crumbling walls backing the outer cliff corner (east & north)
      { kind: 'ruin_wall', x: 15.5, z: 0, rot: Math.PI / 2, scale: 1.15 },
      { kind: 'ruin_wall', x: 0, z: -15.5, rot: 0, scale: 1.15 },
      { kind: 'ruin_pillar', x: 12, z: 12, scale: 1.15, rot: -0.2 },
      { kind: 'ruin_pillar', x: -12, z: 12, scale: 1.1, rot: 0.3 },
      { kind: 'ruin_pillar', x: 12, z: -12, scale: 1.2, rot: 0.25 },
      { kind: 'ruin_pillar', x: -12, z: -12, scale: 1.05, rot: -0.35 },

      // Road entrance braziers mirroring Mossy Bluffs' lanterns
      { kind: 'brazier', x: 6.2, z: 86 },
      { kind: 'brazier', x: -86, z: 6.2 },

      // Glowing ridge ember pits tucked in the outer NE corner
      { kind: 'ember_pit', x: 56, z: -56, radius: 6.5 },
      { kind: 'ember_pit', x: 42, z: -66, radius: 4.8 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'pine_tree', x: 42, z: 44, rot: 0.25 },
      { kind: 'iron_vein', x: -44, z: 42, rot: -0.3 },
      { kind: 'silver_vein', x: 46, z: -44, rot: 0.2 },
    ],

    scatter: [
      { kind: 'boulder', count: 26, minScale: 0.85, maxScale: 1.48, minRadius: 24 },
      { kind: 'ash_rock', count: 28, minScale: 0.8, maxScale: 1.38, minRadius: 22 },
      { kind: 'ruin_pillar', count: 10, minScale: 0.8, maxScale: 1.15, minRadius: 32 },
      { kind: 'dead_tree', count: 22, minScale: 0.88, maxScale: 1.4, minRadius: 25 },
      { kind: 'dry_bush', count: 36, minScale: 0.75, maxScale: 1.3, minRadius: 21 },
    ],
  },

  // 3 corner frontier groups (Lv. 3–5) — exact 180° rotational mirror (-x, -z) of Mossy Bluffs
  monsterGroups: [
    { id: 'cr_wisps', type: 'mire_wisp', count: 3, x: 42, z: 42, spread: 5.8 },
    { id: 'cr_sentries', type: 'bone_sentry', count: 3, x: -42, z: 38, spread: 6.0 },
    { id: 'cr_reavers', type: 'dust_reaver', count: 3, x: -44, z: -42, spread: 6.0 },
  ],
};
