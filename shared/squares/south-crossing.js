/**
 * Map Square: South Crossing (col: 2, row: 3)
 * Southern contested rocky ruin square directly west of Cinder Camp [3, 3].
 * Dry rocky ground, symmetrical boulders, and broken stone ruins in the center.
 * 180° rotational counterpart of North Crossing [1, 0].
 */

export default {
  id: 'south_crossing',
  name: 'South Crossing',
  subtitle: 'Shattered Ruins',
  region: 'low_level',
  levelRange: [4, 6],
  grid: { col: 2, row: 3 },
  type: 'wild',

  groundColor: '#a69676',
  groundPatchColor: '#928365',
  pathColor: '#c2b18d',
  cliffColor: '#756b5e',
  paths: ['west', 'east', 'north'],

  // Keep central stone ruin courtyard open around the Crag Golem
  clearings: [{ x: 0, z: 0, r: 23 }],

  scenery: {
    exact: [
      // Weathered octagonal stone floor of the broken center ruins
      { kind: 'ruin_floor', x: 0, z: 0, radius: 20 },

      // Symmetrical ruined archways framing the west, east & north road entries
      { kind: 'ruin_arch', x: -18, z: 0, rot: Math.PI / 2 },
      { kind: 'ruin_arch', x: 18, z: 0, rot: Math.PI / 2 },
      { kind: 'ruin_arch', x: 0, z: -18, rot: 0 },

      // Symmetrical broken stone columns & crumbled walls circling the courtyard
      { kind: 'ruin_pillar', x: -13, z: -13, scale: 1.15, rot: 0.3 },
      { kind: 'ruin_pillar', x: 13, z: -13, scale: 1.15, rot: -0.3 },
      { kind: 'ruin_pillar', x: -13, z: 13, scale: 1.15, rot: -0.25 },
      { kind: 'ruin_pillar', x: 13, z: 13, scale: 1.15, rot: 0.25 },
      { kind: 'ruin_wall', x: 0, z: 18, rot: Math.PI, scale: 1.2 },
      { kind: 'ruin_wall', x: -16, z: -9, rot: 0.72, scale: 0.9 },
      { kind: 'ruin_wall', x: 16, z: -9, rot: -0.72, scale: 0.9 },
      { kind: 'ruin_wall', x: -16, z: 9, rot: -0.72, scale: 0.9 },
      { kind: 'ruin_wall', x: 16, z: 9, rot: 0.72, scale: 0.9 },

      // Road entrance braziers (west, east & north)
      { kind: 'brazier', x: -86, z: -6.2 },
      { kind: 'brazier', x: 86, z: -6.2 },
      { kind: 'brazier', x: 6.2, z: -86 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'pine_tree', x: 48, z: -48, rot: 0.3 },
      { kind: 'iron_vein', x: -48, z: -48, rot: -0.3 },
      { kind: 'willow_tree', x: 52, z: 48, rot: 0.2 },
      { kind: 'silver_vein', x: -52, z: 48, rot: -0.2 },
      { kind: 'ancient_tree', x: 0, z: -42, rot: 0.1 },
      { kind: 'mithril_vein', x: 0, z: 42, rot: -0.1 },
      // ── Active Wild Zones — storytelling along roads (mirror of North Crossing) ──
      { kind: 'broken_wagon', x: 42, z: 6.5, rot: 2.6 },
      { kind: 'broken_wagon', x: -42, z: -6.5, rot: -0.5 },
      { kind: 'abandoned_campfire', x: 0, z: -18, rot: -0.2 },
      { kind: 'warning_sign', x: 28, z: -8, rot: 2.6 },
      { kind: 'warning_sign', x: -28, z: 8, rot: -2.6 },
      { kind: 'bone_pile', x: 38, z: -6 },
      { kind: 'bone_pile', x: -38, z: 6 },
      { kind: 'wild_tent', x: 38, z: -42, rot: -0.2 },
      { kind: 'wild_bonfire', x: 42, z: -48 },
      { kind: 'crate', x: 36, z: -50, rot: 0.3 },
      { kind: 'wild_tent', x: -38, z: -42, rot: 0.2 },
      { kind: 'wild_bonfire', x: -42, z: -48 },
      { kind: 'sunbloom_herb', x: 28, z: -28 },
      { kind: 'mooncap_herb', x: -28, z: -28 },
      { kind: 'ember_shroom', x: 32, z: 28 },
      { kind: 'glimmer_vein', x: -30, z: 32 },
      { kind: 'ancient_rune', x: 0, z: 48, rot: -2.85 },
    ],

    scatter: [
      { kind: 'boulder', count: 30, minScale: 0.85, maxScale: 1.45, minRadius: 25, symmetricX: true },
      { kind: 'rock', count: 38, minScale: 0.8, maxScale: 1.35, minRadius: 23, symmetricX: true },
      { kind: 'ruin_pillar', count: 12, minScale: 0.8, maxScale: 1.15, minRadius: 32, symmetricX: true },
      { kind: 'dry_bush', count: 44, minScale: 0.75, maxScale: 1.3, minRadius: 21, symmetricX: true },
      { kind: 'dead_tree', count: 14, minScale: 0.85, maxScale: 1.3, minRadius: 34, symmetricX: true },
    ],
  },

  // 4 symmetrical outer groups + elite + Active Wild Zones (critters & mob camp)
  monsterGroups: [
    { id: 'sc_sentries_west', type: 'bone_sentry', count: 3, x: -46, z: -42, spread: 26 },
    { id: 'sc_sentries_east', type: 'bone_sentry', count: 3, x: 46, z: -42, spread: 26 },
    { id: 'sc_reavers_west', type: 'dust_reaver', count: 3, x: -46, z: 42, spread: 26 },
    { id: 'sc_reavers_east', type: 'dust_reaver', count: 3, x: 46, z: 42, spread: 26 },
    { id: 'sc_center_golem', type: 'crag_golem', count: 1, x: 0, z: 0, spread: 0 },
    { id: 'sc_hares', type: 'wild_hare', count: 2, x: 18, z: -22, spread: 14 },
    { id: 'sc_deer', type: 'forest_deer', count: 2, x: -18, z: -18, spread: 14 },
    { id: 'sc_brigands_west', type: 'wild_thug', count: 2, x: 38, z: -42, spread: 8 },
    { id: 'sc_brigands_east', type: 'wild_brigand', count: 2, x: -38, z: -42, spread: 8 },
  ],
};
