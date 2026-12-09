/**
 * Procedural Low-Poly 3D World Renderer (Square-Grid Architecture)
 *
 * Renders every map square registered in `shared/squares/index.js`:
 * - Each square's ground, paths, scenery, safe-zone ring, and outer cliffs
 *   live inside a single `THREE.Group` stored in `squareGroups` (ready for
 *   chunk visibility toggling later; all visible for now).
 * - Automatic flat-shaded cliff walls appear along every edge that has NO
 *   neighboring square; edges between neighbors stay completely open.
 * - Includes primitive builders for BOTH the north row (Step 1) and south row
 *   (Step 2: ponds, reeds, docks, murky pools, twisted trees, boulders, ruins)
 *   so adding squares later requires zero client code edits.
 */

import * as THREE from 'three';
import { TEAMS, WORLD } from '../shared/constants.js';
import { createRng, getGroundHeight, getGroundNormal, getWorldData, hashString } from '../shared/world.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.9,
    metalness: opts.metalness ?? 0.02,
    ...opts,
  });
}

// Reusable shared geometries for fast multi-square instantiation
const GEO = {
  trunk: new THREE.CylinderGeometry(0.24, 0.42, 2.3, 6),
  pineTrunk: new THREE.CylinderGeometry(0.2, 0.36, 2.1, 6),
  pineCone1: new THREE.ConeGeometry(2.05, 2.9, 6),
  pineCone2: new THREE.ConeGeometry(1.55, 2.5, 6),
  pineCone3: new THREE.ConeGeometry(1.0, 2.0, 6),
  leafPuff: new THREE.DodecahedronGeometry(1.38, 0),
  bushPuff: new THREE.DodecahedronGeometry(0.74, 0),
  rock: new THREE.DodecahedronGeometry(1.15, 0),
  flowerStem: new THREE.CylinderGeometry(0.03, 0.04, 0.36, 4),
  flowerHead: new THREE.DodecahedronGeometry(0.14, 0),
  reedStalk: new THREE.CylinderGeometry(0.03, 0.045, 1.55, 4),
  reedTip: new THREE.CylinderGeometry(0.075, 0.075, 0.34, 5),
  mushStem: new THREE.CylinderGeometry(0.06, 0.08, 0.28, 5),
  mushCap: new THREE.ConeGeometry(0.22, 0.18, 6),
  stump: new THREE.CylinderGeometry(0.46, 0.62, 0.68, 7),
  log: new THREE.CylinderGeometry(0.32, 0.36, 2.8, 6),
  crate: new THREE.BoxGeometry(0.92, 0.92, 0.92),
  pole: new THREE.CylinderGeometry(0.08, 0.1, 4.4, 6),
  flame: new THREE.ConeGeometry(0.46, 1.15, 5),
  cliffBlock: new THREE.DodecahedronGeometry(1, 0),
  // Meadow enrichment
  hayBale: new THREE.CylinderGeometry(0.62, 0.62, 1.05, 8),
  pebble: new THREE.DodecahedronGeometry(0.32, 0),
  grassBlade: new THREE.ConeGeometry(0.055, 0.85, 4),
  shrineBase: new THREE.CylinderGeometry(0.95, 1.1, 0.45, 8),
  shrineStone: new THREE.DodecahedronGeometry(0.85, 0),
  woodLog: new THREE.CylinderGeometry(0.11, 0.11, 1.35, 5),
  // Lakeside fishing
  hutWall: new THREE.BoxGeometry(2.4, 1.6, 2.2),
  hutRoof: new THREE.ConeGeometry(1.7, 0.9, 4),
  boatHull: new THREE.BoxGeometry(2.8, 0.35, 1.0),
  boatBow: new THREE.ConeGeometry(0.55, 0.8, 4),
  barrel: new THREE.CylinderGeometry(0.36, 0.36, 0.9, 8),
  netPlane: new THREE.PlaneGeometry(1.6, 1.0),
};

