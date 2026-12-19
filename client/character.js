/**
 * Procedural Low-Poly Character Model & Team-Colored Floating Name Tag
 *
 * Exports ONE shared mesh builder — `createCharacterMesh(appearance)` — used by
 * both the live 3D customization preview and every player in the game world.
 * Applies race scale stacked with body build scale, race-specific skin palettes,
 * shared hair styles/colors/outfits, and primitive race extra parts (tusks,
 * pointed ears, chunky dwarf beard).
 *
 * Local coordinate convention: character faces -Z (face on -Z, backpack/ponytail on +Z).
 */

import * as THREE from 'three';
import { WORLD } from '../shared/constants.js';
import { getGroundHeight } from '../shared/world.js';
import {
  BODY_BUILDS,
  DEFAULT_CLASS_ID,
  DEFAULT_GENDER_ID,
  GENDER_SCALES,
  getItemSpec,
  HAIR_COLORS,
  HAIR_STYLES,
  ITEM_QUALITIES,
  OUTFIT_COLORS,
  PLAYER,
  getClassSpec,
  getRaceSpec,
  getTeamSpec,
  normalizeAppearance,
  normalizeClassId,
} from '../shared/constants.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.85,
    metalness: opts.metalness ?? 0.04,
    ...opts,
  });
}

// Shared static geometries reused across the preview and every connected player
const GEO = {
  // Ground decals & unified click target hitbox (identical size across all races)
  shadow: new THREE.CircleGeometry(0.64, 16),
  localRing: new THREE.RingGeometry(0.7, 0.85, 24),
  hitbox: new THREE.CylinderGeometry(PLAYER.RADIUS * 1.15, PLAYER.RADIUS * 1.15, PLAYER.HEIGHT, 8),

  // Class weapons (Step 1: Warrior sword & shield, Ranger bow, Cleric mace)
  swordGrip: new THREE.CylinderGeometry(0.036, 0.036, 0.2, 6),
  swordPommel: new THREE.BoxGeometry(0.08, 0.06, 0.08),
  swordGuard: new THREE.BoxGeometry(0.28, 0.055, 0.08),
  swordBlade: new THREE.BoxGeometry(0.095, 0.66, 0.036),
  swordTip: new THREE.ConeGeometry(0.064, 0.18, 4),
  shieldBody: new THREE.CylinderGeometry(0.3, 0.25, 0.055, 6),
  shieldRim: new THREE.CylinderGeometry(0.33, 0.28, 0.038, 6),
  shieldBoss: new THREE.OctahedronGeometry(0.09, 0),
  bowGrip: new THREE.BoxGeometry(0.055, 0.26, 0.06),
  bowLimb: new THREE.BoxGeometry(0.048, 0.34, 0.052),
  bowTip: new THREE.BoxGeometry(0.036, 0.16, 0.042),
  bowString: new THREE.BoxGeometry(0.012, 0.86, 0.012),
  quiver: new THREE.CylinderGeometry(0.085, 0.068, 0.44, 6),
  arrowShaft: new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4),
  arrowFletch: new THREE.BoxGeometry(0.042, 0.06, 0.016),
  maceShaft: new THREE.CylinderGeometry(0.034, 0.038, 0.64, 6),
  maceHead: new THREE.OctahedronGeometry(0.14, 0),
  maceFin: new THREE.BoxGeometry(0.3, 0.18, 0.04),
  maceGem: new THREE.OctahedronGeometry(0.075, 0),

  // Templar two-handed greatsword
  gsPommel: new THREE.OctahedronGeometry(0.082, 0),
  gsGrip: new THREE.CylinderGeometry(0.036, 0.04, 0.42, 6),
  gsGuard: new THREE.BoxGeometry(0.5, 0.078, 0.11),
  gsGuardWing: new THREE.BoxGeometry(0.14, 0.085, 0.082),
  gsGem: new THREE.OctahedronGeometry(0.068, 0),
  gsBlade: new THREE.BoxGeometry(0.16, 1.18, 0.044),
  gsFuller: new THREE.BoxGeometry(0.042, 0.88, 0.058),
  gsTip: new THREE.ConeGeometry(0.114, 0.3, 4),

  // Reaver two-handed war scythe
  scytheShaft: new THREE.CylinderGeometry(0.034, 0.04, 1.84, 6),
  scytheButt: new THREE.ConeGeometry(0.048, 0.18, 4),
  scytheRing: new THREE.CylinderGeometry(0.056, 0.056, 0.07, 6),
  scytheCollar: new THREE.BoxGeometry(0.125, 0.2, 0.145),
  scytheBackSpike: new THREE.ConeGeometry(0.048, 0.24, 4),
  scytheBladeA: new THREE.BoxGeometry(0.04, 0.17, 0.36),
  scytheEdgeA: new THREE.BoxGeometry(0.046, 0.05, 0.36),
  scytheBladeB: new THREE.BoxGeometry(0.036, 0.135, 0.36),
  scytheEdgeB: new THREE.BoxGeometry(0.042, 0.046, 0.36),
  scytheTip: new THREE.ConeGeometry(0.074, 0.34, 4),

  // Wizard Crystal Staff
  staffShaft: new THREE.CylinderGeometry(0.034, 0.04, 1.76, 6),
  staffCollar: new THREE.CylinderGeometry(0.068, 0.052, 0.14, 6),
  staffProng: new THREE.BoxGeometry(0.038, 0.32, 0.038),
  staffCrystal: new THREE.OctahedronGeometry(0.155, 0),
  staffHalo: new THREE.TorusGeometry(0.22, 0.018, 4, 8),
  staffFerrule: new THREE.ConeGeometry(0.044, 0.14, 5),

  // Warlock Hexbone Rod
  hexShaft: new THREE.CylinderGeometry(0.036, 0.044, 1.74, 6),
  hexBand: new THREE.CylinderGeometry(0.062, 0.062, 0.08, 6),
  hexHornLow: new THREE.BoxGeometry(0.056, 0.22, 0.056),
  hexHornTip: new THREE.ConeGeometry(0.046, 0.26, 4),
  hexOrb: new THREE.IcosahedronGeometry(0.135, 0),
  hexShard: new THREE.OctahedronGeometry(0.048, 0),

  // Druid Living Branch
  druidShaft: new THREE.CylinderGeometry(0.032, 0.038, 1.72, 6),
  druidCrown: new THREE.OctahedronGeometry(0.13, 0),
  druidBranch: new THREE.CylinderGeometry(0.018, 0.022, 0.22, 5),
  druidLeaf: new THREE.ConeGeometry(0.07, 0.18, 4),

  // Rogue Twin Daggers
  daggerGrip: new THREE.CylinderGeometry(0.022, 0.024, 0.16, 6),
  daggerGuard: new THREE.BoxGeometry(0.08, 0.02, 0.04),
  daggerBlade: new THREE.BoxGeometry(0.055, 0.42, 0.014),

  // Monk Staff (Dawnsworn martial quarterstaff)
  monkShaft: new THREE.CylinderGeometry(0.034, 0.038, 1.78, 6),
  monkGrip: new THREE.CylinderGeometry(0.048, 0.048, 0.32, 6),
  monkRing: new THREE.CylinderGeometry(0.058, 0.058, 0.06, 6),
  monkCap: new THREE.CylinderGeometry(0.052, 0.052, 0.12, 6),
  monkTip: new THREE.ConeGeometry(0.04, 0.12, 6),

  // Body & limbs
  leg: new THREE.BoxGeometry(0.24, 0.56, 0.24),
  boot: new THREE.BoxGeometry(0.26, 0.18, 0.32),
  torso: new THREE.BoxGeometry(0.66, 0.72, 0.4),
  collar: new THREE.BoxGeometry(0.42, 0.08, 0.36),
  belt: new THREE.BoxGeometry(0.7, 0.14, 0.44),
  buckle: new THREE.BoxGeometry(0.18, 0.14, 0.06),
  pauldron: new THREE.BoxGeometry(0.28, 0.22, 0.42),
  pack: new THREE.BoxGeometry(0.46, 0.46, 0.2),
  bedroll: new THREE.CylinderGeometry(0.1, 0.1, 0.5, 6),
  arm: new THREE.BoxGeometry(0.21, 0.52, 0.21),
  cuff: new THREE.BoxGeometry(0.23, 0.09, 0.23),
  hand: new THREE.BoxGeometry(0.19, 0.16, 0.19),
  // Underwear base — briefs & undershirt
  briefs: new THREE.BoxGeometry(0.68, 0.28, 0.42),
  briefBand: new THREE.BoxGeometry(0.70, 0.06, 0.44),
  undershirt: new THREE.BoxGeometry(0.62, 0.22, 0.38),
  // Gender distinct chest/hip — low-poly box breasts for female, no chest bulk for male; jaw variants
  breast: new THREE.BoxGeometry(0.22, 0.16, 0.10),
  maleJaw: new THREE.BoxGeometry(0.38, 0.13, 0.34),
  femaleJaw: new THREE.BoxGeometry(0.32, 0.10, 0.30),

  // Catfolk / Werewolf
  catEar: new THREE.ConeGeometry(0.065, 0.20, 4),
  catEarInner: new THREE.ConeGeometry(0.038, 0.11, 4),
  catTail: new THREE.CylinderGeometry(0.045, 0.030, 0.62, 6),
  catTailTip: new THREE.ConeGeometry(0.038, 0.14, 5),
  wolfEar: new THREE.ConeGeometry(0.062, 0.22, 4),
  wolfSnout: new THREE.BoxGeometry(0.21, 0.13, 0.26),
  wolfSnoutTip: new THREE.BoxGeometry(0.14, 0.08, 0.04),
  wolfNose: new THREE.BoxGeometry(0.055, 0.035, 0.02),
  wolfTail: new THREE.CylinderGeometry(0.075, 0.045, 0.52, 6),
  // Armor overlays shown only when equipped
  chestPlate: new THREE.BoxGeometry(0.72, 0.78, 0.46),
  chestTrim: new THREE.BoxGeometry(0.74, 0.14, 0.48),
  bootArmor: new THREE.BoxGeometry(0.30, 0.22, 0.36),

  // Head & face
  head: new THREE.BoxGeometry(0.54, 0.52, 0.5),
  ear: new THREE.BoxGeometry(0.06, 0.13, 0.1),
  eye: new THREE.BoxGeometry(0.075, 0.095, 0.03),
  eyeGlint: new THREE.BoxGeometry(0.026, 0.026, 0.012),
  brow: new THREE.BoxGeometry(0.11, 0.036, 0.03),
  nose: new THREE.BoxGeometry(0.068, 0.062, 0.05),

  // Race extra parts: pointed ears, tusks, beard, fae wings, halfling cheeks, goblin traits
  elfEar: new THREE.ConeGeometry(0.068, 0.34, 4),
  gnomeEar: new THREE.ConeGeometry(0.088, 0.3, 4),
  gnomeEarInner: new THREE.ConeGeometry(0.05, 0.19, 4),
  orcEar: new THREE.ConeGeometry(0.062, 0.2, 4),
  faeEar: new THREE.ConeGeometry(0.052, 0.27, 4),
  halflingEar: new THREE.ConeGeometry(0.056, 0.16, 4),
  rosyCheek: new THREE.BoxGeometry(0.095, 0.048, 0.018),
  goblinEar: new THREE.ConeGeometry(0.072, 0.44, 4),
  goblinEarInner: new THREE.ConeGeometry(0.04, 0.29, 4),
  goblinNose: new THREE.ConeGeometry(0.052, 0.175, 4),
  goblinFang: new THREE.ConeGeometry(0.024, 0.082, 4),
  faeWingUpper: new THREE.BoxGeometry(0.76, 0.44, 0.024),
  faeWingTip: new THREE.ConeGeometry(0.24, 0.42, 4),
  faeWingLower: new THREE.BoxGeometry(0.5, 0.34, 0.022),
  faeWingSpot: new THREE.OctahedronGeometry(0.095, 0),
  faeWingRib: new THREE.BoxGeometry(0.72, 0.036, 0.034),
  darkFaeTail: new THREE.ConeGeometry(0.09, 0.34, 4),
  orcBrowRidge: new THREE.BoxGeometry(0.46, 0.052, 0.06),
  orcMouth: new THREE.BoxGeometry(0.28, 0.042, 0.025),
  orcTusk: new THREE.ConeGeometry(0.038, 0.145, 4),
  beardMustache: new THREE.BoxGeometry(0.38, 0.085, 0.11),
  beardStacheTip: new THREE.BoxGeometry(0.09, 0.09, 0.09),
  beardSideburn: new THREE.BoxGeometry(0.11, 0.24, 0.16),
  beardUpper: new THREE.BoxGeometry(0.48, 0.22, 0.16),
  beardMid: new THREE.BoxGeometry(0.4, 0.24, 0.16),
  beardTip: new THREE.BoxGeometry(0.26, 0.15, 0.13),
  beardClasp: new THREE.BoxGeometry(0.32, 0.055, 0.165),

  // Leader cape & floating 3D diamond quest marker (original spinning crystal — no "!" or "?")
  capeTop: new THREE.BoxGeometry(0.68, 0.14, 0.12),
  capeUpper: new THREE.BoxGeometry(0.74, 0.56, 0.055),
  capeLower: new THREE.BoxGeometry(0.92, 0.62, 0.05),
  capeHem: new THREE.BoxGeometry(0.94, 0.08, 0.06),
  capeClasp: new THREE.OctahedronGeometry(0.068, 0),
  npcRing: new THREE.RingGeometry(0.84, 1.0, 28),
  npcHitbox: new THREE.CylinderGeometry(PLAYER.RADIUS * 1.45, PLAYER.RADIUS * 1.45, PLAYER.HEIGHT * 1.32, 8),
  questDiamond: new THREE.OctahedronGeometry(0.32, 0),
  questDiamondHalo: new THREE.OctahedronGeometry(0.42, 0),

  // Hair: Short
  shortTop: new THREE.BoxGeometry(0.58, 0.16, 0.54),
  shortCrown: new THREE.BoxGeometry(0.48, 0.07, 0.44),
  shortBack: new THREE.BoxGeometry(0.57, 0.36, 0.1),
  shortSide: new THREE.BoxGeometry(0.075, 0.22, 0.3),
  shortBangL: new THREE.BoxGeometry(0.3, 0.09, 0.08),
  shortBangR: new THREE.BoxGeometry(0.22, 0.075, 0.07),

  // Hair: Spiky
  spikyBase: new THREE.BoxGeometry(0.57, 0.14, 0.53),
  spikyBack: new THREE.BoxGeometry(0.56, 0.34, 0.1),
  spikySide: new THREE.BoxGeometry(0.08, 0.2, 0.28),
  spikeCenter: new THREE.ConeGeometry(0.14, 0.4, 4),
  spikeMid: new THREE.ConeGeometry(0.12, 0.34, 4),
  spikeFront: new THREE.ConeGeometry(0.11, 0.3, 4),
  spikeRearLow: new THREE.ConeGeometry(0.11, 0.24, 4),

  // Hair: Ponytail
  ponyTop: new THREE.BoxGeometry(0.59, 0.17, 0.55),
  ponyCrown: new THREE.BoxGeometry(0.49, 0.06, 0.45),
  ponyBack: new THREE.BoxGeometry(0.57, 0.38, 0.11),
  ponyLock: new THREE.BoxGeometry(0.085, 0.35, 0.14),
  ponyTemple: new THREE.BoxGeometry(0.08, 0.24, 0.26),
  ponyBang: new THREE.BoxGeometry(0.24, 0.09, 0.08),
  ponyTie: new THREE.CylinderGeometry(0.1, 0.1, 0.07, 6),
  ponyUpper: new THREE.CylinderGeometry(0.09, 0.14, 0.28, 6),
  ponyTip: new THREE.ConeGeometry(0.14, 0.36, 6),
};

