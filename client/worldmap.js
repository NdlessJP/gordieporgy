/**
 * Dynamic 2D Canvas World Map Overlay (Step 1: Base Map + Local Player)
 *
 * Client-only module that builds its layout purely from the shared square
 * registry / compiled `worldData.squares` and shared constants (`WORLD`, `TEAMS`).
 * Zero assumptions about the current 3×2 layout — adding a new square file to
 * `shared/squares/index.js` automatically displays its tile, shifts cliff
 * borders off newly shared edges, and links connecting dirt paths.
 *
 * Strict painter's-algorithm draw order (so the player and labels stay readable):
 *   1. Dark table background
 *   2. Ground tiles (rounded corners, subtle drop shadow, slightly darkened biome color)
 *   3. Outer cliff borders (thick dark borders ONLY on edges with no neighbor)
 *   4. Dirt paths (thin dark lines connecting shared neighbor edge midpoints tile-to-tile)
 *   5. Camp safe-zone rings (team color)
 *   6. Tile markers (camp tent in team color, wild tree icon) + [Step 2 overlay hook]
 *   7. Local player marker (bright pulsing directional arrow, or edge warning if off-tile)
 *   8. Labels (centered square names + compass rose) + [Step 2 label hook]
 */

import { MONSTER_TYPES, WORLD, getTeamSpec } from '../shared/constants.js';

const DIRS = [
  { name: 'north', dc: 0, dr: -1, opp: 'south' },
  { name: 'south', dc: 0, dr: 1, opp: 'north' },
  { name: 'west', dc: -1, dr: 0, opp: 'east' },
  { name: 'east', dc: 1, dr: 0, opp: 'west' },
];

/**
 * Resolve recommended [minLevel, maxLevel] for a square:
 * uses explicit `sq.levelRange` when defined, otherwise derives it automatically
 * from `sq.monsterGroups` + `MONSTER_TYPES` so newly added squares show levels too.
 */
export function resolveSquareLevelRange(sq) {
  if (!sq || typeof sq !== 'object') return null;
  if (
    Array.isArray(sq.levelRange) &&
    sq.levelRange.length === 2 &&
    Number.isFinite(sq.levelRange[0]) &&
    Number.isFinite(sq.levelRange[1])
  ) {
    const a = Math.max(1, Math.round(sq.levelRange[0]));
    const b = Math.max(1, Math.round(sq.levelRange[1]));
    return a <= b ? [a, b] : [b, a];
  }
  const groups = Array.isArray(sq.monsterGroups) ? sq.monsterGroups : [];
  let minLv = Infinity;
  let maxLv = -Infinity;
  for (const g of groups) {
    const lv = MONSTER_TYPES[g?.type]?.level;
    if (Number.isFinite(lv)) {
      if (lv < minLv) minLv = lv;
      if (lv > maxLv) maxLv = lv;
    }
  }
  if (!Number.isFinite(minLv) || !Number.isFinite(maxLv)) return null;
  return [minLv, maxLv];
}

/** Format a [min, max] recommended level pair as "Lv. X–Y" (or "Lv. X"). */
export function formatLevelRange(levelRange) {
  if (!Array.isArray(levelRange) || levelRange.length !== 2) return '';
  const [min, max] = levelRange;
  if (!Number.isFinite(min) || !Number.isFinite(max)) return '';
  return min === max ? `Lv. ${min}` : `Lv. ${min}–${max}`;
}

/** Pick a readable difficulty tint for a tile's recommended level relative to the player. */
export function getLevelRangeColor(levelRange, playerLevel = null) {
  if (!Array.isArray(levelRange) || levelRange.length !== 2 || !Number.isFinite(playerLevel)) {
    return '#fde68a'; // Warm neutral parchment gold
  }
  const [min, max] = levelRange;
  if (playerLevel >= max + 2) return '#a3b8ad'; // Below level (muted sage)
  if (playerLevel >= max) return '#86efac';     // Comfortable (soft green)
  if (playerLevel >= min) return '#fde68a';     // On-level / ideal (warm gold)
  if (playerLevel === min - 1) return '#fdba74'; // Slightly tough (amber)
  return '#fca5a5';                              // High danger (coral red)
}

const DEFAULT_ZOOM_MIN_RATIO = 0.5; // 50% of fit-all zoom
const DEFAULT_ZOOM_MAX_RATIO = 4.0; // 400% of fit-all zoom
const DOUBLE_CLICK_ZOOM_RATIO = 1.85; // 185% medium close-up on double-clicking player arrow
const MIN_OPEN_TILE_PX = 96; // On small screens, keep tiles readable and center on player
const FIT_PADDING_PX = 42;
const PLAYER_DBLCLICK_RADIUS_PX = 26;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function keyOf(col, row) {
  return `${col},${row}`;
}

/**
 * Slightly darken a `#rrggbb` hex color (`factor` in 0..1, e.g. 0.78 = 22% darker)
 * so text labels, dirt paths, team rings, and the player marker pop cleanly.
 */