const MAT = {
  bark: flatMat('#6b482c'),
  barkDark: flatMat('#42332a'),
  barkDead: flatMat('#3b373a'),
  barkSwamp: flatMat('#3a3529'),
  leafA: flatMat('#3c9442'),
  leafB: flatMat('#4eab4b'),
  leafC: flatMat('#2e7d37'),
  pineA: flatMat('#245c34'),
  pineB: flatMat('#2e6f3d'),
  pineC: flatMat('#388247'),
  swampMoss: flatMat('#455e34'),
  dryScrub: flatMat('#6d6254'),
  rock: flatMat('#87929c'),
  boulder: flatMat('#968b7c'),
  ashRock: flatMat('#3c373d'),
  mossRock: flatMat('#6d7870'),
  mossCap: flatMat('#4c7a40'),
  woodLight: flatMat('#a67848'),
  woodDark: flatMat('#4a392f'),
  woodBand: flatMat('#5e6670', { roughness: 0.5, metalness: 0.45 }),
  iron: flatMat('#2f333a', { roughness: 0.45, metalness: 0.55 }),
  canvasTidy: flatMat('#efe7d4', { roughness: 0.95 }),
  canvasRough: flatMat('#3d3230', { roughness: 0.96 }),
  gold: flatMat('#e3b84f', { roughness: 0.35, metalness: 0.55 }),
  stem: flatMat('#2e7d32'),
  reedTip: flatMat('#593822'),
  // Gathering node materials
  oakLeaves: flatMat('#5a7a2e'),
  pineGather: flatMat('#2d4a1e'),
  willowLeaves: flatMat('#7aa84a'),
  ancientLeaves: flatMat('#d4a017'),
  copperOre: flatMat('#b45309'),
  ironOre: flatMat('#64748b'),
  silverOre: flatMat('#cbd5e1'),
  mithrilOre: flatMat('#38bdf8'),

  mushGlow: new THREE.MeshStandardMaterial({
    color: '#9bf6ff',
    emissive: '#38bdf8',
    emissiveIntensity: 0.55,
    flatShading: true,
  }),
  lanternGlow: new THREE.MeshStandardMaterial({
    color: '#fff4c2',
    emissive: '#ffbe4f',
    emissiveIntensity: 0.9,
    flatShading: true,
  }),
  flameWarm: new THREE.MeshBasicMaterial({ color: '#ffae38' }),
  flameCore: new THREE.MeshBasicMaterial({ color: '#fff08a' }),
  flameRough: new THREE.MeshBasicMaterial({ color: '#ff5226' }),
  emberCore: new THREE.MeshBasicMaterial({ color: '#ff5b1f' }),
  emberBright: new THREE.MeshBasicMaterial({ color: '#ffae42' }),
  waterPond: flatMat('#3fa7d6', { roughness: 0.25, metalness: 0.1 }),
  sandRim: flatMat('#d4c08d', { roughness: 0.95 }),
  waterMire: flatMat('#3d5739', { roughness: 0.4, metalness: 0.05 }),
  mudRim: flatMat('#3b3326', { roughness: 0.98 }),
  ruinStone: flatMat('#9a968c', { roughness: 0.92 }),
  ruinDark: flatMat('#757168', { roughness: 0.95 }),
  flowers: [
    flatMat('#ffe066'),
    flatMat('#ff8fab'),
    flatMat('#90dbf4'),
    flatMat('#f8f9fa'),
    flatMat('#c8b6ff'),
  ],
  hay: flatMat('#cfb470', { roughness: 0.96 }),
  hayDark: flatMat('#b79a5a', { roughness: 0.97 }),
  pebbleLight: flatMat('#b8c0b8', { roughness: 0.92 }),
  pebbleMid: flatMat('#9aa5a3', { roughness: 0.94 }),
  grassA: flatMat('#4ea348', { roughness: 0.95 }),
  grassB: flatMat('#5eb95a', { roughness: 0.95 }),
  grassC: flatMat('#3d8c3a', { roughness: 0.96 }),
  shrineStoneMat: flatMat('#d8d4c2', { roughness: 0.92 }),
  shrineTrim: flatMat('#7ea3ff', { roughness: 0.72 }),
  woodStackMat: flatMat('#8a6e4b', { roughness: 0.93 }),
  hutWood: flatMat('#8e6d45', { roughness: 0.93 }),
  hutRoofMat: flatMat('#6b4a2e', { roughness: 0.96 }),
  boatWood: flatMat('#9c7a4a', { roughness: 0.92 }),
  barrelWood: flatMat('#a67c3e', { roughness: 0.88 }),
  barrelHoop: flatMat('#4a4e54', { roughness: 0.5, metalness: 0.5 }),
  netMat: flatMat('#d8c9a8', { roughness: 0.98 }),
  fishBlue: flatMat('#4fb0d6', { roughness: 0.85 }),
  gatheringSelect: new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
  fishingSpot: new THREE.MeshBasicMaterial({ color: '#60a5fa', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
  fishingSpotInner: new THREE.MeshBasicMaterial({ color: '#93c5fd', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }),
  fishingRod: flatMat('#8b5a2b', { roughness: 0.85 }),
  fishingLine: new THREE.LineBasicMaterial({ color: '#f1f5f9', transparent: true, opacity: 0.9 }),
  fishingFloat: flatMat('#3b82f6', { roughness: 0.4 }),
  fishingRipple: new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
};

function getTeamMat(teamId, cache) {
  const key = teamId || 'dawnsworn';
  if (!cache.has(key)) {
    const hex = TEAMS[key]?.color || '#4ea3ff';
    cache.set(key, flatMat(hex, { roughness: 0.72 }));
  }
  return cache.get(key);
}

/** Build a single low-poly scenery mesh/group from a compiled item descriptor. */
function buildSceneryProp(item, ctx) {
  const { kind, scale = 1, style = 'tidy', team, variant = 0.5 } = item;
  const g = new THREE.Group();

  if (kind === 'leafy_tree') {
    const trunk = new THREE.Mesh(GEO.trunk, MAT.bark);
    trunk.position.y = 1.15;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    const leafMats = [MAT.leafA, MAT.leafB, MAT.leafC];
    const main = new THREE.Mesh(GEO.leafPuff, leafMats[Math.floor(variant * 3) % 3]);
    main.position.set(0, 3.25, 0);
    main.scale.set(1.18, 0.96, 1.15);
    main.castShadow = true;
    g.add(main);

    const p1 = new THREE.Mesh(GEO.leafPuff, leafMats[(Math.floor(variant * 3) + 1) % 3]);
    p1.position.set(0.85, 2.75, 0.45);
    p1.scale.setScalar(0.72);
    p1.castShadow = true;
    const p2 = new THREE.Mesh(GEO.leafPuff, leafMats[(Math.floor(variant * 3) + 2) % 3]);
    p2.position.set(-0.78, 2.85, -0.4);
    p2.scale.setScalar(0.68);
    p2.castShadow = true;
    g.add(p1, p2);
        // --- Harvestable (all trees/rocks) - timbering/mining ---
    // Make every tree/rock harvestable via generic gathering spec
    if (!g.userData.isGatheringNode) {
      const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 4.8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
      hitbox.position.y = 1.8;
      hitbox.userData.entityKind = 'gathering_node';
      hitbox.userData.isGatheringHitbox = true;
      hitbox.userData.nodeKind = kind;
      g.userData.hitbox = hitbox;
      g.add(hitbox);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect);
      ring.name = 'gatherRing';
      ring.rotation.x = -Math.PI/2;
      ring.position.y = 0.04;
      ring.visible = false;
      g.add(ring);
      g.userData.isGatheringNode = true;
      g.userData.gatherRing = ring;
      // store foliage refs for depleted hide (first leaf puff if exists)
      for (const c of g.children) { if (c.isMesh && c.geometry && c.geometry.type.includes('Sphere')) { g.userData.gatherPuff = c; break; } }
      if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
      g.userData.nodeKind = kind;
    }
g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'pine_tree') {
    const trunk = new THREE.Mesh(GEO.pineTrunk, MAT.barkDark);
    trunk.position.y = 1.0;
    trunk.castShadow = true;
    g.add(trunk);

    const c1 = new THREE.Mesh(GEO.pineCone1, MAT.pineA);
    c1.position.y = 2.6;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(GEO.pineCone2, MAT.pineB);
    c2.position.y = 4.15;
    c2.rotation.y = 0.5;
    c2.castShadow = true;
    const c3 = new THREE.Mesh(GEO.pineCone3, MAT.pineC);
    c3.position.y = 5.45;
    c3.rotation.y = 1.0;
    c3.castShadow = true;
    g.add(c1, c2, c3);
        // --- Harvestable (all trees/rocks) - timbering/mining ---
    // Make every tree/rock harvestable via generic gathering spec
    if (!g.userData.isGatheringNode) {
      const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 4.8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
      hitbox.position.y = 1.8;
      hitbox.userData.entityKind = 'gathering_node';
      hitbox.userData.isGatheringHitbox = true;
      hitbox.userData.nodeKind = kind;
      g.userData.hitbox = hitbox;
      g.add(hitbox);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect);
      ring.name = 'gatherRing';
      ring.rotation.x = -Math.PI/2;
      ring.position.y = 0.04;
      ring.visible = false;
      g.add(ring);
      g.userData.isGatheringNode = true;
      g.userData.gatherRing = ring;
      // store foliage refs for depleted hide (first leaf puff if exists)
      for (const c of g.children) { if (c.isMesh && c.geometry && c.geometry.type.includes('Sphere')) { g.userData.gatherPuff = c; break; } }
      if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
      g.userData.nodeKind = kind;
    }
g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'dead_tree') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.38, 3.4, 5), MAT.barkDead);
    trunk.position.y = 1.65;
    trunk.rotation.z = (variant - 0.5) * 0.2;
    trunk.castShadow = true;
    g.add(trunk);

    for (const [bx, by, bz, rz, rx, len] of [
      [0.45, 2.7, 0.15, -0.78, 0.18, 1.55],
      [-0.5, 2.4, -0.2, 0.85, -0.22, 1.45],
      [0.12, 3.35, -0.35, -0.25, -0.68, 1.15],
    ]) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, len, 4), MAT.barkDead);
      br.position.set(bx, by, bz);
      br.rotation.set(rx, 0, rz);
      br.castShadow = true;
      g.add(br);
    }
        // --- Harvestable (all trees/rocks) - timbering/mining ---
    // Make every tree/rock harvestable via generic gathering spec
    if (!g.userData.isGatheringNode) {
      const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 4.8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
      hitbox.position.y = 1.8;
      hitbox.userData.entityKind = 'gathering_node';
      hitbox.userData.isGatheringHitbox = true;
      hitbox.userData.nodeKind = kind;
      g.userData.hitbox = hitbox;
      g.add(hitbox);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect);
      ring.name = 'gatherRing';
      ring.rotation.x = -Math.PI/2;
      ring.position.y = 0.04;
      ring.visible = false;
      g.add(ring);
      g.userData.isGatheringNode = true;
      g.userData.gatherRing = ring;
      // store foliage refs for depleted hide (first leaf puff if exists)
      for (const c of g.children) { if (c.isMesh && c.geometry && c.geometry.type.includes('Sphere')) { g.userData.gatherPuff = c; break; } }
      if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
      g.userData.nodeKind = kind;
    }
g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'twisted_tree') {
    // Gnarled hunched swamp tree (used by Mire Wilds & future swamp squares)
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.52, 1.9, 5), MAT.barkSwamp);
    lower.position.set(0, 0.9, 0);
    lower.rotation.z = 0.24;
    lower.castShadow = true;
    g.add(lower);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 2.1, 5), MAT.barkSwamp);
    upper.position.set(-0.32, 2.5, 0.12);
    upper.rotation.z = -0.32;
    upper.castShadow = true;
    g.add(upper);

    const canopy1 = new THREE.Mesh(GEO.leafPuff, MAT.swampMoss);
    canopy1.position.set(0.2, 3.65, 0.15);
    canopy1.scale.set(1.3, 0.62, 1.1);
    canopy1.castShadow = true;
    const canopy2 = new THREE.Mesh(GEO.leafPuff, MAT.swampMoss);
    canopy2.position.set(-0.75, 3.15, -0.35);
    canopy2.scale.set(0.85, 0.55, 0.8);
    g.add(canopy1, canopy2);

    // Gnarled root buttresses
    for (let r = 0; r < 3; r++) {
      const a = (r / 3) * Math.PI * 2;
      const root = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.45, 0.9), MAT.barkSwamp);
      root.position.set(Math.cos(a) * 0.52, 0.16, Math.sin(a) * 0.52);
      root.rotation.y = -a + Math.PI / 2;
      root.rotation.x = 0.35;
      g.add(root);
    }
        // --- Harvestable (all trees/rocks) - timbering/mining ---
    // Make every tree/rock harvestable via generic gathering spec
    if (!g.userData.isGatheringNode) {
      const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 4.8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
      hitbox.position.y = 1.8;
      hitbox.userData.entityKind = 'gathering_node';
      hitbox.userData.isGatheringHitbox = true;
      hitbox.userData.nodeKind = kind;
      g.userData.hitbox = hitbox;
      g.add(hitbox);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect);
      ring.name = 'gatherRing';
      ring.rotation.x = -Math.PI/2;
      ring.position.y = 0.04;
      ring.visible = false;
      g.add(ring);
      g.userData.isGatheringNode = true;
      g.userData.gatherRing = ring;
      // store foliage refs for depleted hide (first leaf puff if exists)
      for (const c of g.children) { if (c.isMesh && c.geometry && c.geometry.type.includes('Sphere')) { g.userData.gatherPuff = c; break; } }
      if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
      g.userData.nodeKind = kind;
    }
