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
import { createRandomAppearance, getRacesForTeam, OUTFIT_COLORS, TEAMS, WORLD } from '../shared/constants.js';
import { createRng, getGroundHeight, getGroundNormal, getWorldData, hashString } from '../shared/world.js';
import { animateCharacterMesh, createCharacterMesh } from './character.js';
import { getLakeBasins, TERRAIN_CFG } from '../shared/terrain.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.9,
    metalness: opts.metalness ?? 0.02,
    ...opts,
  });
}

// ── Water shader helper — depth gradient, foam edge, ripple displacement ──
function createWaterShader(deepHex, shallowHex, foamHex, isMire) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      deepColor: { value: new THREE.Color(deepHex) },
      shallowColor: { value: new THREE.Color(shallowHex) },
      foamColor: { value: new THREE.Color(foamHex) },
      isMire: { value: isMire ? 1 : 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vDist;
      uniform float time;
      void main(){
        vUv = uv;
        // distance from center (0 center, 1 edge for CircleGeometry uv)
        vec2 c = uv - vec2(0.5);
        vDist = length(c) * 2.0;
        vec3 pos = position;
        // subtle radial ripples
        float ripple = sin(vDist * 11.0 - time * 2.3) * 0.07 * (1.0 - vDist * 0.5);
        ripple += sin(vDist * 6.0 + time * 1.1 + uv.x*4.0) * 0.045;
        pos.z += ripple;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vDist;
      uniform vec3 deepColor;
      uniform vec3 shallowColor;
      uniform vec3 foamColor;
      uniform float time;
      uniform float isMire;
      void main(){
        float d = clamp(vDist, 0.0, 1.0);
        // depth gradient: deep center -> shallow edge
        float depthT = smoothstep(0.0, 0.92, d);
        // add slight center variation for depth illusion
        float centerDark = (1.0 - d) * 0.18;
        vec3 base = mix(deepColor - vec3(centerDark*0.3), shallowColor, depthT);
        // swamp algae variation
        if(isMire > 0.5){
          float algae = sin(vUv.x*8.0 + time*0.4) * sin(vUv.y*7.0 - time*0.5) * 0.08;
          base += vec3(algae*0.4, algae*0.6, -algae*0.2);
        }
        // foam ring at shore edge + animated sparkle
        float foamEdge = smoothstep(0.74, 0.985, d);
        float foamFlicker = sin(time*1.9 + vUv.x*12.0) * 0.5 + 0.5;
        float foam = foamEdge * (0.72 + foamFlicker*0.18);
        base = mix(base, foamColor, foam * 0.55);
        // traveling ripple highlight
        float wave = sin(d*14.0 - time*2.8) * 0.5 + 0.5;
        wave = pow(wave, 3.0) * 0.08 * (1.0 - foamEdge*0.7);
        base += vec3(wave);
        gl_FragColor = vec4(base, 0.94);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  return mat;
}

// Cache world-space lake infos for ground sandy shore + path trim
let cachedLakeInfos = null;
function getAllLakeInfos() {
  try {
    if (cachedLakeInfos) return cachedLakeInfos;
    // Prefer terrain basins if baked
    try {
      const basins = getLakeBasins();
      if (basins && basins.length) {
        cachedLakeInfos = basins.map(b=>({ worldX: b.worldX, worldZ: b.worldZ, radius: b.waterRadius, kind: b.kind }));
        return cachedLakeInfos;
      }
    } catch(e){}
    // Fallback scan worldData
    const wd = getWorldData();
    const arr=[];
    if (!wd || !wd.squares) return [];
    for(const sq of wd.squares){
      const cx = (sq.grid?.col ?? sq.col)*200, cz=(sq.grid?.row ?? sq.row)*200;
      for(const it of (sq.scenery?.exact||[])){
        if((it.kind==='pond'||it.kind==='murky_pool')&&Number.isFinite(it.x)){
          arr.push({ worldX: cx+it.x, worldZ: cz+it.z, radius: it.radius||10, kind: it.kind });
        }
      }
    }
    cachedLakeInfos = arr;
    return arr;
  } catch(e) {
    console.warn('[scene] getAllLakeInfos failed', e);
    return [];
  }
}

// ── Wind & Atmosphere Helpers (cheap sine-wave foliage sway) ──
// Reusable wind direction vector; gust varies slowly over ~25s
const WIND = { dirX: 0.82, dirZ: 0.44, strength: 1.0 };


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
  // Wild Zones
  wagonBase: new THREE.BoxGeometry(2.4, 0.55, 1.4),
  wagonWheel: new THREE.CylinderGeometry(0.42, 0.42, 0.18, 8),
  signPost: new THREE.BoxGeometry(0.12, 1.6, 0.08),
  signBoard: new THREE.BoxGeometry(1.1, 0.55, 0.08),
  herbStem: new THREE.CylinderGeometry(0.03, 0.04, 0.42, 5),
  herbBloom: new THREE.DodecahedronGeometry(0.16, 0),
  runeSlab: new THREE.BoxGeometry(1.6, 0.25, 1.0),
  tentCanvas: new THREE.ConeGeometry(1.45, 1.4, 6),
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
  // Camp life
  anvilBlock: new THREE.BoxGeometry(0.6, 0.35, 0.38),
  dustPuff: new THREE.SphereGeometry(0.18, 6, 6),
  rippleRing: new THREE.RingGeometry(0.45, 0.62, 16),
  sparkle: new THREE.OctahedronGeometry(0.08, 0),
  telegraphRing: new THREE.RingGeometry(0.85, 1.05, 28),
  anvilHorn: new THREE.ConeGeometry(0.14, 0.32, 4),
  cookingPot: new THREE.CylinderGeometry(0.42, 0.36, 0.5, 10),
  potTripod: new THREE.CylinderGeometry(0.04, 0.04, 1.2, 4),
  dummyPost: new THREE.CylinderGeometry(0.07, 0.08, 1.75, 6),
  dummySack: new THREE.CylinderGeometry(0.28, 0.32, 0.55, 8),
  dummyHead: new THREE.SphereGeometry(0.22, 8, 6),
  guardBody: new THREE.BoxGeometry(0.42, 0.62, 0.28),
  guardHead: new THREE.BoxGeometry(0.32, 0.32, 0.32),
  guardHelm: new THREE.ConeGeometry(0.18, 0.28, 6),
  hammerHead: new THREE.BoxGeometry(0.22, 0.14, 0.18),
  hammerHandle: new THREE.CylinderGeometry(0.04, 0.04, 0.55, 5),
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
  // Upgraded water shaders — depth gradient + foam + ripples (with flat fallback if shader fails)
  waterShaderPond: (()=>{ try{ return createWaterShader('#1a7fb5', '#3fa7d6', '#e8f4ff', false); }catch(e){ console.warn('waterShaderPond fallback',e); return flatMat('#3fa7d6', { roughness: 0.25, metalness: 0.1 }); }})(),
  waterShaderMire: (()=>{ try{ return createWaterShader('#2a4a2e', '#3d5739', '#6b7a4a', true); }catch(e){ console.warn('waterShaderMire fallback',e); return flatMat('#3d5739', { roughness: 0.4, metalness: 0.05 }); }})(),
  lilyPad: flatMat('#2d7a3a', { roughness: 0.95 }),
  lilyFlower: flatMat('#f0a8c8', { roughness: 0.92 }),
  waterPond: flatMat('#3fa7d6', { roughness: 0.25, metalness: 0.1 }),
  sandRim: flatMat('#d4c08d', { roughness: 0.95 }),
  waterMire: flatMat('#3d5739', { roughness: 0.4, metalness: 0.05 }),
  mudRim: flatMat('#3b3326', { roughness: 0.98 }),
  sandShoreInner: flatMat('#e8d4a0', { roughness: 0.96 }),
  sandShoreOuter: flatMat('#c9b78a', { roughness: 0.97 }),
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
  // Wild Zones
  wagonWood: flatMat('#6b4a2e', { roughness: 0.96 }),
  wagonCloth: flatMat('#c2b08a', { roughness: 0.98 }),
  signWood: flatMat('#7a5a36', { roughness: 0.94 }),
  signGlow: new THREE.MeshStandardMaterial({ color: '#ff6b2b', emissive: '#ff3b1f', emissiveIntensity: 0.85, flatShading: true }),
  herbSun: new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.65, flatShading: true }),
  herbMoon: new THREE.MeshStandardMaterial({ color: '#a5b4fc', emissive: '#818cf8', emissiveIntensity: 0.65, flatShading: true }),
  herbEmber: new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#ff6b2b', emissiveIntensity: 0.7, flatShading: true }),
  glimmerMat: new THREE.MeshStandardMaterial({ color: '#5eead4', emissive: '#2dd4bf', emissiveIntensity: 0.9, flatShading: true }),
  runeGlow: new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 0.85, flatShading: true }),
  wildTentCanvas: flatMat('#5e4a35', { roughness: 0.97 }),
  wildBonfireStone: flatMat('#4a4a4a', { roughness: 0.95 }),
  fishingRod: flatMat('#8b5a2b', { roughness: 0.85 }),
  fishingLine: new THREE.LineBasicMaterial({ color: '#f1f5f9', transparent: true, opacity: 0.9 }),
  fishingFloat: flatMat('#3b82f6', { roughness: 0.4 }),
  fishingRipple: new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
  anvilSteel: flatMat('#8a9199', { roughness: 0.42, metalness: 0.6 }),
  anvilDark: flatMat('#4a4f56', { roughness: 0.55, metalness: 0.35 }),
  potIron: flatMat('#3a3434', { roughness: 0.5, metalness: 0.5 }),
  potStew: flatMat('#6b4a2a', { roughness: 0.9 }),
  dustMat: new THREE.MeshBasicMaterial({ color: '#d8c7a0', transparent: true, opacity: 0.0, depthWrite: false }),
  rippleMat: new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
  sparkleMat: new THREE.MeshBasicMaterial({ color: '#ffe9a6', transparent: true, opacity: 0.9, depthWrite: false }),
  telegraphRed: new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }),
  telegraphAmber: new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }),
  rimGlow: new THREE.MeshStandardMaterial({ color: '#88ffaa', emissive: '#22ff66', emissiveIntensity: 0.65, transparent: true, opacity: 0.9 }),
  blobShadowMat: new THREE.MeshBasicMaterial({ color: '#0a0f14', transparent: true, opacity: 0.22, depthWrite: false }),
  dummyCloth: flatMat('#c2a878', { roughness: 0.95 }),
  dummyStraw: flatMat('#d9c08a', { roughness: 0.98 }),
  guardTabard: flatMat('#3a5ba8', { roughness: 0.85 }),
  guardTabardRough: flatMat('#7a2a2a', { roughness: 0.88 }),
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
    g.userData.swayPhase = item.x * 0.31 + item.z * 0.19;
    g.userData.swayAmp = 0.08 + Math.random()*0.05;
    if (ctx && ctx.swayingFoliage) ctx.swayingFoliage.push(g);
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
    g.userData.swayPhase = item.x*0.22+item.z*0.33;
    g.userData.swayAmp = 0.09;
    if (ctx && ctx.swayingFoliage) ctx.swayingFoliage.push(g);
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
    // Torch point light — warm, flickers, day/night controlled
    const torchLight = new THREE.PointLight('#ff8c2a', 0, 18, 1.8);
    torchLight.position.set(0, 0.9, 0);
    torchLight.userData = { baseIntensity: 2.4, phase: item.x*0.7+item.z, kind: 'campfire' };
    g.add(torchLight);
    if (ctx && ctx.torchLights) ctx.torchLights.push(torchLight);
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
    const bLight = new THREE.PointLight('#ff5a18', 0, 14, 2.0);
    bLight.position.set(0, 1.55, 0);
    bLight.userData = { baseIntensity: 1.8, phase: item.x*1.1+item.z*0.9, kind: 'brazier' };
    g.add(bLight);
    if (ctx && ctx.torchLights) ctx.torchLights.push(bLight);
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
    const segs = 24;
    const isPond = kind === 'pond';
    // Sandy shore rim with vertex-color gradient (inner sand -> outer damp sand/grass blend)
    const rimGeo = new THREE.CircleGeometry(r * 1.18, segs);
    // tint rim verts by radius for sandy shore
    {
      const pos = rimGeo.attributes.position;
      const cols = [];
      const innerC = new THREE.Color(isPond ? '#e8d4a0' : '#5a4e3a');
      const outerC = new THREE.Color(isPond ? '#c9b78a' : '#3b3326');
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i), y=pos.getY(i);
        const d=Math.hypot(x,y);
        const t=Math.min(1, d/(r*1.18));
        // inner 0-0.72 sand, outer blends to mud/grass
        const mixT = t < 0.62 ? 0 : (t-0.62)/0.42;
        const c = innerC.clone().lerp(outerC, mixT);
        cols.push(c.r,c.g,c.b);
      }
      rimGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols,3));
    }
    const rimMat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.96, flatShading:true });
    ctx.ownedMaterials.push(rimMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.035;
    rim.receiveShadow = true;
    g.add(rim);

    // Water plane with depth shader (clone per instance so uniform time can vary slightly if needed)
    const baseWaterMat = isPond ? MAT.waterShaderPond : MAT.waterShaderMire;
    const waterMat = baseWaterMat.clone();
    waterMat.uniforms = {
      time: { value: 0 },
      deepColor: { value: baseWaterMat.uniforms.deepColor.value.clone() },
      shallowColor: { value: baseWaterMat.uniforms.shallowColor.value.clone() },
      foamColor: { value: baseWaterMat.uniforms.foamColor.value.clone() },
      isMire: { value: baseWaterMat.uniforms.isMire.value },
    };
    ctx.ownedMaterials.push(waterMat);
    const waterGeo = new THREE.CircleGeometry(r, 28);
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.08;
    water.receiveShadow = false;
    g.add(water);
    if (ctx && ctx.animatedWater) ctx.animatedWater.push({ mesh: water, kind, phase: item.x*0.07+item.z*0.05, baseY: 0.08, mat: waterMat });

    // Shore dressing — boulders, reeds clusters, lily pads (deterministic seed from item)
    const lkSeed = Math.abs((Math.sin(item.x*12.9898 + item.z*78.233) * 43758.5453) % 1);
    const rngLake = createRng(Math.floor(lkSeed*99999) + 1337);
    // Boulders / shore rocks ring
    const boulderCount = Math.max(5, Math.round(r*0.55));
    for(let i=0;i<boulderCount;i++){
      const a = (i / boulderCount)*Math.PI*2 + rngLake()*0.4;
      const rad = r*1.02 + rngLake()*0.9;
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + rngLake()*0.38, 0), isPond ? MAT.boulder : MAT.mossRock);
      b.position.set(Math.cos(a)*rad, 0.18, Math.sin(a)*rad);
      b.scale.set(1.0, 0.6+rngLake()*0.3, 0.9);
      b.rotation.set(rngLake()*0.3, rngLake()*6.28, rngLake()*0.2);
      b.castShadow = true;
      g.add(b);
    }
    // Lily pads (pond only)
    if (isPond) {
      const lilyCount = Math.max(3, Math.round(r*0.4));
      for(let i=0;i<lilyCount;i++){
        const a = (i/lilyCount)*Math.PI*2 + 0.6 + rngLake()*0.5;
        const rad = r*0.28 + rngLake()*r*0.42;
        const pad = new THREE.Mesh(new THREE.CircleGeometry(0.38 + rngLake()*0.22, 7), MAT.lilyPad);
        pad.rotation.x = -Math.PI/2;
        pad.rotation.z = rngLake()*6.28;
        // small notch for lily shape
        pad.position.set(Math.cos(a)*rad, 0.09, Math.sin(a)*rad);
        g.add(pad);
        if (rngLake() > 0.55) {
          const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12,0), MAT.lilyFlower);
          fl.position.set(Math.cos(a)*rad + (rngLake()-0.5)*0.15, 0.13, Math.sin(a)*rad + (rngLake()-0.5)*0.15);
          fl.scale.set(1,0.55,1);
          g.add(fl);
        }
        // micro bob animation
        if (ctx && ctx.floatingProps) ctx.floatingProps.push({ mesh: pad, baseY: 0.09, phase: rngLake()*6.28, amp: 0.025 });
      }
    } else {
      // murky: algae patches
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.5;
        const pad = new THREE.Mesh(new THREE.CircleGeometry(0.65 + (i % 2) * 0.35, 6), MAT.swampMoss);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(Math.cos(a) * r * 0.48, 0.09, Math.sin(a) * r * 0.48);
        g.add(pad);
      }
    }
    // Reeds tuft ring (slightly sparser — main reeds are scatter ringAround but add a few hand-placed)
    for(let i=0;i<4;i++){
      const a=(i/4)*Math.PI*2 + rngLake()*0.6;
      const rad=r*1.08;
      const reeds = new THREE.Group();
      for(let k=0;k<5;k++){
        const stalk=new THREE.Mesh(GEO.reedStalk, MAT.stem);
        const ang=(k/5)*0.9 -0.45 + a;
        stalk.position.set(Math.cos(ang)*0.07, 0.7, Math.sin(ang)*0.07);
        stalk.rotation.z=(Math.random()-0.5)*0.18;
        reeds.add(stalk);
        const tip=new THREE.Mesh(GEO.reedTip, MAT.reedTip);
        tip.position.set(stalk.position.x, 1.45, stalk.position.z);
        reeds.add(tip);
      }
      reeds.position.set(Math.cos(a)*rad, 0.12, Math.sin(a)*rad);
      g.add(reeds);
      if(ctx && ctx.swayingFoliage) ctx.swayingFoliage.push(reeds);
    }
    // Bubbling fishing hotspots — 1-2 per lake (animated rings + rising bubbles)
    const bubCount = r >= 14 ? 2 : 1;
    for(let b=0;b<bubCount;b++){
      const a = (b/bubCount)*Math.PI + rngLake()*0.8;
      const rad = r * (0.32 + rngLake()*0.28);
      const bubGroup = new THREE.Group();
      bubGroup.position.set(Math.cos(a)*rad, 0.095, Math.sin(a)*rad);
      bubGroup.name = `bubbles:${b}`;
      const bubRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 16), MAT.rippleMat.clone());
      bubRing.rotation.x = -Math.PI/2;
      bubRing.position.y = 0.01;
      bubRing.material.transparent = true;
      bubRing.material.opacity = 0.0;
      ctx.ownedMaterials.push(bubRing.material);
      bubGroup.add(bubRing);
      const bubRing2 = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.98, 16), MAT.rippleMat.clone());
      bubRing2.rotation.x = -Math.PI/2;
      bubRing2.position.y = 0.011;
      bubRing2.material.transparent = true;
      bubRing2.material.opacity = 0.0;
      ctx.ownedMaterials.push(bubRing2.material);
      bubGroup.add(bubRing2);
      // small foam puff core
      const puff = new THREE.Mesh(new THREE.CircleGeometry(0.28, 8), new THREE.MeshBasicMaterial({ color:'#dbeafe', transparent:true, opacity:0.55, side:THREE.DoubleSide }));
      puff.rotation.x = -Math.PI/2;
      puff.position.y = 0.012;
      ctx.ownedMaterials.push(puff.material);
      bubGroup.add(puff);
      // floating bubble spheres that rise
      for(let s=0;s<3;s++){
        const sph = new THREE.Mesh(new THREE.SphereGeometry(0.07 + rngLake()*0.05, 6,6), new THREE.MeshBasicMaterial({ color:'#c7f0ff', transparent:true, opacity:0.0 }));
        sph.position.set((rngLake()-0.5)*0.5, 0.12 + s*0.18, (rngLake()-0.5)*0.5);
        ctx.ownedMaterials.push(sph.material);
        bubGroup.add(sph);
      }
      g.add(bubGroup);
      // compute world pos for fishing hotspot detection
      const curSq = ctx._curSq;
      const lakeWorldX = curSq ? curSq.centerX + item.x : item.x;
      const lakeWorldZ = curSq ? curSq.centerZ + item.z : item.z;
      const bubWorldX = lakeWorldX + Math.cos(a)*rad;
      const bubWorldZ = lakeWorldZ + Math.sin(a)*rad;
      const entry = { group: bubGroup, rings:[bubRing,bubRing2], puff, basePhase: rngLake()*6.28, radius: r, worldX: bubWorldX, worldZ: bubWorldZ, lakeWorldX, lakeWorldZ };
      if(ctx && ctx.bubbleHotspots) ctx.bubbleHotspots.push(entry);
      else if(ctx){ ctx.bubbleHotspots = [entry]; }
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
    pad.position.y = 0.04;
    pad.receiveShadow = true;
    g.add(pad);

    if (kind === 'ruin_floor') {
      const inner = new THREE.Mesh(new THREE.RingGeometry(r * 0.62, r * 0.7, 8), MAT.ruinDark);
      inner.rotation.x = -Math.PI / 2;
      inner.position.y = 0.045;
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
    g.userData.swayPhase = item.x * 0.43 + item.z*0.27;
    g.userData.swayAmp = 0.12;
    if (ctx && ctx.swayingFoliage) ctx.swayingFoliage.push(g);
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

    g.userData.bobPhase = item.x*0.31+item.z*0.47;
    g.userData.baseY = 0;
    if (ctx && ctx.floatingProps) ctx.floatingProps.push({ group: g, phase: g.userData.bobPhase, kind: 'boat' });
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

    g.userData.bobPhase = item.x*0.22+item.z*0.18;
    if (ctx && ctx.floatingProps) ctx.floatingProps.push({ group: g, phase: g.userData.bobPhase, kind: 'barrel' });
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
    // Sparkle motes above harvestable canopy
    for(let si=0; si<2; si++){
      const sp = new THREE.Mesh(GEO.sparkle, MAT.sparkleMat.clone());
      sp.position.set((Math.random()-0.5)*0.6, trunkH+0.9+Math.random()*0.4, (Math.random()-0.5)*0.6);
      sp.userData = { phase: Math.random()*6.28, bobAmp: 0.15+Math.random()*0.1 };
      g.add(sp);
      if (ctx && ctx.sparkleNodes) ctx.sparkleNodes.push({ mesh: sp, phase: sp.userData.phase });
    }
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

  // ── Active Wild Zones — Harvestable glow herbs / glimmer ore / ancient rune ──
  if (kind === 'sunbloom_herb' || kind === 'mooncap_herb' || kind === 'ember_shroom') {
    const mat = kind==='sunbloom_herb' ? MAT.herbSun : kind==='mooncap_herb' ? MAT.herbMoon : MAT.herbEmber;
    const stem = new THREE.Mesh(GEO.herbStem, MAT.grassA);
    stem.position.y=0.21; stem.castShadow=true; g.add(stem);
    const bloom = new THREE.Mesh(GEO.herbBloom, mat);
    bloom.position.y=0.48; bloom.scale.set(1.1,0.9,1.1); bloom.castShadow=true; g.add(bloom);
    // Small point light aura
    const aura = new THREE.Mesh(new THREE.CircleGeometry(0.45, 12), new THREE.MeshBasicMaterial({ color: mat.color, transparent:true, opacity:0.18, side:THREE.DoubleSide, depthWrite:false }));
    aura.rotation.x=-Math.PI/2; aura.position.y=0.04; g.add(aura);
    g.userData.isGatheringNode=true; g.userData.gatherPuff=bloom;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55,0.75,16), MAT.gatherSelect);
    ring.rotation.x=-Math.PI/2; ring.position.y=0.04; ring.visible=false; g.add(ring); g.userData.gatherRing=ring;
    const hb=new THREE.Mesh(new THREE.CylinderGeometry(0.9,0.9,1.4,8), new THREE.MeshBasicMaterial({transparent:true, opacity:0, depthWrite:false})); hb.position.y=0.55; hb.userData.entityKind='gathering_node'; hb.userData.isGatheringHitbox=true; hb.userData.nodeKind=kind; g.userData.hitbox=hb; g.add(hb);
    if (ctx && Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g);
    g.userData.nodeKind=kind;
    // pulsate for glow
    if (ctx) { if (!ctx.animatedGlowHerbs) ctx.animatedGlowHerbs=[]; ctx.animatedGlowHerbs.push({ mesh: bloom, kind, phase: item.x*0.21+item.z*0.33 }); }
    g.scale.setScalar(scale); return g;
  }
  if (kind === 'glimmer_vein') {
    const rockMesh = new THREE.Mesh(GEO.rock, MAT.glimmerMat); rockMesh.position.y=0.55; rockMesh.scale.set(1.15,0.85,1.15); rockMesh.castShadow=true; g.add(rockMesh);
    const fleck=new THREE.Mesh(new THREE.SphereGeometry(0.2,6,6), MAT.glimmerMat); fleck.position.set(0.35,0.7,0.2); g.add(fleck);
    const ring=new THREE.Mesh(new THREE.RingGeometry(0.85,1.05,16), MAT.gatherSelect); ring.rotation.x=-Math.PI/2; ring.position.y=0.04; ring.visible=false; g.add(ring);
    const hb=new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.45,2.6,8), new THREE.MeshBasicMaterial({transparent:true, opacity:0, depthWrite:false})); hb.position.y=0.75; hb.userData.entityKind='gathering_node'; hb.userData.isGatheringHitbox=true; hb.userData.nodeKind=kind; g.userData.hitbox=hb; g.add(hb);
    g.userData.isGatheringNode=true; g.userData.gatherRing=ring; g.userData.gatherRock=rockMesh; if(ctx&&Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g); g.userData.nodeKind=kind; g.scale.setScalar(scale); return g;
  }
  if (kind === 'ancient_rune') {
    const slab=new THREE.Mesh(GEO.runeSlab, flatMat('#7a7265')); slab.position.y=0.14; slab.castShadow=true; slab.receiveShadow=true; g.add(slab);
    const rune=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.08,6), MAT.runeGlow); rune.position.y=0.32; rune.rotation.y=0.25; g.add(rune);
    const glow=new THREE.Mesh(new THREE.CircleGeometry(0.62,12), new THREE.MeshBasicMaterial({color: MAT.runeGlow.color, transparent:true, opacity:0.22, side:THREE.DoubleSide, depthWrite:false})); glow.rotation.x=-Math.PI/2; glow.position.y=0.31; g.add(glow);
    g.userData.isGatheringNode=true; g.userData.gatherPuff=rune;
    const ring=new THREE.Mesh(new THREE.RingGeometry(0.85,1.05,16), MAT.gatherSelect); ring.rotation.x=-Math.PI/2; ring.position.y=0.04; ring.visible=false; g.add(ring); g.userData.gatherRing=ring;
    const hb=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,1.8,8), new THREE.MeshBasicMaterial({transparent:true, opacity:0, depthWrite:false})); hb.position.y=0.65; hb.userData.entityKind='gathering_node'; hb.userData.isGatheringHitbox=true; hb.userData.nodeKind=kind; g.userData.hitbox=hb; g.add(hb);
    if(ctx&&Array.isArray(ctx.gatheringNodes)) ctx.gatheringNodes.push(g); g.userData.nodeKind=kind;
    if(ctx){ if(!ctx.animatedRunes) ctx.animatedRunes=[]; ctx.animatedRunes.push({ mesh:rune, phase: item.x*0.18+item.z*0.41 }); }
    g.scale.setScalar(scale); return g;
  }

  // ── Active Wild Zones — Environmental Storytelling ──
  if (kind === 'broken_wagon') {
    const base=new THREE.Mesh(GEO.wagonBase, MAT.wagonWood); base.position.y=0.45; base.rotation.y=0.2; base.castShadow=true; g.add(base);
    const cloth=new THREE.Mesh(new THREE.BoxGeometry(1.8,0.35,1.0), MAT.wagonCloth); cloth.position.set(0,0.72,0); cloth.castShadow=true; g.add(cloth);
    for (const sx of [-0.95,0.95]) for (const sz of [-0.45,0.45]) {
      const wheel=new THREE.Mesh(GEO.wagonWheel, MAT.wagonWood); wheel.position.set(sx*1.05,0.28,sz*0.55); wheel.rotation.z=Math.PI/2; wheel.rotation.y=(Math.random()-0.5)*0.3; wheel.castShadow=true; g.add(wheel);
    }
    // broken tilt
    g.rotation.z=-0.12; g.position.y=0.05;
    g.scale.setScalar(scale); return g;
  }
  if (kind === 'abandoned_campfire') {
    // cold ash ring, no flame
    for (let i=0;i<6;i++){ const a=(i/6)*Math.PI*2; const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(0.18,0), MAT.wildBonfireStone); stone.position.set(Math.cos(a)*0.5,0.12,Math.sin(a)*0.5); stone.scale.set(1,0.5,0.8); g.add(stone); }
    const ash=new THREE.Mesh(new THREE.CircleGeometry(0.42,10), flatMat('#2a2a2a')); ash.rotation.x=-Math.PI/2; ash.position.y=0.025; g.add(ash);
    const char=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.08,0.35,5), flatMat('#1a1a1a')); char.position.set(0.12,0.18,0.05); char.rotation.z=0.6; g.add(char);
    g.scale.setScalar(scale); return g;
  }
  if (kind === 'warning_sign') {
    const post=new THREE.Mesh(GEO.signPost, MAT.signWood); post.position.y=0.8; post.castShadow=true; g.add(post);
    const board=new THREE.Mesh(GEO.signBoard, MAT.signWood); board.position.set(0,1.15,0.08); board.castShadow=true; g.add(board);
    const skull=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.22,0.08), MAT.signGlow); skull.position.set(0,1.15,0.14); g.add(skull);
    // text plane placeholder — canvas not needed, just color
    g.scale.setScalar(scale); return g;
  }
  if (kind === 'bone_pile') {
    for(let i=0;i<4;i++){ const b=new THREE.Mesh(new THREE.CapsuleGeometry(0.07,0.28,4,6), flatMat('#d8d3c2')); b.position.set((Math.random()-0.5)*0.6,0.12,(Math.random()-0.5)*0.6); b.rotation.set(Math.random()*Math.PI,Math.random()*Math.PI,0); g.add(b); }
    g.scale.setScalar(scale); return g;
  }
  if (kind === 'wild_tent') {
    const canvas=new THREE.Mesh(GEO.tentCanvas, MAT.wildTentCanvas); canvas.position.y=0.7; canvas.castShadow=true; g.add(canvas);
    const base=new THREE.Mesh(new THREE.CircleGeometry(1.25,6), flatMat('#4a3d2a')); base.rotation.x=-Math.PI/2; base.position.y=0.03; g.add(base);
    g.scale.setScalar(scale); return g;
  }
  if (kind === 'wild_bonfire') {
    for(let i=0;i<5;i++){ const a=(i/5)*Math.PI*2; const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(0.22,0), MAT.wildBonfireStone); stone.position.set(Math.cos(a)*0.62,0.14,Math.sin(a)*0.62); stone.scale.set(1,0.6,0.9); g.add(stone); }
    const flame=new THREE.Mesh(new THREE.ConeGeometry(0.32,0.62,5), MAT.flameWarm); flame.position.y=0.48; g.add(flame);
    const core=new THREE.Mesh(new THREE.ConeGeometry(0.18,0.38,5), MAT.flameCore); core.position.y=0.42; g.add(core);
    g.scale.setScalar(scale); return g;
  }

  // --- Camp life props ---
  if (kind === 'anvil') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.34, 0.65), MAT.woodDark);
    base.position.y = 0.17;
    base.castShadow = true;
    g.add(base);
    const anvil = new THREE.Mesh(GEO.anvilBlock, MAT.anvilSteel);
    anvil.position.set(0, 0.52, 0);
    anvil.castShadow = true;
    g.add(anvil);
    const horn = new THREE.Mesh(GEO.anvilHorn, MAT.anvilDark);
    horn.position.set(0.36, 0.52, 0);
    horn.rotation.z = Math.PI / 2;
    g.add(horn);
    const horn2 = new THREE.Mesh(GEO.anvilHorn, MAT.anvilDark);
    horn2.position.set(-0.32, 0.52, 0);
    horn2.rotation.z = -Math.PI / 2;
    horn2.scale.set(0.85, 0.85, 0.85);
    g.add(horn2);
    g.scale.setScalar(scale);
    return g;
  }
  if (kind === 'cooking_pot') {
    // tripod + pot over small fire stones
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(GEO.potTripod, MAT.barkDark);
      leg.position.set(Math.cos(a) * 0.42, 0.6, Math.sin(a) * 0.42);
      leg.rotation.z = Math.cos(a) * 0.18;
      leg.rotation.x = Math.sin(a) * 0.18;
      leg.castShadow = true;
      g.add(leg);
    }
    const pot = new THREE.Mesh(GEO.cookingPot, MAT.potIron);
    pot.position.y = 0.68;
    pot.castShadow = true;
    g.add(pot);
    const stew = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.08, 8), MAT.potStew);
    stew.position.y = 0.88;
    g.add(stew);
    // small stones ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), MAT.rock);
      st.position.set(Math.cos(a) * 0.58, 0.1, Math.sin(a) * 0.58);
      st.scale.set(1, 0.6, 0.9);
      g.add(st);
    }
    if (ctx) {
      if (!ctx.cookingPots) ctx.cookingPots = [];
      ctx.cookingPots.push({ group: g, phase: item.x * 0.4 + item.z * 0.7 });
    }
    g.scale.setScalar(scale);
    return g;
  }
  if (kind === 'training_dummy') {
    const post = new THREE.Mesh(GEO.dummyPost, MAT.barkDark);
    post.position.y = 0.88;
    post.castShadow = true;
    g.add(post);
    const sack = new THREE.Mesh(GEO.dummySack, MAT.dummyCloth);
    sack.position.set(0, 1.22, 0);
    sack.castShadow = true;
    g.add(sack);
    const head = new THREE.Mesh(GEO.dummyHead, MAT.dummyStraw);
    head.position.set(0, 1.58, 0);
    head.castShadow = true;
    g.add(head);
    g.scale.setScalar(scale);
    return g;
  }

  return g;
}

