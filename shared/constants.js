/**
 * Shared constants used by BOTH client and server.
 * Single source of truth for network protocol, physics, world layout,
 * opposing teams, playable races, data-driven classes & abilities,
 * monster templates, customization palettes, and shared validators.
 */

import { ABILITY_ICON_PATHS } from './ability-icons.js';

export const TICK_RATE = 20; // Authoritative server ticks per second
export const TICK_DT = 1 / TICK_RATE; // 0.05 seconds per server tick
export const TICK_MS = 1000 / TICK_RATE; // 50 ms per server tick

// Remote entities are rendered slightly in the past so snapshots interpolate smoothly.
// Entity interpolation: render ~100ms behind real-time for smooth buffering (lerp position, slerp facing)
export const INTERP_DELAY_MS = 100;
export const MAX_SNAPSHOT_BUFFER = 30;
export const MAX_PENDING_INPUTS = 60;

export const SERVER_PORT = 3001;
export const WS_PATH = '/ws';

export const WORLD = {
  // Single source of truth for map square size:
  // At PLAYER.SPEED = 10.5 u/s, 200 units takes ~19.0 seconds to run straight across.
  SQUARE_SIZE: 200,
  SQUARE_HALF: 100,
  SEED: 2026042,
  PATH_WIDTH: 7.5,
  BORDER_PADDING: 3.4, // Keeps players & monsters clear of automatic outer cliff walls
  CAMP_SPAWN_MIN_RADIUS: 2.8,
  CAMP_SPAWN_MAX_RADIUS: 5.4,
  CAMP_PLAZA_RADIUS: 11.5,
  // —— Elevation (Hordes.io low-poly stylized) —— visual-only (physics flat to avoid teleport)
  ELEVATION: {
    enabled: true,
    amplitude: 14.0,
    frequency: 0.0038,
    octaves: 4,
    lacunarity: 2.15,
    persistence: 0.52,
    terraceStep: 4.2,
    terraceBlend: 0.45,
    borderWidth: 38,
    borderHeight: 22,
    pathHalfWidth: 3.6,
    maxSlope: 0.95,
  },
};

// All races share identical movement speed, collision radius, and click target size.
export const PLAYER = {
  SPEED: 10.5, // World units per second (forward & lateral strafe)
  BACKPEDAL_SPEED_MULT: 0.55, // Straight backward walk speed (~5.78 u/s)
  BACKPEDAL_DIAG_MULT: 0.62, // Backward-diagonal shuffle speed
  KEY_TURN_RATE: 1.95, // Keyboard A/D turn speed (rad/s, ~112 deg/s; slower than mouse steer)
  RADIUS: 0.65, // Horizontal collision radius
  HEIGHT: 2.2, // Unified logical/click hitbox height
  JUMP_SPEED: 9.2,
  GRAVITY: 25.0,
  MIN_NAME_LENGTH: 3,
  MAX_NAME_LENGTH: 16,
  TURN_SPEED: 12.0,
  RESPAWN_SECONDS: 4.5,
  COMBAT_REGEN_DELAY: 5.0, // Seconds after taking/dealing damage before fast HP regen starts
  HP_REGEN_OOC: 12, // HP per second out of combat
  MP_REGEN_IN_COMBAT: 5.5, // Fallback Mana per second in combat
  MP_REGEN_OOC: 13, // Fallback Mana per second out of combat
  TAB_TARGET_RANGE: 34,
  NPC_INTERACT_RANGE: 7.0, // Max distance to talk to, accept from, or turn in to a camp leader
};

// Compact numeric flight states shared across client prediction, server physics, and snapshots.
export const FLIGHT_MODES = {
  NONE: 0,
  TRADITIONAL: 1, // Weightless 3D hover flight
  MOMENTUM: 2, // Gravity-driven dive-and-glide dynamic flight
};

// Camera zoom & dual-mode flight physics constants (single source of truth).
export const FLIGHT = {
  TAKEOFF_ALTITUDE: 1.8, // Initial hop altitude when taking off from the ground
  MAX_ALTITUDE: 52.0, // Sky ceiling across all map squares
  COLLIDER_CLEAR_HEIGHT: 4.5, // Above this altitude, clear low ground obstacles/tents/rocks
  AGGRO_CLEAR_HEIGHT: 5.5, // Ground monsters ignore/reset if player soars above this height
  MAX_PITCH: 1.18, // ~68 deg max dive/climb nose angle
  // Mode 1: Traditional (Hover) Flight
  TRADITIONAL_SPEED: 16.5, // Steady forward & strafe hover speed (u/s)
  TRADITIONAL_BACK_MULT: 0.65, // Reverse hover speed multiplier
  TRADITIONAL_VERT_SPEED: 11.0, // Straight up (Space) / down (X) speed (u/s)
  // Mode 2: Momentum (Glide) Flight
  MOMENTUM_BASE_SPEED: 14.5, // Starting airspeed when launching into Glide mode
  MOMENTUM_MIN_SPEED: 5.5, // Absolute stall speed floor
  MOMENTUM_STALL_SPEED: 9.2, // Below this speed, nose dips naturally and gravity pulls down
  MOMENTUM_CRUISE_SPEED: 15.5, // Level-flight equilibrium speed
  MOMENTUM_MAX_SPEED: 34.0, // Maximum dive speed (u/s)
  MOMENTUM_GRAVITY_ACCEL: 24.0, // Speed gained diving / traded climbing per second at 90 deg
  MOMENTUM_DRAG: 0.14, // Gentle drag bleed above cruise so long level glides stay fast
  MOMENTUM_PITCH_RATE: 1.65, // Keyboard W/S dive/climb pitch rate (rad/s)
  MOMENTUM_MOUSE_PITCH_RATE: 6.5, // Smooth mouse RMB pitch follow rate (1/s)
  MOMENTUM_BOOST_SPEED: 8.5, // Extra airspeed burst from Wingbeat (Space)
  MOMENTUM_BOOST_LIFT: 5.0, // Immediate vertical climb boost from Wingbeat
  MOMENTUM_BOOST_COOLDOWN: 2.5, // Seconds between Wingbeat flaps
  // Camera zoom envelope (First-Person <-> Wide Top-Down Tactical Overview)
  CAMERA_MIN_DIST: 0.0,
  CAMERA_FP_THRESHOLD: 1.35, // Hide local character mesh & lock to eye height below this distance
  CAMERA_DEFAULT_DIST: 13.5,
  CAMERA_MAX_DIST: 38.0,
};

// Core combat tempo & positioning rules (shared between server and client).
export const COMBAT = {
  GCD_SECONDS: 1.5, // Universal Global Cooldown triggered by standard active abilities
  MIN_GCD_SECONDS: 0.75, // Floor for GCD under haste buffs
  CAST_MOVE_CANCEL_SPEED: 1.0, // Moving faster than this (u/s) interrupts an active cast
  REAR_ARC_COS: 0.5, // cos(60°) => 120° cone directly behind a target
  DEFAULT_REAR_BONUS: 1.25, // +25% damage on flanking/rear melee strikes
  INTERRUPT_LOCK_SECONDS: 4.0, // Default spellcast lock after being interrupted
};

export const NAME_PATTERN = /^[A-Za-z0-9 ]+$/;

// ---------- Opposing Teams (derived automatically from Race) ----------
// Spawn & respawn locations come dynamically from camp squares in `shared/squares/`.

export const TEAMS = {
  dawnsworn: {
    id: 'dawnsworn',
    name: 'Dawnsworn',
    alignment: 'Good Karma',
    shortTag: 'Good',
    description:
      'Guardians of the green lands. They protect travelers, keep their word, and stand together.',
    color: '#4ea3ff',
    border: '#7ec0ff',
    tagBg: 'rgba(13, 30, 56, 0.88)',
    tagText: '#dceeff',
    campStyle: 'tidy',
    defaultFacingYaw: -Math.PI / 2, // Facing East (+X) toward the middle squares
  },
  duskborn: {
    id: 'duskborn',
    name: 'Duskborn',
    alignment: 'Bad Karma',
    shortTag: 'Bad',
    description:
      'Outcasts of the ash and mire. They take what they need, trust no one, and fear nothing.',
    color: '#ef5350',
    border: '#ff8a80',
    tagBg: 'rgba(54, 15, 22, 0.88)',
    tagText: '#ffdede',
    campStyle: 'rough',
    defaultFacingYaw: Math.PI / 2, // Facing West (-X) toward the middle squares
  },
};

export const TEAM_ORDER = ['dawnsworn', 'duskborn'];

// ---------- Playable Races (5 mirrored counterpart pairs) ----------
// Single source of truth for names, lore, planned capitals, passives, mounts,
// and live racial active abilities (see `docs/SPECIES_ROSTER.md`).
// Renaming any display label here updates the Team Screen, Character Creator,
// ability bar, tooltips, and server checks automatically.

export const RACES = {
  human: {
    id: 'human',
    name: 'Human',
    team: 'dawnsworn',
    counterpart: 'orc',
    description: 'Balanced and resilient defenders of the realm.',
    heightScale: 1.0,
    widthScale: 1.0,
    depthScale: 1.0,
    headScale: 1.0,
    extraParts: [],
    bonus: { stat: 'maxHp', percent: 5, label: '+5% Max Health' },
    racialAbilityId: 'rallying_vow',
    profile: {
      heightRange: '5\'4" – 6\'2"',
      heightMinFt: 5.33,
      heightMaxFt: 6.17,
      silhouetteNote: 'Balanced, athletic build with upright posture and sturdy shoulders.',
      customizationCategories: ['Skin Tone', 'Hair Style', 'Hair Color', 'Scars & Brow Marks', 'Body Build'],
      culture: 'Road-wardens, guild builders, and lantern-keep defenders bound by sworn civic pacts.',
      startingCamp: 'Meadow Camp',
      startingCampId: 'meadow_camp',
      plannedCapital: 'Highlantern',
      passives: [
        { kind: 'combat', name: 'Oathbound Grit', summary: '+5% Max Health.', live: true },
        { kind: 'utility', name: 'Wayfarer’s Accord', summary: '+10% reputation and camp-leader favor gains.', live: false },
        { kind: 'profession', name: 'Guildwright’s Eye', summary: '+10% bonus skill gain in Blacksmithing and Tailoring.', live: false },
      ],
      archetypes: ['Warrior', 'Ranger', 'Cleric', 'Paladin', 'Rogue', 'Mage'],
      signatureMount: {
        name: 'Highland Lantern-Steed',
        note: 'Broad-chested riding horse in blue borderland barding with a brass saddle-lantern.',
      },
    },
    skinPalette: [
      { id: 'porcelain', label: 'Porcelain', hex: '#fce1cb' },
      { id: 'peach', label: 'Warm Peach', hex: '#f2c9a0' },
      { id: 'sand', label: 'Golden Sand', hex: '#e3ae7e' },
      { id: 'honey', label: 'Honey Tan', hex: '#cf925f' },
      { id: 'caramel', label: 'Caramel', hex: '#b37447' },
      { id: 'bronze', label: 'Bronze', hex: '#8f5834' },
      { id: 'chestnut', label: 'Chestnut', hex: '#76462b' },
      { id: 'umber', label: 'Deep Umber', hex: '#59331e' },
    ],
  },
  orc: {
    id: 'orc',
    name: 'Orc',
    team: 'duskborn',
    counterpart: 'human',
    description: 'Broad, towering warriors with tusks and iron grit.',
    heightScale: 1.1,
    widthScale: 1.22,
    depthScale: 1.15,
    headScale: 0.98,
    extraParts: ['tusks', 'orcEars'],
    bonus: { stat: 'maxHp', percent: 5, label: '+5% Max Health' },
    racialAbilityId: 'emberblood_surge',
    profile: {
      heightRange: '6\'8" – 7\'10"',
      heightMinFt: 6.67,
      heightMaxFt: 7.83,
      silhouetteNote: 'Towering, broad-shouldered frame with heavy jawline and upturned tusks.',
      customizationCategories: ['Hide Tone', 'Tusk Shape', 'Hair & War-Braids', 'Ash Paint & Scars', 'Body Build'],
      culture: 'Ash-steppe forge-clans who prize self-reliance, scarred endurance, and trials of strength.',
      startingCamp: 'Cinder Camp',
      startingCampId: 'cinder_camp',
      plannedCapital: 'Slagspire',
      passives: [
        { kind: 'combat', name: 'Cinderhide Vigor', summary: '+5% Max Health.', live: true },
        { kind: 'utility', name: 'Iron Lung', summary: '15% shorter stun and knockdown duration outdoors.', live: false },
        { kind: 'profession', name: 'Bellows-Born', summary: '+10% bonus yield in Smelting and Weaponsmithing.', live: false },
      ],
      archetypes: ['Warrior', 'Ranger', 'Shaman', 'Rogue', 'Warlock'],
      signatureMount: {
        name: 'Ashback Tusk-Boar',
        note: 'Thick-plated cinder-steppe war boar ringed in forged iron tusks and leather straps.',
      },
    },
    skinPalette: [
      { id: 'sage', label: 'Pale Sage', hex: '#a6bf8a' },
      { id: 'moss', label: 'Meadow Moss', hex: '#85ab68' },
      { id: 'fern', label: 'Wild Fern', hex: '#6c9652' },
      { id: 'olive', label: 'War Olive', hex: '#728c45' },
      { id: 'jade', label: 'Iron Green', hex: '#527d47' },
      { id: 'forest', label: 'Deep Pine', hex: '#43693b' },
      { id: 'swamp', label: 'Bog Green', hex: '#566941' },
      { id: 'ashen', label: 'Ashen Green', hex: '#5c7058' },
    ],
  },
  elf: {
    id: 'elf',
    name: 'Elf',
    team: 'dawnsworn',
    counterpart: 'dark_elf',
    description: 'Tall, slender spellweavers with long pointed ears.',
    heightScale: 1.14,
    widthScale: 0.86,
    depthScale: 0.88,
    headScale: 0.96,
    extraParts: ['longPointedEars'],
    bonus: { stat: 'maxMp', percent: 5, label: '+5% Max Mana' },
    racialAbilityId: 'clearwater_focus',
    profile: {
      heightRange: '6\'2" – 7\'0"',
      heightMinFt: 6.17,
      heightMaxFt: 7.0,
      silhouetteNote: 'Tall, slender frame with long sweeping pointed ears and poised posture.',
      customizationCategories: ['Complexion', 'Ear Angle & Rings', 'Hair Style', 'Hair Color', 'Body Build'],
      culture: 'Patient lake-shore archivists and glass-weavers who anchor harmony to calm waters and dawnlight.',
      startingCamp: 'Meadow Camp',
      startingCampId: 'meadow_camp',
      plannedCapital: 'Glasswater Bower',
      passives: [
        { kind: 'combat', name: 'Stillwater Reservoir', summary: '+5% Max Mana.', live: true },
        { kind: 'utility', name: 'Dawnwatch Sight', summary: 'Expanded minimap sensing range for shrines and trails.', live: false },
        { kind: 'profession', name: 'Glass-Loom Savant', summary: '+10% bonus skill gain in Enchanting and Alchemy.', live: false },
      ],
      archetypes: ['Ranger', 'Cleric', 'Mage', 'Paladin', 'Rogue'],
      signatureMount: {
        name: 'Reedcrown Stag',
        note: 'Slender ivory-antlered lake stag trimmed with woven reeds and silver tack.',
      },
    },
    skinPalette: [
      { id: 'moonlight', label: 'Moonlight', hex: '#fdf3ea' },
      { id: 'alabaster', label: 'Alabaster', hex: '#fae8da' },
      { id: 'ivory', label: 'Star Ivory', hex: '#f7dfc9' },
      { id: 'petal', label: 'Rose Petal', hex: '#f5d4c8' },
      { id: 'cream', label: 'Warm Cream', hex: '#f2d3b3' },
      { id: 'champagne', label: 'Pale Gold', hex: '#ecd0a8' },
      { id: 'shell', label: 'Pearl Shell', hex: '#ebd5cb' },
      { id: 'sunfair', label: 'Sunlit Fair', hex: '#e5be96' },
    ],
  },
  dark_elf: {
    id: 'dark_elf',
    name: 'Dark Elf',
    team: 'duskborn',
    counterpart: 'elf',
    description: 'Lithe twilight mystics forged in shadow and starfall.',
    heightScale: 1.14,
    widthScale: 0.86,
    depthScale: 0.88,
    headScale: 0.96,
    extraParts: ['longPointedEars'],
    bonus: { stat: 'maxMp', percent: 5, label: '+5% Max Mana' },
    racialAbilityId: 'starfall_snare',
    profile: {
      heightRange: '6\'2" – 7\'0"',
      heightMinFt: 6.17,
      heightMaxFt: 7.0,
      silhouetteNote: 'Tall, lithe twilight figure with storm-slate to night-plum skin and swept pointed ears.',
      customizationCategories: ['Twilight Tone', 'Ear Jewelry', 'Hair Style', 'Star-Ink Markings', 'Body Build'],
      culture: 'Nocturnal fen-houses steeped in star-omens, sharp diplomacy, and bioluminescent alchemy.',
      startingCamp: 'Cinder Camp',
      startingCampId: 'cinder_camp',
      plannedCapital: 'Velvetfen',
      passives: [
        { kind: 'combat', name: 'Nightwell Pool', summary: '+5% Max Mana.', live: true },
        { kind: 'utility', name: 'Fen-Stalker’s Tread', summary: 'Quieter approach radius around hostile scouts at night.', live: false },
        { kind: 'profession', name: 'Nightshade Distiller', summary: '+10% bonus potency when brewing tonics and poisons.', live: false },
      ],
      archetypes: ['Ranger', 'Cleric', 'Rogue', 'Mage', 'Warlock'],
      signatureMount: {
        name: 'Velvet-Mane Fenstalker',
        note: 'Sleek nocturnal panther with plumed ears, violet-dusted coat, and silent paws.',
      },
    },
    skinPalette: [
      { id: 'mist', label: 'Ash Mist', hex: '#b6bcc9' },
      { id: 'slate', label: 'Storm Slate', hex: '#8b95a8' },
      { id: 'charcoal', label: 'Dusk Grey', hex: '#636b7d' },
      { id: 'frost', label: 'Frost Blue', hex: '#90a9c9' },
      { id: 'cobalt', label: 'Twilight Blue', hex: '#657fa8' },
      { id: 'lavender', label: 'Pale Violet', hex: '#a696c4' },
      { id: 'amethyst', label: 'Shadow Lilac', hex: '#7f6ca3' },
      { id: 'obsidian', label: 'Night Plum', hex: '#584c73' },
    ],
  },
  dwarf: {
    id: 'dwarf',
    name: 'Dwarf',
    team: 'dawnsworn',
    counterpart: 'gnome',
    description: 'Short, broad mountain stalwarts with mighty beards.',
    heightScale: 0.76,
    widthScale: 1.24,
    depthScale: 1.18,
    headScale: 1.05,
    extraParts: ['beard'],
    bonus: { stat: 'damageReduction', percent: 5, label: '5% Less Damage Taken' },
    racialAbilityId: 'basalt_brace',
    profile: {
      heightRange: '4\'5" – 5\'1"',
      heightMinFt: 4.42,
      heightMaxFt: 5.08,
      silhouetteNote: 'Compact, thick-shouldered frame built low to the ground with a full beard.',
      customizationCategories: ['Skin Tone', 'Beard Braid & Clasps', 'Hair Style', 'Brow & Runic Ink', 'Body Build'],
      culture: 'Quarry-masons, hearth-keepers, and kiln-wrights whose stone ledgers record every debt and oath.',
      startingCamp: 'Meadow Camp',
      startingCampId: 'meadow_camp',
      plannedCapital: 'Kilnhaven',
      passives: [
        { kind: 'combat', name: 'Bedrock Stance', summary: '5% Less Damage Taken.', live: true },
        { kind: 'utility', name: 'Seam-Sense', summary: 'Highlights nearby ore veins and quarry caches on the minimap.', live: false },
        { kind: 'profession', name: 'Master Kilnwright', summary: '+10% bonus yield in Mining and Armorsmithing.', live: false },
      ],
      archetypes: ['Warrior', 'Cleric', 'Paladin', 'Ranger', 'Shaman'],
      signatureMount: {
        name: 'Horncrest Crag-Ram',
        note: 'Broad-shouldered mountain ram fitted with hammered bronze horn-caps and saddlebags.',
      },
    },
    skinPalette: [
      { id: 'rosy', label: 'Rosy Fair', hex: '#f2c1ae' },
      { id: 'blush', label: 'Blush Peach', hex: '#ebae96' },
      { id: 'ruddy', label: 'Hearth Ruddy', hex: '#df997e' },
      { id: 'copper', label: 'Copper Glow', hex: '#cf8769' },
      { id: 'sunburn', label: 'Mountain Tan', hex: '#c78363' },
      { id: 'terracotta', label: 'Terracotta', hex: '#b56e52' },
      { id: 'brick', label: 'Forge Bronze', hex: '#9c5a42' },
      { id: 'russet', label: 'Deep Russet', hex: '#7c4532' },
    ],
  },
  gnome: {
    id: 'gnome',
    name: 'Gnome',
    team: 'duskborn',
    counterpart: 'dwarf',
    description: 'Small, sharp-witted tricksters with big pointed ears.',
    heightScale: 0.64,
    widthScale: 0.85,
    depthScale: 0.87,
    headScale: 1.36,
    extraParts: ['bigPointedEars'],
    bonus: { stat: 'damageReduction', percent: 5, label: '5% Less Damage Taken' },
    racialAbilityId: 'shock_coil_ward',
    profile: {
      heightRange: '4\'0" – 4\'5"',
      heightMinFt: 4.0,
      heightMaxFt: 4.42,
      silhouetteNote: 'Compact trickster frame with large expressive head and wide sweeping pointed ears.',
      customizationCategories: ['Skin Tone', 'Ear Size & Clips', 'Hair Style', 'Goggles & Soot Marks', 'Body Build'],
      culture: 'Rogue boiler-tinkers and pressure-valve inventors exiled to the ash ridges for bold experiments.',
      startingCamp: 'Cinder Camp',
      startingCampId: 'cinder_camp',
      plannedCapital: 'Kettleworks',
      passives: [
        { kind: 'combat', name: 'Insulated Plating', summary: '5% Less Damage Taken.', live: true },
        { kind: 'utility', name: 'Quick-Patch Kit', summary: 'Lower repair costs and faster camp gizmo interactions.', live: false },
        { kind: 'profession', name: 'Brass-Spark Tinker', summary: '+10% bonus skill gain in Engineering and Jewelcutting.', live: false },
      ],
      archetypes: ['Warrior', 'Ranger', 'Mage', 'Rogue', 'Warlock'],
      signatureMount: {
        name: 'Brassboiler Strider',
        note: 'Two-legged clockwork-and-steam walker vented with twin whistling copper stacks.',
      },
    },
    skinPalette: [
      { id: 'lichen', label: 'Lichen Mist', hex: '#b8c4b2' },
      { id: 'pewter', label: 'Pewter Sage', hex: '#9fb09b' },
      { id: 'dust', label: 'Dusty Moss', hex: '#8ea389' },
      { id: 'seafoam', label: 'Seafoam Ash', hex: '#8eab9f' },
      { id: 'bog', label: 'Bog Grey', hex: '#7b8f79' },
      { id: 'slateolive', label: 'Slate Olive', hex: '#7c8a6d' },
      { id: 'murk', label: 'Murky Jade', hex: '#647a6b' },
      { id: 'stone', label: 'Cavern Moss', hex: '#5c6b5a' },
    ],
  },
  fae: {
    id: 'fae',
    name: 'Fae',
    team: 'dawnsworn',
    counterpart: 'dark_fae',
    description: 'Luminous glade spirits gifted with shimmering butterfly wings.',
    heightScale: 0.88,
    widthScale: 0.8,
    depthScale: 0.82,
    headScale: 1.06,
    extraParts: ['faeEars', 'faeWings'],
    bonus: { stat: 'maxMp', percent: 5, label: '+5% Max Mana' },
    racialAbilityId: 'gossamer_flit',
    profile: {
      heightRange: '4\'10" – 5\'7"',
      heightMinFt: 4.83,
      heightMaxFt: 5.58,
      silhouetteNote: 'Slight, luminous glade frame with delicate ears and twin fluttering butterfly wings.',
      customizationCategories: ['Glade Hue', 'Wing Vein Pattern', 'Ear Frills', 'Petal Hair Style', 'Body Build'],
      culture: 'Joyful dew-glade keepers who trade in seasonal songs, pollen-lanterns, and spoken promises.',
      startingCamp: 'Meadow Camp',
      startingCampId: 'meadow_camp',
      plannedCapital: 'Sunbell Hollow',
      passives: [
        { kind: 'combat', name: 'Sunpetal Wellspring', summary: '+5% Max Mana.', live: true },
        { kind: 'utility', name: 'Thistledown Glide', summary: 'Reduced fall damage when leaping from cliffs and ridges.', live: false },
        { kind: 'profession', name: 'Pollen-Keeper', summary: '+10% faster Herbalism gathering with bonus blossoms.', live: false },
      ],
      archetypes: ['Cleric', 'Ranger', 'Mage', 'Shaman', 'Paladin'],
      signatureMount: {
        name: 'Sunwing Monarch-Moth',
        note: 'Low-hovering giant glade butterfly with amber stained-glass wings and silk reins.',
      },
    },
    skinPalette: [
      { id: 'dewdrop', label: 'Dewdrop Pearl', hex: '#f7f3ff' },
      { id: 'blossom', label: 'Spring Blossom', hex: '#fce2ec' },
      { id: 'sunpetal', label: 'Sunpetal Cream', hex: '#fff0d9' },
      { id: 'mintglow', label: 'Glade Mint', hex: '#dff7ea' },
      { id: 'skywisp', label: 'Sky Wisp', hex: '#dff1fc' },
      { id: 'honeydusk', label: 'Honey Glow', hex: '#f5dec4' },
      { id: 'lilacmist', label: 'Lilac Mist', hex: '#ece0f8' },
      { id: 'meadowpeach', label: 'Meadow Peach', hex: '#f8d3c2' },
    ],
  },
  dark_fae: {
    id: 'dark_fae',
    name: 'Dark Fae',
    team: 'duskborn',
    counterpart: 'fae',
    description: 'Elusive twilight sprites with jagged moth wings and briar magic.',
    heightScale: 0.88,
    widthScale: 0.8,
    depthScale: 0.82,
    headScale: 1.06,
    extraParts: ['faeEars', 'darkFaeWings'],
    bonus: { stat: 'maxMp', percent: 5, label: '+5% Max Mana' },
    racialAbilityId: 'mothdust_shift',
    profile: {
      heightRange: '4\'10" – 5\'7"',
      heightMinFt: 4.83,
      heightMaxFt: 5.58,
      silhouetteNote: 'Elusive twilight sprite frame with tapered ears and jagged violet moth wings.',
      customizationCategories: ['Dusk Hue', 'Jagged Wing Trim', 'Antlered Ear Pins', 'Hair Style', 'Body Build'],
      culture: 'Wry bramble-courts that enforce crooked bargains, guard moon-bogs, and mock sunlit etiquette.',
      startingCamp: 'Cinder Camp',
      startingCampId: 'cinder_camp',
      plannedCapital: 'Thornveil',
      passives: [
        { kind: 'combat', name: 'Briar-Sap Reserve', summary: '+5% Max Mana.', live: true },
        { kind: 'utility', name: 'Dusk-Flutter', summary: 'Reduced fall damage and softer landings in shadowed zones.', live: false },
        { kind: 'profession', name: 'Spore-Harvester', summary: '+10% bonus yield gathering fungi, moss, and roots.', live: false },
      ],
      archetypes: ['Cleric', 'Ranger', 'Warlock', 'Rogue', 'Mage'],
      signatureMount: {
        name: 'Nightwing Briar-Moth',
        note: 'Giant dusky atlas moth with tattered violet-veined wings hovering over mire pools.',
      },
    },
    skinPalette: [
      { id: 'moonash', label: 'Moon Ash', hex: '#c8bfd4' },
      { id: 'duskrose', label: 'Dusk Rose', hex: '#b892a8' },
      { id: 'nightlilac', label: 'Night Lilac', hex: '#9680b0' },
      { id: 'thornviolet', label: 'Thorn Violet', hex: '#7a6296' },
      { id: 'plumshade', label: 'Plum Shade', hex: '#614a75' },
      { id: 'stormteal', label: 'Storm Teal', hex: '#6d8794' },
      { id: 'cindersmoke', label: 'Cinder Smoke', hex: '#756b73' },
      { id: 'velvetdusk', label: 'Velvet Dusk', hex: '#4e425e' },
    ],
  },
  halfling: {
    id: 'halfling',
    name: 'Halfling',
    team: 'dawnsworn',
    counterpart: 'goblin',
    description: 'Nimble, stout-hearted hearthfolk quick on their feet.',
    heightScale: 0.68,
    widthScale: 0.96,
    depthScale: 0.96,
    headScale: 1.24,
    extraParts: ['halflingEars', 'rosyCheeks'],
    bonus: { stat: 'damageReduction', percent: 5, label: '5% Less Damage Taken' },
    racialAbilityId: 'hearthstep_slip',
    profile: {
      heightRange: '4\'0" – 4\'6"',
      heightMinFt: 4.0,
      heightMaxFt: 4.5,
      silhouetteNote: 'Small, nimble, round-cheeked hearthfolk with slightly pointed ears and quick footing.',
      customizationCategories: ['Skin Tone', 'Rosy Cheek Tint', 'Curly Hair Style', 'Hair Color', 'Body Build'],
      culture: 'Cheerful river-bend farmers, caravan cooks, and quick-handed burrow-wardens fierce when cornered.',
      startingCamp: 'Meadow Camp',
      startingCampId: 'meadow_camp',
      plannedCapital: 'Kettlebrook',
      passives: [
        { kind: 'combat', name: 'Small Target, Stout Heart', summary: '5% Less Damage Taken.', live: true },
        { kind: 'utility', name: 'Hearthside Stamina', summary: '+20% longer duration on camp food and hearth rest buffs.', live: false },
        { kind: 'profession', name: 'Kettle-Master', summary: '+10% bonus skill gain in Cooking and Fishing.', live: false },
      ],
      archetypes: ['Ranger', 'Warrior', 'Cleric', 'Rogue', 'Paladin'],
      signatureMount: {
        name: 'Pebblebrook Crest-Hound',
        note: 'Woolly, floppy-eared herding mastiff wearing woven saddle-panniers and a brass bell.',
      },
    },
    skinPalette: [
      { id: 'buttercream', label: 'Buttercream', hex: '#fde4cc' },
      { id: 'apricot', label: 'Apricot Fair', hex: '#f6cba6' },
      { id: 'clovertan', label: 'Clover Tan', hex: '#e8b688' },
      { id: 'oatmeal', label: 'Warm Oat', hex: '#dfb086' },
      { id: 'hazelnut', label: 'Hazelnut', hex: '#c98f5f' },
      { id: 'cinnamon', label: 'Cinnamon', hex: '#b3774c' },
      { id: 'acorn', label: 'Acorn Brown', hex: '#945e3a' },
      { id: 'chestnutwarm', label: 'Deep Hearth', hex: '#73462c' },
    ],
  },
  goblin: {
    id: 'goblin',
    name: 'Goblin',
    team: 'duskborn',
    counterpart: 'halfling',
    description: 'Scrappy cavern raiders with sweeping ears and sly grins.',
    heightScale: 0.68,
    widthScale: 0.88,
    depthScale: 0.88,
    headScale: 1.26,
    extraParts: ['goblinEars', 'goblinFeatures'],
    bonus: { stat: 'damageReduction', percent: 5, label: '5% Less Damage Taken' },
    racialAbilityId: 'scramble_and_scatter',
    profile: {
      heightRange: '4\'0" – 4\'6"',
      heightMinFt: 4.0,
      heightMaxFt: 4.5,
      silhouetteNote: 'Scrappy, wiry raider build with sweeping horizontal ears, hooked nose, and sly grin.',
      customizationCategories: ['Moss-Hide Tone', 'Ear Notch & Rings', 'Hair Style', 'Nose & Grin Paint', 'Body Build'],
      culture: 'Shrewd canyon scavengers, bargain-brokers, and rope-bridge raiders who turn salvage into profit.',
      startingCamp: 'Cinder Camp',
      startingCampId: 'cinder_camp',
      plannedCapital: 'Rattlecrag',
      passives: [
        { kind: 'combat', name: 'Duck & Weave', summary: '5% Less Damage Taken.', live: true },
        { kind: 'utility', name: 'Sly Appraiser', summary: '+5% extra gold when selling salvage to camp merchants.', live: false },
        { kind: 'profession', name: 'Scrap-Sifter', summary: '+10% bonus components salvaged when breaking down gear.', live: false },
      ],
      archetypes: ['Rogue', 'Ranger', 'Warrior', 'Warlock', 'Shaman'],
      signatureMount: {
        name: 'Crag-Runner Rock-Hyena',
        note: 'Wiry, grin-jawed canyon scavenger-hound rigged with rope harnesses and brass lanterns.',
      },
    },
    skinPalette: [
      { id: 'chartreuse', label: 'Moss Lime', hex: '#a5c46a' },
      { id: 'sprout', label: 'Wild Sprout', hex: '#8bb856' },
      { id: 'lichenbright', label: 'Bog Lime', hex: '#7ea84d' },
      { id: 'goblingreen', label: 'Briar Green', hex: '#659442' },
      { id: 'ochremoss', label: 'Ochre Moss', hex: '#9ea656' },
      { id: 'cavesage', label: 'Cave Sage', hex: '#73875e' },
      { id: 'swampolive', label: 'Swamp Olive', hex: '#5b733e' },
      { id: 'rustash', label: 'Dust Ochre', hex: '#8c7d56' },
    ],
  },
  felin: {
    id: 'felin',
    name: 'Felin',
    team: 'dawnsworn',
    counterpart: 'werewolf',
    description: 'Lithely muscled feline kin whose keen eyes and silent tread guard sunlit sanctums.',
    heightScale: 1.03,
    widthScale: 0.90,
    depthScale: 0.89,
    headScale: 1.04,
    extraParts: ['catEars', 'catTail'],
    bonus: { stat: 'damageReduction', percent: 5, label: '5% Less Damage Taken' },
    racialAbilityId: 'feline_grace',
    profile: {
      heightRange: '5\'2\" – 6\'1\"',
      heightMinFt: 5.17,
      heightMaxFt: 6.08,
      silhouetteNote: 'Sleek feline frame with perked triangular ears, whiskered muzzle, and long ringed tail.',
      customizationCategories: ['Fur Pattern', 'Ear Tufts & Piercings', 'Tail Rings', 'Eye Hue', 'Body Build'],
      culture: 'Sun-temple prowlers and glade-pathfinders who prize poise, keen hearing, and oathbound courtesy.',
      startingCamp: 'Meadow Camp',
      startingCampId: 'meadow_camp',
      plannedCapital: 'Pridehall Spires',
      passives: [
        { kind: 'combat', name: 'Nine-Lives Reflex', summary: '5% Less Damage Taken.', live: true },
        { kind: 'utility', name: 'Soft Paws', summary: 'Greatly reduced fall damage and silent landings.', live: false },
        { kind: 'profession', name: 'Skintracker', summary: '+10% bonus yield Skinning and Herbalism from soft-paw harvest.', live: false },
      ],
      archetypes: ['Ranger', 'Rogue', 'Druid', 'Warrior', 'Cleric'],
      signatureMount: {
        name: 'Sunmane Pard',
        note: 'Tawny spotted riding leopard draped in dawnsworn teal saddle-cloth and brass bells.',
      },
    },
    skinPalette: [
      { id: 'cream', label: 'Alabaster Fur', hex: '#f6ebd8' },
      { id: 'sand', label: 'Dune Sand', hex: '#d9bf94' },
      { id: 'ginger', label: 'Ginger Tabby', hex: '#d98f3a' },
      { id: 'cinnamon', label: 'Cinnamon', hex: '#b66a2a' },
      { id: 'smoke', label: 'Ashen Smoke', hex: '#9c9fa6' },
      { id: 'slatecat', label: 'Slate Grey', hex: '#787e89' },
      { id: 'charcoalcat', label: 'Midnight', hex: '#4b4e54' },
      { id: 'tortoise', label: 'Tortoiseshell', hex: '#6e4f2f' },
    ],
  },
  werewolf: {
    id: 'werewolf',
    name: 'Werewolf',
    team: 'duskborn',
    counterpart: 'felin',
    description: 'Moon-hunted wolfblood stalkers whose howl chills marrow and rangers the mire.',
    heightScale: 1.12,
    widthScale: 1.18,
    depthScale: 1.12,
    headScale: 1.06,
    extraParts: ['wolfEars', 'wolfSnout', 'wolfTail'],
    bonus: { stat: 'damageReduction', percent: 5, label: '5% Less Damage Taken' },
    racialAbilityId: 'lunar_hunt',
    profile: {
      heightRange: '6\'4\" – 7\'6\"',
      heightMinFt: 6.33,
      heightMaxFt: 7.5,
      silhouetteNote: 'Hulking lupine frame with heavy muzzle, ridge-spined ears, and thick brush tail.',
      customizationCategories: ['Pelt Tone', 'Muzzle & Fang', 'Ear Rips & Chains', 'Tail Brush', 'Body Build'],
      culture: 'Ash-wastes pack-runner whose hunts, loyalty rites, and night-long howls enforce brutal kinship.',
      startingCamp: 'Cinder Camp',
      startingCampId: 'cinder_camp',
      plannedCapital: 'Fanghollow',
      passives: [
        { kind: 'combat', name: 'Lupine Hide', summary: '5% Less Damage Taken.', live: true },
        { kind: 'utility', name: 'Night Scent', summary: '+8% move speed outdoors at night while tracking prey.', live: false },
        { kind: 'profession', name: 'Beast Lore', summary: '+10% bonus components from beasts and tracking hunts.', live: false },
      ],
      archetypes: ['Warrior', 'Rogue', 'Ranger', 'Druid', 'Warlock'],
      signatureMount: {
        name: 'Ashen Direwolf',
        note: 'Scar-coated coal-grey dire wolf with spiked leather harness and lantern teeth.',
      },
    },
    skinPalette: [
      { id: 'ashfur', label: 'Ash Fur', hex: '#9da1a6' },
      { id: 'stonewolf', label: 'Stone Grey', hex: '#7e8190' },
      { id: 'shadowwolf', label: 'Shadow Charcoal', hex: '#545760' },
      { id: 'brownwolf', label: 'Timber Brown', hex: '#8b6b45' },
      { id: 'auburnwolf', label: 'Russet', hex: '#9e5d32' },
      { id: 'ebony', label: 'Ebony', hex: '#3e4046' },
      { id: 'frostwolf', label: 'Frost Pelt', hex: '#d6d9e0' },
      { id: 'bloodwolf', label: 'Sable', hex: '#6b4a3e' },
    ],
  },
};