g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'bush' || kind === 'dry_bush') {
    const mat = kind === 'dry_bush' ? MAT.dryScrub : variant > 0.5 ? MAT.leafA : MAT.leafC;
    const b1 = new THREE.Mesh(GEO.bushPuff, mat);
    b1.position.y = 0.42;
    b1.scale.set(1.15, 0.72, 1.05);
    b1.castShadow = true;
    const b2 = new THREE.Mesh(GEO.bushPuff, mat);
    b2.position.set(0.45, 0.3, 0.25);
    b2.scale.set(0.7, 0.55, 0.72);
    g.add(b1, b2);
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'flower') {
    const fMat = MAT.flowers[Math.floor(variant * MAT.flowers.length) % MAT.flowers.length];
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 0.22;
      const oz = (i % 2 === 0 ? -1 : 1) * 0.14;
      const stem = new THREE.Mesh(GEO.flowerStem, MAT.stem);
      stem.position.set(ox, 0.18, oz);
      const head = new THREE.Mesh(GEO.flowerHead, fMat);
      head.position.set(ox, 0.38, oz);
      g.add(stem, head);
    }
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'reeds') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.24;
      const stalk = new THREE.Mesh(GEO.reedStalk, MAT.stem);
      stalk.position.set(Math.cos(a) * r, 0.72, Math.sin(a) * r);
      stalk.rotation.set((i - 2) * 0.06, 0, (i % 2 === 0 ? 1 : -1) * 0.08);
      g.add(stalk);
      if (i % 2 === 0) {
        const tip = new THREE.Mesh(GEO.reedTip, MAT.reedTip);
        tip.position.set(stalk.position.x, 1.32, stalk.position.z);
        g.add(tip);
      }
    }
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'mushroom') {
    for (const [mx, mz, ms] of [
      [0, 0, 1.0],
      [0.24, 0.16, 0.72],
      [-0.2, 0.18, 0.58],
    ]) {
      const st = new THREE.Mesh(GEO.mushStem, MAT.canvasTidy);
      st.position.set(mx, 0.14 * ms, mz);
      st.scale.setScalar(ms);
      const cap = new THREE.Mesh(GEO.mushCap, MAT.mushGlow);
      cap.position.set(mx, 0.29 * ms, mz);
      cap.scale.setScalar(ms);
      g.add(st, cap);
    }
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'stump') {
    const s = new THREE.Mesh(GEO.stump, MAT.barkDark);
    s.position.y = 0.34;
    s.castShadow = true;
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.42, 7), MAT.woodLight);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.69;
    g.add(s, top);
        // --- Harvestable stump ---
    if (!g.userData.isGatheringNode) {
      const hb = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.2, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
      hb.position.y = 0.6;
      hb.userData.entityKind = 'gathering_node';
      hb.userData.isGatheringHitbox = true;
      hb.userData.nodeKind = kind;
      g.userData.hitbox = hb;
      g.add(hb);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect);
      ring.rotation.x = -Math.PI/2;
      ring.position.y = 0.04;
      ring.visible = false;
      g.add(ring);
      g.userData.isGatheringNode = true;
      g.userData.gatherRing = ring;
      if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
      g.userData.nodeKind = kind;
    }
g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'fallen_log' || kind === 'log_bench') {
    const log = new THREE.Mesh(GEO.log, kind === 'log_bench' ? MAT.woodLight : MAT.bark);
    log.rotation.z = Math.PI / 2;
    log.position.y = kind === 'log_bench' ? 0.32 : 0.26;
    if (kind === 'log_bench') log.scale.set(0.72, 0.85, 0.72);
    log.castShadow = true;
    log.receiveShadow = true;
    g.add(log);
        // --- Harvestable fallen log (only fallen_log, not benches) ---
    if (kind === 'fallen_log' && !g.userData.isGatheringNode) {
      const hb = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
      hb.rotation.z = Math.PI/2;
      hb.position.y = 0.35;
      hb.userData.entityKind = 'gathering_node';
      hb.userData.isGatheringHitbox = true;
      hb.userData.nodeKind = kind;
      g.userData.hitbox = hb;
      g.add(hb);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect);
      ring.rotation.x = -Math.PI/2;
      ring.position.y = 0.04;
      ring.visible = false;
      g.add(ring);
      g.userData.isGatheringNode = true;
      g.userData.gatherRing = ring;
      if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
      g.userData.nodeKind = kind;
    }
g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'rock' || kind === 'boulder' || kind === 'ash_rock' || kind === 'moss_rock') {
    const mat =
      kind === 'ash_rock'
        ? MAT.ashRock
        : kind === 'boulder'
          ? MAT.boulder
          : kind === 'moss_rock'
            ? MAT.mossRock
            : MAT.rock;
    const baseScale = kind === 'boulder' ? 1.85 : 1.0;
    const main = new THREE.Mesh(GEO.rock, mat);
    main.scale.set(1.15 * baseScale, 0.78 * baseScale, 0.96 * baseScale);
    main.position.y = 0.56 * baseScale;
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);

    const side = new THREE.Mesh(GEO.rock, mat);
    side.scale.set(0.62 * baseScale, 0.48 * baseScale, 0.58 * baseScale);
    side.position.set(0.75 * baseScale, 0.32 * baseScale, 0.42 * baseScale);
    side.castShadow = true;
    g.add(side);

    if (kind === 'moss_rock') {
      const cap = new THREE.Mesh(GEO.bushPuff, MAT.mossCap);
      cap.scale.set(0.95, 0.28, 0.82);
      cap.position.set(0, 1.1, 0);
      g.add(cap);
    }
        // --- Harvestable rock - mining ---
    if (!g.userData.isGatheringNode) {
      const hitbox2 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 2.6, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
      hitbox2.position.y = 0.75;
      hitbox2.userData.entityKind = 'gathering_node';
      hitbox2.userData.isGatheringHitbox = true;
      hitbox2.userData.nodeKind = kind;
      g.userData.hitbox = hitbox2;
      g.add(hitbox2);
      const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect);
      ring2.name = 'gatherRing';
      ring2.rotation.x = -Math.PI/2;
      ring2.position.y = 0.04;
      ring2.visible = false;
      g.add(ring2);
      g.userData.isGatheringNode = true;
      g.userData.gatherRing = ring2;
      // store rock mesh for depleted hide
      for (const c of g.children) { if (c.isMesh) { g.userData.gatherRock = c; break; } }
      if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
      g.userData.nodeKind = kind;
    }
