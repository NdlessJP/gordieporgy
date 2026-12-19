/**
 * Shared Chunk Heightmap Terrain — used by both server and client
 * Provides deterministic, baked heightmaps per chunk for consistent sampling
 * and seamless mesh generation. Replaces per-call FBM with cached bilinear.
 */

import { WORLD } from './constants.js';

// Same FBM as terrain-editor for consistency
function hashLattice(x, z) {
  let h = Math.imul(x * 374761393, 1) ^ Math.imul(z * 668265263, 1);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
function fade(t) { return t*t*(3-2*t); }
function lerp(a,b,t){ return a+(b-a)*t; }
function valueNoise2D(x, z){
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = fade(xf), v = fade(zf);
  const n00 = hashLattice(xi, zi);
  const n10 = hashLattice(xi+1, zi);
  const n01 = hashLattice(xi, zi+1);
  const n11 = hashLattice(xi+1, zi+1);
  return lerp(lerp(n00,n10,u), lerp(n01,n11,u), v);
}
function fbm(x, z, octaves=4, lac=2.15, pers=0.52, baseFreq=1){
  let amp=1, freq=baseFreq, sum=0, norm=0;
  for(let i=0;i<octaves;i++){
    sum += valueNoise2D(x*freq, z*freq) * amp;
    norm += amp;
    amp *= pers;
    freq *= lac;
  }
  return sum / norm;
}
function pathCenterZ(worldX){
  return Math.sin(worldX*0.012)*32 + Math.sin(worldX*0.025 + 0.8)*9 + Math.cos(worldX*0.0065)*6;
}

// Chunk config — must match world squares layout
export const TERRAIN_CFG = {
  chunkSize: 200, // match SQUARE_SIZE for 1:1 squares → chunks
  segs: 64, // vertices per chunk side for heightmap (64 -> 65 verts) — finer for flat beach without uphill clipping
  get verts(){ return this.segs+1; },
};

// POI flatten cache — built from squares clearings
let poiFlattens = []; // [{ worldX, worldZ, radius, feather, centerH }]

// Meadow Camp custom sculpting — gentle terrain elevation
// Populated in buildChunks from square.terrain / square.elevation
let meadowHills = []; // [{ worldX, worldZ, height, radius, feather }]
let meadowBasins = []; // [{ worldX, worldZ, depth, radius, feather }]
let meadowPerimeterHills = []; // [{ worldX, worldZ, height, radius, feather }]
let meadowCampFlattens = []; // [{ worldX, worldZ, radius, feather, centerH }] — level camp pad
// Generic lake basins — every pond/murky_pool gets a bowl carve (replaces meadowBasins-only)
let lakeBasins = []; // [{ worldX, worldZ, depth, radius, beachRadius, blendRadius, waterY, kind, waterRadius }]
export function getLakeBasins(){ return lakeBasins; }

// Hillside height without any lake/basin carve — used to place waterY at downhill edge
export function getHillsideHeight(wx, wz) {
  const E = WORLD.ELEVATION;
  if (!E || !E.enabled) return 0;
  let h = fbm(wx*E.frequency, wz*E.frequency, E.octaves, E.lacunarity, E.persistence, 1) * E.amplitude;
  const ridge = 1 - Math.abs(fbm(wx*0.005, wz*0.005, 2, 2, 0.5, 1));
  h += ridge*ridge*5;
  if(h > 4 && E.terraceStep > 0.1){
    const terrace = Math.floor((h-4)/E.terraceStep)*E.terraceStep + 4;
    const frac = (h - terrace)/E.terraceStep;
    const blend = (frac*frac*(3-2*frac));
    const t = blend*E.terraceBlend + (1-E.terraceBlend);
    h = lerp(terrace, h, t*0.55 + 0.45);
  }
  for (const poi of poiFlattens) {
    const d = Math.hypot(wx - poi.worldX, wz - poi.worldZ);
    if (d < poi.radius + poi.feather) {
      const t = d <= poi.radius ? 1 : 1 - (d - poi.radius) / poi.feather;
      const smooth = t*t*(3-2*t);
      h = lerp(h, poi.centerH, smooth * 0.88);
    }
  }
  // Only hills (not basins) so waterY sits at natural slope base
  for (const hl of meadowHills) {
    const d = Math.hypot(wx - hl.worldX, wz - hl.worldZ);
    const f = smoothHillFactor(d, hl.radius, hl.feather);
    if (f > 0) h += hl.height * f * (1 - 0.15 * Math.sin(d * 0.35));
  }
  for (const ph of meadowPerimeterHills) {
    const d = Math.hypot(wx - ph.worldX, wz - ph.worldZ);
    const f = smoothHillFactor(d, ph.radius, ph.feather);
    if (f > 0) {
      const n = fbm(wx * 0.02, wz * 0.02, 2, 2, 0.5, 1) * 0.35 + 1;
      h += ph.height * f * n;
    }
  }
  for (const fl of meadowCampFlattens) {
    const d = Math.hypot(wx - fl.worldX, wz - fl.worldZ);
    const total = fl.radius + fl.feather;
    if (d >= total) continue;
    let t;
    if (d <= fl.radius) t = 1;
    else t = 1 - (d - fl.radius) / fl.feather;
    const smooth = t * t * (3 - 2 * t);
    h = lerp(h, fl.centerH, smooth);
  }
  return h;
}

function smoothHillFactor(dist, radius, feather) {
  const total = radius + feather;
  if (dist >= total) return 0;
  if (dist <= radius) return 1;
  const t = (dist - radius) / feather;
  return 1 - (t * t * (3 - 2 * t));
}

function applyMeadowSculpt(wx, wz, h) {
  // Prominent hill under stone ruins
  for (const hl of meadowHills) {
    const d = Math.hypot(wx - hl.worldX, wz - hl.worldZ);
    const f = smoothHillFactor(d, hl.radius, hl.feather);
    if (f > 0) h += hl.height * f * (1 - 0.15 * Math.sin(d * 0.35));
  }
  // Shallow basin under fishing pond
  for (const bs of meadowBasins) {
    const d = Math.hypot(wx - bs.worldX, wz - bs.worldZ);
    const f = smoothHillFactor(d, bs.radius, bs.feather);
    if (f > 0) h -= bs.depth * f;
  }
  // Rolling hills along zone perimeter to frame horizon
  for (const ph of meadowPerimeterHills) {
    const d = Math.hypot(wx - ph.worldX, wz - ph.worldZ);
    const f = smoothHillFactor(d, ph.radius, ph.feather);
    if (f > 0) {
      // gentle rolling with noise variation
      const n = fbm(wx * 0.02, wz * 0.02, 2, 2, 0.5, 1) * 0.35 + 1;
      h += ph.height * f * n;
    }
  }
  return h;
}

function applyCampFlatten(wx, wz, h) {
  // Smoothly flatten terrain inside Meadow Camp radius so tents sit level
  for (const fl of meadowCampFlattens) {
    const d = Math.hypot(wx - fl.worldX, wz - fl.worldZ);
    const total = fl.radius + fl.feather;
    if (d >= total) continue;
    let t;
    if (d <= fl.radius) t = 1;
    else t = 1 - (d - fl.radius) / fl.feather;
    // smoothstep for gentle blend
    const smooth = t * t * (3 - 2 * t);
    h = lerp(h, fl.centerH, smooth);
  }
  return h;
}

function applyLakeBasins(wx, wz, h) {
  // Absolute lake carve — hillside stays smooth, lakes carved analytically
  // Keeps every beach dead flat (wy+0.15) and avoids bilinear smear / overlap overwrite
  const WALL = 1.6;
  const baseH = h;
  let bestAbs = null; // { d, h }
  let bestBlend = null; // { d, lb, br, bl }
  for (const lb of lakeBasins) {
    const d = Math.hypot(wx - lb.worldX, wz - lb.worldZ);
    const br = lb.beachRadius ?? (lb.radius + 8);
    const bl = lb.blendRadius ?? (br + 10);
    if (d >= bl) continue;
    const wy = Number.isFinite(lb.waterY) ? lb.waterY : getHillsideHeight(lb.worldX, lb.worldZ);
    if (d < lb.radius) {
      const t = d / Math.max(1, lb.radius);
      const bowl = 1 - Math.pow(t, 2) * 0.18;
      const cand = wy - lb.depth * bowl;
      if (!bestAbs || d < bestAbs.d) bestAbs = { d, h: cand };
    } else if (d < lb.radius + WALL) {
      const t = (d - lb.radius) / WALL;
      const smooth = t * t * (3 - 2 * t);
      const edgeDepth = lb.depth * (1 - Math.pow(1, 2) * 0.18);
      const basinRim = wy - edgeDepth;
      const cand = lerp(basinRim, wy + 0.15, smooth);
      if (!bestAbs || d < bestAbs.d) bestAbs = { d, h: cand };
    } else if (d < br) {
      const cand = wy + 0.15;
      if (!bestAbs || d < bestAbs.d) bestAbs = { d, h: cand };
    } else {
      // blend ring
      if (!bestBlend || d < bestBlend.d) bestBlend = { d, lb, br, bl, wy };
    }
  }
  if (bestAbs) return bestAbs.h;
  if (bestBlend) {
    const t = (bestBlend.d - bestBlend.br) / Math.max(1, bestBlend.bl - bestBlend.br);
    const smooth = t * t * (3 - 2 * t);
    return lerp(bestBlend.wy + 0.15, baseH, smooth);
  }
  return h;
}

export function isInLake(wx, wz) {
  for (const lb of lakeBasins) {
    const r = lb.waterRadius ?? lb.radius;
    if (Math.hypot(wx - lb.worldX, wz - lb.worldZ) < r + 0.6) return true;
  }
  return false;
}
export function getLakeAt(wx, wz) {
  for (const lb of lakeBasins) {
    const r = lb.waterRadius ?? lb.radius;
    if (Math.hypot(wx - lb.worldX, wz - lb.worldZ) < r + 0.6) return lb;
  }
  return null;
}
export function getWaterLevel(wx, wz) {
  const lb = getLakeAt(wx, wz);
  if (!lb) return null;
  if (Number.isFinite(lb.waterY)) return lb.waterY;
  // Fallback for legacy basins without waterY
  const baseH = getTerrainHeight(lb.worldX, lb.worldZ);
  return baseH + lb.depth * 0.62 + 0.45;
}

function computePOICenterHeight(worldX, worldZ) {
  const E = WORLD.ELEVATION;
  let h = fbm(worldX*E.frequency, worldZ*E.frequency, E.octaves, E.lacunarity, E.persistence, 1) * E.amplitude;
  const ridge = 1 - Math.abs(fbm(worldX*0.005, worldZ*0.005, 2, 2, 0.5, 1));
  h += ridge*ridge*5;
  if(h > 4 && E.terraceStep > 0.1){
    const terrace = Math.floor((h-4)/E.terraceStep)*E.terraceStep + 4;
    const frac = (h - terrace)/E.terraceStep;
    const blend = (frac*frac*(3-2*frac));
    const t = blend*E.terraceBlend + (1-E.terraceBlend);
    h = lerp(terrace, h, t*0.55 + 0.45);
  }
  return h;
}

class TerrainChunk {
  constructor(cx, cz, originX, originZ){
    this.cx=cx; this.cz=cz;
    this.originX=originX; this.originZ=originZ;
    this.centerX=originX+TERRAIN_CFG.chunkSize/2;
    this.centerZ=originZ+TERRAIN_CFG.chunkSize/2;
    this.heights = new Float32Array(TERRAIN_CFG.verts * TERRAIN_CFG.verts);
    this.splat = new Float32Array(TERRAIN_CFG.verts * TERRAIN_CFG.verts * 4);
    this.dirty=true;
  }
  idx(ix,iz){ return iz*TERRAIN_CFG.verts + ix; }
  bake(worldBounds){
    const E=WORLD.ELEVATION;
    for(let iz=0; iz<TERRAIN_CFG.verts; iz++){
      for(let ix=0; ix<TERRAIN_CFG.verts; ix++){
        const wx = this.originX + (ix/TERRAIN_CFG.segs)*TERRAIN_CFG.chunkSize;
        const wz = this.originZ + (iz/TERRAIN_CFG.segs)*TERRAIN_CFG.chunkSize;
        let h=0;
        if(E && E.enabled){
          h = fbm(wx*E.frequency, wz*E.frequency, E.octaves, E.lacunarity, E.persistence, 1) * E.amplitude;
          const ridge = 1 - Math.abs(fbm(wx*0.005, wz*0.005, 2, 2, 0.5, 1));
          h += ridge*ridge*5;
          if(h > 4 && E.terraceStep > 0.1){
            const terrace = Math.floor((h-4)/E.terraceStep)*E.terraceStep + 4;
            const frac = (h - terrace)/E.terraceStep;
            const blend = (frac*frac*(3-2*frac));
            const t = blend*E.terraceBlend + (1-E.terraceBlend);
            h = lerp(terrace, h, t*0.55 + 0.45);
          }
          // POI flatten — keep pond/ruin/clearing pads flat so they don't clip
          for (const poi of poiFlattens) {
            const d = Math.hypot(wx - poi.worldX, wz - poi.worldZ);
            if (d < poi.radius + poi.feather) {
              const t = d <= poi.radius ? 1 : 1 - (d - poi.radius) / poi.feather;
              const smooth = t*t*(3-2*t);
              h = lerp(h, poi.centerH, smooth * 0.88);
            }
          }
          // Meadow Camp custom sculpt: ruins hill, pond basin, perimeter rolling hills (override flatten where needed)
          h = applyMeadowSculpt(wx, wz, h);
          // NOTE: lake basins are applied analytically after sampling baked hillside
          // to avoid bilinear smear of the beach (wall 1.6m < cell 3m) — see getTerrainHeight()
          // Smoothly flatten terrain heightmap inside Meadow Camp radius so camp ground and tents sit on level terrain
          h = applyCampFlatten(wx, wz, h);
          if(worldBounds){
            const eastInner = worldBounds.maxX - E.borderWidth;
            const westInner = worldBounds.minX + E.borderWidth;
            const southInner = worldBounds.maxZ - E.borderWidth;
            const northInner = worldBounds.minZ + E.borderWidth;
            const dx = wx > eastInner ? wx - eastInner : wx < westInner ? westInner - wx : 0;
            const dz = wz > southInner ? wz - southInner : wz < northInner ? northInner - wz : 0;
            const edge = Math.max(dx, dz);
            if(edge > 0){
              const t = Math.min(1, edge / E.borderWidth);
              const shore = Math.pow(t*t*(3-2*t), 1.35);
              const jag = fbm(wx*0.018, wz*0.018, 2, 2, 0.5, 1)*1.1;
              const waterLevel = -14.8;
              h = lerp(h, waterLevel + jag * 0.7, shore * 0.92);
            }
          }
        }
        this.heights[this.idx(ix,iz)]=h;
        // splat: low plains, mid forest, high desert, peak outpost
        let w0=0,w1=0,w2=0,w3=0;
        if(h<1) w0=1;
        else if(h<5){ w0=1-(h-1)/4; w1=(h-1)/4; }
        else if(h<9){ w1=1-(h-5)/4; w2=(h-5)/4; }
        else if(h<13){ w2=1-(h-9)/4; w3=(h-9)/4; }
        else w3=1;
        const sum=w0+w1+w2+w3||1;
        const off=this.idx(ix,iz)*4;
        this.splat[off]=w0/sum; this.splat[off+1]=w1/sum; this.splat[off+2]=w2/sum; this.splat[off+3]=w3/sum;
      }
    }
    this.dirty=false;
  }
  sample(lx,lz){
    const u = lx / TERRAIN_CFG.chunkSize * TERRAIN_CFG.segs;
    const v = lz / TERRAIN_CFG.chunkSize * TERRAIN_CFG.segs;
    const ix = Math.floor(u), iz = Math.floor(v);
    const fx = u - ix, fz = v - iz;
    const ix0 = Math.max(0, Math.min(TERRAIN_CFG.segs, ix));
    const ix1 = Math.max(0, Math.min(TERRAIN_CFG.segs, ix+1));
    const iz0 = Math.max(0, Math.min(TERRAIN_CFG.segs, iz));
    const iz1 = Math.max(0, Math.min(TERRAIN_CFG.segs, iz+1));
    const h00=this.heights[this.idx(ix0,iz0)], h10=this.heights[this.idx(ix1,iz0)], h01=this.heights[this.idx(ix0,iz1)], h11=this.heights[this.idx(ix1,iz1)];
    const hx0=lerp(h00,h10,fx), hx1=lerp(h01,h11,fx);
    return lerp(hx0,hx1,fz);
  }
  sampleWorld(wx,wz){
    const lx=wx-this.originX, lz=wz-this.originZ;
    if(lx<0||lx>TERRAIN_CFG.chunkSize||lz<0||lz>TERRAIN_CFG.chunkSize) return null;
    return this.sample(lx,lz);
  }
}

// Global terrain cache
let chunksByKey=new Map();
let chunksList=[];
let bakedBounds=null;

function buildChunks(squares){
  let minC=Infinity,maxC=-Infinity,minR=Infinity,maxR=-Infinity;
  for(const sq of squares){
    const c = sq.grid?.col ?? sq.col;
    const r = sq.grid?.row ?? sq.row;
    if(Number.isFinite(c) && Number.isFinite(r)){ minC=Math.min(minC,c); maxC=Math.max(maxC,c); minR=Math.min(minR,r); maxR=Math.max(maxR,r); }
  }
  if(!Number.isFinite(minC)){ minC=0; maxC=3; minR=0; maxR=3; }
  const halfX = ((maxC-minC+1)*200)/2;
  const halfZ = ((maxR-minR+1)*200)/2;
  // Store true world extents (world is offset, e.g. 0..3 gives -100..700, center 300)
  const minX = minC*200 - 100;
  const maxX = maxC*200 + 100;
  const minZ = minR*200 - 100;
  const maxZ = maxR*200 + 100;
  bakedBounds={ halfX, halfZ, minX, maxX, minZ, maxZ };
  // Build POI flatten list from clearings + big ponds/ruins
  poiFlattens = [];
  meadowHills = [];
  meadowBasins = [];
  meadowPerimeterHills = [];
  meadowCampFlattens = [];
  lakeBasins = [];
  for (const sq of squares) {
    const centerX = (sq.grid?.col ?? sq.col) * 200;
    const centerZ = (sq.grid?.row ?? sq.row) * 200;
    const clearings = sq.clearings || [];
    for (const cl of clearings) {
      const worldX = centerX + cl.x;
      const worldZ = centerZ + cl.z;
      const r = cl.r || 10;
      // Feather 7u for smooth blend into surrounding terrain
      poiFlattens.push({ worldX, worldZ, radius: r, feather: 8, centerH: computePOICenterHeight(worldX, worldZ) });
    }
    // Meadow Camp gentle terrain elevation: hill at ruins, basin at pond, perimeter rolling hills
    const terr = sq.terrain || sq.elevation || null;
    if (terr) {
      // Prominent hill — raise stone ruins
      const hillSrc = terr.ruinsHill || terr.hill || terr.hillAtRuins;
      if (hillSrc && Number.isFinite(hillSrc.x) && Number.isFinite(hillSrc.z)) {
        const wx = centerX + hillSrc.x;
        const wz = centerZ + hillSrc.z;
        meadowHills.push({
          worldX: wx,
          worldZ: wz,
          height: Number.isFinite(hillSrc.height) ? hillSrc.height : 9,
          radius: hillSrc.radius || 22,
          feather: hillSrc.feather || 16,
        });
      }
      if (Array.isArray(terr.hills)) {
        for (const hs of terr.hills) {
          if (!Number.isFinite(hs.x) || !Number.isFinite(hs.z)) continue;
          meadowHills.push({
            worldX: centerX + hs.x,
            worldZ: centerZ + hs.z,
            height: hs.height || 8,
            radius: hs.radius || 20,
            feather: hs.feather || 14,
          });
        }
      }
      // Shallow basin — recess fishing pond (skip if same pond will be handled as absolute lake to avoid double-carve)
      const basinSrc = terr.pondBasin || terr.basin || terr.basinAtPond;
      if (basinSrc && Number.isFinite(basinSrc.x) && Number.isFinite(basinSrc.z)) {
        const wx = centerX + basinSrc.x;
        const wz = centerZ + basinSrc.z;
        const isLakePondDup =
          (sq.id === 'meadow_camp' && basinSrc.x === -62 && basinSrc.z === -62) ||
          (sq.id === 'cinder_camp' && basinSrc.x === 62 && basinSrc.z === 62);
        if (!isLakePondDup) {
          meadowBasins.push({
            worldX: wx,
            worldZ: wz,
            depth: Number.isFinite(basinSrc.depth) ? basinSrc.depth : 5,
            radius: basinSrc.radius || 18,
            feather: basinSrc.feather || 12,
          });
        }
      }
      if (Array.isArray(terr.basins)) {
        for (const bs of terr.basins) {
          if (!Number.isFinite(bs.x) || !Number.isFinite(bs.z)) continue;
          const isLakeDup =
            (sq.id === 'meadow_camp' && bs.x === -62 && bs.z === -62) ||
            (sq.id === 'cinder_camp' && bs.x === 62 && bs.z === 62);
          if (isLakeDup) continue;
          meadowBasins.push({
            worldX: centerX + bs.x,
            worldZ: centerZ + bs.z,
            depth: bs.depth || 4,
            radius: bs.radius || 16,
            feather: bs.feather || 12,
          });
        }
      }
      // Perimeter rolling hills — frame horizon
      const periList = terr.perimeterHills || terr.perimeter || terr.rollingHills || [];
      if (Array.isArray(periList)) {
        for (const ph of periList) {
          if (!Number.isFinite(ph.x) || !Number.isFinite(ph.z)) continue;
          meadowPerimeterHills.push({
            worldX: centerX + ph.x,
            worldZ: centerZ + ph.z,
            height: ph.height || 4,
            radius: ph.radius || 22,
            feather: ph.feather || 16,
          });
        }
      }
    }
    // Generic lake basins — every pond/murky_pool gets absolute-level bowl (replaces subtractive carve)
    const exactList = (sq.scenery && sq.scenery.exact) || [];
    for (const it of exactList) {
      if ((it.kind === 'pond' || it.kind === 'murky_pool') && Number.isFinite(it.x) && Number.isFinite(it.z)) {
        const wx = centerX + it.x;
        const wz = centerZ + it.z;
        const waterR = it.radius || (it.kind === 'pond' ? 12 : 10);
        const depth = it.kind === 'pond' ? 4.6 : 3.4;
        const radius = waterR;
        const beachRadius = waterR + 8; // sandy shore ring — must cover visual sand (r*1.18 ≈ r+1.8 to r+3)
        const blendRadius = beachRadius + 10; // smoothstep back to hillside
        // waterY at downhill/dock edge so lake sits at base of slope
        let waterY = null;
        let nearestDock = null;
        let minDockDist = Infinity;
        for (const cand of exactList) {
          if (cand.kind !== 'dock' || !Number.isFinite(cand.x) || !Number.isFinite(cand.z)) continue;
          const d = Math.hypot(cand.x - it.x, cand.z - it.z);
          if (d < minDockDist) { minDockDist = d; nearestDock = cand; }
        }
        if (nearestDock && minDockDist < waterR + 18) {
          const dwx = centerX + nearestDock.x;
          const dwz = centerZ + nearestDock.z;
          waterY = getHillsideHeight(dwx, dwz);
        } else {
          // Sample 12 points around rim to find lowest hillside (natural downhill)
          let best = Infinity;
          const samples = 12;
          for (let s = 0; s < samples; s++) {
            const ang = (s / samples) * Math.PI * 2;
            const sx = wx + Math.cos(ang) * (waterR + 1.5);
            const sz = wz + Math.sin(ang) * (waterR + 1.5);
            const h = getHillsideHeight(sx, sz);
            if (h < best) best = h;
          }
          waterY = Number.isFinite(best) ? best : getHillsideHeight(wx, wz);
        }
        lakeBasins.push({ worldX: wx, worldZ: wz, depth, radius, beachRadius, blendRadius, waterY, kind: it.kind, waterRadius: waterR, squareId: sq.id });
      }
    }
    // Smoothly flatten the terrain heightmap inside the starter camps so tents sit on level terrain (Meadow & Cinder)
    if (sq.id === 'meadow_camp' || sq.id === 'cinder_camp') {
      const campWorldX = centerX + (sq.spawnPoint?.x ?? sq.groundTexture?.center?.x ?? 0);
      const campWorldZ = centerZ + (sq.spawnPoint?.z ?? sq.groundTexture?.center?.z ?? 0);
      const campRadius = sq.groundTexture?.radius ?? sq.safeZoneRadius ?? 24;
      const campFeather = sq.groundTexture?.blendRadius ?? sq.groundTexture?.feather ?? 8;
      const campCenterH = computePOICenterHeight(campWorldX, campWorldZ);
      meadowCampFlattens.push({ worldX: campWorldX, worldZ: campWorldZ, radius: campRadius, feather: campFeather, centerH: campCenterH });
    }
  }
  chunksByKey.clear(); chunksList=[];
  for(let r=minR; r<=maxR; r++){
    for(let c=minC; c<=maxC; c++){
      const originX = c*200 - 100;
      const originZ = r*200 - 100;
      const ch=new TerrainChunk(c,r,originX,originZ);
      ch.bake(bakedBounds);
      const key=`${c},${r}`;
      chunksByKey.set(key,ch);
      chunksList.push(ch);
    }
  }
  return { chunksList, chunksByKey, bakedBounds };
}

let terrainReady=false;
export function ensureTerrain(squares){
  if(terrainReady) return { chunksList, chunksByKey, bakedBounds };
  if(!squares || squares.length===0) return null;
  buildChunks(squares);
  terrainReady=true;
  return { chunksList, chunksByKey, bakedBounds };
}

export function getTerrainHeight(wx,wz){
  const E=WORLD.ELEVATION;
  if(!E || !E.enabled) return 0;
  // POI flatten fallback for outside baked chunks
  let fallbackPOIH = null;
  let fallbackPOIT = 0;
  for (const poi of poiFlattens) {
    const d = Math.hypot(wx - poi.worldX, wz - poi.worldZ);
    if (d < poi.radius + poi.feather) {
      const t = d <= poi.radius ? 1 : 1 - (d - poi.radius) / poi.feather;
      const smooth = t*t*(3-2*t);
      if (smooth > fallbackPOIT) { fallbackPOIT = smooth; fallbackPOIH = poi.centerH; }
    }
  }
  const col=Math.floor((wx+100)/200);
  const row=Math.floor((wz+100)/200);
  const key=`${col},${row}`;
  let ch=chunksByKey.get(key);
  if(ch){
    let bh=ch.sampleWorld(wx,wz);
    if(bh!==null) {
      // Baked hillside already includes border fade; lakes are carved analytically on top
      // to keep beach dead flat (not re-faded by border) and avoid bilinear smear
      return applyLakeBasins(wx, wz, bh);
    }
  }
  let h = fbm(wx*E.frequency, wz*E.frequency, E.octaves, E.lacunarity, E.persistence, 1) * E.amplitude;
  const ridge = 1 - Math.abs(fbm(wx*0.005, wz*0.005, 2, 2, 0.5, 1));
  h += ridge*ridge*5;
  if(h > 4 && E.terraceStep > 0.1){
    const terrace = Math.floor((h-4)/E.terraceStep)*E.terraceStep + 4;
    const frac = (h - terrace)/E.terraceStep;
    const blend = (frac*frac*(3-2*frac));
    const t = blend*E.terraceBlend + (1-E.terraceBlend);
    h = lerp(terrace, h, t*0.55 + 0.45);
  }
  if (fallbackPOIH !== null) {
    h = lerp(h, fallbackPOIH, fallbackPOIT * 0.88);
  }
  // Meadow custom sculpt fallback (when not baked)
  h = applyMeadowSculpt(wx, wz, h);
  h = applyLakeBasins(wx, wz, h);
  h = applyCampFlatten(wx, wz, h);
  if(bakedBounds){
    const eastInner = bakedBounds.maxX - E.borderWidth;
    const westInner = bakedBounds.minX + E.borderWidth;
    const southInner = bakedBounds.maxZ - E.borderWidth;
    const northInner = bakedBounds.minZ + E.borderWidth;
    const dx = wx > eastInner ? wx - eastInner : wx < westInner ? westInner - wx : 0;
    const dz = wz > southInner ? wz - southInner : wz < northInner ? northInner - wz : 0;
    const edge = Math.max(dx, dz);
    if(edge > 0){
      const t = Math.min(1, edge / E.borderWidth);
      const shore = Math.pow(t*t*(3-2*t), 1.35);
      const jag = fbm(wx*0.018, wz*0.018, 2, 2, 0.5, 1)*1.1;
      const waterLevel = -14.8;
      h = lerp(h, waterLevel + jag * 0.7, shore * 0.92);
    }
  }
  return h;
}

export function getTerrainNormal(wx,wz, eps=0.6){
  const hL=getTerrainHeight(wx-eps,wz), hR=getTerrainHeight(wx+eps,wz);
  const hD=getTerrainHeight(wx,wz-eps), hU=getTerrainHeight(wx,wz+eps);
  const dx=(hR-hL)/(2*eps), dz=(hU-hD)/(2*eps);
  const len=Math.hypot(dx,1,dz);
  return { x:-dx/len, y:1/len, z:-dz/len, slope: Math.hypot(dx,dz) };
}

export function isTerrainSteep(wx,wz){
  return getTerrainNormal(wx,wz).slope >= (WORLD.ELEVATION?.maxSlope ?? 0.95);
}

export function serializeTerrain(){
  return {
    version:2,
    cfg:{ chunkSize:TERRAIN_CFG.chunkSize, segs:TERRAIN_CFG.segs },
    chunks: chunksList.map(c=>({
      key:`${c.cx},${c.cz}`,
      cx:c.cx, cz:c.cz,
      originX:c.originX, originZ:c.originZ,
      heights: Array.from(c.heights),
      splat: Array.from(c.splat),
    }))
  };
}
export function deserializeTerrain(data){
  if(!data || !Array.isArray(data.chunks)) return false;
  for(const cd of data.chunks){
    const key=`${cd.cx},${cd.cz}`;
    let ch=chunksByKey.get(key);
    if(!ch) continue;
    if(cd.heights) ch.heights.set(cd.heights);
    if(cd.splat) ch.splat.set(cd.splat);
  }
  return true;
}

export function getChunks(){ return chunksList; }
export function getChunk(key){ return chunksByKey.get(key); }