const SHARED_MAT = {
  pants: flatMat('#36414f'),
  boot: flatMat('#3b281c'),
  belt: flatMat('#4a311e'),
  buckle: flatMat('#e6be5a', { roughness: 0.35, metalness: 0.55 }),
  pack: flatMat('#7a5333'),
  bedroll: flatMat('#d9cfb8'),
  tusk: flatMat('#f5eed9', { roughness: 0.55 }),
  mouthDark: flatMat('#221a1a', { roughness: 0.95 }),
  steel: flatMat('#c2ccd6', { roughness: 0.32, metalness: 0.62 }),
  steelDark: flatMat('#687482', { roughness: 0.42, metalness: 0.52 }),
  wood: flatMat('#7a512e', { roughness: 0.88 }),
  bowString: new THREE.MeshBasicMaterial({ color: '#ece6d6' }),
  fletch: flatMat('#f4f4ee', { roughness: 0.8 }),
  maceGlow: new THREE.MeshStandardMaterial({
    color: '#fff3a8',
    emissive: '#f5c43d',
    emissiveIntensity: 0.75,
    flatShading: true,
    roughness: 0.25,
  }),
  sunsteel: new THREE.MeshStandardMaterial({
    color: '#f2f6fc',
    emissive: '#fff4cc',
    emissiveIntensity: 0.2,
    flatShading: true,
    roughness: 0.22,
    metalness: 0.58,
  }),
  sunGold: flatMat('#f2c54b', { roughness: 0.28, metalness: 0.68 }),
  darkIron: flatMat('#2a252d', { roughness: 0.48, metalness: 0.58 }),
  ashIron: flatMat('#68626b', { roughness: 0.52, metalness: 0.45 }),
  scytheBlade: new THREE.MeshStandardMaterial({
    color: '#4e1d25',
    emissive: '#751422',
    emissiveIntensity: 0.26,
    flatShading: true,
    roughness: 0.34,
    metalness: 0.52,
  }),
  crimsonEdge: new THREE.MeshStandardMaterial({
    color: '#df3347',
    emissive: '#a81628',
    emissiveIntensity: 0.44,
    flatShading: true,
    roughness: 0.28,
    metalness: 0.35,
  }),
  wizardWood: flatMat('#2e3c5c', { roughness: 0.62, metalness: 0.15 }),
  silverTrim: flatMat('#d4e2f0', { roughness: 0.26, metalness: 0.72 }),
  wizardCrystal: new THREE.MeshStandardMaterial({
    color: '#56c8ff',
    emissive: '#1ea4f0',
    emissiveIntensity: 0.65,
    flatShading: true,
    roughness: 0.18,
    metalness: 0.15,
  }),
  warlockBone: flatMat('#cfc3b4', { roughness: 0.7, metalness: 0.08 }),
  warlockOrb: new THREE.MeshStandardMaterial({
    color: '#c04dff',
    emissive: '#8b22e0',
    emissiveIntensity: 0.7,
    flatShading: true,
    roughness: 0.2,
    metalness: 0.15,
  }),
  warlockEmber: new THREE.MeshStandardMaterial({
    color: '#f472b6',
    emissive: '#d946ef',
    emissiveIntensity: 0.55,
    flatShading: true,
    roughness: 0.24,
  }),
  hitbox: new THREE.MeshBasicMaterial({ visible: false }),
  eye: new THREE.MeshBasicMaterial({ color: '#171d26' }),
  eyeGlint: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  rosyCheek: new THREE.MeshBasicMaterial({
    color: '#e87d7d',
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  }),
  faeWingMembrane: new THREE.MeshStandardMaterial({
    color: '#a8f7ee',
    emissive: '#5ce0d8',
    emissiveIntensity: 0.48,
    transparent: true,
    opacity: 0.72,
    flatShading: true,
    roughness: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  faeWingLowerMembrane: new THREE.MeshStandardMaterial({
    color: '#d8f9c8',
    emissive: '#8ae6a2',
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.68,
    flatShading: true,
    roughness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  faeWingAccent: new THREE.MeshStandardMaterial({
    color: '#fff4b8',
    emissive: '#ffd86b',
    emissiveIntensity: 0.65,
    flatShading: true,
    roughness: 0.25,
  }),
  darkFaeWingMembrane: new THREE.MeshStandardMaterial({
    color: '#6e3b9c',
    emissive: '#9b3d82',
    emissiveIntensity: 0.48,
    transparent: true,
    opacity: 0.78,
    flatShading: true,
    roughness: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  darkFaeWingLowerMembrane: new THREE.MeshStandardMaterial({
    color: '#462666',
    emissive: '#6e285c',
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.74,
    flatShading: true,
    roughness: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  darkFaeWingRib: flatMat('#2a1a38', { roughness: 0.6 }),
  darkFaeWingAccent: new THREE.MeshStandardMaterial({
    color: '#ff7eb6',
    emissive: '#f04386',
    emissiveIntensity: 0.7,
    flatShading: true,
    roughness: 0.25,
  }),
  druidWood: flatMat('#4a3a1e', { roughness: 0.82 }),
  druidLeaf: new THREE.MeshStandardMaterial({
    color: '#5ed47f',
    emissive: '#2d8a4a',
    emissiveIntensity: 0.45,
    flatShading: true,
    roughness: 0.35,
  }),
  druidBloom: new THREE.MeshStandardMaterial({
    color: '#a7f3c4',
    emissive: '#86f0aa',
    emissiveIntensity: 0.6,
    flatShading: true,
    roughness: 0.25,
  }),
  rogueSteel: flatMat('#d8dde6', { roughness: 0.28, metalness: 0.72 }),
  rogueDark: flatMat('#2b2a2e', { roughness: 0.5, metalness: 0.4 }),
  monkWrap: flatMat('#e8dcc6', { roughness: 0.85 }),
  monkTeal: flatMat('#2dd4bf', { roughness: 0.4, metalness: 0.25 }),
};

/**
 * Attach one of the 4 shared primitive hair styles to `headGroup`.
 * Returns an optional `ponytailPivot` for secondary motion while walking.
 */
function buildHairStyle(styleId, headGroup, hairMat, trimMat) {
  if (styleId === 'bald') {
    return null;
  }

  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  if (styleId === 'short') {
    const top = new THREE.Mesh(GEO.shortTop, hairMat);
    top.position.set(0, 0.24, 0.01);
    top.castShadow = true;
    hairGroup.add(top);

    const crown = new THREE.Mesh(GEO.shortCrown, hairMat);
    crown.position.set(0, 0.335, 0.02);
    crown.castShadow = true;
    hairGroup.add(crown);

    const back = new THREE.Mesh(GEO.shortBack, hairMat);
    back.position.set(0, 0.09, 0.23);
    back.castShadow = true;
    hairGroup.add(back);

    for (const sign of [-1, 1]) {
      const side = new THREE.Mesh(GEO.shortSide, hairMat);
      side.position.set(sign * 0.27, 0.14, 0.08);
      side.castShadow = true;
      hairGroup.add(side);
    }

    const bangL = new THREE.Mesh(GEO.shortBangL, hairMat);
    bangL.position.set(-0.1, 0.195, -0.245);
    bangL.rotation.z = 0.14;
    hairGroup.add(bangL);

    const bangR = new THREE.Mesh(GEO.shortBangR, hairMat);
    bangR.position.set(0.15, 0.205, -0.245);
    bangR.rotation.z = -0.18;
    hairGroup.add(bangR);

    return null;
  }

  if (styleId === 'spiky') {
    const base = new THREE.Mesh(GEO.spikyBase, hairMat);
    base.position.set(0, 0.23, 0.02);
    base.castShadow = true;
    hairGroup.add(base);

    const back = new THREE.Mesh(GEO.spikyBack, hairMat);
    back.position.set(0, 0.09, 0.23);
    back.castShadow = true;
    hairGroup.add(back);

    for (const sign of [-1, 1]) {
      const side = new THREE.Mesh(GEO.spikySide, hairMat);
      side.position.set(sign * 0.27, 0.14, 0.08);
      hairGroup.add(side);
    }

    const spikes = [
      { geo: GEO.spikeCenter, pos: [0, 0.42, -0.04], rot: [0.24, 0.4, 0] },
      { geo: GEO.spikeFront, pos: [-0.15, 0.36, -0.14], rot: [-0.22, 0.2, 0.34] },
      { geo: GEO.spikeFront, pos: [0.15, 0.36, -0.12], rot: [-0.16, -0.3, -0.36] },
      { geo: GEO.spikeMid, pos: [-0.19, 0.38, 0.05], rot: [0.22, 0.6, 0.46] },
      { geo: GEO.spikeMid, pos: [0.19, 0.38, 0.05], rot: [0.22, -0.6, -0.46] },
      { geo: GEO.spikeMid, pos: [0, 0.38, 0.17], rot: [0.54, 0.15, 0] },
      { geo: GEO.spikeRearLow, pos: [0, 0.24, 0.28], rot: [0.88, 0.35, 0] },
    ];
    for (const s of spikes) {
      const mesh = new THREE.Mesh(s.geo, hairMat);
      mesh.position.set(...s.pos);
      mesh.rotation.set(...s.rot);
      mesh.castShadow = true;
      hairGroup.add(mesh);
    }

    return null;
  }

  if (styleId === 'ponytail') {
    const top = new THREE.Mesh(GEO.ponyTop, hairMat);
    top.position.set(0, 0.245, 0.01);
    top.castShadow = true;
    hairGroup.add(top);

    const crown = new THREE.Mesh(GEO.ponyCrown, hairMat);
    crown.position.set(0, 0.34, 0.02);
    crown.castShadow = true;
    hairGroup.add(crown);

    const back = new THREE.Mesh(GEO.ponyBack, hairMat);
    back.position.set(0, 0.09, 0.23);
    back.castShadow = true;
    hairGroup.add(back);

    for (const sign of [-1, 1]) {
      const temple = new THREE.Mesh(GEO.ponyTemple, hairMat);
      temple.position.set(sign * 0.268, 0.14, 0.09);
      hairGroup.add(temple);

      const lock = new THREE.Mesh(GEO.ponyLock, hairMat);
      lock.position.set(sign * 0.268, 0.05, -0.1);
      lock.castShadow = true;
      hairGroup.add(lock);

      const bang = new THREE.Mesh(GEO.ponyBang, hairMat);
      bang.position.set(sign * 0.135, 0.195, -0.246);
      bang.rotation.z = sign * -0.2;
      hairGroup.add(bang);
    }

    const tie = new THREE.Mesh(GEO.ponyTie, trimMat);
    tie.position.set(0, 0.14, 0.3);
    tie.rotation.x = Math.PI / 2;
    hairGroup.add(tie);

    const ponytailPivot = new THREE.Group();
    ponytailPivot.position.set(0, 0.14, 0.33);

    const upper = new THREE.Mesh(GEO.ponyUpper, hairMat);
    upper.position.set(0, -0.1, 0.11);
    upper.rotation.x = 0.56;
    upper.castShadow = true;
    ponytailPivot.add(upper);

    const tip = new THREE.Mesh(GEO.ponyTip, hairMat);
    tip.position.set(0, -0.37, 0.22);
    tip.rotation.x = Math.PI - 0.22;
    tip.castShadow = true;
    ponytailPivot.add(tip);

    hairGroup.add(ponytailPivot);
    return ponytailPivot;
  }

  return null;
}

/**
 * Attach race-specific primitive anatomy listed in `raceSpec.extraParts`.
 */
function buildRaceExtraParts(extraParts, headGroup, skinMat, skinShadeMat, hairMat, opts = {}) {
  const parts = new Set(extraParts || []);
  const hasCustomEars =
    parts.has('longPointedEars') ||
    parts.has('bigPointedEars') ||
    parts.has('orcEars') ||
    parts.has('faeEars') ||
    parts.has('halflingEars') ||
    parts.has('goblinEars') ||
    parts.has('catEars') ||
    parts.has('wolfEars');

  // Default small rounded/box ears for Human & Dwarf
  if (!hasCustomEars) {
    for (const sign of [-1, 1]) {
      const ear = new THREE.Mesh(GEO.ear, skinMat);
      ear.position.set(sign * 0.285, -0.01, 0.02);
      headGroup.add(ear);
    }
  }

  // Elf & Dark Elf: sleek long pointed ears swept slightly back & up
  if (parts.has('longPointedEars')) {
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.26, 0.02, 0.03);
      pivot.rotation.y = sign * -0.28;

      const ear = new THREE.Mesh(GEO.elfEar, skinMat);
      ear.scale.set(1.0, 1.0, 0.56);
      ear.rotation.z = sign * -1.14;
      ear.position.set(sign * 0.15, 0.06, 0);
      ear.castShadow = true;
      pivot.add(ear);

      headGroup.add(pivot);
    }
  }

  // Gnome: big wide expressive pointed ears with darker inner fold
  if (parts.has('bigPointedEars')) {
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.255, 0.0, 0.02);
      pivot.rotation.y = sign * -0.14;

      const outer = new THREE.Mesh(GEO.gnomeEar, skinMat);
      outer.scale.set(1.0, 1.0, 0.58);
      outer.rotation.z = sign * -1.26;
      outer.position.set(sign * 0.135, 0.04, 0);
      outer.castShadow = true;
      pivot.add(outer);

      const inner = new THREE.Mesh(GEO.gnomeEarInner, skinShadeMat);
      inner.scale.set(1.0, 1.0, 0.4);
      inner.rotation.z = sign * -1.26;
      inner.position.set(sign * 0.115, 0.032, -0.028);
      pivot.add(inner);

      headGroup.add(pivot);
    }
  }

  // Orc: compact rugged pointed ears
  if (parts.has('orcEars')) {
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.26, 0.01, 0.02);
      pivot.rotation.y = sign * -0.2;

      const ear = new THREE.Mesh(GEO.orcEar, skinMat);
      ear.scale.set(1.0, 1.0, 0.62);
      ear.rotation.z = sign * -1.18;
      ear.position.set(sign * 0.09, 0.02, 0);
      ear.castShadow = true;
      pivot.add(ear);

      headGroup.add(pivot);
    }
  }

  // Fae & Dark Fae: delicate slim leaf-pointed ears angled gracefully upward
  if (parts.has('faeEars')) {
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.255, 0.025, 0.02);
      pivot.rotation.y = sign * -0.22;

      const ear = new THREE.Mesh(GEO.faeEar, skinMat);
      ear.scale.set(1.0, 1.0, 0.52);
      ear.rotation.z = sign * -0.98;
      ear.position.set(sign * 0.12, 0.07, 0);
      ear.castShadow = true;
      pivot.add(ear);

      headGroup.add(pivot);
    }
  }

  // Halfling: cozy compact slightly-tapered ears
  if (parts.has('halflingEars')) {
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.265, -0.005, 0.02);
      pivot.rotation.y = sign * -0.12;

      const ear = new THREE.Mesh(GEO.halflingEar, skinMat);
      ear.scale.set(1.0, 1.0, 0.65);
      ear.rotation.z = sign * -1.28;
      ear.position.set(sign * 0.07, 0.015, 0);
      pivot.add(ear);

      headGroup.add(pivot);
    }
  }

  // Halfling: subtle warm blush cheeks
  if (parts.has('rosyCheeks')) {
    for (const sign of [-1, 1]) {
      const cheek = new THREE.Mesh(GEO.rosyCheek, SHARED_MAT.rosyCheek);
      cheek.position.set(sign * 0.175, -0.075, -0.254);
      headGroup.add(cheek);
    }
  }

  // Goblin: long dramatic low-slung swept-back ears with shaded inner folds
  if (parts.has('goblinEars')) {
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.255, -0.02, 0.02);
      pivot.rotation.y = sign * -0.34;

      const outer = new THREE.Mesh(GEO.goblinEar, skinMat);
      outer.scale.set(1.0, 1.0, 0.48);
      outer.rotation.z = sign * -1.46;
      outer.position.set(sign * 0.21, -0.015, 0.02);
      outer.castShadow = true;
      pivot.add(outer);

      const inner = new THREE.Mesh(GEO.goblinEarInner, skinShadeMat);
      inner.scale.set(1.0, 1.0, 0.34);
      inner.rotation.z = sign * -1.46;
      inner.position.set(sign * 0.17, -0.018, -0.012);
      pivot.add(inner);

      headGroup.add(pivot);
    }
  }

  // Goblin: sharp protruding nose + sly grin with tiny lower fangs
  if (parts.has('goblinFeatures')) {
    const nose = new THREE.Mesh(GEO.goblinNose, skinShadeMat);
    nose.rotation.x = -Math.PI / 2 - 0.16;
    nose.position.set(0, -0.048, -0.325);
    nose.castShadow = true;
    headGroup.add(nose);

    const grin = new THREE.Mesh(GEO.orcMouth, SHARED_MAT.mouthDark);
    grin.scale.set(0.92, 0.78, 1);
    grin.position.set(0, -0.155, -0.252);
    headGroup.add(grin);

    for (const sign of [-1, 1]) {
      const fang = new THREE.Mesh(GEO.goblinFang, SHARED_MAT.tusk);
      fang.position.set(sign * 0.088, -0.128, -0.268);
      fang.rotation.x = -0.18;
      fang.rotation.z = sign * -0.18;
      headGroup.add(fang);
    }
  }

  // Orc: heavy brow ridge + two small upward ivory tusks on the lower jaw
  if (parts.has('tusks')) {
    const ridge = new THREE.Mesh(GEO.orcBrowRidge, skinShadeMat);
    ridge.position.set(0, 0.095, -0.248);
    headGroup.add(ridge);

    const mouth = new THREE.Mesh(GEO.orcMouth, SHARED_MAT.mouthDark);
    mouth.position.set(0, -0.155, -0.252);
    headGroup.add(mouth);

    for (const sign of [-1, 1]) {
      const tusk = new THREE.Mesh(GEO.orcTusk, SHARED_MAT.tusk);
      tusk.position.set(sign * 0.105, -0.112, -0.278);
      tusk.rotation.x = -0.24;
      tusk.rotation.z = sign * -0.14;
      tusk.castShadow = true;
      headGroup.add(tusk);
    }
  }

  // Felin: upright triangular feline ears with soft inner tuft + whisker blush
  if (parts.has('catEars')) {
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.20, 0.24, -0.02);
      const ear = new THREE.Mesh(GEO.catEar, skinMat);
      ear.rotation.z = sign * -0.18;
      ear.rotation.x = -0.15;
      ear.castShadow = true;
      pivot.add(ear);
      const inner = new THREE.Mesh(GEO.catEarInner, skinShadeMat);
      inner.position.set(0, -0.025, -0.035);
      inner.rotation.z = sign * -0.18;
      inner.rotation.x = -0.15;
      pivot.add(inner);
      headGroup.add(pivot);
    }
    // subtle feline nose + cheek whisker dots
    const fNose = new THREE.Mesh(GEO.wolfNose, new THREE.MeshBasicMaterial({ color: '#4a2c22' }));
    fNose.position.set(0, -0.075, -0.285);
    headGroup.add(fNose);
    for (const sign of [-1, 1]) {
      for (const dy of [-0.06, -0.09]) {
        const whisk = new THREE.Mesh(GEO.eyeGlint, new THREE.MeshBasicMaterial({ color: '#2b1e14', transparent: true, opacity: 0.75 }));
        whisk.scale.set(1.2, 0.25, 0.5);
        whisk.position.set(sign * 0.18, dy, -0.262);
        headGroup.add(whisk);
      }
    }
  }

  // Werewolf: tall pointed wolf ears + heavy muzzle snout + fangs
  if (parts.has('wolfEars')) {
    for (const sign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sign * 0.22, 0.22, 0.02);
      pivot.rotation.y = sign * -0.18;
      const ear = new THREE.Mesh(GEO.wolfEar, skinMat);
      ear.rotation.z = sign * -0.12;
      ear.castShadow = true;
      pivot.add(ear);
      headGroup.add(pivot);
    }
  }

  if (parts.has('wolfSnout')) {
    const snout = new THREE.Mesh(GEO.wolfSnout, skinMat);
    snout.position.set(0, -0.095, -0.34);
    snout.castShadow = true;
    headGroup.add(snout);
    const tip = new THREE.Mesh(GEO.wolfSnoutTip, skinShadeMat);
    tip.position.set(0, -0.095, -0.46);
    headGroup.add(tip);
    const nose = new THREE.Mesh(GEO.wolfNose, new THREE.MeshBasicMaterial({ color: '#1a1a1e' }));
    nose.position.set(0, -0.065, -0.485);
    headGroup.add(nose);
    for (const sign of [-1, 1]) {
      const fang = new THREE.Mesh(GEO.goblinFang, SHARED_MAT.tusk);
      fang.scale.set(0.9, 1.15, 0.9);
      fang.position.set(sign * 0.075, -0.125, -0.39);
      fang.rotation.x = 0.25;
      headGroup.add(fang);
    }
  }

  // Dwarf: chunky multi-tier braided beard + handlebar mustache matching hair color (male only for distinct gender)
  if (parts.has('beard') && !opts.isFemale) {
    const beardGroup = new THREE.Group();

    const mustache = new THREE.Mesh(GEO.beardMustache, hairMat);
    mustache.position.set(0, -0.115, -0.272);
    mustache.castShadow = true;
    beardGroup.add(mustache);

    for (const sign of [-1, 1]) {
      const tip = new THREE.Mesh(GEO.beardStacheTip, hairMat);
      tip.position.set(sign * 0.185, -0.148, -0.262);
      tip.rotation.z = sign * 0.24;
      beardGroup.add(tip);

      const sideburn = new THREE.Mesh(GEO.beardSideburn, hairMat);
      sideburn.position.set(sign * 0.24, -0.09, -0.155);
      sideburn.castShadow = true;
      beardGroup.add(sideburn);
    }

    const upper = new THREE.Mesh(GEO.beardUpper, hairMat);
    upper.position.set(0, -0.23, -0.228);
    upper.castShadow = true;
    beardGroup.add(upper);

    const mid = new THREE.Mesh(GEO.beardMid, hairMat);
    mid.position.set(0, -0.39, -0.245);
    mid.castShadow = true;
    beardGroup.add(mid);

    const clasp = new THREE.Mesh(GEO.beardClasp, SHARED_MAT.buckle);
    clasp.position.set(0, -0.46, -0.245);
    beardGroup.add(clasp);

    const tip = new THREE.Mesh(GEO.beardTip, hairMat);
    tip.position.set(0, -0.535, -0.24);
    tip.castShadow = true;
    beardGroup.add(tip);

    headGroup.add(beardGroup);
  }
}

