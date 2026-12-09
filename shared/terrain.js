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
  segs: 32, // vertices per chunk side for heightmap (32 -> 33 verts)
  get verts(){ return this.segs+1; },
};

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
  bake(worldBounds, campPlateaus, campTargets){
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
          // paths disabled — will be redesigned later
          // const dPath = Math.abs(wz - pathCenterZ(wx));
          // if(dPath < E.pathHalfWidth + 2.4){
          //   const pathH = 1.2 + fbm(wx*0.03, wz*0.03, 2, 2, 0.5, 1)*0.6;
          //   const blend = 1 - Math.max(0, Math.min(1, (dPath - (E.pathHalfWidth-1.2)) / 2.4));
          //   const s = blend*blend*(3-2*blend);
          //   h = lerp(h, pathH, s*0.92);
          // }
          if(worldBounds){
            const dx = Math.max(0, Math.abs(wx) - (worldBounds.halfX - E.borderWidth));
            const dz = Math.max(0, Math.abs(wz) - (worldBounds.halfZ - E.borderWidth));
            const edge = Math.max(dx, dz);
            if(edge > 0){
              const t = Math.min(1, edge / E.borderWidth);
              const steep = Math.pow(t*t*(3-2*t), 1.85);
              const jag = fbm(wx*0.018, wz*0.018, 2, 2, 0.5, 1)*3 + fbm(wx*0.04, wz*0.04, 2, 2, 0.5, 1)*1.2;
              h += steep * E.borderHeight + t*4 + jag * t * 0.6;
            }
          }
          if(campPlateaus && campTargets){
            for(let ci=0; ci<campPlateaus.length; ci++){
              const cp=campPlateaus[ci];
              const dist=Math.hypot(wx-cp.wx, wz-cp.wz);
              if(dist < cp.r){
                const target=campTargets[ci];
                let blend = dist <= cp.innerR ? 1 : 1 - (dist - cp.innerR)/(cp.r - cp.innerR);
                blend = blend*blend*(3-2*blend);
                // softer plateau — 0.85 inner, feathered edge
                const strength = dist <= cp.innerR ? 0.88 : 0.88 * blend;
                h = lerp(h, target, strength);
              }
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
    // bilinear from local 0..chunkSize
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
  // determine bounds from squares (support both raw defs with grid and compiled with col/row)
  let minC=Infinity,maxC=-Infinity,minR=Infinity,maxR=-Infinity;
  for(const sq of squares){
    const c = sq.grid?.col ?? sq.col;
    const r = sq.grid?.row ?? sq.row;
    if(Number.isFinite(c) && Number.isFinite(r)){ minC=Math.min(minC,c); maxC=Math.max(maxC,c); minR=Math.min(minR,r); maxR=Math.max(maxR,r); }
  }
  if(!Number.isFinite(minC)){ minC=0; maxC=3; minR=0; maxR=3; }
  const halfX = ((maxC-minC+1)*200)/2;
  const halfZ = ((maxR-minR+1)*200)/2;
  bakedBounds={ halfX, halfZ };
  chunksByKey.clear(); chunksList=[];
  // camp plateaus for flattening
  const campPlateaus = [];
  for(const sq of squares){
    if(sq.type==='camp'){
      let wx,wz,rad;
      if(sq.safeZone){ wx=sq.safeZone.worldX; wz=sq.safeZone.worldZ; rad=sq.safeZone.radius; }
      else if(sq.spawnPoint){ const cx=(sq.grid?.col??sq.col)*200; const cz=(sq.grid?.row??sq.row)*200; wx=cx+(sq.spawnPoint.x||0); wz=cz+(sq.spawnPoint.z||0); rad=sq.safeZoneRadius||24; }
      else continue;
      // wider gentle falloff (24→42) prevents visible plateau ring / mesa wall
      campPlateaus.push({ wx, wz, r:(rad||24)+18, innerR: (rad||24)-2 });
    }
  }
  // camp plateaus: flatten to natural center height (no mesa) — smooths camp so tents don't clip
  let campTargets = null;
  if(campPlateaus.length && WORLD.ELEVATION?.enabled){
    campTargets = campPlateaus.map(p=>{
      let h = fbm(p.wx*WORLD.ELEVATION.frequency, p.wz*WORLD.ELEVATION.frequency, WORLD.ELEVATION.octaves, WORLD.ELEVATION.lacunarity, WORLD.ELEVATION.persistence, 1) * WORLD.ELEVATION.amplitude;
      const ridge = 1 - Math.abs(fbm(p.wx*0.005, p.wz*0.005, 2, 2, 0.5, 1));
      h += ridge*ridge*5;
      if(h > 4 && WORLD.ELEVATION.terraceStep > 0.1){
        const terrace = Math.floor((h-4)/WORLD.ELEVATION.terraceStep)*WORLD.ELEVATION.terraceStep + 4;
        const frac = (h - terrace)/WORLD.ELEVATION.terraceStep;
        const blend = (frac*frac*(3-2*frac));
        const t = blend*WORLD.ELEVATION.terraceBlend + (1-WORLD.ELEVATION.terraceBlend);
        h = lerp(terrace, h, t*0.55 + 0.45);
      }
      // no path/border at camp centers — use natural height, keeps plateau at valley level not raised mesa
      return h;
    });
  }
  for(let r=minR; r<=maxR; r++){
    for(let c=minC; c<=maxC; c++){
      const originX = c*200 - 100;
      const originZ = r*200 - 100;
      const ch=new TerrainChunk(c,r,originX,originZ);
      ch.bake(bakedBounds, campPlateaus, campTargets);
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
  // fast path: find chunk
  // worldToGrid with 200 size
  const col=Math.floor((wx+100)/200);
  const row=Math.floor((wz+100)/200);
  const key=`${col},${row}`;
  let ch=chunksByKey.get(key);
  if(ch){
    const h=ch.sampleWorld(wx,wz);
    if(h!==null) return h;
  }
  // fallback to direct FBM (for out-of-bounds probes)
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
  const dPath = Math.abs(wz - pathCenterZ(wx));
  if(dPath < E.pathHalfWidth + 2.4){
    const pathH = 1.2 + fbm(wx*0.03, wz*0.03, 2, 2, 0.5, 1)*0.6;
    const blend = 1 - Math.max(0, Math.min(1, (dPath - (E.pathHalfWidth-1.2)) / 2.4));
    const s = blend*blend*(3-2*blend);
    h = lerp(h, pathH, s*0.92);
  }
  if(bakedBounds){
    const dx = Math.max(0, Math.abs(wx) - (bakedBounds.halfX - E.borderWidth));
    const dz = Math.max(0, Math.abs(wz) - (bakedBounds.halfZ - E.borderWidth));
    const edge = Math.max(dx, dz);
    if(edge > 0){
      const t = Math.min(1, edge / E.borderWidth);
      const steep = Math.pow(t*t*(3-2*t), 1.85);
      const jag = fbm(wx*0.018, wz*0.018, 2, 2, 0.5, 1)*3 + fbm(wx*0.04, wz*0.04, 2, 2, 0.5, 1)*1.2;
      h += steep * E.borderHeight + t*4 + jag * t * 0.6;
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

// Serialization for editor save/load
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
