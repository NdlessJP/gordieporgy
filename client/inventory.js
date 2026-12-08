/**
 * Interactive Inventory & Equipment Window Controller (Step 1 — Reference Two-Column UI)
 *
 * Pure HTML + CSS overlay styled as a classic beveled slate-teal & cool-silver
 * two-column tactical RPG inventory window (zero second WebGLRenderer, zero backdrop-filter):
 * - Left column:
 *     - Paperdoll stage flanking the player's live 3D character portrait (rendered via
 *       the SINGLE shared `world.renderer` into an offscreen WebGLRenderTarget copied to
 *       a 2D canvas only when opened, rotated, or when equipment/tint changes).
 *     - 5 equipment slots (Amulet, Chest, Boots on left; Weapon, Ring on right) each with
 *       a clickable side-caret (`▸`) quick-swap popover listing matching bag items.
 *     - Horizontal 5-tile Effective Stats bar (Damage, Armor, Max Health, Max Mana, Healing).
 *     - Deep slate-teal item inspector panel ("Select an item" when idle; full item details
 *       and Equip / Unequip / Use / Drop buttons when any slot is clicked).
 * - Right column:
 *     - Folder tabs: `Bag` (collapsible `Backpack (X/24)` 6×4 grid) and `Pouches`
 *       (collapsible `Gear Pouch`, `Alchemy Pouch`, and `Material Pouch` sections).
 *     - Recessed scrollable bag well with collapsible dark slate-teal section headers.
 *     - Pure-CSS geometric item icons colored by quality tier (Crude grey, Refined green,
 *       Fine blue, Relic gold) + live 30s grey consumable cooldown overlay.
 *     - Bottom quick-filter pouch buttons + formatted gold readout.
 *
 * Note: `buildTooltipCardHtml` stays factored as a pure card builder so Step 2 can add
 * a side-by-side equipped comparison card without changing the window layout or wiring.
 */

import * as THREE from 'three';
import {
  EQUIPMENT_SLOT_LABELS,
  EQUIPMENT_STAT_KEYS,
  EQUIPMENT_STAT_LABELS,
  INVENTORY_CONFIG,
  ITEM_TYPE_LABELS,
  getClassSpec,
  getItemQualitySpec,
  getItemSpec,
  isEquipmentType,
} from '../shared/constants.js';
import {
  createCharacterMesh,
  disposeCharacterMesh,
  setCharacterWeaponTint,
} from './character.js';

const PORTRAIT_SIZE = 320;
const DEFAULT_PORTRAIT_YAW = Math.PI - 0.36;

// Precomputed linear -> sRGB LUT so readRenderTargetPixels matches sRGB world colors
const LINEAR_TO_SRGB = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  LINEAR_TO_SRGB[i] = Math.max(0, Math.min(255, Math.round(s * 255)));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatGoldNumber(val) {
  const n = Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0;
  return n.toLocaleString('en-US');
}

const SHAPE_CLASS_BY_TYPE = {
  weapon: 'inv-shape-sword',
  chest: 'inv-shape-shield',
  boots: 'inv-shape-boot',
  ring: 'inv-shape-ring',
  amulet: 'inv-shape-amulet',
  consumable: 'inv-shape-flask',
  material: 'inv-shape-cube',
  fish: 'inv-shape-fish',
};

/**
 * Render the pure-CSS shape markup for an item type (zero SVG / emoji).
 */
export function renderCssItemIconHtml(type, color, isGhost = false) {
  const shapeCls = SHAPE_CLASS_BY_TYPE[type] || 'inv-shape-cube';
  const styleAttr = color ? ` style="--item-color:${escapeHtml(color)}"` : '';
  const ghostCls = isGhost ? ' is-ghost' : '';

  if (type === 'weapon') {
    return (
      `<span class="inv-icon ${shapeCls}${ghostCls}"${styleAttr} aria-hidden="true">` +
      `<i class="sw-blade"></i><i class="sw-guard"></i><i class="sw-hilt"></i>` +
      `</span>`
    );
  }
  if (type === 'chest') {
    return (
      `<span class="inv-icon ${shapeCls}${ghostCls}"${styleAttr} aria-hidden="true">` +
      `<i class="sh-body"></i><i class="sh-ridge"></i>` +
      `</span>`
    );
  }
  if (type === 'boots') {
    return (
      `<span class="inv-icon ${shapeCls}${ghostCls}"${styleAttr} aria-hidden="true">` +
      `<i class="bt-shaft"></i><i class="bt-foot"></i><i class="bt-sole"></i>` +
      `</span>`
    );
  }
  if (type === 'ring') {
    return (
      `<span class="inv-icon ${shapeCls}${ghostCls}"${styleAttr} aria-hidden="true">` +
      `<i class="rg-band"></i><i class="rg-gem"></i>` +
      `</span>`
    );
  }
  if (type === 'amulet') {
    return (
      `<span class="inv-icon ${shapeCls}${ghostCls}"${styleAttr} aria-hidden="true">` +
      `<i class="am-bail"></i><i class="am-gem"></i>` +
      `</span>`
    );
  }
  if (type === 'consumable') {
    return (
      `<span class="inv-icon ${shapeCls}${ghostCls}"${styleAttr} aria-hidden="true">` +
      `<i class="fl-cork"></i><i class="fl-neck"></i><i class="fl-bulb"></i>` +
      `</span>`
    );
  }
  if (type === 'fish') {
    return (
      `<span class="inv-icon ${shapeCls}${ghostCls}"${styleAttr} aria-hidden="true">` +
      `<i class="fish-body"></i><i class="fish-tail"></i><i class="fish-eye"></i>` +
      `</span>`
    );
  }
  // material -> beveled cube
  return (
    `<span class="inv-icon ${shapeCls}${ghostCls}"${styleAttr} aria-hidden="true">` +
    `<i class="cb-top"></i><i class="cb-left"></i><i class="cb-right"></i>` +
    `</span>`
  );
}

/**
 * Format one tooltip card's inner HTML. Standalone pure function so Step 2
 * item comparison tooltips can render two cards side by side effortlessly.
 */