/**
 * Attach articulated fluttering back wings for Fae (gossamer butterfly wings)
 * or Dark Fae (jagged twilight moth wings). Returns `{ leftWingPivot, rightWingPivot }`.
 */
function buildRaceWings(extraParts, bodyRoot) {
  const isFae = extraParts.includes('faeWings');
  const isDarkFae = extraParts.includes('darkFaeWings');
  if (!isFae && !isDarkFae) return null;

  const upperMat = isDarkFae ? SHARED_MAT.darkFaeWingMembrane : SHARED_MAT.faeWingMembrane;
  const lowerMat = isDarkFae ? SHARED_MAT.darkFaeWingLowerMembrane : SHARED_MAT.faeWingLowerMembrane;
  const accentMat = isDarkFae ? SHARED_MAT.darkFaeWingAccent : SHARED_MAT.faeWingAccent;
  const ribMat = isDarkFae ? SHARED_MAT.darkFaeWingRib : SHARED_MAT.faeWingAccent;

  const makeWing = (sign) => {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.13, 1.18, 0.21);
    pivot.rotation.y = sign * -0.34;

    // Upper sweeping blade
    const upper = new THREE.Mesh(GEO.faeWingUpper, upperMat);
    upper.position.set(sign * 0.44, 0.24, 0.05);
    upper.rotation.z = sign * (isDarkFae ? 0.46 : 0.36);
    pivot.add(upper);

    // Outer wing tip / jagged moth point
    const tip = new THREE.Mesh(GEO.faeWingTip, upperMat);
    tip.scale.set(1.0, 1.0, 0.12);
    tip.position.set(sign * 0.86, isDarkFae ? 0.5 : 0.42, 0.06);
    tip.rotation.z = sign * (isDarkFae ? -0.92 : -1.06);
    pivot.add(tip);

    // Leading-edge wing vein rib
    const rib = new THREE.Mesh(GEO.faeWingRib, ribMat);
    rib.position.set(sign * 0.42, 0.38, 0.05);
    rib.rotation.z = sign * (isDarkFae ? 0.48 : 0.38);
    pivot.add(rib);

    // Glowing eye-spot ornament
    const spot = new THREE.Mesh(GEO.faeWingSpot, accentMat);
    spot.scale.set(1.0, 1.0, 0.3);
    spot.position.set(sign * 0.56, 0.29, 0.065);
    pivot.add(spot);

    // Lower secondary wing petal (kept comfortably above y = 0 for grounding)
    const lower = new THREE.Mesh(GEO.faeWingLower, lowerMat);
    lower.position.set(sign * 0.34, -0.14, 0.03);
    lower.rotation.z = sign * (isDarkFae ? -0.38 : -0.26);
    pivot.add(lower);

    if (isDarkFae) {
      // Trailing twilight moth tail point
      const tail = new THREE.Mesh(GEO.darkFaeTail, lowerMat);
      tail.scale.set(1.0, 1.0, 0.16);
      tail.position.set(sign * 0.48, -0.36, 0.03);
      tail.rotation.z = sign * 2.7;
      pivot.add(tail);
    } else {
      const lowerSpot = new THREE.Mesh(GEO.faeWingSpot, accentMat);
      lowerSpot.scale.set(0.66, 0.66, 0.28);
      lowerSpot.position.set(sign * 0.4, -0.16, 0.045);
      pivot.add(lowerSpot);
    }

    bodyRoot.add(pivot);
    return pivot;
  };

  return {
    leftWingPivot: makeWing(-1),
    rightWingPivot: makeWing(1),
  };
}

/**
 * Attach class-specific low-poly primitive weapons to the articulated arms / back.
 * Keyed by `classSpec.weapon` so Step 2 classes plug in cleanly.
 */
