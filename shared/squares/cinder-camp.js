/**
 * Map Square: Cinder Camp (col: 3, row: 3)
 * Duskborn (Bad Karma) south-east starting camp (far corner opposite Meadow Camp).
 * Ash-grey ground, dead trees, glowing ember pits, and a rough dark red-bannered camp.
 * 180° rotational mirror (-x, -z) of Meadow Camp for identical fairness across the 4×4 area.
 */

export default {
  id: 'cinder_camp',
  name: 'Cinder Camp',
  subtitle: 'Duskborn Starting Camp',
  region: 'low_level',
  levelRange: [1, 3],
  grid: { col: 3, row: 3 },
  type: 'camp',
  team: 'duskborn',
  campStyle: 'rough',
  spawnPoint: { x: 0, z: 0, yaw: Math.PI / 2 }, // Face West toward South Crossing
  safeZoneRadius: 24,

  groundColor: '#545056',
  groundPatchColor: '#454147',
  groundTexture: {
    type: 'packed_dirt',
    center: { x: 0, z: 0 },
    radius: 28,
    color: '#7a6e5a',
    blendRadius: 8,
  },
  pathColor: '#756862',
  cliffColor: '#3a353b',
  paths: ['west', 'north'],

  // Winding dirt paths connecting camp ↔ dock pond ↔ stone ruins — 180° mirror of Meadow Camp
  dirtPaths: [
    {
      id: 'camp_to_pond',
      from: { x: 0, z: 0 },
      to: { x: 62, z: 62 },
      width: 5.5,
      winding: true,
      points: [
        { x: 0, z: 0 },
        { x: 12, z: 10 },
        { x: 24, z: 22 },
        { x: 35, z: 34 },
        { x: 48, z: 48 },
        { x: 62, z: 62 },
      ],
      color: '#8a7560',
    },
    {
      id: 'camp_to_ruins',
      from: { x: 0, z: 0 },
      to: { x: -62, z: 62 },
      width: 5.5,
      winding: true,
      points: [
        { x: 0, z: 0 },
        { x: -12, z: 12 },
        { x: -26, z: 24 },
        { x: -38, z: 38 },
        { x: -52, z: 50 },
        { x: -62, z: 62 },
      ],
      color: '#8a7560',
    },
    {
      id: 'pond_to_ruins',
      from: { x: 62, z: 62 },
      to: { x: -62, z: 62 },
      width: 4.2,
      winding: true,
      points: [
        { x: 62, z: 62 },
        { x: 38, z: 58 },
        { x: 12, z: 54 },
        { x: -12, z: 55 },
        { x: -36, z: 58 },
        { x: -62, z: 62 },
      ],
      color: '#7d6e5f',
    },
  ],

  // Gentle terrain elevation — 180° mirror of Meadow Camp (ruins hill, pond basin, perimeter rolling hills)
  terrain: {
    ruinsHill: { x: -62, z: 62, height: 10, radius: 22, feather: 16 },
    pondBasin: { x: 62, z: 62, depth: 5, radius: 18, feather: 12 },
    perimeterHills: [
      { x: 0, z: -82, height: 4.5, radius: 24, feather: 18 },
      { x: 82, z: 0, height: 4.2, radius: 22, feather: 16 },
      { x: -82, z: 0, height: 4.0, radius: 22, feather: 16 },
      { x: 70, z: -70, height: 3.8, radius: 20, feather: 14 },
      { x: -70, z: -68, height: 3.6, radius: 20, feather: 14 },
      { x: 45, z: 82, height: 3.2, radius: 18, feather: 12 },
      { x: -45, z: -82, height: 3.4, radius: 18, feather: 12 },
      { x: 0, z: 82, height: 3.0, radius: 18, feather: 12 },
    ],
  },

  elevation: {
    ruinsHill: { x: -62, z: 62, height: 10, radius: 22, feather: 16 },
    pondBasin: { x: 62, z: 62, depth: 5, radius: 18, feather: 12 },
    perimeterHills: [
      { x: 0, z: -82, height: 4.5, radius: 24, feather: 18 },
      { x: 82, z: 0, height: 4.2, radius: 22, feather: 16 },
      { x: -82, z: 0, height: 4.0, radius: 22, feather: 16 },
      { x: 70, z: -70, height: 3.8, radius: 20, feather: 14 },
      { x: -70, z: -68, height: 3.6, radius: 20, feather: 14 },
      { x: 45, z: 82, height: 3.2, radius: 18, feather: 12 },
      { x: -45, z: -82, height: 3.4, radius: 18, feather: 12 },
      { x: 0, z: 82, height: 3.0, radius: 18, feather: 12 },
    ],
  },

  clearings: [
    { x: 62, z: 62, r: 14 }, // Ashen Mire — mirrors Lilypond Hollow
    { x: -62, z: 62, r: 13 }, // Cinderforge Ruin — mirrors Sunstone Ruin
    { x: 48, z: -52, r: 12 }, // Brimstone Clearing — mirrors Petalfair
  ],

  scenery: {
    exact: [
      // Rough dark iron-framed tents mirroring Meadow Camp (180° rotation)
      { kind: 'camp_tent', x: 12, z: 13, rot: Math.PI + 0.55, style: 'rough', team: 'duskborn' },
      { kind: 'camp_tent', x: -12, z: 13, rot: Math.PI - 0.55, style: 'rough', team: 'duskborn' },
      { kind: 'camp_tent', x: 12, z: -13, rot: -0.55, style: 'rough', team: 'duskborn' },
      { kind: 'camp_tent', x: -12, z: -13, rot: 0.55, style: 'rough', team: 'duskborn' },

      // Smoky ember campfire & charred log benches just south of the plaza (clear of north road)
      { kind: 'campfire', x: 0, z: 10.5, style: 'rough' },
      { kind: 'log_bench', x: 3.2, z: 10.5, rot: Math.PI / 2 },
      { kind: 'log_bench', x: -3.2, z: 10.5, rot: Math.PI / 2 },

      // Dark rough supply crates
      { kind: 'crate', x: 16.8, z: 9.8, rot: -0.2, style: 'rough' },
      { kind: 'crate', x: -16.8, z: 9.8, rot: 0.25, style: 'rough' },
      { kind: 'crate', x: 7.5, z: -16.0, rot: -0.4, style: 'rough' },
      { kind: 'crate', x: -7.5, z: -16.0, rot: 0.35, style: 'rough' },

      // Duskborn jagged crimson banners framing the west & north camp road exits
      { kind: 'banner', x: -18.5, z: -5.8, rot: Math.PI / 2, style: 'rough', team: 'duskborn' },
      { kind: 'banner', x: -18.5, z: 5.8, rot: Math.PI / 2, style: 'rough', team: 'duskborn' },
      { kind: 'banner', x: -5.8, z: -18.5, rot: 0, style: 'rough', team: 'duskborn' },
      { kind: 'banner', x: 5.8, z: -18.5, rot: 0, style: 'rough', team: 'duskborn' },

      // Glowing iron fire braziers lining the camp square
      { kind: 'brazier', x: 10.2, z: 5.8 },
      { kind: 'brazier', x: -10.2, z: 5.8 },
      { kind: 'brazier', x: 10.2, z: -5.8 },
      { kind: 'brazier', x: -10.2, z: -5.8 },

      // Glowing volcanic ember pits (relocated to avoid new POIs — still 6)
      { kind: 'ember_pit', x: 52, z: 48, radius: 6.2 },
      { kind: 'ember_pit', x: -60, z: -46, radius: 7.0 },
      { kind: 'ember_pit', x: 58, z: -64, radius: 5.6 },
      { kind: 'ember_pit', x: -52, z: 48, radius: 5.4 },
      { kind: 'ember_pit', x: -24, z: 56, radius: 4.8 },
      { kind: 'ember_pit', x: 26, z: -58, radius: 5.2 },

      // Starter camp life — forge & kitchen (mirror)
      { kind: 'anvil', x: 8.5, z: -9.2, rot: -2.55, style: 'rough' },
      { kind: 'cooking_pot', x: -7.8, z: -8.5, rot: 2.75, style: 'rough' },
      { kind: 'anvil', x: -10.5, z: 6.2, rot: 2.35, style: 'rough' },

      // --- POI 1: Ashen Mire (north-east, fishing + gathering — mirrors Lilypond) ---
      { kind: 'murky_pool', x: 62, z: 62, radius: 10 },
      { kind: 'dock', x: 62, z: 52, rot: -2.9 },
      { kind: 'reeds', x: 54, z: 66, rot: -0.5, scale: 1.1 },
      { kind: 'reeds', x: 70, z: 58, rot: 0.4, scale: 0.95 },
      { kind: 'fishing_spot', x: 62, z: 62 },
      { kind: 'fishing_spot', x: 56, z: 66 },
      { kind: 'dry_bush', x: 52, z: 52, scale: 0.9 },
      { kind: 'stump', x: 70, z: 68, scale: 1.0 },

      // --- POI 2: Cinderforge Ruin (north-west, old forge foundation — mirrors Sunstone) ---
      { kind: 'ruin_floor', x: -62, z: 62, radius: 13 },
      { kind: 'ruin_pillar', x: -56, z: 68, rot: 0.2 },
      { kind: 'ruin_pillar', x: -68, z: 56, rot: -0.15 },
      { kind: 'ruin_wall', x: -62, z: 70, rot: -2.0 },
      { kind: 'ruin_arch', x: -62, z: 54, rot: Math.PI },
      { kind: 'ash_rock', x: -54, z: 62, rot: 0.4, scale: 1.1 },
      { kind: 'crate', x: -66, z: 65, rot: 2.4, style: 'rough' },

      // --- POI 3: Brimstone Clearing (south, overlook — mirrors Petalfair) ---
      { kind: 'clearing_pad', x: 48, z: -52, radius: 9 },
      { kind: 'field_stones', x: 48, z: -52, scale: 1.2 },
      { kind: 'dry_bush', x: 44, z: -48, scale: 1.0 },
      { kind: 'dry_bush', x: 52, z: -56, scale: 0.95 },
      { kind: 'ash_rock', x: 56, z: -60, scale: 1.0 },
      { kind: 'stump', x: 40, z: -54, scale: 0.9 },
      { kind: 'brazier', x: 48, z: -44 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'oak_tree', x: 44, z: 44, rot: 0.2 },
      { kind: 'copper_vein', x: -38, z: -40, rot: -0.3 },
      { kind: 'pine_tree', x: 36, z: -38, rot: 0.15 },
    ],

    scatter: [
      { kind: 'dead_tree', count: 46, minScale: 0.9, maxScale: 1.48, minRadius: 28 },
      { kind: 'ash_rock', count: 32, minScale: 0.8, maxScale: 1.45, minRadius: 28 },
      { kind: 'dry_bush', count: 36, minScale: 0.75, maxScale: 1.3, minRadius: 26 },
      { kind: 'stump', count: 14, minScale: 0.8, maxScale: 1.25, minRadius: 28 },
    ],
  },

  // Camp leader standing beside the campfire inside the safe zone (180° mirror of Meadow Camp)
  npcs: [
    {
      id: 'urzka',
      name: 'Urzka',
      title: 'Overseer',
      team: 'duskborn',
      appearance: { race: 'orc', skin: 2, hairStyle: 2, hairColor: 0, outfit: 1, build: 2 },
      weapon: 'sword_shield',
      x: -2.6,
      z: 7.8,
      yaw: 0.24,
      greeting:
        'Keep your blade sharp and your eyes on the ash road. I will have fresh orders for you soon enough.',
      hostileLine:
        'Step one pace closer, Dawnsworn, and I will leave your boots smoking in the cinders.',
    },
  ],

  // 3 weakest starter groups (Lv. 1–3) — exact 180° rotational mirror (-x, -z) of Meadow Camp
  // with identical levels, HP, damage, speed, counts, and spread.
  monsterGroups: [
    { id: 'cinder_slimes', type: 'cinder_slime', count: 3, x: 38, z: 32, spread: 22 },
    { id: 'cinder_beetles', type: 'slag_beetle', count: 3, x: -40, z: 34, spread: 22 },
    { id: 'cinder_crawlers', type: 'ash_crawler', count: 3, x: -36, z: -38, spread: 26 },
    { id: 'cinder_dummies', type: 'training_dummy', count: 2, x: -10.5, z: -11.5, spread: 5.5 },
  ],
};
