/**
 * Shared Square-Grid World Compiler, Validator & Spatial Math
 *
 * Imported by BOTH the authoritative server and the Three.js client so they
 * agree exactly on square layouts, seeded scatter, colliders, safe zones,
 * team camp spawns, and outer world boundaries.
 *
 * Grid coordinate convention:
 *   - Columns (`col`) run west (-X) to east (+X), including negative values.
 *   - Rows (`row`) run north (-Z) to south (+Z), including negative values.
 *   - Square center in world space: (col * SQUARE_SIZE, row * SQUARE_SIZE).
 *   - Every position inside a square data file is measured from that center.
 */

import {
  MONSTER_TYPES,
  PATH_DIRECTIONS,
  SCENERY_KINDS,
  TEAMS,
  VALID_WEAPONS,
  WORLD,
  getTeamIdForRace,
  validateAppearance,
} from './constants.js';
import { MAP_SQUARES } from './squares/index.js';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Fast deterministic FNV-1a 32-bit string hash for per-square RNG seeds. */
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic seeded PRNG (Mulberry32). */
export function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Elevation: Hordes.io low-poly stylized heightfield ──
// Deterministic value-noise with smoothstep, octave stacking, plateaus & border cliffs.
function hashLattice(x, z) {
  // 2D hash from world integer lattice
  let h = Math.imul(x * 374761393, 1) ^ Math.imul(z * 668265263, 1);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h >>> 0) / 4294967295) * 2 - 1; // [-1,1]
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
  const nx0 = lerp(n00, n10, u);
  const nx1 = lerp(n01, n11, u);
  return lerp(nx0, nx1, v);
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
  // winding sinusoidal road, west→east across entire world
  return Math.sin(worldX*0.012)*32 + Math.sin(worldX*0.025 + 0.8)*9 + Math.cos(worldX*0.0065)*6;
}
export function getGroundHeight(worldX, worldZ){
  const E = WORLD.ELEVATION;
  if(!E || !E.enabled) return 0;
  // Large rolling base
  let h = fbm(worldX*E.frequency, worldZ*E.frequency, E.octaves, E.lacunarity, E.persistence, 1) * E.amplitude;
  // Ridge boost for valleys
  const ridge = 1 - Math.abs(fbm(worldX*0.005, worldZ*0.005, 2, 2, 0.5, 1));
  h += ridge*ridge*5;
  // Terrace plateaus every terraceStep meters (Hordes flats)
  if(h > 4 && E.terraceStep > 0.1){
    const terrace = Math.floor((h-4)/E.terraceStep)*E.terraceStep + 4;
    const frac = (h - terrace)/E.terraceStep;
    const blend = (frac*frac*(3-2*frac)); // smoothstep
    const t = blend*E.terraceBlend + (1-E.terraceBlend);
    h = lerp(terrace, h, t*0.55 + 0.45);
  }
  // Flatten camp safe zones to stable plateaus (prevents spawning in -14m valley)
  try {
    const wd = typeof cachedWorld !== 'undefined' && cachedWorld ? cachedWorld : null;
    const zones = wd ? wd.safeZones : [];
    for (const sz of zones) {
      const d = Math.hypot(worldX - sz.worldX, worldZ - sz.worldZ);
      const r = sz.radius + 8; // 8m feather
      if (d < r) {
        const t = 1 - Math.max(0, Math.min(1, (d - (sz.radius - 2)) / 8));
        const s = t*t*(3-2*t);
        // Target flat height: average ground height at zone center smoothed
        const centerH = fbm(sz.worldX*E.frequency, sz.worldZ*E.frequency, E.octaves, E.lacunarity, E.persistence, 1) * E.amplitude * 0.15;
        h = lerp(h, centerH, s*0.96);
        break;
      }
    }
  } catch(e){}
  // Flatten sinusoidal path
  const dPath = Math.abs(worldZ - pathCenterZ(worldX));
  if(dPath < E.pathHalfWidth + 2.4){
    const pathH = 1.2 + fbm(worldX*0.03, worldZ*0.03, 2, 2, 0.5, 1)*0.6;
    const blend = 1 - Math.max(0, Math.min(1, (dPath - (E.pathHalfWidth-1.2)) / 2.4));
    const s = blend*blend*(3-2*blend);
    h = lerp(h, pathH, s*0.92);
  }
  // Angular outer border cliffs
  const bounds = getWorldBoundsApprox();
  if(bounds){
    const dx = Math.max(0, Math.abs(worldX) - (bounds.halfX - E.borderWidth));
    const dz = Math.max(0, Math.abs(worldZ) - (bounds.halfZ - E.borderWidth));
    const edge = Math.max(dx, dz);
    if(edge > 0){
      const t = Math.min(1, edge / E.borderWidth);
      const steep = Math.pow(t*t*(3-2*t), 1.85);
      const jag = fbm(worldX*0.018, worldZ*0.018, 2, 2, 0.5, 1)*3 + fbm(worldX*0.04, worldZ*0.04, 2, 2, 0.5, 1)*1.2;
      h += steep * E.borderHeight + t*4 + jag * t * 0.6;
    }
  }
  return h;
}
// Approximate world bounds for border calc before full world built (cached)
let _approxBounds = null;
function getWorldBoundsApprox(){
  if(_approxBounds) return _approxBounds;
  // Fallback: compute from MAP_SQUARES grid extents if cachedWorld not yet built
  try{
    if(typeof MAP_SQUARES !== 'undefined' && MAP_SQUARES.length){
      let minC=Infinity,maxC=-Infinity,minR=Infinity,maxR=-Infinity;
      for(const sq of MAP_SQUARES){ if(Number.isFinite(sq.grid.col)){ minC=Math.min(minC,sq.grid.col); maxC=Math.max(maxC,sq.grid.col); minR=Math.min(minR,sq.grid.row); maxR=Math.max(maxR,sq.grid.row); } }
      if(Number.isFinite(minC)){
        const halfX = ((maxC - minC + 1)*WORLD.SQUARE_SIZE)/2;
        const halfZ = ((maxR - minR + 1)*WORLD.SQUARE_SIZE)/2;
        _approxBounds = { halfX, halfZ };
        return _approxBounds;
      }
    }
  }catch(e){}
  return { halfX: 400, halfZ: 400 };
}
export function getGroundNormal(worldX, worldZ, eps=0.6){
  const hL = getGroundHeight(worldX-eps, worldZ);
  const hR = getGroundHeight(worldX+eps, worldZ);
  const hD = getGroundHeight(worldX, worldZ-eps);
  const hU = getGroundHeight(worldX, worldZ+eps);
  const dx = (hR - hL)/(2*eps);
  const dz = (hU - hD)/(2*eps);
  // normal = (-dx, 1, -dz).normalized
  const len = Math.hypot(dx, 1, dz);
  return { x: -dx/len, y: 1/len, z: -dz/len, slope: Math.hypot(dx, dz) };
}
export function getGroundSlope(worldX, worldZ){
  return getGroundNormal(worldX, worldZ).slope;
}