function buildClassWeapon(weaponId, leftArm, rightArm, bodyRoot, tunicMat, trimMat) {
  if (weaponId === 'sword_shield') {
    // Broadsword held forward (-Z) in right hand
    const sword = new THREE.Group();
    sword.position.set(0.01, -0.56, -0.05);
    sword.rotation.x = -Math.PI / 2 + 0.18;

    const pommel = new THREE.Mesh(GEO.swordPommel, SHARED_MAT.buckle);
    pommel.position.y = -0.11;
    sword.add(pommel);

    const grip = new THREE.Mesh(GEO.swordGrip, SHARED_MAT.belt);
    sword.add(grip);

    const guard = new THREE.Mesh(GEO.swordGuard, SHARED_MAT.buckle);
    guard.position.y = 0.12;
    guard.castShadow = true;
    sword.add(guard);

    const blade = new THREE.Mesh(GEO.swordBlade, SHARED_MAT.steel);
    blade.position.y = 0.48;
    blade.castShadow = true;
    sword.add(blade);

    const tip = new THREE.Mesh(GEO.swordTip, SHARED_MAT.steel);
    tip.position.y = 0.89;
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(1.0, 1.0, 0.42);
    tip.castShadow = true;
    sword.add(tip);

    rightArm.add(sword);

    // Kite/hexagonal shield strapped to outer left forearm
    const shield = new THREE.Group();
    shield.position.set(-0.14, -0.37, -0.07);
    shield.rotation.z = Math.PI / 2;
    shield.rotation.x = 0.25;
    shield.scale.set(1.12, 1.0, 0.92);

    const rim = new THREE.Mesh(GEO.shieldRim, SHARED_MAT.steelDark);
    rim.castShadow = true;
    shield.add(rim);

    const face = new THREE.Mesh(GEO.shieldBody, tunicMat);
    face.position.y = 0.012;
    face.castShadow = true;
    shield.add(face);

    const boss = new THREE.Mesh(GEO.shieldBoss, SHARED_MAT.buckle);
    boss.position.y = 0.048;
    boss.scale.set(1, 0.65, 1);
    shield.add(boss);

    leftArm.add(shield);
    return;
  }

  if (weaponId === 'bow') {
    // Recurve wooden bow held vertically in left hand, pointing forward (-Z)
    const bow = new THREE.Group();
    bow.position.set(-0.05, -0.5, -0.13);
    bow.rotation.x = -0.16;

    const grip = new THREE.Mesh(GEO.bowGrip, SHARED_MAT.belt);
    bow.add(grip);

    for (const sign of [-1, 1]) {
      const limb = new THREE.Mesh(GEO.bowLimb, SHARED_MAT.wood);
      limb.position.set(0, sign * 0.24, 0.06);
      limb.rotation.x = sign * 0.42;
      limb.castShadow = true;
      bow.add(limb);

      const tip = new THREE.Mesh(GEO.bowTip, trimMat);
      tip.position.set(0, sign * 0.42, 0.14);
      tip.rotation.x = sign * 0.18;
      bow.add(tip);
    }

    const str = new THREE.Mesh(GEO.bowString, SHARED_MAT.bowString);
    str.position.set(0, 0, 0.16);
    bow.add(str);

    leftArm.add(bow);

    // Compact arrow quiver slung diagonally across the back (+Z)
    const quiver = new THREE.Group();
    quiver.position.set(0.16, 1.12, 0.39);
    quiver.rotation.z = -0.34;
    quiver.rotation.x = 0.12;

    const body = new THREE.Mesh(GEO.quiver, SHARED_MAT.belt);
    body.castShadow = true;
    quiver.add(body);

    for (const [ax, az] of [
      [-0.03, -0.02],
      [0.03, -0.01],
      [0, 0.03],
    ]) {
      const shaft = new THREE.Mesh(GEO.arrowShaft, SHARED_MAT.wood);
      shaft.position.set(ax, 0.26, az);
      quiver.add(shaft);

      const fletch = new THREE.Mesh(GEO.arrowFletch, SHARED_MAT.fletch);
      fletch.position.set(ax, 0.34, az);
      quiver.add(fletch);
    }

    bodyRoot.add(quiver);
    return;
  }

  if (weaponId === 'mace') {
    // Flanged golden Cleric mace held in right hand
    const mace = new THREE.Group();
    mace.position.set(0.01, -0.55, -0.05);
    mace.rotation.x = -Math.PI / 2 + 0.24;

    const shaft = new THREE.Mesh(GEO.maceShaft, SHARED_MAT.wood);
    shaft.position.y = 0.24;
    shaft.castShadow = true;
    mace.add(shaft);

    const core = new THREE.Mesh(GEO.maceHead, SHARED_MAT.buckle);
    core.position.y = 0.58;
    core.castShadow = true;
    mace.add(core);

    const finA = new THREE.Mesh(GEO.maceFin, SHARED_MAT.buckle);
    finA.position.y = 0.58;
    finA.castShadow = true;
    const finB = new THREE.Mesh(GEO.maceFin, SHARED_MAT.buckle);
    finB.position.y = 0.58;
    finB.rotation.y = Math.PI / 2;
    finB.castShadow = true;
    mace.add(finA, finB);

    const gem = new THREE.Mesh(GEO.maceGem, SHARED_MAT.maceGlow);
    gem.position.y = 0.74;
    mace.add(gem);

    rightArm.add(mace);
    return;
  }

  if (weaponId === 'greatsword') {
    // Templar: bright two-handed sunsteel greatsword with a gleaming gold crossguard
    const gs = new THREE.Group();
    gs.position.set(0.0, -0.55, -0.06);
    gs.rotation.x = -0.96;
    gs.rotation.z = -0.08;

    const pommel = new THREE.Mesh(GEO.gsPommel, SHARED_MAT.sunGold);
    pommel.position.y = -0.29;
    gs.add(pommel);

    const grip = new THREE.Mesh(GEO.gsGrip, SHARED_MAT.belt);
    grip.position.y = -0.06;
    gs.add(grip);

    const guard = new THREE.Mesh(GEO.gsGuard, SHARED_MAT.sunGold);
    guard.position.y = 0.17;
    guard.castShadow = true;
    gs.add(guard);

    for (const sign of [-1, 1]) {
      const wing = new THREE.Mesh(GEO.gsGuardWing, SHARED_MAT.sunGold);
      wing.position.set(sign * 0.27, 0.21, 0);
      wing.rotation.z = sign * 0.45;
      wing.castShadow = true;
      gs.add(wing);
    }

    const gem = new THREE.Mesh(GEO.gsGem, SHARED_MAT.maceGlow);
    gem.position.set(0, 0.17, 0);
    gem.scale.set(1.0, 1.0, 1.35);
    gs.add(gem);

    const blade = new THREE.Mesh(GEO.gsBlade, SHARED_MAT.sunsteel);
    blade.position.y = 0.79;
    blade.castShadow = true;
    gs.add(blade);

    const fuller = new THREE.Mesh(GEO.gsFuller, SHARED_MAT.sunGold);
    fuller.position.y = 0.67;
    gs.add(fuller);

    const tip = new THREE.Mesh(GEO.gsTip, SHARED_MAT.sunsteel);
    tip.position.y = 1.53;
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(1.0, 1.0, 0.39);
    tip.castShadow = true;
    gs.add(tip);

    rightArm.add(gs);
    return;
  }

  if (weaponId === 'war_scythe') {
    // Reaver: dark two-handed war scythe with a curved crimson-tinted reaping blade
    const scythe = new THREE.Group();
    scythe.position.set(0.0, -0.55, -0.06);
    scythe.rotation.x = -0.92;
    scythe.rotation.z = -0.06;

    const shaft = new THREE.Mesh(GEO.scytheShaft, SHARED_MAT.darkIron);
    shaft.position.y = 0.52;
    shaft.castShadow = true;
    scythe.add(shaft);

    const butt = new THREE.Mesh(GEO.scytheButt, SHARED_MAT.ashIron);
    butt.position.y = -0.45;
    butt.rotation.x = Math.PI;
    scythe.add(butt);

    const wrapA = new THREE.Mesh(GEO.scytheRing, SHARED_MAT.ashIron);
    wrapA.position.y = 0.22;
    const wrapB = new THREE.Mesh(GEO.scytheRing, SHARED_MAT.ashIron);
    wrapB.position.y = 1.18;
    scythe.add(wrapA, wrapB);

    const collar = new THREE.Mesh(GEO.scytheCollar, SHARED_MAT.darkIron);
    collar.position.set(0, 1.44, -0.01);
    collar.castShadow = true;
    scythe.add(collar);

    const backSpike = new THREE.Mesh(GEO.scytheBackSpike, SHARED_MAT.ashIron);
    backSpike.position.set(0, 1.47, 0.16);
    backSpike.rotation.x = Math.PI / 2 - 0.2;
    scythe.add(backSpike);

    // 3-segment curved crimson-tinted blade sweeping forward-and-down (-Z)
    const segA = new THREE.Group();
    segA.position.set(0, 1.48, -0.2);
    segA.rotation.x = 0.18;
    const bladeA = new THREE.Mesh(GEO.scytheBladeA, SHARED_MAT.scytheBlade);
    bladeA.castShadow = true;
    const edgeA = new THREE.Mesh(GEO.scytheEdgeA, SHARED_MAT.crimsonEdge);
    edgeA.position.y = -0.068;
    segA.add(bladeA, edgeA);
    scythe.add(segA);

    const segB = new THREE.Group();
    segB.position.set(0, 1.38, -0.5);
    segB.rotation.x = 0.56;
    const bladeB = new THREE.Mesh(GEO.scytheBladeB, SHARED_MAT.scytheBlade);
    bladeB.castShadow = true;
    const edgeB = new THREE.Mesh(GEO.scytheEdgeB, SHARED_MAT.crimsonEdge);
    edgeB.position.y = -0.056;
    segB.add(bladeB, edgeB);
    scythe.add(segB);

    const tip = new THREE.Mesh(GEO.scytheTip, SHARED_MAT.crimsonEdge);
    tip.position.set(0, 1.15, -0.73);
    tip.rotation.x = -Math.PI / 2 - 0.88;
    tip.scale.set(0.42, 1.0, 0.96);
    tip.castShadow = true;
    scythe.add(tip);

    rightArm.add(scythe);
    return;
  }

  if (weaponId === 'wizard_staff') {
    // Wizard: gilded sapphire-wood Crystal Staff crowned with a floating glowing cyan crystal
    const staff = new THREE.Group();
    staff.position.set(0.01, -0.54, -0.06);
    staff.rotation.x = -0.78;
    staff.rotation.z = -0.05;

    const shaft = new THREE.Mesh(GEO.staffShaft, SHARED_MAT.wizardWood);
    shaft.position.y = 0.5;
    shaft.castShadow = true;
    staff.add(shaft);

    const ferrule = new THREE.Mesh(GEO.staffFerrule, SHARED_MAT.silverTrim);
    ferrule.position.y = -0.4;
    ferrule.rotation.x = Math.PI;
    staff.add(ferrule);

    const gripRing = new THREE.Mesh(GEO.hexBand, SHARED_MAT.sunGold);
    gripRing.position.y = 0.14;
    staff.add(gripRing);

    const collar = new THREE.Mesh(GEO.staffCollar, SHARED_MAT.silverTrim);
    collar.position.y = 1.38;
    staff.add(collar);

    // 4 flared silver prongs cradling the crystal
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const prong = new THREE.Mesh(GEO.staffProng, SHARED_MAT.silverTrim);
      prong.position.set(Math.cos(a) * 0.105, 1.54, Math.sin(a) * 0.105);
      prong.rotation.z = -Math.cos(a) * 0.36;
      prong.rotation.x = Math.sin(a) * 0.36;
      staff.add(prong);
    }

    const crystal = new THREE.Mesh(GEO.staffCrystal, SHARED_MAT.wizardCrystal);
    crystal.position.y = 1.62;
    crystal.scale.set(0.86, 1.32, 0.86);
    staff.add(crystal);

    const halo = new THREE.Mesh(GEO.staffHalo, SHARED_MAT.sunGold);
    halo.position.y = 1.62;
    halo.rotation.x = Math.PI / 2 - 0.35;
    halo.rotation.y = 0.3;
    staff.add(halo);

    rightArm.add(staff);
    return;
  }

  if (weaponId === 'warlock_staff') {
    // Warlock: dark iron Hexbone Rod with twin bone horns cradling a violet pact orb
    const rod = new THREE.Group();
    rod.position.set(0.01, -0.54, -0.06);
    rod.rotation.x = -0.82;
    rod.rotation.z = -0.06;

    const shaft = new THREE.Mesh(GEO.hexShaft, SHARED_MAT.darkIron);
    shaft.position.y = 0.49;
    shaft.castShadow = true;
    rod.add(shaft);

    const butt = new THREE.Mesh(GEO.staffFerrule, SHARED_MAT.ashIron);
    butt.position.y = -0.4;
    butt.rotation.x = Math.PI;
    rod.add(butt);

    const bandA = new THREE.Mesh(GEO.hexBand, SHARED_MAT.warlockBone);
    bandA.position.y = 0.18;
    const bandB = new THREE.Mesh(GEO.hexBand, SHARED_MAT.warlockBone);
    bandB.position.y = 1.18;
    const bandC = new THREE.Mesh(GEO.staffCollar, SHARED_MAT.darkIron);
    bandC.position.y = 1.36;
    rod.add(bandA, bandB, bandC);

    // Twin crescent bone horns sweeping outward and inward around the floating orb
    for (const sign of [-1, 1]) {
      const low = new THREE.Mesh(GEO.hexHornLow, SHARED_MAT.warlockBone);
      low.position.set(sign * 0.13, 1.48, 0);
      low.rotation.z = -sign * 0.62;
      low.castShadow = true;
      rod.add(low);

      const upper = new THREE.Mesh(GEO.hexHornTip, SHARED_MAT.warlockBone);
      upper.position.set(sign * 0.18, 1.7, 0);
      upper.rotation.z = sign * 0.32;
      upper.castShadow = true;
      rod.add(upper);
    }

    const orb = new THREE.Mesh(GEO.hexOrb, SHARED_MAT.warlockOrb);
    orb.position.y = 1.6;
    rod.add(orb);

    const shardA = new THREE.Mesh(GEO.hexShard, SHARED_MAT.warlockEmber);
    shardA.position.set(0, 1.84, 0.04);
    const shardB = new THREE.Mesh(GEO.hexShard, SHARED_MAT.warlockEmber);
    shardB.position.set(0, 1.43, -0.14);
    rod.add(shardA, shardB);

    rightArm.add(rod);
    return;
  }

  if (weaponId === 'druid_staff') {
    // Druid: gnarled living branch capped with blooming leaf cluster
    const staff = new THREE.Group();
    staff.position.set(0.01, -0.54, -0.06);
    staff.rotation.x = -0.82;
    staff.rotation.z = -0.05;

    const shaft = new THREE.Mesh(GEO.druidShaft, SHARED_MAT.druidWood);
    shaft.position.y = 0.48;
    shaft.castShadow = true;
    staff.add(shaft);

    const butt = new THREE.Mesh(GEO.staffFerrule, SHARED_MAT.ashIron);
    butt.position.y = -0.4;
    butt.rotation.x = Math.PI;
    staff.add(butt);

    const bandA = new THREE.Mesh(GEO.hexBand, SHARED_MAT.druidWood);
    bandA.position.y = 0.18;
    const bandB = new THREE.Mesh(GEO.hexBand, SHARED_MAT.druidWood);
    bandB.position.y = 1.18;
    staff.add(bandA, bandB);

    // tangled branch forks
    for (const sign of [-1, 1]) {
      const branch = new THREE.Mesh(GEO.druidBranch, SHARED_MAT.druidWood);
      branch.position.set(sign * 0.08, 1.38, 0);
      branch.rotation.z = -sign * 0.45;
      branch.rotation.x = 0.2;
      staff.add(branch);
    }

    const bloom = new THREE.Mesh(GEO.druidCrown, SHARED_MAT.druidBloom);
    bloom.position.y = 1.58;
    bloom.scale.set(1.0, 1.15, 1.0);
    staff.add(bloom);

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const leaf = new THREE.Mesh(GEO.druidLeaf, SHARED_MAT.druidLeaf);
      leaf.position.set(Math.cos(a) * 0.09, 1.46, Math.sin(a) * 0.09);
      leaf.rotation.z = Math.cos(a) * 0.6;
      leaf.rotation.x = Math.sin(a) * 0.6 - 0.35;
      staff.add(leaf);
    }

    rightArm.add(staff);
    return;
  }

  if (weaponId === 'daggers') {
    // Rogue: twin wicked low-poly daggers — one per hand, forward stiletto
    const makeDagger = (isLeft) => {
      const dagger = new THREE.Group();
      const xOff = isLeft ? -0.02 : 0.02;
      dagger.position.set(xOff, -0.52, -0.06);
      dagger.rotation.x = -Math.PI / 2 + 0.22;
      dagger.rotation.z = isLeft ? 0.12 : -0.12;

      const grip = new THREE.Mesh(GEO.daggerGrip, SHARED_MAT.rogueDark);
      grip.position.y = -0.04;
      dagger.add(grip);

      const guard = new THREE.Mesh(GEO.daggerGuard, SHARED_MAT.rogueDark);
      guard.position.y = 0.04;
      dagger.add(guard);

      const pommel = new THREE.Mesh(GEO.swordPommel, SHARED_MAT.buckle);
      pommel.position.y = -0.12;
      pommel.scale.set(0.6, 0.7, 0.6);
      dagger.add(pommel);

      const blade = new THREE.Mesh(GEO.daggerBlade, SHARED_MAT.rogueSteel);
      blade.position.y = 0.26;
      blade.castShadow = true;
      dagger.add(blade);

      const tip = new THREE.Mesh(GEO.swordTip, SHARED_MAT.rogueSteel);
      tip.position.y = 0.5;
      tip.rotation.y = Math.PI / 4;
      tip.scale.set(0.58, 0.75, 0.38);
      tip.castShadow = true;
      dagger.add(tip);

      return dagger;
    };

    rightArm.add(makeDagger(false));
    leftArm.add(makeDagger(true));
    return;
  }

  if (weaponId === 'monk_staff') {
    // Monk: Dawnsworn ash quarterstaff with linen wraps and teal end caps
    const staff = new THREE.Group();
    staff.position.set(0.01, -0.54, -0.06);
    staff.rotation.x = -0.82;
    staff.rotation.z = -0.05;

    const shaft = new THREE.Mesh(GEO.monkShaft, SHARED_MAT.wood);
    shaft.position.y = 0.48;
    shaft.castShadow = true;
    staff.add(shaft);

    const butt = new THREE.Mesh(GEO.monkTip, SHARED_MAT.monkTeal);
    butt.position.y = -0.42;
    butt.rotation.x = Math.PI;
    staff.add(butt);

    const tip = new THREE.Mesh(GEO.monkTip, SHARED_MAT.monkTeal);
    tip.position.y = 1.38;
    staff.add(tip);

    const grip = new THREE.Mesh(GEO.monkGrip, SHARED_MAT.monkWrap);
    grip.position.y = 0.12;
    staff.add(grip);

    const ringA = new THREE.Mesh(GEO.monkRing, SHARED_MAT.silverTrim);
    ringA.position.y = 0.30;
    const ringB = new THREE.Mesh(GEO.monkRing, SHARED_MAT.silverTrim);
    ringB.position.y = -0.06;
    staff.add(ringA, ringB);

    const capA = new THREE.Mesh(GEO.monkCap, SHARED_MAT.silverTrim);
    capA.position.y = 1.18;
    const capB = new THREE.Mesh(GEO.monkCap, SHARED_MAT.silverTrim);
    capB.position.y = -0.22;
    capB.rotation.x = Math.PI;
    staff.add(capA, capB);

    rightArm.add(staff);
    return;
  }
}