export const DEFAULT_RACE_ID = 'human';
export const RACE_IDS = Object.keys(RACES);

// Side-by-side mirrored pairs: [Dawnsworn raceId, Duskborn raceId]
export const RACE_PAIRS = [
  ['human', 'orc'],
  ['elf', 'dark_elf'],
  ['dwarf', 'gnome'],
  ['fae', 'dark_fae'],
  ['halfling', 'goblin'],
  ['felin', 'werewolf'],
];

// ---------- Data-Driven Playable Classes ----------
// Shared classes omit `team` (playable by both teams).
// Team-exclusive mirrored counterparts set `team` and `counterpart` pointing to each other.
// Currently active: 3 shared Step 1 classes (Warrior, Ranger, Cleric) + 2 team-exclusive
// counterparts (Templar ↔ Reaver). Step 2 adds Paladin, Rogue, Mage, Shaman, and Warlock
// as shared pure-data entries without changing team filtering.

// ---------- Original Role-Specific Class Resources (Builders & Spenders) ----------
// Wire protocol keeps `mp` / `maxMp` fields for backward compatibility; each class
// defines its own resource display name, refill/decay curve, hit-gain, and color.
// Every resource name is a generic English or classical fantasy word (zero franchise terms).

export const RESOURCES = {
  grit: {
    id: 'grit',
    name: 'Grit',
    short: 'Grit',
    description: 'Built through melee strikes and absorbing hits; decays out of combat.',
    startsFull: false,
    scalesWithLevel: false,
    regenInCombat: 0,
    regenOoc: -5,
    gainOnHitTaken: 6,
    segments: 4,
    color: '#d97736',
    colorLight: '#f6a868',
  },
  vigor: {
    id: 'vigor',
    name: 'Vigor',
    short: 'Vigor',
    description: 'Steadily replenishing physical pool boosted by fast builder shots.',
    startsFull: true,
    scalesWithLevel: false,
    regenInCombat: 8.5,
    regenOoc: 16,
    gainOnHitTaken: 0,
    segments: 4,
    color: '#2eb886',
    colorLight: '#6ee7b7',
  },
  mana: {
    id: 'mana',
    name: 'Mana',
    short: 'MP',
    description: 'Deep spellcasting pool for deliberate heals, wards, and triage saves.',
    startsFull: true,
    scalesWithLevel: true,
    regenInCombat: 5.5,
    regenOoc: 13,
    gainOnHitTaken: 0,
    segments: 0,
    color: '#3490e6',
    colorLight: '#7ac2ff',
  },
  radiance: {
    id: 'radiance',
    name: 'Radiance',
    short: 'Rad',
    description: 'Solar momentum built with two-handed strikes and spent on sweeping finishers.',
    startsFull: false,
    scalesWithLevel: false,
    regenInCombat: 0,
    regenOoc: -4,
    gainOnHitTaken: 2,
    segments: 5,
    color: '#d9a420',
    colorLight: '#fde68a',
  },
  dread: {
    id: 'dread',
    name: 'Dread',
    short: 'Dread',
    description: 'Grim momentum built with two-handed strikes and spent on sweeping finishers.',
    startsFull: false,
    scalesWithLevel: false,
    regenInCombat: 0,
    regenOoc: -4,
    gainOnHitTaken: 2,
    segments: 5,
    color: '#c43344',
    colorLight: '#f27885',
  },
  flux: {
    id: 'flux',
    name: 'Flux',
    short: 'Flux',
    description: 'Channelled frost and starlight charge replenished by bolts and spent on high-burst surges.',
    startsFull: true,
    scalesWithLevel: true,
    regenInCombat: 7.0,
    regenOoc: 15,
    gainOnHitTaken: 0,
    segments: 4,
    color: '#38bdf8',
    colorLight: '#bae6fd',
  },
  gloom: {
    id: 'gloom',
    name: 'Gloom',
    short: 'Gloom',
    description: 'Shadowy pact reserve restored by bolts and interrupts, spent on creeping curses and drains.',
    startsFull: true,
    scalesWithLevel: true,
    regenInCombat: 6.5,
    regenOoc: 14,
    gainOnHitTaken: 0,
    segments: 5,
    color: '#9333ea',
    colorLight: '#d8b4fe',
  },
  harmony: {
    id: 'harmony',
    name: 'Harmony',
    short: 'Harm',
    description: 'Verdant balance built with wrath and growth, spent on blooms, roots, and shapeshift gifts.',
    startsFull: true,
    scalesWithLevel: true,
    regenInCombat: 6.0,
    regenOoc: 14,
    gainOnHitTaken: 0,
    segments: 4,
    color: '#3a9a5e',
    colorLight: '#86f0aa',
  },
  cunning: {
    id: 'cunning',
    name: 'Cunning',
    short: 'Cun',
    description: 'Trickster momentum built with quick strikes and spent on brutal finishers and evasive tricks.',
    startsFull: false,
    scalesWithLevel: false,
    regenInCombat: 0,
    regenOoc: -6,
    gainOnHitTaken: 2,
    segments: 5,
    color: '#d1a43c',
    colorLight: '#f6d56b',
  },
  chi: {
    id: 'chi',
    name: 'Chi',
    short: 'Chi',
    description: 'Inner focus built with disciplined palm strikes and flowing stances, spent on flurries, wards, and transcendent surges.',
    startsFull: false,
    scalesWithLevel: false,
    regenInCombat: 0,
    regenOoc: -4,
    gainOnHitTaken: 2,
    segments: 5,
    color: '#2dd4bf',
    colorLight: '#99f6e4',
  },
};

export const DEFAULT_CLASS_ID = 'warrior';

export const CLASSES = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    role: 'Tank · Melee',
    accent: '#d98a3c',
    resource: 'grit',
    hasRearBonus: false,
    description: 'Armored frontliner who builds Grit through steel and incoming blows to weave Iron Brace and hold the line.',
    baseStats: {
      maxHp: 220,
      maxMp: 100,
    },
    weapon: 'sword_shield',
    weaponLabel: 'Sword & Shield',
    abilities: ['heavy_slash', 'goading_shout', 'bull_rush', 'iron_brace', 'pommel_strike', 'stand_firm'],
  },
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    role: 'Damage · Ranged',
    accent: '#4db86b',
    resource: 'vigor',
    hasRearBonus: false,
    description: 'Sharp-eyed archer who builds Vigor with Quick Shot, plants their feet for heavy draws, and snaps enemy casts.',
    baseStats: {
      maxHp: 145,
      maxMp: 100,
    },
    weapon: 'bow',
    weaponLabel: 'Bow',
    abilities: ['quick_shot', 'full_draw', 'hobble_shot', 'arrow_rain', 'muzzle_shot', 'gale_quiver'],
  },
  cleric: {
    id: 'cleric',
    name: 'Cleric',
    role: 'Healer · Ranged',
    accent: '#f0c954',
    resource: 'mana',
    hasRearBonus: false,
    description: 'Devout mender who juggles slow-ticking regeneration, deliberate cast heals, emergency saves, and cleansing.',
    baseStats: {
      maxHp: 155,
      maxMp: 170,
    },
    weapon: 'mace',
    weaponLabel: 'Mace',
    abilities: ['gleam', 'mend', 'lingering_grace', 'chorus_of_light', 'purify', 'lantern_hymn'],
  },
  wizard: {
    id: 'wizard',
    name: 'Wizard',
    role: 'Damage · Ranged',
    accent: '#56b4ff',
    resource: 'flux',
    hasRearBonus: false,
    description: 'Nimble frost-and-starlight caster who channels Flux into shattering bursts, rooting ice rings, and rapid Phase Steps.',
    baseStats: {
      maxHp: 135,
      maxMp: 160,
    },
    weapon: 'wizard_staff',
    weaponLabel: 'Crystal Staff',
    abilities: ['frost_shard', 'starburst', 'rime_ring', 'forked_bolt', 'phase_step', 'prism_focus'],
  },
  warlock: {
    id: 'warlock',
    name: 'Warlock',
    role: 'Damage · Ranged',
    accent: '#a855f7',
    resource: 'gloom',
    hasRearBonus: false,
    description: 'Resilient hex-caster who weaves Gloom into ticking curses, life-siphoning drains, cast locks, and explosive Ruin Orbs.',
    baseStats: {
      maxHp: 150,
      maxMp: 150,
    },
    weapon: 'warlock_staff',
    weaponLabel: 'Hexbone Rod',
    abilities: ['dusk_bolt', 'blight_curse', 'life_tether', 'ruin_orb', 'hush_curse', 'eclipse_pact'],
  },
  templar: {
    id: 'templar',
    name: 'Templar',
    team: 'dawnsworn',
    counterpart: 'reaver',
    role: 'Damage · Melee',
    accent: '#f7de8a',
    resource: 'radiance',
    hasRearBonus: true,
    description: 'Dawnsworn greatsword champion who builds Radiance, flanks behind foes for bonus damage, and cleaves in golden steel.',
    baseStats: {
      maxHp: 185,
      maxMp: 100,
    },
    weapon: 'greatsword',
    weaponLabel: 'Two-Handed Greatsword',
    abilities: ['sunsteel_cut', 'halo_sweep', 'fetter_of_light', 'righteous_stride', 'solar_rebuke', 'crest_of_dawn'],
  },
  reaver: {
    id: 'reaver',
    name: 'Reaver',
    team: 'duskborn',
    counterpart: 'templar',
    role: 'Damage · Melee',
    accent: '#e04854',
    resource: 'dread',
    hasRearBonus: true,
    description: 'Duskborn war scythe executioner who builds Dread, flanks behind foes for bonus damage, and reaps in crimson ash.',
    baseStats: {
      maxHp: 185,
      maxMp: 100,
    },
    weapon: 'war_scythe',
    weaponLabel: 'Two-Handed War Scythe',
    abilities: ['grim_slash', 'ashen_sweep', 'mire_shackle', 'dread_stride', 'ash_rebuke', 'mantle_of_ash'],
  },
  druid: {
    id: 'druid',
    name: 'Druid',
    role: 'Hybrid · Versatile',
    accent: '#4aa85a',
    resource: 'harmony',
    hasRearBonus: false,
    description: 'Verdant shapeshifter who weaves Harmony into thorn wrath, blooming hots, rooting growth, bear hide, and wild swarms — at home healing, tanking, or dealing.',
    baseStats: {
      maxHp: 165,
      maxMp: 150,
    },
    weapon: 'druid_staff',
    weaponLabel: 'Living Branch',
    abilities: ['thorn_wrath', 'rejuvenating_bloom', 'entangling_roots', 'bear_embrace', 'verdant_swarm', 'heart_of_the_grove'],
  },
  rogue: {
    id: 'rogue',
    name: 'Rogue',
    role: 'Damage · Melee',
    accent: '#c9a84c',
    resource: 'cunning',
    hasRearBonus: true,
    description: 'Elusive trickster who builds Cunning with quick strikes, bleeds foes, vanishes in shadows, and lands brutal finishers from behind.',
    baseStats: {
      maxHp: 160,
      maxMp: 100,
    },
    weapon: 'daggers',
    weaponLabel: 'Twin Daggers',
    abilities: ['sinister_strike', 'eviscerate', 'garrote', 'shadow_step', 'kidney_shot', 'cloak_of_shadows'],
  },
  monk: {
    id: 'monk',
    name: 'Monk',
    team: 'dawnsworn',
    role: 'Damage · Melee',
    accent: '#2dd4bf',
    resource: 'chi',
    hasRearBonus: true,
    description: 'Dawnsworn martial artist who builds Chi through palm strikes and stance flow, flanking foes to unleash whirling flurries, stone wards, and transcendent serenity.',
    baseStats: {
      maxHp: 175,
      maxMp: 100,
    },
    weapon: 'monk_staff',
    weaponLabel: 'Monk Staff',
    abilities: ['palm_strike', 'whirling_kick', 'paralyzing_palm', 'stone_stance', 'wind_rebuke', 'serenity'],
  },
};

export const CLASS_IDS = Object.keys(CLASSES);

/**
 * Data-driven ability definitions executed by the server's generic effect engine.
 *
 * targeting modes:
 * - 'enemy'        : requires a living hostile target (monster or opposite-team player) in range
 * - 'ally_or_self' : heals/buffs targeted same-team player if in range, otherwise casts on self
 * - 'self'         : instant self or self-centered area ability (no target required)
 *
 * effect types supported by server/effects.js:
 * - damage       (single, area_enemies, chain via maxTargets, execute, lifesteal)
 * - heal         (ally_or_self, area_allies_self, self)
 * - restore_mana (amount and/or percentMax of max resource)
 * - cleanse      (removes matching timed effects: 'root' | 'slow' | 'dot' | 'stun' | 'cast_lock' | 'debuff'; optional healOnCleanse)
 * - interrupt    (cancels target's active spellcast, applies `cast_lock` debuff, optional bonusResource to caster)
 * - dot          (damage over time; optional onTickProc)
 * - hot          (heal over time; optional onTickProc)
 * - modifier     (damageDealt | damageTaken | healingDone | moveSpeed | haste multiplier)
 * - stun         (cannot move or use abilities; cancels active casts)
 * - root         (cannot move)
 * - taunt        (forces monsters to attack caster)
 * - move         (dash_to_target | blink_forward)
 *
 * Rhythm fields:
 * - offGcd        : true to bypass and avoid triggering the ~1.5s Global Cooldown
 * - castTime      : seconds to stand still before firing (cancelled by moving/jumping)
 * - resourceGain  : flat class resource generated on completion
 * - procs         : [{ id, label, banner, chance, duration, grantsAbilityIds, freeCost, instantCast, resetCooldown, damageMult, healMult, color }]
 * - rearBonus     : (on damage effect) multiplier when attacking from inside the target's 120° rear arc
 */