export function gridKey(col, row) {
  return `${col},${row}`;
}

export function squareCenter(col, row) {
  return {
    x: col * WORLD.SQUARE_SIZE,
    z: row * WORLD.SQUARE_SIZE,
  };
}

export function worldToGrid(x, z) {
  return {
    col: Math.floor((x + WORLD.SQUARE_HALF) / WORLD.SQUARE_SIZE),
    row: Math.floor((z + WORLD.SQUARE_HALF) / WORLD.SQUARE_SIZE),
  };
}

/**
 * Validate an array of square data definitions and return clear human-readable errors.
 * Called on server startup so mistakes in square data files are caught immediately.
 */
export function validateSquares(squareDefs = MAP_SQUARES) {
  const errors = [];
  const half = WORLD.SQUARE_HALF;

  if (!Array.isArray(squareDefs) || squareDefs.length === 0) {
    return { ok: false, errors: ['Map square registry is empty; register at least one square.'] };
  }

  const seenIds = new Map();
  const seenGrid = new Map();
  const seenNpcIds = new Map();

  for (let i = 0; i < squareDefs.length; i++) {
    const sq = squareDefs[i];
    const tag = sq && typeof sq.id === 'string' && sq.id.trim() ? `square "${sq.id}"` : `square #${i}`;

    if (!sq || typeof sq !== 'object') {
      errors.push(`${tag}: definition must be an object.`);
      continue;
    }

    if (typeof sq.id !== 'string' || sq.id.trim().length === 0) {
      errors.push(`${tag}: missing non-empty string "id".`);
    } else if (seenIds.has(sq.id)) {
      errors.push(`Duplicate square id "${sq.id}" (already defined at index ${seenIds.get(sq.id)}).`);
    } else {
      seenIds.set(sq.id, i);
    }

    if (typeof sq.name !== 'string' || sq.name.trim().length === 0) {
      errors.push(`${tag}: missing non-empty display "name".`);
    }

    if (
      !sq.grid ||
      !Number.isInteger(sq.grid.col) ||
      !Number.isInteger(sq.grid.row)
    ) {
      errors.push(`${tag}: "grid" must have integer { col, row } (negatives allowed).`);
    } else {
      const k = gridKey(sq.grid.col, sq.grid.row);
      if (seenGrid.has(k)) {
        errors.push(
          `Duplicate grid position (${sq.grid.col}, ${sq.grid.row}): "${sq.id}" overlaps "${seenGrid.get(k)}".`,
        );
      } else {
        seenGrid.set(k, sq.id || `#${i}`);
      }
    }

    if (sq.type !== 'camp' && sq.type !== 'wild') {
      errors.push(`${tag}: "type" must be "camp" or "wild" (got "${sq.type}").`);
    }

    if (typeof sq.groundColor !== 'string' || !HEX_COLOR_RE.test(sq.groundColor)) {
      errors.push(`${tag}: "groundColor" must be a 6-digit hex color like "#5da84c".`);
    }

    if (sq.paths !== undefined) {
      if (!Array.isArray(sq.paths)) {
        errors.push(`${tag}: "paths" must be an array of edge directions.`);
      } else {
        for (const dir of sq.paths) {
          if (!PATH_DIRECTIONS.includes(dir)) {
            errors.push(`${tag}: invalid path direction "${dir}" (allowed: ${PATH_DIRECTIONS.join(', ')}).`);
          }
        }
      }
    }

    if (sq.type === 'camp') {
      if (!sq.team || !Object.hasOwn(TEAMS, sq.team)) {
        errors.push(`${tag}: camp must specify a valid "team" (${Object.keys(TEAMS).join(' | ')}).`);
      }
      if (
        !sq.spawnPoint ||
        !Number.isFinite(sq.spawnPoint.x) ||
        !Number.isFinite(sq.spawnPoint.z)
      ) {
        errors.push(`${tag}: camp is missing a valid "spawnPoint" { x, z }.`);
      } else if (Math.abs(sq.spawnPoint.x) > half || Math.abs(sq.spawnPoint.z) > half) {
        errors.push(
          `${tag}: camp "spawnPoint" (${sq.spawnPoint.x}, ${sq.spawnPoint.z}) is outside the square (±${half}).`,
        );
      }
      if (!Number.isFinite(sq.safeZoneRadius) || sq.safeZoneRadius <= 0) {
        errors.push(`${tag}: camp must specify a positive "safeZoneRadius".`);
      } else if (
        sq.spawnPoint &&
        (Math.abs(sq.spawnPoint.x) + sq.safeZoneRadius > half ||
          Math.abs(sq.spawnPoint.z) + sq.safeZoneRadius > half)
      ) {
        errors.push(`${tag}: camp "safeZoneRadius" (${sq.safeZoneRadius}) extends outside the square (±${half}).`);
      }
    }

    // Validate exact scenery items stay inside the square
    const exactList = sq.scenery?.exact ?? [];
    if (!Array.isArray(exactList)) {
      errors.push(`${tag}: "scenery.exact" must be an array.`);
    } else {
      exactList.forEach((item, idx) => {
        if (!item || typeof item !== 'object') {
          errors.push(`${tag}: scenery.exact[${idx}] must be an object.`);
          return;
        }
        if (!Object.hasOwn(SCENERY_KINDS, item.kind)) {
          errors.push(`${tag}: scenery.exact[${idx}] has unknown kind "${item.kind}".`);
        }
        if (!Number.isFinite(item.x) || !Number.isFinite(item.z)) {
          errors.push(`${tag}: scenery.exact[${idx}] (${item.kind}) is missing numeric x/z.`);
        } else if (Math.abs(item.x) > half || Math.abs(item.z) > half) {
          errors.push(
            `${tag}: scenery.exact[${idx}] (${item.kind}) at (${item.x}, ${item.z}) is outside the square (±${half}).`,
          );
        }
      });
    }

    // Validate scatter rules
    const scatterList = sq.scenery?.scatter ?? [];
    if (!Array.isArray(scatterList)) {
      errors.push(`${tag}: "scenery.scatter" must be an array.`);
    } else {
      scatterList.forEach((rule, idx) => {
        if (!rule || typeof rule !== 'object') {
          errors.push(`${tag}: scenery.scatter[${idx}] must be an object.`);
          return;
        }
        if (!Object.hasOwn(SCENERY_KINDS, rule.kind)) {
          errors.push(`${tag}: scenery.scatter[${idx}] has unknown kind "${rule.kind}".`);
        }
        if (!Number.isInteger(rule.count) || rule.count <= 0) {
          errors.push(`${tag}: scenery.scatter[${idx}] (${rule.kind}) must have a positive integer "count".`);
        }
      });
    }

    // Validate monster groups
    const groups = sq.monsterGroups ?? [];
    if (!Array.isArray(groups)) {
      errors.push(`${tag}: "monsterGroups" must be an array.`);
    } else {
      groups.forEach((g, idx) => {
        if (!g || typeof g !== 'object') {
          errors.push(`${tag}: monsterGroups[${idx}] must be an object.`);
          return;
        }
        if (!Object.hasOwn(MONSTER_TYPES, g.type)) {
          errors.push(`${tag}: monsterGroups[${idx}] has unknown monster type "${g.type}".`);
        }
        if (!Number.isInteger(g.count) || g.count <= 0) {
          errors.push(`${tag}: monsterGroups[${idx}] must have a positive integer "count".`);
        }
        if (!Number.isFinite(g.x) || !Number.isFinite(g.z)) {
          errors.push(`${tag}: monsterGroups[${idx}] is missing numeric x/z.`);
        } else {
          const spread = Number.isFinite(g.spread) ? g.spread : 0;
          if (Math.abs(g.x) + spread > half || Math.abs(g.z) + spread > half) {
            errors.push(
              `${tag}: monsterGroups[${idx}] (${g.type}) at (${g.x}, ${g.z}) extends outside the square (±${half}).`,
            );
          }
        if (
          sq.type === 'camp' &&
          sq.spawnPoint &&
          Number.isFinite(sq.safeZoneRadius)
        ) {
          const distFromSpawn = Math.hypot(g.x - sq.spawnPoint.x, g.z - sq.spawnPoint.z);
          if (distFromSpawn - spread <= sq.safeZoneRadius) {
            errors.push(
              `${tag}: monsterGroups[${idx}] (${g.type}) overlaps the camp safe zone (dist ${distFromSpawn.toFixed(1)} <= safeZoneRadius ${sq.safeZoneRadius} + spread ${spread}).`,
            );
          }
        }
        }
      });
    }

    // Validate NPCs (camp leaders)
    const npcList = sq.npcs ?? [];
    if (!Array.isArray(npcList)) {
      errors.push(`${tag}: "npcs" must be an array.`);
    } else {
      npcList.forEach((npc, idx) => {
        const nTag = npc && typeof npc.id === 'string' && npc.id.trim()
          ? `${tag} npc "${npc.id}"`
          : `${tag} npcs[${idx}]`;
        if (!npc || typeof npc !== 'object') {
          errors.push(`${nTag}: must be an object.`);
          return;
        }
        if (typeof npc.id !== 'string' || !npc.id.trim()) {
          errors.push(`${nTag}: missing non-empty string "id".`);
        } else if (seenNpcIds.has(npc.id)) {
          errors.push(`Duplicate NPC id "${npc.id}" (already defined in square "${seenNpcIds.get(npc.id)}").`);
        } else {
          seenNpcIds.set(npc.id, sq.id || `#${i}`);
        }
        if (typeof npc.name !== 'string' || !npc.name.trim()) {
          errors.push(`${nTag}: missing non-empty "name".`);
        }
        if (typeof npc.title !== 'string' || !npc.title.trim()) {
          errors.push(`${nTag}: missing non-empty "title".`);
        }
        if (!npc.team || !Object.hasOwn(TEAMS, npc.team)) {
          errors.push(`${nTag}: invalid team "${npc.team}".`);
        } else if (sq.type === 'camp' && sq.team && npc.team !== sq.team) {
          errors.push(`${nTag}: team "${npc.team}" does not match camp team "${sq.team}".`);
        }
        if (!npc.weapon || !VALID_WEAPONS.includes(npc.weapon)) {
          errors.push(`${nTag}: invalid weapon "${npc.weapon}" (allowed: ${VALID_WEAPONS.join(', ')}).`);
        }
        const appCheck = validateAppearance(npc.appearance);
        if (!appCheck.ok) {
          errors.push(`${nTag}: invalid appearance — ${appCheck.error}`);
        } else if (npc.team && getTeamIdForRace(appCheck.value.race) !== npc.team) {
          errors.push(`${nTag}: race "${appCheck.value.race}" does not belong to team "${npc.team}".`);
        }
        if (!Number.isFinite(npc.x) || !Number.isFinite(npc.z)) {
          errors.push(`${nTag}: missing numeric local x/z coordinates.`);
        } else {
          if (Math.abs(npc.x) > half || Math.abs(npc.z) > half) {
            errors.push(`${nTag}: position (${npc.x}, ${npc.z}) is outside the square (±${half}).`);
          }
          if (sq.type === 'camp' && sq.spawnPoint && Number.isFinite(sq.safeZoneRadius)) {
            const distFromSpawn = Math.hypot(npc.x - sq.spawnPoint.x, npc.z - sq.spawnPoint.z);
            if (distFromSpawn >= sq.safeZoneRadius - 1.0) {
              errors.push(
                `${nTag}: must stand inside the camp safe zone (dist ${distFromSpawn.toFixed(1)} >= safeZoneRadius ${sq.safeZoneRadius}).`,
              );
            }
          }
        }
      });
    }
  }

  return { ok: errors.length === 0, errors };
}

