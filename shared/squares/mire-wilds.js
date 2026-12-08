/**
 * Map Square: Mire Wilds (col: 3, row: 2)
 * Wild fenland directly north of Cinder Camp in the 4×4 Low-Level Area.
 * Dark swampy ground, murky pools, twisted trees, and untamed bogland.
 * Exact 180° rotational mirror (-x, -z) of Lakeside Wilds [0, 1].
 */

export default {
  id: 'mire_wilds',
  name: 'Mire Wilds',
  subtitle: 'Untamed Fenland',
  region: 'low_level',
  levelRange: [1, 3],
  grid: { col: 3, row: 2 },
  type: 'wild',

  groundColor: '#3f4a36',
  groundPatchColor: '#333d2c',
  pathColor: '#665c4b',
  cliffColor: '#353d33',
  paths: ['south', 'west', 'north'],

  // Keep the crossroads clearing & SE scout campfire open
  clearings: [{ x: 0, z: 0, r: 17 }],

  scenery: {
    exact: [
      // Damp mossy clearing mirroring Lakeside Wilds
      { kind: 'clearing_pad', x: 0, z: 0, radius: 15, color: '#4c5740' },

      // Small lone scout campfire & bench tucked SE off the roads (no safe zone)
      { kind: 'campfire', x: 10.5, z: 10.5, style: 'rough' },
      { kind: 'log_bench', x: 13.6, z: 10.5, rot: Math.PI / 2 },

      // Mossy boulders, stumps & fallen logs framing the wild marsh clearing (clear of N/S/W roads)
      { kind: 'moss_rock', x: -13.5, z: 12.0, scale: 1.15, rot: 0.35 },
      { kind: 'fallen_log', x: 12.0, z: -12.5, rot: -0.3, scale: 1.15 },
      { kind: 'stump', x: -12.0, z: -12.0, scale: 1.15 },
      { kind: 'brazier', x: 6.2, z: 86 },
      { kind: 'brazier', x: 6.2, z: -86 },

      // Murky swamp pools mirroring Lakeside Wilds' water footprints (clear of center roads)
      { kind: 'murky_pool', x: 42, z: -42, radius: 17 },
      { kind: 'murky_pool', x: -58, z: -58, radius: 11 },
      { kind: 'murky_pool', x: -32, z: 62, radius: 9.5 },

      // Fishing spot — faint blue pulsing ring 3u beside murky pool
      { kind: 'fishing_spot', x: 22, z: -42, rot: 0 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'oak_tree', x: -40, z: 40, rot: 0.2 },
      { kind: 'copper_vein', x: -60, z: 20, rot: 0.4 },
      { kind: 'iron_vein', x: 50, z: 30, rot: -0.2 },
    ],

    scatter: [
      { kind: 'reeds', count: 26, minScale: 0.9, maxScale: 1.3, ringAround: { x: 42, z: -42, minR: 16.2, maxR: 19.5 } },
      { kind: 'reeds', count: 14, minScale: 0.85, maxScale: 1.2, ringAround: { x: -58, z: -58, minR: 10.5, maxR: 13.0 } },
      { kind: 'twisted_tree', count: 44, minScale: 0.92, maxScale: 1.48, minRadius: 22 },
      { kind: 'moss_rock', count: 22, minScale: 0.8, maxScale: 1.35, minRadius: 22 },
      { kind: 'mushroom', count: 38, minScale: 0.85, maxScale: 1.35, minRadius: 16 },
      { kind: 'dry_bush', count: 30, minScale: 0.75, maxScale: 1.3, minRadius: 20 },
      { kind: 'stump', count: 14, minScale: 0.85, maxScale: 1.25, minRadius: 22 },
    ],
  },

  // Outpost scout mirroring Trailkeeper Elowen by 180° rotation
  npcs: [
    {
      id: 'nyreth',
      name: 'Nyreth',
      title: 'Huntress',
      team: 'duskborn',
      appearance: { race: 'dark_elf', skin: 2, hairStyle: 3, hairColor: 5, outfit: 4, build: 0 },
      weapon: 'bow',
      x: 7.8,
      z: 8.2,
      yaw: -0.55,
      greeting:
        'Tread softly in the bog, kin. No safe ward shelters this fire — keep your blade loose.',
      hostileLine:
        'Wandering into my mire alone, Dawnsworn? Run back to your sunny shore while you can.',
    },
  ],

  // 3 wild bog groups (Lv. 1–3) — exact 180° rotational mirror (-x, -z) of Lakeside Wilds
  monsterGroups: [
    { id: 'mire_slimes', type: 'bog_slime', count: 3, x: 38, z: 32, spread: 5.5 },
    { id: 'mire_beetles', type: 'mire_beetle', count: 3, x: -40, z: 34, spread: 5.5 },
    { id: 'mire_wisps', type: 'mire_wisp', count: 3, x: -36, z: -36, spread: 5.8 },
  ],
};