g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'camp_tent') {
    const isRough = style === 'rough';
    const fabricMat = isRough ? MAT.canvasRough : MAT.canvasTidy;
    const teamMat = getTeamMat(team, ctx.teamMats);
    const poleMat = isRough ? MAT.iron : MAT.woodLight;

    // Triangular A-frame prism tent body (-PI/2 points the ridge peak upward at +Y)
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 4.1, 3), fabricMat);
    roof.rotation.x = -Math.PI / 2;
    roof.scale.set(1.06, 1.0, 0.96);
    roof.position.y = 1.08;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Team-colored roof stripe & entrance trim
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.82, 3), teamMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.scale.set(1.06, 1.0, 0.96);
    stripe.position.set(0, 1.09, 0);
    g.add(stripe);

    // Dark recessed tent doorway on local +Z (rot faces center cleanly)
    const door = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.85, 3), MAT.iron);
    door.position.set(0, 0.92, 1.98);
    door.scale.set(0.92, 1.0, 0.15);
    g.add(door);

    // Ridge poles poking proudly above the A-frame peak (peak y ≈ 3.24)
    for (const pz of [-2.12, 2.12]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, isRough ? 3.8 : 3.45, 5),
        poleMat,
      );
      pole.position.set(0, isRough ? 1.9 : 1.725, pz);
      pole.castShadow = true;
      g.add(pole);
      if (isRough) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 4), MAT.iron);
        spike.position.set(0, 4.02, pz);
        g.add(spike);
      } else {
        const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), MAT.gold);
        finial.position.set(0, 3.55, pz);
        g.add(finial);
      }
    }

    if (isRough) {
      // Crossed defensive corner ribs on rough tents
      for (const sx of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.8, 0.12), MAT.iron);
        rib.position.set(sx * 1.4, 1.25, 1.9);
        rib.rotation.z = sx * 0.56;
        g.add(rib);
      }
    }
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'campfire') {
    const isRough = style === 'rough';
    const stoneMat = isRough ? MAT.ashRock : MAT.rock;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), stoneMat);
      st.position.set(Math.cos(a) * 1.02, 0.18, Math.sin(a) * 1.02);
      st.scale.set(1.1, 0.68, 0.9);
      st.castShadow = true;
      g.add(st);
    }

    const ashBed = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 8),
      isRough ? MAT.emberCore : MAT.barkDark,
    );
    ashBed.rotation.x = -Math.PI / 2;
    ashBed.position.y = 0.035;
    g.add(ashBed);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.35, 5), MAT.barkDead);
      wood.rotation.z = Math.PI / 2 - 0.25;
      wood.rotation.y = a;
      wood.position.y = 0.26;
      g.add(wood);
    }

    const outerFlame = new THREE.Mesh(GEO.flame, isRough ? MAT.flameRough : MAT.flameWarm);
    outerFlame.position.y = 0.72;
    outerFlame.scale.set(1.15, 1.25, 1.15);
    const innerFlame = new THREE.Mesh(GEO.flame, MAT.flameCore);
    innerFlame.position.y = 0.58;
    innerFlame.scale.set(0.62, 0.82, 0.62);
    g.add(outerFlame, innerFlame);
    ctx.animatedFlames.push({ outer: outerFlame, inner: innerFlame, seed: item.x * 0.7 + item.z });
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'crate') {
    const isRough = style === 'rough';
    const bodyMat = isRough ? MAT.woodDark : MAT.woodLight;
    const bandMat = isRough ? MAT.iron : MAT.woodBand;

    const addBox = (x, y, z, s, ry) => {
      const box = new THREE.Mesh(GEO.crate, bodyMat);
      box.position.set(x, y, z);
      box.scale.setScalar(s);
      box.rotation.y = ry;
      box.castShadow = true;
      box.receiveShadow = true;
      g.add(box);

      const band = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.96), bandMat);
      band.position.set(x, y, z);
      band.scale.setScalar(s);
      band.rotation.y = ry;
      g.add(band);
    };

    addBox(-0.42, 0.46, 0, 1.0, 0.08);
    addBox(0.54, 0.39, 0.2, 0.85, -0.24);
    addBox(-0.22, 1.24, 0.05, 0.72, 0.38);
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'banner') {
    const isRough = style === 'rough';
    const teamMat = getTeamMat(team, ctx.teamMats);
    const poleMat = isRough ? MAT.iron : MAT.woodLight;

    const pole = new THREE.Mesh(GEO.pole, poleMat);
    pole.position.y = 2.2;
    pole.castShadow = true;
    g.add(pole);

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 0.12), poleMat);
    crossbar.position.set(0, 3.85, 0);
    g.add(crossbar);

    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.05, 0.06), teamMat);
    cloth.position.set(0, 2.75, 0.06);
    cloth.castShadow = true;
    g.add(cloth);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 0.08), isRough ? MAT.iron : MAT.gold);
    trim.position.set(0, 3.55, 0.06);
    g.add(trim);

    if (isRough) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 4), MAT.iron);
      tip.position.y = 4.65;
      g.add(tip);
    } else {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), MAT.gold);
      orb.position.y = 4.55;
      g.add(orb);
    }
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'lantern') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.4, 5), MAT.barkDark);
    post.position.y = 1.7;
    post.castShadow = true;
    g.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.11, 0.11), MAT.barkDark);
    arm.position.set(0.32, 3.22, 0);
    g.add(arm);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), MAT.lanternGlow);
    lamp.position.set(0.62, 2.92, 0);
    g.add(lamp);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 4), MAT.iron);
    cap.position.set(0.62, 3.22, 0);
    cap.rotation.y = Math.PI / 4;
    g.add(cap);
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'brazier') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.55, 1.15, 6), MAT.iron);
    base.position.y = 0.58;
    base.castShadow = true;
    g.add(base);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.36, 0.45, 6), MAT.iron);
    bowl.position.y = 1.28;
    bowl.castShadow = true;
    g.add(bowl);

    const outer = new THREE.Mesh(GEO.flame, MAT.flameRough);
    outer.position.y = 1.76;
    outer.scale.set(0.95, 0.9, 0.95);
    const inner = new THREE.Mesh(GEO.flame, MAT.flameCore);
    inner.position.y = 1.68;
    inner.scale.set(0.5, 0.55, 0.5);
    g.add(outer, inner);
    ctx.animatedFlames.push({ outer, inner, seed: item.x + item.z * 1.3 });
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'ember_pit') {
    const r = item.radius || 4.8;
    const rim = new THREE.Mesh(new THREE.CircleGeometry(r * 1.16, 12), MAT.ashRock);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.021;
    g.add(rim);

    const lava = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 12), MAT.emberCore);
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = 0.025;
    g.add(lava);

    const hot = new THREE.Mesh(new THREE.CircleGeometry(r * 0.48, 10), MAT.emberBright);
    hot.rotation.x = -Math.PI / 2;
    hot.position.y = 0.028;
    g.add(hot);
    ctx.animatedEmbers.push({ mesh: hot, seed: item.x * 0.2 + item.z });

    const rockCount = Math.max(6, Math.round(r * 1.5));
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2;
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + (i % 3) * 0.22, 0), MAT.ashRock);
      cr.position.set(Math.cos(a) * r * 1.02, 0.26, Math.sin(a) * r * 1.02);
      cr.scale.set(1.2, 0.55, 0.9);
      cr.castShadow = true;
      g.add(cr);
    }
    return g;
  }

  if (kind === 'pond' || kind === 'murky_pool') {
    const r = item.radius || (kind === 'pond' ? 14 : 10);
    const rimMat = kind === 'pond' ? MAT.sandRim : MAT.mudRim;
    const waterMat = kind === 'pond' ? MAT.waterPond : MAT.waterMire;
    const segs = 16;

    const rim = new THREE.Mesh(new THREE.CircleGeometry(r * 1.12, segs), rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.018;
    g.add(rim);

    const water = new THREE.Mesh(new THREE.CircleGeometry(r, segs), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.023;
    water.receiveShadow = true;
    g.add(water);

    if (kind === 'murky_pool') {
      // Subtle floating swamp algae patches
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.5;
        const pad = new THREE.Mesh(new THREE.CircleGeometry(0.65 + (i % 2) * 0.35, 6), MAT.swampMoss);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(Math.cos(a) * r * 0.48, 0.027, Math.sin(a) * r * 0.48);
        g.add(pad);
      }
    }
    return g;
  }

  if (kind === 'dock') {
    // Low-poly wooden pier jutting along local +Z
    const plankCount = 9;
    const width = 3.2;
    const length = 7.8;
    for (let i = 0; i < plankCount; i++) {
      const z = -length * 0.5 + (i / (plankCount - 1)) * length;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, 0.72), MAT.woodLight);
      plank.position.set(0, 0.28, z);
      plank.castShadow = true;
      plank.receiveShadow = true;
      g.add(plank);
    }
    for (const sx of [-1.25, 1.25]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, length + 0.2), MAT.barkDark);
      beam.position.set(sx, 0.16, 0);
      g.add(beam);
      for (const pz of [-3.3, 0, 3.3]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, pz === 3.3 ? 1.1 : 0.75, 6), MAT.barkDark);
        post.position.set(sx * 1.08, pz === 3.3 ? 0.55 : 0.32, pz);
        post.castShadow = true;
        g.add(post);
      }
    }
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'clearing_pad' || kind === 'ruin_floor') {
    const r = item.radius || 18;
    const mat = item.color ? flatMat(item.color) : kind === 'ruin_floor' ? MAT.ruinStone : MAT.sandRim;
    if (item.color) ctx.ownedMaterials.push(mat);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(r, kind === 'ruin_floor' ? 8 : 14), mat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.012;
    pad.receiveShadow = true;
    g.add(pad);

    if (kind === 'ruin_floor') {
      const inner = new THREE.Mesh(new THREE.RingGeometry(r * 0.62, r * 0.7, 8), MAT.ruinDark);
      inner.rotation.x = -Math.PI / 2;
      inner.position.y = 0.015;
      g.add(inner);
    }
    return g;
  }

  if (kind === 'ruin_pillar') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.45, 1.55), MAT.ruinDark);
    base.position.y = 0.22;
    base.castShadow = true;
    g.add(base);

    const h = 2.6 + (variant || 0.5) * 2.2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, h, 8), MAT.ruinStone);
    col.position.y = 0.45 + h * 0.5;
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);

    const brokenCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), MAT.ruinStone);
    brokenCap.position.set(0.1, 0.45 + h, -0.05);
    brokenCap.scale.set(1.0, 0.45, 0.9);
    g.add(brokenCap);
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'ruin_wall') {
    const low = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.5, 0.9), MAT.ruinStone);
    low.position.y = 0.75;
    low.castShadow = true;
    low.receiveShadow = true;
    g.add(low);

    const topA = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.25, 0.85), MAT.ruinDark);
    topA.position.set(-1.1, 2.0, 0);
    topA.castShadow = true;
    const topB = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.82), MAT.ruinStone);
    topB.position.set(1.3, 1.82, 0);
    topB.castShadow = true;
    g.add(topA, topB);
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'ruin_arch') {
    for (const sx of [-2.4, 2.4]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.0, 4.6, 1.0), MAT.ruinStone);
      col.position.set(sx, 2.3, 0);
      col.castShadow = true;
      g.add(col);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.95, 1.15), MAT.ruinDark);
    lintel.position.set(-0.2, 4.9, 0);
    lintel.rotation.z = 0.04;
    lintel.castShadow = true;
    g.add(lintel);
    g.scale.setScalar(scale);
    return g;
  }

  // --- Meadow enrichment props (data-driven, reusable, decorative) ---

  if (kind === 'meadow_shrine') {
    // Low stone plinth with Dawnsworn sunstone — landmark visible from gameplay camera
    const base = new THREE.Mesh(GEO.shrineBase, MAT.shrineStoneMat);
    base.position.y = 0.225;
    base.receiveShadow = true;
    base.castShadow = true;
    g.add(base);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 1.15), MAT.ruinDark);
    plinth.position.y = 0.5;
    plinth.castShadow = true;
    g.add(plinth);

    const stone = new THREE.Mesh(GEO.shrineStone, MAT.shrineStoneMat);
    stone.position.set(0, 1.35, 0);
    stone.scale.set(0.95, 1.35, 0.75);
    stone.castShadow = true;
    g.add(stone);

    // Small carved sun crest — uses team color when provided
    const crestMat = getTeamMat(team, ctx.teamMats);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 5), crestMat);
    crest.position.set(0, 2.35, 0.38);
    crest.rotation.x = -0.15;
    crest.scale.set(1.15, 1.0, 0.28);
    g.add(crest);

    // Tiny lantern mote on top for readability at distance
    const mote = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), MAT.lanternGlow);
    mote.position.set(0, 2.58, 0);
    g.add(mote);

    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'hay_bale') {
    // Cylinder on side + subtle banding — meadow camp supply
    const bale = new THREE.Mesh(GEO.hayBale, MAT.hay);
    bale.rotation.z = Math.PI / 2;
    bale.position.y = 0.62;
    bale.castShadow = true;
    bale.receiveShadow = true;
    g.add(bale);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.63, 0.18, 8), MAT.hayDark);
    band.rotation.z = Math.PI / 2;
    band.position.y = 0.62;
    g.add(band);

    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'tall_grass') {
    // 5-7 grass blades fanning out — instanced via Group, cheap draw
    const mats = [MAT.grassA, MAT.grassB, MAT.grassC];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + variant * Math.PI;
      const r = 0.14 + (i % 2) * 0.07;
      const blade = new THREE.Mesh(GEO.grassBlade, mats[i % mats.length]);
      blade.position.set(Math.cos(ang) * r, 0.42, Math.sin(ang) * r);
      blade.rotation.y = ang;
      blade.rotation.x = 0.18 + (i % 3) * 0.08;
      blade.rotation.z = (Math.random() - 0.5) * 0.1;
      g.add(blade);
    }
    g.scale.setScalar(scale * 0.95);
    return g;
  }

  if (kind === 'field_stones') {
    // Scatter of 3-4 small pebbles — ground detail
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + variant * 6.28;
      const r = 0.28 + i * 0.06;
      const peb = new THREE.Mesh(GEO.pebble, i % 2 === 0 ? MAT.pebbleLight : MAT.pebbleMid);
      peb.position.set(Math.cos(ang) * r, 0.12, Math.sin(ang) * r);
      peb.scale.setScalar(0.85 + (i % 3) * 0.2);
      peb.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, 0);
      peb.castShadow = true;
      peb.receiveShadow = true;
      g.add(peb);
    }
        // --- Harvestable field stones (small cluster) ---
    if (!g.userData.isGatheringNode) {
      const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.2, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
      hb.position.y = 0.4;
      hb.userData.entityKind = 'gathering_node';
      hb.userData.isGatheringHitbox = true;
      hb.userData.nodeKind = kind;
      g.userData.hitbox = hb;
      g.add(hb);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.85, 16), MAT.gatherSelect);
      ring.rotation.x = -Math.PI/2;
      ring.position.y = 0.04;
      ring.visible = false;
      g.add(ring);
      g.userData.isGatheringNode = true;
      g.userData.gatherRing = ring;
      if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
      g.userData.nodeKind = kind;
    }