export const ABILITIES = {
  // --- Warrior (Tank · Grit 0–100) ---
  heavy_slash: {
    id: 'heavy_slash',
    name: 'Heavy Slash',
    slotTag: 'Builder',
    description: 'Fast melee strike dealing 22 damage and generating +24 Grit. 30% chance to trigger Stalwart Surge (free, reset, +45% dmg Bull Rush).',
    rangeType: 'melee',
    range: 3.6,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 24,
    cooldown: 1.5,
    color: '#f2b866',
    vfx: { kind: 'melee_slash', color: '#f6c87a' },
    effects: [{ type: 'damage', target: 'enemy', amount: 22 }],
    procs: [
      {
        id: 'stalwart_surge',
        label: 'Stalwart Surge',
        banner: 'Free +45% Bull Rush!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['bull_rush'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        damageMult: 1.45,
        color: '#ffbe5c',
      },
    ],
  },
  goading_shout: {
    id: 'goading_shout',
    name: 'Goading Shout',
    slotTag: 'Taunt',
    description: 'Bellow at nearby enemies within 9m, dealing 12 shockwave damage and forcing monsters to attack you for 5 seconds.',
    rangeType: 'self',
    range: 0,
    radius: 9.0,
    targeting: 'self',
    manaCost: 20,
    cooldown: 8.0,
    color: '#e86a42',
    vfx: { kind: 'shout_ring', color: '#ff7e4f', radius: 9.0 },
    effects: [
      { type: 'damage', target: 'area_enemies_self', radius: 9.0, amount: 12 },
      {
        type: 'taunt',
        id: 'taunted',
        label: 'Taunted',
        category: 'debuff',
        target: 'area_monsters_self',
        radius: 9.0,
        duration: 5.0,
        color: '#ff7e4f',
      },
    ],
  },
  bull_rush: {
    id: 'bull_rush',
    name: 'Bull Rush',
    slotTag: 'Spender',
    description: 'Dash rapidly to a target up to 15m away, slamming it for 28 damage and stunning it for 1.5s (breaks casts). Empowered by Stalwart Surge.',
    rangeType: 'ranged',
    range: 15.0,
    targeting: 'enemy',
    manaCost: 30,
    cooldown: 10.0,
    color: '#f0943a',
    vfx: { kind: 'dash_trail', color: '#ffae4d' },
    effects: [
      { type: 'move', mode: 'dash_to_target', stopDistance: 1.9 },
      { type: 'damage', target: 'enemy', amount: 28 },
      {
        type: 'stun',
        id: 'stunned',
        label: 'Stunned',
        category: 'debuff',
        target: 'enemy',
        duration: 1.5,
        color: '#ffd166',
      },
    ],
  },
  iron_brace: {
    id: 'iron_brace',
    name: 'Iron Brace',
    slotTag: 'Mitigation',
    offGcd: true,
    description: 'Off-GCD active mitigation: raise your shield to take 35% less damage for 4s and recover 14 health.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 25,
    cooldown: 6.0,
    color: '#78ccff',
    vfx: { kind: 'self_buff', color: '#78ccff', accentColor: '#d98a3c' },
    effects: [
      {
        type: 'modifier',
        id: 'iron_brace',
        label: 'Iron Brace -35%',
        category: 'buff',
        target: 'self',
        stat: 'damageTaken',
        multiplier: 0.65,
        duration: 4.0,
        color: '#78ccff',
      },
      { type: 'heal', target: 'self', amount: 14 },
    ],
  },
  pommel_strike: {
    id: 'pommel_strike',
    name: 'Pommel Strike',
    slotTag: 'Interrupt',
    offGcd: true,
    isInterrupt: true,
    description: 'Off-GCD interrupt: jab for 10 damage, breaking the target\'s active spellcast and locking casts for 4s (+15 Grit on interrupt).',
    rangeType: 'melee',
    range: 4.0,
    targeting: 'enemy',
    manaCost: 0,
    cooldown: 12.0,
    color: '#5ce1e6',
    vfx: { kind: 'melee_slash', color: '#67e8f9', accentColor: '#f6c87a' },
    effects: [
      { type: 'damage', target: 'enemy', amount: 10 },
      {
        type: 'interrupt',
        target: 'enemy',
        lockDuration: 4.0,
        bonusResource: 15,
        label: 'Cast Locked',
        color: '#67e8f9',
      },
    ],
  },
  stand_firm: {
    id: 'stand_firm',
    name: 'Stand Firm',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): gain +30 Grit, take 50% less damage, deal 25% more damage, and gain 20% haste for 10s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    resourceGain: 30,
    cooldown: 75.0,
    color: '#6ec4ff',
    vfx: { kind: 'self_buff', color: '#6ec4ff', accentColor: '#ffd166' },
    effects: [
      {
        type: 'modifier',
        id: 'stand_firm',
        label: 'Stand Firm -50%',
        category: 'buff',
        target: 'self',
        stat: 'damageTaken',
        multiplier: 0.5,
        duration: 10.0,
        color: '#78ccff',
      },
      {
        type: 'modifier',
        id: 'stand_firm_dmg',
        label: 'Vanguard +25% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.25,
        duration: 10.0,
        color: '#ffbe5c',
      },
      {
        type: 'modifier',
        id: 'stand_firm_haste',
        label: 'Haste +20%',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.2,
        duration: 10.0,
        color: '#fde68a',
      },
    ],
  },

  // --- Ranger (Damage · Ranged · Vigor 0–100) ---
  quick_shot: {
    id: 'quick_shot',
    name: 'Quick Shot',
    slotTag: 'Builder',
    description: 'Instant ranged arrow dealing 20 damage and restoring +18 Vigor. 30% chance to proc Keen Sight (free, instant, +25% dmg Full Draw).',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 18,
    cooldown: 1.5,
    color: '#86e08f',
    vfx: { kind: 'projectile', shape: 'arrow', color: '#d8f3c6', speed: 46 },
    effects: [{ type: 'damage', target: 'enemy', amount: 20 }],
    procs: [
      {
        id: 'keen_sight',
        label: 'Keen Sight',
        banner: 'Instant Free +25% Full Draw!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['full_draw'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        damageMult: 1.25,
        color: '#6ee7b7',
      },
    ],
  },
  full_draw: {
    id: 'full_draw',
    name: 'Full Draw',
    slotTag: 'Cast Spender',
    castTime: 1.5,
    description: '1.5s cast (cancelled if you move): draw a heavy piercing arrow for 52 damage. Instant & free when Keen Sight procs.',
    rangeType: 'ranged',
    range: 24.0,
    targeting: 'enemy',
    manaCost: 35,
    cooldown: 5.5,
    color: '#34d399',
    vfx: { kind: 'projectile', shape: 'heavy_arrow', color: '#4ade80', accentColor: '#bef264', speed: 54 },
    effects: [{ type: 'damage', target: 'enemy', amount: 52 }],
  },
  hobble_shot: {
    id: 'hobble_shot',
    name: 'Hobble Shot',
    slotTag: 'Control',
    description: 'Instant shot dealing 16 damage and slowing the target by 50% for 4 seconds.',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'enemy',
    manaCost: 20,
    cooldown: 8.0,
    color: '#5ec9d6',
    vfx: { kind: 'projectile', shape: 'arrow', color: '#67e8f9', speed: 42 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 16 },
      {
        type: 'modifier',
        id: 'hobbled',
        label: 'Slowed 50%',
        category: 'debuff',
        target: 'enemy',
        stat: 'moveSpeed',
        multiplier: 0.5,
        duration: 4.0,
        color: '#67e8f9',
      },
    ],
  },
  arrow_rain: {
    id: 'arrow_rain',
    name: 'Arrow Rain',
    slotTag: 'Cast AoE',
    castTime: 1.2,
    description: '1.2s cast (cancelled if you move): volley arrows around your target, dealing 36 damage to every enemy within 6m.',
    rangeType: 'ranged',
    range: 22.0,
    radius: 6.0,
    targeting: 'enemy',
    manaCost: 40,
    cooldown: 10.0,
    color: '#a3e635',
    vfx: { kind: 'arrow_rain', color: '#bef264', radius: 6.0 },
    effects: [{ type: 'damage', target: 'area_enemies_target', radius: 6.0, amount: 36 }],
  },
  muzzle_shot: {
    id: 'muzzle_shot',
    name: 'Muzzle Shot',
    slotTag: 'Interrupt',
    offGcd: true,
    isInterrupt: true,
    description: 'Off-GCD interrupt: snap-fire a blunt arrow for 10 damage, breaking active spellcasts and locking casts for 4s (+15 Vigor on interrupt).',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'enemy',
    manaCost: 0,
    cooldown: 14.0,
    color: '#5ce1e6',
    vfx: { kind: 'projectile', shape: 'arrow', color: '#67e8f9', accentColor: '#4ade80', speed: 60 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 10 },
      {
        type: 'interrupt',
        target: 'enemy',
        lockDuration: 4.0,
        bonusResource: 15,
        label: 'Cast Locked',
        color: '#67e8f9',
      },
    ],
  },
  gale_quiver: {
    id: 'gale_quiver',
    name: 'Gale Quiver',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): restore +35 Vigor and gain +35% haste (faster casts & GCD) and +25% damage dealt for 12s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    resourceGain: 35,
    cooldown: 75.0,
    color: '#6ee7b7',
    vfx: { kind: 'self_buff', color: '#34d399', accentColor: '#bef264' },
    effects: [
      {
        type: 'modifier',
        id: 'gale_quiver_haste',
        label: 'Gale +35% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.35,
        duration: 12.0,
        color: '#6ee7b7',
      },
      {
        type: 'modifier',
        id: 'gale_quiver_dmg',
        label: 'Gale +25% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.25,
        duration: 12.0,
        color: '#bef264',
      },
    ],
  },

  // --- Cleric (Healer · Spellcaster · Mana 0–170) ---
  gleam: {
    id: 'gleam',
    name: 'Gleam',
    slotTag: 'Cast Builder',
    castTime: 1.2,
    description: '1.2s cast bolt dealing 20 damage and restoring +14 Mana. 30% chance to proc Dawn Spark (free, instant, +25% Mend).',
    rangeType: 'ranged',
    range: 20.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 14,
    cooldown: 1.5,
    color: '#fde073',
    vfx: { kind: 'projectile', shape: 'orb', color: '#fef08a', speed: 38 },
    effects: [{ type: 'damage', target: 'enemy', amount: 20 }],
    procs: [
      {
        id: 'dawn_spark',
        label: 'Dawn Spark',
        banner: 'Instant Free +25% Mend!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['mend'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        healMult: 1.25,
        color: '#fde68a',
      },
    ],
  },
  mend: {
    id: 'mend',
    name: 'Mend',
    slotTag: 'Cast Heal',
    castTime: 1.5,
    description: '1.5s cast (cancelled if you move): efficient heal restoring 62 health to an ally or yourself. Instant & free on Dawn Spark.',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'ally_or_self',
    manaCost: 24,
    cooldown: 2.0,
    color: '#4ade80',
    vfx: { kind: 'heal_burst', color: '#6ee7b7' },
    effects: [{ type: 'heal', target: 'ally_or_self', amount: 62 }],
  },
  lingering_grace: {
    id: 'lingering_grace',
    name: 'Lingering Grace',
    slotTag: 'HoT',
    description: 'Instant proactive blessing restoring 70 health over 10s (14 per 2s tick). Each tick has a 20% chance to proc Dawn Spark.',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'ally_or_self',
    manaCost: 20,
    cooldown: 5.0,
    color: '#86efac',
    vfx: { kind: 'self_buff', color: '#a7f3d0' },
    effects: [
      {
        type: 'hot',
        id: 'lingering_grace',
        label: 'Grace HoT',
        category: 'buff',
        target: 'ally_or_self',
        duration: 10.0,
        interval: 2.0,
        tickAmount: 14,
        color: '#6ee7b7',
        onTickProc: {
          id: 'dawn_spark',
          label: 'Dawn Spark',
          banner: 'Instant Free +25% Mend!',
          chance: 0.2,
          duration: 8.0,
          grantsAbilityIds: ['mend'],
          freeCost: true,
          instantCast: true,
          resetCooldown: true,
          healMult: 1.25,
          color: '#fde68a',
        },
      },
    ],
  },
  chorus_of_light: {
    id: 'chorus_of_light',
    name: 'Chorus of Light',
    slotTag: 'Emergency',
    description: 'Fast, expensive emergency save: instantly restores 58 health to you and every teammate within 11m.',
    rangeType: 'self',
    range: 0,
    radius: 11.0,
    targeting: 'self',
    manaCost: 48,
    cooldown: 10.0,
    color: '#fde68a',
    vfx: { kind: 'shout_ring', color: '#fde68a', radius: 11.0 },
    effects: [{ type: 'heal', target: 'area_allies_self', radius: 11.0, amount: 58 }],
  },
  purify: {
    id: 'purify',
    name: 'Purify',
    slotTag: 'Dispel',
    offGcd: true,
    description: 'Off-GCD cleanse: purge harmful debuffs (roots, slows, poisons, stuns, cast locks) from an ally or self (+18 HP if cleansed).',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'ally_or_self',
    manaCost: 16,
    cooldown: 8.0,
    color: '#7dd3fc',
    vfx: { kind: 'heal_burst', color: '#bae6fd' },
    effects: [
      {
        type: 'cleanse',
        target: 'ally_or_self',
        removes: ['root', 'slow', 'dot', 'stun', 'cast_lock', 'debuff'],
        label: 'Purified!',
        healOnCleanse: 18,
      },
    ],
  },
  lantern_hymn: {
    id: 'lantern_hymn',
    name: 'Lantern Hymn',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): restore +50 Mana, +35% healing & damage done, and +30% haste (faster casts & GCD) for 12s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    resourceGain: 50,
    cooldown: 80.0,
    color: '#fef08a',
    vfx: { kind: 'self_buff', color: '#fef08a', accentColor: '#6ee7b7' },
    effects: [
      {
        type: 'modifier',
        id: 'lantern_hymn_heal',
        label: 'Hymn +35% Heal',
        category: 'buff',
        target: 'self',
        stat: 'healingDone',
        multiplier: 1.35,
        duration: 12.0,
        color: '#6ee7b7',
      },
      {
        type: 'modifier',
        id: 'lantern_hymn_dmg',
        label: 'Hymn +35% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.35,
        duration: 12.0,
        color: '#fde68a',
      },
      {
        type: 'modifier',
        id: 'lantern_hymn_haste',
        label: 'Hymn +30% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.3,
        duration: 12.0,
        color: '#bae6fd',
      },
    ],
  },

  // --- Templar (Dawnsworn exclusive — Radiance 0–100 — mirrored with Reaver) ---
  sunsteel_cut: {
    id: 'sunsteel_cut',
    name: 'Sunsteel Cut',
    slotTag: 'Builder',
    description: 'Two-handed greatsword strike for 25 damage (+25% from behind), building +25 Radiance. 30% chance to proc Sunflare (free +35% Halo Sweep).',
    rangeType: 'melee',
    range: 4.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 25,
    cooldown: 1.5,
    color: '#fff2bd',
    vfx: { kind: 'melee_slash', color: '#fff5cc', accentColor: '#f5c84c' },
    effects: [{ type: 'damage', target: 'enemy', amount: 25, rearBonus: 1.25 }],
    procs: [
      {
        id: 'sunflare',
        label: 'Sunflare',
        banner: 'Free +35% Halo Sweep!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['halo_sweep'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        damageMult: 1.35,
        color: '#ffe58f',
      },
    ],
  },
  halo_sweep: {
    id: 'halo_sweep',
    name: 'Halo Sweep',
    slotTag: 'Spender',
    description: 'Carve a radiant arc around you, dealing 38 melee damage (+25% from behind) to every enemy within 4.8m. Empowered by Sunflare.',
    rangeType: 'melee',
    range: 0,
    radius: 4.8,
    targeting: 'self',
    manaCost: 40,
    cooldown: 5.5,
    color: '#ffe58f',
    vfx: { kind: 'melee_sweep', color: '#fff8db', accentColor: '#f5c84c', radius: 4.8 },
    effects: [{ type: 'damage', target: 'area_enemies_self', radius: 4.8, amount: 38, rearBonus: 1.25 }],
  },
  fetter_of_light: {
    id: 'fetter_of_light',
    name: 'Fetter of Light',
    slotTag: 'Control',
    description: 'Cast a binding golden bolt up to 18m away, dealing 20 damage, rooting the target for 3s, and building +20 Radiance.',
    rangeType: 'ranged',
    range: 18.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 20,
    cooldown: 11.0,
    color: '#fff0a8',
    vfx: { kind: 'projectile', shape: 'orb', color: '#fff8d6', accentColor: '#f5c84c', speed: 44 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 20 },
      {
        type: 'root',
        id: 'fetter_of_light',
        label: 'Rooted',
        category: 'debuff',
        target: 'enemy',
        duration: 3.0,
        color: '#ffe88a',
      },
    ],
  },
  righteous_stride: {
    id: 'righteous_stride',
    name: 'Righteous Stride',
    slotTag: 'Spender',
    offGcd: true,
    description: 'Off-GCD surge for 8 seconds: move 30% faster and deal 25% more damage.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 25,
    cooldown: 18.0,
    color: '#ffe994',
    vfx: { kind: 'self_buff', color: '#fff8db', accentColor: '#f5c84c' },
    effects: [
      {
        type: 'modifier',
        id: 'righteous_stride_speed',
        label: 'Stride +30% SPD',
        category: 'buff',
        target: 'self',
        stat: 'moveSpeed',
        multiplier: 1.3,
        duration: 8.0,
        color: '#fff3b8',
      },
      {
        type: 'modifier',
        id: 'righteous_stride_dmg',
        label: 'Stride +25% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.25,
        duration: 8.0,
        color: '#f5c84c',
      },
    ],
  },
  solar_rebuke: {
    id: 'solar_rebuke',
    name: 'Solar Rebuke',
    slotTag: 'Interrupt',
    offGcd: true,
    isInterrupt: true,
    description: 'Off-GCD interrupt: strike for 12 damage, breaking the target\'s active spellcast and locking casts for 4s (+15 Radiance on interrupt).',
    rangeType: 'melee',
    range: 4.5,
    targeting: 'enemy',
    manaCost: 0,
    cooldown: 12.0,
    color: '#5ce1e6',
    vfx: { kind: 'melee_slash', color: '#fff8db', accentColor: '#67e8f9' },
    effects: [
      { type: 'damage', target: 'enemy', amount: 12 },
      {
        type: 'interrupt',
        target: 'enemy',
        lockDuration: 4.0,
        bonusResource: 15,
        label: 'Cast Locked',
        color: '#67e8f9',
      },
    ],
  },
  crest_of_dawn: {
    id: 'crest_of_dawn',
    name: 'Crest of Dawn',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): gain +40 Radiance, +35% damage dealt, and +30% haste (faster GCD) for 12s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    resourceGain: 40,
    cooldown: 75.0,
    color: '#fff2a6',
    vfx: { kind: 'self_buff', color: '#fff8db', accentColor: '#f5c84c' },
    effects: [
      {
        type: 'modifier',
        id: 'crest_of_dawn_dmg',
        label: 'Dawn +35% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.35,
        duration: 12.0,
        color: '#f5c84c',
      },
      {
        type: 'modifier',
        id: 'crest_of_dawn_haste',
        label: 'Dawn +30% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.3,
        duration: 12.0,
        color: '#fff8db',
      },
    ],
  },

  // --- Reaver (Duskborn exclusive — Dread 0–100 — mirrored with Templar) ---
  grim_slash: {
    id: 'grim_slash',
    name: 'Grim Slash',
    slotTag: 'Builder',
    description: 'Two-handed war scythe strike for 25 damage (+25% from behind), building +25 Dread. 30% chance to proc Cinderflare (free +35% Ashen Sweep).',
    rangeType: 'melee',
    range: 4.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 25,
    cooldown: 1.5,
    color: '#d93848',
    vfx: { kind: 'melee_slash', color: '#c92a37', accentColor: '#8d8891' },
    effects: [{ type: 'damage', target: 'enemy', amount: 25, rearBonus: 1.25 }],
    procs: [
      {
        id: 'cinderflare',
        label: 'Cinderflare',
        banner: 'Free +35% Ashen Sweep!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['ashen_sweep'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        damageMult: 1.35,
        color: '#f27885',
      },
    ],
  },
  ashen_sweep: {
    id: 'ashen_sweep',
    name: 'Ashen Sweep',
    slotTag: 'Spender',
    description: 'Reap a wide crimson arc around you, dealing 38 melee damage (+25% from behind) to every enemy within 4.8m. Empowered by Cinderflare.',
    rangeType: 'melee',
    range: 0,
    radius: 4.8,
    targeting: 'self',
    manaCost: 40,
    cooldown: 5.5,
    color: '#c92a37',
    vfx: { kind: 'melee_sweep', color: '#bf2431', accentColor: '#8d8891', radius: 4.8 },
    effects: [{ type: 'damage', target: 'area_enemies_self', radius: 4.8, amount: 38, rearBonus: 1.25 }],
  },
  mire_shackle: {
    id: 'mire_shackle',
    name: 'Mire Shackle',
    slotTag: 'Control',
    description: 'Hurl a dark red coil up to 18m away, dealing 20 damage, rooting the target for 3s, and building +20 Dread.',
    rangeType: 'ranged',
    range: 18.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 20,
    cooldown: 11.0,
    color: '#b82835',
    vfx: { kind: 'projectile', shape: 'orb', color: '#b82835', accentColor: '#8d8891', speed: 44 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 20 },
      {
        type: 'root',
        id: 'mire_shackle',
        label: 'Rooted',
        category: 'debuff',
        target: 'enemy',
        duration: 3.0,
        color: '#e0525e',
      },
    ],
  },
  dread_stride: {
    id: 'dread_stride',
    name: 'Dread Stride',
    slotTag: 'Spender',
    offGcd: true,
    description: 'Off-GCD surge for 8 seconds: move 30% faster and deal 25% more damage.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 25,
    cooldown: 18.0,
    color: '#d93848',
    vfx: { kind: 'self_buff', color: '#c42736', accentColor: '#8d8891' },
    effects: [
      {
        type: 'modifier',
        id: 'dread_stride_speed',
        label: 'Dread +30% SPD',
        category: 'buff',
        target: 'self',
        stat: 'moveSpeed',
        multiplier: 1.3,
        duration: 8.0,
        color: '#9c96a0',
      },
      {
        type: 'modifier',
        id: 'dread_stride_dmg',
        label: 'Dread +25% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.25,
        duration: 8.0,
        color: '#e04854',
      },
    ],
  },
  ash_rebuke: {
    id: 'ash_rebuke',
    name: 'Ash Rebuke',
    slotTag: 'Interrupt',
    offGcd: true,
    isInterrupt: true,
    description: 'Off-GCD interrupt: strike for 12 damage, breaking the target\'s active spellcast and locking casts for 4s (+15 Dread on interrupt).',
    rangeType: 'melee',
    range: 4.5,
    targeting: 'enemy',
    manaCost: 0,
    cooldown: 12.0,
    color: '#5ce1e6',
    vfx: { kind: 'melee_slash', color: '#c92a37', accentColor: '#67e8f9' },
    effects: [
      { type: 'damage', target: 'enemy', amount: 12 },
      {
        type: 'interrupt',
        target: 'enemy',
        lockDuration: 4.0,
        bonusResource: 15,
        label: 'Cast Locked',
        color: '#67e8f9',
      },
    ],
  },
  mantle_of_ash: {
    id: 'mantle_of_ash',
    name: 'Mantle of Ash',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): gain +40 Dread, +35% damage dealt, and +30% haste (faster GCD) for 12s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    resourceGain: 40,
    cooldown: 75.0,
    color: '#e04854',
    vfx: { kind: 'self_buff', color: '#c42736', accentColor: '#8d8891' },
    effects: [
      {
        type: 'modifier',
        id: 'mantle_of_ash_dmg',
        label: 'Ash +35% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.35,
        duration: 12.0,
        color: '#e04854',
      },
      {
        type: 'modifier',
        id: 'mantle_of_ash_haste',
        label: 'Ash +30% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.3,
        duration: 12.0,
        color: '#9c96a0',
      },
    ],
  },

  // --- Wizard (Damage · Ranged · Flux 0–160+, scales w/ level) ---
  frost_shard: {
    id: 'frost_shard',
    name: 'Frost Shard',
    slotTag: 'Cast Builder',
    castTime: 1.1,
    description: '1.1s cast bolt dealing 22 damage, slowing target by 25% for 2.5s, and restoring +18 Flux. 30% chance to proc Bright Surge (instant, free, +30% Starburst).',
    rangeType: 'ranged',
    range: 24.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 18,
    cooldown: 1.5,
    color: '#7dd3fc',
    vfx: { kind: 'projectile', shape: 'shard', color: '#7dd3fc', accentColor: '#e0f2fe', speed: 48 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 22 },
      {
        type: 'modifier',
        id: 'frost_chill',
        label: 'Chilled 25%',
        category: 'debuff',
        target: 'enemy',
        stat: 'moveSpeed',
        multiplier: 0.75,
        duration: 2.5,
        color: '#7dd3fc',
      },
    ],
    procs: [
      {
        id: 'bright_surge',
        label: 'Bright Surge',
        banner: 'Instant Free +30% Starburst!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['starburst'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        damageMult: 1.3,
        color: '#bae6fd',
      },
    ],
  },
  starburst: {
    id: 'starburst',
    name: 'Starburst',
    slotTag: 'Cast Spender',
    castTime: 1.6,
    description: '1.6s cast (cancelled if you move): hurl a blazing star orb for 56 damage (+25% execute below 30% HP). Instant & free on Bright Surge.',
    rangeType: 'ranged',
    range: 25.0,
    targeting: 'enemy',
    manaCost: 38,
    cooldown: 5.0,
    color: '#38bdf8',
    vfx: { kind: 'projectile', shape: 'orb', color: '#38bdf8', accentColor: '#fde68a', speed: 52 },
    effects: [
      {
        type: 'damage',
        target: 'enemy',
        amount: 56,
        executeBelowHpRatio: 0.3,
        executeMultiplier: 1.25,
      },
    ],
  },
  rime_ring: {
    id: 'rime_ring',
    name: 'Rime Ring',
    slotTag: 'Control',
    description: 'Instant frost burst around you: deals 18 damage and roots all enemies within 7.5m for 3 seconds.',
    rangeType: 'self',
    range: 0,
    radius: 7.5,
    targeting: 'self',
    manaCost: 28,
    cooldown: 12.0,
    color: '#67e8f9',
    vfx: { kind: 'shout_ring', color: '#67e8f9', radius: 7.5 },
    effects: [
      { type: 'damage', target: 'area_enemies_self', radius: 7.5, amount: 18 },
      {
        type: 'root',
        id: 'rime_rooted',
        label: 'Rooted',
        category: 'debuff',
        target: 'area_enemies_self',
        radius: 7.5,
        duration: 3.0,
        color: '#67e8f9',
      },
    ],
  },
  forked_bolt: {
    id: 'forked_bolt',
    name: 'Forked Bolt',
    slotTag: 'Cast AoE',
    castTime: 1.2,
    description: '1.2s cast (cancelled if you move): unleash a branching storm bolt striking up to 4 enemies within 7.5m of your target for 38 damage each.',
    rangeType: 'ranged',
    range: 23.0,
    radius: 7.5,
    targeting: 'enemy',
    manaCost: 42,
    cooldown: 8.5,
    color: '#60a5fa',
    vfx: { kind: 'spell_burst', color: '#60a5fa', accentColor: '#e0f2fe', radius: 7.5 },
    effects: [
      {
        type: 'damage',
        target: 'area_enemies_target',
        radius: 7.5,
        maxTargets: 4,
        amount: 38,
      },
    ],
  },
  phase_step: {
    id: 'phase_step',
    name: 'Phase Step',
    slotTag: 'Mobility',
    offGcd: true,
    description: 'Off-GCD blink: shed roots and slows on yourself and teleport forward 11m in a flash of starlight.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 18,
    cooldown: 14.0,
    color: '#a5f3fc',
    vfx: { kind: 'dash_trail', color: '#38bdf8', burstColor: '#e0f2fe' },
    effects: [
      {
        type: 'cleanse',
        target: 'self',
        removes: ['root', 'slow'],
        label: 'Freed!',
      },
      { type: 'move', mode: 'blink_forward', distance: 11.0 },
    ],
  },
  prism_focus: {
    id: 'prism_focus',
    name: 'Prism Focus',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): restore +45 Flux and gain +40% haste (faster casts & GCD) and +28% damage dealt for 12s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 75.0,
    color: '#93c5fd',
    vfx: { kind: 'self_buff', color: '#38bdf8', accentColor: '#fef08a' },
    effects: [
      { type: 'restore_mana', target: 'self', amount: 45 },
      {
        type: 'modifier',
        id: 'prism_focus_dmg',
        label: 'Prism +28% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.28,
        duration: 12.0,
        color: '#38bdf8',
      },
      {
        type: 'modifier',
        id: 'prism_focus_haste',
        label: 'Prism +40% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.4,
        duration: 12.0,
        color: '#fef08a',
      },
    ],
  },

  // --- Warlock (Damage · Ranged · Gloom 0–150+, scales w/ level) ---
  dusk_bolt: {
    id: 'dusk_bolt',
    name: 'Dusk Bolt',
    slotTag: 'Cast Builder',
    castTime: 1.2,
    description: '1.2s cast shadow bolt dealing 21 damage and restoring +20 Gloom. 25% chance to proc Hex Omen (instant, free, +35% Ruin Orb).',
    rangeType: 'ranged',
    range: 23.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 20,
    cooldown: 1.5,
    color: '#c084fc',
    vfx: { kind: 'projectile', shape: 'orb', color: '#a855f7', accentColor: '#f0abfc', speed: 40 },
    effects: [{ type: 'damage', target: 'enemy', amount: 21 }],
    procs: [
      {
        id: 'hex_omen',
        label: 'Hex Omen',
        banner: 'Instant Free +35% Ruin Orb!',
        chance: 0.25,
        duration: 9.0,
        grantsAbilityIds: ['ruin_orb'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        damageMult: 1.35,
        color: '#e879f9',
      },
    ],
  },
  blight_curse: {
    id: 'blight_curse',
    name: 'Blight Curse',
    slotTag: 'DoT',
    description: 'Instant hex dealing 10 damage plus 72 damage over 12s (12 per 2s tick). Each tick has a 25% chance to proc Hex Omen.',
    rangeType: 'ranged',
    range: 24.0,
    targeting: 'enemy',
    manaCost: 24,
    cooldown: 4.0,
    color: '#a855f7',
    vfx: { kind: 'projectile', shape: 'orb', color: '#c084fc', accentColor: '#4ade80', speed: 44 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 10 },
      {
        type: 'dot',
        id: 'blight_curse_dot',
        label: 'Blight Curse',
        category: 'debuff',
        target: 'enemy',
        duration: 12.0,
        interval: 2.0,
        tickAmount: 12,
        color: '#c084fc',
        onTickProc: {
          id: 'hex_omen',
          label: 'Hex Omen',
          banner: 'Instant Free +35% Ruin Orb!',
          chance: 0.25,
          duration: 9.0,
          grantsAbilityIds: ['ruin_orb'],
          freeCost: true,
          instantCast: true,
          resetCooldown: true,
          damageMult: 1.35,
          color: '#e879f9',
        },
      },
    ],
  },
  life_tether: {
    id: 'life_tether',
    name: 'Life Tether',
    slotTag: 'Drain',
    castTime: 1.3,
    description: '1.3s cast siphon dealing 34 damage, healing you for 60% of damage dealt, and slowing the target by 35% for 3.5s.',
    rangeType: 'ranged',
    range: 20.0,
    targeting: 'enemy',
    manaCost: 26,
    cooldown: 7.0,
    color: '#34d399',
    vfx: { kind: 'projectile', shape: 'orb', color: '#34d399', accentColor: '#a855f7', speed: 38 },
    effects: [
      {
        type: 'damage',
        target: 'enemy',
        amount: 34,
        lifestealRatio: 0.6,
      },
      {
        type: 'modifier',
        id: 'tether_slow',
        label: 'Drained 35%',
        category: 'debuff',
        target: 'enemy',
        stat: 'moveSpeed',
        multiplier: 0.65,
        duration: 3.5,
        color: '#34d399',
      },
    ],
  },
  ruin_orb: {
    id: 'ruin_orb',
    name: 'Ruin Orb',
    slotTag: 'Cast Spender',
    castTime: 1.5,
    description: '1.5s cast (cancelled if you move): detonate a void orb hitting all foes within 5.5m for 44 damage (+35% execute below 35% HP). Instant & free on Hex Omen.',
    rangeType: 'ranged',
    range: 24.0,
    radius: 5.5,
    targeting: 'enemy',
    manaCost: 38,
    cooldown: 6.5,
    color: '#e879f9',
    vfx: { kind: 'spell_burst', color: '#a855f7', accentColor: '#f43f5e', radius: 5.5 },
    effects: [
      {
        type: 'damage',
        target: 'area_enemies_target',
        radius: 5.5,
        amount: 44,
        executeBelowHpRatio: 0.35,
        executeMultiplier: 1.35,
      },
    ],
  },
  hush_curse: {
    id: 'hush_curse',
    name: 'Hush Curse',
    slotTag: 'Interrupt',
    offGcd: true,
    isInterrupt: true,
    description: 'Off-GCD interrupt: snap a silencing hex for 12 damage, breaking active spellcasts and locking casts for 4s (+18 Gloom on interrupt).',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'enemy',
    manaCost: 0,
    cooldown: 14.0,
    color: '#f0abfc',
    vfx: { kind: 'projectile', shape: 'shard', color: '#e879f9', accentColor: '#c084fc', speed: 58 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 12 },
      {
        type: 'interrupt',
        target: 'enemy',
        lockDuration: 4.0,
        bonusResource: 18,
        label: 'Cast Locked',
        color: '#e879f9',
      },
    ],
  },
  eclipse_pact: {
    id: 'eclipse_pact',
    name: 'Eclipse Pact',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): restore +45 Gloom, recover 22 health, and gain +30% damage dealt and +25% haste for 12s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 75.0,
    color: '#d946ef',
    vfx: { kind: 'self_buff', color: '#9333ea', accentColor: '#f472b6' },
    effects: [
      { type: 'restore_mana', target: 'self', amount: 45 },
      { type: 'heal', target: 'self', amount: 22 },
      {
        type: 'modifier',
        id: 'eclipse_pact_dmg',
        label: 'Pact +30% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.3,
        duration: 12.0,
        color: '#d946ef',
      },
      {
        type: 'modifier',
        id: 'eclipse_pact_haste',
        label: 'Pact +25% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.25,
        duration: 12.0,
        color: '#f472b6',
      },
    ],
  },

  // --- Druid (Hybrid · Versatile · Harmony 0–150) — transforms, trees, bloom ---
  thorn_wrath: {
    id: 'thorn_wrath',
    name: 'Thorn Wrath',
    slotTag: 'Builder',
    castTime: 1.0,
    description: '1.0s cast thorn bolt dealing 20 damage (+15% from behind if shapeshifted) and restoring +18 Harmony. 30% chance to proc Verdant Surge (free instant +30% Rejuvenating Bloom).',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 18,
    cooldown: 1.5,
    color: '#3a9a5e',
    vfx: { kind: 'projectile', shape: 'thorn', color: '#5ed47f', accentColor: '#c8f5d4', speed: 42 },
    effects: [{ type: 'damage', target: 'enemy', amount: 20 }],
    procs: [
      {
        id: 'verdant_surge',
        label: 'Verdant Surge',
        banner: 'Free +30% Bloom!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['rejuvenating_bloom'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        healMult: 1.3,
        color: '#86f0aa',
      },
    ],
  },
  rejuvenating_bloom: {
    id: 'rejuvenating_bloom',
    name: 'Rejuvenating Bloom',
    slotTag: 'HoT',
    description: 'Instant sprouting bloom healing an ally or yourself for 16 then 48 over 9s (16 per 3s). Each tick can proc Verdant Surge. Instant & free on Surge.',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'ally_or_self',
    manaCost: 22,
    cooldown: 4.5,
    color: '#6ee7a0',
    vfx: { kind: 'heal_burst', color: '#a7f3d0', accentColor: '#4aa85a' },
    effects: [
      { type: 'heal', target: 'ally_or_self', amount: 16 },
      {
        type: 'hot',
        id: 'rejuvenating_bloom_hot',
        label: 'Bloom HoT',
        category: 'buff',
        target: 'ally_or_self',
        duration: 9.0,
        interval: 3.0,
        tickAmount: 16,
        color: '#86f0aa',
        onTickProc: {
          id: 'verdant_surge',
          label: 'Verdant Surge',
          banner: 'Free +30% Bloom!',
          chance: 0.25,
          duration: 8.0,
          grantsAbilityIds: ['rejuvenating_bloom'],
          freeCost: true,
          instantCast: true,
          resetCooldown: true,
          healMult: 1.3,
          color: '#86f0aa',
        },
      },
    ],
  },
  entangling_roots: {
    id: 'entangling_roots',
    name: 'Entangling Roots',
    slotTag: 'Control',
    description: 'Lash 20 damage and root target in living vines for 3.0s (builds +16 Harmony).',
    rangeType: 'ranged',
    range: 20.0,
    targeting: 'enemy',
    manaCost: 14,
    resourceGain: 16,
    cooldown: 11.0,
    color: '#4aa85a',
    vfx: { kind: 'projectile', shape: 'vine', color: '#3a9a5e', accentColor: '#d6f5d9', speed: 38 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 20 },
      {
        type: 'root',
        id: 'entangling_roots',
        label: 'Rooted',
        category: 'debuff',
        target: 'enemy',
        duration: 3.0,
        color: '#5ed47f',
      },
    ],
  },
  bear_embrace: {
    id: 'bear_embrace',
    name: 'Bear Embrace',
    slotTag: 'Mitigation',
    offGcd: true,
    description: 'Off-GCD thick-hide gift: take 30% less damage and restore 20 health over 6s; also cleanse slows.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 20,
    cooldown: 12.0,
    color: '#8a6d3b',
    vfx: { kind: 'self_buff', color: '#8a6d3b', accentColor: '#3a9a5e' },
    effects: [
      { type: 'cleanse', target: 'self', removes: ['slow'], label: 'Freed!' },
      {
        type: 'modifier',
        id: 'bear_embrace',
        label: 'Bark -30%',
        category: 'buff',
        target: 'self',
        stat: 'damageTaken',
        multiplier: 0.7,
        duration: 6.0,
        color: '#8a6d3b',
      },
      {
        type: 'hot',
        id: 'bear_embrace_hot',
        label: 'Mending Bark',
        category: 'buff',
        target: 'self',
        duration: 6.0,
        interval: 2.0,
        tickAmount: 7,
        color: '#6ee7a0',
      },
    ],
  },
  verdant_swarm: {
    id: 'verdant_swarm',
    name: 'Verdant Swarm',
    slotTag: 'DoT',
    description: 'Unleash thorn sprites dealing 12 damage + 60 over 12s (15 per 3s); each tick can grant Verdant Surge for free Blooms.',
    rangeType: 'ranged',
    range: 22.0,
    targeting: 'enemy',
    manaCost: 26,
    cooldown: 6.0,
    color: '#3a9a5e',
    vfx: { kind: 'projectile', shape: 'swarm', color: '#86f0aa', accentColor: '#4aa85a', speed: 42 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 12 },
      {
        type: 'dot',
        id: 'verdant_swarm_dot',
        label: 'Swarm',
        category: 'debuff',
        target: 'enemy',
        duration: 12.0,
        interval: 3.0,
        tickAmount: 15,
        color: '#3a9a5e',
        onTickProc: {
          id: 'verdant_surge',
          label: 'Verdant Surge',
          banner: 'Free +30% Bloom!',
          chance: 0.25,
          duration: 8.0,
          grantsAbilityIds: ['rejuvenating_bloom'],
          freeCost: true,
          instantCast: true,
          resetCooldown: true,
          healMult: 1.3,
          color: '#86f0aa',
        },
      },
    ],
  },
  heart_of_the_grove: {
    id: 'heart_of_the_grove',
    name: 'Heart of the Grove',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): anchor a living grove restoring 42 health to you & allies within 11m, +40 Harmony, +28% healing/damage & +25% haste 12s.',
    rangeType: 'self',
    range: 0,
    radius: 11.0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 75.0,
    color: '#4aa85a',
    vfx: { kind: 'shout_ring', color: '#86f0aa', accentColor: '#fde68a', radius: 11.0 },
    effects: [
      { type: 'restore_mana', target: 'self', amount: 40 },
      { type: 'heal', target: 'area_allies_self', radius: 11.0, amount: 42 },
      {
        type: 'modifier',
        id: 'heart_grove_heal',
        label: 'Grove +28% Heal',
        category: 'buff',
        target: 'self',
        stat: 'healingDone',
        multiplier: 1.28,
        duration: 12.0,
        color: '#86f0aa',
      },
      {
        type: 'modifier',
        id: 'heart_grove_dmg',
        label: 'Grove +28% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.28,
        duration: 12.0,
        color: '#4aa85a',
      },
      {
        type: 'modifier',
        id: 'heart_grove_haste',
        label: 'Grove +25% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.25,
        duration: 12.0,
        color: '#fde68a',
      },
    ],
  },

  // --- Rogue (Damage · Melee · Cunning 0–100, rear bonus, daggers) ---
  sinister_strike: {
    id: 'sinister_strike',
    name: 'Sinister Strike',
    slotTag: 'Builder',
    description: 'Quick dagger strike for 22 damage (+20% from behind), building +22 Cunning. 30% chance to proc Opportunity (free +40% Eviscerate).',
    rangeType: 'melee',
    range: 3.6,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 22,
    cooldown: 1.4,
    color: '#c9a84c',
    vfx: { kind: 'melee_slash', color: '#f6d56b', accentColor: '#8a6d3b' },
    effects: [{ type: 'damage', target: 'enemy', amount: 22, rearBonus: 1.2 }],
    procs: [
      {
        id: 'opportunity',
        label: 'Opportunity',
        banner: 'Free +40% Eviscerate!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['eviscerate'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        damageMult: 1.4,
        color: '#f6d56b',
      },
    ],
  },
  eviscerate: {
    id: 'eviscerate',
    name: 'Eviscerate',
    slotTag: 'Spender',
    description: 'Vicious finisher for 46 damage (+25% from behind; +40% on Opportunity). Strong execute: +35% below 35% HP.',
    rangeType: 'melee',
    range: 3.8,
    targeting: 'enemy',
    manaCost: 32,
    cooldown: 5.0,
    color: '#d1a43c',
    vfx: { kind: 'melee_slash', color: '#fde68a', accentColor: '#c9a84c' },
    effects: [{ type: 'damage', target: 'enemy', amount: 46, rearBonus: 1.25, executeBelowHpRatio: 0.35, executeMultiplier: 1.35 }],
  },
  garrote: {
    id: 'garrote',
    name: 'Garrote',
    slotTag: 'DoT',
    description: 'Slice throat for 12 damage + 48 bleed over 12s (12 per 2s). Bleed ticks can refill Opportunity for cheap Eviscerates.',
    rangeType: 'melee',
    range: 3.6,
    targeting: 'enemy',
    manaCost: 18,
    cooldown: 6.0,
    color: '#9e7b2e',
    vfx: { kind: 'melee_slash', color: '#c9a84c' },
    effects: [
      { type: 'damage', target: 'enemy', amount: 12 },
      {
        type: 'dot',
        id: 'garrote_dot',
        label: 'Garrote Bleed',
        category: 'debuff',
        target: 'enemy',
        duration: 12.0,
        interval: 2.0,
        tickAmount: 8,
        color: '#9e7b2e',
        onTickProc: {
          id: 'opportunity',
          label: 'Opportunity',
          banner: 'Free +40% Eviscerate!',
          chance: 0.25,
          duration: 8.0,
          grantsAbilityIds: ['eviscerate'],
          freeCost: true,
          instantCast: true,
          resetCooldown: true,
          damageMult: 1.4,
          color: '#f6d56b',
        },
      },
    ],
  },
  shadow_step: {
    id: 'shadow_step',
    name: 'Shadow Step',
    slotTag: 'Dash',
    offGcd: true,
    description: 'Off-GCD blink forward 10m, gaining +25% move speed & +20% damage for 6s and cleansing slows.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 18,
    cooldown: 12.0,
    color: '#8a8aa8',
    vfx: { kind: 'dash_trail', color: '#c9a84c', burstColor: '#f6d56b' },
    effects: [
      { type: 'cleanse', target: 'self', removes: ['slow', 'root'], label: 'Freed!' },
      { type: 'move', mode: 'blink_forward', distance: 10.0 },
      {
        type: 'modifier',
        id: 'shadow_step_spd',
        label: 'Step +25% SPD',
        category: 'buff',
        target: 'self',
        stat: 'moveSpeed',
        multiplier: 1.25,
        duration: 6.0,
        color: '#a0a0c0',
      },
      {
        type: 'modifier',
        id: 'shadow_step_dmg',
        label: 'Step +20% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.2,
        duration: 6.0,
        color: '#c9a84c',
      },
    ],
  },
  kidney_shot: {
    id: 'kidney_shot',
    name: 'Kidney Shot',
    slotTag: 'Interrupt',
    offGcd: true,
    isInterrupt: true,
    description: 'Off-GCD kidney punch: 12 damage, stun 1.4s, interrupt & lock casts 4s (+18 Cunning on interrupt).',
    rangeType: 'melee',
    range: 4.0,
    targeting: 'enemy',
    manaCost: 0,
    cooldown: 13.0,
    color: '#5ce1e6',
    vfx: { kind: 'melee_slash', color: '#c9a84c', accentColor: '#67e8f9' },
    effects: [
      { type: 'damage', target: 'enemy', amount: 12 },
      {
        type: 'stun',
        id: 'kidney_shot_stun',
        label: 'Stunned',
        category: 'debuff',
        target: 'enemy',
        duration: 1.4,
        color: '#f6d56b',
      },
      {
        type: 'interrupt',
        target: 'enemy',
        lockDuration: 4.0,
        bonusResource: 18,
        label: 'Cast Locked',
        color: '#67e8f9',
      },
    ],
  },
  cloak_of_shadows: {
    id: 'cloak_of_shadows',
    name: 'Cloak of Shadows',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): dissolve in shadow cleansing all debuffs, +35% damage, +30% haste, +30% dodge (damage taken -30%) for 10s, +35 Cunning.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    resourceGain: 35,
    cooldown: 75.0,
    color: '#c9a84c',
    vfx: { kind: 'self_buff', color: '#f6d56b', accentColor: '#8a8aa8' },
    effects: [
      { type: 'cleanse', target: 'self', removes: ['root', 'slow', 'dot', 'stun', 'cast_lock', 'debuff'], label: 'Vanished!' },
      {
        type: 'modifier',
        id: 'cloak_dmg',
        label: 'Cloak +35% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.35,
        duration: 10.0,
        color: '#c9a84c',
      },
      {
        type: 'modifier',
        id: 'cloak_haste',
        label: 'Cloak +30% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.3,
        duration: 10.0,
        color: '#f6d56b',
      },
      {
        type: 'modifier',
        id: 'cloak_evade',
        label: 'Evade -30%',
        category: 'buff',
        target: 'self',
        stat: 'damageTaken',
        multiplier: 0.7,
        duration: 10.0,
        color: '#8a8aa8',
      },
    ],
  },

  // --- Monk (Dawnsworn exclusive — Chi 0–100 — martial flurries & stone wards) ---
  palm_strike: {
    id: 'palm_strike',
    name: 'Palm Strike',
    slotTag: 'Builder',
    description: 'Focused palm strike for 22 damage (+20% from behind), building +22 Chi. 30% chance to proc Flowing Chi (free +40% Whirling Kick).',
    rangeType: 'melee',
    range: 3.6,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 22,
    cooldown: 1.4,
    color: '#2dd4bf',
    vfx: { kind: 'melee_slash', color: '#99f6e4', accentColor: '#2dd4bf' },
    effects: [{ type: 'damage', target: 'enemy', amount: 22, rearBonus: 1.2 }],
    procs: [
      {
        id: 'flowing_chi',
        label: 'Flowing Chi',
        banner: 'Free +40% Whirling Kick!',
        chance: 0.3,
        duration: 8.0,
        grantsAbilityIds: ['whirling_kick'],
        freeCost: true,
        instantCast: true,
        resetCooldown: true,
        damageMult: 1.4,
        color: '#5eead4',
      },
    ],
  },
  whirling_kick: {
    id: 'whirling_kick',
    name: 'Whirling Kick',
    slotTag: 'Spender',
    description: 'Spin in a flurry around you dealing 36 damage (+20% from behind) to every enemy within 4.8m. Empowered by Flowing Chi.',
    rangeType: 'self',
    range: 0,
    radius: 4.8,
    targeting: 'self',
    manaCost: 32,
    cooldown: 5.0,
    color: '#14b8a6',
    vfx: { kind: 'melee_sweep', color: '#5eead4', accentColor: '#2dd4bf', radius: 4.8 },
    effects: [{ type: 'damage', target: 'area_enemies_self', radius: 4.8, amount: 36, rearBonus: 1.2 }],
  },
  paralyzing_palm: {
    id: 'paralyzing_palm',
    name: 'Paralyzing Palm',
    slotTag: 'Control',
    description: 'Channel a chi-infused palm thrust up to 18m away dealing 18 damage and rooting the target for 3s, building +18 Chi.',
    rangeType: 'ranged',
    range: 18.0,
    targeting: 'enemy',
    manaCost: 0,
    resourceGain: 18,
    cooldown: 11.0,
    color: '#7dd3fc',
    vfx: { kind: 'projectile', shape: 'orb', color: '#7dd3fc', accentColor: '#2dd4bf', speed: 42 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 18 },
      {
        type: 'root',
        id: 'paralyzing_palm',
        label: 'Rooted',
        category: 'debuff',
        target: 'enemy',
        duration: 3.0,
        color: '#7dd3fc',
      },
    ],
  },
  stone_stance: {
    id: 'stone_stance',
    name: 'Stone Stance',
    slotTag: 'Mitigation',
    offGcd: true,
    description: 'Off-GCD rooted stance: take 32% less damage for 6s, restore 18 health, and cleanse slows.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 22,
    cooldown: 10.0,
    color: '#a8a29e',
    vfx: { kind: 'self_buff', color: '#d6d3d1', accentColor: '#2dd4bf' },
    effects: [
      { type: 'cleanse', target: 'self', removes: ['slow'], label: 'Freed!' },
      {
        type: 'modifier',
        id: 'stone_stance',
        label: 'Stone Stance -32%',
        category: 'buff',
        target: 'self',
        stat: 'damageTaken',
        multiplier: 0.68,
        duration: 6.0,
        color: '#a8a29e',
      },
      { type: 'heal', target: 'self', amount: 18 },
    ],
  },
  wind_rebuke: {
    id: 'wind_rebuke',
    name: 'Wind Rebuke',
    slotTag: 'Interrupt',
    offGcd: true,
    isInterrupt: true,
    description: 'Off-GCD interrupt: sharp gust palm for 12 damage, breaking active spellcasts and locking casts for 4s (+15 Chi on interrupt).',
    rangeType: 'melee',
    range: 4.2,
    targeting: 'enemy',
    manaCost: 0,
    cooldown: 12.0,
    color: '#5eead4',
    vfx: { kind: 'melee_slash', color: '#99f6e4', accentColor: '#67e8f9' },
    effects: [
      { type: 'damage', target: 'enemy', amount: 12 },
      {
        type: 'interrupt',
        target: 'enemy',
        lockDuration: 4.0,
        bonusResource: 15,
        label: 'Cast Locked',
        color: '#67e8f9',
      },
    ],
  },
  serenity: {
    id: 'serenity',
    name: 'Serenity',
    slotTag: 'Major CD',
    offGcd: true,
    isMajorCooldown: true,
    description: 'Major Cooldown (off-GCD): enter perfect clarity gaining +40 Chi, +30% damage dealt and +25% haste for 12s, cleansing roots and slows.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    resourceGain: 40,
    cooldown: 75.0,
    color: '#fde68a',
    vfx: { kind: 'self_buff', color: '#fef9c3', accentColor: '#2dd4bf' },
    effects: [
      { type: 'cleanse', target: 'self', removes: ['root', 'slow'], label: 'Serene!' },
      {
        type: 'modifier',
        id: 'serenity_dmg',
        label: 'Serenity +30% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.3,
        duration: 12.0,
        color: '#2dd4bf',
      },
      {
        type: 'modifier',
        id: 'serenity_haste',
        label: 'Serenity +25% Haste',
        category: 'buff',
        target: 'self',
        stat: 'haste',
        multiplier: 1.25,
        duration: 12.0,
        color: '#fef08a',
      },
    ],
  },

  // --- Racial Active Abilities (Slot 7 / default key R, 0 cost, off-GCD, distinct kits) ---
  rallying_vow: {
    id: 'rallying_vow',
    name: 'Rallying Vow',
    isRacial: true,
    offGcd: true,
    raceId: 'human',
    description: 'Sound a steadfast oath restoring 30 health and granting +10% damage dealt for 6s to you and allies within 10m.',
    rangeType: 'self',
    range: 0,
    radius: 10.0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 40.0,
    color: '#7ec8ff',
    vfx: { kind: 'shout_ring', color: '#7ec8ff', radius: 10.0 },
    effects: [
      { type: 'heal', target: 'area_allies_self', radius: 10.0, amount: 30 },
      {
        type: 'modifier',
        id: 'rallying_vow',
        label: 'Rally +10% DMG',
        category: 'buff',
        target: 'area_allies_self',
        radius: 10.0,
        stat: 'damageDealt',
        multiplier: 1.1,
        duration: 6.0,
        color: '#7ec8ff',
      },
    ],
  },
  emberblood_surge: {
    id: 'emberblood_surge',
    name: 'Emberblood Surge',
    isRacial: true,
    offGcd: true,
    raceId: 'orc',
    description: 'Stoker-fire surges through you, granting +22% damage dealt and +15% move speed for 7s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 40.0,
    color: '#ff7043',
    vfx: { kind: 'self_buff', color: '#ff7043' },
    effects: [
      {
        type: 'modifier',
        id: 'emberblood_dmg',
        label: 'Ember +22% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.22,
        duration: 7.0,
        color: '#ff7043',
      },
      {
        type: 'modifier',
        id: 'emberblood_spd',
        label: 'Surge +15% SPD',
        category: 'buff',
        target: 'self',
        stat: 'moveSpeed',
        multiplier: 1.15,
        duration: 7.0,
        color: '#ffab66',
      },
    ],
  },
  clearwater_focus: {
    id: 'clearwater_focus',
    name: 'Clearwater Focus',
    isRacial: true,
    offGcd: true,
    raceId: 'elf',
    description: 'Draw calm from still waters to restore 35% of max class resource immediately and heal 24 health over 6s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 38.0,
    color: '#6be4ff',
    vfx: { kind: 'self_buff', color: '#6be4ff' },
    effects: [
      { type: 'restore_mana', target: 'self', percentMax: 35 },
      {
        type: 'hot',
        id: 'clearwater_focus',
        label: 'Clearwater HoT',
        category: 'buff',
        target: 'self',
        duration: 6.0,
        interval: 2.0,
        tickAmount: 8,
        color: '#6be4ff',
      },
    ],
  },
  starfall_snare: {
    id: 'starfall_snare',
    name: 'Starfall Snare',
    isRacial: true,
    offGcd: true,
    raceId: 'dark_elf',
    description: 'Hurl a twilight shard up to 18m away, dealing 18 damage and rooting the target for 2.5s.',
    rangeType: 'ranged',
    range: 18.0,
    targeting: 'enemy',
    manaCost: 0,
    cooldown: 38.0,
    color: '#b78cff',
    vfx: { kind: 'projectile', shape: 'orb', color: '#b78cff', speed: 44 },
    effects: [
      { type: 'damage', target: 'enemy', amount: 18 },
      {
        type: 'root',
        id: 'starfall_snare',
        label: 'Rooted',
        category: 'debuff',
        target: 'enemy',
        duration: 2.5,
        color: '#c4a7ff',
      },
    ],
  },
  basalt_brace: {
    id: 'basalt_brace',
    name: 'Basalt Brace',
    isRacial: true,
    offGcd: true,
    raceId: 'dwarf',
    description: 'Harden your footing, cleansing damage-over-time and slow effects while taking 30% less damage for 6s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 42.0,
    color: '#f2c572',
    vfx: { kind: 'self_buff', color: '#f2c572' },
    effects: [
      { type: 'cleanse', target: 'self', removes: ['dot', 'slow'], label: 'Cleansed' },
      {
        type: 'modifier',
        id: 'basalt_brace',
        label: 'Basalt -30%',
        category: 'buff',
        target: 'self',
        stat: 'damageTaken',
        multiplier: 0.7,
        duration: 6.0,
        color: '#f2c572',
      },
    ],
  },
  shock_coil_ward: {
    id: 'shock_coil_ward',
    name: 'Shock-Coil Ward',
    isRacial: true,
    offGcd: true,
    raceId: 'gnome',
    description: 'Discharge a 7m arc pulse dealing 20 damage and slowing enemies by 40% for 4s, plus 15% less damage taken for 5s.',
    rangeType: 'self',
    range: 0,
    radius: 7.0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 42.0,
    color: '#5fe3c2',
    vfx: { kind: 'shout_ring', color: '#5fe3c2', radius: 7.0 },
    effects: [
      { type: 'damage', target: 'area_enemies_self', radius: 7.0, amount: 20 },
      {
        type: 'modifier',
        id: 'shock_coil_slow',
        label: 'Slowed 40%',
        category: 'debuff',
        target: 'area_enemies_self',
        radius: 7.0,
        stat: 'moveSpeed',
        multiplier: 0.6,
        duration: 4.0,
        color: '#5fe3c2',
      },
      {
        type: 'modifier',
        id: 'shock_coil_ward',
        label: 'Coil Ward -15%',
        category: 'buff',
        target: 'self',
        stat: 'damageTaken',
        multiplier: 0.85,
        duration: 5.0,
        color: '#7ef0d4',
      },
    ],
  },
  gossamer_flit: {
    id: 'gossamer_flit',
    name: 'Gossamer Flit',
    isRacial: true,
    offGcd: true,
    raceId: 'fae',
    description: 'Flutter-blink forward 9m in a shimmer of wings and restore 18 health to yourself.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 35.0,
    color: '#a5f3fc',
    vfx: { kind: 'dash_trail', color: '#a5f3fc' },
    effects: [
      { type: 'move', mode: 'blink_forward', distance: 9.0 },
      { type: 'heal', target: 'self', amount: 18 },
    ],
  },
  mothdust_shift: {
    id: 'mothdust_shift',
    name: 'Mothdust Shift',
    isRacial: true,
    offGcd: true,
    raceId: 'dark_fae',
    description: 'Scatter briar mothdust within 6.5m dealing 24 damage over 6s to nearby enemies, then blink forward 7.5m.',
    rangeType: 'self',
    range: 0,
    radius: 6.5,
    targeting: 'self',
    manaCost: 0,
    cooldown: 35.0,
    color: '#c084fc',
    vfx: { kind: 'dash_trail', color: '#c084fc' },
    effects: [
      {
        type: 'dot',
        id: 'mothdust_briar',
        label: 'Briar Dust',
        category: 'debuff',
        target: 'area_enemies_self',
        radius: 6.5,
        duration: 6.0,
        interval: 2.0,
        tickAmount: 8,
        color: '#c084fc',
      },
      { type: 'move', mode: 'blink_forward', distance: 7.5 },
    ],
  },
  hearthstep_slip: {
    id: 'hearthstep_slip',
    name: 'Hearthstep Slip',
    isRacial: true,
    offGcd: true,
    raceId: 'halfling',
    description: 'Break free of all roots and slows, gaining +35% move speed for 4.5s.',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 35.0,
    color: '#fde68a',
    vfx: { kind: 'self_buff', color: '#fde68a' },
    effects: [
      { type: 'cleanse', target: 'self', removes: ['root', 'slow'], label: 'Freed!' },
      {
        type: 'modifier',
        id: 'hearthstep_slip',
        label: 'Hearthstep +35%',
        category: 'buff',
        target: 'self',
        stat: 'moveSpeed',
        multiplier: 1.35,
        duration: 4.5,
        color: '#fde68a',
      },
    ],
  },
  scramble_and_scatter: {
    id: 'scramble_and_scatter',
    name: 'Scramble & Scatter',
    isRacial: true,
    offGcd: true,
    raceId: 'goblin',
    description: 'Toss a noisy scrap burst slowing enemies within 6m by 35% for 3s while gaining +30% move speed for 4s.',
    rangeType: 'self',
    range: 0,
    radius: 6.0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 35.0,
    color: '#a3e635',
    vfx: { kind: 'shout_ring', color: '#a3e635', radius: 6.0 },
    effects: [
      {
        type: 'modifier',
        id: 'scatter_slow',
        label: 'Slowed 35%',
        category: 'debuff',
        target: 'area_enemies_self',
        radius: 6.0,
        stat: 'moveSpeed',
        multiplier: 0.65,
        duration: 3.0,
        color: '#bef264',
      },
      {
        type: 'modifier',
        id: 'scramble_speed',
        label: 'Scramble +30%',
        category: 'buff',
        target: 'self',
        stat: 'moveSpeed',
        multiplier: 1.3,
        duration: 4.0,
        color: '#a3e635',
      },
    ],
  },
  feline_grace: {
    id: 'feline_grace',
    name: 'Feline Grace',
    isRacial: true,
    offGcd: true,
    raceId: 'felin',
    description: 'Land softly: cleanse roots & slows, then pounce with +32% move speed and +15% damage dealt for 5s (reduced fall damage passive).',
    rangeType: 'self',
    range: 0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 34.0,
    color: '#f5c66d',
    vfx: { kind: 'dash_trail', color: '#f5c66d', burstColor: '#fff2c2' },
    effects: [
      { type: 'cleanse', target: 'self', removes: ['root', 'slow'], label: 'Freed!' },
      {
        type: 'modifier',
        id: 'feline_grace_spd',
        label: 'Grace +32% SPD',
        category: 'buff',
        target: 'self',
        stat: 'moveSpeed',
        multiplier: 1.32,
        duration: 5.0,
        color: '#f5c66d',
      },
      {
        type: 'modifier',
        id: 'feline_grace_dmg',
        label: 'Grace +15% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.15,
        duration: 5.0,
        color: '#ffde9e',
      },
    ],
  },
  lunar_hunt: {
    id: 'lunar_hunt',
    name: 'Lunar Hunt',
    isRacial: true,
    offGcd: true,
    raceId: 'werewolf',
    description: 'Unleash a moonlit howl dealing 22 damage and slowing enemies within 7m by 35% for 3.5s, then gain +22% damage dealt for 6s.',
    rangeType: 'self',
    range: 0,
    radius: 7.0,
    targeting: 'self',
    manaCost: 0,
    cooldown: 36.0,
    color: '#a8b0c0',
    vfx: { kind: 'shout_ring', color: '#a8b0c0', radius: 7.0 },
    effects: [
      { type: 'damage', target: 'area_enemies_self', radius: 7.0, amount: 22 },
      {
        type: 'modifier',
        id: 'lunar_hunt_slow',
        label: 'Howled 35%',
        category: 'debuff',
        target: 'area_enemies_self',
        radius: 7.0,
        stat: 'moveSpeed',
        multiplier: 0.65,
        duration: 3.5,
        color: '#8890a6',
      },
      {
        type: 'modifier',
        id: 'lunar_hunt_dmg',
        label: 'Hunt +22% DMG',
        category: 'buff',
        target: 'self',
        stat: 'damageDealt',
        multiplier: 1.22,
        duration: 6.0,
        color: '#d6d9e0',
      },
    ],
  },
};

