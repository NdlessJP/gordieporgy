/**
 * Map Square: North Crossing (col: 1, row: 0)
 * Contested middle forest dividing Meadow Camp (west) and Cinder Camp (east).
 * Dense pine & leafy woodland with a symmetrical central clearing.
 * All monster groups and scattered scenery are mirrored west-to-east for fairness.
 */

export default {
  id: 'north_crossing',
  name: 'North Crossing',
  subtitle: 'Contested Woodland',
  region: 'low_level',
  levelRange: [4, 6],
  grid: { col: 1, row: 0 },
  type: 'wild',

  groundColor: '#3f7339',
  groundPatchColor: '#356330',
  pathColor: '#9e845c',
  cliffColor: '#5c6669',
  paths: ['west', 'east', 'south'],

  // Keep the central clearing open around the Briar Bear
  clearings: [{ x: 0, z: 0, r: 22 }],

  scenery: {
    exact: [
      // Sunlit mossy floor marking the forest clearing in the center
      { kind: 'clearing_pad', x: 0, z: 0, radius: 19, color: '#6b8c4e' },

      // Symmetrical ancient standing boulders & stumps framing the clearing
      { kind: 'moss_rock', x: -16, z: -12, scale: 1.35, rot: 0.4 },
      { kind: 'moss_rock', x: 16, z: -12, scale: 1.35, rot: -0.4 },
      { kind: 'moss_rock', x: -16, z: 12, scale: 1.35, rot: -0.5 },
      { kind: 'moss_rock', x: 16, z: 12, scale: 1.35, rot: 0.5 },
      { kind: 'stump', x: -11, z: -15, scale: 1.25 },
      { kind: 'stump', x: 11, z: -15, scale: 1.25 },
      { kind: 'fallen_log', x: -10, z: 14, rot: 0.35, scale: 1.15 },
      { kind: 'fallen_log', x: 10, z: 14, rot: -0.35, scale: 1.15 },

      // Symmetrical waypost lanterns marking the west, east & south road entries
      { kind: 'lantern', x: -86, z: -6.2 },
      { kind: 'lantern', x: 86, z: -6.2 },
      { kind: 'lantern', x: -21, z: -6.2 },
      { kind: 'lantern', x: 21, z: -6.2 },
      { kind: 'lantern', x: -6.2, z: 21 },
      { kind: 'lantern', x: -6.2, z: 86 },
      { kind: 'pine_tree', x: -48, z: 48, rot: 0.3 },
      { kind: 'iron_vein', x: 48, z: 48, rot: -0.3 },
      { kind: 'willow_tree', x: -52, z: -48, rot: 0.2 },
      { kind: 'silver_vein', x: 52, z: -48, rot: -0.2 },
      { kind: 'ancient_tree', x: 0, z: 42, rot: 0.1 },
      { kind: 'mithril_vein', x: 0, z: -42, rot: -0.1 },
      // ── Active Wild Zones — storytelling along the west/east road & south trail ──
      { kind: 'broken_wagon', x: -42, z: -6.5, rot: 0.5 },
      { kind: 'broken_wagon', x: 42, z: 6.5, rot: -2.6 },
      { kind: 'abandoned_campfire', x: 0, z: 18, rot: 0.2 },
      { kind: 'warning_sign', x: -28, z: 8, rot: 0.5 },
      { kind: 'warning_sign', x: 28, z: -8, rot: -0.5 },
      { kind: 'bone_pile', x: -38, z: 6 },
      { kind: 'bone_pile', x: 38, z: -6 },
      // Mob camp tucked off the south road (humanoids around bonfire)
      { kind: 'wild_tent', x: -38, z: 42, rot: 0.2 },
      { kind: 'wild_bonfire', x: -42, z: 48 },
      { kind: 'crate', x: -36, z: 50, rot: -0.3 },
      { kind: 'wild_tent', x: 38, z: 42, rot: -0.2 },
      { kind: 'wild_bonfire', x: 42, z: 48 },
      // Harvestable wild nodes — glowing herbs / ancient rune in the woods
      { kind: 'sunbloom_herb', x: -28, z: 28 },
      { kind: 'mooncap_herb', x: 28, z: 28 },
      { kind: 'ember_shroom', x: -32, z: -28 },
      { kind: 'glimmer_vein', x: 30, z: -32 },
      { kind: 'ancient_rune', x: 0, z: -48, rot: 0.3 },
    ],

    // `symmetricX: true` mirrors every scattered item across x = 0 (fair west-to-east)
    scatter: [
      { kind: 'pine_tree', count: 56, minScale: 1.0, maxScale: 1.65, minRadius: 24, symmetricX: true },
      { kind: 'leafy_tree', count: 28, minScale: 0.95, maxScale: 1.5, minRadius: 24, symmetricX: true },
      { kind: 'bush', count: 48, minScale: 0.85, maxScale: 1.45, minRadius: 20, symmetricX: true },
      { kind: 'moss_rock', count: 20, minScale: 0.8, maxScale: 1.35, minRadius: 24, symmetricX: true },
      { kind: 'stump', count: 12, minScale: 0.85, maxScale: 1.3, minRadius: 22, symmetricX: true },
      { kind: 'mushroom', count: 28, minScale: 0.85, maxScale: 1.3, minRadius: 16, symmetricX: true },
    ],
  },

  // 4 symmetrical outer groups (Lv. 4–5) + elite + Active Wild Zones (critters & mob camp)
  monsterGroups: [
    { id: 'nc_wolves_west', type: 'bramble_wolf', count: 3, x: -46, z: -42, spread: 26 },
    { id: 'nc_wolves_east', type: 'bramble_wolf', count: 3, x: 46, z: -42, spread: 26 },
    { id: 'nc_hounds_west', type: 'timber_hound', count: 3, x: -46, z: 42, spread: 26 },
    { id: 'nc_hounds_east', type: 'timber_hound', count: 3, x: 46, z: 42, spread: 26 },
    { id: 'nc_center_bear', type: 'briar_bear', count: 1, x: 0, z: 0, spread: 0 },
    // Predator vs Prey — deer & hares flee, wolves hunt
    { id: 'nc_hares', type: 'wild_hare', count: 2, x: -18, z: 22, spread: 14 },
    { id: 'nc_deer', type: 'forest_deer', count: 2, x: 18, z: 18, spread: 14 },
    // Mob camp — brigands around tents
    { id: 'nc_brigands_west', type: 'wild_brigand', count: 2, x: -38, z: 42, spread: 8 },
    { id: 'nc_brigands_east', type: 'wild_thug', count: 2, x: 38, z: 42, spread: 8 },
  ],
};