export function darkenHex(hex, factor = 0.78) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return '#3b4538';
  }
  const f = clamp(factor, 0, 1);
  const r = Math.round(parseInt(hex.slice(1, 3), 16) * f);
  const g = Math.round(parseInt(hex.slice(3, 5), 16) * f);
  const b = Math.round(parseInt(hex.slice(5, 7), 16) * f);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/**
 * Build a complete, layout-agnostic world map description from any array of
 * compiled `worldData.squares` OR raw square definition objects from `MAP_SQUARES`.
 *
 * Neighbors, outer cliff borders, bounding box, and shared-edge dirt path links
 * are all recomputed dynamically from `(col, row)` grid coordinates.
 */
export function buildMapLayout(squaresInput, squareSize = WORLD.SQUARE_SIZE) {
  const list = Array.isArray(squaresInput) ? squaresInput : [];
  const half = squareSize * 0.5;

  const byKey = new Map();
  const tiles = [];

  for (const sq of list) {
    if (!sq) continue;
    const col = Number.isInteger(sq.col) ? sq.col : sq.grid?.col;
    const row = Number.isInteger(sq.row) ? sq.row : sq.grid?.row;
    if (!Number.isInteger(col) || !Number.isInteger(row)) continue;

    const centerX = col * squareSize;
    const centerZ = row * squareSize;
    const rawSafe = sq.safeZone
      ? {
          worldX: sq.safeZone.worldX,
          worldZ: sq.safeZone.worldZ,
          radius: sq.safeZone.radius,
          team: sq.safeZone.team || sq.team || null,
        }
      : sq.type === 'camp' && Number.isFinite(sq.safeZoneRadius) && sq.safeZoneRadius > 0
        ? {
            worldX: centerX + (sq.spawnPoint?.x || 0),
            worldZ: centerZ + (sq.spawnPoint?.z || 0),
            radius: sq.safeZoneRadius,
            team: sq.team || null,
          }
        : null;

    const levelRange = resolveSquareLevelRange(sq);
    const tile = {
      id: sq.id || `${col}_${row}`,
      name: sq.name || sq.id || `Square (${col}, ${row})`,
      subtitle: sq.subtitle || '',
      region: typeof sq.region === 'string' && sq.region.trim() ? sq.region.trim() : null,
      levelRange,
      levelLabel: formatLevelRange(levelRange),
      col,
      row,
      key: keyOf(col, row),
      type: sq.type || 'wild',
      team: sq.team || rawSafe?.team || null,
      centerX,
      centerZ,
      minX: centerX - half,
      maxX: centerX + half,
      minZ: centerZ - half,
      maxZ: centerZ + half,
      groundColor: sq.groundColor || '#4d6b45',
      tileFillColor: darkenHex(sq.groundColor || '#4d6b45', 0.78),
      pathColor: sq.pathColor || '#8f7a5a',
      cliffColor: sq.cliffColor || '#262d35',
      paths: Array.isArray(sq.paths) ? [...sq.paths] : [],
      safeZone: rawSafe,
      neighbors: { north: false, south: false, west: false, east: false },
      outerBorders: { north: true, south: true, west: true, east: true },
    };

    tiles.push(tile);
    byKey.set(tile.key, tile);
  }

  // Recompute adjacency, outer cliff borders, and deduplicated shared-edge dirt path links
  const sharedPaths = [];
  const seenPairs = new Set();

  for (const tile of tiles) {
    const pathSet = new Set(tile.paths);
    for (const d of DIRS) {
      const nb = byKey.get(keyOf(tile.col + d.dc, tile.row + d.dr));
      const hasNeighbor = Boolean(nb);
      tile.neighbors[d.name] = hasNeighbor;
      tile.outerBorders[d.name] = !hasNeighbor;

      if (hasNeighbor) {
        const pairKey = tile.key < nb.key ? `${tile.key}|${nb.key}` : `${nb.key}|${tile.key}`;
        if (!seenPairs.has(pairKey)) {
          seenPairs.add(pairKey);
          const nbPaths = new Set(nb.paths);
          // Connect across shared edge midpoints whenever either neighbor runs a path to that edge
          if (pathSet.has(d.name) || nbPaths.has(d.opp)) {
            sharedPaths.push({
              from: tile,
              to: nb,
              dir: d.name,
              midX: (tile.centerX + nb.centerX) * 0.5,
              midZ: (tile.centerZ + nb.centerZ) * 0.5,
            });
          }
        }
      }
    }
  }

  if (tiles.length === 0) {
    return {
      squareSize,
      tiles,
      byKey,
      sharedPaths,
      bounds: {
        minCol: 0,
        maxCol: 0,
        minRow: 0,
        maxRow: 0,
        minX: -half,
        maxX: half,
        minZ: -half,
        maxZ: half,
        width: squareSize,
        height: squareSize,
        centerX: 0,
        centerZ: 0,
      },
    };
  }

  let minCol = Infinity;
  let maxCol = -Infinity;
  let minRow = Infinity;
  let maxRow = -Infinity;
  for (const t of tiles) {
    if (t.col < minCol) minCol = t.col;
    if (t.col > maxCol) maxCol = t.col;
    if (t.row < minRow) minRow = t.row;
    if (t.row > maxRow) maxRow = t.row;
  }

  const minX = minCol * squareSize - half;
  const maxX = maxCol * squareSize + half;
  const minZ = minRow * squareSize - half;
  const maxZ = maxRow * squareSize + half;

  return {
    squareSize,
    tiles,
    byKey,
    sharedPaths,
    bounds: {
      minCol,
      maxCol,
      minRow,
      maxRow,
      minX,
      maxX,
      minZ,
      maxZ,
      width: maxX - minX,
      height: maxZ - minZ,
      centerX: (minX + maxX) * 0.5,
      centerZ: (minZ + maxZ) * 0.5,
    },
  };
}

