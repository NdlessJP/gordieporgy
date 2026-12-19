/**
 * Map Square: Meadow Camp (col: 0, row: 0)
 * Dawnsworn (Good Karma) north-west starting camp.
 * Bright green grass, wildflowers, leafy trees, and a tidy blue-bannered camp.
 * All coordinates are local offsets from this square's center (0, 0).
 * Clean, open starter experience — trees ring the meadow, camp reads instantly.
 *
 * Redesign: Strong visual hierarchy — 4–5 dense forest groves + rock clusters
 * with wide open meadows between; packed-dirt ground under camp + winding dirt
 * paths connecting camp ↔ pond ↔ ruins; gentle terrain sculpt (ruins hill, pond
 * basin, perimeter rolling hills).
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
  // Packed-dirt ground texture under Meadow Camp (warm worn earth)
  groundPatchColor: '#a0825a',
  // Additional packed-dirt texture config for client scene rendering
  groundTexture: {
    type: 'packed_dirt',
    center: { x: 0, z: 0 },
    radius: 28,
    color: '#a0825a',
    blendRadius: 8,
  },
  pathColor: '#c9ad7c',
  cliffColor: '#76828a',
  paths: ['east', 'south'],

  // Winding dirt paths connecting camp ↔ dock pond ↔ stone ruins
  dirtPaths: [
    {
      id: 'camp_to_pond',
      from: { x: 0, z: 0 },
      to: { x: -62, z: -62 },
      width: 5.5,
      winding: true,
      points: [
        { x: 0, z: 0 },
        { x: -12, z: -10 },
        { x: -24, z: -22 },
        { x: -35, z: -34 },
        { x: -48, z: -48 },
        { x: -62, z: -62 },
      ],
      color: '#b8a078',
    },
    {
      id: 'camp_to_ruins',
      from: { x: 0, z: 0 },
      to: { x: 62, z: -62 },
      width: 5.5,
      winding: true,
      points: [
        { x: 0, z: 0 },
        { x: 12, z: -12 },
        { x: 26, z: -24 },
        { x: 38, z: -38 },
        { x: 52, z: -50 },
        { x: 62, z: -62 },
      ],
      color: '#b8a078',
    },
    {
      id: 'pond_to_ruins',
      from: { x: -62, z: -62 },
      to: { x: 62, z: -62 },
      width: 4.2,
      winding: true,
      points: [
        { x: -62, z: -62 },
        { x: -38, z: -58 },
        { x: -12, z: -54 },
        { x: 12, z: -55 },
        { x: 36, z: -58 },
        { x: 62, z: -62 },
      ],
      color: '#a08a6a',
    },
  ],

  // Gentle terrain elevation — ruins hill, pond basin, perimeter rolling hills
  terrain: {
    // Raise the stone ruins onto a prominent hill
    ruinsHill: { x: 62, z: -62, height: 10, radius: 22, feather: 16 },
    // Recess the fishing pond into a shallow basin
    pondBasin: { x: -62, z: -62, depth: 5, radius: 18, feather: 12 },
    // Rolling hills along zone perimeter to frame the horizon
    perimeterHills: [
      { x: 0, z: 82, height: 4.5, radius: 24, feather: 18 },
      { x: -82, z: 0, height: 4.2, radius: 22, feather: 16 },
      { x: 82, z: 0, height: 4.0, radius: 22, feather: 16 },
      { x: -70, z: 70, height: 3.8, radius: 20, feather: 14 },
      { x: 70, z: 68, height: 3.6, radius: 20, feather: 14 },
      { x: -45, z: -82, height: 3.2, radius: 18, feather: 12 },
      { x: 45, z: 82, height: 3.4, radius: 18, feather: 12 },
      { x: 0, z: -82, height: 3.0, radius: 18, feather: 12 },
    ],
  },

  // Legacy elevation alias for terrain.js compatibility
  elevation: {
    ruinsHill: { x: 62, z: -62, height: 10, radius: 22, feather: 16 },
    pondBasin: { x: -62, z: -62, depth: 5, radius: 18, feather: 12 },
    perimeterHills: [
      { x: 0, z: 82, height: 4.5, radius: 24, feather: 18 },
      { x: -82, z: 0, height: 4.2, radius: 22, feather: 16 },
      { x: 82, z: 0, height: 4.0, radius: 22, feather: 16 },
      { x: -70, z: 70, height: 3.8, radius: 20, feather: 14 },
      { x: 70, z: 68, height: 3.6, radius: 20, feather: 14 },
      { x: -45, z: -82, height: 3.2, radius: 18, feather: 12 },
      { x: 45, z: 82, height: 3.4, radius: 18, feather: 12 },
      { x: 0, z: -82, height: 3.0, radius: 18, feather: 12 },
    ],
  },

  // POI clearings so scatter respects them
  clearings: [
    { x: -62, z: -62, r: 14 }, // Lilypond Hollow
    { x: 62, z: -62, r: 13 }, // Sunstone Ruin
    { x: -48, z: 52, r: 12 }, // Petalfair Clearing
  ],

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

      // Starter camp life — forge & kitchen
      { kind: 'anvil', x: -8.5, z: 9.2, rot: 0.6, style: 'tidy' },
      { kind: 'cooking_pot', x: 7.8, z: 8.5, rot: -0.4, style: 'tidy' },
      { kind: 'anvil', x: 10.5, z: -6.2, rot: -0.8, style: 'tidy' },

      // --- POI 1: Lilypond Hollow (south-west, fishing + gathering) ---
      { kind: 'pond', x: -62, z: -62, radius: 10 },
      { kind: 'dock', x: -62, z: -52, rot: 0.1 },
      { kind: 'reeds', x: -54, z: -66, rot: 0.3, scale: 1.1 },
      { kind: 'reeds', x: -70, z: -58, rot: -0.4, scale: 0.95 },
      { kind: 'fishing_spot', x: -62, z: -62 },
      { kind: 'fishing_spot', x: -56, z: -66 },
      { kind: 'bush', x: -52, z: -52, scale: 0.9 },
      { kind: 'flower', x: -70, z: -68, scale: 1.1 },

      // --- POI 2: Sunstone Ruin (south-east, old watchtower foundation) ---
      { kind: 'ruin_floor', x: 62, z: -62, radius: 13 },
      { kind: 'ruin_pillar', x: 56, z: -68, rot: 0.2 },
      { kind: 'ruin_pillar', x: 68, z: -56, rot: -0.15 },
      { kind: 'ruin_wall', x: 62, z: -70, rot: 1.1 },
      { kind: 'ruin_arch', x: 62, z: -54, rot: 0 },
      { kind: 'boulder', x: 54, z: -62, rot: 0.4, scale: 0.9 },
      { kind: 'crate', x: 66, z: -65, rot: -0.6, style: 'tidy' },

      // --- POI 3: Petalfair Clearing (north-west, herbalist + overlook) ---
      { kind: 'clearing_pad', x: -48, z: 52, radius: 9 },
      { kind: 'field_stones', x: -48, z: 52, scale: 1.2 },
      { kind: 'tall_grass', x: -44, z: 48, scale: 1.15 },
      { kind: 'tall_grass', x: -52, z: 56, scale: 1.05 },
      { kind: 'flower', x: -48, z: 46, scale: 1.2 },
      { kind: 'flower', x: -54, z: 50, scale: 1.1 },
      { kind: 'bush', x: -40, z: 54, scale: 0.95 },
      { kind: 'rock', x: -56, z: 60, scale: 1.0 },
      { kind: 'lantern', x: -48, z: 44 },

      // --- Gathering nodes (rebalanced to clearings, away from enemy camps) ---
      { kind: 'oak_tree', x: -58, z: 8, rot: 0.2 },
      { kind: 'copper_vein', x: 58, z: -6, rot: -0.3 },
      { kind: 'pine_tree', x: 6, z: 58, rot: 0.15 },
    ],

    scatter: [
      // === Dense forest groves & rock clusters — strong visual hierarchy ===
      // 4–5 dense forest groves and rock clusters, leaving wide, clean open meadows between them
      // Grove clustering via ringAround; wide open meadows preserved by large minRadius on ambient accents
      // Tree/rock scales vary from 0.7x to 2.2x for strong hierarchy

      // Grove 1: NW dense leafy forest grove near Petalfair clearing (forest grove)
      { kind: 'leafy_tree', count: 14, minScale: 0.7, maxScale: 2.2, ringAround: { x: -62, z: 38, minR: 3, maxR: 20 } },
      // Grove 2: NE pine grove along eastern meadow edge (forest grove)
      { kind: 'pine_tree', count: 12, minScale: 0.7, maxScale: 2.2, ringAround: { x: 58, z: 42, minR: 4, maxR: 18 } },
      // Grove 3: SW mixed woodland grove behind pond basin (forest grove)
      { kind: 'leafy_tree', count: 12, minScale: 0.7, maxScale: 2.2, ringAround: { x: -48, z: -18, minR: 4, maxR: 16 } },
      // Rock Cluster 1: SE stone cluster framing ruins hill foot (rock cluster)
      { kind: 'rock', count: 12, minScale: 0.7, maxScale: 2.2, ringAround: { x: 68, z: 12, minR: 3, maxR: 14 } },
      // Rock Cluster 2: NW boulder field near overlook (rock cluster)
      { kind: 'boulder', count: 6, minScale: 0.8, maxScale: 2.0, ringAround: { x: -58, z: -28, minR: 2, maxR: 12 } },

      // Sparse ambient accents — kept minimal to preserve wide open meadows between groves
      { kind: 'bush', count: 6, minScale: 0.8, maxScale: 1.4, minRadius: 42 },
      { kind: 'flower', count: 10, minScale: 0.9, maxScale: 1.3, minRadius: 48 },
      { kind: 'tall_grass', count: 8, minScale: 0.9, maxScale: 1.3, minRadius: 44 },
      // Understory variety with wide scale range
      { kind: 'field_stones', count: 4, minScale: 0.7, maxScale: 1.9, minRadius: 46 },
      { kind: 'fallen_log', count: 2, minScale: 0.9, maxScale: 1.8, minRadius: 50 },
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
    { id: 'meadow_slimes', type: 'meadow_slime', count: 3, x: -38, z: -32, spread: 22 },
    { id: 'meadow_beetles', type: 'thorn_beetle', count: 3, x: 40, z: -34, spread: 22 },
    { id: 'meadow_crawlers', type: 'fern_crawler', count: 3, x: 36, z: 38, spread: 26 },
    // Training dummies — inside safe zone near the camp plaza, attackable but grant no rewards
    { id: 'meadow_dummies', type: 'training_dummy', count: 2, x: 10.5, z: 11.5, spread: 5.5 },
  ],
};