/**
 * Build a complete low-poly character mesh from an appearance object, classId,
 * and optional visual overrides (used identically for the customization preview,
 * every player in the world, AND camp leader NPCs).
 *
 * Supported options:
 *   - scaleMultiplier: number (e.g. 1.2 for camp leaders)
 *   - weapon: override weapon id ('sword_shield' | 'bow' | 'mace' | 'greatsword' | 'war_scythe' | 'wizard_staff' | 'warlock_staff')
 *   - capeColor: hex string — adds a flowing team-colored cape with gold clasps
 *   - hidePack: boolean (defaults true when capeColor is set so cape sits cleanly)
 *   - showArmor: boolean — when true, base is underwear (bare skin + briefs); armor overlays show only when equipped (player preview). Defaults false for NPCs so they stay clothed.
 */
export function createCharacterMesh(rawAppearance, rawClassId = DEFAULT_CLASS_ID, options = {}) {
  const appearance = normalizeAppearance(rawAppearance);
  const classId = normalizeClassId(rawClassId);
  const classSpec = getClassSpec(classId);
  const weaponId = options.weapon || classSpec.weapon;
  const scaleMultiplier =
    Number.isFinite(options.scaleMultiplier) && options.scaleMultiplier > 0
      ? options.scaleMultiplier
      : 1.0;
  const capeColor = typeof options.capeColor === 'string' ? options.capeColor : null;
  const raceSpec = getRaceSpec(appearance.race);
  const hasWings =
    raceSpec.extraParts.includes('faeWings') || raceSpec.extraParts.includes('darkFaeWings');
  const hidePack = options.hidePack ?? Boolean(capeColor || hasWings);
  const teamSpec = getTeamSpec(raceSpec.team);
  const skinSpec = raceSpec.skinPalette[appearance.skin] || raceSpec.skinPalette[0];
  const hairSpec = HAIR_COLORS[appearance.hairColor];
  const outfitSpec = OUTFIT_COLORS[appearance.outfit];
  const hairStyleSpec = HAIR_STYLES[appearance.hairStyle];
  const buildSpec = BODY_BUILDS[appearance.build];
  const genderId =
    typeof appearance.gender === 'string' && Object.hasOwn(GENDER_SCALES, appearance.gender)
      ? appearance.gender
      : DEFAULT_GENDER_ID;
  const genderSpec = GENDER_SCALES[genderId] || GENDER_SCALES[DEFAULT_GENDER_ID];
  const isFemale = genderId === 'female';

  const skinColor = new THREE.Color(skinSpec.hex);
  const skinShadeColor = skinColor.clone().multiplyScalar(0.86);

  const skinMat = flatMat(skinSpec.hex, { roughness: 0.78 });
  const skinShadeMat = flatMat(skinShadeColor, { roughness: 0.82 });
  const hairMat = flatMat(hairSpec.hex, { roughness: 0.88 });
  const tunicMat = flatMat(outfitSpec.hex);
  const trimMat = flatMat(outfitSpec.trim);
  // Underwear fabrics use outfit color as accent so customization still reads
  const briefMat = flatMat('#f3ece2', { roughness: 0.9 });
  const briefBandMat = flatMat(outfitSpec.hex, { roughness: 0.8 });
  const showArmor = options.showArmor === true;
  const ownedMaterials = [skinMat, skinShadeMat, hairMat, tunicMat, trimMat, briefMat, briefBandMat];

  const group = new THREE.Group();

  // Stack build + gender scaling directly on top of race scaling + optional leader scaleMultiplier from y = 0
  const totalScaleX = raceSpec.widthScale * buildSpec.scaleX * scaleMultiplier * genderSpec.width;
  const totalScaleY = raceSpec.heightScale * buildSpec.scaleY * scaleMultiplier * genderSpec.height;
  const totalScaleZ = raceSpec.depthScale * buildSpec.scaleZ * scaleMultiplier * genderSpec.depth;

  const bodyRoot = new THREE.Group();
  bodyRoot.scale.set(totalScaleX, totalScaleY, totalScaleZ);
  group.add(bodyRoot);

  // Legs pivoted at hip (y = 0.68) — underwear mode = bare skin + briefs; clothed = pants
  const bootArmors = [];
  const makeLeg = (sideX) => {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, 0.68, 0);
    const legMat = showArmor ? skinMat : SHARED_MAT.pants;
    const leg = new THREE.Mesh(GEO.leg, legMat);
    leg.position.y = -0.28;
    leg.castShadow = true;
    pivot.add(leg);
    const bootMat = showArmor ? skinMat : SHARED_MAT.boot;
    const boot = new THREE.Mesh(GEO.boot, bootMat);
    boot.position.set(0, -0.59, -0.03);
    boot.castShadow = true;
    pivot.add(boot);
    // Boot armor overlay (hidden until boots equipped)
    const bootArmorGeo = GEO.bootArmor;
    const bootArmorMat = flatMat('#9aa3af', { roughness: 0.45, metalness: 0.35 });
    ownedMaterials.push(bootArmorMat);
    const bootArmor = new THREE.Mesh(bootArmorGeo, bootArmorMat);
    bootArmor.position.set(0, -0.58, 0.02);
    bootArmor.castShadow = true;
    bootArmor.visible = false;
    bootArmor.userData.isBootArmor = true;
    bootArmors.push({ mesh: bootArmor, mat: bootArmorMat, baseColor: new THREE.Color('#9aa3af') });
    pivot.add(bootArmor);
    return pivot;
  };
  const hipSpread = 0.17 * genderSpec.hip;
  const leftLeg = makeLeg(-hipSpread);
  const rightLeg = makeLeg(hipSpread);
  bodyRoot.add(leftLeg, rightLeg);

  // Torso — underwear mode = bare skin; clothed = tunic (distinct gender silhouette)
  const torsoMat = showArmor ? skinMat : tunicMat;
  const torso = new THREE.Mesh(GEO.torso, torsoMat);
  torso.position.y = 1.04;
  torso.castShadow = true;
  torso.receiveShadow = true;
  torso.userData.isBaseTorso = true;
  if (isFemale) {
    torso.scale.set(0.92, 0.98, 0.96);
  } else {
    torso.scale.set(1.07, 1.02, 1.05);
  }
  bodyRoot.add(torso);

  // Gender chest distinction — low-poly box breasts for female only (male has no pec bulk)
  const chestDetailMat = torsoMat;
  if (isFemale) {
    for (const sign of [-1, 1]) {
      const breast = new THREE.Mesh(GEO.breast, chestDetailMat);
      breast.position.set(sign * 0.15, 1.14, -0.24);
      breast.castShadow = true;
      bodyRoot.add(breast);
    }
  }

  // Underwear briefs — only in showArmor mode (hip width distinct)
  let briefsMesh = null;
  let briefBandMesh = null;
  let undershirtMesh = null;
  if (showArmor) {
    briefsMesh = new THREE.Mesh(GEO.briefs, briefMat);
    briefsMesh.position.y = 0.78;
    briefsMesh.scale.x = isFemale ? 1.06 : 0.94;
    briefsMesh.castShadow = true;
    bodyRoot.add(briefsMesh);
    briefBandMesh = new THREE.Mesh(GEO.briefBand, briefBandMat);
    briefBandMesh.position.y = 0.90;
    briefBandMesh.scale.x = isFemale ? 1.06 : 0.94;
    bodyRoot.add(briefBandMesh);
    undershirtMesh = new THREE.Mesh(GEO.undershirt, briefMat);
    undershirtMesh.position.y = 1.06;
    undershirtMesh.scale.x = isFemale ? 0.94 : 1.05;
    undershirtMesh.castShadow = true;
    bodyRoot.add(undershirtMesh);
  }

  // Collar / belt / pauldrons — hide in underwear mode (armor will provide them)
  const collar = new THREE.Mesh(GEO.collar, trimMat);
  collar.position.y = 1.38;
  collar.visible = !showArmor;
  collar.userData.isClothCollar = true;
  bodyRoot.add(collar);

  const belt = new THREE.Mesh(GEO.belt, SHARED_MAT.belt);
  belt.position.y = 0.78;
  belt.visible = !showArmor;
  belt.userData.isClothBelt = true;
  bodyRoot.add(belt);

  const buckle = new THREE.Mesh(GEO.buckle, SHARED_MAT.buckle);
  buckle.position.set(0, 0.78, -0.22);
  buckle.visible = !showArmor;
  bodyRoot.add(buckle);

  const leftPauldron = new THREE.Mesh(GEO.pauldron, trimMat);
  leftPauldron.position.set(-0.4, 1.32, 0);
  leftPauldron.rotation.z = 0.18;
  leftPauldron.castShadow = true;
  leftPauldron.visible = !showArmor;
  bodyRoot.add(leftPauldron);

  const rightPauldron = new THREE.Mesh(GEO.pauldron, trimMat);
  rightPauldron.position.set(0.4, 1.32, 0);
  rightPauldron.rotation.z = -0.18;
  rightPauldron.castShadow = true;
  rightPauldron.visible = !showArmor;
  bodyRoot.add(rightPauldron);

  // Chest armor overlay — hidden until chest equipped (gender-aware silhouette)
  const chestArmorMat = flatMat('#9aa3af', { roughness: 0.42, metalness: 0.42 });
  const chestTrimMat = flatMat('#d1d5db', { roughness: 0.45, metalness: 0.25 });
  ownedMaterials.push(chestArmorMat, chestTrimMat);
  const chestArmorGroup = new THREE.Group();
  chestArmorGroup.visible = false;
  chestArmorGroup.userData.isChestArmor = true;
  const chestPlate = new THREE.Mesh(GEO.chestPlate, chestArmorMat);
  chestPlate.position.y = 1.04;
  chestPlate.castShadow = true;
  chestPlate.receiveShadow = true;
  chestPlate.scale.set(isFemale ? 0.94 : 1.08, isFemale ? 0.99 : 1.02, isFemale ? 0.97 : 1.04);
  chestArmorGroup.add(chestPlate);
  const chestTrim = new THREE.Mesh(GEO.chestTrim, chestTrimMat);
  chestTrim.position.y = 1.36;
  chestTrim.scale.x = isFemale ? 0.94 : 1.08;
  chestArmorGroup.add(chestTrim);
  const armorPauldronL = new THREE.Mesh(GEO.pauldron, chestTrimMat);
  armorPauldronL.position.set(-0.42 * genderSpec.shoulder, 1.33, 0);
  armorPauldronL.rotation.z = 0.18;
  armorPauldronL.castShadow = true;
  chestArmorGroup.add(armorPauldronL);
  const armorPauldronR = new THREE.Mesh(GEO.pauldron, chestTrimMat);
  armorPauldronR.position.set(0.42 * genderSpec.shoulder, 1.33, 0);
  armorPauldronR.rotation.z = -0.18;
  armorPauldronR.castShadow = true;
  chestArmorGroup.add(armorPauldronR);
  const armorBelt = new THREE.Mesh(GEO.belt, chestArmorMat);
  armorBelt.position.y = 0.78;
  armorBelt.scale.x = isFemale ? 1.05 : 0.96;
  chestArmorGroup.add(armorBelt);
  const armorBuckle = new THREE.Mesh(GEO.buckle, SHARED_MAT.buckle);
  armorBuckle.position.set(0, 0.78, -0.24);
  chestArmorGroup.add(armorBuckle);
  bodyRoot.add(chestArmorGroup);

  if (!hidePack) {
    const pack = new THREE.Mesh(GEO.pack, SHARED_MAT.pack);
    pack.position.set(0, 1.06, 0.27);
    pack.castShadow = true;
    bodyRoot.add(pack);

    const bedroll = new THREE.Mesh(GEO.bedroll, SHARED_MAT.bedroll);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 1.32, 0.28);
    bedroll.castShadow = true;
    bodyRoot.add(bedroll);
  }

  let capePivot = null;
  if (capeColor) {
    const capeBase = new THREE.Color(capeColor);
    const capeDark = capeBase.clone().multiplyScalar(0.78);
    const capeMat = flatMat(capeBase, { roughness: 0.82 });
    const capeHemMat = flatMat(capeDark, { roughness: 0.86 });
    ownedMaterials.push(capeMat, capeHemMat);

    // Draped mantle + two gold clasps across shoulders
    const mantle = new THREE.Mesh(GEO.capeTop, capeMat);
    mantle.position.set(0, 1.39, 0.14);
    mantle.castShadow = true;
    bodyRoot.add(mantle);

    for (const sign of [-1, 1]) {
      const clasp = new THREE.Mesh(GEO.capeClasp, SHARED_MAT.buckle);
      clasp.position.set(sign * 0.24, 1.37, -0.18);
      bodyRoot.add(clasp);
    }

    capePivot = new THREE.Group();
    capePivot.position.set(0, 1.36, 0.22);

    const upper = new THREE.Mesh(GEO.capeUpper, capeMat);
    upper.position.set(0, -0.28, 0.08);
    upper.rotation.x = 0.2;
    upper.castShadow = true;
    capePivot.add(upper);

    const lower = new THREE.Mesh(GEO.capeLower, capeMat);
    lower.position.set(0, -0.82, 0.21);
    lower.rotation.x = 0.24;
    lower.castShadow = true;
    capePivot.add(lower);

    const hem = new THREE.Mesh(GEO.capeHem, SHARED_MAT.buckle);
    hem.position.set(0, -1.12, 0.28);
    hem.rotation.x = 0.24;
    capePivot.add(hem);

    const trim = new THREE.Mesh(GEO.capeHem, capeHemMat);
    trim.position.set(0, -1.04, 0.26);
    trim.rotation.x = 0.24;
    capePivot.add(trim);

    bodyRoot.add(capePivot);
  }

  // Arms pivoted at shoulder (y = 1.28) — bare skin in underwear mode (gender shoulder spread)
  const shoulderSpread = 0.44 * genderSpec.shoulder;
  const collarScaleX = isFemale ? 0.92 : 1.08;
  const makeArm = (sideX) => {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, 1.28, 0);
    const sleeveMat = showArmor ? skinMat : tunicMat;
    const sleeve = new THREE.Mesh(GEO.arm, sleeveMat);
    sleeve.position.y = -0.25;
    sleeve.castShadow = true;
    sleeve.userData.isBaseSleeve = true;
    // Slightly slimmer arms for female, thicker for male
    sleeve.scale.x = isFemale ? 0.92 : 1.05;
    sleeve.scale.z = isFemale ? 0.92 : 1.05;
    pivot.add(sleeve);
    const cuff = new THREE.Mesh(GEO.cuff, trimMat);
    cuff.position.y = -0.45;
    cuff.visible = !showArmor;
    pivot.add(cuff);
    const hand = new THREE.Mesh(GEO.hand, skinMat);
    hand.position.y = -0.56;
    hand.castShadow = true;
    pivot.add(hand);
    return pivot;
  };
  const leftArm = makeArm(-shoulderSpread);
  const rightArm = makeArm(shoulderSpread);
  bodyRoot.add(leftArm, rightArm);

  // Apply collar/pauldron shoulder scaling that was deferred until gender known
  collar.scale.x = collarScaleX;
  leftPauldron.position.x = -0.4 * genderSpec.shoulder;
  rightPauldron.position.x = 0.4 * genderSpec.shoulder;

  // Attach class/NPC weapon primitives (shows identically in preview, players, and leaders)
  const prevLeftCount = leftArm.children.length;
  const prevRightCount = rightArm.children.length;
  const prevBodyCount = bodyRoot.children.length;
  buildClassWeapon(weaponId, leftArm, rightArm, bodyRoot, tunicMat, trimMat);

  // Track attached weapon meshes so equipping a weapon can tint its color by quality tier
  // without mutating shared materials across other characters.
  const weaponParts = [];
  const collectWeaponMeshes = (parent, startIdx) => {
    for (let i = startIdx; i < parent.children.length; i++) {
      parent.children[i].traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material !== tunicMat && obj.material !== SHARED_MAT.belt) {
          weaponParts.push({ mesh: obj, baseMat: obj.material, tintMat: null });
        }
      });
    }
  };
  collectWeaponMeshes(leftArm, prevLeftCount);
  collectWeaponMeshes(rightArm, prevRightCount);
  collectWeaponMeshes(bodyRoot, prevBodyCount);

  // Attach articulated wings for Fae / Dark Fae
  const wingPivots = buildRaceWings(raceSpec.extraParts, bodyRoot);

  // Tails for Felin (lithe ringed cat tail) and Werewolf (bushy lupine tail)
  let catTailPivot = null;
  let wolfTailPivot = null;
  if (raceSpec.extraParts.includes('catTail')) {
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.74, 0.28);
    const tail = new THREE.Mesh(GEO.catTail, skinMat);
    tail.position.set(0, -0.18, 0.14);
    tail.rotation.x = 0.55;
    tail.castShadow = true;
    tailPivot.add(tail);
    const tip = new THREE.Mesh(GEO.catTailTip, skinShadeMat);
    tip.position.set(0, -0.45, 0.32);
    tip.rotation.x = 0.55;
    tailPivot.add(tip);
    bodyRoot.add(tailPivot);
    catTailPivot = tailPivot;
    group.userData.catTailPivot = tailPivot;
  }
  if (raceSpec.extraParts.includes('wolfTail')) {
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.72, 0.32);
    const tail = new THREE.Mesh(GEO.wolfTail, skinMat);
    tail.position.set(0, -0.14, 0.08);
    tail.rotation.x = 0.85;
    tail.castShadow = true;
    tailPivot.add(tail);
    // darker tip
    const tipA = new THREE.Mesh(GEO.catTailTip, skinShadeMat);
    tipA.scale.set(1.4, 0.9, 1.4);
    tipA.position.set(0, -0.34, 0.22);
    tipA.rotation.x = 0.85;
    tailPivot.add(tipA);
    bodyRoot.add(tailPivot);
    wolfTailPivot = tailPivot;
    group.userData.wolfTailPivot = tailPivot;
  }

  // Head group with proportion balance + race headScale (preserve race proportions when scaleMultiplier != 1)
  const baseScaleX = raceSpec.widthScale * buildSpec.scaleX * genderSpec.width;
  const baseScaleY = raceSpec.heightScale * buildSpec.scaleY * genderSpec.height;
  const baseScaleZ = raceSpec.depthScale * buildSpec.scaleZ * genderSpec.depth;
  const headGroup = new THREE.Group();
  const headScaleX = (1 / Math.pow(baseScaleX, 0.55)) * raceSpec.headScale * genderSpec.head;
  const headScaleY = (1 / Math.pow(baseScaleY, 0.45)) * raceSpec.headScale * genderSpec.head;
  const headScaleZ = (1 / Math.pow(baseScaleZ, 0.55)) * raceSpec.headScale * genderSpec.head;
  headGroup.scale.set(headScaleX, headScaleY, headScaleZ);
  // Keep chin seated cleanly on shoulders at y = 1.40 regardless of scale
  headGroup.position.y = 1.4 + 0.26 * headScaleY;
  bodyRoot.add(headGroup);

  const head = new THREE.Mesh(GEO.head, skinMat);
  head.castShadow = true;
  head.receiveShadow = true;
  if (isFemale) {
    head.scale.set(0.96, 1.02, 0.94);
  } else {
    head.scale.set(1.04, 0.98, 1.06);
  }
  headGroup.add(head);
  const jawGeo = isFemale ? GEO.femaleJaw : GEO.maleJaw;
  const jawMesh = new THREE.Mesh(jawGeo, skinShadeMat);
  jawMesh.position.set(0, -0.23, -0.02);
  jawMesh.castShadow = true;
  headGroup.add(jawMesh);

  // Face details on -Z (front)
  const isOrc = raceSpec.extraParts.includes('tusks');
  const isGoblin = raceSpec.extraParts.includes('goblinFeatures');
  for (const sign of [-1, 1]) {
    const eye = new THREE.Mesh(GEO.eye, SHARED_MAT.eye);
    eye.position.set(sign * 0.115, 0.01, -0.255);
    headGroup.add(eye);

    const glint = new THREE.Mesh(GEO.eyeGlint, SHARED_MAT.eyeGlint);
    glint.position.set(sign * 0.115 - 0.016, 0.036, -0.271);
    headGroup.add(glint);

    const brow = new THREE.Mesh(GEO.brow, hairMat);
    brow.position.set(sign * 0.115, isOrc ? 0.1 : 0.095, isOrc ? -0.272 : -0.258);
    brow.rotation.z = sign * (isOrc ? 0.18 : isGoblin ? 0.24 : -0.05);
    headGroup.add(brow);
  }

  if (!isGoblin) {
    const nose = new THREE.Mesh(GEO.nose, skinShadeMat);
    nose.position.set(0, -0.055, -0.262);
    headGroup.add(nose);
  }

  // Race-specific anatomy (ears, tusks, beard) & shared hair style (beard suppressed for female)
  buildRaceExtraParts(raceSpec.extraParts, headGroup, skinMat, skinShadeMat, hairMat, { isFemale });
  const ponytailPivot = buildHairStyle(hairStyleSpec.id, headGroup, hairMat, trimMat);

  // Compute exact world-space top of head + hair for clean name-tag placement
  const localHeadTop = headGroup.position.y + (0.26 + hairStyleSpec.extraHeight) * headScaleY;
  const headTopY = localHeadTop * totalScaleY;

  group.userData.rig = {
    appearance,
    classId,
    weapon: weaponId,
    raceId: raceSpec.id,
    teamId: teamSpec.id,
    teamColor: teamSpec.color,
    outfitHex: outfitSpec.hex,
    bodyRoot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    ponytailPivot,
    capePivot,
    leftWingPivot: wingPivots ? wingPivots.leftWingPivot : null,
    rightWingPivot: wingPivots ? wingPivots.rightWingPivot : null,
    catTailPivot,
    wolfTailPivot,
    chestArmorGroup,
    briefsMesh,
    briefBandMesh,
    undershirtMesh,
    torso,
    bootArmors,
    headTopY,
    shadowScale: Math.max(0.8, Math.min(1.65, Math.max(totalScaleX, totalScaleZ))),
    walkPhase: Math.random() * Math.PI * 2,
    attackTimer: 0,
    weaponParts,
    weaponQuality: null,
    ownedMaterials,
    showArmor,
    chestArmorMat,
    chestTrimMat,
  };

  if (options.weaponQuality) {
    setCharacterWeaponTint(group, options.weaponQuality);
  }

  return group;
}