/**
 * Find the registered tile covering world point `(x, z)`, or `null` if the
 * point lies in an unmapped square (missing square data / out of bounds).
 */
export function findTileForWorldPos(layout, x, z) {
  if (!layout || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  const size = layout.squareSize;
  const col = Math.floor((x + size * 0.5) / size);
  const row = Math.floor((z + size * 0.5) / size);
  return layout.byKey.get(keyOf(col, row)) || null;
}

/**
 * Clamp an off-map point onto the closest edge of the known map's bounding box
 * so a player standing on missing square data is still clearly shown at the edge.
 */
export function clampPointToBounds(bounds, x, z) {
  const cx = clamp(x, bounds.minX, bounds.maxX);
  const cz = clamp(z, bounds.minZ, bounds.maxZ);
  // If the point falls in an empty hole INSIDE the outer bounding box (e.g. an L-shaped map),
  // snap gently to the nearest bounding edge so the warning reads clearly at the rim.
  if (cx === x && cz === z) {
    const dLeft = Math.abs(x - bounds.minX);
    const dRight = Math.abs(bounds.maxX - x);
    const dTop = Math.abs(z - bounds.minZ);
    const dBottom = Math.abs(bounds.maxZ - z);
    const minD = Math.min(dLeft, dRight, dTop, dBottom);
    if (minD === dLeft) return { x: bounds.minX, z };
    if (minD === dRight) return { x: bounds.maxX, z };
    if (minD === dTop) return { x, z: bounds.minZ };
    return { x, z: bounds.maxZ };
  }
  return { x: cx, z: cz };
}

/** Trace a rounded rectangle path compatible with every Canvas2D context (no `roundRect` required). */
function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Draw a small pitched A-frame tent marker in the camp's team color. */
function drawTentMarker(ctx, cx, cy, size, teamColor) {
  const hw = size * 0.96;
  const topY = cy - size * 0.85;
  const baseY = cy + size * 0.62;

  ctx.save();
  // Subtle drop shadow under icon
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 1.5, hw * 0.9, size * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny banner pennant on top ridge
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(1.2, size * 0.11);
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, topY - size * 0.34);
  ctx.stroke();

  ctx.fillStyle = teamColor;
  ctx.beginPath();
  ctx.moveTo(cx, topY - size * 0.34);
  ctx.lineTo(cx + size * 0.42, topY - size * 0.22);
  ctx.lineTo(cx, topY - size * 0.1);
  ctx.closePath();
  ctx.fill();

  // Main A-frame canvas body
  ctx.fillStyle = teamColor;
  ctx.strokeStyle = '#0c1016';
  ctx.lineWidth = Math.max(1.5, size * 0.14);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + hw, baseY);
  ctx.lineTo(cx - hw, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sunlit left slope highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.moveTo(cx, topY + size * 0.12);
  ctx.lineTo(cx, baseY - size * 0.08);
  ctx.lineTo(cx - hw * 0.82, baseY - size * 0.08);
  ctx.closePath();
  ctx.fill();

  // Dark triangular doorway flap
  ctx.fillStyle = '#0e141b';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.08);
  ctx.lineTo(cx + hw * 0.34, baseY);
  ctx.lineTo(cx - hw * 0.34, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draw a small layered pine-tree marker on wild squares. */
function drawTreeMarker(ctx, cx, cy, size) {
  const baseY = cy + size * 0.68;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 1, size * 0.62, size * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.fillStyle = '#4a3525';
  ctx.strokeStyle = '#0c1016';
  ctx.lineWidth = Math.max(1.1, size * 0.09);
  const tw = size * 0.28;
  const th = size * 0.34;
  ctx.fillRect(cx - tw * 0.5, baseY - th, tw, th);
  ctx.strokeRect(cx - tw * 0.5, baseY - th, tw, th);

  // Two layered evergreen tiers
  ctx.fillStyle = '#2d5a32';
  ctx.strokeStyle = '#0b120d';
  ctx.lineWidth = Math.max(1.3, size * 0.11);
  ctx.lineJoin = 'round';

  // Lower tier
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.36);
  ctx.lineTo(cx + size * 0.78, baseY - th * 0.72);
  ctx.lineTo(cx - size * 0.78, baseY - th * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper tier (slightly brighter crown)
  ctx.fillStyle = '#3f7b44';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.94);
  ctx.lineTo(cx + size * 0.56, cy + size * 0.04);
  ctx.lineTo(cx - size * 0.56, cy + size * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw the local player's glowing directional arrow.
 * Convention: `yaw = 0` faces North (-Z = straight UP on the 2D canvas `(0, -1)`).
 * `yaw = -PI/2` faces East (+X = right), `yaw = +PI/2` faces West (-X = left).
 */
function drawPlayerArrow(ctx, sx, sy, yaw, size, timeSec, isMissingTile = false) {
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4.4);
  const haloRadius = size * (1.55 + pulse * 0.55);
  const primaryColor = isMissingTile ? '#fb923c' : '#fff8c5';
  const glowColor = isMissingTile
    ? `rgba(251, 146, 60, ${(0.22 + pulse * 0.22).toFixed(3)})`
    : `rgba(253, 224, 71, ${(0.24 + pulse * 0.24).toFixed(3)})`;
  const ringColor = isMissingTile
    ? `rgba(254, 215, 170, ${(0.45 + pulse * 0.35).toFixed(3)})`
    : `rgba(255, 249, 196, ${(0.48 + pulse * 0.38).toFixed(3)})`;

  ctx.save();
  ctx.translate(sx, sy);

  // Soft pulsing glow halo
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, size * (1.1 + pulse * 0.32), 0, Math.PI * 2);
  ctx.stroke();

  // Rotate canvas so local `-Y` aligns with world forward `(-sin(yaw), -cos(yaw))`:
  // Rotating (0, -1) by angle `a` yields (sin(a), -cos(a)), so `a = -yaw`.
  ctx.rotate(-(Number.isFinite(yaw) ? yaw : 0));

  // Crisp chevron / arrow head pointing along local -Y
  ctx.fillStyle = primaryColor;
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.18); // Tip
  ctx.lineTo(size * 0.78, size * 0.82); // Right wing
  ctx.lineTo(0, size * 0.36); // Tail notch
  ctx.lineTo(-size * 0.78, size * 0.82); // Left wing
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright center pip
  ctx.fillStyle = isMissingTile ? '#fef3c7' : '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -size * 0.14, Math.max(1.8, size * 0.18), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Create the interactive HTML-overlay 2D canvas world map controller.
 *
 * Optional `options.drawExtraMarkers` and `options.drawExtraLabels` are left
 * unused in Step 1 so Step 2 (teammates + quest markers) layers right on top
 * without touching the base renderer.
 */
