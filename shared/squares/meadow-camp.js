/**
 * Map Square: Meadow Camp (col: 0, row: 0)
 * Dawnsworn (Good Karma) north-west starting camp.
 * Bright green grass, wildflowers, leafy trees, and a tidy blue-bannered camp.
 * All coordinates are local offsets from this square's center (0, 0).
 * Clean, open starter experience — trees ring the meadow, camp reads instantly.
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
  spawnPoint: { x: 0, z: 0, yaw: -Math.PI / 2 },
  safeZoneRadius: 24,

  groundColor: '#5da84c',
  groundPatchColor: '#539944',
  pathColor: '#c9ad7c',
  cliffColor: '#76828a',
  paths: ['east', 'south'],

  scenery: {
    exact: [
      // --- Core camp: 4 tents around the clearing ---
      { kind: 'camp_tent', x: -12, z: -13, rot: 0.55, style: 'tidy', team: 'dawnsworn' },
      { kind: 'camp_tent', x: 12, z: -13, rot: -0.55, style: 'tidy', team: 'dawnsworn' },
      { kind: 'camp_tent', x: -12, z: 13, rot: Math.PI - 0.55, style: 'tidy', team: 'dawnsworn' },
      { kind: 'camp_tent', x: 12, z: 13, rot: Math.PI + 0.55, style: 'tidy', team: 'dawnsworn' },

      // Central campfire & log benches
      { kind: 'campfire', x: 0, z: -10.5, style: 'tidy' },
      { kind: 'log_bench', x: -3.2, z: -10.5, rot: Math.PI / 2 },
      { kind: 'log_bench', x: 3.2, z: -10.5, rot: Math.PI / 2 },

      // One crate cluster per side — tidy, not crowded
      { kind: 'crate', x: -16.8, z: -9.8, rot: 0.2, style: 'tidy' },
      { kind: 'crate', x: 16.8, z: -9.8, rot: -0.25, style: 'tidy' },

      // Banners framing road exits
      { kind: 'banner', x: 18.5, z: -5.8, rot: -Math.PI / 2, style: 'tidy', team: 'dawnsworn' },
      { kind: 'banner', x: 18.5, z: 5.8, rot: -Math.PI / 2, style: 'tidy', team: 'dawnsworn' },
      { kind: 'banner', x: -5.8, z: 18.5, rot: Math.PI, style: 'tidy', team: 'dawnsworn' },
      { kind: 'banner', x: 5.8, z: 18.5, rot: Math.PI, style: 'tidy', team: 'dawnsworn' },

      // Lantern posts lining the camp square
      { kind: 'lantern', x: -10.2, z: -5.8 },
      { kind: 'lantern', x: 10.2, z: -5.8 },
      { kind: 'lantern', x: -10.2, z: 5.8 },
      { kind: 'lantern', x: 10.2, z: 5.8 },

      // --- Landmark: Dawnsworn shrine north of camp, clean approach ---
      { kind: 'meadow_shrine', x: 0, z: -32, rot: 0, team: 'dawnsworn', scale: 1.15 },

      // Light lived-in touches — single hay + wood cluster south side only
      { kind: 'hay_bale', x: -9.2, z: 14.2, rot: 0.35, scale: 0.95 },
      { kind: 'wood_stack', x: -14.5, z: 12.5, rot: 0.7, scale: 0.9 },

      // --- Gathering nodes (spaced to meadow edge, easy to find) ---
      { kind: 'oak_tree', x: -52, z: -48, rot: 0.2 },
      { kind: 'copper_vein', x: 48, z: 46, rot: -0.3 },
      { kind: 'pine_tree', x: -42, z: 52, rot: 0.15 },
    ],

    scatter: [
      // Trees ring the outer meadow — center stays open & readable
      { kind: 'leafy_tree', count: 20, minScale: 0.95, maxScale: 1.35, minRadius: 36 },
      { kind: 'pine_tree', count: 6, minScale: 0.9, maxScale: 1.3, minRadius: 58 },
      // Light underbrush — no longer wall-to-wall
      { kind: 'bush', count: 16, minScale: 0.8, maxScale: 1.25, minRadius: 34 },
      { kind: 'flower', count: 28, minScale: 0.9, maxScale: 1.25, minRadius: 30 },
      { kind: 'rock', count: 8, minScale: 0.8, maxScale: 1.2, minRadius: 38 },
      { kind: 'fallen_log', count: 2, minScale: 0.9, maxScale: 1.2, minRadius: 44 },
      { kind: 'tall_grass', count: 18, minScale: 0.9, maxScale: 1.25, minRadius: 32 },
      { kind: 'field_stones', count: 6, minScale: 0.9, maxScale: 1.15, minRadius: 36 },
    ],
  },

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

  monsterGroups: [
    { id: 'meadow_slimes', type: 'meadow_slime', count: 3, x: -38, z: -32, spread: 5.5 },
    { id: 'meadow_beetles', type: 'thorn_beetle', count: 3, x: 40, z: -34, spread: 5.5 },
    { id: 'meadow_crawlers', type: 'fern_crawler', count: 3, x: 36, z: 38, spread: 5.8 },
  ],
};
