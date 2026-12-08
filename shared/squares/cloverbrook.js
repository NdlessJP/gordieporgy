/**
 * Map Square: Cloverbrook (col: 0, row: 2)
 * Outer western low-level streamlands south of Lakeside Wilds [0, 1].
 * Clear stepping ponds, wooden fishing dock, lush reeds, and blooming grass.
 * 180° rotational mirror (-x, -z) of Charred Thicket [3, 1].
 */

export default {
  id: 'cloverbrook',
  name: 'Cloverbrook',
  subtitle: 'Gentle Streamlands',
  region: 'low_level',
  levelRange: [1, 3],
  grid: { col: 0, row: 2 },
  type: 'wild',

  groundColor: '#5a9958',
  groundPatchColor: '#4e8a4c',
  pathColor: '#c4ad80',
  cliffColor: '#6b7c82',
  paths: ['north', 'south', 'east'],

  clearings: [{ x: 0, z: 0, r: 16 }],

  scenery: {
    exact: [
      { kind: 'clearing_pad', x: 0, z: 0, radius: 13.5, color: '#6ba866' },

      // Waypost lanterns along the trail junction
      { kind: 'lantern', x: -6.2, z: -14 },
      { kind: 'lantern', x: -6.2, z: 14 },
      { kind: 'lantern', x: 86, z: -6.2 },

      // Western chain of clear brook pools + small wooden dock
      { kind: 'pond', x: -56, z: -44, radius: 13 },
      { kind: 'pond', x: -54, z: 14, radius: 14 },
      { kind: 'dock', x: -41, z: 14, rot: -Math.PI / 2 },
      { kind: 'crate', x: -35.5, z: 17.5, rot: 0.4, style: 'tidy' },
      { kind: 'pond', x: -48, z: 58, radius: 11 },

      // Mossy boulders & log framing the clearing
      { kind: 'moss_rock', x: -12.5, z: -11.5, scale: 1.25, rot: 0.3 },
      { kind: 'rock', x: 13.0, z: 12.0, scale: 1.15, rot: -0.4 },
      { kind: 'fallen_log', x: -13.0, z: 12.0, rot: 0.55, scale: 1.15 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'oak_tree', x: -42, z: 42, rot: 0.2 },
      { kind: 'copper_vein', x: 42, z: -42, rot: -0.2 },
    ],

    scatter: [
      { kind: 'reeds', count: 20, minScale: 0.85, maxScale: 1.25, ringAround: { x: -56, z: -44, minR: 12.4, maxR: 15.0 } },
      { kind: 'reeds', count: 22, minScale: 0.9, maxScale: 1.3, ringAround: { x: -54, z: 14, minR: 13.4, maxR: 16.0 } },
      { kind: 'reeds', count: 16, minScale: 0.85, maxScale: 1.25, ringAround: { x: -48, z: 58, minR: 10.5, maxR: 13.0 } },
      { kind: 'leafy_tree', count: 40, minScale: 0.9, maxScale: 1.45, minRadius: 21 },
      { kind: 'bush', count: 38, minScale: 0.75, maxScale: 1.35, minRadius: 19 },
      { kind: 'flower', count: 80, minScale: 0.85, maxScale: 1.35, minRadius: 14 },
      { kind: 'moss_rock', count: 14, minScale: 0.75, maxScale: 1.25, minRadius: 24 },
    ],
  },

  // 3 low-level water-wing groups (Lv. 1–3), 180° rotated in Charred Thicket [3, 1]
  monsterGroups: [
    { id: 'cb_slimes', type: 'pond_slime', count: 3, x: 40, z: -40, spread: 5.5 },
    { id: 'cb_beetles', type: 'reed_beetle', count: 3, x: 42, z: 36, spread: 5.5 },
    { id: 'cb_wisps', type: 'brook_wisp', count: 3, x: -24, z: -56, spread: 5.8 },
  ],
};
