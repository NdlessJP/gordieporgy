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

  clearings: [{ x: 0, z: 0, r: 17 }],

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
    ],

    scatter: [
      { kind: 'dead_tree', count: 40, minScale: 0.9, maxScale: 1.48, minRadius: 22 },
      { kind: 'ash_rock', count: 28, minScale: 0.8, maxScale: 1.4, minRadius: 24 },
      { kind: 'dry_bush', count: 36, minScale: 0.75, maxScale: 1.3, minRadius: 20 },
      { kind: 'stump', count: 16, minScale: 0.8, maxScale: 1.25, minRadius: 24 },
      { kind: 'fallen_log', count: 6, minScale: 0.9, maxScale: 1.25, minRadius: 34 },
    ],
  },

  // 3 low-level starter groups (Lv. 1–3) — exact 180° rotational mirror (-x, -z) of Sunlit Glade
  monsterGroups: [
    { id: 'as_slimes', type: 'cinder_slime', count: 3, x: 42, z: 36, spread: 5.5 },
    { id: 'as_beetles', type: 'slag_beetle', count: 3, x: -42, z: -38, spread: 5.5 },
    { id: 'as_crawlers', type: 'ash_crawler', count: 3, x: 28, z: -42, spread: 5.8 },
  ],
};