// Decorate every ability (class + racial) with crisp inline SVG glyph from shared source
for (const _k in ABILITIES) {
  if (Object.hasOwn(ABILITIES, _k) && ABILITY_ICON_PATHS[_k]) ABILITIES[_k].icon = ABILITY_ICON_PATHS[_k];
}

export const RACIAL_ABILITY_IDS = RACE_IDS.map((id) => RACES[id].racialAbilityId);

// ---------- Scenery Primitive Catalog (shared for validation & collision) ----------
// Includes every primitive needed for both north and south rows so future squares are pure data.

export const SCENERY_KINDS = {
  // Camp props
  camp_tent: { label: 'Tent', colliderRadius: 2.0, clearRadius: 4.5 },
  campfire: { label: 'Campfire', colliderRadius: 1.05, clearRadius: 3.4 },
  crate: { label: 'Crate Stack', colliderRadius: 0.72, clearRadius: 1.9 },
  banner: { label: 'Team Banner', colliderRadius: 0.35, clearRadius: 1.8 },
  lantern: { label: 'Lantern Post', colliderRadius: 0.32, clearRadius: 1.8 },
  brazier: { label: 'Iron Brazier', colliderRadius: 0.55, clearRadius: 2.0 },
  log_bench: { label: 'Log Bench', colliderRadius: 0.0, clearRadius: 1.8 },

  // Trees & plants
  leafy_tree: { label: 'Leafy Tree', colliderRadius: 0.56, clearRadius: 3.6 },
  pine_tree: { label: 'Pine Tree', colliderRadius: 0.52, clearRadius: 3.5 },
  dead_tree: { label: 'Dead Tree', colliderRadius: 0.48, clearRadius: 3.4 },
  twisted_tree: { label: 'Twisted Tree', colliderRadius: 0.55, clearRadius: 3.8 },
  bush: { label: 'Bush', colliderRadius: 0.0, clearRadius: 1.6 },
  dry_bush: { label: 'Dry Scrub', colliderRadius: 0.0, clearRadius: 1.5 },
  flower: { label: 'Wildflower', colliderRadius: 0.0, clearRadius: 0.6 },
  reeds: { label: 'Reeds', colliderRadius: 0.0, clearRadius: 1.1 },
  mushroom: { label: 'Glow Caps', colliderRadius: 0.0, clearRadius: 0.8 },
  stump: { label: 'Tree Stump', colliderRadius: 0.55, clearRadius: 2.0 },
  fallen_log: { label: 'Fallen Log', colliderRadius: 0.0, clearRadius: 2.4 },

  // Rocks & ground features
  rock: { label: 'Rock', colliderRadius: 1.05, clearRadius: 2.6 },
  boulder: { label: 'Boulder', colliderRadius: 1.85, clearRadius: 4.2 },
  ash_rock: { label: 'Charred Rock', colliderRadius: 1.15, clearRadius: 2.8 },
  moss_rock: { label: 'Mossy Rock', colliderRadius: 1.15, clearRadius: 2.8 },
  ember_pit: { label: 'Ember Pit', colliderRadius: 0.0, clearRadius: 5.2, defaultRadius: 4.4 },
  pond: { label: 'Pond', colliderRadius: 0.0, clearRadius: 1.0, defaultRadius: 14.0 },
  murky_pool: { label: 'Murky Pool', colliderRadius: 0.0, clearRadius: 1.0, defaultRadius: 10.0 },
  dock: { label: 'Wooden Dock', colliderRadius: 0.0, clearRadius: 3.5 },
  clearing_pad: { label: 'Clearing Floor', colliderRadius: 0.0, clearRadius: 0.0, defaultRadius: 18.0 },

  // Broken stone ruins (used by South Crossing & future ruin squares)
  ruin_floor: { label: 'Stone Ruin Floor', colliderRadius: 0.0, clearRadius: 0.0, defaultRadius: 20.0 },
  ruin_pillar: { label: 'Broken Pillar', colliderRadius: 0.82, clearRadius: 2.6 },
  ruin_wall: { label: 'Crumbled Wall', colliderRadius: 1.35, clearRadius: 3.4 },
  ruin_arch: { label: 'Broken Arch', colliderRadius: 0.0, clearRadius: 4.2 },

  // Meadow enrichment props (reusable; decorative only — never blocks movement)
  meadow_shrine: { label: 'Meadow Shrine', colliderRadius: 0.0, clearRadius: 3.4 },
  hay_bale: { label: 'Hay Bale', colliderRadius: 0.0, clearRadius: 1.7 },
  tall_grass: { label: 'Tall Grass', colliderRadius: 0.0, clearRadius: 0.9 },
  field_stones: { label: 'Field Stones', colliderRadius: 0.0, clearRadius: 1.2 },
  wood_stack: { label: 'Wood Stack', colliderRadius: 0.0, clearRadius: 1.6 },

  // Lakeside fishing props (reusable; decorative only)
  fisher_hut: { label: 'Fisher Hut', colliderRadius: 0.0, clearRadius: 3.8 },
  fishing_boat: { label: 'Fishing Boat', colliderRadius: 0.0, clearRadius: 2.4 },
  drying_rack: { label: 'Drying Rack', colliderRadius: 0.0, clearRadius: 1.8 },
  barrel_stack: { label: 'Barrel Stack', colliderRadius: 0.0, clearRadius: 1.6 },

  // Fishing interaction spots — flat faint-blue ring, never blocks movement
  fishing_spot: { label: 'Fishing Spot', colliderRadius: 0.0, clearRadius: 1.0, defaultRadius: 1.4 },

  // Starter camp life — low-cost loops (safe inside camp, no extra colliders)
  anvil: { label: 'Anvil', colliderRadius: 0.48, clearRadius: 1.6 },
  cooking_pot: { label: 'Cooking Pot', colliderRadius: 0.42, clearRadius: 1.4 },
  training_dummy: { label: 'Training Dummy', colliderRadius: 0.55, clearRadius: 2.2 },

  // Gathering nodes — harvestable trees & mineral veins (shake + respawn)
  oak_tree: { label: 'Oak Tree', colliderRadius: 0.85, clearRadius: 2.4 },
  pine_tree: { label: 'Pine Tree', colliderRadius: 0.85, clearRadius: 2.4 },
  willow_tree: { label: 'Willow Tree', colliderRadius: 0.85, clearRadius: 2.4 },
  ancient_tree: { label: 'Ancient Tree', colliderRadius: 0.95, clearRadius: 2.6 },
  copper_vein: { label: 'Copper Vein', colliderRadius: 0.9, clearRadius: 2.0 },
  iron_vein: { label: 'Iron Vein', colliderRadius: 0.95, clearRadius: 2.2 },
  silver_vein: { label: 'Silver Vein', colliderRadius: 0.95, clearRadius: 2.2 },
  mithril_vein: { label: 'Mithril Vein', colliderRadius: 1.0, clearRadius: 2.4 },

  // ── Active Wild Zones — Environmental Storytelling ──
  broken_wagon: { label: 'Broken Wagon', colliderRadius: 1.55, clearRadius: 4.2 },
  abandoned_campfire: { label: 'Abandoned Campfire', colliderRadius: 0.62, clearRadius: 2.6 },
  warning_sign: { label: 'Warning Sign', colliderRadius: 0.28, clearRadius: 1.8 },
  bone_pile: { label: 'Bone Pile', colliderRadius: 0.0, clearRadius: 1.5 },
  wild_tent: { label: 'Wild Tent', colliderRadius: 1.4, clearRadius: 4.0 },
  wild_bonfire: { label: 'Wild Bonfire', colliderRadius: 1.0, clearRadius: 3.2 },

  // ── Active Wild Zones — Harvestable Wild Nodes (glowing herbs / ore / ancient ruins) ──
  sunbloom_herb: { label: 'Sunbloom Herb', colliderRadius: 0.0, clearRadius: 1.4 },
  mooncap_herb: { label: 'Mooncap Herb', colliderRadius: 0.0, clearRadius: 1.4 },
  ember_shroom: { label: 'Ember Shroom', colliderRadius: 0.0, clearRadius: 1.4 },
  glimmer_vein: { label: 'Glimmer Vein', colliderRadius: 0.95, clearRadius: 2.4 },
  ancient_rune: { label: 'Ancient Rune', colliderRadius: 0.45, clearRadius: 2.6, defaultRadius: 1.8 },
};