g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'wood_stack') {
    // 3 layers of firewood — camp supply cluster
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 2; x++) {
        const log = new THREE.Mesh(GEO.woodLog, MAT.woodStackMat);
        log.rotation.z = Math.PI / 2;
        log.position.set((x - 0.5) * 0.5, 0.11 + y * 0.22, (y % 2 === 0 ? 0 : 0.14));
        log.castShadow = true;
        g.add(log);
      }
    }
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'fisher_hut') {
    // Small A-frame fishing shack — landmark for Lakeside Wilds
    const base = new THREE.Mesh(GEO.hutWall, MAT.hutWood);
    base.position.y = 0.8;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const roof = new THREE.Mesh(GEO.hutRoof, MAT.hutRoofMat);
    roof.position.y = 1.85;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.25, 0.95, 1.45);
    roof.castShadow = true;
    g.add(roof);

    // Door slit
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.0, 0.08), MAT.barkDark);
    door.position.set(0, 0.55, 1.12);
    g.add(door);

    // Small chimney with subtle smoke puff
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.9, 0.38), MAT.barkDark);
    chimney.position.set(0.75, 1.9, -0.55);
    chimney.castShadow = true;
    g.add(chimney);

    const smoke = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), MAT.canvasTidy);
    smoke.position.set(0.75, 2.5, -0.55);
    smoke.scale.set(1.0, 0.85, 1.0);
    smoke.material.transparent = true;
    smoke.material.opacity = 0.55;
    g.add(smoke);

    // Dock-style lantern by door for readability at distance
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.2), MAT.lanternGlow);
    lamp.position.set(0.58, 0.95, 1.15);
    g.add(lamp);

    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'fishing_boat') {
    const hull = new THREE.Mesh(GEO.boatHull, MAT.boatWood);
    hull.position.y = 0.22;
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    const bow = new THREE.Mesh(GEO.boatBow, MAT.boatWood);
    bow.rotation.x = Math.PI / 2;
    bow.position.set(1.65, 0.22, 0);
    bow.scale.set(1.0, 0.85, 0.6);
    g.add(bow);

    const stern = new THREE.Mesh(GEO.boatBow, MAT.boatWood);
    stern.rotation.x = -Math.PI / 2;
    stern.position.set(-1.65, 0.22, 0);
    stern.scale.set(1.0, 0.85, 0.6);
    g.add(stern);

    // Interior benches
    for (const bx of [-0.55, 0.55]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.9), MAT.hutWood);
      bench.position.set(bx, 0.32, 0);
      g.add(bench);
    }

    // Oar across hull
    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 5), MAT.barkDark);
    oar.rotation.z = Math.PI / 2;
    oar.position.set(0, 0.42, 0.15);
    oar.rotation.y = 0.25;
    g.add(oar);

    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'drying_rack') {
    for (const sx of [-0.78, 0.78]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.75, 5), MAT.barkDark);
      pole.position.set(sx, 0.88, 0);
      pole.castShadow = true;
      g.add(pole);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.08), MAT.barkDark);
    bar.position.set(0, 1.65, 0);
    g.add(bar);

    const net = new THREE.Mesh(GEO.netPlane, MAT.netMat);
    net.position.set(0, 1.22, 0.06);
    net.rotation.y = 0; // double-sided
    net.material.side = THREE.DoubleSide;
    net.material.transparent = true;
    net.material.opacity = 0.92;
    g.add(net);

    // Small hanging fish silhouettes (2)
    for (let i = 0; i < 2; i++) {
      const fish = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 5), MAT.fishBlue);
      fish.rotation.z = Math.PI / 2;
      fish.position.set(-0.42 + i * 0.84, 1.08, 0.08);
      g.add(fish);
    }

    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'barrel_stack') {
    for (let i = 0; i < 2; i++) {
      const barrel = new THREE.Mesh(GEO.barrel, MAT.barrelWood);
      barrel.position.set(i * 0.72 - 0.36, 0.45, 0);
      barrel.castShadow = true;
      g.add(barrel);

      for (let h = -0.28; h <= 0.28; h += 0.28) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 12), MAT.barrelHoop);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(i * 0.72 - 0.36, 0.45 + h, 0);
        g.add(hoop);
      }
    }
    // Top barrel lying on side
    const top = new THREE.Mesh(GEO.barrel, MAT.barrelWood);
    top.rotation.z = Math.PI / 2;
    top.position.set(0, 1.05, 0);
    top.castShadow = true;
    g.add(top);
    for (let h = -0.28; h <= 0.28; h += 0.28) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 12), MAT.barrelHoop);
      hoop.rotation.z = Math.PI / 2;
      hoop.position.set(h, 1.05, 0);
      // torus orientation already around X, but lying barrel: rotate hoop accordingly
      hoop.rotation.y = 0;
      g.add(hoop);
    }

    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'fishing_spot') {
    // Faint blue pulsing ring 3u — flat on ground
    const outer = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.45, 24), MAT.fishingSpot);
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = 0.035;
    outer.receiveShadow = false;
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.0, 20), MAT.fishingSpotInner);
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.04;
    g.add(outer, inner);
    // Store pulse references for animation
    g.userData.isFishingSpot = true;
    g.userData.spotOuter = outer;
    g.userData.spotInner = inner;
    if (ctx && Array.isArray(ctx.fishingSpots)) ctx.fishingSpots.push({ outer, inner, phase: (item.x * 0.7 + item.z * 0.9) });
    g.scale.setScalar(scale);
    return g;
  }

  // Gathering nodes — harvestable trees & veins (shake + depleted stump)
  if (kind === 'oak_tree' || kind === 'pine_tree' || kind === 'willow_tree' || kind === 'ancient_tree') {
    const trunkH = 2.2;
    const trunk = new THREE.Mesh(GEO.trunk, MAT.bark);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    g.add(trunk);
    // Foliage puff
    let leafMat = MAT.leafA;
    let leafScale = 1.25;
    if (kind === 'oak_tree') { leafMat = MAT.oakLeaves; leafScale = 1.35; }
    else if (kind === 'pine_tree') { leafMat = MAT.pineGather; leafScale = 1.25; }
    else if (kind === 'willow_tree') { leafMat = MAT.willowLeaves; leafScale = 1.4; }
    else if (kind === 'ancient_tree') { leafMat = MAT.ancientLeaves; leafScale = 1.6; }
    const puff = new THREE.Mesh(GEO.leafPuff, leafMat);
    puff.position.y = trunkH + 0.45;
    puff.scale.setScalar(leafScale);
    puff.castShadow = true;
    g.add(puff);
    // Interaction ring at base (visible when selected)
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect || MAT.fishingSpot);
    ring.name = 'gatherRing';
    ring.rotation.x = -Math.PI/2;
    ring.position.y = 0.04;
    ring.visible = false;
    g.add(ring);
    // Invisible hitbox for raycasting (tall cylinder covering tree)
    const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 4.8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
    hitbox.position.y = 1.8;
    hitbox.userData.entityKind = 'gathering_node';
    hitbox.userData.isGatheringHitbox = true;
    hitbox.userData.nodeKind = kind;
    // nodeId will be assigned after building (needs square + local)
    // We store ref so buildSquareGroup can assign
    g.userData.hitbox = hitbox;
    g.add(hitbox);
    g.userData.isGatheringNode = true;
    g.userData.gatherRing = ring;
    g.userData.gatherPuff = puff;
    if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
    g.userData.gatherTrunk = trunk;
    g.userData.nodeKind = kind;
    g.scale.setScalar(scale);
    return g;
  }

  if (kind === 'copper_vein' || kind === 'iron_vein' || kind === 'silver_vein' || kind === 'mithril_vein') {
    const rockMesh = new THREE.Mesh(GEO.rock, MAT.rock);
    // Color by ore type
    let oreMat = MAT.copperOre;
    if (kind === 'copper_vein') oreMat = MAT.copperOre;
    else if (kind === 'iron_vein') oreMat = MAT.ironOre;
    else if (kind === 'silver_vein') oreMat = MAT.silverOre;
    else if (kind === 'mithril_vein') oreMat = MAT.mithrilOre;
    rockMesh.material = oreMat;
    rockMesh.position.y = 0.55;
    rockMesh.scale.set(1.15, 0.85, 1.15);
    rockMesh.castShadow = true;
    g.add(rockMesh);
    // Small emissive ore flecks
    const fleck = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshStandardMaterial({ color: oreMat.color, emissive: oreMat.color, emissiveIntensity: 0.35 }));
    fleck.position.set(0.35, 0.7, 0.2);
    g.add(fleck);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 16), MAT.gatherSelect || MAT.fishingSpot);
    ring2.name = 'gatherRing';
    ring2.rotation.x = -Math.PI/2;
    ring2.position.y = 0.04;
    ring2.visible = false;
    g.add(ring2);
    const hitbox2 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 2.6, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false, color: 0x00ff00 }));
    hitbox2.position.y = 0.75;
    hitbox2.userData.entityKind = 'gathering_node';
    hitbox2.userData.isGatheringHitbox = true;
    hitbox2.userData.nodeKind = kind;
    g.userData.hitbox = hitbox2;
    g.add(hitbox2);
    g.userData.isGatheringNode = true;
    g.userData.gatherRing = ring2;
    g.userData.gatherRock = rockMesh;
    if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
    g.userData.nodeKind = kind;
    g.scale.setScalar(scale);
    return g;
  }

  return g;
}

