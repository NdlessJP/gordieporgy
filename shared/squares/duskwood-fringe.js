/**
 * Map Square: Duskwood Fringe (col: 1, row: 3)
 * Southern shadowed woods along the highway between Mossy Bluffs and South Crossing.
 * Gnarled evergreens, weathered pillars, mossy boulders, and flickering braziers.
 * Exact 180° rotational mirror (-x, -z) of Whispering Pines [2, 0].
 */

export default {
  id: 'duskwood_fringe',
  name: 'Duskwood Fringe',
  subtitle: 'Gloomy Outskirts',
  region: 'low_level',
  levelRange: [3, 4],
  grid: { col: 1, row: 3 },
  type: 'wild',

  groundColor: '#445940',
  groundPatchColor: '#384a35',
  pathColor: '#827560',
  cliffColor: '#4a524d',
  paths: ['east', 'west'],

  clearings: [{ x: 0, z: 0, r: 17 }],

  scenery: {
    exact: [
      { kind: 'clearing_pad', x: 0, z: 0, radius: 14, color: '#53664d' },

      // Road entrance & rest-stop braziers mirroring Whispering Pines
      { kind: 'brazier', x: 86, z: 6.2 },
      { kind: 'brazier', x: -86, z: 6.2 },
      { kind: 'brazier', x: 14, z: 6.2 },
      { kind: 'brazier', x: -14, z: -6.2 },
      { kind: 'log_bench', x: 0, z: 10.2, rot: Math.PI / 2 },

      // Weathered rocks, logs & leaning pillars
      { kind: 'moss_rock', x: 12, z: 12, scale: 1.35, rot: -0.35 },
      { kind: 'moss_rock', x: -12, z: 11, scale: 1.25, rot: 0.4 },
      { kind: 'fallen_log', x: 9, z: -12.5, rot: -0.2, scale: 1.2 },
      { kind: 'stump', x: -10, z: -12, scale: 1.25 },
      { kind: 'ruin_pillar', x: 56, z: 50, scale: 1.15, rot: -0.2 },
      { kind: 'ruin_pillar', x: 48, z: 56, scale: 0.95, rot: 0.5 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'pine_tree', x: 40, z: -36, rot: 0.2 },
      { kind: 'copper_vein', x: -42, z: 36, rot: -0.25 },
      { kind: 'iron_vein', x: -38, z: -42, rot: 0.3 },
    ],

    scatter: [
      { kind: 'twisted_tree', count: 36, minScale: 0.95, maxScale: 1.55, minRadius: 21 },
      { kind: 'pine_tree', count: 20, minScale: 0.95, maxScale: 1.5, minRadius: 24 },
      { kind: 'dead_tree', count: 16, minScale: 0.9, maxScale: 1.4, minRadius: 26 },
      { kind: 'dry_bush', count: 34, minScale: 0.8, maxScale: 1.35, minRadius: 19 },
      { kind: 'moss_rock', count: 24, minScale: 0.8, maxScale: 1.35, minRadius: 22 },
      { kind: 'mushroom', count: 38, minScale: 0.85, maxScale: 1.35, minRadius: 15 },
      { kind: 'stump', count: 14, minScale: 0.85, maxScale: 1.3, minRadius: 22 },
    ],
  },

  // 3 mid-starter groups (Lv. 3–4) — exact 180° rotational mirror (-x, -z) of Whispering Pines
  monsterGroups: [
    { id: 'df_crawlers', type: 'ash_crawler', count: 3, x: 44, z: -38, spread: 5.8 },
    { id: 'df_sentries_s', type: 'bone_sentry', count: 3, x: -40, z: 38, spread: 6.0 },
    { id: 'df_sentries_n', type: 'bone_sentry', count: 3, x: -46, z: -40, spread: 6.0 },
  ],
};