export const PATH_DIRECTIONS = ['north', 'south', 'east', 'west'];

// ---------- Generic Low-Poly Monster Templates (100% original names) ----------
// Good & bad camp pairs share identical stats so neither side gets an easier start.
// Includes south-row templates so Step 2 is purely 3 new square files + registry lines.

export const MONSTER_TYPES = {
  // === Level 1 Camp Slimes (identical stats across all camps) ===
  meadow_slime: {
    id: 'meadow_slime',
    shape: 'slime',
    name: 'Meadow Slime',
    level: 1,
    maxHp: 100,
    damage: 7,
    xpReward: 18,
    goldReward: 4,
    attackRange: 2.2,
    attackCooldown: 1.8,
    speed: 4.4,
    aggroRange: 9.0,
    leashRange: 26.0,
    radius: 0.72,
    height: 1.25,
    respawnSeconds: 10.0,
    primaryColor: '#58c96b',
    accentColor: '#a8f09c',
  },
  cinder_slime: {
    id: 'cinder_slime',
    shape: 'slime',
    name: 'Cinder Slime',
    level: 1,
    maxHp: 100,
    damage: 7,
    xpReward: 18,
    goldReward: 4,
    attackRange: 2.2,
    attackCooldown: 1.8,
    speed: 4.4,
    aggroRange: 9.0,
    leashRange: 26.0,
    radius: 0.72,
    height: 1.25,
    respawnSeconds: 10.0,
    primaryColor: '#695858',
    accentColor: '#ff7d3b',
  },
  pond_slime: {
    id: 'pond_slime',
    shape: 'slime',
    name: 'Pond Slime',
    level: 1,
    maxHp: 100,
    damage: 7,
    xpReward: 18,
    goldReward: 4,
    attackRange: 2.2,
    attackCooldown: 1.8,
    speed: 4.4,
    aggroRange: 9.0,
    leashRange: 26.0,
    radius: 0.72,
    height: 1.25,
    respawnSeconds: 10.0,
    primaryColor: '#48b5c4',
    accentColor: '#a8f0f5',
  },
  bog_slime: {
    id: 'bog_slime',
    shape: 'slime',
    name: 'Bog Slime',
    level: 1,
    maxHp: 100,
    damage: 7,
    xpReward: 18,
    goldReward: 4,
    attackRange: 2.2,
    attackCooldown: 1.8,
    speed: 4.4,
    aggroRange: 9.0,
    leashRange: 26.0,
    radius: 0.72,
    height: 1.25,
    respawnSeconds: 10.0,
    primaryColor: '#556e38',
    accentColor: '#a6cc4d',
  },

  // === Level 2 Camp Beetles (identical stats & mirrored telegraphed cast across all camps) ===
  thorn_beetle: {
    id: 'thorn_beetle',
    shape: 'beetle',
    name: 'Thorn Beetle',
    level: 2,
    maxHp: 135,
    damage: 10,
    xpReward: 26,
    goldReward: 6,
    attackRange: 2.4,
    attackCooldown: 1.7,
    speed: 5.2,
    aggroRange: 9.5,
    leashRange: 26.0,
    radius: 0.84,
    height: 1.3,
    respawnSeconds: 11.0,
    primaryColor: '#9e6b2d',
    accentColor: '#d9a441',
    spell: {
      name: 'Thorn Spit',
      castTime: 2.4,
      cooldown: 10.0,
      range: 11.0,
      damage: 18,
      color: '#eab308',
      vfxKind: 'projectile',
    },
  },
  slag_beetle: {
    id: 'slag_beetle',
    shape: 'beetle',
    name: 'Slag Beetle',
    level: 2,
    maxHp: 135,
    damage: 10,
    xpReward: 26,
    goldReward: 6,
    attackRange: 2.4,
    attackCooldown: 1.7,
    speed: 5.2,
    aggroRange: 9.5,
    leashRange: 26.0,
    radius: 0.84,
    height: 1.3,
    respawnSeconds: 11.0,
    primaryColor: '#443d40',
    accentColor: '#e85d35',
    spell: {
      name: 'Slag Spit',
      castTime: 2.4,
      cooldown: 10.0,
      range: 11.0,
      damage: 18,
      color: '#f97316',
      vfxKind: 'projectile',
    },
  },
  reed_beetle: {
    id: 'reed_beetle',
    shape: 'beetle',
    name: 'Reed Beetle',
    level: 2,
    maxHp: 135,
    damage: 10,
    xpReward: 26,
    goldReward: 6,
    attackRange: 2.4,
    attackCooldown: 1.7,
    speed: 5.2,
    aggroRange: 9.5,
    leashRange: 26.0,
    radius: 0.84,
    height: 1.3,
    respawnSeconds: 11.0,
    primaryColor: '#3f8a6e',
    accentColor: '#8ad9b3',
    spell: {
      name: 'Brine Spit',
      castTime: 2.4,
      cooldown: 10.0,
      range: 11.0,
      damage: 18,
      color: '#38bdf8',
      vfxKind: 'projectile',
    },
  },
  mire_beetle: {
    id: 'mire_beetle',
    shape: 'beetle',
    name: 'Mire Beetle',
    level: 2,
    maxHp: 135,
    damage: 10,
    xpReward: 26,
    goldReward: 6,
    attackRange: 2.4,
    attackCooldown: 1.7,
    speed: 5.2,
    aggroRange: 9.5,
    leashRange: 26.0,
    radius: 0.84,
    height: 1.3,
    respawnSeconds: 11.0,
    primaryColor: '#484a33',
    accentColor: '#8fa349',
    spell: {
      name: 'Bile Spit',
      castTime: 2.4,
      cooldown: 10.0,
      range: 11.0,
      damage: 18,
      color: '#a3e635',
      vfxKind: 'projectile',
    },
  },

  // === Level 3 Camp Monsters (mirrored pairs per row) ===
  fern_crawler: {
    id: 'fern_crawler',
    shape: 'crawler',
    name: 'Fern Crawler',
    level: 3,
    maxHp: 165,
    damage: 13,
    xpReward: 36,
    goldReward: 9,
    attackRange: 2.5,
    attackCooldown: 1.65,
    speed: 5.6,
    aggroRange: 10.0,
    leashRange: 27.0,
    radius: 0.86,
    height: 1.35,
    respawnSeconds: 12.0,
    primaryColor: '#3e8c45',
    accentColor: '#c9e265',
    spell: {
      name: 'Spore Bolt',
      castTime: 2.3,
      cooldown: 9.5,
      range: 13.0,
      damage: 18,
      color: '#a3e635',
      vfxKind: 'projectile',
      debuff: { type: 'dot', id: 'spore_burn', label: 'Spore Toxin', duration: 6.0, interval: 2.0, tickAmount: 6, color: '#a3e635' },
    },
  },
  ash_crawler: {
    id: 'ash_crawler',
    shape: 'crawler',
    name: 'Ash Crawler',
    level: 3,
    maxHp: 165,
    damage: 13,
    xpReward: 36,
    goldReward: 9,
    attackRange: 2.5,
    attackCooldown: 1.65,
    speed: 5.6,
    aggroRange: 10.0,
    leashRange: 27.0,
    radius: 0.86,
    height: 1.35,
    respawnSeconds: 12.0,
    primaryColor: '#524447',
    accentColor: '#ff9642',
    spell: {
      name: 'Cinder Bolt',
      castTime: 2.3,
      cooldown: 9.5,
      range: 13.0,
      damage: 18,
      color: '#fb923c',
      vfxKind: 'projectile',
      debuff: { type: 'dot', id: 'cinder_burn', label: 'Cinder Burn', duration: 6.0, interval: 2.0, tickAmount: 6, color: '#fb923c' },
    },
  },
  brook_wisp: {
    id: 'brook_wisp',
    shape: 'wisp',
    name: 'Brook Wisp',
    level: 3,
    maxHp: 160,
    damage: 13,
    xpReward: 36,
    goldReward: 9,
    attackRange: 2.8,
    attackCooldown: 1.6,
    speed: 5.8,
    aggroRange: 10.5,
    leashRange: 27.0,
    radius: 0.72,
    height: 2.1,
    respawnSeconds: 12.0,
    primaryColor: '#57b5e8',
    accentColor: '#c7f5ff',
    spell: {
      name: 'Frost Pulse',
      castTime: 2.2,
      cooldown: 9.0,
      range: 14.0,
      damage: 20,
      color: '#67e8f9',
      vfxKind: 'projectile',
      debuff: { type: 'modifier', id: 'frost_chill', label: 'Chilled 40%', stat: 'moveSpeed', multiplier: 0.6, duration: 4.0, color: '#67e8f9' },
    },
  },
  mire_wisp: {
    id: 'mire_wisp',
    shape: 'wisp',
    name: 'Mire Wisp',
    level: 3,
    maxHp: 160,
    damage: 13,
    xpReward: 36,
    goldReward: 9,
    attackRange: 2.8,
    attackCooldown: 1.6,
    speed: 5.8,
    aggroRange: 10.5,
    leashRange: 27.0,
    radius: 0.72,
    height: 2.1,
    respawnSeconds: 12.0,
    primaryColor: '#8d6bd6',
    accentColor: '#5eead4',
    spell: {
      name: 'Mire Hex',
      castTime: 2.2,
      cooldown: 9.0,
      range: 14.0,
      damage: 20,
      color: '#c084fc',
      vfxKind: 'projectile',
      debuff: { type: 'modifier', id: 'mire_chill', label: 'Bogged 40%', stat: 'moveSpeed', multiplier: 0.6, duration: 4.0, color: '#c084fc' },
    },
  },

  // === Levels 4–6 Middle Square: North Crossing (Forest) ===
  bramble_wolf: {
    id: 'bramble_wolf',
    shape: 'wolf',
    name: 'Bramble Wolf',
    level: 4,
    maxHp: 205,
    damage: 16,
    xpReward: 52,
    goldReward: 13,
    attackRange: 2.4,
    attackCooldown: 1.5,
    speed: 6.4,
    aggroRange: 11.0,
    leashRange: 30.0,
    radius: 0.8,
    height: 1.45,
    respawnSeconds: 14.0,
    primaryColor: '#6f7378',
    accentColor: '#484b50',
  },
  timber_hound: {
    id: 'timber_hound',
    shape: 'wolf',
    name: 'Timber Hound',
    level: 5,
    maxHp: 245,
    damage: 19,
    xpReward: 68,
    goldReward: 17,
    attackRange: 2.5,
    attackCooldown: 1.45,
    speed: 6.6,
    aggroRange: 11.5,
    leashRange: 30.0,
    radius: 0.88,
    height: 1.6,
    scale: 1.16,
    respawnSeconds: 15.0,
    primaryColor: '#5e4b3c',
    accentColor: '#3d633c',
    spell: {
      name: 'Rending Howl',
      castTime: 2.3,
      cooldown: 9.5,
      range: 14.0,
      damage: 26,
      color: '#a3e635',
      vfxKind: 'shout_ring',
      radius: 10.0,
      debuff: { type: 'dot', id: 'rending_howl', label: 'Thorn Bleed', duration: 6.0, interval: 2.0, tickAmount: 8, color: '#ef4444' },
    },
  },
  briar_bear: {
    id: 'briar_bear',
    shape: 'bear',
    name: 'Briar Bear',
    level: 6,
    isElite: true,
    maxHp: 420,
    damage: 25,
    xpReward: 180,
    goldReward: 55,
    attackRange: 3.1,
    attackCooldown: 1.9,
    speed: 5.8,
    aggroRange: 12.0,
    leashRange: 32.0,
    radius: 1.25,
    height: 2.35,
    respawnSeconds: 40.0, // Respawns within a minute so quest #5 players aren't stuck waiting
    primaryColor: '#6b472b',
    accentColor: '#3f2a19',
    spell: {
      name: 'Briar Tremor',
      castTime: 2.6,
      cooldown: 11.0,
      range: 8.5,
      radius: 8.5,
      damage: 44,
      color: '#f59e0b',
      vfxKind: 'shout_ring',
      debuff: { type: 'stun', id: 'tremor_stun', label: 'Stunned', duration: 1.5, color: '#ffd166' },
    },
  },

  // === Levels 4–6 Middle Square: South Crossing (Ruins) ===
  bone_sentry: {
    id: 'bone_sentry',
    shape: 'skeleton',
    name: 'Bone Sentry',
    level: 4,
    maxHp: 205,
    damage: 16,
    xpReward: 52,
    goldReward: 13,
    attackRange: 2.4,
    attackCooldown: 1.5,
    speed: 5.7,
    aggroRange: 11.0,
    leashRange: 30.0,
    radius: 0.72,
    height: 2.05,
    respawnSeconds: 14.0,
    primaryColor: '#e5dfd1',
    accentColor: '#6d7580',
  },
  dust_reaver: {
    id: 'dust_reaver',
    shape: 'skeleton',
    name: 'Dust Reaver',
    level: 5,
    maxHp: 245,
    damage: 19,
    xpReward: 68,
    goldReward: 17,
    attackRange: 2.6,
    attackCooldown: 1.45,
    speed: 6.0,
    aggroRange: 11.5,
    leashRange: 30.0,
    radius: 0.8,
    height: 2.25,
    scale: 1.12,
    respawnSeconds: 15.0,
    primaryColor: '#d9ceb8',
    accentColor: '#9c4f3b',
    spell: {
      name: 'Ruin Hex',
      castTime: 2.3,
      cooldown: 9.5,
      range: 14.0,
      damage: 26,
      color: '#e85d35',
      vfxKind: 'projectile',
      debuff: { type: 'dot', id: 'ruin_hex', label: 'Ash Decay', duration: 6.0, interval: 2.0, tickAmount: 8, color: '#e85d35' },
    },
  },
  crag_golem: {
    id: 'crag_golem',
    shape: 'golem',
    name: 'Crag Golem',
    level: 6,
    isElite: true,
    maxHp: 420,
    damage: 25,
    xpReward: 180,
    goldReward: 55,
    attackRange: 3.1,
    attackCooldown: 2.0,
    speed: 4.8,
    aggroRange: 12.0,
    leashRange: 32.0,
    radius: 1.22,
    height: 2.85,
    scale: 1.15,
    respawnSeconds: 40.0, // Respawns within a minute so quest #5 players aren't stuck waiting
    primaryColor: '#7a838e',
    accentColor: '#e8a84a',
    spell: {
      name: 'Quake Slam',
      castTime: 2.6,
      cooldown: 11.0,
      range: 8.5,
      radius: 8.5,
      damage: 44,
      color: '#f59e0b',
      vfxKind: 'shout_ring',
      debuff: { type: 'stun', id: 'quake_stun', label: 'Stunned', duration: 1.5, color: '#ffd166' },
    },
  },

  // === Training Dummies (stationary, no XP, inside starter camps) ===
  training_dummy: {
    id: 'training_dummy',
    shape: 'dummy',
    name: 'Training Dummy',
    level: 1,
    maxHp: 500,
    damage: 0,
    xpReward: 0,
    goldReward: 0,
    attackRange: 0,
    attackCooldown: 999,
    speed: 0,
    aggroRange: 0,
    leashRange: 0,
    radius: 0.65,
    height: 1.8,
    respawnSeconds: 3.0,
    primaryColor: '#c2a87a',
    accentColor: '#8b7355',
    isDummy: true,
  },

  // === Active Wild Zones — Predator vs Prey (neutral critters that flee, wolves hunt them) ===
  wild_hare: {
    id: 'wild_hare',
    shape: 'hare',
    name: 'Wild Hare',
    level: 1,
    maxHp: 40,
    damage: 0,
    xpReward: 4,
    goldReward: 1,
    attackRange: 0,
    attackCooldown: 999,
    speed: 7.2,
    aggroRange: 0,
    leashRange: 18.0,
    radius: 0.45,
    height: 0.85,
    respawnSeconds: 14.0,
    primaryColor: '#d9c7a6',
    accentColor: '#8b7355',
    isCritter: true,
    fleeRange: 11.0,
  },
  forest_deer: {
    id: 'forest_deer',
    shape: 'stag',
    name: 'Forest Deer',
    level: 1,
    maxHp: 55,
    damage: 0,
    xpReward: 6,
    goldReward: 1,
    attackRange: 0,
    attackCooldown: 999,
    speed: 7.8,
    aggroRange: 0,
    leashRange: 22.0,
    radius: 0.62,
    height: 1.45,
    respawnSeconds: 16.0,
    primaryColor: '#8b6a3d',
    accentColor: '#e8d5a3',
    isCritter: true,
    fleeRange: 12.0,
  },
  wild_wolf_scout: {
    id: 'wild_wolf_scout',
    shape: 'wolf',
    name: 'Wild Wolf',
    level: 3,
    maxHp: 145,
    damage: 11,
    xpReward: 30,
    goldReward: 7,
    attackRange: 2.3,
    attackCooldown: 1.6,
    speed: 6.8,
    aggroRange: 10.0,
    leashRange: 30.0,
    radius: 0.75,
    height: 1.35,
    respawnSeconds: 14.0,
    primaryColor: '#6b6e72',
    accentColor: '#3d4146',
    isPredator: true,
    huntRange: 18.0,
  },
  // === Active Wild Zones — Roaming Scout (humanoid patrol on road between starter camps) ===
  road_scout: {
    id: 'road_scout',
    shape: 'scout',
    name: 'Road Scout',
    level: 4,
    maxHp: 220,
    damage: 15,
    xpReward: 54,
    goldReward: 14,
    attackRange: 2.4,
    attackCooldown: 1.7,
    speed: 5.4,
    aggroRange: 11.0,
    leashRange: 35.0,
    radius: 0.7,
    height: 1.95,
    respawnSeconds: 18.0,
    primaryColor: '#7a6452',
    accentColor: '#2f80ed',
    isPatrol: true,
    patrolSpeedMult: 0.6,
  },
  // === Active Wild Zones — Humanoid Mob Camp brutes ===
  wild_brigand: {
    id: 'wild_brigand',
    shape: 'brigand',
    name: 'Wild Brigand',
    level: 3,
    maxHp: 175,
    damage: 13,
    xpReward: 38,
    goldReward: 9,
    attackRange: 2.3,
    attackCooldown: 1.8,
    speed: 5.0,
    aggroRange: 10.0,
    leashRange: 26.0,
    radius: 0.7,
    height: 1.9,
    respawnSeconds: 14.0,
    primaryColor: '#5e4a35',
    accentColor: '#c28e2f',
  },
  wild_thug: {
    id: 'wild_thug',
    shape: 'brigand',
    name: 'Ashen Thug',
    level: 4,
    maxHp: 200,
    damage: 16,
    xpReward: 50,
    goldReward: 12,
    attackRange: 2.4,
    attackCooldown: 1.7,
    speed: 5.2,
    aggroRange: 10.5,
    leashRange: 28.0,
    radius: 0.72,
    height: 1.92,
    respawnSeconds: 14.0,
    primaryColor: '#4a3d3d',
    accentColor: '#d64545',
  },
};

// ---------- Shared Customization Option Lists (all races) ----------

export const HAIR_COLORS = [
  { id: 'raven', label: 'Raven', hex: '#23262e' },
  { id: 'espresso', label: 'Dark Brown', hex: '#4a3122' },
  { id: 'chestnut', label: 'Chestnut', hex: '#7a492a' },
  { id: 'auburn', label: 'Auburn', hex: '#a84327' },
  { id: 'blonde', label: 'Golden', hex: '#e0b853' },
  { id: 'silver', label: 'Silver', hex: '#cbd4de' },
  { id: 'emerald', label: 'Pine', hex: '#2d7a53' },
  { id: 'violet', label: 'Amethyst', hex: '#754eb8' },
];

export const OUTFIT_COLORS = [
  { id: 'azure', label: 'Azure', hex: '#2f80ed', trim: '#7cc0ff' },
  { id: 'crimson', label: 'Crimson', hex: '#d64545', trim: '#ff9696' },
  { id: 'emerald', label: 'Emerald', hex: '#279b61', trim: '#7ce2ad' },
  { id: 'amber', label: 'Amber', hex: '#d98a1c', trim: '#ffd275' },
  { id: 'violet', label: 'Violet', hex: '#7b52c7', trim: '#bfa3f7' },
  { id: 'teal', label: 'Teal', hex: '#1d9aa6', trim: '#7de0ea' },
  { id: 'rose', label: 'Rose', hex: '#c74c86', trim: '#ff9ec8' },
  { id: 'slate', label: 'Steel', hex: '#58677a', trim: '#a6b6c9' },
];

export const HAIR_STYLES = [
  { id: 'bald', label: 'Bald', extraHeight: 0.0 },
  { id: 'short', label: 'Short', extraHeight: 0.09 },
  { id: 'spiky', label: 'Spiky', extraHeight: 0.34 },
  { id: 'ponytail', label: 'Ponytail', extraHeight: 0.1 },
];

export const BODY_BUILDS = [
  { id: 'slim', label: 'Slim', scaleX: 0.84, scaleY: 1.06, scaleZ: 0.86 },
  { id: 'average', label: 'Average', scaleX: 1.0, scaleY: 1.0, scaleZ: 1.0 },
  { id: 'stocky', label: 'Stocky', scaleX: 1.24, scaleY: 0.92, scaleZ: 1.18 },
];

export const GENDERS = [
  { id: 'male', label: 'Male', pronouns: 'he/him' },
  { id: 'female', label: 'Female', pronouns: 'she/her' },
];

export const GENDER_IDS = GENDERS.map((g) => g.id);
export const DEFAULT_GENDER_ID = 'male';

// Distinct silhouette multipliers per gender (applied on top of race & build scales)
// Male: taller & broader shoulders/chest | Female: slightly shorter, narrower shoulders, wider hips & distinct chest
export const GENDER_SCALES = {
  male: { height: 1.04, width: 1.07, depth: 1.03, head: 1.03, shoulder: 1.08, hip: 0.96 },
  female: { height: 0.96, width: 0.92, depth: 0.94, head: 0.95, shoulder: 0.92, hip: 1.08 },
};

export function isValidGenderId(genderId) {
  return typeof genderId === 'string' && GENDER_IDS.includes(genderId);
}

export function getGenderSpec(genderId) {
  if (typeof genderId === 'string' && Object.hasOwn(GENDER_SCALES, genderId)) {
    const base = GENDERS.find((g) => g.id === genderId);
    return { id: genderId, label: base ? base.label : genderId, scales: GENDER_SCALES[genderId] };
  }
  return { id: DEFAULT_GENDER_ID, label: 'Male', scales: GENDER_SCALES[DEFAULT_GENDER_ID] };
}

export const DEFAULT_APPEARANCE = {
  race: DEFAULT_RACE_ID,
  gender: DEFAULT_GENDER_ID,
  skin: 1,
  hairStyle: 1,
  hairColor: 1,
  outfit: 0,
  build: 1,
};

export const DEFAULT_NAMES = [
  'Aldric',
  'Lyra',
  'Bram',
  'Sylvie',
  'Kael',
  'Rowan',
  'Talia',
  'Orin',
  'Freya',
  'Garrick',
  'Mira',
  'Torin',
];

export const VALID_WEAPONS = ['sword_shield', 'bow', 'mace', 'wizard_staff', 'warlock_staff', 'greatsword', 'war_scythe', 'druid_staff', 'daggers', 'monk_staff'];
export const QUEST_OBJECTIVE_TYPES = ['defeat_monster'];

/**
 * WebSocket message types shared between client and server.
 */
// Corpse loot system (60s tipped body, sparkle cue, window with coins + 1–4 slots)
export const LOOT = {
  CORPSE_DURATION_MS: 60_000,
  INTERACT_RANGE: 3.2, // within melee range to press F / click
  MAX_SLOTS: 4,
  SPARKLE_COUNT: 8,
};

export const MSG = {
  // Client -> Server
  JOIN: 'join',
  INPUT: 'input',
  USE_ABILITY: 'use_ability',
  QUEST_ACCEPT: 'quest_accept',
  QUEST_COMPLETE: 'quest_complete',
  QUEST_ABANDON: 'quest_abandon',
  TALENT_UPDATE: 'talent_update',
  INVENTORY_EQUIP: 'inventory_equip',
  INVENTORY_UNEQUIP: 'inventory_unequip',
  INVENTORY_USE: 'inventory_use',
  INVENTORY_DROP: 'inventory_drop',
  LOOT_OPEN: 'loot_open',
  LOOT_TAKE: 'loot_take',
  LOOT_TAKE_ALL: 'loot_take_all',
  FISHING_START: 'fishing_start',
  FISHING_CANCEL: 'fishing_cancel',
  FISHING_RESULT: 'fishing_result',
  GATHERING_START: 'gathering_start',
  GATHERING_CANCEL: 'gathering_cancel',
  CRAFT_REQUEST: 'craft_request',
  PING: 'ping',

  // Server -> Client
  WELCOME: 'welcome',
  SNAPSHOT: 'snapshot',
  PLAYER_JOIN: 'player_join',
  PLAYER_LEAVE: 'player_leave',
  COMBAT_EVENT: 'combat_event',
  ABILITY_ERROR: 'ability_error',
  QUEST_STATE: 'quest_state', // Sent ONLY to the owning player on join & state change
  QUEST_EVENT: 'quest_event',
  TALENT_STATE: 'talent_state', // Sent ONLY to the owning player on join, level-up & apply
  INVENTORY_STATE: 'inventory_state', // Sent ONLY to the owning player on join & change
  LOOT_STATE: 'loot_state', // corpse-window payload (coins + 1–4 slots)
  FISHING_STATE: 'fishing_state',
  FISHING_BITE: 'fishing_bite',
  GATHERING_STATE: 'gathering_state',
  GATHERING_RESULT: 'gathering_result',
  PROFESSION_STATE: 'profession_state',
  CRAFT_RESULT: 'craft_result',
  PONG: 'pong',
  ERROR: 'error',
};

/** XP required to advance from `level` to `level + 1`. */
export function xpForLevel(level = 1) {
  const lv = Math.max(1, Math.floor(level));
  return Math.round(300 * Math.pow(1.42, lv - 1));
}

// ---------- Professions (4: Timbering, Mining, Fishing, Crafting — levels 1–50, XP=100*N^1.5) ----------
export const PROFESSIONS = {
  timbering: { id: 'timbering', name: 'Timbering', label: 'Timbering', description: 'Fell trees for logs and timber.', icon: 'axe', color: '#22c55e' },
  mining: { id: 'mining', name: 'Mining', label: 'Mining', description: 'Extract ores from mineral veins.', icon: 'pickaxe', color: '#94a3b8' },
  fishing: { id: 'fishing', name: 'Fishing', label: 'Fishing', description: 'Catch fish from lakes and rivers.', icon: 'fish', color: '#38bdf8' },
  crafting: { id: 'crafting', name: 'Crafting', label: 'Crafting', description: 'Combine materials into gear and goods.', icon: 'hammer', color: '#f59e0b' },
};

export const PROFESSION_IDS = Object.keys(PROFESSIONS);
export const PROFESSION_MAX_LEVEL = 50;

export function professionXpForLevel(level = 1) {
  const n = Math.max(1, Math.floor(level));
  return Math.floor(100 * Math.pow(n, 1.5));
}

export function professionTotalXpForLevel(level = 1) {
  let total = 0;
  const lv = Math.max(1, Math.floor(level));
  for (let i = 1; i < lv; i++) total += professionXpForLevel(i);
  return total;
}

export function professionLevelForXp(totalXp = 0) {
  let xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < PROFESSION_MAX_LEVEL) {
    const need = professionXpForLevel(level);
    if (xp < need) break;
    xp -= need;
    level++;
  }
  return level;
}

export function getProfessionSpec(profId) {
  if (typeof profId === 'string' && Object.hasOwn(PROFESSIONS, profId)) return PROFESSIONS[profId];
  return null;
}

export function createDefaultProfessions() {
  const out = {};
  for (const id of PROFESSION_IDS) {
    out[id] = { level: 1, xp: 0, xpToNext: professionXpForLevel(1) };
  }
  return out;
}

export function addProfessionXp(profState, amount) {
  if (!profState || !Number.isFinite(amount) || amount <= 0) return { leveled: false, levelsGained: 0 };
  profState.xp += Math.floor(amount);
  let leveled = false;
  let gained = 0;
  while (profState.level < PROFESSION_MAX_LEVEL) {
    const need = professionXpForLevel(profState.level);
    if (profState.xp < need) break;
    profState.xp -= need;
    profState.level++;
    leveled = true;
    gained++;
  }
  if (profState.level >= PROFESSION_MAX_LEVEL) {
    profState.xp = 0;
    profState.xpToNext = 0;
  } else {
    profState.xpToNext = professionXpForLevel(profState.level) - profState.xp;
  }
  if (!leveled && profState.level < PROFESSION_MAX_LEVEL) {
    profState.xpToNext = professionXpForLevel(profState.level) - profState.xp;
  }
  return { leveled, levelsGained: gained, newLevel: profState.level };
}

// ---------- Gathering System (4-sec channel, 3u range, 45s respawn, shake) ----------
export const GATHERING = {
  INTERACT_RANGE: 3.0,
  GATHER_SECONDS: 4.0,
  RESPAWN_SECONDS: 45.0,
  SHAKE_AMPLITUDE: 0.12,
};

