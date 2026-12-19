/**
 * Corpse Loot — tipped body, sparkle cue, vertical Loot Window
 *
 * Compact vertical window: coins row + 1–4 item slots with CSS item icons
 * (reuses inventory icon shapes). Each item has its own Take button;
 * if more than one entry (gold+items) a Loot All footer is shown.
 * Server owns loot; client only displays what server sent via MSG.LOOT_STATE.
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
  const lootFooter = document.querySelector('.loot-footer');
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
    tooltipEl.innerHTML = buildTooltipCardHtml(spec, { qty, hint: 'Click Take to loot' , healingBonus: 0 });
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
      slotsEl.innerHTML = '<div class="loot-empty">Empty</div>';
      return;
    }
    const st = currentState;
    const monsterLabel = st.monsterType ? st.monsterType.replace(/_/g, ' ') : 'Corpse';
    titleEl.textContent = monsterLabel;
    timerEl.textContent = st.remainsMs ? formatTimer(st.remainsMs) : '';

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

        const row = document.createElement('div');
        row.className = 'loot-slot';
        row.dataset.slot = String(it.slot);
        row.style.setProperty('--q-color', color);
        row.style.setProperty('--q-border', borderColor);

        const iconWrap = document.createElement('span');
        iconWrap.className = 'loot-slot-icon';
        iconWrap.innerHTML = renderCssItemIconHtml(spec ? spec.type : 'material', color, false);

        const info = document.createElement('span');
        info.className = 'loot-slot-info';
        info.innerHTML =
          `<span class="loot-slot-name" style="color:${escapeHtml(color)}">${escapeHtml(spec ? spec.name : it.itemId)}</span>` +
          `<span class="loot-slot-meta mono" style="color:${escapeHtml(color)}">${escapeHtml(spec ? spec.quality : 'crude')} · ${escapeHtml(spec ? (spec.type||'') : '')}</span>`;

        row.appendChild(iconWrap);
        row.appendChild(info);

        if (spec && spec.stackable && it.qty > 1) {
          const qty = document.createElement('span');
          qty.className = 'loot-qty mono';
          qty.textContent = `×${it.qty}`;
          row.appendChild(qty);
        }

        const takeBtn = document.createElement('button');
        takeBtn.type = 'button';
        takeBtn.className = 'loot-slot-take';
        takeBtn.textContent = 'Take';
        takeBtn.dataset.slot = String(it.slot);
        takeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          hideTooltip();
          network.send({ type: 'loot_take', corpseId: currentCorpseId, slot: it.slot });
        });
        row.appendChild(takeBtn);

        // clicking the row (outside the Take button) also loots for convenience
        row.addEventListener('click', (e) => {
          if (e.target.closest('.loot-slot-take')) return;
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

    // Loot All: show only when more than one entry — spec: "if more than one theres a take or take all"
    const totalEntries = (gold > 0 ? 1 : 0) + items.length;
    const hasAny = totalEntries > 0;
    // Footer holds Loot All — hide when only a single takeable (gold alone or one item)
    if (lootFooter) lootFooter.hidden = totalEntries <= 1;
    if (lootAllBtn) {
      lootAllBtn.hidden = false;
      lootAllBtn.disabled = !hasAny;
      lootAllBtn.textContent = 'Loot All';
    }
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
  }

  function openForCorpse(corpseId) {
    if (!corpseId) return;
    // If clicking same corpse while window already open, toggle closed (prevents "stuck" modal)
    if (currentCorpseId === corpseId && !overlay.hidden) {
      close();
      return;
    }
    currentCorpseId = corpseId;
    titleEl.textContent = 'Looting…';
    timerEl.textContent = '';
    goldRow.hidden = true;
    slotsEl.innerHTML = '<div class="loot-empty">Loading…</div>';
    if (lootFooter) lootFooter.hidden = true;
    overlay.hidden = false;
    network.send({ type: 'loot_open', corpseId });
  }

  function handleLootState(msg) {
    if (!msg) return;
    if (!msg.ok) {
      if (msg.corpseId && currentCorpseId === msg.corpseId) {
        close();
      }
      if (msg.message) onToast?.(msg.message, 'quest-warn');
      return;
    }
    if (msg.empty) {
      if (msg.message) onToast?.(msg.message, 'loot-toast');
      close();
      return;
    }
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
    if (overlay.hidden) overlay.hidden = false;
    render();
    if (msg.message) {
      if (msg.looted || msg.goldTaken) onToast?.(msg.message, 'loot-toast');
    }
    if (currentState.gold <= 0 && currentState.items.length === 0) {
      // server will send empty next tick — keep briefly then auto-close via snapshot
    }
  }

  function updateCue(nearestCorpse, localEnt) {
    if (!cueEl) return;
    if (!nearestCorpse || !nearestCorpse.hasLoot) {
      cueEl.hidden = true;
      return;
    }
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

  function handleSnapshotCorpses(corpses) {
    if (!currentCorpseId) return;
    if (!Array.isArray(corpses) || corpses.length === 0) {
      close();
      return;
    }
    const still = corpses.find(c => c.id === currentCorpseId);
    if (!still) {
      close();
    } else if (currentState) {
      currentState.remainsMs = still.remainsMs;
      if (!overlay.hidden) {
        timerEl.textContent = formatTimer(still.remainsMs);
      }
      // auto-close if walked far from the corpse (> loot range + cushion) for >1s? handled via cue + close on move
      // Instead we keep window but cue disappears — user can still close via ESC/X
    }
  }

  // Wire UI events
  closeBtn?.addEventListener('click', close);
  overlay?.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  // clicking gold row (anywhere) also takes gold; button has its own handler
  goldRow?.addEventListener('click', (e) => {
    if (e.target.closest('#loot-gold-take')) return;
    if (!currentCorpseId) return;
    const st = currentState;
    if (!st || (st.gold||0) <= 0) return;
    network.send({ type: 'loot_take', corpseId: currentCorpseId, slot: -1, takeGold: true });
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

  // Extra: close loot when corpse goes out of interact range (prevents stuck window while running away)
  // Called from main.js animate via updateLootCue already; we expose isOpen for that check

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