/** Check whether a local point (lx, lz) lies on or too close to any dirt path segment. */
function isNearPath(lx, lz, paths, pad) {
  if (!paths || paths.length === 0) return false;
  const halfW = WORLD.PATH_WIDTH * 0.5 + pad;
  // Center hub where paths meet
  if (Math.hypot(lx, lz) < halfW + 1.5) return true;
  for (const dir of paths) {
    if (dir === 'west' && lx <= 0 && Math.abs(lz) < halfW) return true;
    if (dir === 'east' && lx >= 0 && Math.abs(lz) < halfW) return true;
    if (dir === 'north' && lz <= 0 && Math.abs(lx) < halfW) return true;
    if (dir === 'south' && lz >= 0 && Math.abs(lx) < halfW) return true;
  }
  return false;
}

/**
 * Compile one square data definition into deterministic placed items,
 * per-square colliders, safe zone metadata, and world-space monster groups.
 */
function compileSquare(def) {
  const half = WORLD.SQUARE_HALF;
  const center = squareCenter(def.grid.col, def.grid.row);
  const paths = Array.isArray(def.paths) ? [...def.paths] : [];

  // Seed strictly from the square's id + global seed so moving grid (col, row)
  // preserves its exact interior layout and adding other squares never changes it.
  const rng = createRng((WORLD.SEED ^ hashString(def.id)) >>> 0);

  const items = []; // Placed scenery items in LOCAL coordinates
  const colliders = []; // Static solid circles in WORLD coordinates
  const reservedCircles = []; // Local scatter exclusion zones: { x, z, r, blocksDecor? }
  const waterPools = []; // For minimap display & shoreline awareness

  // 1. Reserve camp safe zone clearing
  let safeZone = null;
  if (def.type === 'camp' && def.spawnPoint && def.safeZoneRadius > 0) {
    const sx = def.spawnPoint.x;
    const sz = def.spawnPoint.z;
    safeZone = {
      squareId: def.id,
      squareName: def.name,
      team: def.team,
      localX: sx,
      localZ: sz,
      worldX: center.x + sx,
      worldZ: center.z + sz,
      radius: def.safeZoneRadius,
      yaw: Number.isFinite(def.spawnPoint.yaw)
        ? def.spawnPoint.yaw
        : TEAMS[def.team]?.defaultFacingYaw ?? 0,
    };
    reservedCircles.push({ x: sx, z: sz, r: def.safeZoneRadius + 2.5, softOnly: true });
  }

  // 2. Reserve extra designer-defined clearings
  if (Array.isArray(def.clearings)) {
    for (const cl of def.clearings) {
      reservedCircles.push({ x: cl.x, z: cl.z, r: cl.r, softOnly: true });
    }
  }

  // 3. Reserve monster group spawns so trees don't grow inside monster camps
  const monsterGroups = [];
  if (Array.isArray(def.monsterGroups)) {
    for (const g of def.monsterGroups) {
      const clearR = (g.spread || 0) + 6.5;
      reservedCircles.push({ x: g.x, z: g.z, r: clearR, softOnly: true });
      monsterGroups.push({
        id: g.id || `${def.id}_${g.type}_${monsterGroups.length}`,
        squareId: def.id,
        type: g.type,
        count: g.count,
        localX: g.x,
        localZ: g.z,
        worldX: center.x + g.x,
        worldZ: center.z + g.z,
        spread: g.spread || 0,
      });
    }
  }

  // 3b. Compile camp leader NPCs (stationary, non-combat, world coordinates computed here)
  const npcs = [];
  if (Array.isArray(def.npcs)) {
    for (const raw of def.npcs) {
      const displayName = raw.title ? `${raw.title} ${raw.name}` : raw.name;
      npcs.push({
        id: raw.id,
        name: raw.name,
        title: raw.title || '',
        displayName,
        team: raw.team,
        squareId: def.id,
        squareName: def.name,
        appearance: { ...raw.appearance },
        weapon: raw.weapon,
        localX: raw.x,
        localZ: raw.z,
        worldX: center.x + raw.x,
        worldZ: center.z + raw.z,
        yaw: Number.isFinite(raw.yaw) ? raw.yaw : Math.PI,
        greeting: raw.greeting || 'Well met, traveler.',
        hostileLine: raw.hostileLine || 'You are not welcome at this camp.',
      });
      reservedCircles.push({ x: raw.x, z: raw.z, r: 2.2, blocksAll: true });
      colliders.push({
        x: center.x + raw.x,
        z: center.z + raw.z,
        r: 0.62,
        kind: 'npc',
      });
    }
  }

  // 4. Add exact hand-placed scenery items
  const exactList = def.scenery?.exact ?? [];
  for (const raw of exactList) {
    const spec = SCENERY_KINDS[raw.kind];
    if (!spec) continue;
    const scale = Number.isFinite(raw.scale) ? raw.scale : 1.0;
    const radius = Number.isFinite(raw.radius) ? raw.radius : spec.defaultRadius;
    const placed = {
      kind: raw.kind,
      x: raw.x,
      z: raw.z,
      rot: Number.isFinite(raw.rot) ? raw.rot : 0,
      scale,
      radius,
      style: raw.style || def.campStyle || 'tidy',
      team: raw.team || def.team || null,
      color: raw.color || null,
    };
    items.push(placed);

    if (raw.kind === 'pond' || raw.kind === 'murky_pool' || raw.kind === 'ember_pit') {
      const poolR = radius || spec.defaultRadius || 5;
      waterPools.push({ kind: raw.kind, x: raw.x, z: raw.z, r: poolR });
      reservedCircles.push({ x: raw.x, z: raw.z, r: poolR + 2.8, blocksAll: true });
    } else if (spec.clearRadius > 0) {
      reservedCircles.push({ x: raw.x, z: raw.z, r: spec.clearRadius * scale });
    }

    if (spec.colliderRadius > 0 && raw.solid !== false) {
      colliders.push({
        x: center.x + raw.x,
        z: center.z + raw.z,
        r: spec.colliderRadius * scale,
        kind: raw.kind,
      });
    }
  }

  // 5. Generate subtle deterministic flat ground detail patches (purely visual)
  const patches = [];
  if (def.groundPatchColor) {
    for (let i = 0; i < 16; i++) {
      const px = (rng() * 2 - 1) * (half - 18);
      const pz = (rng() * 2 - 1) * (half - 18);
      const pr = 7 + rng() * 14;
      patches.push({ x: px, z: pz, r: pr, rot: rng() * Math.PI * 2 });
    }
  }

  // 6. Generate deterministic seeded scatter keeping paths, camps, pools & monsters clear
  const solidPlaced = []; // Local positions of scattered items for spacing
  const scatterRules = def.scenery?.scatter ?? [];
  const edgeMargin = 8.5; // Keep trees/rocks well inside automatic border cliffs

  const isScatterSpotClear = (lx, lz, spec, scale, rule) => {
    if (Math.abs(lx) > half - edgeMargin || Math.abs(lz) > half - edgeMargin) return false;
    const pad = Math.max(1.2, spec.clearRadius * scale);

    if (rule.minRadius && Math.hypot(lx, lz) < rule.minRadius) return false;
    if (rule.maxRadius && Math.hypot(lx, lz) > rule.maxRadius) return false;

    const isTinyDecor = rawIsTinyDecor(rule.kind);
    if (!rule.allowOnPath && isNearPath(lx, lz, paths, isTinyDecor ? 1.2 : pad * 0.75 + 1.4)) {
      return false;
    }

    // Ring scatter around a specific point (e.g. reeds right along a pond rim) skips that pool block
    for (const rc of reservedCircles) {
      if (rule.ringAround && rc.blocksAll && Math.hypot(rc.x - rule.ringAround.x, rc.z - rule.ringAround.z) < 1) {
        continue;
      }
      if (isTinyDecor && rc.softOnly && !rule.respectClearings) continue;
      const dist = Math.hypot(lx - rc.x, lz - rc.z);
      if (dist < rc.r + (isTinyDecor ? 0.5 : spec.colliderRadius * scale)) return false;
    }

    if (!isTinyDecor) {
      for (const sp of solidPlaced) {
        const minGap = sp.r + spec.clearRadius * scale * 0.78;
        if (Math.hypot(lx - sp.x, lz - sp.z) < minGap) return false;
      }
    }
    return true;
  };

  for (const rule of scatterRules) {
    const spec = SCENERY_KINDS[rule.kind];
    if (!spec) continue;
    const minS = Number.isFinite(rule.minScale) ? rule.minScale : 0.85;
    const maxS = Number.isFinite(rule.maxScale) ? rule.maxScale : 1.3;
    const isTinyDecor = rawIsTinyDecor(rule.kind);

    if (rule.symmetricX) {
      // Place mirrored pairs across x = 0 so middle squares stay west-to-east symmetrical
      const pairCount = Math.ceil(rule.count / 2);
      let placedPairs = 0;
      let attempts = 0;
      while (placedPairs < pairCount && attempts < pairCount * 28) {
        attempts++;
        const scale = minS + rng() * (maxS - minS);
        const lx = -(3.5 + rng() * (half - edgeMargin - 3.5));
        const lz = (rng() * 2 - 1) * (half - edgeMargin);
        const rot = rng() * Math.PI * 2;
        const variant = rng();

        if (!isScatterSpotClear(lx, lz, spec, scale, rule)) continue;
        if (!isScatterSpotClear(-lx, lz, spec, scale, rule)) continue;

        for (const [sx, srot] of [
          [lx, rot],
          [-lx, -rot],
        ]) {
          items.push({ kind: rule.kind, x: sx, z: lz, rot: srot, scale, variant });
          if (!isTinyDecor) solidPlaced.push({ x: sx, z: lz, r: spec.clearRadius * scale * 0.78 });
          if (spec.colliderRadius > 0) {
            colliders.push({
              x: center.x + sx,
              z: center.z + lz,
              r: spec.colliderRadius * scale,
              kind: rule.kind,
            });
          }
        }
        placedPairs++;
      }
      continue;
    }

    let placed = 0;
    let attempts = 0;
    while (placed < rule.count && attempts < rule.count * 26) {
      attempts++;
      const scale = minS + rng() * (maxS - minS);
      let lx;
      let lz;

      if (rule.ringAround) {
        const angle = rng() * Math.PI * 2;
        const rMin = rule.ringAround.minR ?? 4;
        const rMax = rule.ringAround.maxR ?? rMin + 3;
        const rad = rMin + rng() * (rMax - rMin);
        lx = rule.ringAround.x + Math.cos(angle) * rad;
        lz = rule.ringAround.z + Math.sin(angle) * rad;
      } else {
        lx = (rng() * 2 - 1) * (half - edgeMargin);
        lz = (rng() * 2 - 1) * (half - edgeMargin);
      }

      if (!isScatterSpotClear(lx, lz, spec, scale, rule)) continue;

      const rot = rng() * Math.PI * 2;
      const variant = rng();
      items.push({ kind: rule.kind, x: lx, z: lz, rot, scale, variant });
      if (!isTinyDecor) solidPlaced.push({ x: lx, z: lz, r: spec.clearRadius * scale * 0.78 });
      if (spec.colliderRadius > 0) {
        colliders.push({
          x: center.x + lx,
          z: center.z + lz,
          r: spec.colliderRadius * scale,
          kind: rule.kind,
        });
      }
      placed++;
    }
  }

  return {
    id: def.id,
    name: def.name,
    subtitle: def.subtitle || (def.type === 'camp' ? `${TEAMS[def.team]?.name || ''} Camp` : 'Contested Wilds'),
    region: typeof def.region === 'string' && def.region.trim() ? def.region.trim() : null,
    levelRange:
      Array.isArray(def.levelRange) &&
      def.levelRange.length === 2 &&
      Number.isFinite(def.levelRange[0]) &&
      Number.isFinite(def.levelRange[1])
        ? [def.levelRange[0], def.levelRange[1]]
        : null,
    col: def.grid.col,
    row: def.grid.row,
    key: gridKey(def.grid.col, def.grid.row),
    type: def.type,
    team: def.team || null,
    campStyle: def.campStyle || TEAMS[def.team]?.campStyle || 'tidy',
    centerX: center.x,
    centerZ: center.z,
    minX: center.x - half,
    maxX: center.x + half,
    minZ: center.z - half,
    maxZ: center.z + half,
    groundColor: def.groundColor,
    groundPatchColor: def.groundPatchColor || null,
    pathColor: def.pathColor || '#b89f76',
    cliffColor: def.cliffColor || '#69727a',
    paths,
    safeZone,
    items,
    patches,
    waterPools,
    colliders,
    monsterGroups,
    npcs,
  };
}

