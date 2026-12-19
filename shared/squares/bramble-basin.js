/**
 * Map Square: Bramble Basin (col: 1, row: 2)
 * Central-southwest contested frontier — equidistant (3 tiles) from both team camps.
 * Moss-draped octagonal ruins ringed by dense pine woodland and weathered boulders.
 * 180° rotational mirror (-x, -z) of Sunken Hollow [2, 1].
 */

export default {
  id: 'bramble_basin',
  name: 'Bramble Basin',
  subtitle: 'Overgrown Ruins',
  region: 'low_level',
  levelRange: [4, 5],
  grid: { col: 1, row: 2 },
  type: 'wild',

  groundColor: '#758062',
  groundPatchColor: '#657053',
  pathColor: '#aba082',
  cliffColor: '#5e6459',
  paths: ['north', 'west', 'east'],

  clearings: [{ x: 0, z: 0, r: 22 }],

  scenery: {
    exact: [
      // Central moss-rimmed ruin courtyard
      { kind: 'ruin_floor', x: 0, z: 0, radius: 19 },

      // Open broken arches spanning the north, west & east frontier roads
      { kind: 'ruin_arch', x: 0, z: -17.5, rot: 0 },
      { kind: 'ruin_arch', x: -17.5, z: 0, rot: Math.PI / 2 },
      { kind: 'ruin_arch', x: 17.5, z: 0, rot: Math.PI / 2 },

      // Crumbled walls & standing pillars closing off the wild southern face
      { kind: 'ruin_wall', x: 0, z: 17.5, rot: Math.PI, scale: 1.2 },
      { kind: 'ruin_pillar', x: -13, z: -13, scale: 1.2, rot: 0.25 },
      { kind: 'ruin_pillar', x: 13, z: -13, scale: 1.2, rot: -0.25 },
      { kind: 'ruin_pillar', x: -13, z: 13, scale: 1.15, rot: -0.3 },
      { kind: 'ruin_pillar', x: 13, z: 13, scale: 1.15, rot: 0.3 },
      { kind: 'moss_rock', x: -16, z: 9, scale: 1.3, rot: 0.4 },
      { kind: 'moss_rock', x: 16, z: 9, scale: 1.3, rot: -0.4 },

      // Frontier lanterns marking the crossroads approaches
      { kind: 'lantern', x: -6.2, z: -86 },
      { kind: 'lantern', x: -86, z: -6.2 },
      { kind: 'lantern', x: 86, z: -6.2 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'willow_tree', x: -46, z: 46, rot: 0.3 },
      { kind: 'iron_vein', x: 46, z: -46, rot: -0.3 },
      { kind: 'silver_vein', x: -48, z: -46, rot: 0.15 },
      // ── Active Wild Zones — storytelling + harvest along trails ──
      { kind: 'broken_wagon', x: 32, z: 6.5, rot: 0.3 },
      { kind: 'abandoned_campfire', x: -32, z: -6.5, rot: -0.2 },
      { kind: 'warning_sign', x: 0, z: 42, rot: 0.2 },
      { kind: 'bone_pile', x: 28, z: -8 },
      { kind: 'sunbloom_herb', x: 28, z: 28 },
      { kind: 'glimmer_vein', x: -32, z: 28 },
      { kind: 'ancient_rune', x: 0, z: 52, rot: 0.2 },
      { kind: 'wild_tent', x: -44, z: -44, rot: 0.25 },
      { kind: 'wild_bonfire', x: -40, z: -38 },
    ],

    scatter: [
      { kind: 'pine_tree', count: 30, minScale: 0.95, maxScale: 1.55, minRadius: 25 },
      { kind: 'leafy_tree', count: 16, minScale: 0.9, maxScale: 1.4, minRadius: 25 },
      { kind: 'boulder', count: 20, minScale: 0.85, maxScale: 1.4, minRadius: 25 },
      { kind: 'moss_rock', count: 24, minScale: 0.8, maxScale: 1.35, minRadius: 23 },
      { kind: 'bush', count: 36, minScale: 0.8, maxScale: 1.35, minRadius: 21 },
      { kind: 'mushroom', count: 28, minScale: 0.85, maxScale: 1.3, minRadius: 19 },
      { kind: 'ruin_pillar', count: 8, minScale: 0.8, maxScale: 1.1, minRadius: 32 },
    ],
  },

  // 4 contested frontier groups + wild zones (critters & brigands)
  monsterGroups: [
    { id: 'bb_wolves_w', type: 'bramble_wolf', count: 3, x: -46, z: -42, spread: 26 },
    { id: 'bb_wolves_e', type: 'bramble_wolf', count: 3, x: 46, z: -42, spread: 26 },
    { id: 'bb_hounds_w', type: 'timber_hound', count: 3, x: -44, z: 44, spread: 26 },
    { id: 'bb_hounds_e', type: 'timber_hound', count: 3, x: 44, z: 44, spread: 26 },
    { id: 'bb_critters', type: 'wild_hare', count: 2, x: 0, z: 32, spread: 12 },
    { id: 'bb_deer', type: 'forest_deer', count: 2, x: 0, z: -28, spread: 14 },
    { id: 'bb_brigands', type: 'wild_brigand', count: 2, x: -44, z: -44, spread: 8 },
  ],
};