/**
 * Build a calm water plane beyond an outer edge where no square exists.
 * Replaces the old floating-rock cliff walls with a clean ocean/horizon.
 */
function buildWaterEdge(dir, ownedMaterials) {
  const half = WORLD.SQUARE_HALF;
  const group = new THREE.Group();
  const waterDepth = 420; // How far water extends past the border
  const span = WORLD.SQUARE_SIZE + waterDepth * 0.25;

  const waterMat = new THREE.MeshStandardMaterial({
    color: '#1f6fb5',
    roughness: 0.42,
    metalness: 0.08,
    transparent: true,
    opacity: 0.96,
  });
  // Slightly darker deep water beyond the shore
  const deepMat = new THREE.MeshStandardMaterial({
    color: '#144a7a',
    roughness: 0.45,
    metalness: 0.12,
    transparent: true,
    opacity: 1,
  });
  ownedMaterials.push(waterMat, deepMat);

  const waterY = -14.5; // Just below beach dip (-14.8) — below camp valleys (-14) so camps stay dry
  const shoreW = WORLD.SQUARE_SIZE;
  const shoreD = 36;

  // Shore strip hugging the border (lighter, shallow water / wet sand tint)
  const shoreGeo = new THREE.PlaneGeometry(shoreW + 22, shoreD);
  const shore = new THREE.Mesh(shoreGeo, waterMat);
  shore.rotation.x = -Math.PI / 2;

  // Vast ocean extending beyond
  const oceanGeo = new THREE.PlaneGeometry(span + waterDepth, waterDepth);
  const ocean = new THREE.Mesh(oceanGeo, deepMat);
  ocean.rotation.x = -Math.PI / 2;

  if (dir === 'north') {
    shore.position.set(0, waterY, -half - shoreD * 0.5 + 1);
    ocean.position.set(0, waterY - 0.18, -half - shoreD - waterDepth * 0.5);
  } else if (dir === 'south') {
    shore.position.set(0, waterY, half + shoreD * 0.5 - 1);
    ocean.position.set(0, waterY - 0.18, half + shoreD + waterDepth * 0.5);
  } else if (dir === 'west') {
    shore.rotation.z = Math.PI / 2;
    ocean.rotation.z = Math.PI / 2;
    // After rotation, swap axes for west/east — reuse same meshes rotated
    shore.geometry.dispose();
    shore.geometry = new THREE.PlaneGeometry(shoreD, shoreW + 22);
    ocean.geometry.dispose();
    ocean.geometry = new THREE.PlaneGeometry(waterDepth, span + waterDepth);
    shore.position.set(-half - shoreD * 0.5 + 1, waterY, 0);
    ocean.position.set(-half - shoreD - waterDepth * 0.5, waterY - 0.18, 0);
  } else {
    shore.geometry.dispose();
    shore.geometry = new THREE.PlaneGeometry(shoreD, shoreW + 22);
    ocean.geometry.dispose();
    ocean.geometry = new THREE.PlaneGeometry(waterDepth, span + waterDepth);
    shore.position.set(half + shoreD * 0.5 - 1, waterY, 0);
    ocean.position.set(half + shoreD + waterDepth * 0.5, waterY - 0.18, 0);
  }

  shore.receiveShadow = true;
  group.add(shore);
  group.add(ocean);
  return group;
}

