/**
 * Crafting System — Client Side (K window)
 * - Shows profession levels, recipes, materials, craft button
 * - Sends CRAFT_REQUEST to server, handles CRAFT_RESULT
 */
import { RECIPES, PROFESSIONS, getItemSpec, getItemQualitySpec, MSG } from '../shared/constants.js';

export function createCraftingSystem(opts) {
  const { network, showToast, getProfessionState, getInventoryBag } = opts;

  let overlay = null;
  let listEl = null;
  let detailEl = null;
  let professionBarsEl = null;
  let isOpen = false;

  function ensureDom() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.id = 'crafting-overlay';
    overlay.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:720px;max-width:92vw;max-height:78vh;background:rgba(15,23,33,0.96);border:1px solid rgba(245,158,11,0.5);border-radius:12px;display:none;flex-direction:column;z-index:45;box-shadow:0 20px 60px rgba(0,0,0,0.6);overflow:hidden;';
    overlay.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(245,158,11,0.25);background:rgba(245,158,11,0.08);">
        <div style="font-weight:900;font-size:16px;color:#fde68a;letter-spacing:0.02em;">Crafting</div>
        <button id="crafting-close" style="background:rgba(15,23,33,0.8);border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:6px 12px;border-radius:6px;cursor:pointer;font-weight:700;">✕ Close (K)</button>
      </div>
      <div id="crafting-professions" style="display:flex;gap:8px;padding:10px 16px;flex-wrap:wrap;border-bottom:1px solid rgba(148,163,184,0.12);"></div>
      <div style="display:flex;flex:1;min-height:0;">
        <div id="crafting-list" style="flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;border-right:1px solid rgba(148,163,184,0.12);"></div>
        <div id="crafting-detail" style="width:280px;padding:12px;display:flex;flex-direction:column;gap:10px;background:rgba(255,255,255,0.02);overflow-y:auto;"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    listEl = overlay.querySelector('#crafting-list');
    detailEl = overlay.querySelector('#crafting-detail');
    professionBarsEl = overlay.querySelector('#crafting-professions');
    overlay.querySelector('#crafting-close').addEventListener('click', () => setOpen(false));
    // Click outside to close?
    overlay.addEventListener('click', (e) => { if (e.target === overlay) setOpen(false); });
  }
  ensureDom();

  function getBagCounts() {
    const bag = getInventoryBag ? getInventoryBag() : [];
    const counts = new Map();
    for (const slot of bag) {
      if (!slot) continue;
      counts.set(slot.itemId, (counts.get(slot.itemId) || 0) + slot.qty);
    }
    return counts;
  }

  function render() {
    ensureDom();
    const profs = getProfessionState ? getProfessionState() : null;
    // Profession bars
    if (professionBarsEl) {
      professionBarsEl.innerHTML = '';
      for (const pid of Object.keys(PROFESSIONS)) {
        const spec = PROFESSIONS[pid];
        const state = profs && profs[pid] ? profs[pid] : { level: 1, xp: 0, xpToNext: 100, xpForNext: 100 };
        const pct = state.xpForNext > 0 ? Math.min(100, Math.round((state.xp / state.xpForNext) * 100)) : 100;
        const bar = document.createElement('div');
        bar.style.cssText = 'flex:1;min-width:120px;background:rgba(15,23,33,0.8);border:1px solid rgba(148,163,184,0.15);border-radius:8px;padding:8px;';
        bar.innerHTML = `
          <div style="font-size:11px;font-weight:800;color:${spec.color};letter-spacing:0.04em;text-transform:uppercase;">${spec.name}</div>
          <div style="font-size:12px;font-weight:700;color:#f1f5f9;margin:2px 0;">Lv.${state.level} <span style="font-weight:500;color:#94a3b8;">${state.xp}/${state.xpForNext} XP</span></div>
          <div style="height:6px;background:rgba(148,163,184,0.18);border-radius:3px;overflow:hidden;"><div style="height:100%;width:${pct}%;background:${spec.color};border-radius:3px;transition:width 0.3s;"></div></div>
        `;
        professionBarsEl.appendChild(bar);
      }
    }

    // Recipe list
    if (!listEl) return;
    listEl.innerHTML = '';
    const counts = getBagCounts();
    let selected = RECIPES[0];
    for (const rec of RECIPES) {
      const outSpec = getItemSpec(rec.output.itemId);
      if (!outSpec) continue;
      const qSpec = getItemQualitySpec(outSpec.quality);
      const canCraft = rec.inputs.every(inp => (counts.get(inp.itemId) || 0) >= inp.qty);
      const profState = profs ? profs[rec.profession] : { level: 1 };
      const meetsLevel = profState.level >= rec.levelReq;
      const row = document.createElement('div');
      row.style.cssText = `display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;border:1px solid ${canCraft && meetsLevel ? 'rgba(34,197,94,0.35)' : 'rgba(148,163,184,0.15)'};background:${canCraft && meetsLevel ? 'rgba(34,197,94,0.06)' : 'rgba(255,255,255,0.03)'};cursor:pointer;opacity:${meetsLevel ? '1' : '0.6'};`;
      row.innerHTML = `
        <div style="width:36px;height:36px;border-radius:6px;background:${qSpec.borderColor}22;border:1px solid ${qSpec.borderColor};display:flex;align-items:center;justify-content:center;font-size:18px;">⚒️</div>
        <div style="flex:1;">
          <div style="font-weight:700;font-size:13px;color:#f1f5f9;">${rec.name}</div>
          <div style="font-size:11px;color:#94a3b8;">Lv.${rec.levelReq} ${rec.profession} • +${rec.xp} XP</div>
          <div style="font-size:11px;color:${canCraft ? '#4ade80' : '#f87171'};">${rec.inputs.map(inp => `${inp.qty}x ${getItemSpec(inp.itemId)?.name || inp.itemId}`).join(', ')}</div>
        </div>
        <div style="font-size:11px;font-weight:700;color:${meetsLevel ? '#e2e8f0' : '#f87171'};">${meetsLevel ? (canCraft ? 'Ready' : 'Missing mats') : `Need Lv.${rec.levelReq}`}</div>
      `;
      row.addEventListener('click', () => showDetail(rec));
      listEl.appendChild(row);
    }
    // Show first detail initially
    if (selected) showDetail(selected);
  }

  function showDetail(rec) {
    if (!detailEl) return;
    const outSpec = getItemSpec(rec.output.itemId);
    const qSpec = outSpec ? getItemQualitySpec(outSpec.quality) : { color: '#94a3b8', borderColor: '#64748b', label: 'Unknown' };
    const counts = getBagCounts();
    detailEl.innerHTML = `
      <div style="font-weight:800;font-size:14px;color:${qSpec.color};">${rec.name}</div>
      <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.04em;">${rec.profession} • Level ${rec.levelReq} • +${rec.xp} XP</div>
      <div style="background:rgba(255,255,255,0.04);border-radius:8px;padding:10px;border:1px solid rgba(148,163,184,0.12);">
        <div style="font-size:11px;font-weight:700;color:#cbd5e1;margin-bottom:6px;">Produces</div>
        <div style="display:flex;align-items:center;gap:8px;">
          <div style="width:32px;height:32px;border-radius:6px;background:${qSpec.borderColor}22;border:1px solid ${qSpec.borderColor};display:flex;align-items:center;justify-content:center;">📦</div>
          <div>
            <div style="font-weight:700;font-size:12px;color:${qSpec.color};">${outSpec ? outSpec.name : rec.output.itemId} ×${rec.output.qty}</div>
            <div style="font-size:11px;color:#94a3b8;">${qSpec.label} ${outSpec ? outSpec.type : ''}</div>
          </div>
        </div>
      </div>
      <div style="background:rgba(255,255,255,0.04);border-radius:8px;padding:10px;border:1px solid rgba(148,163,184,0.12);">
        <div style="font-size:11px;font-weight:700;color:#cbd5e1;margin-bottom:6px;">Materials Required</div>
        ${rec.inputs.map(inp => {
          const have = counts.get(inp.itemId) || 0;
          const need = inp.qty;
          const ok = have >= need;
          const spec = getItemSpec(inp.itemId);
          return `<div style="display:flex;justify-content:space-between;font-size:12px;color:${ok ? '#e2e8f0' : '#f87171'};padding:2px 0;"><span>${spec ? spec.name : inp.itemId} ×${need}</span><span>${have}/${need} ${ok ? '✓' : '✗'}</span></div>`;
        }).join('')}
      </div>
      <button id="craft-btn" style="background:${rec.inputs.every(inp => (counts.get(inp.itemId)||0) >= inp.qty) ? '#f59e0b' : '#475569'};color:#0f172a;border:none;border-radius:8px;padding:10px;font-weight:800;font-size:13px;cursor:pointer;">Craft</button>
      <div style="font-size:10px;color:#64748b;">Inventory space required. Materials are consumed on craft.</div>
    `;
    const btn = detailEl.querySelector('#craft-btn');
    if (btn) {
      btn.addEventListener('click', () => {
        network.send({ type: MSG.CRAFT_REQUEST, recipeId: rec.id });
      });
    }
  }

  function setOpen(v) {
    ensureDom();
    isOpen = Boolean(v);
    overlay.style.display = isOpen ? 'flex' : 'none';
    if (isOpen) render();
  }

  function toggle() { setOpen(!isOpen); }

  function isOpenState() { return isOpen; }

  function handleCraftResult(msg) {
    if (!msg) return;
    if (msg.ok) {
      showToast(msg.message || 'Crafted!', '#4ade80');
      render();
    } else {
      showToast(msg.message || 'Craft failed', '#f87171');
    }
  }

  function handleProfessionState(msg) {
    // This is handled by main.js storing state; we just re-render if open
    if (isOpen) render();
  }

  return {
    setOpen,
    toggle,
    isOpen: isOpenState,
    render,
    handleCraftResult,
    handleProfessionState,
    getOverlay: () => overlay,
  };
}
