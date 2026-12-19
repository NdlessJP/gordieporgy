/**
 * Corpse Loot — tipped body, sparkle cue, vertical Loot Window
 *
 * Compact vertical window: coins row + 1–4 item slots with CSS item icons
 * (reuses inventory icon shapes). Individual slot + Loot All. Server owns loot;
 * client only displays what server sent via MSG.LOOT_STATE / snapshot corpses.
 */

import { LOOT, getItemQualitySpec, getItemSpec } from '../shared/constants.js';
import { renderCssItemIconHtml, buildTooltipCardHtml } from './inventory.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createLootSystem({ network, onToast }) {
  let currentCorpseId = null;
  let currentState = null; // last MSG.LOOT_STATE payload { corpseId, gold, items:[{slot,itemId,qty,...}], remainsMs }
  let hoveredItem = null;

  const overlay = document.getElementById('loot-overlay');
  const windowEl = document.getElementById('loot-window');
  const titleEl = document.getElementById('loot-title');
  const timerEl = document.getElementById('loot-timer');
  const goldRow = document.getElementById('loot-gold-row');
  const goldBtn = document.getElementById('loot-gold-take');
  const goldAmountEl = document.getElementById('loot-gold-amount');
  const slotsEl = document.getElementById('loot-slots');
  const lootAllBtn = document.getElementById('loot-all-btn');
  const closeBtn = document.getElementById('loot-close');
  const tooltipEl = document.getElementById('loot-tooltip');
  const cueEl = document.getElementById('loot-cue');

  if (!overlay || !windowEl) {
    console.warn('[loot] overlay not found');
    return {
      openForCorpse() {},
      close() {},
      isOpen() { return false; },
      getCurrentCorpseId() { return null; },
      handleLootState() {},
      updateCue() {},
      handleSnapshot() {},
    };
  }

  function formatTimer(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}:${String(sec).padStart(2,'0')}` : `${s}s`;
  }

  function hideTooltip() {
    if (!tooltipEl) return;
    tooltipEl.hidden = true;
    tooltipEl.innerHTML = '';
  }

  function showTooltipForItem(itemId, qty, clientX, clientY) {
    if (!tooltipEl || !itemId) return;
    const spec = getItemSpec(itemId);
    if (!spec) return;
    // reuse shared tooltip card builder; provide healingBonus 0 (generic loot preview)
    tooltipEl.innerHTML = buildTooltipCardHtml(spec, { qty, hint: 'Click to loot' , healingBonus: 0 });
    tooltipEl.hidden = false;
    positionTooltip(clientX, clientY);
  }

  function positionTooltip(clientX, clientY) {
    if (!tooltipEl || tooltipEl.hidden) return;
    const pad = 14;
    const vw = window.innerWidth, vh = window.innerHeight;
    const rect = tooltipEl.getBoundingClientRect();
    let x = clientX + pad, y = clientY + pad;
    if (x + rect.width > vw - 10) x = Math.max(10, clientX - rect.width - pad);
    if (y + rect.height > vh - 10) y = Math.max(10, clientY - rect.height - pad);
    tooltipEl.style.left = `${Math.round(x)}px`;
    tooltipEl.style.top = `${Math.round(y)}px`;
  }

  function render() {
    if (!currentState || !currentCorpseId) {
      // empty state — keep window hidden unless server says ok
      slotsEl.innerHTML = '<div class="loot-empty">Empty</div>';
      return;
    }
    const st = currentState;
    // header
    const monsterLabel = st.monsterType ? st.monsterType.replace(/_/g, ' ') : 'Corpse';
    titleEl.textContent = monsterLabel;
    timerEl.textContent = st.remainsMs ? formatTimer(st.remainsMs) : '';

    // gold row
    const gold = st.gold || 0;
    goldRow.hidden = false;
    goldRow.classList.toggle('is-empty', gold <= 0);
    goldAmountEl.textContent = gold > 0 ? `${gold}g` : '—';
    goldBtn.disabled = gold <= 0;
    goldBtn.hidden = false;

    // slots
    slotsEl.innerHTML = '';
    const items = Array.isArray(st.items) ? st.items : [];
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'loot-empty';
      empty.textContent = gold > 0 ? 'Take coins above' : 'Empty';
      slotsEl.appendChild(empty);
    } else {
      for (const it of items) {
        const spec = getItemSpec(it.itemId);
        const qSpec = spec ? getItemQualitySpec(spec.quality) : null;
        const color = qSpec ? qSpec.color : '#9ca3af';
        const borderColor = qSpec ? qSpec.borderColor : '#9ca3af';

        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'loot-slot';
        row.dataset.slot = String(it.slot);
        row.style.setProperty('--q-color', color);
        row.style.setProperty('--q-border', borderColor);
        const qtyHtml = spec && spec.stackable && it.qty > 1 ? `<span class="loot-qty mono">×${it.qty}</span>` : '';
        row.innerHTML =
          `<span class="loot-slot-icon">${renderCssItemIconHtml(spec ? spec.type : 'material', color, false)}</span>` +
          `<span class="loot-slot-info">` +
          `<span class="loot-slot-name" style="color:${escapeHtml(color)}">${escapeHtml(spec ? spec.name : it.itemId)}</span>` +
          `<span class="loot-slot-meta mono" style="color:${escapeHtml(color)}">${escapeHtml(spec ? spec.quality : 'crude')} · ${escapeHtml(spec ? (spec.type||'') : '')}</span>` +
          `</span>` +
          qtyHtml;

        row.addEventListener('click', (e) => {
          e.stopPropagation();
          // take single slot
          network.send({ type: 'loot_take', corpseId: currentCorpseId, slot: it.slot });
        });
        row.addEventListener('pointerenter', (e) => {
          showTooltipForItem(it.itemId, it.qty, e.clientX, e.clientY);
        });
        row.addEventListener('pointermove', (e) => positionTooltip(e.clientX, e.clientY));
        row.addEventListener('pointerleave', hideTooltip);

        slotsEl.appendChild(row);
      }
    }

    // Loot All enabled if anything remains
    const hasAny = gold > 0 || items.length > 0;
    lootAllBtn.disabled = !hasAny;
  }

  function open() {
    overlay.hidden = false;
    render();
  }

  function close() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    currentCorpseId = null;
    currentState = null;
    hideTooltip();
    // clear cue maybe
  }

  function openForCorpse(corpseId) {
    if (!corpseId) return;
    currentCorpseId = corpseId;
    // keep previous state until server replies, but show window with loading
    titleEl.textContent = 'Looting…';
    timerEl.textContent = '';
    goldRow.hidden = true;
    slotsEl.innerHTML = '<div class="loot-empty">Loading…</div>';
    overlay.hidden = false;
    // ask server for fresh loot state
    network.send({ type: 'loot_open', corpseId });
  }

  function handleLootState(msg) {
    if (!msg) return;
    // Server may send ok:false
    if (!msg.ok) {
      // If we had this corpse open, close with message
      if (msg.corpseId && currentCorpseId === msg.corpseId) {
        close();
      }
      if (msg.message) onToast?.(msg.message, 'quest-warn');
      return;
    }
    // Empty flag — corpse despawned after looting last slot
    if (msg.empty) {
      if (msg.goldTaken || msg.looted) {
        // already handled via toast; close
      }
      if (msg.message) onToast?.(msg.message, 'loot-toast');
      close();
      return;
    }
    // Normal loot state update for this corpse
    const cid = msg.corpseId || msg.corpseId === '' ? msg.corpseId : currentCorpseId;
    if (cid) currentCorpseId = cid;
    else if (!currentCorpseId) currentCorpseId = msg.corpseId || null;

    currentState = {
      corpseId: msg.corpseId || currentCorpseId,
      monsterType: msg.monsterType || currentState?.monsterType || null,
      gold: typeof msg.gold === 'number' ? msg.gold : 0,
      items: Array.isArray(msg.items) ? msg.items : [],
      remainsMs: typeof msg.remainsMs === 'number' ? msg.remainsMs : (currentState?.remainsMs || LOOT.CORPSE_DURATION_MS),
    };
    // Ensure overlay open
    if (overlay.hidden) overlay.hidden = false;
    render();
    if (msg.message) {
      // Don't spam for every slot refresh, but show looted feedback
      if (msg.looted || msg.goldTaken) onToast?.(msg.message, 'loot-toast');
    }
    // If empty came without flag but state indicates empty, next tick server will delete; keep open until server says empty
    if (currentState.gold <= 0 && currentState.items.length === 0) {
      // allow one frame to show empty then auto-close next message
    }
  }

  // Cue: golden sparkle + [F] Loot hover cue within melee range
  // Called from main tick with nearest lootable corpse distance
  function updateCue(nearestCorpse, localEnt) {
    if (!cueEl) return;
    if (!nearestCorpse || !nearestCorpse.hasLoot) {
      cueEl.hidden = true;
      return;
    }
    // Only show within interact range and not dead
    if (!localEnt || localEnt.dead) {
      cueEl.hidden = true;
      return;
    }
    const d = Math.hypot(nearestCorpse.x - localEnt.renderX, nearestCorpse.z - localEnt.renderZ);
    if (d <= LOOT.INTERACT_RANGE + 0.6) {
      cueEl.hidden = false;
      cueEl.textContent = '[F] Loot';
      cueEl.dataset.corpseId = nearestCorpse.id;
    } else {
      cueEl.hidden = true;
    }
  }

  // Snapshot corpses may indicate our opened corpse vanished (expired or looted by other)
  function handleSnapshotCorpses(corpses) {
    if (!currentCorpseId) return;
    if (!Array.isArray(corpses) || corpses.length === 0) {
      // no corpses at all — if we had one open, it despawned
      close();
      return;
    }
    const still = corpses.find(c => c.id === currentCorpseId);
    if (!still) {
      // corpse removed (expired or looted by someone else)
      close();
    } else if (currentState) {
      // Update timer countdown from snapshot (authoritative remainsMs)
      currentState.remainsMs = still.remainsMs;
      if (!overlay.hidden) {
        timerEl.textContent = formatTimer(still.remainsMs);
      }
    }
  }

  // Wire UI events
  closeBtn?.addEventListener('click', close);
  overlay?.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  goldBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!currentCorpseId) return;
    network.send({ type: 'loot_take', corpseId: currentCorpseId, slot: -1, takeGold: true });
  });
  lootAllBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!currentCorpseId) return;
    network.send({ type: 'loot_take_all', corpseId: currentCorpseId });
  });

  // Timer tick — update countdown every 250ms
  setInterval(() => {
    if (!overlay.hidden && currentState && typeof currentState.remainsMs === 'number') {
      currentState.remainsMs = Math.max(0, currentState.remainsMs - 250);
      timerEl.textContent = formatTimer(currentState.remainsMs);
      if (currentState.remainsMs <= 0) {
        close();
      }
    }
  }, 250);

  return {
    openForCorpse,
    close,
    isOpen() { return !overlay.hidden; },
    getCurrentCorpseId() { return currentCorpseId; },
    handleLootState,
    updateCue,
    handleSnapshotCorpses,
  };
}