/** Meadow Camp: Packed-dirt ground texture helper — large circular dirt pad under camp */
function buildPackedDirtPatch(sq, ctx) {
  const dirtInfo = sq.groundTexture || (sq.groundPatchColor ? { color: sq.groundPatchColor, center: { x: 0, z: 0 }, radius: 26 } : null);
  if (!dirtInfo) return null;
  const centerX = dirtInfo.center ? dirtInfo.center.x : 0;
  const centerZ = dirtInfo.center ? dirtInfo.center.z : 0;
  const radius = dirtInfo.radius || 26;
  const color = dirtInfo.color || sq.groundPatchColor || '#a0825a';
  const segs = 32;
  const avgH = getGroundHeight(sq.centerX + centerX, sq.centerZ + centerZ);
  const dirtMat = flatMat(color, { roughness: 0.98 });
  dirtMat.polygonOffset = true;
  dirtMat.polygonOffsetFactor = -2;
  dirtMat.polygonOffsetUnits = -2;
  ctx.ownedMaterials.push(dirtMat);
  // Outer packed-dirt disc deformed to terrain (now flattened inside camp radius, so level)
  const outerGeo = new THREE.CircleGeometry(radius, segs);
  const oPos = outerGeo.attributes.position;
  for (let i = 0; i < oPos.count; i++) {
    const lx = oPos.getX(i);
    const ly = oPos.getY(i);
    const wx = sq.centerX + centerX + lx;
    const wz = sq.centerZ + centerZ - ly;
    const h = getGroundHeight(wx, wz);
    oPos.setZ(i, h - avgH + 0.06);
  }
  oPos.needsUpdate = true;
  outerGeo.computeVertexNormals();
  const discGroup = new THREE.Group();
  discGroup.name = 'packed_dirt';
  const discMesh = new THREE.Mesh(outerGeo, dirtMat);
  discMesh.rotation.x = -Math.PI / 2;
  discMesh.position.set(centerX, avgH, centerZ);
  discMesh.receiveShadow = true;
  discGroup.add(discMesh);
  // Inner worn center with slightly darker dirt for variation — also terrain-conforming, offset slightly higher
  const innerMat = flatMat('#8a7155', { roughness: 0.97 });
  innerMat.polygonOffset = true;
  innerMat.polygonOffsetFactor = -2;
  innerMat.polygonOffsetUnits = -2;
  ctx.ownedMaterials.push(innerMat);
  const innerGeo = new THREE.CircleGeometry(radius * 0.62, 24);
  const iPos = innerGeo.attributes.position;
  for (let i = 0; i < iPos.count; i++) {
    const lx = iPos.getX(i);
    const ly = iPos.getY(i);
    const wx = sq.centerX + centerX + lx;
    const wz = sq.centerZ + centerZ - ly;
    const h = getGroundHeight(wx, wz);
    iPos.setZ(i, h - avgH + 0.07);
  }
  iPos.needsUpdate = true;
  innerGeo.computeVertexNormals();
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.rotation.x = -Math.PI / 2;
  inner.position.set(centerX, avgH, centerZ);
  inner.receiveShadow = true;
  discGroup.add(inner);
  return discGroup;
}

/** Build winding dirt path mesh — Catmull-Rom curve ribbon conforming to terrain (densely subdivided, polygonOffset to prevent clipping).
 *  Now trims segments that cross any lake (pond/murky_pool) so paths don't paint over water.
 */