const _tintColor = new THREE.Color();

/**
 * Tint a character's equipped 3D weapon model using the item quality tier color
 * ('crude' grey, 'refined' green, 'fine' blue, 'relic' gold), or pass `null` to
 * restore default unequipped weapon colors. Clones per-character materials lazily
 * so shared materials are never mutated and tracks clones in `ownedMaterials`.
 */
export function setCharacterWeaponTint(characterMesh, qualityId = null) {
  const rig = characterMesh?.userData?.rig;
  if (!rig || !Array.isArray(rig.weaponParts)) return;
  const spec =
    typeof qualityId === 'string' && Object.hasOwn(ITEM_QUALITIES, qualityId)
      ? ITEM_QUALITIES[qualityId]
      : null;
  const nextId = spec ? spec.id : null;
  if (rig.weaponQuality === nextId) return;
  rig.weaponQuality = nextId;

  if (!spec) {
    for (const part of rig.weaponParts) {
      part.mesh.material = part.baseMat;
    }
    return;
  }

  _tintColor.set(spec.color);
  const strength = spec.tintStrength ?? 0.5;
  const emissiveStrength = spec.emissiveStrength ?? 0;

  for (const part of rig.weaponParts) {
    if (!part.tintMat) {
      part.tintMat = part.baseMat.clone();
      rig.ownedMaterials.push(part.tintMat);
    }
    if (part.tintMat.color && part.baseMat.color) {
      part.tintMat.color.copy(part.baseMat.color).lerp(_tintColor, strength);
    }
    if (part.tintMat.emissive) {
      if (emissiveStrength > 0) {
        part.tintMat.emissive.copy(_tintColor);
        part.tintMat.emissiveIntensity = Math.max(
          part.baseMat.emissiveIntensity || 0,
          emissiveStrength,
        );
      } else if (part.baseMat.emissive) {
        part.tintMat.emissive.copy(part.baseMat.emissive);
        part.tintMat.emissiveIntensity = part.baseMat.emissiveIntensity || 0;
      }
    }
    part.tintMat.needsUpdate = true;
    part.mesh.material = part.tintMat;
  }
}

/**
 * Show/hide and tint armor overlays based on equipped items.
 * Chest and boots are the first visual slots; others can be added similarly.
 */
export function setCharacterEquipment(characterMesh, equipment = {}) {
  const rig = characterMesh?.userData?.rig;
  if (!rig || !rig.showArmor) return;
  const applySlot = (slotName, groupOrList, matKey) => {
    const entry = equipment ? equipment[slotName] : null;
    const hasItem = Boolean(entry && entry.itemId);
    const spec = hasItem ? getItemSpec(entry.itemId) : null;
    const qualitySpec = spec ? ITEM_QUALITIES[spec.quality] : null;
    const visible = hasItem;
    if (Array.isArray(groupOrList)) {
      for (const ba of groupOrList) {
        ba.mesh.visible = visible;
        if (visible && qualitySpec) {
          _tintColor.set(qualitySpec.color);
          ba.mat.color.copy(ba.baseColor).lerp(_tintColor, 0.55);
          ba.mat.needsUpdate = true;
        } else if (ba.mesh.visible === false) {
          ba.mat.color.copy(ba.baseColor);
        }
      }
    } else if (groupOrList) {
      groupOrList.visible = visible;
      if (visible && qualitySpec && rig[matKey]) {
        _tintColor.set(qualitySpec.color);
        const baseA = new THREE.Color('#9aa3af');
        rig.chestArmorMat.color.copy(baseA).lerp(_tintColor, 0.45);
        if (rig.chestTrimMat) rig.chestTrimMat.color.copy(new THREE.Color('#d1d5db')).lerp(_tintColor, 0.30);
      }
    }
  };
  applySlot('chest', rig.chestArmorGroup, 'chestArmorMat');
  applySlot('boots', rig.bootArmors, null);
}

