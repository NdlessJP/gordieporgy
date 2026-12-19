/**
 * Map Square: Ashen Scrub (col: 2, row: 2)
 * Inner low-level ashland crossroads northwest of Cinder Camp [3, 3].
 * Dry cinder flats, smoldering ember vents, charred stumps, and wide ash trails.
 * Exact 180° rotational mirror (-x, -z) of Sunlit Glade [1, 1].
 */

export default {
  id: 'ashen_scrub',
  name: 'Ashen Scrub',
  subtitle: 'Dry Ashlands',
  region: 'low_level',
  levelRange: [1, 3],
  grid: { col: 2, row: 2 },
  type: 'wild',

  groundColor: '#5d5650',
  groundPatchColor: '#4f4944',
  pathColor: '#7b6e64',
  cliffColor: '#3f3a3c',
  paths: ['north', 'south', 'west', 'east'],

  clearings: [{ x: 0, z: 0, r: 17 }, { x: -48, z: -48, r: 12 }, { x: 50, z: -50, r: 10 }],

  scenery: {
    exact: [
      // Dust-packed plaza at the 4-way crossroads
      { kind: 'clearing_pad', x: 0, z: 0, radius: 14.5, color: '#6b625b' },

      // Iron braziers mirroring Sunlit Glade's lanterns
      { kind: 'brazier', x: 7.5, z: 7.5 },
      { kind: 'brazier', x: -7.5, z: -7.5 },
      { kind: 'brazier', x: -86, z: 6.2 },
      { kind: 'brazier', x: 6.2, z: -86 },

      // Charred rocks, logs & stumps framing the junction
      { kind: 'ash_rock', x: 13.5, z: -12.0, scale: 1.2, rot: -0.4 },
      { kind: 'ash_rock', x: -13.5, z: 12.0, scale: 1.1, rot: 0.3 },
      { kind: 'fallen_log', x: -12.5, z: -13.0, rot: 0.45, scale: 1.1 },
      { kind: 'stump', x: 12.0, z: 13.0, scale: 1.15 },

      // Glowing ember vents placed well clear of roads and monster camps
      { kind: 'ember_pit', x: 62, z: -54, radius: 6.8 },
      { kind: 'ember_pit', x: -58, z: 56, radius: 6.2 },
      { kind: 'ember_pit', x: 52, z: -22, radius: 4.8 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'oak_tree', x: 38, z: 38, rot: 0.15 },
      { kind: 'copper_vein', x: -38, z: -38, rot: -0.2 },

      // ── Active Wild Zones — Environmental Storytelling (180° mirror of Sunlit Glade) ──
      { kind: 'broken_wagon', x: -68, z: -6.5, rot: -2.8 },
      { kind: 'abandoned_campfire', x: 68, z: 6.5, rot: -0.2 },
      { kind: 'warning_sign', x: -42, z: -8.5, rot: 2.55 },
      { kind: 'warning_sign', x: 42, z: 8.5, rot: -2.55 },
      { kind: 'bone_pile', x: -52, z: -4.5 },
      { kind: 'bone_pile', x: 54, z: 4.0 },
      // Mob Camp — 180° mirror NE -> SW
      { kind: 'wild_tent', x: -48, z: -48, rot: -2.85 },
      { kind: 'wild_tent', x: -58, z: -42, rot: 2.9 },
      { kind: 'wild_bonfire', x: -53, z: -52, rot: 0.1 },
      { kind: 'crate', x: -46, z: -55, rot: -2.7, style: 'rough' },
      // Wild harvest nodes — mirror positions
      { kind: 'sunbloom_herb', x: -32, z: -32 },
      { kind: 'sunbloom_herb', x: 34, z: -38 },
      { kind: 'mooncap_herb', x: 48, z: -52, rot: -0.2 },
      { kind: 'ember_shroom', x: -48, z: 38 },
      { kind: 'glimmer_vein', x: 52, z: 42 },
      { kind: 'ancient_rune', x: -62, z: -62, rot: -2.75 },
      { kind: 'ancient_rune', x: 62, z: 58, rot: 2.85 },
    ],

    scatter: [
      { kind: 'dead_tree', count: 40, minScale: 0.9, maxScale: 1.48, minRadius: 22 },
      { kind: 'ash_rock', count: 28, minScale: 0.8, maxScale: 1.4, minRadius: 24 },
      { kind: 'dry_bush', count: 36, minScale: 0.75, maxScale: 1.3, minRadius: 20 },
      { kind: 'stump', count: 16, minScale: 0.8, maxScale: 1.25, minRadius: 24 },
      { kind: 'fallen_log', count: 6, minScale: 0.9, maxScale: 1.25, minRadius: 34 },
    ],
  },

  // 3 low-level starter groups + Active Wild Zones (180° mirror of Sunlit Glade)
  monsterGroups: [
    { id: 'as_slimes', type: 'cinder_slime', count: 3, x: 42, z: 36, spread: 22 },
    { id: 'as_beetles', type: 'slag_beetle', count: 3, x: -42, z: -38, spread: 22 },
    { id: 'as_crawlers', type: 'ash_crawler', count: 3, x: 28, z: -42, spread: 26 },
    { id: 'as_hares', type: 'wild_hare', count: 3, x: 36, z: -28, spread: 18 },
    { id: 'as_deer', type: 'forest_deer', count: 2, x: -34, z: 28, spread: 16 },
    { id: 'as_wolves', type: 'wild_wolf_scout', count: 2, x: 28, z: -32, spread: 14 },
    { id: 'as_brigands', type: 'wild_thug', count: 3, x: -52, z: -48, spread: 10 },
    { id: 'as_thugs', type: 'wild_brigand', count: 2, x: -48, z: -54, spread: 8 },
  ],
};
