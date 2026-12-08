/**
 * Map Square: Sunken Hollow (col: 2, row: 1)
 * Central-northeast contested frontier — equidistant (3 tiles) from both team camps.
 * Sun-bleached ancient stone ruins ringed by deadwood, twisted trees, and crags.
 * Exact 180° rotational mirror (-x, -z) of Bramble Basin [1, 2].
 */

export default {
  id: 'sunken_hollow',
  name: 'Sunken Hollow',
  subtitle: 'Old Ruin Basin',
  region: 'low_level',
  levelRange: [4, 5],
  grid: { col: 2, row: 1 },
  type: 'wild',

  groundColor: '#7d7c66',
  groundPatchColor: '#6d6c57',
  pathColor: '#a3987d',
  cliffColor: '#5c5a4f',
  paths: ['south', 'east', 'west'],

  clearings: [{ x: 0, z: 0, r: 22 }],

  scenery: {
    exact: [
      // Central weathered ruin courtyard
      { kind: 'ruin_floor', x: 0, z: 0, radius: 19 },

      // Open broken arches spanning the south, east & west frontier roads
      { kind: 'ruin_arch', x: 0, z: 17.5, rot: 0 },
      { kind: 'ruin_arch', x: 17.5, z: 0, rot: Math.PI / 2 },
      { kind: 'ruin_arch', x: -17.5, z: 0, rot: Math.PI / 2 },

      // Crumbled walls & standing pillars closing off the wild northern face
      { kind: 'ruin_wall', x: 0, z: -17.5, rot: 0, scale: 1.2 },
      { kind: 'ruin_pillar', x: 13, z: 13, scale: 1.2, rot: -0.25 },
      { kind: 'ruin_pillar', x: -13, z: 13, scale: 1.2, rot: 0.25 },
      { kind: 'ruin_pillar', x: 13, z: -13, scale: 1.15, rot: 0.3 },
      { kind: 'ruin_pillar', x: -13, z: -13, scale: 1.15, rot: -0.3 },
      { kind: 'rock', x: 16, z: -9, scale: 1.3, rot: -0.4 },
      { kind: 'rock', x: -16, z: -9, scale: 1.3, rot: 0.4 },

      // Frontier braziers mirroring Bramble Basin's lanterns
      { kind: 'brazier', x: 6.2, z: 86 },
      { kind: 'brazier', x: 86, z: 6.2 },
      { kind: 'brazier', x: -86, z: 6.2 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'willow_tree', x: 46, z: -46, rot: 0.3 },
      { kind: 'iron_vein', x: -46, z: 46, rot: -0.3 },
      { kind: 'silver_vein', x: 48, z: 46, rot: 0.15 },
    ],

    scatter: [
      { kind: 'twisted_tree', count: 24, minScale: 0.92, maxScale: 1.48, minRadius: 25 },
      { kind: 'dead_tree', count: 18, minScale: 0.9, maxScale: 1.4, minRadius: 25 },
      { kind: 'boulder', count: 22, minScale: 0.85, maxScale: 1.42, minRadius: 25 },
      { kind: 'rock', count: 26, minScale: 0.8, maxScale: 1.35, minRadius: 23 },
      { kind: 'dry_bush', count: 38, minScale: 0.8, maxScale: 1.35, minRadius: 21 },
      { kind: 'ruin_pillar', count: 10, minScale: 0.8, maxScale: 1.12, minRadius: 32 },
    ],
  },

  // 4 contested frontier groups (Lv. 4–5) — exact 180° rotational mirror (-x, -z) of Bramble Basin
  monsterGroups: [
    { id: 'sh_sentries_e', type: 'bone_sentry', count: 3, x: 46, z: 42, spread: 6.0 },
    { id: 'sh_sentries_w', type: 'bone_sentry', count: 3, x: -46, z: 42, spread: 6.0 },
    { id: 'sh_reavers_e', type: 'dust_reaver', count: 3, x: 44, z: -44, spread: 6.0 },
    { id: 'sh_reavers_w', type: 'dust_reaver', count: 3, x: -44, z: -44, spread: 6.0 },
  ],
};