/**
 * Trigger a crisp short weapon swing / cast animation pulse on a character mesh.
 */
export function triggerCharacterAttack(mesh) {
  const rig = mesh?.userData?.rig;
  if (rig) {
    rig.attackTimer = 0.28;
  }
}

/**
 * Drive idle breathing, running stride, jump pose, weapon swing, fallen death pose,
 * and ponytail sway on any mesh returned by `createCharacterMesh(appearance, classId)`.
 */
export function animateCharacterMesh(mesh, dt, horizSpeed, jumpHeight, timeSec, isDead = false) {
  const rig = mesh?.userData?.rig;
  if (!rig) return;

  const { bodyRoot, leftLeg, rightLeg, leftArm, rightArm, ponytailPivot, leftWingPivot, rightWingPivot, catTailPivot, wolfTailPivot } = rig;

  if (isDead) {
    const k = 1 - Math.exp(-10 * dt);
    bodyRoot.rotation.x = THREE.MathUtils.lerp(bodyRoot.rotation.x, Math.PI / 2, k);
    bodyRoot.position.y = THREE.MathUtils.lerp(bodyRoot.position.y, 0.24, k);
    leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0.3, k);
    rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -0.25, k);
    leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0.1, k);
    rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, -0.1, k);
    if (leftWingPivot && rightWingPivot) {
      leftWingPivot.rotation.y = THREE.MathUtils.lerp(leftWingPivot.rotation.y, 0.15, k);
      rightWingPivot.rotation.y = THREE.MathUtils.lerp(rightWingPivot.rotation.y, -0.15, k);
    }
    return;
  }

  const moveFactor = Math.min(1, horizSpeed / 9.0);
  const isAirborne = jumpHeight > 0.08;

  if (isAirborne) {
    const k = 1 - Math.exp(-14 * dt);
    const kSlow = 1 - Math.exp(-10 * dt);
    leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0.5, k);
    rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, -0.42, k);
    leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, -0.65, k);
    rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -0.58, k);
    leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.38, kSlow);
    rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.38, kSlow);
    bodyRoot.position.y = THREE.MathUtils.lerp(bodyRoot.position.y, 0.04, kSlow);
    bodyRoot.rotation.x = THREE.MathUtils.lerp(bodyRoot.rotation.x, -0.08 * moveFactor, kSlow);
    if (ponytailPivot) {
      ponytailPivot.rotation.x = THREE.MathUtils.lerp(ponytailPivot.rotation.x, 0.45, kSlow);
      ponytailPivot.rotation.z = THREE.MathUtils.lerp(ponytailPivot.rotation.z, 0, kSlow);
    }
  } else if (moveFactor > 0.06) {
    rig.walkPhase += dt * (8.5 + moveFactor * 5.2);
    const swing = Math.sin(rig.walkPhase) * 0.78 * moveFactor;
    const bounce = Math.abs(Math.sin(rig.walkPhase)) * 0.08 * moveFactor;
    const k = 1 - Math.exp(-12 * dt);

    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;
    leftArm.rotation.x = -swing * 0.85;
    rightArm.rotation.x = swing * 0.85;
    leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.08, k);
    rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.08, k);
    bodyRoot.position.y = bounce;
    bodyRoot.rotation.x = THREE.MathUtils.lerp(bodyRoot.rotation.x, -0.1 * moveFactor, k);

    if (ponytailPivot) {
      ponytailPivot.rotation.x = THREE.MathUtils.lerp(
        ponytailPivot.rotation.x,
        0.28 * moveFactor + Math.abs(Math.sin(rig.walkPhase)) * 0.14 * moveFactor,
        k,
      );
      ponytailPivot.rotation.z = Math.sin(rig.walkPhase) * 0.16 * moveFactor;
    }
  } else {
    const decay = 1 - Math.exp(-12 * dt);
    const breath = Math.sin(timeSec * 2.4 + rig.walkPhase * 0.3) * 0.02;
    leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, decay);
    rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, decay);
    leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, breath * 1.4, decay);
    rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -breath * 1.4, decay);
    leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.06, decay);
    rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.06, decay);
    bodyRoot.position.y = THREE.MathUtils.lerp(bodyRoot.position.y, breath, decay);
    bodyRoot.rotation.x = THREE.MathUtils.lerp(bodyRoot.rotation.x, 0, decay);

    if (ponytailPivot) {
      ponytailPivot.rotation.x = THREE.MathUtils.lerp(ponytailPivot.rotation.x, breath * 1.6, decay);
      ponytailPivot.rotation.z = THREE.MathUtils.lerp(
        ponytailPivot.rotation.z,
        Math.sin(timeSec * 1.7) * 0.04,
        decay,
      );
    }
  }

  // Gentle shimmering wing flutter for Fae & Dark Fae (beats faster while running/jumping)
  if (leftWingPivot && rightWingPivot) {
    const speedHz = isAirborne ? 15.0 : moveFactor > 0.06 ? 10.5 : 4.2;
    const amp = isAirborne ? 0.38 : moveFactor > 0.06 ? 0.28 : 0.14;
    const baseAngle = 0.36;
    const flap = Math.sin(timeSec * speedHz + rig.walkPhase) * amp;
    leftWingPivot.rotation.y = baseAngle + flap;
    rightWingPivot.rotation.y = -(baseAngle + flap);
  }

  // Subtle idle/run wag for Felin cat tail & Werewolf wolf tail
  if (catTailPivot) {
    const wagSpeed = isAirborne ? 3.0 : moveFactor > 0.06 ? 5.5 : 1.8;
    const wagAmp = isAirborne ? 0.18 : moveFactor > 0.06 ? 0.42 : 0.22;
    catTailPivot.rotation.y = Math.sin(timeSec * wagSpeed + rig.walkPhase * 0.4) * wagAmp;
    catTailPivot.rotation.z = Math.sin(timeSec * wagSpeed * 0.7) * 0.12;
  }
  if (wolfTailPivot) {
    const wagSpeed = isAirborne ? 2.6 : moveFactor > 0.06 ? 4.8 : 1.5;
    const wagAmp = isAirborne ? 0.15 : moveFactor > 0.06 ? 0.35 : 0.18;
    wolfTailPivot.rotation.y = Math.sin(timeSec * wagSpeed + rig.walkPhase * 0.35) * wagAmp;
    wolfTailPivot.rotation.z = Math.sin(timeSec * wagSpeed * 0.6) * 0.10;
  }

  // Layer crisp weapon swing / bow draw / staff cast pulse over arm pose
  if (rig.attackTimer > 0) {
    rig.attackTimer = Math.max(0, rig.attackTimer - dt);
    const p = 1 - rig.attackTimer / 0.28; // 0 -> 1
    const arc = Math.sin(p * Math.PI);
    if (rig.weapon === 'bow') {
      leftArm.rotation.x = 1.38 * arc;
      rightArm.rotation.x = 1.05 * arc;
    } else if (rig.weapon === 'wizard_staff' || rig.weapon === 'warlock_staff') {
      // Lift staff aloft and thrust left hand forward on spell release
      rightArm.rotation.x = 1.72 * arc;
      rightArm.rotation.z = -0.18 * arc;
      leftArm.rotation.x = 1.18 * arc;
      leftArm.rotation.z = 0.28 * arc;
    } else if (rig.weapon === 'greatsword' || rig.weapon === 'war_scythe') {
      // Heavy two-handed diagonal cleave
      rightArm.rotation.x = 2.05 * arc - 0.45 * p;
      rightArm.rotation.z = 0.42 * arc;
      leftArm.rotation.x = 0.95 * arc;
      leftArm.rotation.z = -0.32 * arc;
    } else {
      rightArm.rotation.x = 1.85 * arc - 0.35 * p;
      rightArm.rotation.z = 0.28 * arc;
    }
  }
}

/**
 * Dispose per-instance materials owned by a `createCharacterMesh` group.
 */
export function disposeCharacterMesh(mesh) {
  const mats = mesh?.userData?.rig?.ownedMaterials;
  if (!mats) return;
  for (const mat of mats) {
    mat.dispose();
  }
}

/**
 * Render a crisp high-DPI floating name tag pill colored by the player's team
 * (Dawnsworn = blue, Duskborn = red).
 */