/**
 * Automatically build a rugged low-poly cliff ridge along one outer edge of a square
 * when there is NO neighboring square across that edge.
 */
function buildCliffEdge(dir, cliffColor, seedStr, ownedMaterials) {
  const half = WORLD.SQUARE_HALF;
  const rng = createRng(hashString(seedStr));
  const group = new THREE.Group();

  const baseColor = new THREE.Color(cliffColor);
  const lightShade = baseColor.clone().multiplyScalar(1.14);
  const darkShade = baseColor.clone().multiplyScalar(0.8);
  const matA = flatMat(baseColor.getHex(), { roughness: 0.95 });
  const matB = flatMat(lightShade.getHex(), { roughness: 0.94 });
  const matC = flatMat(darkShade.getHex(), { roughness: 0.96 });
  ownedMaterials.push(matA, matB, matC);
  const mats = [matA, matB, matC];

  const segments = 22;
  const span = WORLD.SQUARE_SIZE + 14; // Slight corner overlap prevents hairline gaps

  for (let i = 0; i < segments; i++) {
    const frac = i / (segments - 1);
    const along = -span * 0.5 + frac * span + (rng() - 0.5) * 3.0;
    const height = 8.5 + rng() * 9.5;
    const width = 9.0 + rng() * 5.0;
    const depth = 6.2 + rng() * 4.5;
    const outward = half + depth * 0.36; // Inner base stops right around ±(half - 2.6)

    const rock = new THREE.Mesh(GEO.cliffBlock, mats[i % mats.length]);
    if (dir === 'north') {
      rock.position.set(along, height * 0.42, -outward);
      rock.scale.set(width * 0.65, height * 0.62, depth * 0.6);
    } else if (dir === 'south') {
      rock.position.set(along, height * 0.42, outward);
      rock.scale.set(width * 0.65, height * 0.62, depth * 0.6);
    } else if (dir === 'west') {
      rock.position.set(-outward, height * 0.42, along);
      rock.scale.set(depth * 0.6, height * 0.62, width * 0.65);
    } else {
      rock.position.set(outward, height * 0.42, along);
      rock.scale.set(depth * 0.6, height * 0.62, width * 0.65);
    }
    rock.rotation.set((rng() - 0.5) * 0.28, rng() * Math.PI * 2, (rng() - 0.5) * 0.28);
    rock.receiveShadow = true;
    rock.castShadow = true;
    group.add(rock);
  }

  return group;
}

/**
 * Assemble one complete map square inside its own `THREE.Group`.
 * Can be shown/hidden independently later as the world expands.
 */