function buildWindingDirtPath(pathDef, sq, ctx) {
  const pts = pathDef.points || [pathDef.from, pathDef.to];
  if (!pts || pts.length < 2) return null;
  const width = pathDef.width || 5;
  const color = pathDef.color || pathDef.pathColor || sq.pathColor || '#c9ad7c';
  const mat = flatMat(color, { roughness: 0.96 });
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -2;
  ctx.ownedMaterials.push(mat);

  const curvePts = pts.map(p => new THREE.Vector3(p.x, 0, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts);
  curve.tension = 0.35;
  const divisions = Math.max(80, pts.length * 16);
  const sampled = curve.getPoints(divisions);

  // Helper: is world point inside any lake water disc?
  const lakes = getAllLakeInfos();
  function insideLake(worldX, worldZ) {
    for(const lk of lakes){
      if (Math.hypot(worldX - lk.worldX, worldZ - lk.worldZ) < lk.radius + 1.2) return true;
    }
    return false;
  }

  // Split sampled centerline into segments that stay outside lakes
  const segments = [];
  let curSeg = [];
  for(let i=0;i<sampled.length;i++){
    const s = sampled[i];
    const wx = sq.centerX + s.x, wz = sq.centerZ + s.z;
    if (insideLake(wx, wz)) {
      if (curSeg.length >= 2) segments.push(curSeg);
      curSeg = [];
    } else {
      curSeg.push(s);
    }
  }
  if (curSeg.length >= 2) segments.push(curSeg);
  if (segments.length === 0) return null;
  // If only one segment and it's the whole line, render as before; else render group of ribbons
  if (segments.length === 1 && segments[0].length === sampled.length) {
    // fast path — single ribbon
    const seg = segments[0];
    const verts=[], indices=[], uvs=[];
    for(let i=0;i<seg.length;i++){
      const cur=seg[i];
      let tangent;
      if(i===0) tangent=seg[1].clone().sub(cur).normalize();
      else if(i===seg.length-1) tangent=cur.clone().sub(seg[i-1]).normalize();
      else tangent=seg[i+1].clone().sub(seg[i-1]).normalize();
      const perp=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
      const tAlong=i/(seg.length-1);
      const taper=tAlong<0.12?0.7+tAlong/0.12*0.3:tAlong>0.88?0.7+(1-tAlong)/0.12*0.3:1;
      const w=(width*0.5)*taper*(0.95+Math.sin(i*0.8)*0.04);
      const left=cur.clone().add(perp.clone().multiplyScalar(w));
      const right=cur.clone().add(perp.clone().multiplyScalar(-w));
      const lh=getGroundHeight(sq.centerX+left.x,sq.centerZ+left.z);
      const rh=getGroundHeight(sq.centerX+right.x,sq.centerZ+right.z);
      verts.push(left.x,lh+0.06,left.z); verts.push(right.x,rh+0.06,right.z);
      uvs.push(tAlong,0); uvs.push(tAlong,1);
    }
    for(let i=0;i<seg.length-1;i++){ const a=i*2,b=a+1,c=a+2,d=a+3; indices.push(a,c,b); indices.push(b,c,d); }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts,3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2));
    geo.setIndex(indices); geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo, mat); mesh.receiveShadow=true; mesh.name=`dirt_path:${pathDef.id||'winding'}`; return mesh;
  }
  // Multi-segment: combine into a Group with multiple meshes sharing mat
  const grp=new THREE.Group(); grp.name=`dirt_path:${pathDef.id||'winding'}`;
  for(const seg of segments){
    const verts=[], indices=[], uvs=[];
    for(let i=0;i<seg.length;i++){
      const cur=seg[i];
      let tangent;
      if(i===0) tangent=seg[1].clone().sub(cur).normalize();
      else if(i===seg.length-1) tangent=cur.clone().sub(seg[i-1]).normalize();
      else tangent=seg[i+1].clone().sub(seg[i-1]).normalize();
      const perp=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
      const tAlong=i/(seg.length-1);
      const taper=tAlong<0.12?0.7+tAlong/0.12*0.3:tAlong>0.88?0.7+(1-tAlong)/0.12*0.3:1;
      const w=(width*0.5)*taper*(0.95+Math.sin(i*0.8)*0.04);
      const left=cur.clone().add(perp.clone().multiplyScalar(w));
      const right=cur.clone().add(perp.clone().multiplyScalar(-w));
      const lh=getGroundHeight(sq.centerX+left.x,sq.centerZ+left.z);
      const rh=getGroundHeight(sq.centerX+right.x,sq.centerZ+right.z);
      verts.push(left.x,lh+0.06,left.z); verts.push(right.x,rh+0.06,right.z);
      uvs.push(tAlong,0); uvs.push(tAlong,1);
    }
    for(let i=0;i<seg.length-1;i++){ const a=i*2,b=a+1,c=a+2,d=a+3; indices.push(a,c,b); indices.push(b,c,d); }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts,3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2));
    geo.setIndex(indices); geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo, mat); mesh.receiveShadow=true; grp.add(mesh);
  }
  return grp;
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

  // 1. Ground plane — flat while elevation hotfix disabled, deformed when enabled
  const groundMat = flatMat(sq.groundColor, { roughness: 0.96 });
  ctx.ownedMaterials.push(groundMat);
  let groundGeo;
  if(WORLD.ELEVATION && WORLD.ELEVATION.enabled){
    const segs = TERRAIN_CFG.segs;
    const tmp = new THREE.PlaneGeometry(size, size, segs, segs);
    const pos = tmp.attributes.position;
    for(let i=0;i<pos.count;i++){
      const lx = pos.getX(i), lz = pos.getY(i);
      // Plane Y becomes -world Z after rotation.x=-PI/2, so sample with -lz
      // Use baked chunk heights (getGroundHeight delegates to shared/terrain.js)
      pos.setZ(i, getGroundHeight(sq.centerX + lx, sq.centerZ - lz));
    }
    const deformed = tmp.toNonIndexed();
    deformed.computeVertexNormals();
    const cols = [];
    const pA = deformed.attributes.position, nA = deformed.attributes.normal;
    const baseC = new THREE.Color(sq.groundColor);
    const cliffC = new THREE.Color('#3a444f');
    const sandC = new THREE.Color('#d8c8a0');
    const sandC2 = new THREE.Color('#c2b48f');
    // cache lakes for shore blending
    const _lk = getAllLakeInfos();
    for(let i=0;i<pA.count;i++){
      const ny = nA.getY(i);
      const slope = 1 - Math.max(0, ny);
      const t = Math.max(0, Math.min(1, (slope - 0.52)/0.35));
      let c = baseC.clone().lerp(cliffC, t*0.55);
      // Sandy shore vertex color: blend to sand near any lake edge
      if (_lk.length) {
        const wx = sq.centerX + pA.getX(i);
        // deformed vertex was rotated -PI/2, so original world Z = sq.centerZ - lz, but pA.getZ is world X? Actually after deformation pA is still in local plane space before rotation? Wait pA is nonIndexed PlaneGeometry verts with z=height; x=lx, y=-lz after? Simpler use pA x,z as lx, -lz mapping: worldX = sq.centerX + pA.getX(i), worldZ = sq.centerZ + pA.getY(i) ? Check: PlaneGeometry plane is XY; we set pos Z to height where X=lx, Y = lz (original). After toNonIndexed, pA.getX ~ lx, pA.getY ~ lz. So worldZ = sq.centerZ - pA.getY(i).
        // Use that approximation:
        const wz = sq.centerZ - pA.getY(i);
        // find nearest lake
        let best=Infinity, bestR=0;
        for(const lk of _lk){
          const d=Math.hypot(wx - lk.worldX, wz - lk.worldZ);
          if(d < best){ best=d; bestR=lk.radius; }
        }
        if (best < bestR + 9) {
          // feather 9u shore band outside water
          const inner = bestR + 0.6;
          const outer = bestR + 8.5;
          let sandT=0;
          if (best <= inner) sandT = 0.95;
          else if (best < outer) sandT = 0.95 * (1 - (best - inner)/(outer-inner));
          // dampen on steep slopes already handled, but blend
          const sandCol = sandT > 0.5 ? sandC : sandC.clone().lerp(sandC2, (sandT*2-1)*-1);
          c = c.clone().lerp(sandCol, sandT * 0.92);
        }
      }
      cols.push(c.r, c.g, c.b);
    }
    deformed.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    groundMat.vertexColors = true;
    tmp.dispose();
    groundGeo = deformed;
  } else {
    groundGeo = new THREE.PlaneGeometry(size, size);
  }
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Packed-dirt ground texture under Meadow Camp + winding dirt paths
  // Meadow Camp: large packed-dirt disc under camp plaza
  if (sq.id === 'meadow_camp' && (sq.groundTexture || sq.groundPatchColor)) {
    const dirt = buildPackedDirtPatch(sq, ctx);
    if (dirt) group.add(dirt);
  } else if (sq.groundPatchColor && sq.patches.length > 0) {
    // Fallback ground patches disabled on deformed terrain (would z-fight) — kept for flat terrain debug
    if (!(WORLD.ELEVATION && WORLD.ELEVATION.enabled)) {
      const patchMat = flatMat(sq.groundPatchColor, { roughness: 0.98 });
      ctx.ownedMaterials.push(patchMat);
      for (const p of sq.patches) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(p.r, 7), patchMat);
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = p.rot;
        const gy = getGroundHeight(sq.centerX + p.x, sq.centerZ + p.z);
        m.position.set(p.x, gy + 0.015, p.z);
        m.receiveShadow = true;
        group.add(m);
      }
    }
  }

  // 3. Winding dirt paths — connect camp ↔ dock pond ↔ stone ruins (Meadow Camp redesign)
  if (sq.dirtPaths && sq.dirtPaths.length > 0) {
    for (const dp of sq.dirtPaths) {
      const pathMesh = buildWindingDirtPath(dp, sq, ctx);
      if (pathMesh) group.add(pathMesh);
    }
  } else if (false && sq.paths.length > 0) {
    // Legacy cardinal paths disabled — will be redesigned later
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
    ctx.ownedMaterials.push(ringMat);

    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.55, r + 0.15, 64), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sq.safeZone.localX, getGroundHeight(sq.safeZone.worldX, sq.safeZone.worldZ) + 0.037, sq.safeZone.localZ);
    group.add(ring);

    ctx.safeZoneRings.push({ mat: ringMat, phase: sq.col * 1.1 + sq.row });
  }

  // 5. All exact & deterministically scattered scenery items — sit on deformed ground
  ctx._curSq = sq;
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

  // 6. Water borders on every outer edge (no neighbor) — clean ocean horizon
  for (const dir of ['north', 'south', 'east', 'west']) {
    if (!sq.neighbors[dir]) {
      group.add(buildWaterEdge(dir, ctx.ownedMaterials));
    }
  }

  return group;
}