export function createNameTagSprite(name, teamId, isLocal = false) {
  const team = getTeamSpec(teamId);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  const dpr = 2;
  const fontSize = 24 * dpr;
  const font = `700 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.font = font;

  const displayLabel = name || 'Traveler';
  const textWidth = Math.ceil(ctx.measureText(displayLabel).width);

  const padX = 18 * dpr;
  const dotRadius = 7.5 * dpr;
  const dotGap = 11 * dpr;
  const pillH = 44 * dpr;
  const pillW = Math.max(116 * dpr, padX * 2 + dotRadius * 2 + dotGap + textWidth);

  const margin = 8 * dpr;
  canvas.width = pillW + margin * 2;
  canvas.height = pillH + margin * 2;

  const x = margin;
  const y = margin;
  const r = pillH / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + pillW - r, y);
  ctx.arcTo(x + pillW, y, x + pillW, y + r, r);
  ctx.arcTo(x + pillW, y + pillH, x + pillW - r, y + pillH, r);
  ctx.lineTo(x + r, y + pillH);
  ctx.arcTo(x, y + pillH, x, y + pillH - r, r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();

  // Team-tinted dark pill fill + unmistakable blue/red team border
  ctx.fillStyle = team.tagBg;
  ctx.fill();
  ctx.lineWidth = (isLocal ? 3.4 : 2.5) * dpr;
  ctx.strokeStyle = isLocal ? team.border : team.color;
  ctx.stroke();

  // Team crest dot
  const dotX = x + padX + dotRadius;
  const dotY = y + pillH / 2;
  ctx.beginPath();
  ctx.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = team.color;
  ctx.fill();
  ctx.lineWidth = 1.8 * dpr;
  ctx.strokeStyle = isLocal ? '#fff6d6' : 'rgba(255,255,255,0.85)';
  ctx.stroke();

  // Crisp team-tinted name text
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const textX = dotX + dotRadius + dotGap;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillText(displayLabel, textX, dotY + 1.5 * dpr);
  ctx.fillStyle = team.tagText;
  ctx.fillText(displayLabel, textX, dotY);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  const worldHeight = 0.5;
  const worldWidth = worldHeight * (canvas.width / canvas.height);
  sprite.scale.set(worldWidth, worldHeight, 1);
  sprite.renderOrder = 10;

  return {
    sprite,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

/**
 * Create a full in-world player entity wrapping `createCharacterMesh(appearance)`
 * with a grounded drop shadow, optional local team-colored indicator ring, and
 * team-colored floating name tag.
 */
export function createCharacter({ id, name, appearance, classId, team, weaponQuality = null, isLocal = false, equipment = null }) {
  const mesh = createCharacterMesh(appearance, classId, { weaponQuality, showArmor: true });
  if (equipment) setCharacterEquipment(mesh, equipment);
  const { rig } = mesh.userData;
  const teamId = team || rig.teamId;
  const teamSpec = getTeamSpec(teamId);
  const nameTagBaseY = rig.headTopY + 0.52;

  // Root stays grounded at (x, 0, z); shadow stays on the floor while `mesh` jumps
  const root = new THREE.Group();
  root.userData.playerId = id;

  // Unified invisible click target cylinder so all races share the exact same click size
  const hitbox = new THREE.Mesh(GEO.hitbox, SHARED_MAT.hitbox);
  hitbox.position.y = PLAYER.HEIGHT * 0.5;
  hitbox.userData.entityId = id;
  hitbox.userData.entityKind = 'player';
  root.add(hitbox);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#0e1b12',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(GEO.shadow, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.036;
  shadowDisc.scale.setScalar(rig.shadowScale);
  root.add(shadowDisc);

  let localRing = null;
  let localRingMat = null;
  if (isLocal) {
    localRingMat = new THREE.MeshBasicMaterial({
      color: teamSpec.color,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    localRing = new THREE.Mesh(GEO.localRing, localRingMat);
    localRing.rotation.x = -Math.PI / 2;
    localRing.position.y = 0.042;
    localRing.scale.setScalar(rig.shadowScale);
    root.add(localRing);
  }

  // Wrapper pivot enables YXZ yaw + nose pitch + banking roll during flight without altering
  // the grounded base `createCharacterMesh` transform.
  const posePivot = new THREE.Group();
  posePivot.rotation.order = 'YXZ';
  posePivot.add(mesh);

  // Procedural flat-shaded Sky Glider wings (hidden on ground, deployed in Hover & Glide flight)
  const isLightTeam = teamId === 'dawnsworn';
  const wingPrimaryMat = new THREE.MeshStandardMaterial({
    color: isLightTeam ? '#f7f0d4' : '#2d2429',
    emissive: isLightTeam ? '#d9a432' : '#8a1c1c',
    emissiveIntensity: 0.14,
    flatShading: true,
    roughness: 0.52,
    metalness: 0.18,
  });
  const wingTrimMat = new THREE.MeshStandardMaterial({
    color: isLightTeam ? '#f5c542' : '#dc4a3d',
    emissive: isLightTeam ? '#ffd966' : '#ff5240',
    emissiveIntensity: 0.35,
    flatShading: true,
    roughness: 0.3,
    metalness: 0.45,
  });
  const wingInnerGeo = new THREE.BoxGeometry(1.18, 0.06, 0.56);
  const wingOuterGeo = new THREE.BoxGeometry(1.04, 0.045, 0.36);
  const wingTrimGeo = new THREE.BoxGeometry(2.08, 0.075, 0.09);
  const wingSpineGeo = new THREE.BoxGeometry(0.32, 0.24, 0.2);

  const gliderGroup = new THREE.Group();
  gliderGroup.position.set(0, Math.max(0.85, rig.headTopY * 0.64), 0.24);
  gliderGroup.visible = false;

  const spine = new THREE.Mesh(wingSpineGeo, wingTrimMat);
  gliderGroup.add(spine);

  const buildWingSide = (sideSign) => {
    const pivot = new THREE.Group();
    pivot.position.set(sideSign * 0.14, 0.04, 0.02);

    const inner = new THREE.Mesh(wingInnerGeo, wingPrimaryMat);
    inner.position.set(sideSign * 0.6, 0.02, 0.08);
    inner.rotation.y = -sideSign * 0.16;
    pivot.add(inner);

    const outer = new THREE.Mesh(wingOuterGeo, wingPrimaryMat);
    outer.position.set(sideSign * 1.56, 0.06, 0.28);
    outer.rotation.y = -sideSign * 0.34;
    outer.rotation.z = sideSign * 0.08;
    pivot.add(outer);

    const trim = new THREE.Mesh(wingTrimGeo, wingTrimMat);
    trim.position.set(sideSign * 1.04, 0.05, -0.06);
    trim.rotation.y = -sideSign * 0.23;
    pivot.add(trim);

    gliderGroup.add(pivot);
    return pivot;
  };
  const leftGliderWing = buildWingSide(-1);
  const rightGliderWing = buildWingSide(1);
  posePivot.add(gliderGroup);

  root.add(posePivot);

  const nameTag = createNameTagSprite(name, teamId, isLocal);
  nameTag.sprite.position.set(0, nameTagBaseY, 0);
  root.add(nameTag.sprite);

  const eyeHeight = Math.max(1.18, rig.headTopY - 0.16);
  let currentVisualYaw = 0;
  let firstPersonHidden = false;
  let activeFlightMode = 0;
  let visualPitch = 0;
  let visualRoll = 0;
  let wingBoostPulse = 0;

  return {
    root,
    mesh,
    hitbox,
    id,
    name,
    classId: rig.classId,
    teamId,
    teamColor: teamSpec.color,
    appearance: rig.appearance,
    colorHex: teamSpec.color,
    outfitHex: rig.outfitHex,
    eyeHeight,
    isLocal,

    triggerAttack() {
      triggerCharacterAttack(mesh);
    },

    triggerWingbeat() {
      wingBoostPulse = 1.0;
    },

    setFirstPerson(isFp) {
      const next = Boolean(isFp);
      if (next === firstPersonHidden) return;
      firstPersonHidden = next;
      posePivot.visible = !next;
      nameTag.sprite.visible = !next;
      if (localRing) localRing.visible = !next;
    },

    setTransform(x, y, z, yaw) {
      // Visual-only elevation: world y includes terrain; split into ground + airborne
      const gH = WORLD.ELEVATION && WORLD.ELEVATION.enabled ? getGroundHeight(x, z) : 0;
      const airborne = Math.max(0, y - gH);
      root.position.set(x, gH, z);
      posePivot.position.y = airborne + 0.05; // 5cm lift avoids z-fighting
      posePivot.rotation.y = yaw;
      hitbox.position.y = PLAYER.HEIGHT * 0.5 + airborne;
      currentVisualYaw = yaw;

      nameTag.sprite.position.y = nameTagBaseY + airborne;

      // Ground shadow shrinks with airborne height only (not terrain height)
      const heightFactor = Math.max(0.22, 1 - airborne * 0.045);
      shadowDisc.scale.setScalar(rig.shadowScale * heightFactor);
      shadowMat.opacity = (firstPersonHidden ? 0.12 : 0.28) * Math.max(0.18, 1 - airborne * 0.025);
    },

    setFlightPose(flightMode, flightPitch = 0, bankRoll = 0, airSpeed = 0, dt = 0.016, timeSec = 0) {
      activeFlightMode = flightMode || 0;
      const flying = activeFlightMode > 0;
      gliderGroup.visible = flying;

      const lerpK = 1 - Math.exp(-11 * dt);
      if (flying) {
        const isGlide = activeFlightMode === 2;
        const speedNorm = Math.max(0, Math.min(1, (airSpeed - 12) / 22));
        // Slight forward torso pitch in Glide Flight for a dynamic soaring silhouette
        const targetPitch = isGlide ? flightPitch * 0.72 - 0.18 - speedNorm * 0.16 : flightPitch * 0.55;
        visualPitch += (targetPitch - visualPitch) * lerpK;
        visualRoll += (bankRoll - visualRoll) * lerpK;

        if (wingBoostPulse > 0) {
          wingBoostPulse = Math.max(0, wingBoostPulse - dt * 2.2);
        }

        // Hover flaps steadily; Glide sweeps wings back in dives and flaps sharply on Wingbeat
        const flapAmp = isGlide ? 0.08 + wingBoostPulse * 0.52 : 0.24 + Math.min(0.16, airSpeed * 0.008);
        const flapFreq = isGlide ? 5.2 + wingBoostPulse * 8.0 : 5.8;
        const flap = Math.sin(timeSec * flapFreq) * flapAmp;
        const sweepBack = isGlide ? 0.14 + speedNorm * 0.36 : 0.04;

        leftGliderWing.rotation.z = -flap + (isGlide ? 0.08 : 0.14);
        rightGliderWing.rotation.z = flap - (isGlide ? 0.08 : 0.14);
        leftGliderWing.rotation.y = sweepBack;
        rightGliderWing.rotation.y = -sweepBack;

        // Glow brightens with airspeed & Wingbeat bursts
        wingTrimMat.emissiveIntensity = isGlide
          ? 0.4 + speedNorm * 0.95 + wingBoostPulse * 0.9
          : 0.35 + Math.sin(timeSec * 3.5) * 0.08;
        wingPrimaryMat.emissiveIntensity = isGlide ? 0.16 + speedNorm * 0.32 : 0.14;
      } else {
        visualPitch += (0 - visualPitch) * lerpK;
        visualRoll += (0 - visualRoll) * lerpK;
        wingBoostPulse = 0;
      }

      posePivot.rotation.x = Math.abs(visualPitch) < 0.0008 ? 0 : visualPitch;
      posePivot.rotation.z = Math.abs(visualRoll) < 0.0008 ? 0 : visualRoll;
    },

    getVisualYaw() {
      return currentVisualYaw;
    },

    setWeaponTint(qualityId = null) {
      setCharacterWeaponTint(mesh, qualityId);
    },

    setEquipment(equipment) {
      setCharacterEquipment(mesh, equipment);
    },

    updateAnimation(dt, horizSpeed, jumpHeight, timeSec, isDead = false) {
      // During flight, pass gentle airborne height so legs tuck subtly instead of running mid-air
      const animSpeed = activeFlightMode > 0 ? 0 : horizSpeed;
      const animHeight = activeFlightMode > 0 ? 1.2 : jumpHeight;
      animateCharacterMesh(mesh, dt, animSpeed, animHeight, timeSec, isDead);
      if (localRingMat) {
        localRingMat.opacity = isDead ? 0.12 : 0.4 + Math.sin(timeSec * 3.0) * 0.12;
      }
    },

    dispose() {
      disposeCharacterMesh(mesh);
      wingInnerGeo.dispose();
      wingOuterGeo.dispose();
      wingTrimGeo.dispose();
      wingSpineGeo.dispose();
      wingPrimaryMat.dispose();
      wingTrimMat.dispose();
      shadowMat.dispose();
      if (localRingMat) localRingMat.dispose();
      nameTag.dispose();
    },
  };
}

/**
 * Render a gold-styled floating name tag showing a camp leader's title and name.
 */
export function createNpcNameTagSprite(title, name, teamId) {
  const team = getTeamSpec(teamId);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  const dpr = 2;
  const titleFontSize = 15 * dpr;
  const nameFontSize = 23 * dpr;
  const titleFont = `800 ${titleFontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const nameFont = `800 ${nameFontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

  const titleText = (title || 'LEADER').toUpperCase();
  const nameText = name || 'Camp Leader';

  ctx.font = titleFont;
  const titleW = Math.ceil(ctx.measureText(titleText).width);
  ctx.font = nameFont;
  const nameW = Math.ceil(ctx.measureText(nameText).width);

  const padX = 20 * dpr;
  const crestR = 7 * dpr;
  const crestGap = 11 * dpr;
  const pillH = 60 * dpr;
  const pillW = Math.max(150 * dpr, padX * 2 + Math.max(titleW, crestR * 2 + crestGap + nameW));

  const margin = 8 * dpr;
  canvas.width = pillW + margin * 2;
  canvas.height = pillH + margin * 2;

  const x = margin;
  const y = margin;
  const r = 18 * dpr;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + pillW - r, y);
  ctx.arcTo(x + pillW, y, x + pillW, y + r, r);
  ctx.arcTo(x + pillW, y + pillH, x + pillW - r, y + pillH, r);
  ctx.lineTo(x + r, y + pillH);
  ctx.arcTo(x, y + pillH, x, y + pillH - r, r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();

  ctx.fillStyle = 'rgba(26, 20, 10, 0.90)';
  ctx.fill();
  ctx.lineWidth = 3 * dpr;
  ctx.strokeStyle = '#f5c84c';
  ctx.stroke();

  // Centered gold title line
  ctx.font = titleFont;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe596';
  ctx.fillText(titleText, x + pillW / 2, y + 19 * dpr);

  // Centered team diamond crest + bright gold leader name
  const rowW = crestR * 2 + crestGap + nameW;
  const startX = x + (pillW - rowW) / 2;
  const rowY = y + 41 * dpr;
  const cx = startX + crestR;

  ctx.save();
  ctx.translate(cx, rowY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = team.color;
  ctx.fillRect(-crestR * 0.72, -crestR * 0.72, crestR * 1.44, crestR * 1.44);
  ctx.lineWidth = 1.6 * dpr;
  ctx.strokeStyle = '#ffe9a6';
  ctx.strokeRect(-crestR * 0.72, -crestR * 0.72, crestR * 1.44, crestR * 1.44);
  ctx.restore();

  ctx.font = nameFont;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillText(nameText, startX + crestR * 2 + crestGap, rowY + 1.5 * dpr);
  ctx.fillStyle = '#ffd662';
  ctx.fillText(nameText, startX + crestR * 2 + crestGap, rowY);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  const worldHeight = 0.68;
  const worldWidth = worldHeight * (canvas.width / canvas.height);
  sprite.scale.set(worldWidth, worldHeight, 1);
  sprite.renderOrder = 11;

  return {
    sprite,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

/**
 * Create a stationary, non-combat camp leader NPC wrapping the shared
 * `createCharacterMesh` helper: ~20% taller, flowing team-colored cape,
 * gold title + name tag, and an original floating spinning 3D diamond quest marker.
 */
export function createNpcLeader(npcDef) {
  const teamSpec = getTeamSpec(npcDef.team);
  const fallbackClass = npcDef.weapon === 'bow' ? 'ranger' : 'warrior';

  const mesh = createCharacterMesh(npcDef.appearance, fallbackClass, {
    scaleMultiplier: 1.2,
    weapon: npcDef.weapon,
    capeColor: teamSpec.color,
    hidePack: true,
  });
  const { rig } = mesh.userData;
  mesh.rotation.y = npcDef.yaw ?? Math.PI;

  const root = new THREE.Group();
  root.position.set(npcDef.worldX, getGroundHeight(npcDef.worldX, npcDef.worldZ), npcDef.worldZ);
  root.userData.npcId = npcDef.id;

  // Dedicated click hitbox (entityKind: 'npc' — excluded from combat targeting!)
  const hitbox = new THREE.Mesh(GEO.npcHitbox, SHARED_MAT.hitbox);
  hitbox.position.y = PLAYER.HEIGHT * 0.66;
  hitbox.userData.entityKind = 'npc';
  hitbox.userData.npcId = npcDef.id;
  root.add(hitbox);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#0e1b12',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(GEO.shadow, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.036;
  shadowDisc.scale.setScalar(rig.shadowScale * 1.05);
  root.add(shadowDisc);

  // Subtle golden base ring marking them as a friendly/notable camp leader
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#f5c84c',
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const baseRing = new THREE.Mesh(GEO.npcRing, ringMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.04;
  root.add(baseRing);

  root.add(mesh);

  const nameTag = createNpcNameTagSprite(npcDef.title, npcDef.name, npcDef.team);
  const tagY = rig.headTopY + 0.6;
  nameTag.sprite.position.set(0, tagY, 0);
  root.add(nameTag.sprite);

  // Floating spinning 3D colored diamond above the leader (gold = new quest, green = turn-in)
  const markerGroup = new THREE.Group();
  const markerBaseY = tagY + 0.78;
  markerGroup.position.set(0, markerBaseY, 0);
  markerGroup.visible = false;

  const diamondMat = new THREE.MeshStandardMaterial({
    color: '#ffd54f',
    emissive: '#f59e0b',
    emissiveIntensity: 0.7,
    flatShading: true,
    roughness: 0.2,
    metalness: 0.35,
  });
  const diamond = new THREE.Mesh(GEO.questDiamond, diamondMat);
  diamond.scale.set(0.84, 1.48, 0.84);
  markerGroup.add(diamond);

  const haloMat = new THREE.MeshBasicMaterial({
    color: '#fff3a8',
    transparent: true,
    opacity: 0.28,
    wireframe: true,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(GEO.questDiamondHalo, haloMat);
  halo.scale.set(0.88, 1.52, 0.88);
  markerGroup.add(halo);

  root.add(markerGroup);

  let currentMarker = 'none';

  return {
    id: npcDef.id,
    def: npcDef,
    root,
    mesh,
    hitbox,

    /** Update per-player floating diamond: 'none' | 'available' (gold) | 'complete' (green). */
    setMarkerState(state) {
      if (state === currentMarker) return;
      currentMarker = state;
      if (state === 'complete') {
        markerGroup.visible = true;
        diamondMat.color.set('#4ade80');
        diamondMat.emissive.set('#16a34a');
        diamondMat.emissiveIntensity = 0.85;
        haloMat.color.set('#bbf7d0');
      } else if (state === 'available') {
        markerGroup.visible = true;
        diamondMat.color.set('#ffd54f');
        diamondMat.emissive.set('#f59e0b');
        diamondMat.emissiveIntensity = 0.75;
        haloMat.color.set('#fef08a');
      } else {
        markerGroup.visible = false;
      }
    },

    getMarkerState() {
      return currentMarker;
    },

    update(dt, timeSec) {
      animateCharacterMesh(mesh, dt, 0, 0, timeSec, false);
      if (rig.capePivot) {
        rig.capePivot.rotation.x = Math.sin(timeSec * 1.9 + npcDef.worldX * 0.1) * 0.055;
      }
      if (markerGroup.visible) {
        markerGroup.position.y = markerBaseY + Math.sin(timeSec * 3.1) * 0.14;
        diamond.rotation.y = timeSec * 2.1;
        halo.rotation.y = -timeSec * 1.3;
        const pulse = 1 + Math.sin(timeSec * 4.2) * 0.06;
        markerGroup.scale.setScalar(pulse);
      }
      ringMat.opacity = currentMarker === 'none' ? 0.28 : 0.42 + Math.sin(timeSec * 3.0) * 0.12;
    },

    dispose() {
      disposeCharacterMesh(mesh);
      shadowMat.dispose();
      ringMat.dispose();
      diamondMat.dispose();
      haloMat.dispose();
      nameTag.dispose();
    },
  };
}