function rawIsTinyDecor(kind) {
  return kind === 'flower' || kind === 'mushroom' || kind === 'reeds' || kind === 'tall_grass' || kind === 'field_stones';
}

/**
 * Compile any arbitrary array of square definitions into a full world grid object.
 * Used for both the live global registry AND isolated unit tests.
 */
export function buildWorldFromSquares(squareDefs = MAP_SQUARES) {
  const squares = [];
  const byId = new Map();
  const byGrid = new Map();
  const safeZones = [];
  const monsterGroups = [];
  const npcs = [];
  const npcsById = new Map();
  const allColliders = [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const def of squareDefs) {
    const compiled = compileSquare(def);
    squares.push(compiled);
    byId.set(compiled.id, compiled);
    byGrid.set(compiled.key, compiled);

    if (compiled.minX < minX) minX = compiled.minX;
    if (compiled.maxX > maxX) maxX = compiled.maxX;
    if (compiled.minZ < minZ) minZ = compiled.minZ;
    if (compiled.maxZ > maxZ) maxZ = compiled.maxZ;

    if (compiled.safeZone) safeZones.push(compiled.safeZone);
    for (const g of compiled.monsterGroups) monsterGroups.push(g);
    for (const n of compiled.npcs) {
      npcs.push(n);
      npcsById.set(n.id, n);
    }
    for (const c of compiled.colliders) allColliders.push(c);
  }

  // Attach neighbor flags to each compiled square so borders & edge checks are instant
  for (const sq of squares) {
    sq.neighbors = {
      north: byGrid.has(gridKey(sq.col, sq.row - 1)),
      south: byGrid.has(gridKey(sq.col, sq.row + 1)),
      west: byGrid.has(gridKey(sq.col - 1, sq.row)),
      east: byGrid.has(gridKey(sq.col + 1, sq.row)),
    };
  }

  return {
    squares,
    byId,
    byGrid,
    safeZones,
    monsterGroups,
    npcs,
    npcsById,
    colliders: allColliders,
    bounds: {
      minX: Number.isFinite(minX) ? minX : -WORLD.SQUARE_HALF,
      maxX: Number.isFinite(maxX) ? maxX : WORLD.SQUARE_HALF,
      minZ: Number.isFinite(minZ) ? minZ : -WORLD.SQUARE_HALF,
      maxZ: Number.isFinite(maxZ) ? maxZ : WORLD.SQUARE_HALF,
    },
  };
}

