/**
 * Map Square: Meadow Camp (col: 0, row: 0)
 * Dawnsworn (Good Karma) north-west starting camp.
 * Bright green grass, wildflowers, leafy trees, and a tidy blue-bannered camp.
 * All coordinates are local offsets from this square's center (0, 0).
 */

export default {
  id: 'meadow_camp',
  name: 'Meadow Camp',
  subtitle: 'Dawnsworn Starting Camp',
  region: 'low_level',
  levelRange: [1, 3],
  grid: { col: 0, row: 0 },
  type: 'camp',
  team: 'dawnsworn',
  campStyle: 'tidy',
  spawnPoint: { x: 0, z: 0, yaw: -Math.PI / 2 }, // Face East toward North Crossing
  safeZoneRadius: 24,

  groundColor: '#5da84c',
  groundPatchColor: '#539944',
  pathColor: '#c9ad7c',
  cliffColor: '#76828a',
  paths: ['east', 'south'],

  scenery: {
    exact: [
      // Tidy bright canvas tents ringing the safe zone clearing
      { kind: 'camp_tent', x: -12, z: -13, rot: 0.55, style: 'tidy', team: 'dawnsworn' },
      { kind: 'camp_tent', x: 12, z: -13, rot: -0.55, style: 'tidy', team: 'dawnsworn' },
      { kind: 'camp_tent', x: -12, z: 13, rot: Math.PI - 0.55, style: 'tidy', team: 'dawnsworn' },
      { kind: 'camp_tent', x: 12, z: 13, rot: Math.PI + 0.55, style: 'tidy', team: 'dawnsworn' },

      // Central camp campfire & log benches just north of the east-west road
      { kind: 'campfire', x: 0, z: -10.5, style: 'tidy' },
      { kind: 'log_bench', x: -3.2, z: -10.5, rot: Math.PI / 2 },
      { kind: 'log_bench', x: 3.2, z: -10.5, rot: Math.PI / 2 },

      // Neat supply crate stacks beside the tents
      { kind: 'crate', x: -16.8, z: -9.8, rot: 0.2, style: 'tidy' },
      { kind: 'crate', x: 16.8, z: -9.8, rot: -0.25, style: 'tidy' },
      { kind: 'crate', x: -7.5, z: 16.0, rot: 0.4, style: 'tidy' },
      { kind: 'crate', x: 7.5, z: 16.0, rot: -0.35, style: 'tidy' },

      // Dawnsworn blue banners framing the east & south camp road exits
      { kind: 'banner', x: 18.5, z: -5.8, rot: -Math.PI / 2, style: 'tidy', team: 'dawnsworn' },
      { kind: 'banner', x: 18.5, z: 5.8, rot: -Math.PI / 2, style: 'tidy', team: 'dawnsworn' },
      { kind: 'banner', x: -5.8, z: 18.5, rot: Math.PI, style: 'tidy', team: 'dawnsworn' },
      { kind: 'banner', x: 5.8, z: 18.5, rot: Math.PI, style: 'tidy', team: 'dawnsworn' },

      // Warm wooden lantern posts lining the camp square
      { kind: 'lantern', x: -10.2, z: -5.8 },
      { kind: 'lantern', x: 10.2, z: -5.8 },
      { kind: 'lantern', x: -10.2, z: 5.8 },
      { kind: 'lantern', x: 10.2, z: 5.8 },

      // --- Meadow enrichment: one clear landmark + lived-in camp clusters ---
      // Landmark: Dawnsworn sunstone shrine just north of the tents, visible from gameplay camera
      // (outside safe zone, clear of paths; helps players recognize Meadow Camp at a glance)
      { kind: 'meadow_shrine', x: 0, z: -28.5, rot: 0, team: 'dawnsworn', scale: 1.15 },

      // Practical camp supply clusters tucked beside — not on top of — existing tents/crates
      { kind: 'hay_bale', x: -15.6, z: -7.2, rot: 0.55, scale: 1.0 },
      { kind: 'hay_bale', x: 15.6, z: -7.2, rot: -0.6, scale: 1.0 },
      { kind: 'hay_bale', x: -9.2, z: 14.2, rot: 0.35, scale: 0.95 },
      { kind: 'hay_bale', x: 9.5, z: 14.2, rot: -0.4, scale: 0.95 },
      { kind: 'wood_stack', x: -8.5, z: -10.8, rot: 0.2, scale: 1.0 },
      { kind: 'wood_stack', x: 8.5, z: -10.8, rot: -0.2, scale: 1.0 },
      { kind: 'wood_stack', x: -18.2, z: 11.5, rot: 0.7, scale: 0.9 },
      { kind: 'wood_stack', x: 18.0, z: 11.5, rot: -0.7, scale: 0.9 },

      // Small stone & stump accents framing the north shrine approach (outside safe zone)
      { kind: 'field_stones', x: -4.2, z: -26.0, rot: 0.3, scale: 1.0 },
      { kind: 'field_stones', x: 4.5, z: -26.2, rot: -0.2, scale: 1.0 },
      { kind: 'stump', x: -6.8, z: -30.5, rot: 0.2, scale: 1.0 },
      { kind: 'stump', x: 6.5, z: -30.2, rot: -0.3, scale: 0.95 },
      { kind: 'rock', x: -9.5, z: -28.8, rot: 0.5, scale: 0.85 },
      { kind: 'rock', x: 9.8, z: -28.6, rot: -0.4, scale: 0.85 },

      // Ground-detail pebble clusters in the meadow wilds (outside camp core)
      { kind: 'field_stones', x: -32, z: -18, rot: 0.2, scale: 1.05 },
      { kind: 'field_stones', x: 30, z: -20, rot: -0.3, scale: 1.05 },
      { kind: 'field_stones', x: -30, z: 22, rot: 0.4, scale: 1.05 },
      { kind: 'field_stones', x: 32, z: 20, rot: -0.5, scale: 1.05 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'oak_tree', x: -44, z: -44, rot: 0.2 },
      { kind: 'copper_vein', x: 38, z: 40, rot: -0.3 },
      { kind: 'pine_tree', x: -36, z: 38, rot: 0.15 },
    ],

    scatter: [
      { kind: 'leafy_tree', count: 44, minScale: 0.9, maxScale: 1.45, minRadius: 28 },
      { kind: 'pine_tree', count: 14, minScale: 0.9, maxScale: 1.35, minRadius: 56 },
      { kind: 'bush', count: 42, minScale: 0.75, maxScale: 1.35, minRadius: 26 },
      { kind: 'flower', count: 90, minScale: 0.85, maxScale: 1.35, minRadius: 15 },
      { kind: 'rock', count: 16, minScale: 0.75, maxScale: 1.25, minRadius: 32 },
      { kind: 'fallen_log', count: 5, minScale: 0.9, maxScale: 1.25, minRadius: 38 },
      // Meadow enrichment: tall wild grass tufts and pebble ground accents (seeded, repeatable)
      { kind: 'tall_grass', count: 55, minScale: 0.85, maxScale: 1.3, minRadius: 22 },
      { kind: 'field_stones', count: 14, minScale: 0.85, maxScale: 1.2, minRadius: 28 },
    ],
  },

  // Camp leader standing beside the campfire inside the safe zone (clear of spawn center)
  npcs: [
    {
      id: 'maren_holt',
      name: 'Maren Holt',
      title: 'Captain',
      team: 'dawnsworn',
      appearance: { race: 'human', skin: 2, hairStyle: 3, hairColor: 2, outfit: 0, build: 1 },
      weapon: 'sword_shield',
      x: 2.6,
      z: -7.8,
      yaw: Math.PI + 0.24,
      greeting:
        'Good to see you standing tall, friend. The meadow trails are quiet today thanks to steady work like yours.',
      hostileLine:
        'You have no business by this campfire, Duskborn. Turn back before I summon the watch.',
    },
  ],

  // 3 weakest starter groups (Lv. 1–3), all outside safeZoneRadius (24)
  // Mirrored across X in Cinder Camp with identical strength & sizes.
  monsterGroups: [
    { id: 'meadow_slimes', type: 'meadow_slime', count: 3, x: -38, z: -32, spread: 5.5 },
    { id: 'meadow_beetles', type: 'thorn_beetle', count: 3, x: 40, z: -34, spread: 5.5 },
    { id: 'meadow_crawlers', type: 'fern_crawler', count: 3, x: 36, z: 38, spread: 5.8 },
  ],
};
