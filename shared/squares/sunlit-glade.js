/**
 * Map Square: Sunlit Glade (col: 1, row: 1)
 * Inner low-level meadow crossroads southeast of Meadow Camp [0, 0].
 * Gentle wildflower fields, twin lily ponds, and wide open dirt trails.
 * 180° rotational mirror (-x, -z) of Ashen Scrub [2, 2].
 */

export default {
  id: 'sunlit_glade',
  name: 'Sunlit Glade',
  subtitle: 'Rolling Meadow',
  region: 'low_level',
  levelRange: [1, 3],
  grid: { col: 1, row: 1 },
  type: 'wild',

  groundColor: '#639c4d',
  groundPatchColor: '#588d43',
  pathColor: '#ccb182',
  cliffColor: '#76828a',
  paths: ['north', 'south', 'west', 'east'],

  clearings: [{ x: 0, z: 0, r: 17 }, { x: 48, z: 48, r: 12 }, { x: -50, z: 50, r: 10 }],

  scenery: {
    exact: [
      // Bright grassy plaza at the 4-way crossroads
      { kind: 'clearing_pad', x: 0, z: 0, radius: 14.5, color: '#75ad5c' },

      // Warm waypost lanterns on opposite corners of the crossroads
      { kind: 'lantern', x: -7.5, z: -7.5 },
      { kind: 'lantern', x: 7.5, z: 7.5 },
      { kind: 'lantern', x: 86, z: -6.2 },
      { kind: 'lantern', x: -6.2, z: 86 },

      // Decorative boulders, stumps & fallen logs framing the junction
      { kind: 'rock', x: -13.5, z: 12.0, scale: 1.2, rot: 0.4 },
      { kind: 'rock', x: 13.5, z: -12.0, scale: 1.1, rot: -0.3 },
      { kind: 'fallen_log', x: 12.5, z: 13.0, rot: -0.45, scale: 1.1 },
      { kind: 'stump', x: -12.0, z: -13.0, scale: 1.15 },

      // Twin clear meadow ponds tucked well off the roads and monster camps
      { kind: 'pond', x: -62, z: 54, radius: 11.5 },
      { kind: 'pond', x: 58, z: -56, radius: 10.5 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'oak_tree', x: -38, z: -38, rot: 0.15 },
      { kind: 'copper_vein', x: 38, z: 38, rot: -0.2 },

      // ── Active Wild Zones — Environmental Storytelling (along east/west & north/south roads) ──
      { kind: 'broken_wagon', x: 68, z: 6.5, rot: 0.35 },
      { kind: 'abandoned_campfire', x: -68, z: -6.5, rot: 0.2 },
      { kind: 'warning_sign', x: 42, z: 8.5, rot: -0.6 },
      { kind: 'warning_sign', x: -42, z: -8.5, rot: 0.6 },
      { kind: 'bone_pile', x: 52, z: 4.5 },
      { kind: 'bone_pile', x: -54, z: -4.0 },

      // ── Mob Camp — humanoid brigands around tents & bonfire (NE quadrant off road) ──
      { kind: 'wild_tent', x: 48, z: 48, rot: 0.3 },
      { kind: 'wild_tent', x: 58, z: 42, rot: -0.25 },
      { kind: 'wild_bonfire', x: 53, z: 52, rot: 0.1 },
      { kind: 'crate', x: 46, z: 55, rot: 0.4, style: 'rough' },

      // ── Harvestable Wild Nodes — glowing herbs / glimmer ore / ancient rune (click for buffs) ──
      { kind: 'sunbloom_herb', x: 32, z: 32 },
      { kind: 'sunbloom_herb', x: -34, z: 38 },
      { kind: 'mooncap_herb', x: -48, z: 52, rot: 0.2 },
      { kind: 'ember_shroom', x: 48, z: -38 },
      { kind: 'glimmer_vein', x: -52, z: -42 },
      { kind: 'ancient_rune', x: 62, z: 62, rot: 0.4 },
      { kind: 'ancient_rune', x: -62, z: -58, rot: -0.3 },
    ],

    scatter: [
      { kind: 'reeds', count: 16, minScale: 0.85, maxScale: 1.25, ringAround: { x: -62, z: 54, minR: 11.0, maxR: 13.5 } },
      { kind: 'reeds', count: 14, minScale: 0.85, maxScale: 1.2, ringAround: { x: 58, z: -56, minR: 10.0, maxR: 12.4 } },
      { kind: 'leafy_tree', count: 38, minScale: 0.9, maxScale: 1.45, minRadius: 22 },
      { kind: 'pine_tree', count: 14, minScale: 0.9, maxScale: 1.35, minRadius: 42 },
      { kind: 'bush', count: 36, minScale: 0.75, maxScale: 1.35, minRadius: 20 },
      { kind: 'flower', count: 90, minScale: 0.85, maxScale: 1.4, minRadius: 14 },
      { kind: 'rock', count: 14, minScale: 0.75, maxScale: 1.25, minRadius: 24 },
      { kind: 'fallen_log', count: 5, minScale: 0.9, maxScale: 1.25, minRadius: 34 },
    ],
  },

  // 3 low-level starter groups + Active Wild Zones (predator vs prey, mob camp, patrol scout)
  monsterGroups: [
    { id: 'sg_slimes', type: 'meadow_slime', count: 3, x: -42, z: -36, spread: 22 },
    { id: 'sg_beetles', type: 'thorn_beetle', count: 3, x: 42, z: 38, spread: 22 },
    { id: 'sg_crawlers', type: 'fern_crawler', count: 3, x: -28, z: 42, spread: 26 },
    // Predator vs Prey — neutral critters that flee, wolves hunt them
    { id: 'sg_hares', type: 'wild_hare', count: 3, x: -36, z: 28, spread: 18 },
    { id: 'sg_deer', type: 'forest_deer', count: 2, x: 34, z: -28, spread: 16 },
    { id: 'sg_wolves', type: 'wild_wolf_scout', count: 2, x: -28, z: 32, spread: 14 },
    // Mob Camp — humanoid brigands grouped around wild tents/bonfire
    { id: 'sg_brigands', type: 'wild_brigand', count: 3, x: 52, z: 48, spread: 10 },
    { id: 'sg_thugs', type: 'wild_thug', count: 2, x: 48, z: 54, spread: 8 },
    // Roaming scout — patrols the road between starter camps
    { id: 'sg_scout', type: 'road_scout', count: 1, x: 0, z: 0, spread: 32 },
  ],
};