let cachedWorld = null;

/** Singleton compiled world built from `shared/squares/index.js`. */
export function getWorldData() {
  if (!cachedWorld) {
    cachedWorld = buildWorldFromSquares(MAP_SQUARES);
  }
  return cachedWorld;
}

// Backwards-compatible alias
export function getWorldScenery() {
  return getWorldData();
}

export function getSquareAt(x, z, worldData = getWorldData()) {
  const { col, row } = worldToGrid(x, z);
  return worldData.byGrid.get(gridKey(col, row)) || null;
}

/**
 * Shared containment test: returns true if (x, z) stands legally inside a map
 * square and stays at least `margin` units away from any open outer cliff edge.
 */
export function isPointInsideWorld(x, z, margin = WORLD.BORDER_PADDING, worldData = getWorldData()) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const sq = getSquareAt(x, z, worldData);
  if (!sq) return false;

  if (!sq.neighbors.west && x < sq.minX + margin) return false;
  if (!sq.neighbors.east && x > sq.maxX - margin) return false;
  if (!sq.neighbors.north && z < sq.minZ + margin) return false;
  if (!sq.neighbors.south && z > sq.maxZ - margin) return false;

  // Concave L-corner checks (two adjacent cardinal squares exist, diagonal is void)
  if (sq.neighbors.east && sq.neighbors.south && !worldData.byGrid.has(gridKey(sq.col + 1, sq.row + 1))) {
    if (Math.hypot(x - sq.maxX, z - sq.maxZ) < margin) return false;
  }
  if (sq.neighbors.west && sq.neighbors.south && !worldData.byGrid.has(gridKey(sq.col - 1, sq.row + 1))) {
    if (Math.hypot(x - sq.minX, z - sq.maxZ) < margin) return false;
  }
  if (sq.neighbors.east && sq.neighbors.north && !worldData.byGrid.has(gridKey(sq.col + 1, sq.row - 1))) {
    if (Math.hypot(x - sq.maxX, z - sq.minZ) < margin) return false;
  }
  if (sq.neighbors.west && sq.neighbors.north && !worldData.byGrid.has(gridKey(sq.col - 1, sq.row - 1))) {
    if (Math.hypot(x - sq.minX, z - sq.minZ) < margin) return false;
  }

  return true;
}