export function createGameScene(container) {
  if(!container) throw new Error('createGameScene: missing container #game-root');
  const worldData = getWorldData();

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color('#8ecae6');
  scene.background = skyColor;
  scene.fog = new THREE.Fog('#a2d5eb', 135, 395);
  // ── Day/Night Cycle State (20-min loop: 6min dawn, 8min day, 4min dusk, 2min night) ──
  const DAY_NIGHT_DURATION = 1500; // 25 min in seconds
  let dayNightClock = 320; // start mid-morning
  const dayNightColors = {
    dawnSky: new THREE.Color('#ffb27a'),
    daySky: new THREE.Color('#8ecae6'),
    duskSky: new THREE.Color('#6a4a7a'),
    nightSky: new THREE.Color('#0e1a2e'),
    dawnFog: new THREE.Color('#f0c8a0'),
    dayFog: new THREE.Color('#a2d5eb'),
    duskFog: new THREE.Color('#6b4d6e'),
    nightFog: new THREE.Color('#1e2a3e'),
    dawnSun: new THREE.Color('#ffb86a'),
    daySun: new THREE.Color('#fff6dc'),
    duskSun: new THREE.Color('#ff6a3a'),
    nightSun: new THREE.Color('#3a4a6a'),
  };
  const buildCtx = {
    teamMats: new Map(),
    ownedMaterials: [],
    animatedFlames: [],
    animatedEmbers: [],
    safeZoneRings: [],
    fishingSpots: [],
    gatheringNodes: [],
    animatedGlowHerbs: [],
    animatedRunes: [],
    swayingFoliage: [],
    animatedWater: [],
    floatingProps: [],
    torchLights: [],
    sparkleNodes: [],
    zoneParticles: [],
    blobShadows: [],
  };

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
  // Sun secondary fill for dusk
  const moonLight = new THREE.DirectionalLight('#6a8ac2', 0.0);
  moonLight.position.set(-38, 52, -28);
  scene.add(moonLight);

  // ── Ambient Zone Particles (dust/pollen/wisps) ──
  const ambientGroup = new THREE.Group();
  ambientGroup.name = 'ambient_particles';
  scene.add(ambientGroup);
  const ambientParticles = [];
  const AMBIENT_COUNT = 180;
  const rngAmbient = createRng(WORLD.SEED + 777);
  const boundsAmbient = getWorldData().bounds || { minX: -100, maxX: 700, minZ: -100, maxZ: 700 };
  for(let i=0;i<AMBIENT_COUNT;i++){
    const isWisp = rngAmbient() < 0.18;
    const isPollen = rngAmbient() < 0.35;
    const geo = isWisp ? new THREE.OctahedronGeometry(0.14 + rngAmbient()*0.08, 0) : new THREE.SphereGeometry(isPollen?0.06:0.05, 4, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: isWisp ? '#aaf0ff' : isPollen ? '#ffe9a6' : '#cbd5e1',
      transparent: true, opacity: isWisp?0.45:0.18, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    const ax = boundsAmbient.minX + rngAmbient()*(boundsAmbient.maxX - boundsAmbient.minX);
    const az = boundsAmbient.minZ + rngAmbient()*(boundsAmbient.maxZ - boundsAmbient.minZ);
    m.position.set(ax, 1.2 + rngAmbient()*4.5, az);
    m.userData = {
      baseX: ax, baseZ: az,
      driftX: (rngAmbient()-0.5)*0.6, driftZ: (rngAmbient()-0.5)*0.6,
      riseSpeed: 0.15 + rngAmbient()*0.45,
      twirlSpeed: (rngAmbient()-0.5)*1.2,
      phase: rngAmbient()*Math.PI*2,
      isWisp, isPollen,
      baseOpacity: isWisp?0.45:0.18,
    };
    ambientGroup.add(m);
    ambientParticles.push(m);
  }
  buildCtx.zoneParticles = ambientParticles;
  buildCtx.ambientGroup = ambientGroup;
  buildCtx.moonLight = moonLight;

  // Footstep dust pool (reused)
  const footstepPool = [];
  const footstepGroup = new THREE.Group();
  footstepGroup.name = 'footstep_fx';
  scene.add(footstepGroup);
  for(let i=0;i<20;i++){
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.22, 5, 5), new THREE.MeshBasicMaterial({ color: '#c2b8a0', transparent: true, opacity: 0, depthWrite: false }));
    d.visible = false;
    footstepGroup.add(d);
    footstepPool.push({ mesh: d, life: 0, active: false });
  }
  buildCtx.footstepPool = footstepPool;

  // Ripple pool
  const ripplePool = [];
  const rippleGroup = new THREE.Group();
  rippleGroup.name = 'ripple_fx';
  scene.add(rippleGroup);
  for(let i=0;i<12;i++){
    const r = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 16), new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    r.rotation.x = -Math.PI/2;
    r.visible = false;
    rippleGroup.add(r);
    ripplePool.push({ mesh: r, life: 0, active: false });
  }
  buildCtx.ripplePool = ripplePool;

  // Telegraph pool (ground warning decals)
  const telegraphGroup = new THREE.Group();
  telegraphGroup.name = 'telegraphs';
  scene.add(telegraphGroup);
  const telegraphPool = [];
  for(let i=0;i<10;i++){
    const t = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 28), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    outer.rotation.x = -Math.PI/2;
    t.add(outer);
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.62, 20), new THREE.MeshBasicMaterial({ color: '#ff6b35', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    inner.rotation.x = -Math.PI/2;
    inner.position.y = 0.02;
    t.add(inner);
    t.visible = false;
    telegraphGroup.add(t);
    telegraphPool.push({ group: t, outer, inner, life: 0, maxLife: 1, active: false });
  }
  buildCtx.telegraphPool = telegraphPool;


  // ground skirt removed — was flat green plane extending past world border (-0.35) and covering deformed terrain valleys
  const { bounds } = worldData;
  const spanX = bounds.maxX - bounds.minX;
  const spanZ = bounds.maxZ - bounds.minZ;

  // Build every registered map square inside its own THREE.Group
  const squaresRoot = new THREE.Group();
  squaresRoot.name = 'map_squares';
  const squareGroups = new Map();

  for (const sq of worldData.squares) {
    const sqGroup = buildSquareGroup(sq, buildCtx);
    squaresRoot.add(sqGroup);
    squareGroups.set(sq.id, sqGroup);
  }
  scene.add(squaresRoot);

  // ── Living Starter Camps — low-cost loops (guard patrol, workers, particles, speech, audio) ──
  // Wrapped in try/catch so any camp-life error never whitescreens the game.
  const campLifeGroup = new THREE.Group();
  campLifeGroup.name = 'camp_life';
  try { scene.add(campLifeGroup); } catch (_) {}
  const campLife = { guards: [], workers: [], emberParticles: [], smokeParticles: [], speechBubbles: [], audioSources: [], _disabled: false };

  function makeSpeechSprite(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const ctx2 = canvas.getContext('2d');
    ctx2.fillStyle = 'rgba(255,255,255,0.92)';
    // rounded rect
    const r = 18; const pad = 12;
    const w = 480, h = 72;
    ctx2.beginPath();
    ctx2.moveTo(pad + r, pad);
    ctx2.lineTo(pad + w - r, pad);
    ctx2.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
    ctx2.lineTo(pad + w, pad + h - r);
    ctx2.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
    ctx2.lineTo(pad + r, pad + h);
    ctx2.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
    ctx2.lineTo(pad, pad + r);
    ctx2.quadraticCurveTo(pad, pad, pad + r, pad);
    ctx2.closePath();
    ctx2.fill();
    // tail
    ctx2.beginPath();
    ctx2.moveTo(256 - 10, pad + h);
    ctx2.lineTo(256, pad + h + 14);
    ctx2.lineTo(256 + 10, pad + h);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#1f2937';
    ctx2.font = '700 28px Inter, sans-serif';
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    ctx2.fillText(text, 256, pad + h / 2 + 1);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(2.2, 0.55, 1);
    spr.renderOrder = 12;
    spr.visible = false;
    return { sprite: spr, mat, tex, canvas, shownAt: 0 };
  }

  function createGuardMesh(team, seed = 0) {
    // Use one of the team's actual races so guards look like their faction.
    try {
      const teamRaces = getRacesForTeam(team);
      const raceIds = teamRaces.map((r) => r.id);
      // Deterministic pick so the two guards per camp are distinct but stable per reload: offset by camp hash.
      const pickIdx = ((seed % raceIds.length) + raceIds.length) % raceIds.length;
      const raceId = raceIds[pickIdx] || raceIds[0];
      const app = createRandomAppearance(team);
      app.race = raceId;
      // Alternate gender for visual variety.
      app.gender = seed % 2 === 0 ? 'male' : 'female';
      // Outfit MUST follow team colors — override random outfit.
      // azure (0) = Dawnsworn blue, crimson (1) = Duskborn red; fall back to index lookup.
      const teamOutfitId = team === 'duskborn' ? 'crimson' : 'azure';
      const teamOutfitIdx = OUTFIT_COLORS.findIndex((o) => o.id === teamOutfitId);
      if (teamOutfitIdx >= 0) app.outfit = teamOutfitIdx;
      // Keep guard in faction-appropriate palette but vary skin/build slightly.
      const inner = createCharacterMesh(app, 'warrior', { showArmor: false });
      // Track materials for disposal.
      const owned = inner.userData?.rig?.ownedMaterials;
      if (owned) for (const m of owned) buildCtx.ownedMaterials.push(m);
      // Inner character faces -Z by convention; outer group handles world yaw/position.
      const outer = new THREE.Group();
      outer.add(inner);
      outer.userData.inner = inner;
      outer.userData.team = team;
      outer.userData.raceId = raceId;
      return outer;
    } catch (e) {
      console.warn('[campLife] guard mesh fallback', e);
      const g = new THREE.Group();
      const tabardMat = team === 'duskborn' ? MAT.guardTabardRough : MAT.guardTabard;
      const body = new THREE.Mesh(GEO.guardBody, tabardMat);
      body.position.y = 0.62;
      body.castShadow = true;
      g.add(body);
      const head = new THREE.Mesh(GEO.guardHead, flatMat('#e8c9a0'));
      head.position.y = 1.08;
      head.castShadow = true;
      g.add(head);
      const helm = new THREE.Mesh(GEO.guardHelm, MAT.iron);
      helm.position.y = 1.32;
      g.add(helm);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.06, 6), MAT.iron);
      shield.position.set(-0.28, 0.62, 0.08);
      shield.rotation.z = Math.PI / 2;
      shield.rotation.x = 0.2;
      g.add(shield);
      const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 5), MAT.barkDark);
      spear.position.set(0.28, 0.85, -0.08);
      g.add(spear);
      return g;
    }
  }

  function createWorkerRig(kind, team, seed = 0) {
    // ── Workers now use full race models, like guards & camp leaders ──
    try {
      const teamRaces = getRacesForTeam(team);
      const raceIds = teamRaces.map((r) => r.id);
      const raceId = raceIds[((seed % raceIds.length) + raceIds.length) % raceIds.length] || raceIds[0];
      const app = createRandomAppearance(team);
      app.race = raceId;
      app.gender = seed % 2 === 0 ? 'male' : 'female';
      // Team-colored outfit for instant faction read
      const teamOutfitId = team === 'duskborn' ? 'crimson' : 'azure';
      const teamOutfitIdx = OUTFIT_COLORS.findIndex((o) => o.id === teamOutfitId);
      if (teamOutfitIdx >= 0) app.outfit = teamOutfitIdx;
      // Workers wear no helm/weapon clutter — showArmor false keeps cloth tunic
      const inner = createCharacterMesh(app, 'warrior', { showArmor: false });
      const owned = inner.userData?.rig?.ownedMaterials;
      if (owned) for (const m of owned) buildCtx.ownedMaterials.push(m);
      // Outer wrapper so we keep the same API: rig, armPivot, kind
      const outer = new THREE.Group();
      outer.add(inner);
      outer.userData.inner = inner;
      outer.userData.team = team;
      outer.userData.raceId = raceId;
      // Arm pivot for legacy tick animation — map to character's rightArm if present
      const armPivot = inner.userData?.rig?.rightArm || new THREE.Group();
      outer.userData.armPivot = armPivot;
      outer.userData.kind = kind;
      // Optional tool prop in hand for readability (small hammer/ladle)
      try {
        const hand = inner.userData?.rig?.rightArm || inner;
        if (kind === 'blacksmith') {
          const hammer = new THREE.Group();
          hammer.position.set(0, -0.42, -0.06);
          const handle = new THREE.Mesh(GEO.hammerHandle, MAT.barkDark);
          handle.position.y = -0.1;
          hammer.add(handle);
          const headM = new THREE.Mesh(GEO.hammerHead, MAT.iron);
          headM.position.y = 0.2;
          headM.castShadow = true;
          hammer.add(headM);
          hand.add(hammer);
          outer.userData.tool = hammer;
        } else if (kind === 'cook') {
          const ladle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 5), MAT.barkDark);
          ladle.position.set(0.02, -0.42, -0.12);
          ladle.rotation.x = 0.35;
          hand.add(ladle);
          outer.userData.tool = ladle;
        }
      } catch (_) {}
      const phrases = kind === 'blacksmith' ? ['Clang! Fine edge!', 'Need repairs?', 'Hot forge today!'] : kind === 'cook' ? ['Stew’s ready!', 'Care for a bite?', 'Stirring… mmm!'] : ['Well met!', 'Nice day!', 'Stay safe out there!'];
      const bubble = makeSpeechSprite(phrases[Math.floor(Math.random() * phrases.length)]);
      bubble.sprite.position.set(0, 2.45, 0);
      outer.add(bubble.sprite);
      return { rig: outer, inner, bubble, phrases, nextChat: 4 + Math.random() * 8, phase: Math.random() * Math.PI * 2 };
    } catch (e) {
      console.warn('[campLife] worker mesh fallback', e);
      const rig = new THREE.Group();
      const bodyMat = team === 'duskborn' ? MAT.guardTabardRough : MAT.guardTabard;
      const body = new THREE.Mesh(GEO.guardBody, bodyMat);
      body.position.y = 0.62;
      body.castShadow = true;
      rig.add(body);
      const head = new THREE.Mesh(GEO.guardHead, flatMat('#e8c9a0'));
      head.position.y = 1.08;
      head.castShadow = true;
      rig.add(head);
      const armPivot = new THREE.Group();
      armPivot.position.set(0.26, 0.78, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), flatMat('#e8c9a0'));
      arm.position.y = -0.18;
      arm.castShadow = true;
      armPivot.add(arm);
      rig.add(armPivot);
      rig.userData.armPivot = armPivot;
      rig.userData.kind = kind;
      const phrases = kind === 'blacksmith' ? ['Clang! Fine edge!', 'Need repairs?', 'Hot forge today!'] : kind === 'cook' ? ['Stew’s ready!', 'Care for a bite?', 'Stirring… mmm!'] : ['Well met!', 'Nice day!', 'Stay safe out there!'];
      const bubble = makeSpeechSprite(phrases[Math.floor(Math.random() * phrases.length)]);
      bubble.sprite.position.set(0, 2.15, 0);
      rig.add(bubble.sprite);
      buildCtx.ownedMaterials.push(bodyMat === MAT.guardTabard ? MAT.guardTabard : MAT.guardTabardRough);
      return { rig, bubble, phrases, nextChat: 4 + Math.random() * 8, phase: Math.random() * Math.PI * 2 };
    }
  }

  // Starter camp definitions — hard-coded to preserve existing safeZoneRadius/paths
  const STARTER_CAMPS = [
    { id: 'meadow_camp', centerX: 0, centerZ: 0, team: 'dawnsworn', campfire: { x: 0, z: -10.5 }, forge: { x: -8.5, z: 9.2 }, pot: { x: 7.8, z: 8.5 } },
    { id: 'cinder_camp', centerX: 600, centerZ: 600, team: 'duskborn', campfire: { x: 0, z: 10.5 }, forge: { x: 8.5, z: -9.2 }, pot: { x: -7.8, z: -8.5 } },
  ];

  // Guard waypoint loops around perimeter (square loop, pause to look outward)
  for (const camp of STARTER_CAMPS) {
    const r = 18.5;
    const waypoints = [
      { x: camp.centerX - r, z: camp.centerZ - r, yawOut: -Math.PI * 0.75 },
      { x: camp.centerX + r, z: camp.centerZ - r, yawOut: Math.PI * 0.75 },
      { x: camp.centerX + r, z: camp.centerZ + r, yawOut: Math.PI * 0.25 },
      { x: camp.centerX - r, z: camp.centerZ + r, yawOut: -Math.PI * 0.25 },
    ];
    for (let gi = 0; gi < 2; gi++) {
      const seed = hashString(camp.id + ':guard:' + gi) % 1000;
      const guardMesh = createGuardMesh(camp.team, seed);
      const startIdx = gi === 0 ? 0 : 2;
      const wp = waypoints[startIdx];
      guardMesh.position.set(wp.x, getGroundHeight(wp.x, wp.z) + 0.02, wp.z);
      guardMesh.rotation.y = wp.yawOut;
      campLifeGroup.add(guardMesh);
      campLife.guards.push({
        mesh: guardMesh,
        waypoints,
        cur: startIdx,
        t: gi === 0 ? 0 : 0.5, // offset second guard half loop
        pause: 0,
        speed: 2.2 + gi * 0.25,
      });
    }
  }

  // Workers at anvil / pot / near banner
  for (const camp of STARTER_CAMPS) {
    const team = camp.team;
    const addWorker = (kind, localX, localZ, yaw) => {
      const wx = camp.centerX + localX, wz = camp.centerZ + localZ;
      const seed = hashString(camp.id + ':' + kind) % 1000 + (kind === 'cook' ? 11 : kind === 'blacksmith' ? 7 : 3);
      const w = createWorkerRig(kind, team, seed);
      w.rig.position.set(wx, getGroundHeight(wx, wz) + 0.02, wz);
      w.rig.rotation.y = yaw;
      campLifeGroup.add(w.rig);
      w.worldX = wx; w.worldZ = wz;
      campLife.workers.push(w);
    };
    // Blacksmith at first anvil
    addWorker('blacksmith', camp.forge.x + 0.7, camp.forge.z + 0.4, Math.PI - 0.6);
    // Cook at pot
    addWorker('cook', camp.pot.x + 0.6, camp.pot.z, -0.8);
    // Townsfolk near campfire edge
    addWorker('townsfolk', camp.campfire.x + (team === 'dawnsworn' ? 3.5 : -3.5), camp.campfire.z + 1.8, team === 'dawnsworn' ? 0.5 : -2.6);
  }

  // Ember particles: small glowing spheres rising from campfires
  function createEmberSystem(camp, count = 10) {
    const group = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.06 + Math.random() * 0.07, 4, 4), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#ffae42' : '#ff5b1f', transparent: true, opacity: 0 }));
      ember.userData = { phase: Math.random() * 6.28, speed: 0.9 + Math.random() * 0.9, driftX: (Math.random() - 0.5) * 0.6, driftZ: (Math.random() - 0.5) * 0.6, life: Math.random(), baseX: camp.centerX + camp.campfire.x, baseZ: camp.centerZ + camp.campfire.z };
      ember.position.set(ember.userData.baseX, getGroundHeight(ember.userData.baseX, ember.userData.baseZ) + 0.35 + Math.random() * 0.4, ember.userData.baseZ);
      group.add(ember);
      campLife.emberParticles.push(ember);
    }
    campLifeGroup.add(group);
  }
  // Smoke particles: grey rising puffs from forge/anvil chimney
  function createSmokeSystem(camp, count = 7) {
    const group = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + Math.random() * 0.12, 0), new THREE.MeshStandardMaterial({ color: camp.team === 'duskborn' ? '#7a7a7e' : '#c8c8c8', transparent: true, opacity: 0, flatShading: true }));
      puff.userData = { phase: Math.random() * 6.28, speed: 0.5 + Math.random() * 0.5, life: Math.random(), baseX: camp.centerX + camp.forge.x, baseZ: camp.centerZ + camp.forge.z };
      puff.position.set(puff.userData.baseX, getGroundHeight(puff.userData.baseX, puff.userData.baseZ) + 0.9 + Math.random() * 0.6, puff.userData.baseZ);
      group.add(puff);
      campLife.smokeParticles.push(puff);
    }
    campLifeGroup.add(group);
  }
  try {
    for (const camp of STARTER_CAMPS) {
      createEmberSystem(camp, 10);
      createSmokeSystem(camp, 6);
    }
  } catch (e) { console.warn('[campLife] ember/smoke init failed', e); campLife._disabled = true; }

  // Ambient localized audio — WebAudio procedural loops with distance fade
  // Disabled by default to avoid whitescreen/autoplay policy issues; enable only if WebAudio is explicitly allowed.
  let audioListener = null;
  let audioCtxRef = null;
  // Keep audio opt-in: do not create AudioContext unless user has interacted — avoids NotAllowedError whitescreen on some browsers.
  // Previously this created an AudioContext on load which can throw in strict autoplay contexts.
  try {
    // Only attach listener; do not create AudioContext eagerly.
    audioListener = new THREE.AudioListener();
    camera.add(audioListener);
  } catch (e) {}
  // Audio sources are created lazily on first user click to avoid autoplay blocks.
  let _audioInit = false;
  const _ensureAudio = () => {
    if (_audioInit) return;
    _audioInit = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx || !audioListener) return;
      audioCtxRef = new AudioCtx();
      for (const camp of STARTER_CAMPS) {
        const crackleGain = audioCtxRef.createGain();
        crackleGain.gain.value = 0;
        crackleGain.connect(audioCtxRef.destination);
        const forgeGain = audioCtxRef.createGain();
        forgeGain.gain.value = 0;
        forgeGain.connect(audioCtxRef.destination);
        campLife.audioSources.push({
          kind: 'crackle',
          worldX: camp.centerX + camp.campfire.x,
          worldZ: camp.centerZ + camp.campfire.z,
          gain: crackleGain,
          nextTick: 0,
          interval: 0.9 + Math.random() * 0.8,
        });
        campLife.audioSources.push({
          kind: 'forge',
          worldX: camp.centerX + camp.forge.x,
          worldZ: camp.centerZ + camp.forge.z,
          gain: forgeGain,
          nextTick: 1.5 + Math.random(),
          interval: 2.8 + Math.random() * 1.2,
        });
      }
      buildCtx.campLifeAudioCtx = audioCtxRef;
      if (audioCtxRef.state === 'suspended') audioCtxRef.resume().catch(()=>{});
    } catch (e) { console.warn('[campLife] audio init failed', e); }
  };
  // Defer audio creation until first interaction
  window.addEventListener('click', _ensureAudio, { once: true });
  window.addEventListener('keydown', _ensureAudio, { once: true });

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
    try {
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
    // Pulse wild glow herbs & ancient runes
    if (buildCtx.animatedGlowHerbs) {
      for (const gh of buildCtx.animatedGlowHerbs) {
        const s=1+Math.sin(timeSec*2.2+gh.phase)*0.12;
        gh.mesh.scale.setScalar(s);
        if (gh.mesh.material && gh.mesh.material.emissiveIntensity!==undefined) gh.mesh.material.emissiveIntensity=0.55+Math.sin(timeSec*2.2+gh.phase)*0.22;
      }
    }
    if (buildCtx.animatedRunes) {
      for (const r of buildCtx.animatedRunes) {
        r.mesh.rotation.y = timeSec*0.7 + r.phase;
        const s=1+Math.sin(timeSec*1.8+r.phase)*0.06; r.mesh.scale.setScalar(s);
      }
    }

    // ── 1. Wind sway for foliage & grass (cheap sine-wave rotation) ──
    const windGust = Math.sin(timeSec * 0.32) * 0.35 + Math.sin(timeSec * 0.72 + 1.4) * 0.22;
    const windNow = 0.85 + windGust;
    for (const g of (buildCtx.swayingFoliage || [])) {
      const amp = g.userData.swayAmp || 0.06;
      const phase = g.userData.swayPhase || 0;
      const swayZ = Math.sin(timeSec * 0.9 + phase) * amp * windNow;
      const swayX = Math.cos(timeSec * 0.52 + phase * 1.3) * amp * 0.6 * windNow;
      g.rotation.z = swayZ;
      g.rotation.x = swayX;
      // also gently rustle child leaf puffs for extra parallax
      if (g.children.length > 3) {
        for (let i=1;i<g.children.length;i++){
          const ch = g.children[i];
          if (!ch.isMesh) continue;
          ch.rotation.z = Math.sin(timeSec * 1.4 + phase + i) * 0.04;
        }
      }
    }

    // ── Animated water shader: drive uniforms.time + subtle bob + bubbling hotspots ──
    for (const w of (buildCtx.animatedWater || [])) {
      if (w.mat && w.mat.uniforms && w.mat.uniforms.time) w.mat.uniforms.time.value = timeSec * 1.0 + w.phase * 0.6;
      w.mesh.position.y = w.baseY + Math.sin(timeSec * 0.9 + w.phase) * 0.03;
    }
    // Bubbling fishing hotspots — pulsing rings + rising bubbles
    for (const hs of (buildCtx.bubbleHotspots || [])) {
      const t = timeSec * 1.0 + hs.basePhase;
      const pulse = (Math.sin(t*1.4) * 0.5 + 0.5); // 0..1
      const pulse2 = (Math.sin(t*1.4 + 1.1) * 0.5 + 0.5);
      // rings scale
      for(let r=0;r<hs.rings.length;r++){
        const ring = hs.rings[r];
        const ph = r===0? pulse : pulse2;
        const scale = 0.85 + ph * 0.45;
        ring.scale.set(scale, scale, 1);
        ring.material.opacity = 0.42 * (1 - ph*0.45);
      }
      hs.puff.material.opacity = 0.45 + pulse*0.25;
      hs.puff.scale.setScalar(0.85 + pulse*0.25);
      // rising bubble spheres
      let idx=0;
      for(const child of hs.group.children){
        if(child.geometry && child.geometry.type==='SphereGeometry'){
          const off = idx*0.9;
          const bubT = ( (t*0.7 + off) % 2.8) / 2.8;
          child.position.y = 0.12 + bubT * 0.85;
          child.material.opacity = bubT < 0.75 ? 0.55 * (1 - bubT/0.75) : 0;
          const s = 0.6 + Math.sin(t*2.0 + off)*0.2;
          child.scale.setScalar(s);
          idx++;
        }
      }
    }
    // Bobbing floating props (boats/barrels + lily pads)
    for (const fp of (buildCtx.floatingProps || [])) {
      if (!fp) continue;
      const target = fp.group || fp.mesh;
      if (!target || !target.position) continue;
      const baseY = target.userData?.baseY ?? fp.baseY ?? 0;
      const ph = fp.phase ?? 0;
      target.position.y = baseY + Math.sin(timeSec * 1.05 + ph) * 0.08 + Math.cos(timeSec * 0.62 + ph*1.4) * 0.03;
      if (fp.group) {
        target.rotation.z = Math.sin(timeSec * 0.75 + ph) * 0.035;
        target.rotation.x = Math.cos(timeSec * 0.62 + ph) * 0.025;
      } else {
        // lily pads bob gently without tilt
        target.rotation.z = Math.sin(timeSec * 0.75 + ph) * 0.02;
      }
    }
    // Sparkle motes on harvestables
    for (const sp of (buildCtx.sparkleNodes || [])) {
      sp.mesh.rotation.y += dt * 1.8;
      sp.mesh.position.y += Math.sin(timeSec * 2.4 + sp.phase) * dt * 0.08;
      const scl = 0.85 + Math.sin(timeSec * 3.2 + sp.phase) * 0.25;
      sp.mesh.scale.setScalar(scl);
      sp.mesh.material.opacity = 0.55 + Math.sin(timeSec * 2.2 + sp.phase) * 0.35;
    }

    // ── Day/Night cycle (25-min loop) ──
    dayNightClock = (dayNightClock + dt) % DAY_NIGHT_DURATION;
    const dnPhase = dayNightClock / DAY_NIGHT_DURATION; // 0..1
    // Map phase: 0-0.25 dawn, 0.25-0.65 day, 0.65-0.85 dusk, 0.85-1 night
    let sunIntensity, skyCol, fogCol, fogNear, fogFar, hemiIntensity;
    let isNight = false, duskFactor = 0, dawnFactor = 0;
    if (dnPhase < 0.25) {
      const t = dnPhase / 0.25;
      dawnFactor = 1 - t;
      sunIntensity = 0.55 + t * 0.93;
      skyCol = new THREE.Color().lerpColors(dayNightColors.dawnSky, dayNightColors.daySky, t);
      fogCol = new THREE.Color().lerpColors(dayNightColors.dawnFog, dayNightColors.dayFog, t);
      fogNear = 135 + t*10; fogFar = 395 + t*15;
      hemiIntensity = 0.55 + t*0.37;
    } else if (dnPhase < 0.65) {
      const t = (dnPhase - 0.25) / 0.40;
      sunIntensity = 1.48 - t*0.05;
      skyCol = dayNightColors.daySky.clone();
      fogCol = dayNightColors.dayFog.clone();
      fogNear = 145; fogFar = 410;
      hemiIntensity = 0.92 - t*0.04;
    } else if (dnPhase < 0.85) {
      const t = (dnPhase - 0.65) / 0.20;
      duskFactor = t;
      sunIntensity = 1.43 - t*0.75;
      skyCol = new THREE.Color().lerpColors(dayNightColors.daySky, dayNightColors.duskSky, t);
      fogCol = new THREE.Color().lerpColors(dayNightColors.dayFog, dayNightColors.duskFog, t);
      fogNear = 145 - t*15; fogFar = 410 - t*60;
      hemiIntensity = 0.88 - t*0.22;
    } else {
      const t = (dnPhase - 0.85) / 0.15;
      isNight = true;
      sunIntensity = 0.68 - t*0.28;
      skyCol = new THREE.Color().lerpColors(dayNightColors.duskSky, dayNightColors.nightSky, t);
      fogCol = new THREE.Color().lerpColors(dayNightColors.duskFog, dayNightColors.nightFog, t);
      fogNear = 130 - t*18; fogFar = 350 - t*45;
      hemiIntensity = 0.66 - t*0.22;
    }
    scene.background.copy(skyCol);
    scene.fog.color.copy(fogCol);
    scene.fog.near = fogNear;
    scene.fog.far = fogFar;
    sun.intensity = sunIntensity;
    sun.color.copy(dnPhase < 0.25 ? new THREE.Color().lerpColors(dayNightColors.dawnSun, dayNightColors.daySun, dnPhase/0.25) : dnPhase < 0.65 ? dayNightColors.daySun : dnPhase < 0.85 ? new THREE.Color().lerpColors(dayNightColors.daySun, dayNightColors.duskSun, (dnPhase-0.65)/0.20) : new THREE.Color().lerpColors(dayNightColors.duskSun, dayNightColors.nightSun, (dnPhase-0.85)/0.15));
    hemi.color.copy(skyCol.clone().lerp(new THREE.Color('#ffffff'), 0.15));
    hemi.groundColor.copy(fogCol.clone().multiplyScalar(0.62));
    hemi.intensity = hemiIntensity;
    moonLight.intensity = isNight ? 0.55 + Math.sin(timeSec*0.5)*0.05 : duskFactor*0.25;
    // Torch point lights: visible only at dusk/night/dawn, flicker intensity
    const nightFactor = isNight ? 1.0 : duskFactor*0.85 + dawnFactor*0.6;
    for (const tl of (buildCtx.torchLights || [])) {
      const base = tl.userData.baseIntensity || 2.0;
      const flick = Math.sin(timeSec*11.5 + tl.userData.phase)*0.18 + Math.cos(timeSec*7.3 + tl.userData.phase*1.3)*0.11;
      tl.intensity = nightFactor > 0.01 ? (base + flick) * Math.max(0.15, nightFactor) : 0;
      tl.distance = 14 + flick*1.5;
      // warm color shift with flicker
      tl.color.setHSL(0.065 + flick*0.015, 1.0, 0.58);
    }
    // Clouds tint with sky
    for (const c of clouds) {
      c.group.children.forEach(ch => {
        if (ch.isMesh) ch.material.color.copy(skyCol.clone().lerp(new THREE.Color('#ffffff'), isNight ? 0.12 : 0.55));
      });
    }

    // ── Corpse loot sparkle + ring pulse (golden cue within melee range) ──
    for (const corpseEntry of corpseMap.values()) {
      if (!corpseEntry || !corpseEntry.sparkle) continue;
      if (!corpseEntry.sparkle.visible) continue;
      const ring = corpseEntry.ring;
      if (ring) {
        ring.material.opacity = 0.22 + Math.sin(timeSec * 2.6 + corpseEntry.root.position.x * 0.01) * 0.12;
        ring.scale.setScalar(1 + Math.sin(timeSec * 1.9) * 0.07);
        ring.rotation.z = timeSec * 0.6;
      }
      corpseEntry.sparkle.rotation.y += dt * 0.9;
      corpseEntry.sparkle.position.y = 0.6 + Math.sin(timeSec * 1.8 + corpseEntry.root.position.x * 0.05) * 0.12;
      // twinkle opacity
      corpseEntry.sparkMat.opacity = 0.78 + Math.sin(timeSec * 3.2) * 0.18;
      corpseEntry.sparkMat.size = 0.20 + Math.sin(timeSec * 2.0) * 0.04;
    }

    // ── Ambient zone particles (dust/pollen/wisps) ──
    for (const pm of (buildCtx.zoneParticles || [])) {
      pm.position.y += pm.userData.riseSpeed * dt;
      pm.position.x += pm.userData.driftX * dt;
      pm.position.z += pm.userData.driftZ * dt;
      pm.rotation.y += pm.userData.twirlSpeed * dt;
      if (pm.userData.isWisp) pm.rotation.x += dt * 0.9;
      // recycle when too high or drifted far
      if (pm.position.y > 7.5) {
        pm.position.y = 0.6 + Math.random()*0.8;
        pm.position.x = pm.userData.baseX + (Math.random()-0.5)*8;
        pm.position.z = pm.userData.baseZ + (Math.random()-0.5)*8;
      }
      // fade with distance to focus (soft LOD)
      const d = Math.hypot(pm.position.x - focusX, pm.position.z - focusZ);
      const fade = d > 85 ? 1 - Math.min(1, (d-85)/45) : 1;
      pm.material.opacity = pm.userData.baseOpacity * fade * (0.7 + Math.sin(timeSec*1.2 + pm.userData.phase)*0.3);
      // wisp emissive pulse
      if (pm.userData.isWisp) {
        pm.scale.setScalar(0.85 + Math.sin(timeSec*2.8 + pm.userData.phase)*0.25);
      }
    }

    // ── Footstep / ripple / telegraph tick ──
    for (const fp of (buildCtx.footstepPool || [])) {
      if (!fp.active) continue;
      fp.life += dt;
      const t = fp.life / fp.maxLife;
      fp.mesh.position.y += dt * 0.55;
      fp.mesh.scale.setScalar(1 + t*1.2);
      fp.mesh.material.opacity = (1 - t) * 0.32;
      if (fp.life >= fp.maxLife) { fp.active = false; fp.mesh.visible = false; }
    }
    for (const rp of (buildCtx.ripplePool || [])) {
      if (!rp.active) continue;
      rp.life += dt;
      const t = rp.life / rp.maxLife;
      rp.mesh.scale.setScalar(1 + t*2.8);
      rp.mesh.material.opacity = (1 - t) * 0.45;
      rp.mesh.position.y = getGroundHeight(rp.mesh.position.x, rp.mesh.position.z) + 0.06;
      if (rp.life >= rp.maxLife) { rp.active = false; rp.mesh.visible = false; }
    }
    for (const tg of (buildCtx.telegraphPool || [])) {
      if (!tg.active) continue;
      tg.life += dt;
      const t = tg.life / tg.maxLife;
      const grow = 0.85 + t*0.35;
      tg.group.scale.setScalar(grow);
      tg.outer.material.opacity = (1 - t) * 0.55;
      tg.inner.material.opacity = (1 - t) * 0.42;
      tg.group.rotation.y = timeSec * 0.9;
      if (tg.life >= tg.maxLife) { tg.active = false; tg.group.visible = false; }
    }

    // Soft breathing opacity on team safe-zone boundary rings
    // Blob shadows follow targets just above ground
    for (const bs of (buildCtx.blobShadows || [])) {
      const tgt = bs.userData.target;
      if (!tgt || !tgt.position) continue;
      const bx = tgt.position.x, bz = tgt.position.z;
      const gh2 = (()=>{ try{ return getGroundHeight(bx,bz);}catch(_){return 0;}})();
      bs.position.set(bx, gh2 + 0.025, bz);
      try{ const n=getGroundNormal(bx,bz); if(n){ const tgtN=new THREE.Vector3(n.x,n.y,n.z); bs.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), tgtN);} }catch(_){}
      const dist = Math.hypot(bx - focusX, bz - focusZ);
      bs.material.opacity = dist>70 ? 0 : 0.42 * (1 - Math.min(1, tgt.position.y/3));
      bs.visible = bs.material.opacity > 0.02;
    }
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
      targetRingInner.rotation.z = -timeSec * 1.35;
      targetRingMat.opacity = 0.68 + Math.sin(timeSec * 5.0) * 0.18;
      targetRingInner.material.opacity = 0.55 + Math.sin(timeSec * 3.8) * 0.18;
    }

    // ── Camp life tick ── (guarded: never let camp-life throw kill the frame)
    try {
    // Guards patrol perimeter waypoints, pause to look outward
    for (const g of campLife.guards) {
      if (g.pause > 0) {
        g.pause = Math.max(0, g.pause - dt);
        if (g.pause <= 0) {
          g.cur = (g.cur + 1) % g.waypoints.length;
        }
        continue;
      }
      const wp = g.waypoints[(g.cur + 1) % g.waypoints.length];
      const dx = wp.x - g.mesh.position.x;
      const dz = wp.z - g.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.45) {
        // arrived — face outward, pause
        g.mesh.rotation.y = wp.yawOut;
        g.pause = 1.4 + (g.cur % 2) * 0.7;
      } else {
        const ang = Math.atan2(-dx, -dz);
        // smooth yaw lerp
        let dYaw = ang - g.mesh.rotation.y;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        g.mesh.rotation.y += dYaw * Math.min(1, 5 * dt);
        const step = Math.min(dist, g.speed * dt);
        const nx = g.mesh.position.x + (dx / dist) * step;
        const nz = g.mesh.position.z + (dz / dist) * step;
        g.mesh.position.set(nx, getGroundHeight(nx, nz) + 0.02, nz);
        // Animate race-faithful character stride.
        if (g.mesh.userData?.inner) {
          try { animateCharacterMesh(g.mesh.userData.inner, dt, g.speed, 0, timeSec, false); } catch (_) {}
        }
      }
      // Idle breathing when paused.
      if (g.pause > 0 && g.mesh.userData?.inner) {
        try { animateCharacterMesh(g.mesh.userData.inner, dt, 0, 0, timeSec, false); } catch (_) {}
      }
    }
    // Workers: now race-model rigs — hammer/stir/wave via skeleton arms + idle breath
    for (const w of campLife.workers) {
      const t = timeSec + w.phase;
      // Drive race-model breathing / idle on the inner mesh
      if (w.inner) { try { animateCharacterMesh(w.inner, dt, 0, 0, timeSec, false); } catch (_) {} }
      if (w.rig.userData.kind === 'blacksmith') {
        const swing = Math.max(0, Math.sin(t * 4.2)) * 0.95;
        if (w.rig.userData.armPivot) {
          w.rig.userData.armPivot.rotation.x = -swing * 1.05;
          w.rig.userData.armPivot.rotation.z = swing * 0.32;
        }
      } else if (w.rig.userData.kind === 'cook') {
        if (w.rig.userData.armPivot) {
          w.rig.userData.armPivot.rotation.y = Math.sin(t * 2.1) * 0.5;
          w.rig.userData.armPivot.rotation.x = Math.sin(t * 2.1 + 1) * 0.3;
        }
      } else {
        // townsfolk idle sway + wave — sway the outer group
        w.rig.rotation.z = Math.sin(t * 0.9) * 0.04;
        const wave = Math.max(0, Math.sin(t * 1.4 - 1.5));
        if (w.rig.userData.armPivot) {
          w.rig.userData.armPivot.rotation.z = -wave * 0.9;
          w.rig.userData.armPivot.rotation.x = wave * 0.6;
        }
      }
      // speech bubble: show 3s every 12-20s if player near
      w.nextChat -= dt;
      if (w.nextChat <= 0) {
        const near = Math.hypot(w.worldX - focusX, w.worldZ - focusZ) < 38;
        if (near && !w.bubble.sprite.visible) {
          // pick random phrase
          const text = w.phrases[Math.floor(Math.random() * w.phrases.length)];
          const ctx2 = w.bubble.canvas.getContext('2d');
          ctx2.clearRect(0, 0, 512, 128);
          // redraw bubble bg
          ctx2.fillStyle = 'rgba(255,255,255,0.92)';
          const r2 = 18, pad2 = 12, bw = 480, bh = 72;
          ctx2.beginPath();
          ctx2.moveTo(pad2 + r2, pad2);
          ctx2.lineTo(pad2 + bw - r2, pad2);
          ctx2.quadraticCurveTo(pad2 + bw, pad2, pad2 + bw, pad2 + r2);
          ctx2.lineTo(pad2 + bw, pad2 + bh - r2);
          ctx2.quadraticCurveTo(pad2 + bw, pad2 + bh, pad2 + bw - r2, pad2 + bh);
          ctx2.lineTo(pad2 + r2, pad2 + bh);
          ctx2.quadraticCurveTo(pad2, pad2 + bh, pad2, pad2 + bh - r2);
          ctx2.lineTo(pad2, pad2 + r2);
          ctx2.quadraticCurveTo(pad2, pad2, pad2 + r2, pad2);
          ctx2.closePath();
          ctx2.fill();
          ctx2.beginPath();
          ctx2.moveTo(256 - 10, pad2 + bh);
          ctx2.lineTo(256, pad2 + bh + 14);
          ctx2.lineTo(256 + 10, pad2 + bh);
          ctx2.closePath();
          ctx2.fill();
          ctx2.fillStyle = '#1f2937';
          ctx2.font = '700 28px Inter, sans-serif';
          ctx2.textAlign = 'center';
          ctx2.textBaseline = 'middle';
          ctx2.fillText(text, 256, pad2 + bh / 2 + 1);
          w.bubble.tex.needsUpdate = true;
          w.bubble.sprite.visible = true;
          w.bubble.shownAt = timeSec;
        }
        w.nextChat = 10 + Math.random() * 12;
      }
      if (w.bubble.sprite.visible && timeSec - w.bubble.shownAt > 3.2) {
        w.bubble.sprite.visible = false;
      }
      // billboard speech to camera
      if (w.bubble.sprite.visible) {
        // keep facing roughly camera — sprites already billboard but offset stays readable
      }
      // stew pot gentle bubble
      if (w.rig.userData.kind === 'cook' && w.rig.parent) {
        // nudge pot contents slightly (cooking pot group is separate scenery, but worker near it is enough cue)
      }
    }
    // Cooking pot steam
    if (buildCtx.cookingPots) {
      for (const cp of buildCtx.cookingPots) {
        // tiny bob to suggest simmer
        cp.group.position.y = getGroundHeight(cp.group.position.x, cp.group.position.z) + Math.sin(timeSec * 2.0 + cp.phase) * 0.04;
      }
    }
    // Ember particles — rise and fade, recycle
    for (const e of campLife.emberParticles) {
      e.userData.life += dt * e.userData.speed * 0.65;
      if (e.userData.life >= 1) {
        e.userData.life = 0;
        e.userData.driftX = (Math.random() - 0.5) * 0.7;
        e.userData.driftZ = (Math.random() - 0.5) * 0.7;
        const gx = e.userData.baseX + e.userData.driftX * 0.3;
        const gz = e.userData.baseZ + e.userData.driftZ * 0.3;
        e.position.set(gx, getGroundHeight(gx, gz) + 0.35, gz);
      }
      const t2 = e.userData.life;
      e.position.y += dt * 1.55 * e.userData.speed;
      e.position.x += e.userData.driftX * dt * 0.35;
      e.position.z += e.userData.driftZ * dt * 0.35;
      e.material.opacity = Math.sin(t2 * Math.PI) * 0.85;
      const s2 = 0.7 + Math.sin(t2 * 6.28) * 0.25;
      e.scale.setScalar(s2);
    }
    // Smoke puffs
    for (const p of campLife.smokeParticles) {
      p.userData.life += dt * p.userData.speed * 0.38;
      if (p.userData.life >= 1) {
        p.userData.life = 0;
        const gx = p.userData.baseX + (Math.random() - 0.5) * 0.7;
        const gz = p.userData.baseZ + (Math.random() - 0.5) * 0.7;
        p.position.set(gx, getGroundHeight(gx, gz) + 0.9, gz);
        p.scale.setScalar(1);
      }
      p.position.y += dt * 0.95 * p.userData.speed;
      p.position.x += Math.sin(timeSec * 0.7 + p.userData.phase) * dt * 0.25;
      const t2 = p.userData.life;
      p.material.opacity = Math.sin(t2 * Math.PI) * 0.42;
      p.scale.setScalar(1 + t2 * 1.2);
    }
    // Localized ambient audio — distance fade + occasional triggers
    if (audioCtxRef && campLife.audioSources.length > 0) {
      for (const src of campLife.audioSources) {
        const dist = Math.hypot(src.worldX - focusX, src.worldZ - focusZ);
        const audible = dist < 42;
        // distance-scaled gain target (0 at 42u, ~0.5 at campfire)
        const targetGain = audible ? Math.max(0, (1 - dist / 42) * 0.22) : 0;
        // smooth
        const cur = src.gain.gain.value;
        src.gain.gain.value = cur + (targetGain * 0.18 - cur) * Math.min(1, dt * 6);
        src.nextTick -= dt;
        if (audible && src.nextTick <= 0 && audioCtxRef.state === 'running') {
          // fire a short burst: filtered noise for crackle, sine blip for forge
          try {
            const osc = audioCtxRef.createOscillator();
            const g2 = audioCtxRef.createGain();
            const filt = audioCtxRef.createBiquadFilter();
            if (src.kind === 'crackle') {
              // crackle: high bandpass noise via short osc burst
              osc.type = 'triangle';
              osc.frequency.value = 1800 + Math.random() * 900;
              filt.type = 'bandpass';
              filt.frequency.value = 2200;
              filt.Q.value = 1.2;
              osc.connect(filt);
              filt.connect(g2);
              g2.connect(src.gain);
              const v = 0.65 * (1 - dist / 42);
              g2.gain.value = 0;
              g2.gain.setValueAtTime(0, audioCtxRef.currentTime);
              g2.gain.linearRampToValueAtTime(v, audioCtxRef.currentTime + 0.02);
              g2.gain.exponentialRampToValueAtTime(0.001, audioCtxRef.currentTime + 0.22);
              osc.start();
              osc.stop(audioCtxRef.currentTime + 0.25);
              src.nextTick = 0.7 + Math.random() * 1.1;
            } else {
              osc.type = 'sine';
              osc.frequency.value = 520 + Math.random() * 180;
              osc.connect(g2);
              g2.connect(src.gain);
              const v2 = 0.55 * (1 - dist / 42);
              g2.gain.value = 0;
              g2.gain.setValueAtTime(0, audioCtxRef.currentTime);
              g2.gain.linearRampToValueAtTime(v2, audioCtxRef.currentTime + 0.015);
              g2.gain.exponentialRampToValueAtTime(0.001, audioCtxRef.currentTime + 0.35);
              osc.start();
              osc.stop(audioCtxRef.currentTime + 0.4);
              src.nextTick = src.interval;
            }
            // cleanup after
            setTimeout(() => { try { osc.disconnect(); g2.disconnect(); filt.disconnect(); } catch (e2) {} }, 600);
          } catch (e3) {}
        }
      }
    }

    } catch (e) { if (!campLife._logged) { campLife._logged = true; console.warn('[campLife] tick error (disabled)', e); } }

    // Recenter sun shadow frustum snapped to texels to avoid shadow shimmer across squares
    const texelSize = (shadowHalf * 2) / 2048;
    const snapX = Math.round(focusX / texelSize) * texelSize;
    const snapZ = Math.round(focusZ / texelSize) * texelSize;
    sun.target.position.set(snapX, 0, snapZ);
    sun.position.set(snapX + 42, 68, snapZ + 34);
    } catch(e){ console.warn('[updateEnvironment] outer guard', e); }
  }

  // Enhanced combat decal: double rotating rings for selected target
  const targetRingInner = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 24), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  targetRingInner.rotation.x = -Math.PI/2;
  targetRingInner.position.y = 0.055;
  targetRing.add(targetRingInner);

  function setTargetRing(visible, x = 0, z = 0, radius = 1.0, colorHex = '#ff5c5c', rearArc = null) {
    targetRing.visible = Boolean(visible);
    targetRingInner.visible = Boolean(visible);
    if (visible) {
      const gh = (() => { try { return getGroundHeight(x, z); } catch (_) { return 0; } })();
      const gn = (() => { try { return getGroundNormal(x, z); } catch (_) { return null; } })();
      targetRing.position.set(x, gh + 0.06, z);
      targetRing.scale.setScalar(radius);
      targetRingMat.color.set(colorHex);
      targetRingInner.material.color.set(colorHex);
      // Tilt ring to slope so it sits flush on inclines instead of hovering on one side
      if (gn && Number.isFinite(gn.x)) {
        const n = new THREE.Vector3(gn.x, gn.y, gn.z).normalize();
        targetRing.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), n);
      } else {
        targetRing.rotation.x = -Math.PI/2;
      }
      if (rearArc && rearArc.visible) {
        rearArcPivot.visible = true;
        rearArcPivot.position.set(x, gh + 0.065, z);
        rearArcPivot.scale.setScalar(radius);
        // Preserve yaw on top of slope tilt
        rearArcPivot.quaternion.copy(targetRing.quaternion);
        // Apply yaw spin around world up after slope alignment
        const yawQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), rearArc.yaw || 0);
        rearArcPivot.quaternion.multiply(yawQuat);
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

  function spawnFootstepDust(x, z, kind='dust') {
    for (const fp of (buildCtx.footstepPool || [])) {
      if (!fp.active) {
        const gh = (()=>{ try{ return getGroundHeight(x,z);}catch(_){return 0;}})();
        fp.mesh.position.set(x + (Math.random()-0.5)*0.35, gh+0.08, z + (Math.random()-0.5)*0.35);
        fp.mesh.material.color.set(kind==='dust' ? '#c2b8a0' : '#a8c0d8');
        fp.mesh.visible = true; fp.mesh.material.opacity = 0.32; fp.mesh.scale.setScalar(0.7);
        fp.life = 0; fp.maxLife = 0.55 + Math.random()*0.2; fp.active = true;
        break;
      }
    }
  }
  function spawnRipple(x, z) {
    for (const rp of (buildCtx.ripplePool || [])) {
      if (!rp.active) {
        const gh = (()=>{ try{ return getGroundHeight(x,z);}catch(_){return 0;}})();
        rp.mesh.position.set(x, gh+0.06, z);
        try{ const n=getGroundNormal(x,z); if(n){ const tgt=new THREE.Vector3(n.x,n.y,n.z); rp.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), tgt);} }catch(_){}
        rp.mesh.visible = true; rp.mesh.material.opacity = 0.45; rp.mesh.scale.setScalar(0.6);
        rp.life = 0; rp.maxLife = 1.0; rp.active = true;
        break;
      }
    }
  }
  function spawnTelegraph(x, z, radius=3.0, duration=1.2, colorHex='#ff3b30') {
    for (const tg of (buildCtx.telegraphPool || [])) {
      if (!tg.active) {
        const gh = (()=>{ try{ return getGroundHeight(x,z);}catch(_){return 0;}})();
        tg.group.position.set(x, gh+0.05, z);
        try{ const n=getGroundNormal(x,z); if(n){ const tgt=new THREE.Vector3(n.x,n.y,n.z); tg.group.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), tgt);} }catch(_){}
        tg.group.scale.setScalar(radius / 1.0);
        tg.outer.material.color.set(colorHex);
        tg.inner.material.color.set(colorHex);
        tg.group.visible = true;
        tg.life = 0; tg.maxLife = duration; tg.active = true;
        return tg;
      }
    }
    return null;
  }
  function addBlobShadow(target, radius=0.65) {
    const m = new THREE.Mesh(GEO.blobShadow || new THREE.CircleGeometry(radius, 16), MAT.blobShadowMat.clone());
    m.rotation.x = -Math.PI/2;
    m.userData = { target, radius };
    scene.add(m);
    buildCtx.blobShadows.push(m);
    return m;
  }
  function removeBlobShadow(mesh) {
    const idx = buildCtx.blobShadows.indexOf(mesh);
    if (idx>=0) buildCtx.blobShadows.splice(idx,1);
    scene.remove(mesh);
    try{ mesh.material.dispose(); }catch(_){}
  }
  function getDayNightFactor() {
    const t = (dayNightClock / DAY_NIGHT_DURATION);
    if (t < 0.25) return 0.3 + t/0.25*0.7;
    if (t < 0.65) return 1.0;
    if (t < 0.85) return 1.0 - (t-0.65)/0.20*0.6;
    return 0.4 - (t-0.85)/0.15*0.1;
  }

  // ── Corpse loot: tipped bodies + golden sparkle particles ──
  const corpsesGroup = new THREE.Group();
  corpsesGroup.name = 'corpses';
  scene.add(corpsesGroup);
  const corpseMap = new Map(); // corpseId -> { root, sparkle, hitbox }

  function createCorpseMesh(corpse) {
    const root = new THREE.Group();
    root.name = `corpse:${corpse.id}`;
    // Tipped body — simple low-poly capsule lying on side, tinted by monster accent
    const tpl = (()=>{ try{ const { MONSTER_TYPES } = (()=>{ try{ return {MONSTER_TYPES: {}} }catch{return{}}})(); return null; }catch{return null}})();
    const isElite = false;
    const radius = 0.55;
    const bodyLen = 1.15;
    const bodyGeo = new THREE.CapsuleGeometry(radius*0.65, bodyLen, 4, 8);
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#7a7a78', roughness: 0.92, flatShading: true });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.rotation.z = Math.PI/2;
    body.position.y = 0.22;
    body.castShadow = true;
    root.add(body);

    const headGeo = new THREE.SphereGeometry(0.28, 6, 6);
    const headMat = new THREE.MeshStandardMaterial({ color: '#6b6b6a', roughness: 0.95, flatShading: true });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(bodyLen*0.72, 0.24, 0);
    root.add(head);

    // Desaturate tint via darker mat
    root.userData.bodyMat = bodyMat;
    root.userData.headMat = headMat;
    buildCtx.ownedMaterials.push(bodyMat, headMat);

    // Hitbox for click raycast (cylinder lying flat)
    const hitGeo = new THREE.CylinderGeometry(1.05, 1.05, 1.6, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.rotation.z = Math.PI/2;
    hitbox.position.y = 0.35;
    hitbox.userData.entityKind = 'corpse';
    hitbox.userData.corpseId = corpse.id;
    hitbox.userData.entityId = corpse.id;
    root.add(hitbox);

    // Golden sparkle particles (Points)
    const sparkleCount = 10;
    const pos = [];
    for(let i=0;i<sparkleCount;i++){
      const ang = (i/sparkleCount)*Math.PI*2;
      const r = 0.35 + Math.random()*0.55;
      pos.push(Math.cos(ang)*r, 0.55 + Math.random()*0.9, Math.sin(ang)*r*0.6);
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const sparkMat = new THREE.PointsMaterial({ color: '#fde68a', size: 0.22, transparent: true, opacity: 0.95, sizeAttenuation: true, depthWrite: false });
    buildCtx.ownedMaterials.push(sparkMat);
    const sparkle = new THREE.Points(sparkGeo, sparkMat);
    sparkle.userData.baseY = 0;
    sparkle.userData.phases = Array.from({length:sparkleCount}, ()=> Math.random()*Math.PI*2);
    root.add(sparkle);

    // Small pulsing ring on ground to hint interactable
    const ringMat = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    buildCtx.ownedMaterials.push(ringMat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.85, 16), ringMat);
    ring.rotation.x = -Math.PI/2;
    ring.position.y = 0.045;
    root.add(ring);
    root.userData.ring = ring;

    return { root, hitbox, sparkle, ring, sparkMat, sparkGeo };
  }

  function syncCorpses(snapshotCorpses) {
    const nowSec = performance.now()/1000;
    const wanted = new Set();
    if (Array.isArray(snapshotCorpses)) {
      for (const c of snapshotCorpses) {
        if (!c || !c.id) continue;
        wanted.add(c.id);
        let entry = corpseMap.get(c.id);
        if (!entry) {
          entry = createCorpseMesh(c);
          const gH = (()=>{ try{ return getGroundHeight(c.x, c.z);}catch{return 0}})();
          entry.root.position.set(c.x, gH, c.z);
          entry.root.rotation.y = c.yaw || 0;
          corpsesGroup.add(entry.root);
          corpseMap.set(c.id, entry);
        } else {
          // update position/yaw (corpse doesn't move but keep)
          const gH = (()=>{ try{ return getGroundHeight(c.x, c.z);}catch{return 0}})();
          entry.root.position.set(c.x, gH, c.z);
          entry.root.rotation.y = c.yaw || 0;
          // update hitbox corpseId
          if (entry.hitbox) { entry.hitbox.userData.corpseId = c.id; entry.hitbox.userData.entityId = c.id; }
        }
        // visibility based on hasLoot (sparkle cue)
        const hasLoot = Boolean(c.hasLoot);
        entry.sparkle.visible = hasLoot;
        entry.ring.visible = hasLoot;
        if (entry.ring) {
          entry.ring.material.opacity = 0.26 + Math.sin(nowSec*2.4 + c.x)*0.14;
          entry.ring.scale.setScalar(1 + Math.sin(nowSec*1.9)*0.06);
        }
        if (entry.sparkle) {
          // bob sparkles
          const posAttr = entry.sparkle.geometry.attributes.position;
          // keep positions but animate y slightly via root offset
          entry.sparkle.position.y = Math.sin(nowSec*1.7 + c.x*0.1)*0.08;
          entry.sparkMat.opacity = 0.75 + Math.sin(nowSec*2.6)*0.2;
        }
      }
    }
    // remove stale
    for (const [id, entry] of [...corpseMap.entries()]) {
      if (!wanted.has(id)) {
        corpsesGroup.remove(entry.root);
        try { entry.sparkGeo.dispose(); } catch {}
        corpseMap.delete(id);
      }
    }
  }

  function getCorpseHitboxes() {
    const out = [];
    for (const entry of corpseMap.values()) {
      if (entry.hitbox) out.push(entry.hitbox);
    }
    return out;
  }

  function getCorpseById(id) {
    return corpseMap.get(id) || null;
  }

  return {
    scene,
    camera,
    renderer,
    playersGroup,
    monstersGroup,
    vfxGroup,
    corpsesGroup,
    corpses: corpseMap,
    squaresRoot,
    squareGroups,
    scenery: worldData, // kept alias for compatibility
    worldData,
    gatheringNodes: buildCtx.gatheringNodes,
    fishingSpots: buildCtx.fishingSpots,
    bubbleHotspots: buildCtx.bubbleHotspots || [],
    get bubbleHotspotsRef(){ return buildCtx.bubbleHotspots || []; },
    setSquareVisible,
    setDistanceCulling,
    setTargetRing,
    syncCorpses,
    getCorpseHitboxes,
    getCorpseById,
    updateEnvironment,
    spawnFootstepDust,
    spawnRipple,
    spawnTelegraph,
    getDayNightFactor,
    addBlobShadow,
    removeBlobShadow,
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