export function buildTooltipCardHtml(item, options = {}) {
  const quality = getItemQualitySpec(item.quality);
  const typeLabel = ITEM_TYPE_LABELS[item.type] || item.type;
  const qty = Number.isInteger(options.qty) && options.qty > 1 ? options.qty : 1;
  const healingBonus = Number.isFinite(options.healingBonus) ? options.healingBonus : 0;

  const lines = [];
  if (item.stats) {
    for (const key of EQUIPMENT_STAT_KEYS) {
      const val = item.stats[key];
      if (Number.isFinite(val) && val > 0) {
        const label = EQUIPMENT_STAT_LABELS[key] || key;
        lines.push(`<div class="inv-tt-stat">+${val} ${escapeHtml(label)}</div>`);
      }
    }
  } else if (item.type === 'consumable' && item.effect) {
    if (item.effect.kind === 'heal') {
      const total = item.effect.amount + healingBonus;
      const bonusNote =
        healingBonus > 0
          ? ` <span class="inv-tt-bonus">(${item.effect.amount} + ${healingBonus} healing)</span>`
          : '';
      lines.push(
        `<div class="inv-tt-effect heal">Use: Restores ${total} Health instantly.${bonusNote}</div>`,
      );
    } else if (item.effect.kind === 'mana') {
      lines.push(
        `<div class="inv-tt-effect mana">Use: Restores ${item.effect.amount} Mana / Resource instantly.</div>`,
      );
    }
    lines.push(
      `<div class="inv-tt-cd-note">Shares a ${INVENTORY_CONFIG.CONSUMABLE_COOLDOWN_SEC}s consumable cooldown.</div>`,
    );
  } else if (item.type === 'material') {
    lines.push(`<div class="inv-tt-muted">Crafting material · Stacks to ${item.maxStack}</div>`);
  } else if (item.type === 'fish' && item.fishData) {
    const avg = (item.fishData.weightMin + item.fishData.weightMax) / 2;
    const value = item.fishData.baseValue;
    lines.push(`<div class="inv-tt-muted">Fish - ${item.fishData.weightMin.toFixed(1)}-${item.fishData.weightMax.toFixed(1)} kg - Avg ${avg.toFixed(1)} kg</div>`);
    lines.push(`<div class="inv-tt-muted">Base value ${value}g - Value = sell x weight / avg</div>`);
    lines.push(`<div class="inv-tt-muted">Difficulty ${item.fishData.difficulty} - Stacks to ${item.maxStack}</div>`);
  }
  const stackLine =
    item.stackable && qty > 1
      ? `<span class="inv-tt-stack mono">${qty} / ${item.maxStack}</span>`
      : '';
  const badgeHtml = options.badge
    ? `<div class="inv-tt-badge">${escapeHtml(options.badge)}</div>`
    : '';
  const hintHtml = options.hint
    ? `<div class="inv-tt-hint">${escapeHtml(options.hint)}</div>`
    : '';

  return (
    `<div class="inv-tt-card" style="border-color:${escapeHtml(quality.borderColor)}">` +
    badgeHtml +
    `<div class="inv-tt-head">` +
    `<span class="inv-tt-name" style="color:${escapeHtml(quality.color)}">${escapeHtml(item.name)}</span>` +
    stackLine +
    `</div>` +
    `<div class="inv-tt-meta">` +
    `<span class="inv-tt-quality" style="color:${escapeHtml(quality.color)}">${escapeHtml(quality.label)}</span>` +
    `<span class="inv-tt-dot">·</span>` +
    `<span class="inv-tt-slot">${escapeHtml(typeLabel)}</span>` +
    `</div>` +
    (lines.length > 0 ? `<div class="inv-tt-stats">${lines.join('')}</div>` : '') +
    `<p class="inv-tt-desc">${escapeHtml(item.description)}</p>` +
    hintHtml +
    `</div>`
  );
}

const LEFT_EQUIP_SLOTS = ['amulet', 'chest', 'boots'];
const RIGHT_EQUIP_SLOTS = ['weapon', 'ring'];

function matchesFilter(item, filter) {
  if (!item) return false;
  if (filter === 'all') return true;
  if (filter === 'equipment') return isEquipmentType(item.type);
  return item.type === filter;
}

/**
 * Offscreen 3D portrait snapshot renderer that reuses the SINGLE existing
 * `THREE.WebGLRenderer` (never spawns a second WebGL context).
 */