function findNearestSquare(x, z, worldData) {
  let best = worldData.squares[0] || null;
  let bestDist = Infinity;
  for (const sq of worldData.squares) {
    const cx = Math.max(sq.minX, Math.min(sq.maxX, x));
    const cz = Math.max(sq.minZ, Math.min(sq.maxZ, z));
    const d = Math.hypot(x - cx, z - cz);
    if (d < bestDist) {
      bestDist = d;
      best = sq;
    }
  }
  return best;
}

function clampInsideSquareEdges(state, sq, margin, worldData) {
  if (!sq.neighbors.west && state.x < sq.minX + margin) state.x = sq.minX + margin;
  if (!sq.neighbors.east && state.x > sq.maxX - margin) state.x = sq.maxX - margin;
  if (!sq.neighbors.north && state.z < sq.minZ + margin) state.z = sq.minZ + margin;
  if (!sq.neighbors.south && state.z > sq.maxZ - margin) state.z = sq.maxZ - margin;

  // Push smoothly away from any concave outer corner where diagonal cell is missing
  const corners = [
    [sq.neighbors.east && sq.neighbors.south, sq.col + 1, sq.row + 1, sq.maxX, sq.maxZ],
    [sq.neighbors.west && sq.neighbors.south, sq.col - 1, sq.row + 1, sq.minX, sq.maxZ],
    [sq.neighbors.east && sq.neighbors.north, sq.col + 1, sq.row - 1, sq.maxX, sq.minZ],
    [sq.neighbors.west && sq.neighbors.north, sq.col - 1, sq.row - 1, sq.minX, sq.minZ],
  ];
  for (const [check, dc, dr, cx, cz] of corners) {
    if (!check || worldData.byGrid.has(gridKey(dc, dr))) continue;
    const dx = state.x - cx;
    const dz = state.z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist < margin) {
      if (dist > 1e-6) {
        state.x = cx + (dx / dist) * margin;
        state.z = cz + (dz / dist) * margin;
      } else {
        state.x = cx + (cx === sq.maxX ? -margin : margin);
        state.z = cz + (cz === sq.maxZ ? -margin : margin);
      }
    }
  }
}