export const GATHERING_NODES = {
  oak_tree: { id: 'oak_tree', name: 'Oak Tree', kind: 'oak_tree', profession: 'timbering', levelReq: 1, xp: 12, dropItemId: 'oak_log', dropQty: [1, 1], color: '#8b5a2b' },
  pine_tree: { id: 'pine_tree', name: 'Pine Tree', kind: 'pine_tree', profession: 'timbering', levelReq: 5, xp: 18, dropItemId: 'pine_log', dropQty: [1, 1], color: '#3f6212' },
  willow_tree: { id: 'willow_tree', name: 'Willow Tree', kind: 'willow_tree', profession: 'timbering', levelReq: 15, xp: 28, dropItemId: 'willow_log', dropQty: [1, 2], color: '#65a30d' },
  ancient_tree: { id: 'ancient_tree', name: 'Ancient Tree', kind: 'ancient_tree', profession: 'timbering', levelReq: 25, xp: 45, dropItemId: 'ancient_log', dropQty: [1, 2], color: '#a16207' },
  copper_vein: { id: 'copper_vein', name: 'Copper Vein', kind: 'copper_vein', profession: 'mining', levelReq: 1, xp: 12, dropItemId: 'copper_ore', dropQty: [1, 2], color: '#b45309' },
  iron_vein: { id: 'iron_vein', name: 'Iron Vein', kind: 'iron_vein', profession: 'mining', levelReq: 10, xp: 24, dropItemId: 'iron_ore', dropQty: [1, 2], color: '#64748b' },
  silver_vein: { id: 'silver_vein', name: 'Silver Vein', kind: 'silver_vein', profession: 'mining', levelReq: 20, xp: 36, dropItemId: 'silver_ore', dropQty: [1, 2], color: '#94a3b8' },
  mithril_vein: { id: 'mithril_vein', name: 'Mithril Vein', kind: 'mithril_vein', profession: 'mining', levelReq: 30, xp: 55, dropItemId: 'mithril_ore', dropQty: [1, 1], color: '#38bdf8' },
  // All trees & rocks are harvestable (reuse existing mats, keep level gates, faster respawn for commons)
  leafy_tree: { id: 'leafy_tree', name: 'Leafy Tree', kind: 'leafy_tree', profession: 'timbering', levelReq: 1, xp: 10, dropItemId: 'oak_log', dropQty: [1, 1], color: '#8b5a2b', respawnSec: 20 },
  fallen_log: { id: 'fallen_log', name: 'Fallen Log', kind: 'fallen_log', profession: 'timbering', levelReq: 1, xp: 10, dropItemId: 'oak_log', dropQty: [1, 1], color: '#8b5a2b', respawnSec: 20 },
  stump: { id: 'stump', name: 'Tree Stump', kind: 'stump', profession: 'timbering', levelReq: 1, xp: 10, dropItemId: 'oak_log', dropQty: [1, 1], color: '#8b5a2b', respawnSec: 20 },
  dead_tree: { id: 'dead_tree', name: 'Dead Tree', kind: 'dead_tree', profession: 'timbering', levelReq: 5, xp: 16, dropItemId: 'pine_log', dropQty: [1, 1], color: '#3f6212', respawnSec: 25 },
  twisted_tree: { id: 'twisted_tree', name: 'Twisted Tree', kind: 'twisted_tree', profession: 'timbering', levelReq: 15, xp: 24, dropItemId: 'willow_log', dropQty: [1, 2], color: '#65a30d', respawnSec: 35 },
  rock: { id: 'rock', name: 'Rock', kind: 'rock', profession: 'mining', levelReq: 1, xp: 10, dropItemId: 'copper_ore', dropQty: [1, 1], color: '#b45309', respawnSec: 20 },
  boulder: { id: 'boulder', name: 'Boulder', kind: 'boulder', profession: 'mining', levelReq: 10, xp: 20, dropItemId: 'iron_ore', dropQty: [1, 2], color: '#64748b', respawnSec: 35 },
  ash_rock: { id: 'ash_rock', name: 'Ashen Rock', kind: 'ash_rock', profession: 'mining', levelReq: 10, xp: 20, dropItemId: 'iron_ore', dropQty: [1, 2], color: '#64748b', respawnSec: 35 },
  moss_rock: { id: 'moss_rock', name: 'Mossy Rock', kind: 'moss_rock', profession: 'mining', levelReq: 20, xp: 30, dropItemId: 'silver_ore', dropQty: [1, 1], color: '#94a3b8', respawnSec: 40 },
  field_stones: { id: 'field_stones', name: 'Field Stones', kind: 'field_stones', profession: 'mining', levelReq: 1, xp: 8, dropItemId: 'copper_ore', dropQty: [1, 1], color: '#b45309', respawnSec: 18 },
  // ── Active Wild Zones — Harvestable wild nodes (glow herbs / ore / ancient ruin buffs) ──
  sunbloom_herb: { id: 'sunbloom_herb', name: 'Sunbloom Herb', kind: 'sunbloom_herb', profession: 'crafting', levelReq: 1, xp: 14, dropItemId: 'sunbloom_petal', dropQty: [1, 2], color: '#facc15', respawnSec: 55, buff: { id: 'sunbloom_vigor', label: 'Sunbloom Vigor', stat: 'moveSpeed', multiplier: 1.12, duration: 60, color: '#fde68a' } },
  mooncap_herb: { id: 'mooncap_herb', name: 'Mooncap', kind: 'mooncap_herb', profession: 'crafting', levelReq: 5, xp: 16, dropItemId: 'mooncap_spore', dropQty: [1, 2], color: '#a5b4fc', respawnSec: 55, buff: { id: 'mooncap_focus', label: 'Mooncap Focus', stat: 'damageDealt', multiplier: 1.08, duration: 60, color: '#c4b5fd' } },
  ember_shroom: { id: 'ember_shroom', name: 'Ember Shroom', kind: 'ember_shroom', profession: 'crafting', levelReq: 8, xp: 18, dropItemId: 'ember_shroom_item', dropQty: [1, 1], color: '#fb923c', respawnSec: 60, buff: { id: 'ember_warmth', label: 'Ember Warmth', stat: 'damageTaken', multiplier: 0.92, duration: 60, color: '#ff8c42' } },
  glimmer_vein: { id: 'glimmer_vein', name: 'Glimmer Vein', kind: 'glimmer_vein', profession: 'mining', levelReq: 1, xp: 14, dropItemId: 'glimmer_ore', dropQty: [1, 2], color: '#5eead4', respawnSec: 50 },
  ancient_rune: { id: 'ancient_rune', name: 'Ancient Rune', kind: 'ancient_rune', profession: 'crafting', levelReq: 1, xp: 20, dropItemId: 'ancient_rune_fragment', dropQty: [1, 1], color: '#fbbf24', respawnSec: 90, buff: { id: 'rune_ward', label: 'Rune Ward +12% HP', stat: 'maxHealth', multiplier: 1.12, duration: 120, color: '#fde68a' } },
};

export function getGatheringNodeSpec(nodeId) {
  if (typeof nodeId === 'string' && Object.hasOwn(GATHERING_NODES, nodeId)) return GATHERING_NODES[nodeId];
  // Also allow lookup by kind
  for (const spec of Object.values(GATHERING_NODES)) {
    if (spec.kind === nodeId) return spec;
  }
  return null;
}

// ---------- Crafting Recipes (K window) ----------
export const RECIPES = [
  { id: 'craft_health_draught', name: 'Health Draught', profession: 'crafting', levelReq: 1, xp: 15, inputs: [{ itemId: 'oak_log', qty: 2 }, { itemId: 'copper_ore', qty: 1 }], output: { itemId: 'health_draught', qty: 1 } },
  { id: 'craft_mana_draught', name: 'Mana Draught', profession: 'crafting', levelReq: 1, xp: 15, inputs: [{ itemId: 'oak_log', qty: 2 }, { itemId: 'copper_ore', qty: 1 }], output: { itemId: 'mana_draught', qty: 1 } },
  { id: 'craft_iron_blade', name: 'Iron Blade (Crafted)', profession: 'crafting', levelReq: 5, xp: 25, inputs: [{ itemId: 'pine_log', qty: 3 }, { itemId: 'iron_ore', qty: 4 }], output: { itemId: 'iron_blade', qty: 1 } },
  { id: 'craft_chain_vest', name: 'Chain Vest (Crafted)', profession: 'crafting', levelReq: 10, xp: 35, inputs: [{ itemId: 'iron_ore', qty: 6 }, { itemId: 'copper_ore', qty: 4 }], output: { itemId: 'chain_vest', qty: 1 } },
  { id: 'craft_silver_band', name: 'Silver Band (Crafted)', profession: 'crafting', levelReq: 15, xp: 45, inputs: [{ itemId: 'silver_ore', qty: 4 }, { itemId: 'willow_log', qty: 3 }], output: { itemId: 'silver_band', qty: 1 } },
  { id: 'craft_glacite_pendant', name: 'Glacite Pendant (Crafted)', profession: 'crafting', levelReq: 25, xp: 70, inputs: [{ itemId: 'ancient_log', qty: 4 }, { itemId: 'mithril_ore', qty: 3 }], output: { itemId: 'glacite_pendant', qty: 1 } },
];

export function getRecipeSpec(recipeId) {
  return RECIPES.find((r) => r.id === recipeId) || null;
}

export function validateRecipeInputs(inventoryBag, recipe) {
  if (!recipe || !Array.isArray(recipe.inputs)) return { ok: false, error: 'Invalid recipe.' };
  // Count available per itemId
  const counts = new Map();
  for (const slot of inventoryBag) {
    if (slot && slot.itemId) {
      counts.set(slot.itemId, (counts.get(slot.itemId) || 0) + slot.qty);
    }
  }
  for (const inp of recipe.inputs) {
    const have = counts.get(inp.itemId) || 0;
    if (have < inp.qty) return { ok: false, error: 'Missing materials: need ' + inp.qty + 'x ' + inp.itemId };
  }
  return { ok: true };
}

// ---------- Helpers & Shared Validation ----------

export function getRaceSpec(raceId) {
  if (typeof raceId === 'string' && Object.hasOwn(RACES, raceId)) {
    return RACES[raceId];
  }
  return RACES[DEFAULT_RACE_ID];
}

export function getRacialAbilitySpec(raceId) {
  const race = getRaceSpec(raceId);
  if (race.racialAbilityId && Object.hasOwn(ABILITIES, race.racialAbilityId)) {
    return ABILITIES[race.racialAbilityId];
  }
  return null;
}

export function getTeamIdForRace(raceId) {
  return getRaceSpec(raceId).team;
}

export function getTeamSpec(teamId) {
  if (typeof teamId === 'string' && Object.hasOwn(TEAMS, teamId)) {
    return TEAMS[teamId];
  }
  return TEAMS[RACES[DEFAULT_RACE_ID].team];
}

/**
 * Dynamically filter `RACES` by team (never hard-coded) so adding a race to
 * `RACES` shows up under its team automatically in counterpart order.
 */
export function getRacesForTeam(teamId) {
  return Object.values(RACES).filter((r) => r.team === teamId);
}

/**
 * Swap an appearance to `targetTeamId`:
 * - If already on `targetTeamId`, returns a normalized copy unchanged.
 * - Otherwise swaps `race` to its counterpart on `targetTeamId` (or that team's first race).
 * - Keeps hair style, hair color, outfit, and body build unchanged.
 * - Keeps `skin` index if valid for the new race's palette, or resets to index 0 if shorter.
 * - Never adds `team` to the appearance object (race always decides team).
 */
export function switchAppearanceTeam(rawAppearance, targetTeamId) {
  const clean = normalizeAppearance(rawAppearance);
  const currentRace = getRaceSpec(clean.race);
  if (currentRace.team === targetTeamId) {
    return clean;
  }
  const teamRaces = getRacesForTeam(targetTeamId);
  if (teamRaces.length === 0) {
    return clean;
  }
  const counterpart =
    currentRace.counterpart &&
    Object.hasOwn(RACES, currentRace.counterpart) &&
    RACES[currentRace.counterpart].team === targetTeamId
      ? RACES[currentRace.counterpart]
      : teamRaces[0];

  const nextSkin = clean.skin < counterpart.skinPalette.length ? clean.skin : 0;
  return {
    ...clean,
    race: counterpart.id,
    skin: nextSkin,
  };
}

/** True only when `raceId` is an existing playable race key in `RACES`. */
export function isValidRaceId(raceId) {
  return typeof raceId === 'string' && Object.hasOwn(RACES, raceId);
}

export function getClassSpec(classId) {
  if (typeof classId === 'string' && Object.hasOwn(CLASSES, classId)) {
    return CLASSES[classId];
  }
  return CLASSES[DEFAULT_CLASS_ID];
}

/** Return the role-specific resource spec for a class (defaults to Mana). */
export function getResourceSpec(classId) {
  const cls = getClassSpec(classId);
  if (cls.resource && Object.hasOwn(RESOURCES, cls.resource)) {
    return RESOURCES[cls.resource];
  }
  return RESOURCES.mana;
}

/**
 * Dynamically filter `CLASSES` for a given team: returns all shared classes
 * (no `team` field) plus any exclusive classes whose `team === teamId`.
 */
export function getClassesForTeam(teamId) {
  return Object.values(CLASSES).filter((c) => !c.team || c.team === teamId);
}

/** Return only the exclusive class definitions restricted to `teamId`. */
export function getExclusiveClassesForTeam(teamId) {
  return Object.values(CLASSES).filter((c) => c.team === teamId);
}

/** True when `classId` exists and is allowed for `teamId` (shared or matching team). */
export function isClassAllowedForTeam(classId, teamId) {
  if (typeof classId !== 'string' || !Object.hasOwn(CLASSES, classId)) return false;
  const cls = CLASSES[classId];
  return !cls.team || cls.team === teamId;
}

/**
 * Resolve a class choice when switching to `targetTeamId`:
 * - Keeps shared classes (no `team`) unchanged.
 * - Keeps exclusive classes already belonging to `targetTeamId`.
 * - Swaps opposite-team exclusive classes to their `counterpart` (or first allowed class).
 */
export function switchClassTeam(rawClassId, targetTeamId) {
  const cleanId = normalizeClassId(rawClassId);
  const cls = getClassSpec(cleanId);
  if (!cls.team || cls.team === targetTeamId) {
    return cls.id;
  }
  if (
    cls.counterpart &&
    Object.hasOwn(CLASSES, cls.counterpart) &&
    (!CLASSES[cls.counterpart].team || CLASSES[cls.counterpart].team === targetTeamId)
  ) {
    return cls.counterpart;
  }
  const allowed = getClassesForTeam(targetTeamId);
  return allowed.length > 0 ? allowed[0].id : DEFAULT_CLASS_ID;
}

/**
 * Normalize a saved/loaded class id for a character's team (derived from race),
 * swapping any opposite-team exclusive class to its counterpart automatically.
 */
export function normalizeClassIdForTeam(rawClassId, teamId) {
  const cleanId = normalizeClassId(rawClassId);
  if (!teamId) return cleanId;
  return switchClassTeam(cleanId, teamId);
}

/**
 * Startup validation for `CLASSES` data:
 * - Every optional `team` must exist in `teamMap`.
 * - Every `counterpart` must exist in `classMap`, not be self, point back
 *   mutually (`cp.counterpart === cls.id`), and live on the opposite team.
 * - Every class ability reference must exist in `abilityMap`.
 */
export function validateClasses(classMap = CLASSES, teamMap = TEAMS, abilityMap = ABILITIES) {
  const errors = [];
  for (const [key, cls] of Object.entries(classMap)) {
    if (!cls || typeof cls !== 'object') {
      errors.push(`Class entry "${key}" is not an object.`);
      continue;
    }
    const id = cls.id || key;
    const hasTeam = cls.team !== undefined && cls.team !== null;
    if (hasTeam && (typeof cls.team !== 'string' || !Object.hasOwn(teamMap, cls.team))) {
      errors.push(`Class "${id}" references unknown team "${cls.team}".`);
    }

    const hasCounterpart = cls.counterpart !== undefined && cls.counterpart !== null;
    if (hasCounterpart) {
      if (typeof cls.counterpart !== 'string' || !Object.hasOwn(classMap, cls.counterpart)) {
        errors.push(`Class "${id}" references unknown counterpart class "${cls.counterpart}".`);
      } else if (cls.counterpart === key) {
        errors.push(`Class "${id}" cannot list itself as its own counterpart.`);
      } else {
        const cp = classMap[cls.counterpart];
        if (cp.counterpart !== key) {
          errors.push(
            `Class "${id}" lists counterpart "${cls.counterpart}", but "${cls.counterpart}" does not point back to "${id}".`,
          );
        }
        if (!hasTeam || !cp.team) {
          errors.push(
            `Counterpart classes "${id}" and "${cls.counterpart}" must both declare a team.`,
          );
        } else if (cls.team === cp.team) {
          errors.push(
            `Counterpart classes "${id}" and "${cls.counterpart}" must be on opposite teams (both are "${cls.team}").`,
          );
        }
      }
    }

    if (abilityMap && Array.isArray(cls.abilities)) {
      for (const abId of cls.abilities) {
        if (!Object.hasOwn(abilityMap, abId)) {
          errors.push(`Class "${id}" references unknown ability "${abId}".`);
        }
      }
    }

    if (cls.resource !== undefined && !Object.hasOwn(RESOURCES, cls.resource)) {
      errors.push(`Class "${id}" references unknown resource "${cls.resource}".`);
    }
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Compute authoritative max HP, max resource (`maxMp`), starting resource (`startMp`),
 * and passive racial damage-taken multiplier by combining class base stats, level growth
 * (+14 HP per level; +8 max resource when resource scales with level), and racial bonus.
 */
export function computePlayerStats(classId, raceId, level = 1) {
  const cls = getClassSpec(classId);
  const res = getResourceSpec(cls.id);
  const race = getRaceSpec(raceId);
  const extraLevels = Math.max(0, Math.floor(level) - 1);
  let maxHp = cls.baseStats.maxHp + extraLevels * 14;
  let maxMp = cls.baseStats.maxMp + (res.scalesWithLevel ? extraLevels * 8 : 0);
  let damageTakenMult = 1.0;

  if (race.bonus.stat === 'maxHp') {
    maxHp = Math.round(maxHp * (1 + race.bonus.percent / 100));
  } else if (race.bonus.stat === 'maxMp') {
    maxMp = Math.round(maxMp * (1 + race.bonus.percent / 100));
  } else if (race.bonus.stat === 'damageReduction') {
    damageTakenMult = 1 - race.bonus.percent / 100;
  }

  const startMp = res.startsFull ? maxMp : 0;
  return { maxHp, maxMp, startMp, resourceId: res.id, damageTakenMult };
}

export function validatePlayerName(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Name must be text.' };
  }
  const trimmed = raw.trim();
  if (trimmed.length < PLAYER.MIN_NAME_LENGTH) {
    return {
      ok: false,
      error: `Name must be at least ${PLAYER.MIN_NAME_LENGTH} characters.`,
    };
  }
  if (trimmed.length > PLAYER.MAX_NAME_LENGTH) {
    return {
      ok: false,
      error: `Name must be ${PLAYER.MAX_NAME_LENGTH} characters or fewer.`,
    };
  }
  if (!NAME_PATTERN.test(trimmed)) {
    return {
      ok: false,
      error: 'Name can only contain letters, numbers, and spaces.',
    };
  }
  return { ok: true, value: trimmed };
}

export function validateClassId(raw, teamId = null) {
  if (typeof raw !== 'string' || !Object.hasOwn(CLASSES, raw)) {
    return { ok: false, error: 'Invalid class selection.' };
  }
  const cls = CLASSES[raw];
  if (teamId && cls.team && cls.team !== teamId) {
    const ownerName = Object.hasOwn(TEAMS, cls.team) ? TEAMS[cls.team].name : cls.team;
    return { ok: false, error: `${cls.name} is exclusive to the ${ownerName} team.` };
  }
  return { ok: true, value: raw };
}

export function normalizeClassId(raw) {
  if (typeof raw === 'string' && Object.hasOwn(CLASSES, raw)) {
    return raw;
  }
  return DEFAULT_CLASS_ID;
}

export function validateAppearance(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Missing or invalid character appearance.' };
  }

  const raceId = raw.race;
  if (typeof raceId !== 'string' || !Object.hasOwn(RACES, raceId)) {
    return { ok: false, error: 'Invalid race selection.' };
  }
  const raceSpec = RACES[raceId];

  if (raw.gender !== undefined && raw.gender !== null) {
    if (typeof raw.gender !== 'string' || !GENDER_IDS.includes(raw.gender)) {
      return { ok: false, error: 'Invalid gender selection.' };
    }
  }

  const checks = [
    { key: 'skin', label: 'skin color', list: raceSpec.skinPalette },
    { key: 'hairStyle', label: 'hair style', list: HAIR_STYLES },
    { key: 'hairColor', label: 'hair color', list: HAIR_COLORS },
    { key: 'outfit', label: 'outfit color', list: OUTFIT_COLORS },
    { key: 'build', label: 'body build', list: BODY_BUILDS },
  ];

  const clean = { race: raceId, gender: isValidGenderId(raw.gender) ? raw.gender : DEFAULT_GENDER_ID };
  for (const { key, label, list } of checks) {
    const val = raw[key];
    if (!Number.isInteger(val) || val < 0 || val >= list.length) {
      return { ok: false, error: `Invalid ${label} selection.` };
    }
    clean[key] = val;
  }

  return { ok: true, value: clean };
}

export function normalizeAppearance(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APPEARANCE };
  }

  const raceId =
    typeof raw.race === 'string' && Object.hasOwn(RACES, raw.race)
      ? raw.race
      : DEFAULT_RACE_ID;
  const raceSpec = RACES[raceId];

  const cleanIndex = (val, list, fallback) =>
    Number.isInteger(val) && val >= 0 && val < list.length
      ? val
      : Math.min(fallback, list.length - 1);

  const genderId = isValidGenderId(raw.gender) ? raw.gender : DEFAULT_GENDER_ID;

  return {
    race: raceId,
    gender: genderId,
    skin: cleanIndex(raw.skin, raceSpec.skinPalette, DEFAULT_APPEARANCE.skin),
    hairStyle: cleanIndex(raw.hairStyle, HAIR_STYLES, DEFAULT_APPEARANCE.hairStyle),
    hairColor: cleanIndex(raw.hairColor, HAIR_COLORS, DEFAULT_APPEARANCE.hairColor),
    outfit: cleanIndex(raw.outfit, OUTFIT_COLORS, DEFAULT_APPEARANCE.outfit),
    build: cleanIndex(raw.build, BODY_BUILDS, DEFAULT_APPEARANCE.build),
  };
}

/**
 * Create a random appearance. When `teamId` is passed, picks strictly from that
 * team's races so Randomize never switches the player's chosen team.
 */
export function createRandomAppearance(teamId = null) {
  const pick = (list) => Math.floor(Math.random() * list.length);
  const pool = teamId ? getRacesForTeam(teamId).map((r) => r.id) : RACE_IDS;
  const raceList = pool.length > 0 ? pool : RACE_IDS;
  const race = raceList[pick(raceList)];
  const raceSpec = RACES[race];
  return {
    race,
    gender: GENDER_IDS[pick(GENDER_IDS)],
    skin: pick(raceSpec.skinPalette),
    hairStyle: pick(HAIR_STYLES),
    hairColor: pick(HAIR_COLORS),
    outfit: pick(OUTFIT_COLORS),
    build: pick(BODY_BUILDS),
  };
}

export function pickRandomClassId(teamId = null) {
  const pool = teamId ? getClassesForTeam(teamId).map((c) => c.id) : CLASS_IDS;
  const list = pool.length > 0 ? pool : CLASS_IDS;
  return list[Math.floor(Math.random() * list.length)];
}

// ---------- Inventory, Equipment, Quality Tiers & Drop Tables ----------
// Pure data: adding a new item only requires ONE entry in `ITEMS` below
// and (if dropped by monsters) ONE `{ itemId, chance }` line in `MONSTER_DROP_TABLES`.

export const INVENTORY_CONFIG = {
  BAG_COLS: 6,
  BAG_ROWS: 4,
  BAG_SIZE: 24,
  CONSUMABLE_MAX_STACK: 20,
  MATERIAL_MAX_STACK: 99,
  CONSUMABLE_COOLDOWN_SEC: 30,
};

export const ITEM_QUALITIES = {
  crude: {
    id: 'crude',
    label: 'Crude',
    color: '#9ca3af',
    borderColor: '#9ca3af',
    tintStrength: 0.44,
    emissiveStrength: 0.0,
    order: 0,
  },
  refined: {
    id: 'refined',
    label: 'Refined',
    color: '#34d399',
    borderColor: '#22c55e',
    tintStrength: 0.56,
    emissiveStrength: 0.14,
    order: 1,
  },
  fine: {
    id: 'fine',
    label: 'Fine',
    color: '#60a5fa',
    borderColor: '#3b82f6',
    tintStrength: 0.64,
    emissiveStrength: 0.24,
    order: 2,
  },
  relic: {
    id: 'relic',
    label: 'Relic',
    color: '#fbbf24',
    borderColor: '#f59e0b',
    tintStrength: 0.72,
    emissiveStrength: 0.36,
    order: 3,
  },
};

export const ITEM_QUALITY_IDS = Object.keys(ITEM_QUALITIES);

export const EQUIPMENT_SLOTS = ['weapon', 'chest', 'boots', 'ring', 'amulet'];

export const EQUIPMENT_SLOT_LABELS = {
  weapon: 'Weapon',
  chest: 'Chest',
  boots: 'Boots',
  ring: 'Ring',
  amulet: 'Amulet',
};

export const ITEM_TYPES = [
  'weapon',
  'chest',
  'boots',
  'ring',
  'amulet',
  'consumable',
  'material',
  'fish',
];

export const ITEM_TYPE_LABELS = {
  weapon: 'Weapon',
  chest: 'Chest',
  boots: 'Boots',
  ring: 'Ring',
  amulet: 'Amulet',
  consumable: 'Consumable',
  material: 'Material',
  fish: 'Fish',
};

export const EQUIPMENT_STAT_KEYS = ['damage', 'armor', 'maxHealth', 'maxMana', 'healing'];

export const EQUIPMENT_STAT_LABELS = {
  damage: 'Damage',
  armor: 'Armor',
  maxHealth: 'Max Health',
  maxMana: 'Max Mana',
  healing: 'Healing',
};