function buildSquareGroup(sq, ctx) {
  const group = new THREE.Group();
  group.name = `square:${sq.id}`;
  group.position.set(sq.centerX, 0, sq.centerZ);
  group.userData = { squareId: sq.id, col: sq.col, row: sq.row };

  const size = WORLD.SQUARE_SIZE;
  const half = WORLD.SQUARE_HALF;

  // 1. Deformed square ground plane — layered simplex elevation (Hordes.io style)
  const groundMat = flatMat(sq.groundColor, { roughness: 0.96 });
  ctx.ownedMaterials.push(groundMat);
  const segs = 40; // 40×40 quads per square → ~3k tris, smooth hills
  const groundGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  // Displace Y in world space, then recompute flat-shaded normals per triangle
  {
    const pos = groundGeo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const lx = pos.getX(i), lz = pos.getY(i); // plane is XY before rotation
      const wx = sq.centerX + lx;
      const wz = sq.centerZ + lz;
      pos.setZ(i, getGroundHeight(wx, wz));
    }
    // toNonIndexed + computeVertexNormals gives every facet distinct lighting (Hordes flat)
    const nonIdx = groundGeo.toNonIndexed();
    nonIdx.computeVertexNormals();
    // replace
    groundGeo.dispose();
    // copy non-indexed back (keep vertex colors slot for future slope tint)
    groundGeo.setIndex(null);
    groundGeo.setAttribute('position', nonIdx.getAttribute('position'));
    groundGeo.setAttribute('normal', nonIdx.getAttribute('normal'));
    groundGeo.setAttribute('uv', nonIdx.getAttribute('uv'));
    // slope-based vertex tint: steep → darker slate
    const cols = [];
    const pA = groundGeo.attributes.position, nA = groundGeo.attributes.normal;
    const baseC = new THREE.Color(sq.groundColor);
    const cliffC = new THREE.Color('#3a444f');
    for(let i=0;i<pA.count;i++){
      const ny = nA.getY(i);
      const slope = 1 - Math.max(0, ny);
      const t = Math.max(0, Math.min(1, (slope - 0.52)/0.35));
      const c = baseC.clone().lerp(cliffC, t*0.55);
      cols.push(c.r, c.g, c.b);
    }
    groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    groundMat.vertexColors = true;
  }
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.castShadow = false;
  group.add(ground);

  // 2. Subtle deterministic flat biome patches — now hugging deformed ground
  if (sq.groundPatchColor && sq.patches.length > 0) {
    const patchMat = flatMat(sq.groundPatchColor, { roughness: 0.98 });
    ctx.ownedMaterials.push(patchMat);
    for (const p of sq.patches) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(p.r, 7), patchMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = p.rot;
      const gy = getGroundHeight(sq.centerX + p.x, sq.centerZ + p.z);
      m.position.set(p.x, gy + 0.015, p.z);
      m.receiveShadow = true;
      // tilt to ground slope for Hordes flat-facet look
      const n = getGroundNormal(sq.centerX + p.x, sq.centerZ + p.z);
      // keep flat; could tilt via quaternion if steep
      group.add(m);
    }
  }

  // 3. Dirt paths entering/leaving at exact edge midpoints so neighbors line up seamlessly — conform to terrain
  if (sq.paths.length > 0) {
    const pathMat = flatMat(sq.pathColor, { roughness: 0.95 });
    ctx.ownedMaterials.push(pathMat);
    const pw = WORLD.PATH_WIDTH;

    for (const dir of sq.paths) {
      let w = pw;
      let h = half;
      let px = 0;
      let pz = 0;
      if (dir === 'west') {
        w = half;
        h = pw;
        px = -half * 0.5;
      } else if (dir === 'east') {
        w = half;
        h = pw;
        px = half * 0.5;
      } else if (dir === 'north') {
        pz = -half * 0.5;
      } else if (dir === 'south') {
        pz = half * 0.5;
      }
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pathMat);
      strip.rotation.x = -Math.PI / 2;
      const gy = getGroundHeight(sq.centerX + px, sq.centerZ + pz);
      strip.position.set(px, gy + 0.024, pz);
      strip.receiveShadow = true;
      group.add(strip);
    }

    // Center hub joining incoming path segments
    const hubR = sq.type === 'camp' ? WORLD.CAMP_PLAZA_RADIUS : pw * 0.65;
    const hub = new THREE.Mesh(new THREE.CircleGeometry(hubR, 12), pathMat);
    hub.rotation.x = -Math.PI / 2;
    hub.position.set(0, getGroundHeight(sq.centerX, sq.centerZ) + 0.025, 0);
    hub.receiveShadow = true;
    group.add(hub);
  }

  // 4. Camp safe-zone visual ring (faint pulsing team-colored ring on the ground) — conform to terrain
  if (sq.safeZone) {
    const teamSpec = TEAMS[sq.safeZone.team] || TEAMS.dawnsworn;
    const r = sq.safeZone.radius;

    // Subtle stone heart disc at spawn center
    const heartMat = flatMat(sq.campStyle === 'rough' ? '#3f3a40' : '#b2bcc4', { roughness: 0.9 });
    ctx.ownedMaterials.push(heartMat);
    const heart = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.0, 12), heartMat);
    heart.rotation.x = -Math.PI / 2;
    heart.position.set(sq.safeZone.localX, getGroundHeight(sq.safeZone.worldX, sq.safeZone.worldZ) + 0.03, sq.safeZone.localZ);
    group.add(heart);

    // Faint outer safe-zone ring marking the boundary in team color
    const ringMat = new THREE.MeshBasicMaterial({
      color: teamSpec.color,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerTintMat = new THREE.MeshBasicMaterial({
      color: teamSpec.color,
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    ctx.ownedMaterials.push(ringMat, innerTintMat);

    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.55, r + 0.15, 64), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sq.safeZone.localX, getGroundHeight(sq.safeZone.worldX, sq.safeZone.worldZ) + 0.037, sq.safeZone.localZ);
    group.add(ring);

    const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(r - 0.55, 48), innerTintMat);
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.set(sq.safeZone.localX, getGroundHeight(sq.safeZone.worldX, sq.safeZone.worldZ) + 0.034, sq.safeZone.localZ);
    group.add(innerDisc);

    ctx.safeZoneRings.push({ mat: ringMat, phase: sq.col * 1.1 + sq.row });
  }

  // 5. All exact & deterministically scattered scenery items — sit on deformed ground
  for (const item of sq.items) {
    const prop = buildSceneryProp(item, ctx);
    const wx = sq.centerX + item.x, wz = sq.centerZ + item.z;
    prop.position.set(item.x, getGroundHeight(wx, wz), item.z);
    prop.rotation.y = item.rot || 0;
    // Assign gathering nodeId to hitbox for raycast selection
    if (prop.userData && prop.userData.isGatheringNode) {
      const nodeId = `${sq.id}:${item.kind}:${item.x},${item.z}`;
      prop.userData.nodeId = nodeId;
      prop.userData.squareId = sq.id;
      prop.userData.localX = item.x;
      prop.userData.localZ = item.z;
      prop.userData.worldX = sq.centerX + item.x;
      prop.userData.worldZ = sq.centerZ + item.z;
      if (prop.userData.hitbox) {
        prop.userData.hitbox.userData.nodeId = nodeId;
        prop.userData.hitbox.userData.squareId = sq.id;
        prop.userData.hitbox.userData.worldX = sq.centerX + item.x;
        prop.userData.hitbox.userData.worldZ = sq.centerZ + item.z;
      }
      if (prop.userData.gatherRing) prop.userData.gatherRing.userData.nodeId = nodeId;
    }
    group.add(prop);
  }

  // 6. Automatic cliff borders ONLY on edges with NO neighboring square
  for (const dir of ['north', 'south', 'east', 'west']) {
    if (!sq.neighbors[dir]) {
      const cliffs = buildCliffEdge(dir, sq.cliffColor, `${sq.id}:${dir}`, ctx.ownedMaterials);
      group.add(cliffs);
    }
  }

  return group;
}