/**
 * Clamp `state` ({ x, z }) so a player or monster can NEVER leave the registered
 * map squares. Works seamlessly across open neighbor borders, arbitrary non-rectangular
 * shapes (L / T / negative coordinates), and provides smooth wall sliding.
 */
export function clampPositionToWorld(state, prevX, prevZ, radius = 0.65, worldData = getWorldData()) {
  const margin = WORLD.BORDER_PADDING + radius;
  let sq = getSquareAt(state.x, state.z, worldData);

  if (!sq) {
    // Axis-separated sliding against missing squares
    if (isPointInsideWorld(state.x, prevZ, margin, worldData)) {
      state.z = prevZ;
      sq = getSquareAt(state.x, state.z, worldData);
    } else if (isPointInsideWorld(prevX, state.z, margin, worldData)) {
      state.x = prevX;
      sq = getSquareAt(state.x, state.z, worldData);
    } else {
      const anchor = getSquareAt(prevX, prevZ, worldData) || findNearestSquare(state.x, state.z, worldData);
      if (anchor) {
        state.x = Math.max(
          anchor.minX + (anchor.neighbors.west ? 0.01 : margin),
          Math.min(anchor.maxX - (anchor.neighbors.east ? 0.01 : margin), state.x),
        );
        state.z = Math.max(
          anchor.minZ + (anchor.neighbors.north ? 0.01 : margin),
          Math.min(anchor.maxZ - (anchor.neighbors.south ? 0.01 : margin), state.z),
        );
        sq = anchor;
      }
    }
  }

  if (sq) {
    clampInsideSquareEdges(state, sq, margin, worldData);
  }
  return state;
}

