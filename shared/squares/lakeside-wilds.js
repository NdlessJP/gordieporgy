/**
 * Map Square: Lakeside Wilds (col: 0, row: 1)
 * Wild shoreline directly south of Meadow Camp in the 4×4 Low-Level Area.
 * Bright green grass around a clear pond, shoreline reeds, a wooden dock, and open wilds.
 * Mirrors Mire Wilds [3, 2] by 180° rotation around the map center.
 */

export default {
  id: 'lakeside_wilds',
  name: 'Lakeside Wilds',
  subtitle: 'Sunlit Shoreline',
  region: 'low_level',
  levelRange: [1, 3],
  grid: { col: 0, row: 1 },
  type: 'wild',

  groundColor: '#54a351',
  groundPatchColor: '#4a9447',
  pathColor: '#c9b080',
  cliffColor: '#6f7e87',
  paths: ['north', 'east', 'south'],

  // Keep the crossroads clearing & POIs open
  clearings: [
    { x: 0, z: 0, r: 17 },
    { x: -62, z: -62, r: 13 }, // Lilyglass Cove
    { x: 62, z: -62, r: 13 }, // Sunken Shrine Ruin
    { x: 56, z: 58, r: 12 }, // Willow Strand Overlook
  ],

  scenery: {
    exact: [
      // Soft grassy clearing at the north/east/south trail junction
      { kind: 'clearing_pad', x: 0, z: 0, radius: 15, color: '#69ad5c' },

      // Small lone trail scout campfire & bench tucked NW off the roads (no safe zone)
      { kind: 'campfire', x: -10.5, z: -10.5, style: 'tidy' },
      { kind: 'log_bench', x: -13.6, z: -10.5, rot: Math.PI / 2 },

      // Natural boulders, stumps & fallen logs framing the wild clearing (clear of N/S/E roads)
      { kind: 'rock', x: 13.5, z: -12.0, scale: 1.15, rot: -0.35 },
      { kind: 'fallen_log', x: -12.0, z: 12.5, rot: 0.3, scale: 1.15 },
      { kind: 'stump', x: 12.0, z: 12.0, scale: 1.15 },
      { kind: 'lantern', x: -6.2, z: -86 },
      { kind: 'lantern', x: -6.2, z: 86 },

      // Clear lakeside pond & small wooden dock jutting over the water
      { kind: 'pond', x: -42, z: 42, radius: 18 },
      { kind: 'dock', x: -25.5, z: 42, rot: -Math.PI / 2 },
      { kind: 'lantern', x: -20.5, z: 39.2 },
      { kind: 'crate', x: -19.8, z: 45.0, rot: 0.35, style: 'tidy' },

      // Smaller clear side pool south-east
      { kind: 'pond', x: 58, z: 58, radius: 10 },

      // --- Lakeside fishing camp enrichment: lived-in shoreline landmark + clusters ---
      // Landmark: fisher's hut on the eastern shore, visible from the road
      { kind: 'fisher_hut', x: -10, z: 52, rot: 0.15, scale: 1.1 },

      // Boats pulled ashore / moored at the pond edges
      { kind: 'fishing_boat', x: -28, z: 32, rot: 0.45, scale: 1.0 },
      { kind: 'fishing_boat', x: 50, z: 60, rot: -0.65, scale: 1.0 },

      // Working shoreline props near — not on — the dock & hut
      { kind: 'drying_rack', x: -18.5, z: 38.5, rot: 0.25, scale: 1.0 },
      { kind: 'barrel_stack', x: -15.5, z: 45.5, rot: 0.2, scale: 1.0 },
      { kind: 'wood_stack', x: -8.0, z: 48.5, rot: -0.3, scale: 1.0 },
      { kind: 'crate', x: -6.5, z: 52.5, rot: -0.25, style: 'tidy', scale: 0.95 },
      { kind: 'field_stones', x: -32, z: 30, rot: 0.2, scale: 1.0 },
      { kind: 'field_stones', x: 48, z: 58, rot: -0.3, scale: 1.0 },
      { kind: 'tall_grass', x: -22, z: 50, rot: 0.4, scale: 1.1 },
      { kind: 'tall_grass', x: -14, z: 38, rot: -0.2, scale: 1.0 },
      { kind: 'rock', x: -36, z: 48, rot: 0.5, scale: 0.9 },
      { kind: 'stump', x: -42, z: 52, rot: -0.2, scale: 0.9 },

      // Fishing spots — faint blue pulsing rings 3u beside water (2 by main pond)
      { kind: 'fishing_spot', x: -42, z: 63, rot: 0 },
      { kind: 'fishing_spot', x: -63, z: 42, rot: 0 },

      // Ground pebble accents in the wild meadow away from paths
      { kind: 'field_stones', x: -30, z: -22, rot: 0.3, scale: 1.0 },
      { kind: 'field_stones', x: 32, z: -18, rot: -0.4, scale: 1.0 },
      { kind: 'field_stones', x: -28, z: 60, rot: 0.1, scale: 1.0 },

      // --- POI 1: Lilyglass Cove (north-west, secluded spring cove — fishing + herbing) ---
      { kind: 'pond', x: -62, z: -62, radius: 10 },
      { kind: 'dock', x: -62, z: -52, rot: 0 },
      { kind: 'reeds', x: -54, z: -66, rot: 0.3, scale: 1.1 },
      { kind: 'reeds', x: -70, z: -58, rot: -0.4, scale: 0.95 },
      { kind: 'fishing_spot', x: -62, z: -62, rot: 0 },
      { kind: 'fishing_spot', x: -56, z: -66, rot: 0 },
      { kind: 'flower', x: -70, z: -68, rot: 0.2, scale: 1.15 },
      { kind: 'flower', x: -52, z: -56, rot: -0.3, scale: 1.05 },
      { kind: 'bush', x: -52, z: -52, scale: 0.9 },
      { kind: 'lantern', x: -62, z: -52 },
      { kind: 'crate', x: -58, z: -50, rot: 0.2, style: 'tidy', scale: 0.9 },

      // --- POI 2: Sunken Shrine Ruin (north-east, old lakeside watchtower foundation) ---
      { kind: 'ruin_floor', x: 62, z: -62, radius: 13 },
      { kind: 'ruin_pillar', x: 56, z: -68, rot: 0.2, scale: 1.0 },
      { kind: 'ruin_pillar', x: 68, z: -56, rot: -0.15, scale: 1.0 },
      { kind: 'ruin_wall', x: 62, z: -70, rot: 1.1, scale: 1.0 },
      { kind: 'ruin_arch', x: 62, z: -54, rot: 0, scale: 1.0 },
      { kind: 'boulder', x: 54, z: -62, rot: 0.4, scale: 0.9 },
      { kind: 'rock', x: 70, z: -62, rot: -0.2, scale: 1.0 },
      { kind: 'crate', x: 66, z: -65, rot: -0.6, style: 'tidy', scale: 0.95 },
      { kind: 'lantern', x: 62, z: -70, rot: 0 },

      // --- POI 3: Willow Strand Overlook (south-east, breezy clearing with stones) ---
      { kind: 'clearing_pad', x: 56, z: 58, radius: 9, color: '#6fc068' },
      { kind: 'field_stones', x: 56, z: 58, scale: 1.2, rot: 0.15 },
      { kind: 'tall_grass', x: 52, z: 54, scale: 1.15, rot: 0.2 },
      { kind: 'tall_grass', x: 60, z: 62, scale: 1.05, rot: -0.3 },
      { kind: 'flower', x: 56, z: 52, scale: 1.2, rot: 0.1 },
      { kind: 'bush', x: 62, z: 54, scale: 0.95, rot: 0.1 },
      { kind: 'rock', x: 64, z: 62, scale: 1.0, rot: -0.4 },
      { kind: 'lantern', x: 56, z: 50, rot: 0 },
      { kind: 'fallen_log', x: 48, z: 60, rot: -0.5, scale: 0.9 },

      // --- Gathering nodes (Timbering & Mining) ---
      { kind: 'oak_tree', x: 40, z: -40, rot: 0.2 },
      { kind: 'copper_vein', x: 60, z: -20, rot: 0.4 },
      { kind: 'iron_vein', x: -50, z: -30, rot: -0.2 },
    ],

    scatter: [
      { kind: 'reeds', count: 28, minScale: 0.9, maxScale: 1.3, ringAround: { x: -42, z: 42, minR: 17.2, maxR: 20.5 } },
      { kind: 'reeds', count: 14, minScale: 0.85, maxScale: 1.25, ringAround: { x: 58, z: 58, minR: 9.5, maxR: 12.2 } },
      // POI rings
      { kind: 'reeds', count: 12, minScale: 0.85, maxScale: 1.15, ringAround: { x: -62, z: -62, minR: 9.5, maxR: 12.5 } },
      { kind: 'leafy_tree', count: 42, minScale: 0.9, maxScale: 1.45, minRadius: 22 },
      { kind: 'bush', count: 40, minScale: 0.75, maxScale: 1.35, minRadius: 20 },
      { kind: 'flower', count: 78, minScale: 0.85, maxScale: 1.35, minRadius: 15 },
      { kind: 'rock', count: 16, minScale: 0.75, maxScale: 1.25, minRadius: 24 },
      // Lakeside enrichment: tall grass tufts & pebble ground accents (seeded)
      { kind: 'tall_grass', count: 42, minScale: 0.85, maxScale: 1.25, minRadius: 20 },
      { kind: 'field_stones', count: 12, minScale: 0.85, maxScale: 1.15, minRadius: 24 },
    ],
  },

  // Outpost scout kept beside the trail campfire (turn-in target for Maren Holt's dispatch quest)
  // + Lakeside fisher who offers shore quests
  npcs: [
    {
      id: 'elowen',
      name: 'Elowen',
      title: 'Trailkeeper',
      team: 'dawnsworn',
      appearance: { race: 'elf', skin: 1, hairStyle: 3, hairColor: 4, outfit: 2, build: 0 },
      weapon: 'bow',
      x: -7.8,
      z: -8.2,
      yaw: Math.PI - 0.55,
      greeting:
        'Stay alert along the water, traveler. There is no sanctuary ring here — these shores belong to the wilds.',
      hostileLine:
        'My arrows fly faster than your tongue, Duskborn. Leave these waters in peace.',
    },
    {
      id: 'brin_fennick',
      name: 'Brin Fennick',
      title: 'Pondkeeper',
      team: 'dawnsworn',
      appearance: { race: 'halfling', skin: 2, hairStyle: 2, hairColor: 2, outfit: 3, build: 1 },
      weapon: 'bow',
      x: -16,
      z: 46.5,
      yaw: -0.45,
      greeting:
        'Ah, fresh legs on the shoreline! I keep the nets mended and the reed-beds clear — care to earn a coin or two by the water?',
      hostileLine:
        'You do not belong by this shore, Duskborn. Take your shadows back to the mire.',
    },
  ],

  // 3 wild shoreline groups (Lv. 1–3), 180° rotated in Mire Wilds [3, 2]
  monsterGroups: [
    { id: 'lakeside_slimes', type: 'pond_slime', count: 3, x: -38, z: -32, spread: 22 },
    { id: 'lakeside_beetles', type: 'reed_beetle', count: 3, x: 40, z: -34, spread: 22 },
    { id: 'lakeside_wisps', type: 'brook_wisp', count: 3, x: 36, z: 36, spread: 26 },
  ],
};