export function createWorldMapController(elements, squaresInput, options = {}) {
  const { overlay, card, canvas, closeBtn, centerBtn, zoomReadout } = elements;
  const ctx = canvas.getContext('2d');
  const logger = options.logger || console;

  let layout = buildMapLayout(squaresInput, options.squareSize || WORLD.SQUARE_SIZE);
  let open = false;
  let cssWidth = 760;
  let cssHeight = 480;

  // Camera state in world coordinates (center of the 2D map viewport)
  let fitScale = 1; // px per world unit that fits all squares nicely
  let scale = 1; // current px per world unit
  let viewCenterX = layout.bounds.centerX;
  let viewCenterZ = layout.bounds.centerZ;

  // Live player state cache (for Center-on-me & double-click hit-testing)
  let lastPlayer = { x: 0, z: 0, yaw: 0, level: null };
  let lastPlayerScreen = { x: 0, y: 0, valid: false };
  const loggedMissingCells = new Set();

  // Left-button drag pan state
  let isPanning = false;
  let panPointerId = null;
  let panLastX = 0;
  let panLastY = 0;

  const worldToScreen = (wx, wz) => ({
    x: cssWidth * 0.5 + (wx - viewCenterX) * scale,
    y: cssHeight * 0.5 + (wz - viewCenterZ) * scale,
  });

  const screenToWorld = (sx, sy) => ({
    x: viewCenterX + (sx - cssWidth * 0.5) / scale,
    z: viewCenterZ + (sy - cssHeight * 0.5) / scale,
  });

  const getMinScale = () => fitScale * DEFAULT_ZOOM_MIN_RATIO;
  const getMaxScale = () => Math.max(fitScale * DEFAULT_ZOOM_MAX_RATIO, 2.2);

  const updateZoomReadout = () => {
    if (!zoomReadout) return;
    const pct = fitScale > 0 ? Math.round((scale / fitScale) * 100) : 100;
    zoomReadout.textContent = `${pct}%`;
  };

  const computeFitScale = () => {
    const availW = Math.max(120, cssWidth - FIT_PADDING_PX * 2);
    const availH = Math.max(120, cssHeight - FIT_PADDING_PX * 2);
    const sx = availW / Math.max(1, layout.bounds.width);
    const sy = availH / Math.max(1, layout.bounds.height);
    return Math.max(0.05, Math.min(sx, sy));
  };

  const syncCanvasResolution = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || canvas.clientWidth || 760));
    const h = Math.max(180, Math.round(rect.height || canvas.clientHeight || 480));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    const prevFit = fitScale;
    const prevRatio = prevFit > 0 ? scale / prevFit : 1;

    cssWidth = w;
    cssHeight = h;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    fitScale = computeFitScale();
    if (open && prevFit > 0) {
      scale = clamp(fitScale * prevRatio, getMinScale(), getMaxScale());
      updateZoomReadout();
    }
  };

  /**
   * Position the view for initial opening:
   * - Zoomed to fit all known squares on normal screens
   * - On small screens where fit-all tiles would be too cramped, zoom just enough
   *   for readable tiles and stay centered on the player so they are always visible
   * - Centered on the player while keeping all tiles inside the frame when they fit
   */
  const resetToOpenView = (playerPos) => {
    const px = Number.isFinite(playerPos?.x) ? playerPos.x : layout.bounds.centerX;
    const pz = Number.isFinite(playerPos?.z) ? playerPos.z : layout.bounds.centerZ;
    fitScale = computeFitScale();
    const minReadableScale = MIN_OPEN_TILE_PX / layout.squareSize;
    const fitsComfortably = fitScale >= minReadableScale;
    scale = fitsComfortably ? fitScale : minReadableScale;

    if (fitsComfortably) {
      // Center on player when possible while keeping every known square visible in frame
      const halfVisW = Math.max(0, (cssWidth - FIT_PADDING_PX * 1.4) * 0.5 / scale);
      const halfVisH = Math.max(0, (cssHeight - FIT_PADDING_PX * 1.4) * 0.5 / scale);
      const { minX, maxX, minZ, maxZ, centerX, centerZ } = layout.bounds;
      const slackX = halfVisW - (maxX - minX) * 0.5;
      const slackZ = halfVisH - (maxZ - minZ) * 0.5;
      viewCenterX = slackX > 0 ? clamp(px, centerX - slackX, centerX + slackX) : centerX;
      viewCenterZ = slackZ > 0 ? clamp(pz, centerZ - slackZ, centerZ + slackZ) : centerZ;
    } else {
      // Small screen: show as many tiles as fit legibly and keep the player centered
      viewCenterX = px;
      viewCenterZ = pz;
    }
    updateZoomReadout();
  };

  const centerOnPlayer = (zoomRatio = null) => {
    const targetTile = findTileForWorldPos(layout, lastPlayer.x, lastPlayer.z);
    if (targetTile) {
      viewCenterX = lastPlayer.x;
      viewCenterZ = lastPlayer.z;
    } else {
      const clamped = clampPointToBounds(layout.bounds, lastPlayer.x, lastPlayer.z);
      viewCenterX = clamped.x;
      viewCenterZ = clamped.z;
    }
    if (Number.isFinite(zoomRatio)) {
      scale = clamp(fitScale * zoomRatio, getMinScale(), getMaxScale());
    }
    updateZoomReadout();
  };

  const stopPan = () => {
    if (isPanning && panPointerId !== null) {
      try {
        canvas.releasePointerCapture(panPointerId);
      } catch {
        // Ignore in synthetic environments
      }
    }
    isPanning = false;
    panPointerId = null;
    canvas.classList.remove('is-panning');
  };

  const setZoomAtPoint = (nextScale, cursorSx, cursorSy) => {
    const before = screenToWorld(cursorSx, cursorSy);
    scale = clamp(nextScale, getMinScale(), getMaxScale());
    viewCenterX = before.x - (cursorSx - cssWidth * 0.5) / scale;
    viewCenterZ = before.z - (cursorSy - cssHeight * 0.5) / scale;
    updateZoomReadout();
  };

  // ---------- Pointer / Wheel / Backdrop Interaction (isolated from 3D canvas) ----------

  const onWheel = (e) => {
    if (!open) return;
    e.preventDefault();
    e.stopPropagation();
    if (!Number.isFinite(e.deltaY) || e.deltaY === 0) return;
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX ?? rect.left + cssWidth * 0.5) - rect.left;
    const sy = (e.clientY ?? rect.top + cssHeight * 0.5) - rect.top;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setZoomAtPoint(scale * factor, sx, sy);
  };

  const onPointerDown = (e) => {
    if (!open) return;
    e.stopPropagation();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    isPanning = true;
    panPointerId = e.pointerId ?? 1;
    panLastX = e.clientX;
    panLastY = e.clientY;
    canvas.classList.add('is-panning');
    try {
      if (e.pointerId !== undefined) canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const onPointerMove = (e) => {
    if (!open || !isPanning) return;
    e.stopPropagation();
    const dx = e.clientX - panLastX;
    const dy = e.clientY - panLastY;
    panLastX = e.clientX;
    panLastY = e.clientY;
    viewCenterX -= dx / scale;
    viewCenterZ -= dy / scale;
  };

  const onPointerUp = (e) => {
    if (!isPanning) return;
    e.stopPropagation();
    stopPan();
  };

  const onDblClick = (e) => {
    if (!open || !lastPlayerScreen.valid) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const dist = Math.hypot(sx - lastPlayerScreen.x, sy - lastPlayerScreen.y);
    if (dist <= PLAYER_DBLCLICK_RADIUS_PX) {
      centerOnPlayer(DOUBLE_CLICK_ZOOM_RATIO);
    }
  };

  let backdropPress = false;
  const onOverlayMouseDown = (e) => {
    // Prevent clicks/drags on the overlay from falling through into 3D camera mouse steering
    backdropPress = e.target === overlay;
    e.stopPropagation();
  };

  const onOverlayClick = (e) => {
    // Clicking anywhere outside the map canvas / card closes the map (ignore pan releases from inside)
    if (e.target === overlay && backdropPress) {
      close();
    }
    backdropPress = false;
  };

  const onOverlayWheel = (e) => {
    if (open && e.target === overlay) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onCardPointerDown = (e) => {
    e.stopPropagation();
  };

  const onCloseClick = (e) => {
    e.stopPropagation();
    close();
  };

  const onCenterClick = (e) => {
    e.stopPropagation();
    centerOnPlayer();
  };

  const onZoomReadoutClick = (e) => {
    e.stopPropagation();
    resetToOpenView(lastPlayer);
  };

  const onResize = () => {
    if (open) syncCanvasResolution();
  };

  const onContextMenu = (e) => {
    if (open) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('dblclick', onDblClick);
  canvas.addEventListener('contextmenu', onContextMenu);
  overlay.addEventListener('click', onOverlayClick);
  overlay.addEventListener('pointerdown', onOverlayMouseDown);
  overlay.addEventListener('mousedown', onOverlayMouseDown);
  overlay.addEventListener('wheel', onOverlayWheel, { passive: false });
  if (card) {
    card.addEventListener('pointerdown', onCardPointerDown);
    card.addEventListener('mousedown', onCardPointerDown);
  }
  if (closeBtn) closeBtn.addEventListener('click', onCloseClick);
  if (centerBtn) centerBtn.addEventListener('click', onCenterClick);
  if (zoomReadout) zoomReadout.addEventListener('click', onZoomReadoutClick);
  window.addEventListener('resize', onResize);

  // ---------- Open / Close / Render ----------

  function openMap(playerPos = lastPlayer) {
    if (playerPos) {
      lastPlayer = {
        x: Number(playerPos.x) || 0,
        z: Number(playerPos.z) || 0,
        yaw: Number(playerPos.yaw) || 0,
        level: Number.isFinite(playerPos.level) ? playerPos.level : lastPlayer.level ?? null,
      };
    }
    overlay.hidden = false;
    open = true;
    syncCanvasResolution();
    resetToOpenView(lastPlayer);
    options.onOpenChange?.(true);
  }

  function close() {
    if (!open && overlay.hidden) return;
    stopPan();
    open = false;
    overlay.hidden = true;
    options.onOpenChange?.(false);
  }

  function render(state = {}, timeSec = performance.now() / 1000) {
    if (!open || !ctx) return;

    if (state.player) {
      lastPlayer = {
        x: Number(state.player.x) || 0,
        z: Number(state.player.z) || 0,
        yaw: Number(state.player.yaw) || 0,
        level: Number.isFinite(state.player.level) ? state.player.level : lastPlayer.level ?? null,
      };
    }

    const dpr = canvas.width / Math.max(1, cssWidth);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Gentle clamped scaling relative to default fit-all zoom
    const zoomRatio = fitScale > 0 ? scale / fitScale : 1;
    const cellPx = layout.squareSize * scale;
    const gapHalf = clamp(cellPx * 0.032, 2.5, 6.5);
    const tilePx = Math.max(8, cellPx - gapHalf * 2);
    const cornerR = clamp(tilePx * 0.048, 4, 14);
    const borderWidth = clamp(4.2 * Math.pow(zoomRatio, 0.35), 3.2, 8.0);
    const pathWidth = clamp(2.8 * Math.pow(zoomRatio, 0.35), 2.0, 5.2);
    const iconSize = clamp(11.5 * Math.pow(zoomRatio, 0.38), 9.0, 19.0);
    const arrowSize = clamp(11.0 * Math.pow(zoomRatio, 0.32), 9.5, 17.0);
    const labelFontPx = clamp(13.0 * Math.pow(zoomRatio, 0.34), 10.5, 18.0);

    // 0. Dark near-black table background so colored biome tiles pop
    ctx.fillStyle = '#11151b';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    // Subtle soft radial vignette framing the tabletop
    const grad = ctx.createRadialGradient(
      cssWidth * 0.5,
      cssHeight * 0.5,
      Math.min(cssWidth, cssHeight) * 0.2,
      cssWidth * 0.5,
      cssHeight * 0.5,
      Math.max(cssWidth, cssHeight) * 0.72,
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    // Precompute screen rectangles for all visible tiles
    const tileRects = [];
    for (const tile of layout.tiles) {
      const topLeft = worldToScreen(tile.minX, tile.minZ);
      const rx = topLeft.x + gapHalf;
      const ry = topLeft.y + gapHalf;
      const visible =
        rx + tilePx >= -24 &&
        rx <= cssWidth + 24 &&
        ry + tilePx >= -24 &&
        ry <= cssHeight + 24;
      tileRects.push({ tile, rx, ry, rw: tilePx, rh: tilePx, cx: rx + tilePx * 0.5, cy: ry + tilePx * 0.5, visible });
    }

    // ---------- LAYER 1: Ground tiles (rounded corners + subtle drop shadow) ----------
    for (const tr of tileRects) {
      if (!tr.visible) continue;
      // Subtle table shadow under each piece
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      traceRoundedRect(ctx, tr.rx + 2.5, tr.ry + 5, tr.rw, tr.rh, cornerR);
      ctx.fill();
      ctx.restore();

      // Slightly darkened ground color fill
      traceRoundedRect(ctx, tr.rx, tr.ry, tr.rw, tr.rh, cornerR);
      ctx.fillStyle = tr.tile.tileFillColor;
      ctx.fill();

      // Soft inner bevel highlight so adjacent pieces read distinctly
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // ---------- LAYER 2: Thick dark outer cliff borders (edges with NO neighbor) ----------
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const insetCorner = Math.min(cornerR * 0.55, tilePx * 0.12);
    for (const tr of tileRects) {
      if (!tr.visible) continue;
      const { outerBorders } = tr.tile;
      const x0 = tr.rx;
      const y0 = tr.ry;
      const x1 = tr.rx + tr.rw;
      const y1 = tr.ry + tr.rh;

      const drawEdge = (ax, ay, bx, by) => {
        ctx.strokeStyle = '#07090d';
        ctx.lineWidth = borderWidth + 1.6;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        ctx.strokeStyle = '#1f2630';
        ctx.lineWidth = Math.max(1.4, borderWidth * 0.42);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      };

      if (outerBorders.north) drawEdge(x0 + insetCorner, y0 + 1, x1 - insetCorner, y0 + 1);
      if (outerBorders.south) drawEdge(x0 + insetCorner, y1 - 1, x1 - insetCorner, y1 - 1);
      if (outerBorders.west) drawEdge(x0 + 1, y0 + insetCorner, x0 + 1, y1 - insetCorner);
      if (outerBorders.east) drawEdge(x1 - 1, y0 + insetCorner, x1 - 1, y1 - insetCorner);
    }
    ctx.restore();

    // ---------- LAYER 3: Dirt paths (thin dark lines connecting shared neighbor edges) ----------
    if (layout.sharedPaths.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const link of layout.sharedPaths) {
        const a = worldToScreen(link.from.centerX, link.from.centerZ);
        const b = worldToScreen(link.to.centerX, link.to.centerZ);
        // Subtle dusty under-stroke for contrast on dark swamps/cinder tiles
        ctx.strokeStyle = 'rgba(218, 198, 165, 0.2)';
        ctx.lineWidth = pathWidth + 2.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Thin dark dirt-path line connecting edge midpoints tile-to-tile
        ctx.strokeStyle = 'rgba(26, 20, 14, 0.82)';
        ctx.lineWidth = pathWidth;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ---------- LAYER 4: Camp safe-zone rings (in team color) ----------
    for (const tr of tileRects) {
      if (!tr.visible || !tr.tile.safeZone) continue;
      const sz = tr.tile.safeZone;
      const center = worldToScreen(sz.worldX, sz.worldZ);
      const radPx = Math.max(8, sz.radius * scale);
      const tColor = getTeamSpec(sz.team).color;

      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = tColor;
      ctx.beginPath();
      ctx.arc(center.x, center.y, radPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.56;
      ctx.strokeStyle = tColor;
      ctx.lineWidth = clamp(1.8 * Math.pow(zoomRatio, 0.25), 1.4, 3.0);
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(center.x, center.y, radPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // ---------- LAYER 5: Tile markers (camp tent / wild tree) ----------
    const showLevelBadges = tilePx >= 54;
    for (const tr of tileRects) {
      if (!tr.visible) continue;
      // Nudge icon slightly higher when a recommended-level pill sits below the name
      const hasLv = showLevelBadges && Boolean(tr.tile.levelLabel);
      const iconY = tr.cy - clamp(labelFontPx * (hasLv ? 1.2 : 0.92), 10, 22);
      if (tr.tile.type === 'camp') {
        const teamColor = getTeamSpec(tr.tile.team).color;
        drawTentMarker(ctx, tr.cx, iconY, iconSize, teamColor);
      } else {
        drawTreeMarker(ctx, tr.cx, iconY, iconSize * 0.95);
      }
    }

    // Optional Step 2 overlay hook (teammates & quest markers — unused in Step 1)
    const viewInfo = {
      layout,
      scale,
      fitScale,
      zoomRatio,
      cssWidth,
      cssHeight,
      worldToScreen,
      timeSec,
    };
    if (typeof options.drawExtraMarkers === 'function') {
      options.drawExtraMarkers(ctx, viewInfo, state);
    }

    // ---------- LAYER 6: Local player marker (or edge warning if tile is missing) ----------
    const currentTile = findTileForWorldPos(layout, lastPlayer.x, lastPlayer.z);
    let drawPx = lastPlayer.x;
    let drawPz = lastPlayer.z;
    let missingTile = false;

    if (!currentTile) {
      missingTile = true;
      const col = Math.floor((lastPlayer.x + layout.squareSize * 0.5) / layout.squareSize);
      const row = Math.floor((lastPlayer.z + layout.squareSize * 0.5) / layout.squareSize);
      const cellKey = keyOf(col, row);
      if (!loggedMissingCells.has(cellKey)) {
        loggedMissingCells.add(cellKey);
        logger.warn(
          `[worldmap] Player is at (${lastPlayer.x.toFixed(1)}, ${lastPlayer.z.toFixed(1)}) in unmapped grid square (${col}, ${row}) — drawing marker at map edge.`,
        );
      }
      const clamped = clampPointToBounds(layout.bounds, lastPlayer.x, lastPlayer.z);
      drawPx = clamped.x;
      drawPz = clamped.z;
    }

    const pScreen = worldToScreen(drawPx, drawPz);
    lastPlayerScreen = { x: pScreen.x, y: pScreen.y, valid: true };
    drawPlayerArrow(ctx, pScreen.x, pScreen.y, lastPlayer.yaw, arrowSize, timeSec, missingTile);

    // ---------- LAYER 7: Labels (always on top, never hidden!) ----------
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const levelFontPx = clamp(labelFontPx * 0.74, 8.8, 13.0);

    for (const tr of tileRects) {
      if (!tr.visible) continue;
      const hasLv = showLevelBadges && Boolean(tr.tile.levelLabel);
      const maxLabelW = Math.max(38, tr.rw - 12);

      // Centered square name right beneath the tent/tree icon
      const labelY = tr.cy + clamp(iconSize * (hasLv ? 0.36 : 0.72), 4, 14);
      ctx.font = `800 ${labelFontPx.toFixed(1)}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.lineWidth = Math.max(3, labelFontPx * 0.28);
      ctx.strokeStyle = 'rgba(7, 10, 15, 0.88)';
      ctx.strokeText(tr.tile.name, tr.cx, labelY, maxLabelW);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(tr.tile.name, tr.cx, labelY, maxLabelW);

      // Recommended level pill tucked beneath the area name (color-tinted vs player level)
      if (hasLv) {
        const lvText = tr.tile.levelLabel;
        const lvColor = getLevelRangeColor(tr.tile.levelRange, lastPlayer.level);
        const lvY = labelY + labelFontPx * 0.95 + 4;
        ctx.font = `700 ${levelFontPx.toFixed(1)}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        const padX = clamp(levelFontPx * 0.52, 4.5, 7.5);
        const pillW = Math.min(maxLabelW, ctx.measureText(lvText).width + padX * 2);
        const pillH = clamp(levelFontPx + 5.5, 14, 20);
        traceRoundedRect(ctx, tr.cx - pillW * 0.5, lvY - pillH * 0.5, pillW, pillH, pillH * 0.5);
        ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
        ctx.fill();
        ctx.strokeStyle = lvColor;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = lvColor;
        ctx.fillText(lvText, tr.cx, lvY + 0.3, Math.max(24, pillW - 4));
      }
    }

    // Unmapped-tile warning tag beside the edge-clamped player marker
    if (missingTile) {
      const warnText = '⚠ Off map tile';
      ctx.font = '700 11px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const padX = 7;
      const tw = ctx.measureText(warnText).width + padX * 2;
      const th = 20;
      const wx = clamp(pScreen.x - tw * 0.5, 8, cssWidth - tw - 8);
      const wy = clamp(pScreen.y + arrowSize + 10, 8, cssHeight - th - 8);
      traceRoundedRect(ctx, wx, wy, tw, th, 6);
      ctx.fillStyle = 'rgba(124, 45, 18, 0.94)';
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#ffedd5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(warnText, wx + tw * 0.5, wy + th * 0.5);
    }

    // Subtle corner compass indicator (top-left of canvas)
    ctx.font = '800 11px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.strokeStyle = 'rgba(7, 10, 15, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.strokeText('N', 24, 20);
    ctx.fillText('N', 24, 20);
    ctx.beginPath();
    ctx.moveTo(24, 28);
    ctx.lineTo(20, 36);
    ctx.lineTo(24, 34);
    ctx.lineTo(28, 36);
    ctx.closePath();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.7)';
    ctx.fill();
    ctx.restore();

    // Optional Step 2 label hook (teammate names — unused in Step 1)
    if (typeof options.drawExtraLabels === 'function') {
      options.drawExtraLabels(ctx, viewInfo, state);
    }

    ctx.restore();
  }

  return {
    open: openMap,
    close,
    toggle(playerPos) {
      if (open) close();
      else openMap(playerPos);
    },
    isOpen() {
      return open;
    },
    centerOnPlayer,
    resetView() {
      resetToOpenView(lastPlayer);
    },
    setSquares(nextSquares) {
      layout = buildMapLayout(nextSquares, options.squareSize || WORLD.SQUARE_SIZE);
      loggedMissingCells.clear();
      if (open) {
        syncCanvasResolution();
        resetToOpenView(lastPlayer);
      }
    },
    getLayout() {
      return layout;
    },
    getViewState() {
      return {
        scale,
        fitScale,
        zoomPercent: fitScale > 0 ? Math.round((scale / fitScale) * 100) : 100,
        viewCenterX,
        viewCenterZ,
        cssWidth,
        cssHeight,
      };
    },
    render,
    dispose() {
      stopPan();
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('dblclick', onDblClick);
      canvas.removeEventListener('contextmenu', onContextMenu);
      overlay.removeEventListener('click', onOverlayClick);
      overlay.removeEventListener('pointerdown', onOverlayMouseDown);
      overlay.removeEventListener('mousedown', onOverlayMouseDown);
      overlay.removeEventListener('wheel', onOverlayWheel);
      if (card) {
        card.removeEventListener('pointerdown', onCardPointerDown);
        card.removeEventListener('mousedown', onCardPointerDown);
      }
      if (closeBtn) closeBtn.removeEventListener('click', onCloseClick);
      if (centerBtn) centerBtn.removeEventListener('click', onCenterClick);
      if (zoomReadout) zoomReadout.removeEventListener('click', onZoomReadoutClick);
      window.removeEventListener('resize', onResize);
    },
  };
}