/** Return colliders belonging to the square containing (x, z) and its 4 cardinal neighbors. */
export function getCollidersNear(x, z, worldData = getWorldData()) {
  const { col, row } = worldToGrid(x, z);
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const sq = worldData.byGrid.get(gridKey(col + dc, row + dr));
      if (!sq) continue;
      for (let i = 0; i < sq.colliders.length; i++) {
        out.push(sq.colliders[i]);
      }
    }
  }
  return out;
}

/** Return the safe zone containing (x, z), or null if in open/wild territory. */
export function getSafeZoneAt(x, z, worldData = getWorldData()) {
  for (const sz of worldData.safeZones) {
    if (Math.hypot(x - sz.worldX, z - sz.worldZ) <= sz.radius) {
      return sz;
    }
  }
  return null;
}

/**
 * True if (x, z) is inside any camp safe zone, or (when `teamId` is passed)
 * specifically inside that team's safe zone.
 */
export function isInSafeZone(x, z, teamId = null, worldData = getWorldData()) {
  const sz = getSafeZoneAt(x, z, worldData);
  if (!sz) return false;
  return teamId ? sz.team === teamId : true;
}

/** Keep monsters physically outside every camp's safe zone ring. */
export function pushOutOfSafeZones(state, radius = 0.8, worldData = getWorldData()) {
  for (const sz of worldData.safeZones) {
    const dx = state.x - sz.worldX;
    const dz = state.z - sz.worldZ;
    const minDist = sz.radius + radius + 0.35;
    const dist = Math.hypot(dx, dz);
    if (dist < minDist) {
      if (dist > 1e-6) {
        state.x = sz.worldX + (dx / dist) * minDist;
        state.z = sz.worldZ + (dz / dist) * minDist;
      } else {
        state.x = sz.worldX + minDist;
      }
    }
  }
  return state;
}

/** List all camp squares owned by `teamId`. */
export function getTeamCamps(teamId, worldData = getWorldData()) {
  return worldData.squares.filter((sq) => sq.type === 'camp' && sq.team === teamId && sq.safeZone);
}

/** Pick one of a team's starting camps at random (used when entering the world). */
export function pickRandomTeamCamp(teamId, worldData = getWorldData(), rngFn = Math.random) {
  const camps = getTeamCamps(teamId, worldData);
  if (camps.length === 0) return worldData.squares.find((s) => s.safeZone) || worldData.squares[0] || null;
  const idx = Math.floor(rngFn() * camps.length);
  return camps[Math.min(camps.length - 1, Math.max(0, idx))];
}

/** Find a team's nearest camp square to (x, z) (used when respawning after death). */
export function findNearestTeamCamp(teamId, x, z, worldData = getWorldData()) {
  const camps = getTeamCamps(teamId, worldData);
  if (camps.length === 0) return worldData.squares.find((s) => s.safeZone) || worldData.squares[0] || null;
  let best = camps[0];
  let bestDist = Infinity;
  for (const camp of camps) {
    const d = Math.hypot(x - camp.safeZone.worldX, z - camp.safeZone.worldZ);
    if (d < bestDist) {
      bestDist = d;
      best = camp;
    }
  }
  return best;
}