export const ITEMS = {
  // ===== Consumables (stack to 20, share 30s cooldown) =====
  minor_health_draught: {
    id: 'minor_health_draught',
    name: 'Minor Health Draught',
    type: 'consumable',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: { kind: 'heal', amount: 50 },
    stackable: true,
    maxStack: 20,
    description: 'A bitter herbal tonic that knits shallow scrapes right away.',
  },
  minor_mana_draught: {
    id: 'minor_mana_draught',
    name: 'Minor Mana Draught',
    type: 'consumable',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: { kind: 'mana', amount: 50 },
    stackable: true,
    maxStack: 20,
    description: 'Cool spring water steeped with luminous moss to restore energy.',
  },
  health_draught: {
    id: 'health_draught',
    name: 'Health Draught',
    type: 'consumable',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: { kind: 'heal', amount: 150 },
    stackable: true,
    maxStack: 20,
    description: 'A hearty crimson philter brewed by field apothecaries.',
  },
  mana_draught: {
    id: 'mana_draught',
    name: 'Mana Draught',
    type: 'consumable',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: { kind: 'mana', amount: 150 },
    stackable: true,
    maxStack: 20,
    description: 'Distilled dewglass essence that briskly refills depleted reserves.',
  },
  greater_health_draught: {
    id: 'greater_health_draught',
    name: 'Greater Health Draught',
    type: 'consumable',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: { kind: 'heal', amount: 280 },
    stackable: true,
    maxStack: 20,
    description: 'Rich amber-red distillate prized by crossing wardens.',
  },
  greater_mana_draught: {
    id: 'greater_mana_draught',
    name: 'Greater Mana Draught',
    type: 'consumable',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: { kind: 'mana', amount: 260 },
    stackable: true,
    maxStack: 20,
    description: 'Shimmering sapphire elixir that surges with calm focus.',
  },

  // ===== Materials (stack to 99; reserved for future crafting) =====
  slime_gel: {
    id: 'slime_gel',
    name: 'Slime Gel',
    type: 'material',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Thick, springy ooze harvested from defeated slimes.',
  },
  chitin_shard: {
    id: 'chitin_shard',
    name: 'Chitin Shard',
    type: 'material',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Curved plate of tough beetle carapace with rough edges.',
  },
  crawler_spore: {
    id: 'crawler_spore',
    name: 'Crawler Spore',
    type: 'material',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Pungent pod that glints faintly when shaken.',
  },
  wolf_pelt: {
    id: 'wolf_pelt',
    name: 'Wolf Pelt',
    type: 'material',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Warm, coarse fur suited for heavy coats and boot linings.',
  },
  wisp_dust: {
    id: 'wisp_dust',
    name: 'Wisp Dust',
    type: 'material',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Fine iridescent powder drifting with residual sparks.',
  },
  ancient_bone: {
    id: 'ancient_bone',
    name: 'Ancient Bone',
    type: 'material',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Weather-worn marrow bone salvaged from ruined crossings.',
  },
  briar_heart: {
    id: 'briar_heart',
    name: 'Briar Heart',
    type: 'material',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'A knotted knotwood core humming with wild vigor.',
  },
  crag_core: {
    id: 'crag_core',
    name: 'Crag Core',
    type: 'material',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Dense basalt nodule still warm from deep-earth pressure.',
  },

  // ===== Class Starter Weapons — Crude (7; no class restrictions) =====
  recruit_sword_shield: {
    id: 'recruit_sword_shield',
    name: "Recruit's Sword & Shield",
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 3, armor: 2 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Standard camp-issue blade and round wooden buckler.',
  },
  scout_shortbow: {
    id: 'scout_shortbow',
    name: "Scout's Shortbow",
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Supple yew bow strung for trail scouts and outriders.',
  },
  acolyte_mace: {
    id: 'acolyte_mace',
    name: "Acolyte's Mace",
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 2, healing: 3 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'A modest brass-capped mace carried by novice menders.',
  },
  apprentice_crystal_staff: {
    id: 'apprentice_crystal_staff',
    name: 'Apprentice Crystal Staff',
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Slender birch staff tipped with a pale practice prism.',
  },
  apprentice_hexbone_rod: {
    id: 'apprentice_hexbone_rod',
    name: 'Apprentice Hexbone Rod',
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Charred ash rod bound in duskthread and carved bone.',
  },
  initiate_greatsword: {
    id: 'initiate_greatsword',
    name: "Initiate's Greatsword",
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Long iron training greatsword stamped with the dawn crest.',
  },
  initiate_war_scythe: {
    id: 'initiate_war_scythe',
    name: "Initiate's War Scythe",
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Curved iron training scythe etched with cinder marks.',
  },
  apprentice_living_branch: {
    id: 'apprentice_living_branch',
    name: 'Apprentice Living Branch',
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 3, healing: 2 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Gnarled sapling capped with budding moss — humming with shy verdure.',
  },
  recruit_daggers: {
    id: 'recruit_daggers',
    name: "Recruit's Twin Daggers",
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Matched short daggers issued to sparrows of the Veiled Hand.',
  },
  initiate_monk_staff: {
    id: 'initiate_monk_staff',
    name: "Initiate's Monk Staff",
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Smooth ash training staff bound in dawnsworn linen wraps — balanced for palm and vault.',
  },

  // ===== Weapons — Crude (4) =====
  iron_blade: {
    id: 'iron_blade',
    name: 'Iron Blade',
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 5 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'A plain camp-forged blade, scarred but dependable.',
  },
  splintered_stave: {
    id: 'splintered_stave',
    name: 'Splintered Stave',
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 4, maxMana: 15 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'An etched birch rod wrapped in twine for steady channeling.',
  },
  rusty_cleaver: {
    id: 'rusty_cleaver',
    name: 'Rusty Cleaver',
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 6 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Heavy and pitted with oxidation, yet it bites deep.',
  },
  ashwood_mallet: {
    id: 'ashwood_mallet',
    name: 'Ashwood Mallet',
    type: 'weapon',
    quality: 'crude',
    slot: 'weapon',
    stats: { damage: 3, healing: 5 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Balanced ashwood focus carved with quiet blessing marks.',
  },

  // ===== Weapons — Refined (4) =====
  steel_blade: {
    id: 'steel_blade',
    name: 'Steel Blade',
    type: 'weapon',
    quality: 'refined',
    slot: 'weapon',
    stats: { damage: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Well-tempered steel honed to a bright, clean edge.',
  },
  verdigris_rod: {
    id: 'verdigris_rod',
    name: 'Verdigris Rod',
    type: 'weapon',
    quality: 'refined',
    slot: 'weapon',
    stats: { damage: 8, maxMana: 25 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Patina-clad bronze wand that focuses stray sparks cleanly.',
  },
  briarwood_bow: {
    id: 'briarwood_bow',
    name: 'Briarwood Bow',
    type: 'weapon',
    quality: 'refined',
    slot: 'weapon',
    stats: { damage: 11, maxHealth: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Supple thorn-wood weapon strung with waxed sinew.',
  },
  hearthstone_mace: {
    id: 'hearthstone_mace',
    name: 'Hearthstone Mace',
    type: 'weapon',
    quality: 'refined',
    slot: 'weapon',
    stats: { damage: 7, healing: 12 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Warm amber cabochon set inside a flanged brass head.',
  },

  // ===== Weapons — Fine (4) =====
  glacite_blade: {
    id: 'glacite_blade',
    name: 'Glacite Blade',
    type: 'weapon',
    quality: 'fine',
    slot: 'weapon',
    stats: { damage: 18 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Pale crystalline steel that chimes softly when drawn.',
  },
  rimeglass_scepter: {
    id: 'rimeglass_scepter',
    name: 'Rimeglass Scepter',
    type: 'weapon',
    quality: 'fine',
    slot: 'weapon',
    stats: { damage: 15, maxMana: 40, healing: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Faceted frost-quartz prism bound in brushed silver.',
  },
  basalt_halberd: {
    id: 'basalt_halberd',
    name: 'Basalt Halberd',
    type: 'weapon',
    quality: 'fine',
    slot: 'weapon',
    stats: { damage: 20, maxHealth: 25 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Dense volcanic iron folded for crushing sweeping strikes.',
  },
  galeweaver_staff: {
    id: 'galeweaver_staff',
    name: 'Galeweaver Staff',
    type: 'weapon',
    quality: 'fine',
    slot: 'weapon',
    stats: { damage: 14, healing: 22, maxMana: 25 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Spiral-carved timber crowned by a humming turquoise ring.',
  },

  // ===== Weapons — Relic (4) =====
  dawnforged_blade: {
    id: 'dawnforged_blade',
    name: 'Dawnforged Blade',
    type: 'weapon',
    quality: 'relic',
    slot: 'weapon',
    stats: { damage: 28 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'An heirloom edge quenched at first light; gleams without tarnish.',
  },
  cinderheart_axe: {
    id: 'cinderheart_axe',
    name: 'Cinderheart Axe',
    type: 'weapon',
    quality: 'relic',
    slot: 'weapon',
    stats: { damage: 31, maxHealth: 40, armor: 8 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Twin-bearded war axe veined with glowing kiln-gold inlays.',
  },
  starspire_conduit: {
    id: 'starspire_conduit',
    name: 'Starspire Conduit',
    type: 'weapon',
    quality: 'relic',
    slot: 'weapon',
    stats: { damage: 25, maxMana: 65, healing: 18 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Ancient observatory spire turned into a peerless caster focus.',
  },
  solstice_crozier: {
    id: 'solstice_crozier',
    name: 'Solstice Crozier',
    type: 'weapon',
    quality: 'relic',
    slot: 'weapon',
    stats: { damage: 21, healing: 38, maxMana: 45 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Gilded shepherd-staff carrying the gentle warmth of high noon.',
  },

  // ===== Class Starter Armor — Crude (5; no class restrictions) =====
  recruit_brigandine: {
    id: 'recruit_brigandine',
    name: "Recruit's Brigandine",
    type: 'chest',
    quality: 'crude',
    slot: 'chest',
    stats: { armor: 2 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Riveted canvas coat issued to newly sworn camp guards.',
  },
  scout_jerkin: {
    id: 'scout_jerkin',
    name: "Scout's Jerkin",
    type: 'chest',
    quality: 'crude',
    slot: 'chest',
    stats: { armor: 2 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Light stitched hide tunic cut loose around the shoulders.',
  },
  acolyte_vestments: {
    id: 'acolyte_vestments',
    name: "Acolyte's Vestments",
    type: 'chest',
    quality: 'crude',
    slot: 'chest',
    stats: { armor: 1, healing: 2 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Clean woven tabard braided with warm blessing thread.',
  },
  apprentice_robe: {
    id: 'apprentice_robe',
    name: 'Apprentice Robe',
    type: 'chest',
    quality: 'crude',
    slot: 'chest',
    stats: { armor: 1, damage: 1 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Simple hooded study robe lined with subtle focus hems.',
  },
  traveler_boots: {
    id: 'traveler_boots',
    name: "Traveler's Boots",
    type: 'boots',
    quality: 'crude',
    slot: 'boots',
    stats: { armor: 1 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Basic lace-up camp boots broken in for long road watches.',
  },

  // ===== Chest — Crude (3) =====
  leather_vest: {
    id: 'leather_vest',
    name: 'Leather Vest',
    type: 'chest',
    quality: 'crude',
    slot: 'chest',
    stats: { armor: 3 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Stiff boiled hide stitched tight across the ribs.',
  },
  patched_tunic: {
    id: 'patched_tunic',
    name: 'Patched Tunic',
    type: 'chest',
    quality: 'crude',
    slot: 'chest',
    stats: { armor: 2, maxHealth: 12 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Quilted wool gambeson padded with extra burlap layers.',
  },
  linen_mantle: {
    id: 'linen_mantle',
    name: 'Linen Mantle',
    type: 'chest',
    quality: 'crude',
    slot: 'chest',
    stats: { armor: 2, maxMana: 15 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Airy woven cloak sewn with copper focus threads.',
  },

  // ===== Chest — Refined (3) =====
  chain_vest: {
    id: 'chain_vest',
    name: 'Chain Vest',
    type: 'chest',
    quality: 'refined',
    slot: 'chest',
    stats: { armor: 8 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Interlocking steel links oiled against rain and rust.',
  },
  warden_jerkin: {
    id: 'warden_jerkin',
    name: 'Warden Jerkin',
    type: 'chest',
    quality: 'refined',
    slot: 'chest',
    stats: { armor: 7, maxHealth: 22 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Reinforced ranger leather layered over thick wolfskin.',
  },
  lantern_vestments: {
    id: 'lantern_vestments',
    name: 'Lantern Vestments',
    type: 'chest',
    quality: 'refined',
    slot: 'chest',
    stats: { armor: 5, maxMana: 25, healing: 6 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Tailored sanctuary robes trimmed with braided gold cord.',
  },

  // ===== Chest — Fine (3) =====
  glacite_cuirass: {
    id: 'glacite_cuirass',
    name: 'Glacite Cuirass',
    type: 'chest',
    quality: 'fine',
    slot: 'chest',
    stats: { armor: 16, maxHealth: 20 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Contoured breastplate milled from cold-forged glacite sheets.',
  },
  thornscale_hauberk: {
    id: 'thornscale_hauberk',
    name: 'Thornscale Hauberk',
    type: 'chest',
    quality: 'fine',
    slot: 'chest',
    stats: { armor: 14, damage: 8 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Overlapping chitin-and-steel scales angled for fierce rushes.',
  },
  cloudweave_coat: {
    id: 'cloudweave_coat',
    name: 'Cloudweave Coat',
    type: 'chest',
    quality: 'fine',
    slot: 'chest',
    stats: { armor: 11, maxMana: 40, healing: 14 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Spun with shimmering wisp dust; lighter than winter mist.',
  },

  // ===== Chest — Relic (3) =====
  dawnforged_plate: {
    id: 'dawnforged_plate',
    name: 'Dawnforged Plate',
    type: 'chest',
    quality: 'relic',
    slot: 'chest',
    stats: { armor: 25, maxHealth: 30 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Radiant fluted cuirass built to weather crushing sieges.',
  },
  cinderbound_brigandine: {
    id: 'cinderbound_brigandine',
    name: 'Cinderbound Brigandine',
    type: 'chest',
    quality: 'relic',
    slot: 'chest',
    stats: { armor: 23, maxHealth: 45, damage: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Charcoal leather riveted over furnace-blessed brass plates.',
  },
  sunweaver_raiment: {
    id: 'sunweaver_raiment',
    name: 'Sunweaver Raiment',
    type: 'chest',
    quality: 'relic',
    slot: 'chest',
    stats: { armor: 18, maxMana: 60, healing: 26 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Ceremonial mantle woven with pale gold threads of renewal.',
  },

  // ===== Boots — Crude (3) =====
  worn_boots: {
    id: 'worn_boots',
    name: 'Worn Boots',
    type: 'boots',
    quality: 'crude',
    slot: 'boots',
    stats: { armor: 2 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Scuffed road boots resoled more times than anyone remembers.',
  },
  canvas_treads: {
    id: 'canvas_treads',
    name: 'Canvas Treads',
    type: 'boots',
    quality: 'crude',
    slot: 'boots',
    stats: { armor: 1, maxMana: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Soft-soled cloth slippers preferred by apprentice scholars.',
  },
  hide_striders: {
    id: 'hide_striders',
    name: 'Hide Striders',
    type: 'boots',
    quality: 'crude',
    slot: 'boots',
    stats: { armor: 2, maxHealth: 8 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'High-cuffed trail boots laced snug to guard the ankles.',
  },

  // ===== Boots — Refined (3) =====
  studded_boots: {
    id: 'studded_boots',
    name: 'Studded Boots',
    type: 'boots',
    quality: 'refined',
    slot: 'boots',
    stats: { armor: 6 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Heavy leather boots fitted with domed iron toe-caps.',
  },
  trailblazer_boots: {
    id: 'trailblazer_boots',
    name: 'Trailblazer Boots',
    type: 'boots',
    quality: 'refined',
    slot: 'boots',
    stats: { armor: 5, damage: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Cleated scout greaves built for sudden lunges and sure footing.',
  },
  pilgrim_slippers: {
    id: 'pilgrim_slippers',
    name: 'Pilgrim Slippers',
    type: 'boots',
    quality: 'refined',
    slot: 'boots',
    stats: { armor: 4, maxMana: 18, healing: 5 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Quiet suede sandals embroidered with calming reed motifs.',
  },

  // ===== Boots — Fine (3) =====
  glacite_sabatons: {
    id: 'glacite_sabatons',
    name: 'Glacite Sabatons',
    type: 'boots',
    quality: 'fine',
    slot: 'boots',
    stats: { armor: 12, maxHealth: 18 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Articulated blue-steel footguards that never slip on stone.',
  },
  windstep_boots: {
    id: 'windstep_boots',
    name: 'Windstep Boots',
    type: 'boots',
    quality: 'fine',
    slot: 'boots',
    stats: { armor: 9, damage: 7, maxHealth: 15 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Feather-trimmed hunting boots stitched for crisp pivots.',
  },
  starthread_treads: {
    id: 'starthread_treads',
    name: 'Starthread Treads',
    type: 'boots',
    quality: 'fine',
    slot: 'boots',
    stats: { armor: 8, maxMana: 32, healing: 11 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Indigo silk wraps that leave faint silver motes on dewy grass.',
  },

  // ===== Boots — Relic (3) =====
  dawnforged_greaves: {
    id: 'dawnforged_greaves',
    name: 'Dawnforged Greaves',
    type: 'boots',
    quality: 'relic',
    slot: 'boots',
    stats: { armor: 19, maxHealth: 35 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Gleaming sunburst shinplates forged to hold the front line.',
  },
  emberstride_boots: {
    id: 'emberstride_boots',
    name: 'Emberstride Boots',
    type: 'boots',
    quality: 'relic',
    slot: 'boots',
    stats: { armor: 15, damage: 12, maxHealth: 25 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Tempered cinder-scale boots that ring like anvils on roadstone.',
  },
  horizon_treads: {
    id: 'horizon_treads',
    name: 'Horizon Treads',
    type: 'boots',
    quality: 'relic',
    slot: 'boots',
    stats: { armor: 13, maxMana: 48, healing: 20 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Weightless golden-hemmed shoes worn by far-wandering sages.',
  },

  // ===== Rings — Crude (3) =====
  copper_ring: {
    id: 'copper_ring',
    name: 'Copper Ring',
    type: 'ring',
    quality: 'crude',
    slot: 'ring',
    stats: { maxHealth: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Simple hammered copper band warmed by steady hands.',
  },
  tin_band: {
    id: 'tin_band',
    name: 'Tin Band',
    type: 'ring',
    quality: 'crude',
    slot: 'ring',
    stats: { damage: 2 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Notched knuckle ring favored by camp brawlers.',
  },
  riverstone_band: {
    id: 'riverstone_band',
    name: 'Riverstone Band',
    type: 'ring',
    quality: 'crude',
    slot: 'ring',
    stats: { maxMana: 12 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'A smooth brook pebble pinched inside a wire loop.',
  },

  // ===== Rings — Refined (3) =====
  silver_band: {
    id: 'silver_band',
    name: 'Silver Band',
    type: 'ring',
    quality: 'refined',
    slot: 'ring',
    stats: { maxHealth: 20, armor: 4 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Solid stamped silver etched with twin ward ridges.',
  },
  amber_signet: {
    id: 'amber_signet',
    name: 'Amber Signet',
    type: 'ring',
    quality: 'refined',
    slot: 'ring',
    stats: { damage: 5, maxHealth: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Fossilized tree resin cradling a bright spark of sap.',
  },
  mossglass_ring: {
    id: 'mossglass_ring',
    name: 'Mossglass Ring',
    type: 'ring',
    quality: 'refined',
    slot: 'ring',
    stats: { maxMana: 22, healing: 7 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Cool sea-green glass band infused with pond bloom.',
  },

  // ===== Rings — Fine (3) =====
  cobalt_signet: {
    id: 'cobalt_signet',
    name: 'Cobalt Signet',
    type: 'ring',
    quality: 'fine',
    slot: 'ring',
    stats: { maxHealth: 35, armor: 8 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Heavy blue-alloy seal carried by seasoned shieldbearers.',
  },
  timberfang_band: {
    id: 'timberfang_band',
    name: 'Timberfang Band',
    type: 'ring',
    quality: 'fine',
    slot: 'ring',
    stats: { damage: 10, maxHealth: 18 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Inlaid with carved hound ivory to sharpen every follow-through.',
  },
  dewdrop_loop: {
    id: 'dewdrop_loop',
    name: 'Dewdrop Loop',
    type: 'ring',
    quality: 'fine',
    slot: 'ring',
    stats: { maxMana: 38, healing: 14 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'A teardrop crystal that pulses softly beside open water.',
  },

  // ===== Rings — Relic (3) =====
  suncrest_signet: {
    id: 'suncrest_signet',
    name: 'Suncrest Signet',
    type: 'ring',
    quality: 'relic',
    slot: 'ring',
    stats: { maxHealth: 55, armor: 14, healing: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Golden crest ring gifted to champions of the border watch.',
  },
  ashcrown_band: {
    id: 'ashcrown_band',
    name: 'Ashcrown Band',
    type: 'ring',
    quality: 'relic',
    slot: 'ring',
    stats: { damage: 17, maxHealth: 30 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Serrated obsidian-and-gold ring humming with battle heat.',
  },
  prismwake_ring: {
    id: 'prismwake_ring',
    name: 'Prismwake Ring',
    type: 'ring',
    quality: 'relic',
    slot: 'ring',
    stats: { maxMana: 55, healing: 24, damage: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Refracts stray light into crisp arcs of restorative clarity.',
  },

  // ===== Amulets — Crude (3) =====
  bone_charm: {
    id: 'bone_charm',
    name: 'Bone Charm',
    type: 'amulet',
    quality: 'crude',
    slot: 'amulet',
    stats: { damage: 2 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'A whittled claw-shaped charm strung on rawhide cord.',
  },
  carved_locket: {
    id: 'carved_locket',
    name: 'Carved Locket',
    type: 'amulet',
    quality: 'crude',
    slot: 'amulet',
    stats: { maxHealth: 12 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Oak keepsake stuffed with dried meadow-mint for luck.',
  },
  dewglass_bead: {
    id: 'dewglass_bead',
    name: 'Dewglass Bead',
    type: 'amulet',
    quality: 'crude',
    slot: 'amulet',
    stats: { healing: 4, maxMana: 10 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Single cloudy bead that catches the morning breeze.',
  },

  // ===== Amulets — Refined (3) =====
  carapace_talisman: {
    id: 'carapace_talisman',
    name: 'Carapace Talisman',
    type: 'amulet',
    quality: 'refined',
    slot: 'amulet',
    stats: { armor: 6, maxHealth: 18 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Polished beetle shell framed in hammered pewter.',
  },
  fang_pendant: {
    id: 'fang_pendant',
    name: 'Fang Pendant',
    type: 'amulet',
    quality: 'refined',
    slot: 'amulet',
    stats: { damage: 6, maxHealth: 12 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Twin wolf fangs capped with burnished iron collars.',
  },
  wispglass_charm: {
    id: 'wispglass_charm',
    name: 'Wispglass Charm',
    type: 'amulet',
    quality: 'refined',
    slot: 'amulet',
    stats: { maxMana: 24, healing: 9 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Tiny corked vial holding gently swirling lantern motes.',
  },

  // ===== Amulets — Fine (3) =====
  glacite_pendant: {
    id: 'glacite_pendant',
    name: 'Glacite Pendant',
    type: 'amulet',
    quality: 'fine',
    slot: 'amulet',
    stats: { armor: 11, maxHealth: 30 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Hexagonal frost-stone ward braced against heavy blows.',
  },
  gale_medallion: {
    id: 'gale_medallion',
    name: 'Gale Medallion',
    type: 'amulet',
    quality: 'fine',
    slot: 'amulet',
    stats: { damage: 11, maxMana: 22 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Wind-etched silver disc that accelerates crisp strikes.',
  },
  verdant_torc: {
    id: 'verdant_torc',
    name: 'Verdant Torc',
    type: 'amulet',
    quality: 'fine',
    slot: 'amulet',
    stats: { healing: 16, maxMana: 35, maxHealth: 15 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Braided brass necklet terminating in twin leaf finials.',
  },

  // ===== Amulets — Relic (3) =====
  dawnheart_amulet: {
    id: 'dawnheart_amulet',
    name: 'Dawnheart Amulet',
    type: 'amulet',
    quality: 'relic',
    slot: 'amulet',
    stats: { armor: 16, maxHealth: 55, healing: 18 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Radiant keystone relic prized by enduring stalwarts.',
  },
  cragcore_idol: {
    id: 'cragcore_idol',
    name: 'Cragcore Idol',
    type: 'amulet',
    quality: 'relic',
    slot: 'amulet',
    stats: { damage: 19, maxHealth: 35, armor: 8 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'Carved from the molten heart of an ancient crossing sentinel.',
  },
  astral_locket: {
    id: 'astral_locket',
    name: 'Astral Locket',
    type: 'amulet',
    quality: 'relic',
    slot: 'amulet',
    stats: { maxMana: 60, healing: 26, damage: 12 },
    effect: null,
    stackable: false,
    maxStack: 1,
    description: 'A spinning bronze star-dial locked around a mote of twilight.',
  },

  // ===== Gathering Materials (8 — Timbering & Mining raw mats, stack to 99) =====
  oak_log: {
    id: 'oak_log',
    name: 'Oak Log',
    type: 'material',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Sturdy oak timber, ideal for basic crafting.',
  },
  pine_log: {
    id: 'pine_log',
    name: 'Pine Log',
    type: 'material',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Resin-rich pine log harvested from highland trees.',
  },
  willow_log: {
    id: 'willow_log',
    name: 'Willow Log',
    type: 'material',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Flexible willow timber used for fine bows and staves.',
  },
  ancient_log: {
    id: 'ancient_log',
    name: 'Ancient Log',
    type: 'material',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Venerable ancient wood humming with latent power.',
  },
  copper_ore: {
    id: 'copper_ore',
    name: 'Copper Ore',
    type: 'material',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Raw copper ore flecked with green veins.',
  },
  iron_ore: {
    id: 'iron_ore',
    name: 'Iron Ore',
    type: 'material',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Dense iron ore suited for sturdy arms and armor.',
  },
  silver_ore: {
    id: 'silver_ore',
    name: 'Silver Ore',
    type: 'material',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Bright silver ore prized by jewelers.',
  },
  mithril_ore: {
    id: 'mithril_ore',
    name: 'Mithril Ore',
    type: 'material',
    quality: 'relic',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Legendary mithril ore that glints like starlight.',
  },

  // ===== Active Wild Zones — wild harvest materials (herbs / glimmer / runes) =====
  sunbloom_petal: {
    id: 'sunbloom_petal',
    name: 'Sunbloom Petal',
    type: 'material',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Bright sun-yellow petal that hums faintly when gathered — grants brief vigor.',
  },
  mooncap_spore: {
    id: 'mooncap_spore',
    name: 'Mooncap Spore',
    type: 'material',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Cool lavender spores that sharpen focus for a short time.',
  },
  ember_shroom_item: {
    id: 'ember_shroom_item',
    name: 'Ember Shroom',
    type: 'material',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Faintly glowing ember fungus that warms the body and hardens skin.',
  },
  glimmer_ore: {
    id: 'glimmer_ore',
    name: 'Glimmer Ore',
    type: 'material',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Pale teal ore flecked with crystalline glimmer, prized for crafting.',
  },
  ancient_rune_fragment: {
    id: 'ancient_rune_fragment',
    name: 'Ancient Rune Fragment',
    type: 'material',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Warm etched stone shard; gathering it bestows a lingering protective ward.',
  },
  wild_hare_pelt: {
    id: 'wild_hare_pelt',
    name: 'Hare Pelt',
    type: 'material',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Soft, neutral pelt from a wild hare — flees before it can be hunted easily.',
  },
  stag_antler: {
    id: 'stag_antler',
    name: 'Stag Antler',
    type: 'material',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 99,
    description: 'Branching antler shed by forest deer, used by trappers and carvers.',
  },

  // ===== Fish — stack to 10, sell * weight/avg tooltip (Step 1: 5 fish) =====
  silverfin: {
    id: 'silverfin',
    name: 'Silverfin',
    type: 'fish',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 10,
    description: 'Pale river fish with bright flank stripes. Common in every calm water. 0.5–3.0 kg.',
    fishData: { difficulty: 1, weightMin: 0.5, weightMax: 3.0, baseValue: 5 },
  },
  bog_trout: {
    id: 'bog_trout',
    name: 'Bog Trout',
    type: 'fish',
    quality: 'crude',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 10,
    description: 'Mottled trout that favors weedy shallows. Common near Lakeside & Mire. 0.6–2.8 kg.',
    fishData: { difficulty: 2, weightMin: 0.6, weightMax: 2.8, baseValue: 8 },
  },
  marsh_eel: {
    id: 'marsh_eel',
    name: 'Marsh Eel',
    type: 'fish',
    quality: 'refined',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 10,
    description: 'Slick amber eel that slips through mire roots. Occasional in the Mire. 0.4–2.2 kg.',
    fishData: { difficulty: 3, weightMin: 0.4, weightMax: 2.2, baseValue: 15 },
  },
  glimmer_perch: {
    id: 'glimmer_perch',
    name: 'Glimmer Perch',
    type: 'fish',
    quality: 'fine',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 10,
    description: 'Rare sunlit perch whose scales catch like glass. Shy near Lakeside. 0.7–2.5 kg.',
    fishData: { difficulty: 4, weightMin: 0.7, weightMax: 2.5, baseValue: 35 },
  },
  ember_koi: {
    id: 'ember_koi',
    name: 'Ember Koi',
    type: 'fish',
    quality: 'relic',
    slot: null,
    stats: null,
    effect: null,
    stackable: true,
    maxStack: 10,
    description: 'Legendary ember-orange koi, whispered to carry a lucky gleam. 1% in any water. 1.0–4.0 kg.',
    fishData: { difficulty: 5, weightMin: 1.0, weightMax: 4.0, baseValue: 100 },
  },
};

/**
 * Monster drop tables — one entry for EVERY monster type in `MONSTER_TYPES`.
 * - `gold`: `[min, max]` inclusive gold dropped on kill.
 * - `drops`: independent chance rolls `{ itemId, chance, qty? }`.
 *   Weaker monsters drop Crude (+ occasional Refined); stronger wilds and the
 *   Crossing elite monsters (`briar_bear`, `crag_golem`) drop Fine & Relic gear.
 */
export const MONSTER_DROP_TABLES = {
  // ===== Lv. 1 Slimes (Crude + consumables + Slime Gel) =====
  meadow_slime: {
    gold: [3, 6],
    drops: [
      { itemId: 'slime_gel', chance: 0.7 },
      { itemId: 'minor_health_draught', chance: 0.36 },
      { itemId: 'minor_mana_draught', chance: 0.24 },
      { itemId: 'iron_blade', chance: 0.16 },
      { itemId: 'ashwood_mallet', chance: 0.08 },
      { itemId: 'leather_vest', chance: 0.12 },
      { itemId: 'worn_boots', chance: 0.12 },
      { itemId: 'copper_ring', chance: 0.1 },
      { itemId: 'bone_charm', chance: 0.1 },
    ],
  },
  cinder_slime: {
    gold: [3, 6],
    drops: [
      { itemId: 'slime_gel', chance: 0.7 },
      { itemId: 'minor_health_draught', chance: 0.36 },
      { itemId: 'minor_mana_draught', chance: 0.24 },
      { itemId: 'iron_blade', chance: 0.14 },
      { itemId: 'rusty_cleaver', chance: 0.1 },
      { itemId: 'leather_vest', chance: 0.12 },
      { itemId: 'worn_boots', chance: 0.12 },
      { itemId: 'tin_band', chance: 0.1 },
      { itemId: 'bone_charm', chance: 0.1 },
    ],
  },
  pond_slime: {
    gold: [3, 6],
    drops: [
      { itemId: 'slime_gel', chance: 0.72 },
      { itemId: 'minor_health_draught', chance: 0.3 },
      { itemId: 'minor_mana_draught', chance: 0.32 },
      { itemId: 'splintered_stave', chance: 0.14 },
      { itemId: 'ashwood_mallet', chance: 0.1 },
      { itemId: 'linen_mantle', chance: 0.12 },
      { itemId: 'canvas_treads', chance: 0.12 },
      { itemId: 'riverstone_band', chance: 0.1 },
      { itemId: 'dewglass_bead', chance: 0.1 },
    ],
  },
  bog_slime: {
    gold: [3, 6],
    drops: [
      { itemId: 'slime_gel', chance: 0.72 },
      { itemId: 'minor_health_draught', chance: 0.32 },
      { itemId: 'minor_mana_draught', chance: 0.3 },
      { itemId: 'splintered_stave', chance: 0.12 },
      { itemId: 'rusty_cleaver', chance: 0.12 },
      { itemId: 'patched_tunic', chance: 0.12 },
      { itemId: 'hide_striders', chance: 0.12 },
      { itemId: 'copper_ring', chance: 0.1 },
      { itemId: 'carved_locket', chance: 0.1 },
    ],
  },

  // ===== Lv. 2 Beetles (Crude + early Refined) =====
  thorn_beetle: {
    gold: [5, 9],
    drops: [
      { itemId: 'chitin_shard', chance: 0.68 },
      { itemId: 'minor_health_draught', chance: 0.32 },
      { itemId: 'minor_mana_draught', chance: 0.2 },
      { itemId: 'iron_blade', chance: 0.12 },
      { itemId: 'patched_tunic', chance: 0.12 },
      { itemId: 'hide_striders', chance: 0.12 },
      { itemId: 'carved_locket', chance: 0.1 },
      { itemId: 'steel_blade', chance: 0.05 },
      { itemId: 'chain_vest', chance: 0.05 },
      { itemId: 'carapace_talisman', chance: 0.05 },
    ],
  },
  slag_beetle: {
    gold: [5, 9],
    drops: [
      { itemId: 'chitin_shard', chance: 0.68 },
      { itemId: 'minor_health_draught', chance: 0.32 },
      { itemId: 'minor_mana_draught', chance: 0.2 },
      { itemId: 'rusty_cleaver', chance: 0.12 },
      { itemId: 'leather_vest', chance: 0.12 },
      { itemId: 'worn_boots', chance: 0.12 },
      { itemId: 'tin_band', chance: 0.1 },
      { itemId: 'steel_blade', chance: 0.05 },
      { itemId: 'studded_boots', chance: 0.05 },
      { itemId: 'carapace_talisman', chance: 0.05 },
    ],
  },
  reed_beetle: {
    gold: [5, 9],
    drops: [
      { itemId: 'chitin_shard', chance: 0.68 },
      { itemId: 'minor_health_draught', chance: 0.28 },
      { itemId: 'minor_mana_draught', chance: 0.28 },
      { itemId: 'ashwood_mallet', chance: 0.12 },
      { itemId: 'linen_mantle', chance: 0.12 },
      { itemId: 'canvas_treads', chance: 0.12 },
      { itemId: 'dewglass_bead', chance: 0.1 },
      { itemId: 'hearthstone_mace', chance: 0.05 },
      { itemId: 'mossglass_ring', chance: 0.05 },
      { itemId: 'pilgrim_slippers', chance: 0.05 },
    ],
  },
  mire_beetle: {
    gold: [5, 9],
    drops: [
      { itemId: 'chitin_shard', chance: 0.68 },
      { itemId: 'minor_health_draught', chance: 0.28 },
      { itemId: 'minor_mana_draught', chance: 0.28 },
      { itemId: 'splintered_stave', chance: 0.12 },
      { itemId: 'patched_tunic', chance: 0.12 },
      { itemId: 'hide_striders', chance: 0.12 },
      { itemId: 'riverstone_band', chance: 0.1 },
      { itemId: 'verdigris_rod', chance: 0.05 },
      { itemId: 'silver_band', chance: 0.05 },
      { itemId: 'lantern_vestments', chance: 0.05 },
    ],
  },

  // ===== Lv. 3 Crawlers & Wisps (Crude & Refined + regular draughts) =====
  fern_crawler: {
    gold: [8, 13],
    drops: [
      { itemId: 'crawler_spore', chance: 0.68 },
      { itemId: 'minor_health_draught', chance: 0.22 },
      { itemId: 'health_draught', chance: 0.16 },
      { itemId: 'mana_draught', chance: 0.12 },
      { itemId: 'briarwood_bow', chance: 0.1 },
      { itemId: 'warden_jerkin', chance: 0.1 },
      { itemId: 'trailblazer_boots', chance: 0.1 },
      { itemId: 'amber_signet', chance: 0.09 },
      { itemId: 'carapace_talisman', chance: 0.08 },
    ],
  },
  ash_crawler: {
    gold: [8, 13],
    drops: [
      { itemId: 'crawler_spore', chance: 0.68 },
      { itemId: 'minor_health_draught', chance: 0.22 },
      { itemId: 'health_draught', chance: 0.16 },
      { itemId: 'mana_draught', chance: 0.12 },
      { itemId: 'steel_blade', chance: 0.1 },
      { itemId: 'chain_vest', chance: 0.1 },
      { itemId: 'studded_boots', chance: 0.1 },
      { itemId: 'silver_band', chance: 0.09 },
      { itemId: 'fang_pendant', chance: 0.08 },
    ],
  },
  brook_wisp: {
    gold: [8, 13],
    drops: [
      { itemId: 'wisp_dust', chance: 0.68 },
      { itemId: 'minor_mana_draught', chance: 0.22 },
      { itemId: 'mana_draught', chance: 0.18 },
      { itemId: 'health_draught', chance: 0.14 },
      { itemId: 'hearthstone_mace', chance: 0.1 },
      { itemId: 'lantern_vestments', chance: 0.1 },
      { itemId: 'pilgrim_slippers', chance: 0.1 },
      { itemId: 'mossglass_ring', chance: 0.09 },
      { itemId: 'wispglass_charm', chance: 0.09 },
    ],
  },
  mire_wisp: {
    gold: [8, 13],
    drops: [
      { itemId: 'wisp_dust', chance: 0.68 },
      { itemId: 'minor_mana_draught', chance: 0.22 },
      { itemId: 'mana_draught', chance: 0.18 },
      { itemId: 'health_draught', chance: 0.14 },
      { itemId: 'verdigris_rod', chance: 0.1 },
      { itemId: 'lantern_vestments', chance: 0.1 },
      { itemId: 'pilgrim_slippers', chance: 0.1 },
      { itemId: 'amber_signet', chance: 0.09 },
      { itemId: 'wispglass_charm', chance: 0.09 },
    ],
  },

  // ===== Lv. 4 Wolves & Sentries (Refined + early Fine) =====
  bramble_wolf: {
    gold: [11, 17],
    drops: [
      { itemId: 'wolf_pelt', chance: 0.72 },
      { itemId: 'health_draught', chance: 0.24 },
      { itemId: 'mana_draught', chance: 0.18 },
      { itemId: 'briarwood_bow', chance: 0.1 },
      { itemId: 'warden_jerkin', chance: 0.1 },
      { itemId: 'trailblazer_boots', chance: 0.1 },
      { itemId: 'fang_pendant', chance: 0.1 },
      { itemId: 'glacite_blade', chance: 0.05 },
      { itemId: 'thornscale_hauberk', chance: 0.05 },
      { itemId: 'windstep_boots', chance: 0.05 },
      { itemId: 'timberfang_band', chance: 0.05 },
    ],
  },
  bone_sentry: {
    gold: [11, 17],
    drops: [
      { itemId: 'ancient_bone', chance: 0.72 },
      { itemId: 'health_draught', chance: 0.24 },
      { itemId: 'mana_draught', chance: 0.18 },
      { itemId: 'steel_blade', chance: 0.1 },
      { itemId: 'chain_vest', chance: 0.1 },
      { itemId: 'studded_boots', chance: 0.1 },
      { itemId: 'silver_band', chance: 0.1 },
      { itemId: 'glacite_blade', chance: 0.05 },
      { itemId: 'glacite_cuirass', chance: 0.05 },
      { itemId: 'glacite_sabatons', chance: 0.05 },
      { itemId: 'cobalt_signet', chance: 0.05 },
    ],
  },

  // ===== Lv. 5 Hounds & Dust Reavers (Refined + Fine + rare Relic) =====
  timber_hound: {
    gold: [15, 23],
    drops: [
      { itemId: 'wolf_pelt', chance: 0.76, qty: [1, 2] },
      { itemId: 'health_draught', chance: 0.22 },
      { itemId: 'greater_health_draught', chance: 0.14 },
      { itemId: 'greater_mana_draught', chance: 0.12 },
      { itemId: 'galeweaver_staff', chance: 0.08 },
      { itemId: 'thornscale_hauberk', chance: 0.08 },
      { itemId: 'cloudweave_coat', chance: 0.07 },
      { itemId: 'windstep_boots', chance: 0.08 },
      { itemId: 'timberfang_band', chance: 0.08 },
      { itemId: 'dewdrop_loop', chance: 0.07 },
      { itemId: 'verdant_torc', chance: 0.08 },
      { itemId: 'gale_medallion', chance: 0.07 },
      { itemId: 'dawnforged_blade', chance: 0.025 },
      { itemId: 'suncrest_signet', chance: 0.025 },
    ],
  },
  dust_reaver: {
    gold: [15, 23],
    drops: [
      { itemId: 'ancient_bone', chance: 0.76, qty: [1, 2] },
      { itemId: 'health_draught', chance: 0.22 },
      { itemId: 'greater_health_draught', chance: 0.14 },
      { itemId: 'greater_mana_draught', chance: 0.12 },
      { itemId: 'basalt_halberd', chance: 0.08 },
      { itemId: 'rimeglass_scepter', chance: 0.08 },
      { itemId: 'glacite_cuirass', chance: 0.08 },
      { itemId: 'glacite_sabatons', chance: 0.08 },
      { itemId: 'starthread_treads', chance: 0.07 },
      { itemId: 'cobalt_signet', chance: 0.08 },
      { itemId: 'glacite_pendant', chance: 0.08 },
      { itemId: 'gale_medallion', chance: 0.07 },
      { itemId: 'dawnforged_plate', chance: 0.025 },
      { itemId: 'ashcrown_band', chance: 0.025 },
    ],
  },

  // ===== Lv. 6 Crossing Strong Elite Monsters (Fine & Relic!) =====
  briar_bear: {
    gold: [48, 72],
    drops: [
      { itemId: 'briar_heart', chance: 1.0 },
      { itemId: 'wolf_pelt', chance: 0.85, qty: [2, 3] },
      { itemId: 'greater_health_draught', chance: 0.75, qty: [1, 2] },
      { itemId: 'greater_mana_draught', chance: 0.6, qty: [1, 2] },
      { itemId: 'glacite_blade', chance: 0.22 },
      { itemId: 'galeweaver_staff', chance: 0.2 },
      { itemId: 'thornscale_hauberk', chance: 0.2 },
      { itemId: 'cloudweave_coat', chance: 0.18 },
      { itemId: 'windstep_boots', chance: 0.18 },
      { itemId: 'verdant_torc', chance: 0.18 },
      { itemId: 'dawnforged_blade', chance: 0.18 },
      { itemId: 'solstice_crozier', chance: 0.14 },
      { itemId: 'dawnforged_plate', chance: 0.16 },
      { itemId: 'sunweaver_raiment', chance: 0.12 },
      { itemId: 'dawnforged_greaves', chance: 0.14 },
      { itemId: 'horizon_treads', chance: 0.12 },
      { itemId: 'suncrest_signet', chance: 0.14 },
      { itemId: 'prismwake_ring', chance: 0.12 },
      { itemId: 'dawnheart_amulet', chance: 0.14 },
    ],
  },
  crag_golem: {
    gold: [48, 72],
    drops: [
      { itemId: 'crag_core', chance: 1.0 },
      { itemId: 'ancient_bone', chance: 0.85, qty: [2, 3] },
      { itemId: 'greater_health_draught', chance: 0.75, qty: [1, 2] },
      { itemId: 'greater_mana_draught', chance: 0.6, qty: [1, 2] },
      { itemId: 'basalt_halberd', chance: 0.22 },
      { itemId: 'rimeglass_scepter', chance: 0.2 },
      { itemId: 'glacite_cuirass', chance: 0.2 },
      { itemId: 'glacite_sabatons', chance: 0.18 },
      { itemId: 'starthread_treads', chance: 0.18 },
      { itemId: 'glacite_pendant', chance: 0.18 },
      { itemId: 'dawnforged_blade', chance: 0.16 },
      { itemId: 'cinderheart_axe', chance: 0.16 },
      { itemId: 'starspire_conduit', chance: 0.14 },
      { itemId: 'dawnforged_plate', chance: 0.14 },
      { itemId: 'cinderbound_brigandine', chance: 0.14 },
      { itemId: 'emberstride_boots', chance: 0.14 },
      { itemId: 'ashcrown_band', chance: 0.14 },
      { itemId: 'cragcore_idol', chance: 0.14 },
      { itemId: 'astral_locket', chance: 0.12 },
    ],
  },
  training_dummy: {
    gold: [0, 1],
    drops: [],
  },
  // ===== Active Wild Zones — Critters (neutral, flee) =====
  wild_hare: {
    gold: [1, 2],
    drops: [{ itemId: 'wild_hare_pelt', chance: 0.55 }, { itemId: 'minor_health_draught', chance: 0.1 }],
  },
  forest_deer: {
    gold: [1, 3],
    drops: [{ itemId: 'stag_antler', chance: 0.5 }, { itemId: 'wild_hare_pelt', chance: 0.3 }],
  },
  wild_wolf_scout: {
    gold: [7, 11],
    drops: [
      { itemId: 'wolf_pelt', chance: 0.6 },
      { itemId: 'minor_health_draught', chance: 0.2 },
      { itemId: 'health_draught', chance: 0.12 },
      { itemId: 'fang_pendant', chance: 0.08 },
    ],
  },
  road_scout: {
    gold: [12, 20],
    drops: [
      { itemId: 'ancient_bone', chance: 0.4 },
      { itemId: 'health_draught', chance: 0.25 },
      { itemId: 'steel_blade', chance: 0.1 },
      { itemId: 'chain_vest', chance: 0.08 },
    ],
  },
  wild_brigand: {
    gold: [8, 13],
    drops: [
      { itemId: 'ancient_bone', chance: 0.45 },
      { itemId: 'health_draught', chance: 0.22 },
      { itemId: 'steel_blade', chance: 0.1 },
      { itemId: 'chain_vest', chance: 0.08 },
    ],
  },
  wild_thug: {
    gold: [10, 16],
    drops: [
      { itemId: 'ancient_bone', chance: 0.5 },
      { itemId: 'health_draught', chance: 0.25 },
      { itemId: 'briarwood_bow', chance: 0.08 },
      { itemId: 'warden_jerkin', chance: 0.08 },
    ],
  },
};

/**
 * Pure-data starter loadout granted to each newly joined player on the server.
 * Items have NO class or level restrictions and can be unequipped/swapped/dropped freely.
 * Templar and Reaver starter stats are strictly mirrored.
 */
export const CLASS_STARTER_ITEMS = {
  warrior: {
    equipment: {
      weapon: 'recruit_sword_shield',
      chest: 'recruit_brigandine',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
    ],
  },
  ranger: {
    equipment: {
      weapon: 'scout_shortbow',
      chest: 'scout_jerkin',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
    ],
  },
  cleric: {
    equipment: {
      weapon: 'acolyte_mace',
      chest: 'acolyte_vestments',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
      { itemId: 'minor_mana_draught', qty: 3 },
    ],
  },
  wizard: {
    equipment: {
      weapon: 'apprentice_crystal_staff',
      chest: 'apprentice_robe',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
      { itemId: 'minor_mana_draught', qty: 3 },
    ],
  },
  warlock: {
    equipment: {
      weapon: 'apprentice_hexbone_rod',
      chest: 'apprentice_robe',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
      { itemId: 'minor_mana_draught', qty: 3 },
    ],
  },
  templar: {
    equipment: {
      weapon: 'initiate_greatsword',
      chest: 'recruit_brigandine',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
    ],
  },
  reaver: {
    equipment: {
      weapon: 'initiate_war_scythe',
      chest: 'recruit_brigandine',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
    ],
  },
  druid: {
    equipment: {
      weapon: 'apprentice_living_branch',
      chest: 'apprentice_robe',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
      { itemId: 'minor_mana_draught', qty: 3 },
    ],
  },
  rogue: {
    equipment: {
      weapon: 'recruit_daggers',
      chest: 'scout_jerkin',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
    ],
  },
  monk: {
    equipment: {
      weapon: 'initiate_monk_staff',
      chest: 'recruit_brigandine',
      boots: 'traveler_boots',
    },
    bag: [
      { itemId: 'minor_health_draught', qty: 3 },
    ],
  },
};

// ---------- Fishing System (Step 1: 5 fish, spot tables, anti-cheat timing) ----------
export const FISHING = {
  INTERACT_RANGE: 3.0,
  WAIT_MIN_MS: 2000,
  WAIT_MAX_MS: 6000,
  BITE_DIP_MS: 500,
  PROGRESS_FILL_PER_SEC: 40,
  PROGRESS_DRAIN_PER_SEC: 25,
  PROGRESS_MAX: 100,
  MINIGAME_MIN_MS: 5000,
  MINIGAME_MAX_MS: 120000,
  LURE_SIZE_EASY: 80,
  LURE_SIZE_HARD: 50,
  // XP per catch by difficulty
  XP_BY_DIFFICULTY: { 1: 10, 2: 15, 3: 25, 4: 40, 5: 75 },
  // Fishing level required per fish species (gated)
  LEVEL_REQ: { silverfin: 1, bog_trout: 5, marsh_eel: 10, glimmer_perch: 15, ember_koi: 20 },
  // Fish movement: speed px/s & target interval sec per difficulty tier
  FISH_SPEED: {
    1: { min: 100, max: 150, intervalMin: 1.0, intervalMax: 2.0 },
    2: { min: 100, max: 150, intervalMin: 1.0, intervalMax: 2.0 },
    3: { min: 150, max: 220, intervalMin: 0.5, intervalMax: 1.5 },
    4: { min: 220, max: 300, intervalMin: 0.3, intervalMax: 1.0 },
    5: { min: 220, max: 300, intervalMin: 0.3, intervalMax: 1.0 },
  },
};

export function getFishingXpForDifficulty(diff) {
  return FISHING.XP_BY_DIFFICULTY[diff] || 10;
}

export function getFishingLevelReqForFish(fishId) {
  return FISHING.LEVEL_REQ[fishId] || 1;
}

// Weighted fish tables per square (weights sum not required to be 100 — normalized)
export const FISHING_LOOT_BY_SQUARE = {
  lakeside_wilds: [
    { itemId: 'silverfin', weight: 40 },
    { itemId: 'bog_trout', weight: 35 },
    { itemId: 'glimmer_perch', weight: 24 },
    { itemId: 'ember_koi', weight: 1 },
  ],
  mire_wilds: [
    { itemId: 'silverfin', weight: 44 },
    { itemId: 'bog_trout', weight: 30 },
    { itemId: 'marsh_eel', weight: 25 },
    { itemId: 'ember_koi', weight: 1 },
  ],
  // Generic fallback for any other water square (Step 2 will add more)
  _default: [
    { itemId: 'silverfin', weight: 45 },
    { itemId: 'bog_trout', weight: 20 },
    { itemId: 'marsh_eel', weight: 20 },
    { itemId: 'glimmer_perch', weight: 14 },
    { itemId: 'ember_koi', weight: 1 },
  ],
};

export function getFishingLootTable(squareId) {
  if (typeof squareId === 'string' && Object.hasOwn(FISHING_LOOT_BY_SQUARE, squareId)) {
    return FISHING_LOOT_BY_SQUARE[squareId];
  }
  return FISHING_LOOT_BY_SQUARE._default;
}

export function pickRandomFishForSquare(squareId, rng = Math.random) {
  const table = getFishingLootTable(squareId);
  let total = 0;
  for (const e of table) total += e.weight;
  let roll = rng() * total;
  for (const e of table) {
    roll -= e.weight;
    if (roll <= 0) return e.itemId;
  }
  return table[table.length - 1].itemId;
}

export function rollFishWeight(itemId, rng = Math.random) {
  const spec = getItemSpec(itemId);
  if (!spec || !spec.fishData) return 1.0;
  const { weightMin, weightMax } = spec.fishData;
  const w = weightMin + rng() * (weightMax - weightMin);
  return Math.round(w * 10) / 10; // one decimal
}

export function computeFishValue(itemId, weight) {
  const spec = getItemSpec(itemId);
  if (!spec || !spec.fishData) return 0;
  const avg = (spec.fishData.weightMin + spec.fishData.weightMax) / 2;
  return Math.max(1, Math.round(spec.fishData.baseValue * weight / avg));
}

export function getLureSizeForDifficulty(diff) {
  if (diff <= 1) return FISHING.LURE_SIZE_EASY;
  if (diff >= 5) return FISHING.LURE_SIZE_HARD;
  // linear interpolate 80→50 for 1→5
  return Math.round(FISHING.LURE_SIZE_EASY - (FISHING.LURE_SIZE_EASY - FISHING.LURE_SIZE_HARD) * (diff - 1) / 4);
}

export function getItemSpec(itemId) {
  if (typeof itemId !== 'string' || !Object.hasOwn(ITEMS, itemId)) return null;
  return ITEMS[itemId];
}

export function getItemQualitySpec(qualityId) {
  if (typeof qualityId !== 'string' || !Object.hasOwn(ITEM_QUALITIES, qualityId)) {
    return ITEM_QUALITIES.crude;
  }
  return ITEM_QUALITIES[qualityId];
}

export function isEquipmentType(type) {
  return EQUIPMENT_SLOTS.includes(type);
}

/**
 * Sum flat stat bonuses across all 5 equipment slots.
 */
export function computeEquipmentStats(equipment) {
  const totals = { damage: 0, armor: 0, maxHealth: 0, maxMana: 0, healing: 0 };
  if (!equipment || typeof equipment !== 'object') return totals;
  for (const slot of EQUIPMENT_SLOTS) {
    const entry = equipment[slot];
    if (!entry || typeof entry.itemId !== 'string') continue;
    const item = getItemSpec(entry.itemId);
    if (!item || !item.stats) continue;
    for (const key of EQUIPMENT_STAT_KEYS) {
      const v = item.stats[key];
      if (Number.isFinite(v) && v > 0) totals[key] += v;
    }
  }
  return totals;
}

/**
 * Armor damage multiplier: `100 / (100 + totalArmor)`.
 * 0 armor => 1.0 (full damage), 100 armor => 0.5 (half damage), never reaches 0.
 */
export function getArmorDamageMultiplier(totalArmor = 0) {
  const safeArmor = Number.isFinite(totalArmor) ? Math.max(0, totalArmor) : 0;
  return 100 / (100 + safeArmor);
}

/**
 * Apply armor mitigation to an incoming damage value.
 */
export function applyArmorReduction(incomingDamage, totalArmor = 0) {
  if (!Number.isFinite(incomingDamage) || incomingDamage <= 0) return 0;
  return incomingDamage * getArmorDamageMultiplier(totalArmor);
}

/**
 * Startup validation for item definitions & monster drop tables.
 * Catches unknown drop item ids, invalid stack rules (e.g. stackable item with
 * maxStack <= 1), wrong slot mappings, bad stat counts/keys, and missing monster tables.
 */
export function validateItemsAndDropTables(
  itemsMap = ITEMS,
  dropTables = MONSTER_DROP_TABLES,
  monsterTypes = MONSTER_TYPES,
  starterItems = CLASS_STARTER_ITEMS,
) {
  const errors = [];
  const validTypes = new Set(ITEM_TYPES);
  const validQualities = new Set(ITEM_QUALITY_IDS);
  const validStats = new Set(EQUIPMENT_STAT_KEYS);
  const equipSlotSet = new Set(EQUIPMENT_SLOTS);

  for (const [key, item] of Object.entries(itemsMap)) {
    if (!item || typeof item !== 'object') {
      errors.push(`Item "${key}" must be an object.`);
      continue;
    }
    if (item.id !== key) {
      errors.push(`Item "${key}" has mismatched id "${item.id}".`);
    }
    if (typeof item.name !== 'string' || item.name.trim().length === 0) {
      errors.push(`Item "${key}" is missing a valid name.`);
    }
    if (!validTypes.has(item.type)) {
      errors.push(`Item "${key}" has invalid type "${item.type}".`);
    }
    if (!validQualities.has(item.quality)) {
      errors.push(`Item "${key}" has invalid quality "${item.quality}".`);
    }
    if (typeof item.description !== 'string' || item.description.trim().length === 0) {
      errors.push(`Item "${key}" is missing a short description.`);
    }
    if (typeof item.stackable !== 'boolean') {
      errors.push(`Item "${key}" must set stackable to a boolean.`);
    }
    if (!Number.isInteger(item.maxStack) || item.maxStack < 1) {
      errors.push(`Item "${key}" must have an integer maxStack >= 1 (got ${item.maxStack}).`);
    } else if (item.stackable && item.maxStack <= 1) {
      errors.push(`Item "${key}" is marked stackable but has maxStack of ${item.maxStack} (must be > 1).`);
    } else if (!item.stackable && item.maxStack !== 1) {
      errors.push(`Item "${key}" is not stackable so maxStack must be 1 (got ${item.maxStack}).`);
    }

    if (equipSlotSet.has(item.type)) {
      if (item.slot !== item.type) {
        errors.push(`Equipment item "${key}" has type "${item.type}" but slot "${item.slot}".`);
      }
      if (item.stackable || item.maxStack !== 1) {
        errors.push(`Equipment item "${key}" cannot be stackable (must have stackable: false, maxStack: 1).`);
      }
      if (item.effect !== null && item.effect !== undefined) {
        errors.push(`Equipment item "${key}" should not have a consumable effect.`);
      }
      if (!item.stats || typeof item.stats !== 'object' || Array.isArray(item.stats)) {
        errors.push(`Equipment item "${key}" must define a stats object.`);
      } else {
        const statEntries = Object.entries(item.stats);
        if (statEntries.length < 1 || statEntries.length > 3) {
          errors.push(`Equipment item "${key}" must have 1 to 3 stats (has ${statEntries.length}).`);
        }
        for (const [statKey, val] of statEntries) {
          if (!validStats.has(statKey)) {
            errors.push(`Equipment item "${key}" has unknown stat "${statKey}".`);
          } else if (!Number.isFinite(val) || val <= 0) {
            errors.push(`Equipment item "${key}" stat "${statKey}" must be a positive number (got ${val}).`);
          }
        }
      }
    } else if (item.type === 'consumable') {
      if (item.slot !== null) {
        errors.push(`Consumable "${key}" must have slot: null (got "${item.slot}").`);
      }
      if (!item.stackable || item.maxStack !== INVENTORY_CONFIG.CONSUMABLE_MAX_STACK) {
        errors.push(
          `Consumable "${key}" must have stackable: true and maxStack: ${INVENTORY_CONFIG.CONSUMABLE_MAX_STACK}.`,
        );
      }
      if (
        !item.effect ||
        (item.effect.kind !== 'heal' && item.effect.kind !== 'mana') ||
        !Number.isFinite(item.effect.amount) ||
        item.effect.amount <= 0
      ) {
        errors.push(`Consumable "${key}" must define a valid effect { kind: 'heal'|'mana', amount > 0 }.`);
      }
    } else if (item.type === 'material') {
      if (item.slot !== null) {
        errors.push(`Material "${key}" must have slot: null (got "${item.slot}").`);
      }
      if (!item.stackable || item.maxStack !== INVENTORY_CONFIG.MATERIAL_MAX_STACK) {
        errors.push(
          `Material "${key}" must have stackable: true and maxStack: ${INVENTORY_CONFIG.MATERIAL_MAX_STACK}.`,
        );
      }
      if (item.effect !== null && item.effect !== undefined) {
        errors.push(`Material "${key}" must not define a consumable effect.`);
      }
    } else if (item.type === 'fish') {
      if (item.slot !== null) {
        errors.push(`Fish "${key}" must have slot: null (got "${item.slot}").`);
      }
      if (!item.stackable || item.maxStack !== 10) {
        errors.push(`Fish "${key}" must have stackable: true and maxStack: 10.`);
      }
      if (item.effect !== null && item.effect !== undefined) {
        errors.push(`Fish "${key}" must not define a consumable effect.`);
      }
      if (!item.fishData || typeof item.fishData !== 'object') {
        errors.push(`Fish "${key}" must define fishData { difficulty, weightMin, weightMax, baseValue }.`);
      } else {
        const fd = item.fishData;
        if (!Number.isInteger(fd.difficulty) || fd.difficulty < 1 || fd.difficulty > 5) {
          errors.push(`Fish "${key}" fishData.difficulty must be 1-5.`);
        }
        if (!Number.isFinite(fd.weightMin) || !Number.isFinite(fd.weightMax) || fd.weightMin <= 0 || fd.weightMax < fd.weightMin) {
          errors.push(`Fish "${key}" fishData weight range invalid.`);
        }
        if (!Number.isInteger(fd.baseValue) || fd.baseValue <= 0) {
          errors.push(`Fish "${key}" fishData.baseValue must be >0 integer.`);
        }
      }
    }
  }

  // Every monster type must have a drop table
  for (const monsterId of Object.keys(monsterTypes)) {
    if (!Object.hasOwn(dropTables, monsterId)) {
      errors.push(`Monster type "${monsterId}" is missing a drop table in MONSTER_DROP_TABLES.`);
    }
  }

  for (const [monsterId, table] of Object.entries(dropTables)) {
    if (!Object.hasOwn(monsterTypes, monsterId)) {
      errors.push(`Drop table "${monsterId}" does not match any entry in MONSTER_TYPES.`);
    }
    if (!table || typeof table !== 'object') {
      errors.push(`Drop table "${monsterId}" must be an object.`);
      continue;
    }
    if (
      !Array.isArray(table.gold) ||
      table.gold.length !== 2 ||
      !Number.isInteger(table.gold[0]) ||
      !Number.isInteger(table.gold[1]) ||
      table.gold[0] < 0 ||
      table.gold[1] < table.gold[0] ||
      table.gold[1] <= 0
    ) {
      errors.push(`Drop table "${monsterId}" must define gold: [min, max] with 0 <= min <= max and max > 0.`);
    }
    if (!Array.isArray(table.drops)) {
      errors.push(`Drop table "${monsterId}" must define a drops array.`);
      continue;
    }
    for (let i = 0; i < table.drops.length; i++) {
      const entry = table.drops[i];
      if (!entry || typeof entry !== 'object') {
        errors.push(`Drop table "${monsterId}" entry #${i} must be an object.`);
        continue;
      }
      if (typeof entry.itemId !== 'string' || !Object.hasOwn(itemsMap, entry.itemId)) {
        errors.push(`Drop table "${monsterId}" references unknown item "${entry.itemId}".`);
      }
      if (!Number.isFinite(entry.chance) || entry.chance <= 0 || entry.chance > 1) {
        errors.push(
          `Drop table "${monsterId}" item "${entry.itemId}" has invalid chance ${entry.chance} (must be in (0, 1]).`,
        );
      }
      if (entry.qty !== undefined) {
        if (typeof entry.qty === 'number') {
          if (!Number.isInteger(entry.qty) || entry.qty < 1) {
            errors.push(`Drop table "${monsterId}" item "${entry.itemId}" has invalid qty ${entry.qty}.`);
          }
        } else if (
          !Array.isArray(entry.qty) ||
          entry.qty.length !== 2 ||
          !Number.isInteger(entry.qty[0]) ||
          !Number.isInteger(entry.qty[1]) ||
          entry.qty[0] < 1 ||
          entry.qty[1] < entry.qty[0]
        ) {
          errors.push(`Drop table "${monsterId}" item "${entry.itemId}" has invalid qty range.`);
        }
      }
    }
  }

  if (starterItems && typeof starterItems === 'object') {
    for (const classId of CLASS_IDS) {
      const loadout = starterItems[classId];
      if (!loadout || typeof loadout !== 'object') {
        errors.push(`Class "${classId}" is missing a starter loadout in CLASS_STARTER_ITEMS.`);
        continue;
      }
      if (loadout.equipment && typeof loadout.equipment === 'object') {
        for (const [slot, itemId] of Object.entries(loadout.equipment)) {
          if (!equipSlotSet.has(slot)) {
            errors.push(`Starter loadout for "${classId}" has invalid equipment slot "${slot}".`);
            continue;
          }
          if (!itemId) continue;
          const item = Object.hasOwn(itemsMap, itemId) ? itemsMap[itemId] : null;
          if (!item) {
            errors.push(`Starter loadout for "${classId}" slot "${slot}" references unknown item "${itemId}".`);
          } else if (item.slot !== slot) {
            errors.push(`Starter loadout for "${classId}" slot "${slot}" has mismatched item "${itemId}" (slot "${item.slot}").`);
          }
        }
      }
      if (Array.isArray(loadout.bag)) {
        for (let i = 0; i < loadout.bag.length; i++) {
          const entry = loadout.bag[i];
          if (!entry || typeof entry !== 'object') {
            errors.push(`Starter bag for "${classId}" entry #${i} must be an object.`);
            continue;
          }
          if (typeof entry.itemId !== 'string' || !Object.hasOwn(itemsMap, entry.itemId)) {
            errors.push(`Starter bag for "${classId}" references unknown item "${entry.itemId}".`);
          }
          if (!Number.isInteger(entry.qty) || entry.qty < 1) {
            errors.push(`Starter bag for "${classId}" item "${entry.itemId}" has invalid qty ${entry.qty}.`);
          }
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