function createPortraitHelper(canvasEl) {
  const ctx2d = canvasEl ? canvasEl.getContext('2d') : null;
  let scene = null;
  let camera = null;
  let rt = null;
  let pixelBuf = null;
  let imageData = null;
  let heroMesh = null;
  let heroKey = '';
  let weaponQuality = null;
  let yaw = DEFAULT_PORTRAIT_YAW;
  let dirty = true;
  const savedClearColor = new THREE.Color();

  function ensureScene() {
    if (scene) return;
    scene = new THREE.Scene();

    const hemi = new THREE.HemisphereLight('#ffffff', '#94a3b8', 1.25);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff8eb', 1.35);
    key.position.set(2.8, 4.4, 3.6);
    scene.add(key);

    const rim = new THREE.DirectionalLight('#b7dce8', 0.65);
    rim.position.set(-2.6, 2.4, -2.8);
    scene.add(rim);

    // Subtle soft studio floor shadow disc matching classic paperdoll presentation
    const discGeo = new THREE.CircleGeometry(0.76, 28);
    const discMat = new THREE.MeshBasicMaterial({
      color: '#aeb8be',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.005;
    scene.add(disc);

    camera = new THREE.PerspectiveCamera(31, 1, 0.2, 30);
    rt = new THREE.WebGLRenderTarget(PORTRAIT_SIZE, PORTRAIT_SIZE, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });
    pixelBuf = new Uint8Array(PORTRAIT_SIZE * PORTRAIT_SIZE * 4);
    if (ctx2d) {
      imageData = ctx2d.createImageData(PORTRAIT_SIZE, PORTRAIT_SIZE);
    }
  }

  function frameHero() {
    if (!heroMesh || !camera) return;
    heroMesh.rotation.set(0, 0, 0);
    heroMesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(heroMesh);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.y, size.x * 0.92, size.z * 0.92, 1.5);
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const dist = (maxDim * 0.62) / Math.tan(fovRad * 0.5);
    camera.position.set(0, center.y + size.y * 0.06, dist + 0.35);
    camera.lookAt(0, center.y - size.y * 0.02, 0);
    heroMesh.rotation.y = yaw;
  }

  function drawFallbackSilhouette(label = '') {
    if (!ctx2d || !canvasEl) return;
    const w = canvasEl.width;
    const h = canvasEl.height;
    ctx2d.fillStyle = '#e1e5e8';
    ctx2d.fillRect(0, 0, w, h);
    ctx2d.fillStyle = '#c4cdd2';
    ctx2d.beginPath();
    ctx2d.ellipse(w * 0.5, h * 0.84, 58, 16, 0, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.fillStyle = '#73858e';
    ctx2d.beginPath();
    ctx2d.arc(w * 0.5, h * 0.31, 30, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.fillRect(w * 0.5 - 32, h * 0.42, 64, 78);
    if (label) {
      ctx2d.fillStyle = '#52656f';
      ctx2d.font = '700 16px sans-serif';
      ctx2d.textAlign = 'center';
      ctx2d.fillText(label, w * 0.5, h * 0.93);
    }
  }

  function setCharacter(appearance, classId, nextWeaponQuality) {
    if (!appearance || !classId) return;
    const key = `${classId}:${JSON.stringify(appearance)}`;
    const nextQ = nextWeaponQuality || null;
    if (key !== heroKey) {
      ensureScene();
      if (heroMesh) {
        scene.remove(heroMesh);
        disposeCharacterMesh(heroMesh);
        heroMesh = null;
      }
      heroKey = key;
      weaponQuality = nextQ;
      heroMesh = createCharacterMesh(appearance, classId, { weaponQuality: nextQ });
      scene.add(heroMesh);
      frameHero();
      dirty = true;
    } else if (nextQ !== weaponQuality) {
      weaponQuality = nextQ;
      if (heroMesh) {
        setCharacterWeaponTint(heroMesh, nextQ);
        dirty = true;
      }
    }
  }

  function setWeaponQuality(nextQ) {
    const clean = nextQ || null;
    if (clean === weaponQuality) return;
    weaponQuality = clean;
    if (heroMesh) {
      setCharacterWeaponTint(heroMesh, clean);
      dirty = true;
    }
  }

  function rotateBy(deltaRad) {
    yaw += deltaRad;
    if (heroMesh) {
      heroMesh.rotation.y = yaw;
      dirty = true;
    }
  }

  function resetYaw() {
    yaw = DEFAULT_PORTRAIT_YAW;
    if (heroMesh) {
      heroMesh.rotation.y = yaw;
      dirty = true;
    }
  }

  function markDirty() {
    dirty = true;
  }

  function renderIfNeeded(renderer) {
    if (!dirty || !ctx2d) return;
    if (!renderer || !scene || !camera || !rt || !heroMesh) {
      drawFallbackSilhouette();
      dirty = false;
      return;
    }

    const prevTarget = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.enabled;
    const prevAutoClear = renderer.autoClear;
    const prevClearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(savedClearColor);

    try {
      renderer.setRenderTarget(rt);
      renderer.shadowMap.enabled = false;
      renderer.autoClear = true;
      renderer.setClearColor('#dde2e5', 1);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(rt, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE, pixelBuf);
    } catch {
      drawFallbackSilhouette();
      dirty = false;
      return;
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.enabled = prevShadow;
      renderer.autoClear = prevAutoClear;
      renderer.setClearColor(savedClearColor, prevClearAlpha);
    }

    // Flip WebGL Y-axis into 2D canvas ImageData and convert linear -> sRGB
    const dst = imageData.data;
    const rowBytes = PORTRAIT_SIZE * 4;
    for (let y = 0; y < PORTRAIT_SIZE; y++) {
      const srcRow = (PORTRAIT_SIZE - 1 - y) * rowBytes;
      const dstRow = y * rowBytes;
      for (let x = 0; x < rowBytes; x += 4) {
        dst[dstRow + x] = LINEAR_TO_SRGB[pixelBuf[srcRow + x]];
        dst[dstRow + x + 1] = LINEAR_TO_SRGB[pixelBuf[srcRow + x + 1]];
        dst[dstRow + x + 2] = LINEAR_TO_SRGB[pixelBuf[srcRow + x + 2]];
        dst[dstRow + x + 3] = 255;
      }
    }
    ctx2d.putImageData(imageData, 0, 0);
    dirty = false;
  }

  return {
    setCharacter,
    setWeaponQuality,
    rotateBy,
    resetYaw,
    markDirty,
    renderIfNeeded,
  };
}

/**
 * Create the interactive Inventory window controller wired to DOM elements in `index.html`.
 */
export function createInventoryUI({
  overlay,
  closeBtn,
  minimizeBtn,
  levelTagEl,
  goldTopEl,
  goldEl,
  bagCountEl,
  equipLeftEl,
  equipRightEl,
  portraitStageEl,
  portraitCanvasEl,
  portraitNameEl,
  portraitSubEl,
  statsEl,
  inspectorEl,
  bagSectionsEl,
  collapseAllBtn,
  statusEl,
  swapPopoverEl,
  tooltipEl,
  confirmBackdropEl,
  confirmTextEl,
  confirmYesBtn,
  confirmNoBtn,
  onEquip,
  onUnequip,
  onUse,
  onDrop,
  onOpenChange,
}) {
  let state = {
    bag: Array.from({ length: INVENTORY_CONFIG.BAG_SIZE }, () => null),
    equipment: {
      weapon: null,
      chest: null,
      boots: null,
      ring: null,
      amulet: null,
    },
    gold: 0,
    equipStats: { damage: 0, armor: 0, maxHealth: 0, maxMana: 0, healing: 0 },
    effectiveStats: null,
    cooldownEndsPerf: 0,
    cooldownTotalMs: INVENTORY_CONFIG.CONSUMABLE_COOLDOWN_SEC * 1000,
  };

  let charInfo = {
    name: 'Adventurer',
    classId: 'warrior',
    specName: '',
    level: 1,
    appearance: null,
  };

  let activeTab = 'bag'; // 'bag' | 'pouches'
  let activeFilter = 'all'; // 'all' | 'equipment' | 'consumable' | 'material'
  let isCompact = false;
  const collapsedSections = new Set();

  let selectedTarget = null; // { kind: 'bag'|'equip', key: number|string } | null
  let hoveredTarget = null; // { kind: 'bag'|'equip', key: number|string } | null
  let pendingDropSlot = null;
  let openSwapSlot = null;
  let statusTimer = null;

  const portrait = createPortraitHelper(portraitCanvasEl);
  const windowEl = overlay.querySelector('.inventory-window');
  const tabBtns = Array.from(overlay.querySelectorAll('[data-inv-tab]'));
  const filterBtns = Array.from(overlay.querySelectorAll('[data-inv-filter]'));
  const pouchJumpBtn = overlay.querySelector('[data-inv-tab-jump]');

  // Map of equipment slot -> { unit, btn, caretBtn }
  const equipSlotRefs = new Map();
  let weaponTintTileEl = null;

  // Build equipment columns (Left: Amulet, Chest, Boots; Right: Weapon, Ring + Tint crest)
  function buildEquipUnit(slot, side) {
    const unit = document.createElement('div');
    unit.className = `inv-equip-unit side-${side}`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inv-slot inv-equip-slot is-empty';
    btn.dataset.equipSlot = slot;
    btn.setAttribute('aria-label', `${EQUIPMENT_SLOT_LABELS[slot]} equipment slot`);
    btn.innerHTML =
      `<div class="inv-slot-art"></div>` +
      `<span class="inv-equip-label">${escapeHtml(EQUIPMENT_SLOT_LABELS[slot])}</span>`;

    const caretBtn = document.createElement('button');
    caretBtn.type = 'button';
    caretBtn.className = 'inv-equip-caret';
    caretBtn.title = `Quick-swap ${EQUIPMENT_SLOT_LABELS[slot]}`;
    caretBtn.setAttribute('aria-label', `Quick-swap ${EQUIPMENT_SLOT_LABELS[slot]}`);
    caretBtn.innerHTML = `<span class="inv-caret-tri" aria-hidden="true"></span>`;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSwapPopover();
      if (state.equipment[slot]) {
        selectedTarget = { kind: 'equip', key: slot };
      } else {
        selectedTarget = null;
      }
      syncSelectionRings();
      renderInspector();
    });

    btn.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeSwapPopover();
      if (state.equipment[slot]) {
        onUnequip?.(slot);
      }
    });

    btn.addEventListener('pointerenter', (e) => {
      hoveredTarget = { kind: 'equip', key: slot };
      updateTooltipFromHover(e.clientX, e.clientY);
    });
    btn.addEventListener('pointermove', (e) => {
      if (hoveredTarget && hoveredTarget.kind === 'equip' && hoveredTarget.key === slot) {
        positionTooltip(e.clientX, e.clientY);
      }
    });
    btn.addEventListener('pointerleave', () => {
      if (hoveredTarget && hoveredTarget.kind === 'equip' && hoveredTarget.key === slot) {
        hoveredTarget = null;
        hideTooltip();
      }
    });

    caretBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (openSwapSlot === slot) {
        closeSwapPopover();
      } else {
        openSwapPopoverFor(slot, caretBtn);
      }
    });

    unit.append(btn, caretBtn);
    equipSlotRefs.set(slot, { unit, btn, caretBtn });
    return unit;
  }

  for (const slot of LEFT_EQUIP_SLOTS) {
    equipLeftEl.appendChild(buildEquipUnit(slot, 'left'));
  }
  for (const slot of RIGHT_EQUIP_SLOTS) {
    equipRightEl.appendChild(buildEquipUnit(slot, 'right'));
  }

  // 3rd balanced slot in the right column: Weapon Quality Tint indicator crest
  weaponTintTileEl = document.createElement('div');
  weaponTintTileEl.className = 'inv-equip-unit side-right inv-tint-unit';
  weaponTintTileEl.innerHTML =
    `<div class="inv-tint-tile" title="Weapon model tint reflects equipped weapon quality">` +
    `<span class="inv-tint-swatch"></span>` +
    `<span class="inv-tint-caption">Tint</span>` +
    `</div>`;
  equipRightEl.appendChild(weaponTintTileEl);

  // Portrait turntable pointer-drag rotation
  if (portraitStageEl) {
    let dragging = false;
    let lastX = 0;
    portraitStageEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      dragging = true;
      lastX = e.clientX;
      portraitStageEl.classList.add('is-dragging');
      portraitStageEl.setPointerCapture?.(e.pointerId);
    });
    portraitStageEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      portrait.rotateBy(dx * 0.015);
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      portraitStageEl.classList.remove('is-dragging');
    };
    portraitStageEl.addEventListener('pointerup', endDrag);
    portraitStageEl.addEventListener('pointercancel', endDrag);
    portraitStageEl.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      portrait.resetYaw();
    });
  }

  // Track currently rendered consumable slot DOM buttons so updateCooldowns stays O(n) & light
  let renderedBagButtons = [];

  function setStatus(text, isError = false) {
    if (!statusEl) return;
    if (statusTimer) clearTimeout(statusTimer);
    statusEl.textContent = text || '';
    statusEl.classList.toggle('is-error', Boolean(isError));
    statusEl.hidden = !text;
    if (text) {
      statusTimer = setTimeout(() => {
        statusEl.hidden = true;
      }, 3400);
    }
  }

  function hideTooltip() {
    if (!tooltipEl) return;
    tooltipEl.hidden = true;
    tooltipEl.innerHTML = '';
  }

  function positionTooltip(clientX, clientY) {
    if (!tooltipEl || tooltipEl.hidden) return;
    const pad = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = tooltipEl.getBoundingClientRect();
    let x = clientX + pad;
    let y = clientY + pad;
    if (x + rect.width > vw - 10) {
      x = Math.max(10, clientX - rect.width - pad);
    }
    if (y + rect.height > vh - 10) {
      y = Math.max(10, clientY - rect.height - pad);
    }
    tooltipEl.style.left = `${Math.round(x)}px`;
    tooltipEl.style.top = `${Math.round(y)}px`;
  }

  function updateTooltipFromHover(clientX, clientY) {
    if (
      !tooltipEl ||
      overlay.hidden ||
      !hoveredTarget ||
      pendingDropSlot !== null ||
      openSwapSlot !== null
    ) {
      hideTooltip();
      return;
    }
    const healingBonus = state.equipStats?.healing || 0;
    if (hoveredTarget.kind === 'equip') {
      const entry = state.equipment[hoveredTarget.key];
      const item = entry ? getItemSpec(entry.itemId) : null;
      if (!item) {
        hideTooltip();
        return;
      }
      tooltipEl.innerHTML = buildTooltipCardHtml(item, {
        badge: 'Equipped',
        hint: 'Click to inspect · Double-click to unequip',
        healingBonus,
      });
      tooltipEl.hidden = false;
      if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
        positionTooltip(clientX, clientY);
      }
      return;
    }

    const entry = state.bag[hoveredTarget.key];
    const item = entry ? getItemSpec(entry.itemId) : null;
    if (!item) {
      hideTooltip();
      return;
    }

    let hint = 'Click to inspect · Right-click to drop';
    if (isEquipmentType(item.type)) {
      hint = 'Double-click to equip · Right-click to drop';
    } else if (item.type === 'consumable') {
      hint = 'Double-click to use · Right-click to drop';
    }

    // Step 1: Single-item tooltip card (Step 2 adds side-by-side equipped comparison here)
    tooltipEl.innerHTML = buildTooltipCardHtml(item, {
      qty: entry.qty,
      hint,
      healingBonus,
    });
    tooltipEl.hidden = false;
    if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
      positionTooltip(clientX, clientY);
    }
  }

  function closeSwapPopover() {
    openSwapSlot = null;
    if (swapPopoverEl) {
      swapPopoverEl.hidden = true;
      swapPopoverEl.innerHTML = '';
    }
    for (const ref of equipSlotRefs.values()) {
      ref.caretBtn.classList.remove('is-open');
    }
  }

  function openSwapPopoverFor(slot, anchorEl) {
    if (!swapPopoverEl || !windowEl) return;
    hideTooltip();
    openSwapSlot = slot;
    for (const [k, ref] of equipSlotRefs.entries()) {
      ref.caretBtn.classList.toggle('is-open', k === slot);
    }

    const matching = [];
    for (let i = 0; i < state.bag.length; i++) {
      const entry = state.bag[i];
      if (!entry) continue;
      const item = getItemSpec(entry.itemId);
      if (item && item.slot === slot) {
        matching.push({ index: i, item });
      }
    }
    const equipped = state.equipment[slot];
    const equippedItem = equipped ? getItemSpec(equipped.itemId) : null;

    swapPopoverEl.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'inv-swap-head';
    head.textContent = `${EQUIPMENT_SLOT_LABELS[slot]} Gear`;
    swapPopoverEl.appendChild(head);

    if (matching.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'inv-swap-empty';
      empty.textContent = `No ${EQUIPMENT_SLOT_LABELS[slot].toLowerCase()} items in bag`;
      swapPopoverEl.appendChild(empty);
    } else {
      for (const { index, item } of matching) {
        const quality = getItemQualitySpec(item.quality);
        const statBrief = EQUIPMENT_STAT_KEYS.filter((k) => item.stats?.[k] > 0)
          .map((k) => `+${item.stats[k]} ${EQUIPMENT_STAT_LABELS[k]}`)
          .join(', ');
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'inv-swap-item';
        row.innerHTML =
          `<span class="inv-swap-dot" style="background:${escapeHtml(quality.color)}"></span>` +
          `<span class="inv-swap-info">` +
          `<span class="inv-swap-name" style="color:${escapeHtml(quality.color)}">${escapeHtml(item.name)}</span>` +
          `<span class="inv-swap-stats">${escapeHtml(statBrief)}</span>` +
          `</span>`;
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          closeSwapPopover();
          onEquip?.(index);
        });
        swapPopoverEl.appendChild(row);
      }
    }

    if (equippedItem) {
      const uneqBtn = document.createElement('button');
      uneqBtn.type = 'button';
      uneqBtn.className = 'inv-swap-unequip';
      uneqBtn.textContent = `Unequip ${equippedItem.name}`;
      uneqBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeSwapPopover();
        onUnequip?.(slot);
      });
      swapPopoverEl.appendChild(uneqBtn);
    }

    swapPopoverEl.hidden = false;
    const winRect = windowEl.getBoundingClientRect();
    const ancRect = anchorEl.getBoundingClientRect();
    const popRect = swapPopoverEl.getBoundingClientRect();
    let left = ancRect.right - winRect.left + 6;
    let top = ancRect.top - winRect.top;
    if (left + popRect.width > winRect.width - 8) {
      left = Math.max(8, ancRect.left - winRect.left - popRect.width - 6);
    }
    if (top + popRect.height > winRect.height - 8) {
      top = Math.max(38, winRect.height - popRect.height - 8);
    }
    swapPopoverEl.style.left = `${Math.round(left)}px`;
    swapPopoverEl.style.top = `${Math.round(top)}px`;
  }

  function openDropConfirm(slotIndex, item, qty) {
    closeSwapPopover();
    pendingDropSlot = slotIndex;
    hideTooltip();
    const quality = getItemQualitySpec(item.quality);
    const qtyText = qty > 1 ? ` ×${qty}` : '';
    confirmTextEl.innerHTML =
      `Drop <strong style="color:${escapeHtml(quality.color)}">${escapeHtml(item.name)}${escapeHtml(qtyText)}</strong>? ` +
      `<span class="inv-confirm-sub">This item will be permanently lost.</span>`;
    confirmBackdropEl.hidden = false;
    confirmYesBtn.focus();
  }

  function closeDropConfirm() {
    pendingDropSlot = null;
    if (confirmBackdropEl) confirmBackdropEl.hidden = true;
  }

  function validateSelection() {
    if (!selectedTarget) return;
    if (selectedTarget.kind === 'equip') {
      if (!state.equipment[selectedTarget.key]) selectedTarget = null;
    } else if (selectedTarget.kind === 'bag') {
      if (!state.bag[selectedTarget.key]) selectedTarget = null;
    }
  }

  function syncSelectionRings() {
    for (const [slot, ref] of equipSlotRefs.entries()) {
      const sel =
        selectedTarget && selectedTarget.kind === 'equip' && selectedTarget.key === slot;
      ref.btn.classList.toggle('is-selected', Boolean(sel));
    }
    for (const btn of renderedBagButtons) {
      const idx = Number(btn.dataset.bagIndex);
      const sel =
        selectedTarget && selectedTarget.kind === 'bag' && selectedTarget.key === idx;
      btn.classList.toggle('is-selected', Boolean(sel));
    }
  }

  function renderEquipment() {
    for (const [slot, ref] of equipSlotRefs.entries()) {
      const { btn, caretBtn } = ref;
      const art = btn.querySelector('.inv-slot-art');
      const entry = state.equipment[slot];
      const item = entry ? getItemSpec(entry.itemId) : null;

      // Count matching items in bag so the side caret highlights teal when an upgrade/swap is available
      let hasCandidate = false;
      for (const bagEntry of state.bag) {
        if (!bagEntry) continue;
        const bItem = getItemSpec(bagEntry.itemId);
        if (bItem && bItem.slot === slot) {
          hasCandidate = true;
          break;
        }
      }
      caretBtn.classList.toggle('has-options', hasCandidate || Boolean(item));

      btn.classList.remove('q-crude', 'q-refined', 'q-fine', 'q-relic', 'is-empty', 'is-filled');
      if (!item) {
        btn.classList.add('is-empty');
        btn.style.removeProperty('--q-color');
        btn.style.removeProperty('--q-border');
        btn.title = `${EQUIPMENT_SLOT_LABELS[slot]} (empty)`;
        art.innerHTML = renderCssItemIconHtml(slot, null, true);
      } else {
        const quality = getItemQualitySpec(item.quality);
        btn.classList.add('is-filled', `q-${quality.id}`);
        btn.style.setProperty('--q-color', quality.color);
        btn.style.setProperty('--q-border', quality.borderColor);
        btn.title = '';
        art.innerHTML = renderCssItemIconHtml(item.type, quality.color, false);
      }
    }

    // Sync Weapon Tint crest tile & 3D portrait weapon tint
    const wEntry = state.equipment.weapon;
    const wItem = wEntry ? getItemSpec(wEntry.itemId) : null;
    const wQuality = wItem ? getItemQualitySpec(wItem.quality) : null;
    portrait.setWeaponQuality(wQuality ? wQuality.id : null);

    if (weaponTintTileEl) {
      const tile = weaponTintTileEl.querySelector('.inv-tint-tile');
      const swatch = weaponTintTileEl.querySelector('.inv-tint-swatch');
      const cap = weaponTintTileEl.querySelector('.inv-tint-caption');
      if (wQuality) {
        swatch.style.background = wQuality.color;
        swatch.style.boxShadow = `0 0 8px ${wQuality.color}`;
        tile.style.borderColor = wQuality.borderColor;
        cap.textContent = wQuality.label;
        cap.style.color = '#1e293b';
        tile.title = `3D Weapon Tint: ${wQuality.label} (${wItem.name})`;
      } else {
        swatch.style.background = '#94a3b8';
        swatch.style.boxShadow = 'none';
        tile.style.removeProperty('border-color');
        cap.textContent = 'Base';
        cap.style.color = '';
        tile.title = '3D Weapon Tint: Default (equip a weapon to tint it by quality)';
      }
    }
  }

  function createBagSlotButton(bagIndex, dimmed = false) {
    const entry = bagIndex !== null ? state.bag[bagIndex] : null;
    const item = entry ? getItemSpec(entry.itemId) : null;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inv-slot inv-bag-slot';

    if (bagIndex === null) {
      btn.classList.add('is-empty', 'is-placeholder');
      btn.disabled = true;
      btn.tabIndex = -1;
      btn.setAttribute('aria-hidden', 'true');
      return btn;
    }

    btn.dataset.bagIndex = String(bagIndex);
    btn.setAttribute('aria-label', item ? `${item.name} (bag slot ${bagIndex + 1})` : `Bag slot ${bagIndex + 1}`);

    if (!item) {
      btn.classList.add('is-empty');
      btn.innerHTML = `<div class="inv-slot-art"></div>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeSwapPopover();
        selectedTarget = null;
        syncSelectionRings();
        renderInspector();
      });
      return btn;
    }

    const quality = getItemQualitySpec(item.quality);
    btn.classList.add('is-filled', `q-${quality.id}`);
    if (item.type === 'consumable') btn.classList.add('is-consumable');
    if (dimmed) btn.classList.add('is-dimmed');
    if (selectedTarget && selectedTarget.kind === 'bag' && selectedTarget.key === bagIndex) {
      btn.classList.add('is-selected');
    }
    btn.style.setProperty('--q-color', quality.color);
    btn.style.setProperty('--q-border', quality.borderColor);

    const qtyHtml =
      item.stackable && entry.qty > 1
        ? `<span class="inv-stack-qty mono">${entry.qty}</span>`
        : '';
    const cdHtml =
      item.type === 'consumable'
        ? `<div class="inv-cd-veil" hidden><span class="inv-cd-text mono"></span></div>`
        : '';

    btn.innerHTML =
      `<div class="inv-slot-art">${renderCssItemIconHtml(item.type, quality.color, false)}</div>` +
      qtyHtml +
      cdHtml;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSwapPopover();
      selectedTarget = { kind: 'bag', key: bagIndex };
      syncSelectionRings();
      renderInspector();
    });

    btn.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeSwapPopover();
      if (isEquipmentType(item.type)) {
        onEquip?.(bagIndex);
      } else if (item.type === 'consumable') {
        onUse?.(bagIndex);
      } else if (item.type === 'material') {
        setStatus(`${item.name} is a crafting material.`, false);
      }
    });

    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openDropConfirm(bagIndex, item, entry.qty);
    });

    btn.addEventListener('pointerenter', (e) => {
      hoveredTarget = { kind: 'bag', key: bagIndex };
      updateTooltipFromHover(e.clientX, e.clientY);
    });
    btn.addEventListener('pointermove', (e) => {
      if (hoveredTarget && hoveredTarget.kind === 'bag' && hoveredTarget.key === bagIndex) {
        positionTooltip(e.clientX, e.clientY);
      }
    });
    btn.addEventListener('pointerleave', () => {
      if (hoveredTarget && hoveredTarget.kind === 'bag' && hoveredTarget.key === bagIndex) {
        hoveredTarget = null;
        hideTooltip();
      }
    });

    renderedBagButtons.push(btn);
    return btn;
  }

  function buildSectionBar(sectionId, glyphClass, titleText, countText, onBuildGrid) {
    const isCollapsed = collapsedSections.has(sectionId);
    const wrap = document.createElement('div');
    wrap.className = `inv-pouch-section${isCollapsed ? ' is-collapsed' : ''}`;

    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'inv-pouch-header';
    head.setAttribute('aria-expanded', String(!isCollapsed));
    head.innerHTML =
      `<span class="inv-pouch-head-left">` +
      `<span class="inv-pouch-badge"><span class="inv-mini-glyph ${escapeHtml(glyphClass)}" aria-hidden="true"><i></i></span></span>` +
      `<span class="inv-pouch-chev" aria-hidden="true">${isCollapsed ? '▸' : '▾'}</span>` +
      `</span>` +
      `<span class="inv-pouch-title">${escapeHtml(titleText)} <span class="inv-pouch-count mono">(${escapeHtml(countText)})</span></span>` +
      `<span class="inv-pouch-head-spacer" aria-hidden="true"></span>`;

    head.addEventListener('click', (e) => {
      e.stopPropagation();
      if (collapsedSections.has(sectionId)) collapsedSections.delete(sectionId);
      else collapsedSections.add(sectionId);
      renderBagSections();
    });

    wrap.appendChild(head);

    if (!isCollapsed) {
      const grid = document.createElement('div');
      grid.className = 'inventory-bag-grid';
      onBuildGrid(grid);
      wrap.appendChild(grid);
    }

    return wrap;
  }

  function renderBagSections() {
    if (!bagSectionsEl) return;
    bagSectionsEl.innerHTML = '';
    renderedBagButtons = [];

    let used = 0;
    for (const s of state.bag) {
      if (s) used++;
    }
    if (bagCountEl) {
      bagCountEl.textContent = `${used}/${INVENTORY_CONFIG.BAG_SIZE}`;
    }

    if (activeTab === 'bag') {
      const filterLabel =
        activeFilter === 'equipment'
          ? 'Backpack · Gear'
          : activeFilter === 'consumable'
            ? 'Backpack · Potions'
            : activeFilter === 'material'
              ? 'Backpack · Materials'
              : 'Backpack';

      const mainSec = buildSectionBar(
        'backpack',
        'g-satchel',
        filterLabel,
        `${used}/${INVENTORY_CONFIG.BAG_SIZE}`,
        (grid) => {
          for (let i = 0; i < INVENTORY_CONFIG.BAG_SIZE; i++) {
            const entry = state.bag[i];
            const item = entry ? getItemSpec(entry.itemId) : null;
            const dimmed = Boolean(item && !matchesFilter(item, activeFilter));
            grid.appendChild(createBagSlotButton(i, dimmed));
          }
        },
      );
      bagSectionsEl.appendChild(mainSec);

      // Compact secondary summary bar for quick orientation when bag is active
      const gearCount = state.bag.filter((s) => s && isEquipmentType(getItemSpec(s.itemId)?.type)).length;
      const potCount = state.bag.filter((s) => s && getItemSpec(s.itemId)?.type === 'consumable').length;
      const matCount = state.bag.filter((s) => s && getItemSpec(s.itemId)?.type === 'material').length;

      const summary = document.createElement('div');
      summary.className = 'inv-pouch-pills';
      summary.innerHTML =
        `<span class="inv-mini-pill">Gear <b class="mono">${gearCount}</b></span>` +
        `<span class="inv-mini-pill">Potions <b class="mono">${potCount}</b></span>` +
        `<span class="inv-mini-pill">Materials <b class="mono">${matCount}</b></span>` +
        `<span class="inv-mini-pill is-free">Free <b class="mono">${INVENTORY_CONFIG.BAG_SIZE - used}</b></span>`;
      bagSectionsEl.appendChild(summary);
    } else {
      // Grouped reference-style multi-pouch scrollwell (Gear, Alchemy, Material)
      const groups = [
        {
          id: 'pouch_gear',
          title: 'Gear Pouch',
          glyph: 'g-blade',
          filterKey: 'equipment',
          indices: [],
          minSlots: 6,
        },
        {
          id: 'pouch_alchemy',
          title: 'Alchemy Pouch',
          glyph: 'g-vial',
          filterKey: 'consumable',
          indices: [],
          minSlots: 6,
        },
        {
          id: 'pouch_materials',
          title: 'Material Pouch',
          glyph: 'g-box',
          filterKey: 'material',
          indices: [],
          minSlots: 6,
        },
      ];

      for (let i = 0; i < INVENTORY_CONFIG.BAG_SIZE; i++) {
        const entry = state.bag[i];
        if (!entry) continue;
        const item = getItemSpec(entry.itemId);
        if (!item) continue;
        if (isEquipmentType(item.type)) groups[0].indices.push(i);
        else if (item.type === 'consumable') groups[1].indices.push(i);
        else if (item.type === 'material' || item.type === 'fish') groups[2].indices.push(i);
        else groups[2].indices.push(i);
      }

      for (const g of groups) {
        if (activeFilter !== 'all' && activeFilter !== g.filterKey) continue;
        const rowsNeeded = Math.max(1, Math.ceil(g.indices.length / 6));
        const totalCells = Math.max(g.minSlots, rowsNeeded * 6);
        const sec = buildSectionBar(
          g.id,
          g.glyph,
          g.title,
          `${g.indices.length}`,
          (grid) => {
            for (const bagIdx of g.indices) {
              grid.appendChild(createBagSlotButton(bagIdx, false));
            }
            for (let k = g.indices.length; k < totalCells; k++) {
              grid.appendChild(createBagSlotButton(null, false));
            }
          },
        );
        bagSectionsEl.appendChild(sec);
      }
    }

    updateCooldowns();
  }

  function renderStats() {
    if (!statsEl) return;
    const s = state.effectiveStats;
    if (!s) {
      statsEl.innerHTML = '';
      return;
    }

    const mpShort = s.resourceLabel === 'Mana' ? 'Mana' : s.resourceLabel;
    const dmgDelta = s.bonusDamage > 0 ? `+${s.bonusDamage}` : 'base';
    const armDelta = s.armor > 0 ? `-${s.armorReductionPct.toFixed(0)}%` : '0%';
    const hpDelta = s.bonusMaxHp > 0 ? `+${s.bonusMaxHp}` : 'base';
    const mpDelta = s.bonusMaxMp > 0 ? `+${s.bonusMaxMp}` : 'base';
    const healDelta = s.healingDonePct > 0 ? `+${s.healingDonePct}%` : 'flat';

    statsEl.innerHTML =
      `<div class="inv-stat-tile" title="Effective primary attack damage (${s.bonusDamage > 0 ? `+${s.bonusDamage} from gear` : 'no gear bonus'})">` +
      `<span class="inv-stat-label">DMG</span>` +
      `<span class="inv-stat-val mono">${s.effectiveDamage}</span>` +
      `<span class="inv-stat-sub${s.bonusDamage > 0 ? ' is-buff' : ''}">${escapeHtml(dmgDelta)}</span>` +
      `</div>` +
      `<div class="inv-stat-tile" title="Total Armor: ${s.armor} (${s.armorReductionPct.toFixed(1)}% damage reduction)">` +
      `<span class="inv-stat-label">ARM</span>` +
      `<span class="inv-stat-val mono">${s.armor}</span>` +
      `<span class="inv-stat-sub${s.armor > 0 ? ' is-buff' : ''}">${escapeHtml(armDelta)}</span>` +
      `</div>` +
      `<div class="inv-stat-tile" title="Max Health (${s.bonusMaxHp > 0 ? `+${s.bonusMaxHp} from gear` : 'no gear bonus'})">` +
      `<span class="inv-stat-label">HP</span>` +
      `<span class="inv-stat-val mono">${s.maxHp}</span>` +
      `<span class="inv-stat-sub${s.bonusMaxHp > 0 ? ' is-buff' : ''}">${escapeHtml(hpDelta)}</span>` +
      `</div>` +
      `<div class="inv-stat-tile" title="Max ${escapeHtml(mpShort)} (${s.bonusMaxMp > 0 ? `+${s.bonusMaxMp} from gear` : 'no gear bonus'})">` +
      `<span class="inv-stat-label">${escapeHtml(mpShort)}</span>` +
      `<span class="inv-stat-val mono">${s.maxMp}</span>` +
      `<span class="inv-stat-sub${s.bonusMaxMp > 0 ? ' is-buff' : ''}">${escapeHtml(mpDelta)}</span>` +
      `</div>` +
      `<div class="inv-stat-tile" title="Bonus Healing Power (+${s.healing} added to heal abilities & health potions)">` +
      `<span class="inv-stat-label">HEAL</span>` +
      `<span class="inv-stat-val mono">+${s.healing}</span>` +
      `<span class="inv-stat-sub${s.healing > 0 ? ' is-buff' : ''}">${escapeHtml(healDelta)}</span>` +
      `</div>`;
  }

  function renderInspector(perfNow = performance.now()) {
    if (!inspectorEl) return;
    validateSelection();

    if (!selectedTarget) {
      inspectorEl.innerHTML =
        `<div class="inv-inspector-empty">` +
        `<span class="inv-inspector-empty-title">Select an item</span>` +
        `<span class="inv-inspector-empty-sub">Click a slot to inspect · Double-click to equip or use</span>` +
        `</div>`;
      return;
    }

    const isEquipped = selectedTarget.kind === 'equip';
    const entry = isEquipped
      ? state.equipment[selectedTarget.key]
      : state.bag[selectedTarget.key];
    const item = entry ? getItemSpec(entry.itemId) : null;
    if (!item) {
      selectedTarget = null;
      renderInspector(perfNow);
      return;
    }

    const quality = getItemQualitySpec(item.quality);
    const typeLabel = ITEM_TYPE_LABELS[item.type] || item.type;
    const healingBonus = state.equipStats?.healing || 0;
    const qty = !isEquipped && entry.qty > 1 ? entry.qty : 1;

    const statLines = [];
    if (item.stats) {
      for (const key of EQUIPMENT_STAT_KEYS) {
        const v = item.stats[key];
        if (Number.isFinite(v) && v > 0) {
          statLines.push(
            `<div class="inv-insp-stat">+${v} ${escapeHtml(EQUIPMENT_STAT_LABELS[key] || key)}</div>`,
          );
        }
      }
    } else if (item.type === 'consumable' && item.effect) {
      if (item.effect.kind === 'heal') {
        const total = item.effect.amount + healingBonus;
        const note = healingBonus > 0 ? ` (${item.effect.amount} + ${healingBonus} heal)` : '';
        statLines.push(
          `<div class="inv-insp-stat is-heal">Restores ${total} Health instantly${escapeHtml(note)}</div>`,
        );
      } else {
        statLines.push(
          `<div class="inv-insp-stat is-mana">Restores ${item.effect.amount} Mana / Resource instantly</div>`,
        );
      }
      statLines.push(
        `<div class="inv-insp-note">Shared ${INVENTORY_CONFIG.CONSUMABLE_COOLDOWN_SEC}s consumable cooldown</div>`,
      );
    } else {
      statLines.push(
        `<div class="inv-insp-note">Crafting material · Max stack ${item.maxStack}</div>`,
      );
    }

    const cdRemMs =
      item.type === 'consumable' ? Math.max(0, state.cooldownEndsPerf - perfNow) : 0;
    const cdSecLabel = cdRemMs > 0 ? ` (${Math.ceil(cdRemMs / 1000)}s)` : '';

    let actionsHtml = '';
    if (isEquipped) {
      actionsHtml = `<button type="button" class="inv-insp-btn primary" data-insp-action="unequip">Unequip</button>`;
    } else if (isEquipmentType(item.type)) {
      const hasCurrent = Boolean(state.equipment[item.slot]);
      actionsHtml =
        `<button type="button" class="inv-insp-btn primary" data-insp-action="equip">${hasCurrent ? 'Swap / Equip' : 'Equip'}</button>` +
        `<button type="button" class="inv-insp-btn danger" data-insp-action="drop">Drop</button>`;
    } else if (item.type === 'consumable') {
      actionsHtml =
        `<button type="button" class="inv-insp-btn primary" data-insp-action="use"${cdRemMs > 0 ? ' disabled' : ''}>Use${escapeHtml(cdSecLabel)}</button>` +
        `<button type="button" class="inv-insp-btn danger" data-insp-action="drop">Drop</button>`;
    } else {
      actionsHtml = `<button type="button" class="inv-insp-btn danger" data-insp-action="drop">Drop</button>`;
    }

    inspectorEl.innerHTML =
      `<div class="inv-insp-card">` +
      `<div class="inv-insp-top">` +
      `<div class="inv-insp-icon-frame q-${escapeHtml(quality.id)}" style="border-color:${escapeHtml(quality.borderColor)}">` +
      renderCssItemIconHtml(item.type, quality.color, false) +
      `</div>` +
      `<div class="inv-insp-head">` +
      `<div class="inv-insp-name-row">` +
      `<span class="inv-insp-name" style="color:${escapeHtml(quality.color)}">${escapeHtml(item.name)}</span>` +
      (item.stackable && qty > 1
        ? `<span class="inv-insp-stack mono">×${qty}</span>`
        : '') +
      `</div>` +
      `<div class="inv-insp-meta">` +
      `<span style="color:${escapeHtml(quality.color)}">${escapeHtml(quality.label)}</span>` +
      `<span>·</span>` +
      `<span>${escapeHtml(typeLabel)}</span>` +
      (isEquipped ? `<span class="inv-insp-eq-pill">Equipped</span>` : '') +
      `</div>` +
      `</div>` +
      `</div>` +
      `<div class="inv-insp-stats">${statLines.join('')}</div>` +
      `<p class="inv-insp-desc">${escapeHtml(item.description)}</p>` +
      `<div class="inv-insp-actions">${actionsHtml}</div>` +
      `</div>`;

    inspectorEl.querySelectorAll('[data-insp-action]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.inspAction;
        if (act === 'unequip' && isEquipped) {
          onUnequip?.(selectedTarget.key);
        } else if (act === 'equip' && !isEquipped) {
          onEquip?.(selectedTarget.key);
        } else if (act === 'use' && !isEquipped) {
          onUse?.(selectedTarget.key);
        } else if (act === 'drop' && !isEquipped) {
          openDropConfirm(selectedTarget.key, item, entry.qty);
        }
      });
    });
  }

  function renderGold() {
    const formatted = formatGoldNumber(state.gold);
    if (goldEl) {
      goldEl.innerHTML =
        `<span class="inv-gold-num">${escapeHtml(formatted)}</span>` +
        `<span class="inv-gold-coin" aria-hidden="true">g</span>`;
    }
    if (goldTopEl) {
      goldTopEl.innerHTML = `<span class="gold-dot"></span>${escapeHtml(formatted)}g`;
    }
  }

  function renderHeaderMeta() {
    if (levelTagEl) {
      levelTagEl.textContent = `(Lv. ${charInfo.level || 1})`;
    }
    if (portraitNameEl) {
      portraitNameEl.textContent = charInfo.name || 'Adventurer';
    }
    if (portraitSubEl) {
      const cls = getClassSpec(charInfo.classId);
      const clsName = cls ? cls.name : 'Adventurer';
      portraitSubEl.textContent = charInfo.specName ? `${clsName} · ${charInfo.specName}` : clsName;
    }
  }

  function renderTabButtons() {
    for (const btn of tabBtns) {
      const isAct = btn.dataset.invTab === activeTab;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    }
    for (const btn of filterBtns) {
      btn.classList.toggle('is-active', btn.dataset.invFilter === activeFilter);
    }
    if (pouchJumpBtn) {
      pouchJumpBtn.classList.toggle('is-active', activeTab === 'pouches');
    }
  }

  function renderAll() {
    renderHeaderMeta();
    renderGold();
    renderTabButtons();
    renderEquipment();
    renderBagSections();
    renderStats();
    renderInspector();
    syncSelectionRings();
    if (hoveredTarget && !overlay.hidden) {
      updateTooltipFromHover();
    }
  }

  /**
   * Update the shared 30-second grey cooldown veil across every visible consumable slot
   * AND live countdown on the inspector's Use button if a consumable is selected.
   */
  function updateCooldowns(perfNow = performance.now()) {
    if (overlay.hidden) return;
    const remainingMs = Math.max(0, state.cooldownEndsPerf - perfNow);
    const ratio =
      remainingMs > 0 && state.cooldownTotalMs > 0
        ? Math.min(1, remainingMs / state.cooldownTotalMs)
        : 0;
    const label =
      remainingMs >= 10_000
        ? `${Math.ceil(remainingMs / 1000)}s`
        : remainingMs > 0
          ? `${(remainingMs / 1000).toFixed(1)}s`
          : '';

    for (const btn of renderedBagButtons) {
      if (!btn.classList.contains('is-consumable')) continue;
      const veil = btn.querySelector('.inv-cd-veil');
      if (!veil) continue;
      if (remainingMs <= 0) {
        if (!veil.hidden) veil.hidden = true;
        continue;
      }
      if (veil.hidden) veil.hidden = false;
      veil.style.setProperty('--cd-ratio', String(ratio));
      const textEl = veil.querySelector('.inv-cd-text');
      if (textEl && textEl.textContent !== label) textEl.textContent = label;
    }

    // Also update live cooldown text on the inspector's Use button if shown
    if (inspectorEl && selectedTarget && selectedTarget.kind === 'bag') {
      const useBtn = inspectorEl.querySelector('[data-insp-action="use"]');
      if (useBtn) {
        if (remainingMs > 0) {
          useBtn.disabled = true;
          const nextTxt = `Use (${Math.ceil(remainingMs / 1000)}s)`;
          if (useBtn.textContent !== nextTxt) useBtn.textContent = nextTxt;
        } else if (useBtn.disabled) {
          useBtn.disabled = false;
          useBtn.textContent = 'Use';
        }
      }
    }
  }

  // Wire tabs, filters, collapse-all, minimize, close, backdrop & drop confirm
  for (const btn of tabBtns) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = btn.dataset.invTab;
      if (next && next !== activeTab) {
        activeTab = next;
        renderTabButtons();
        renderBagSections();
      }
    });
  }

  for (const btn of filterBtns) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const f = btn.dataset.invFilter || 'all';
      activeFilter = activeFilter === f && f !== 'all' ? 'all' : f;
      renderTabButtons();
      renderBagSections();
    });
  }

  if (pouchJumpBtn) {
    pouchJumpBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      activeTab = activeTab === 'pouches' ? 'bag' : 'pouches';
      renderTabButtons();
      renderBagSections();
    });
  }

  if (collapseAllBtn) {
    collapseAllBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const keys =
        activeTab === 'bag'
          ? ['backpack']
          : ['pouch_gear', 'pouch_alchemy', 'pouch_materials'];
      const anyOpen = keys.some((k) => !collapsedSections.has(k));
      for (const k of keys) {
        if (anyOpen) collapsedSections.add(k);
        else collapsedSections.delete(k);
      }
      renderBagSections();
    });
  }

  if (minimizeBtn && windowEl) {
    minimizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      isCompact = !isCompact;
      windowEl.classList.toggle('is-compact', isCompact);
      minimizeBtn.textContent = isCompact ? '+' : '−';
    });
  }

  closeBtn.addEventListener('click', () => close());
  overlay.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === overlay) {
      close();
      return;
    }
    if (
      openSwapSlot !== null &&
      swapPopoverEl &&
      !swapPopoverEl.contains(e.target) &&
      !e.target.closest?.('.inv-equip-caret')
    ) {
      closeSwapPopover();
    }
  });

  confirmBackdropEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === confirmBackdropEl) {
      closeDropConfirm();
    }
  });
  confirmNoBtn.addEventListener('click', () => closeDropConfirm());
  confirmYesBtn.addEventListener('click', () => {
    if (pendingDropSlot !== null) {
      const idx = pendingDropSlot;
      closeDropConfirm();
      onDrop?.(idx);
    }
  });

  function open() {
    overlay.hidden = false;
    portrait.markDirty();
    renderAll();
    onOpenChange?.(true);
  }

  function close() {
    if (overlay.hidden) return;
    closeDropConfirm();
    closeSwapPopover();
    hoveredTarget = null;
    hideTooltip();
    overlay.hidden = true;
    onOpenChange?.(false);
  }

  function toggle() {
    if (overlay.hidden) open();
    else close();
  }

  function isOpen() {
    return !overlay.hidden;
  }

  function handleEscape() {
    if (overlay.hidden) return false;
    if (pendingDropSlot !== null) {
      closeDropConfirm();
      return true;
    }
    if (openSwapSlot !== null) {
      closeSwapPopover();
      return true;
    }
    close();
    return true;
  }

  function setCharacterInfo(info = {}) {
    if (!info) return;
    if (typeof info.name === 'string' && info.name) charInfo.name = info.name;
    if (typeof info.classId === 'string' && info.classId) charInfo.classId = info.classId;
    if (typeof info.specName === 'string') charInfo.specName = info.specName;
    if (Number.isFinite(info.level) && info.level >= 1) charInfo.level = Math.floor(info.level);
    if (info.appearance) charInfo.appearance = { ...info.appearance };

    const wId = state.equipment.weapon?.itemId || null;
    const wQ = wId ? getItemSpec(wId)?.quality || null : info.weaponQuality || null;
    if (charInfo.appearance && charInfo.classId) {
      portrait.setCharacter(charInfo.appearance, charInfo.classId, wQ);
    }
    if (!overlay.hidden) {
      renderHeaderMeta();
    }
  }

  function renderPortraitIfNeeded(renderer) {
    if (overlay.hidden) return;
    portrait.renderIfNeeded(renderer);
  }

  function setServerState(msg) {
    if (!msg) return;
    const nowPerf = performance.now();
    state = {
      bag: Array.isArray(msg.bag)
        ? msg.bag.slice(0, INVENTORY_CONFIG.BAG_SIZE)
        : state.bag,
      equipment: msg.equipment ? { ...state.equipment, ...msg.equipment } : state.equipment,
      gold: Number.isFinite(msg.gold) ? Math.max(0, Math.round(msg.gold)) : state.gold,
      equipStats: msg.equipStats ? { ...msg.equipStats } : state.equipStats,
      effectiveStats: msg.effectiveStats ? { ...msg.effectiveStats } : state.effectiveStats,
      cooldownTotalMs:
        Number.isFinite(msg.consumableCooldownTotalMs) && msg.consumableCooldownTotalMs > 0
          ? msg.consumableCooldownTotalMs
          : INVENTORY_CONFIG.CONSUMABLE_COOLDOWN_SEC * 1000,
      cooldownEndsPerf:
        Number.isFinite(msg.consumableCooldownMs) && msg.consumableCooldownMs > 0
          ? nowPerf + msg.consumableCooldownMs
          : 0,
    };
    while (state.bag.length < INVENTORY_CONFIG.BAG_SIZE) state.bag.push(null);

    const wId = state.equipment.weapon?.itemId || null;
    portrait.setWeaponQuality(wId ? getItemSpec(wId)?.quality || null : null);

    if (pendingDropSlot !== null && !state.bag[pendingDropSlot]) {
      closeDropConfirm();
    }
    if (openSwapSlot !== null) {
      closeSwapPopover();
    }

    if (Array.isArray(msg.events) && msg.events.length > 0 && !overlay.hidden) {
      const last = msg.events[msg.events.length - 1];
      setStatus(last.message, last.kind === 'error' || last.kind === 'full');
    }

    if (!overlay.hidden) {
      renderAll();
    }
  }

  function setGold(gold) {
    if (!Number.isFinite(gold)) return;
    state.gold = Math.max(0, Math.round(gold));
    if (!overlay.hidden) renderGold();
  }

  function getUsedCount() {
    let n = 0;
    for (const s of state.bag) {
      if (s) n++;
    }
    return n;
  }

  function getBag() { return [...state.bag]; }

  function getEquipStats() {
    return { ...state.equipStats };
  }

  return {
    open,
    close,
    toggle,
    isOpen,
    handleEscape,
    setCharacterInfo,
    renderPortraitIfNeeded,
    setServerState,
    setGold,
    updateCooldowns,
    getUsedCount,
    getBag,
    getEquipStats,
    setStatus,
  };
}