export function createGameScene(container) {
  const worldData = getWorldData();

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color('#8ecae6');
  scene.background = skyColor;
  scene.fog = new THREE.Fog('#a2d5eb', 135, 395);

  const camera = new THREE.PerspectiveCamera(
    56,
    (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
    0.12,
    520,
  );
  camera.position.set(0, 10, 16);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  let contextLost = false;
  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
    onResize();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

  // Bright crisp daylight RPG lighting
  const hemi = new THREE.HemisphereLight('#d6f1ff', '#5c7252', 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff6dc', 1.48);
  sun.position.set(42, 68, 34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const shadowHalf = 62;
  sun.shadow.camera.left = -shadowHalf;
  sun.shadow.camera.right = shadowHalf;
  sun.shadow.camera.top = shadowHalf;
  sun.shadow.camera.bottom = -shadowHalf;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 190;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  // Subtle distant ground skirt beneath outer cliffs so horizon blends smoothly into fog
  const { bounds } = worldData;
  const spanX = bounds.maxX - bounds.minX;
  const spanZ = bounds.maxZ - bounds.minZ;
  const midX = (bounds.minX + bounds.maxX) * 0.5;
  const midZ = (bounds.minZ + bounds.maxZ) * 0.5;

  const skirtMat = flatMat('#4a6650', { roughness: 1 });
  const skirt = new THREE.Mesh(
    new THREE.PlaneGeometry(spanX + 520, spanZ + 520),
    skirtMat,
  );
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.set(midX, -0.35, midZ);
  scene.add(skirt);

  // Build every registered map square inside its own THREE.Group
  const squaresRoot = new THREE.Group();
  squaresRoot.name = 'map_squares';
  const squareGroups = new Map();
  const buildCtx = {
    teamMats: new Map(),
    ownedMaterials: [skirtMat],
    animatedFlames: [],
    animatedEmbers: [],
    safeZoneRings: [],
    fishingSpots: [],
    gatheringNodes: [],
  };

  for (const sq of worldData.squares) {
    const sqGroup = buildSquareGroup(sq, buildCtx);
    squaresRoot.add(sqGroup);
    squareGroups.set(sq.id, sqGroup);
  }
  scene.add(squaresRoot);

  // Soft low-poly drifting sky clouds spanning the active world bounding box
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    flatShading: true,
    roughness: 0.98,
    metalness: 0,
  });
  buildCtx.ownedMaterials.push(cloudMat);
  const cloudRng = createRng(WORLD.SEED + 991);
  const clouds = [];
  const cloudCount = Math.max(12, Math.min(36, worldData.squares.length * 6));
  const cloudMinX = bounds.minX - 120;
  const cloudMaxX = bounds.maxX + 120;

  for (let i = 0; i < cloudCount; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + Math.floor(cloudRng() * 2);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2 + cloudRng() * 3.5, 0), cloudMat);
      m.position.set((p - 1.2) * 4.8, (cloudRng() - 0.5) * 1.6, (cloudRng() - 0.5) * 2.8);
      m.scale.set(1.3, 0.52, 0.95);
      cg.add(m);
    }
    const cx = cloudMinX + cloudRng() * (cloudMaxX - cloudMinX);
    const cy = 44 + cloudRng() * 22;
    const cz = bounds.minZ - 70 + cloudRng() * (spanZ + 140);
    cg.position.set(cx, cy, cz);
    cloudsGroup.add(cg);
    clouds.push({ group: cg, speed: 1.2 + cloudRng() * 1.4 });
  }
  scene.add(cloudsGroup);

  // Dynamic entity & VFX container groups
  const playersGroup = new THREE.Group();
  const monstersGroup = new THREE.Group();
  const vfxGroup = new THREE.Group();
  scene.add(playersGroup, monstersGroup, vfxGroup);

  // Selection ground ring shown beneath the currently targeted monster or player
  const targetRingMat = new THREE.MeshBasicMaterial({
    color: '#ff5c5c',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.08, 28), targetRingMat);
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.y = 0.052;
  targetRing.visible = false;
  scene.add(targetRing);

  // Subtle 120° rear-arc flank indicator for melee DPS positioning behind a hostile target
  const rearArcMat = new THREE.MeshBasicMaterial({
    color: '#ffe066',
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rearArcGeo = new THREE.RingGeometry(
    1.14,
    1.36,
    18,
    1,
    -Math.PI / 2 - Math.PI / 3,
    (Math.PI * 2) / 3,
  );
  const rearArcMesh = new THREE.Mesh(rearArcGeo, rearArcMat);
  rearArcMesh.rotation.x = -Math.PI / 2;
  const rearArcPivot = new THREE.Group();
  rearArcPivot.position.y = 0.056;
  rearArcPivot.visible = false;
  rearArcPivot.add(rearArcMesh);
  scene.add(rearArcPivot);

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  let distanceCullingEnabled = false;
  const SQUARE_CULL_DIST = WORLD.SQUARE_SIZE * 2.6; // > 420u edge gap (fog vanishes at 395u)

  function updateEnvironment(timeSec, dt, focusX = 0, focusZ = 0) {
    if (distanceCullingEnabled) {
      for (const sq of worldData.squares) {
        const grp = squareGroups.get(sq.id);
        if (!grp) continue;
        grp.visible =
          Math.abs(sq.centerX - focusX) <= SQUARE_CULL_DIST &&
          Math.abs(sq.centerZ - focusZ) <= SQUARE_CULL_DIST;
      }
    }

    // Flicker campfires & braziers gently
    for (const fl of buildCtx.animatedFlames) {
      const f = Math.sin(timeSec * 11.5 + fl.seed) * 0.14 + Math.cos(timeSec * 7.3 + fl.seed) * 0.08;
      fl.outer.scale.y = 1.15 + f;
      fl.outer.rotation.y = timeSec * 1.8 + fl.seed;
      fl.inner.scale.y = 0.72 - f * 0.6;
    }

    // Pulse glowing ember pit cores
    for (const em of buildCtx.animatedEmbers) {
      const s = 0.94 + Math.sin(timeSec * 3.1 + em.seed) * 0.08;
      em.mesh.scale.setScalar(s);
    }

    // Soft breathing opacity on team safe-zone boundary rings
    for (const sr of buildCtx.safeZoneRings) {
      sr.mat.opacity = 0.25 + Math.sin(timeSec * 2.1 + sr.phase) * 0.07;
    }

    // Pulse fishing spot rings faint blue 2s
    for (const fs of buildCtx.fishingSpots) {
      const pulse = 0.5 + Math.sin(timeSec * 3.14 + fs.phase) * 0.5; // 2s period
      fs.outer.material.opacity = 0.22 + pulse * 0.18;
      fs.inner.material.opacity = 0.12 + pulse * 0.12;
      const s = 1.0 + Math.sin(timeSec * 3.14 + fs.phase) * 0.045;
      fs.outer.scale.setScalar(s);
      fs.inner.scale.setScalar(1.0 + Math.sin(timeSec * 3.14 + fs.phase + 0.6) * 0.03);
    }

    // Drift clouds gently east
    for (const c of clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > cloudMaxX) {
        c.group.position.x = cloudMinX;
      }
    }

    if (targetRing.visible) {
      targetRing.rotation.z = timeSec * 1.1;
      targetRingMat.opacity = 0.68 + Math.sin(timeSec * 5.0) * 0.18;
    }

    // Recenter sun shadow frustum snapped to texels to avoid shadow shimmer across squares
    const texelSize = (shadowHalf * 2) / 2048;
    const snapX = Math.round(focusX / texelSize) * texelSize;
    const snapZ = Math.round(focusZ / texelSize) * texelSize;
    sun.target.position.set(snapX, 0, snapZ);
    sun.position.set(snapX + 42, 68, snapZ + 34);
  }

  function setTargetRing(visible, x = 0, z = 0, radius = 1.0, colorHex = '#ff5c5c', rearArc = null) {
    targetRing.visible = Boolean(visible);
    if (visible) {
      targetRing.position.set(x, 0.052, z);
      targetRing.scale.setScalar(radius);
      targetRingMat.color.set(colorHex);
      if (rearArc && rearArc.visible) {
        rearArcPivot.visible = true;
        rearArcPivot.position.set(x, 0.056, z);
        rearArcPivot.scale.setScalar(radius);
        rearArcPivot.rotation.y = rearArc.yaw || 0;
        rearArcMat.color.set(rearArc.active ? '#5ee68a' : '#ffe066');
        rearArcMat.opacity = rearArc.active ? 0.85 : 0.34;
      } else {
        rearArcPivot.visible = false;
      }
    } else {
      rearArcPivot.visible = false;
    }
  }

  /** Helper hook ready for chunk streaming/culling later as the map grows. */
  function setSquareVisible(squareId, visible) {
    const grp = squareGroups.get(squareId);
    if (grp) grp.visible = Boolean(visible);
  }

  function setDistanceCulling(enabled) {
    distanceCullingEnabled = Boolean(enabled);
  }

  return {
    scene,
    camera,
    renderer,
    playersGroup,
    monstersGroup,
    vfxGroup,
    squaresRoot,
    squareGroups,
    scenery: worldData, // kept alias for compatibility
    worldData,
    gatheringNodes: buildCtx.gatheringNodes,
    fishingSpots: buildCtx.fishingSpots,
    setSquareVisible,
    setDistanceCulling,
    setTargetRing,
    updateEnvironment,
    isContextLost() {
      return contextLost;
    },
    dispose() {
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored, false);
      targetRingMat.dispose();
      rearArcGeo.dispose();
      rearArcMat.dispose();
      for (const m of buildCtx.ownedMaterials) m.dispose();
      for (const m of buildCtx.teamMats.values()) m.dispose();
      renderer.dispose();
    },
  };
}
