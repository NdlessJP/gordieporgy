/**
 * Dual-Pane Interactive Skill Tree UI Controller
 *
 * Pure HTML + SVG overlay (zero second Three.js renderer, zero backdrop-filter).
 * Renders side-by-side Class Tree (left, 3 roots, 36 nodes) and Specialization Tree
 * (right, 1 apex root, 31 nodes, 2 switchable specs per class) with:
 * - Directed SVG edges + trimmed arrowheads lit gold/green/slate by live state
 * - Dashed crimson horizontal tier gates (`8 Required`, `18 Required`) turning emerald when unlocked
 * - 3 distinct silhouettes: beveled square, circle, and winged octagonal 2-way choice node
 * - Multi-rank badges (`0/1`, `0/2`), hover tooltips with next-rank previews & lock reasons
 * - Inline 2-option Choice Picker popover (supports instant pick & free choice swap)
 * - Draft editing with Apply Changes, Revert, Recommended Auto-Fill, and per-tree/full Reset
 */

import { CLASSES } from '../shared/constants.js';
import {
  TIER_GATES,
  areTalentStatesEqual,
  buildRecommendedTalentState,
  canInvestNode,
  canRefundNode,
  cloneTalentState,
  computeTalentModifiers,
  createEmptyTalentState,
  formatModifierLines,
  getClassTalentBundle,
  getNodeUnlockStatus,
  getSpecTree,
  getTalentPointBudget,
  getTierSpent,
  summarizeActiveTalentMods,
} from '../shared/talents.js';
import { renderSpecBackdropSvg, renderTalentIconSvg } from './talent-icons.js';

export const TREE_VIEW_W = 540;
export const TREE_VIEW_H = 684;

// Vertical centers for rows 0..9 with extra clear gutters for Gate 1 (y=263) & Gate 2 (y=473)
const ROW_Y = [34, 96, 158, 220, 304, 368, 432, 514, 578, 644];
const GATE_Y = {
  4: 262, // 8 Required
  7: 473, // 18 Required
};

export function getNodeCoords(node) {
  const x = 42 + (node.col / 8) * (TREE_VIEW_W - 84);
  const y = ROW_Y[node.row] ?? 34;
  return { x, y };
}

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildEdgeSvg(tree, ranks, budget) {
  const spent = getTierSpent(tree, ranks).total;
  const hasPoint = spent < budget;
  const defs = `
    <defs>
      <marker id="arr-gold-${tree.id}" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6.2" markerHeight="6.2" orient="auto-start-reverse">
        <path d="M0.5 0.8L7.2 4L0.5 7.2L2 4Z" fill="#f2b938"/>
      </marker>
      <marker id="arr-avail-${tree.id}" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5.8" markerHeight="5.8" orient="auto-start-reverse">
        <path d="M0.5 0.8L7.2 4L0.5 7.2L2 4Z" fill="#4ade80"/>
      </marker>
      <marker id="arr-lock-${tree.id}" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5.4" markerHeight="5.4" orient="auto-start-reverse">
        <path d="M0.5 0.8L7.2 4L0.5 7.2L2 4Z" fill="#596578"/>
      </marker>
    </defs>
  `;

  const lines = [];
  for (const child of tree.nodes) {
    const cPos = getNodeCoords(child);
    const cRank = ranks[child.id] || 0;
    const cUnlock = getNodeUnlockStatus(tree, child.id, ranks);
    const cPad = child.shape === 'choice' ? 23.5 : 22.5;

    for (const pid of child.requires) {
      const parent = tree.byId[pid];
      if (!parent) continue;
      const pPos = getNodeCoords(parent);
      const pMaxed = (ranks[pid] || 0) >= parent.maxRank;
      const dx = cPos.x - pPos.x;
      const dy = cPos.y - pPos.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pPad = parent.shape === 'choice' ? 22.5 : 21.5;
      const x1 = pPos.x + (dx / dist) * pPad;
      const y1 = pPos.y + (dy / dist) * pPad;
      const x2 = cPos.x - (dx / dist) * cPad;
      const y2 = cPos.y - (dy / dist) * cPad;

      let state = 'lock';
      if (pMaxed && cRank > 0) state = 'gold';
      else if (pMaxed && cUnlock.unlocked && hasPoint) state = 'avail';

      const stroke = state === 'gold' ? '#f2b938' : state === 'avail' ? '#4ade80' : '#4a5568';
      const width = state === 'gold' ? 2.5 : state === 'avail' ? 2.0 : 1.75;
      const opacity = state === 'gold' ? 0.96 : state === 'avail' ? 0.78 : 0.72;
      const marker = `url(#arr-${state}-${tree.id})`;
      lines.push(
        `<line class="t-edge t-edge-${state}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity}" marker-end="${marker}"/>`,
      );
    }
  }

  return `${defs}${lines.join('')}`;
}

export function createTalentTreeUI(opts) {
  const {
    overlayEl,
    cardEl,
    titleEl,
    subtitleEl,
    specTabsEl,
    classHeaderEl,
    classResetBtn,
    classStageEl,
    specHeaderEl,
    specResetBtn,
    specStageEl,
    specBackdropEl,
    gateCenterEl,
    statBarEl,
    statusMsgEl,
    recommendBtn,
    resetAllBtn,
    revertBtn,
    applyBtn,
    closeBtn,
    tooltipEl,
    choicePopoverEl,
    onApply,
    onDirtyChange,
  } = opts;

  let classId = 'warrior';
  let level = 1;
  let committedState = createEmptyTalentState(classId);
  let draftState = createEmptyTalentState(classId);
  // Per-spec draft cache so clicking between Spec 1 & Spec 2 tabs preserves browsed points
  let specDraftCache = {};
  let isOpen = false;
  let activeChoice = null; // { pane: 'class'|'spec', nodeId, anchorEl }
  let hoveredNode = null; // { pane, nodeId }
  let statusTimer = null;

  function showInlineStatus(text, tone = 'warn') {
    if (!statusMsgEl) return;
    statusMsgEl.textContent = text;
    statusMsgEl.className = `talent-status-msg tone-${tone}`;
    statusMsgEl.hidden = !text;
    if (statusTimer) clearTimeout(statusTimer);
    if (text) {
      statusTimer = setTimeout(() => {
        statusMsgEl.hidden = true;
      }, 2800);
    }
  }

  function isDirty() {
    return !areTalentStatesEqual(draftState, committedState);
  }

  function notifyDirty() {
    onDirtyChange?.({
      dirty: isDirty(),
      unspent: getUnspentCounts(committedState),
      draftUnspent: getUnspentCounts(draftState),
      specId: committedState.specId,
    });
  }

  function getUnspentCounts(state) {
    const bundle = getClassTalentBundle(classId);
    const specTree = getSpecTree(classId, state.specId);
    const budget = getTalentPointBudget(level);
    const cSpent = getTierSpent(bundle.classTree, state.classRanks).total;
    const sSpent = getTierSpent(specTree, state.specRanks).total;
    return {
      classSpent: cSpent,
      classBudget: budget.classPoints,
      classLeft: Math.max(0, budget.classPoints - cSpent),
      specSpent: sSpent,
      specBudget: budget.specPoints,
      specLeft: Math.max(0, budget.specPoints - sSpent),
      totalLeft: Math.max(0, budget.classPoints - cSpent) + Math.max(0, budget.specPoints - sSpent),
    };
  }

  function closeChoicePopover() {
    activeChoice = null;
    if (choicePopoverEl) {
      choicePopoverEl.hidden = true;
      choicePopoverEl.innerHTML = '';
    }
  }

  function hideTooltip() {
    hoveredNode = null;
    if (tooltipEl) tooltipEl.hidden = true;
  }

  function positionFloatingBox(boxEl, anchorRect, preferAbove = false) {
    if (!boxEl || !anchorRect) return;
    boxEl.hidden = false;
    const bw = boxEl.offsetWidth || 260;
    const bh = boxEl.offsetHeight || 150;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;

    let left = anchorRect.right + 12;
    if (left + bw + pad > vw) {
      left = anchorRect.left - bw - 12;
    }
    if (left < pad) {
      left = Math.max(pad, Math.min(vw - bw - pad, anchorRect.left + anchorRect.width / 2 - bw / 2));
    }

    let top = preferAbove ? anchorRect.top - bh - 10 : anchorRect.top - 8;
    if (top + bh + pad > vh) top = vh - bh - pad;
    if (top < pad) top = pad;

    boxEl.style.left = `${Math.round(left)}px`;
    boxEl.style.top = `${Math.round(top)}px`;
  }

  function renderTooltip(pane, nodeId, anchorEl) {
    if (!tooltipEl || !anchorEl) return;
    if (activeChoice && activeChoice.pane === pane && activeChoice.nodeId === nodeId) {
      tooltipEl.hidden = true;
      return;
    }
    const bundle = getClassTalentBundle(classId);
    const tree = pane === 'class' ? bundle.classTree : getSpecTree(classId, draftState.specId);
    const ranks = pane === 'class' ? draftState.classRanks : draftState.specRanks;
    const choices = pane === 'class' ? draftState.classChoices : draftState.specChoices;
    const budget = getTalentPointBudget(level);
    const maxPts = pane === 'class' ? budget.classPoints : budget.specPoints;
    const node = tree.byId[nodeId];
    if (!node) return;

    const cur = ranks[nodeId] || 0;
    const unlock = getNodeUnlockStatus(tree, nodeId, ranks);
    const spent = getTierSpent(tree, ranks).total;
    const tag = node.capstone
      ? 'Capstone Talent'
      : node.shape === 'choice'
      ? 'Choice Node · Pick 1'
      : node.shape === 'square'
      ? 'Key Talent'
      : 'Passive Talent';

    let html = '';
    if (node.shape === 'choice') {
      const pickedIdx = cur > 0 ? (choices[nodeId] === 1 ? 1 : 0) : -1;
      html = `
        <div class="tt-head">
          <span class="tt-title">Choice Node</span>
          <span class="tt-rank ${cur > 0 ? 'maxed' : unlock.unlocked ? 'avail' : ''}">${cur}/1</span>
        </div>
        <div class="tt-tag">${tag}</div>
        <div class="tt-choice-split">
          ${node.options
            .map((opt, idx) => {
              const lines = formatModifierLines(opt.mods, 1);
              const isPicked = pickedIdx === idx;
              return `
                <div class="tt-choice-opt ${isPicked ? 'picked' : ''}">
                  <div class="tt-choice-name" style="color:${opt.tint}">
                    ${isPicked ? '✓ ' : ''}${escapeHtml(opt.name)}
                  </div>
                  <div class="tt-flavor">${escapeHtml(opt.flavor)}</div>
                  <ul class="tt-lines">${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    } else {
      const displayRank = Math.max(1, cur);
      const curLines = formatModifierLines(node.mods, displayRank);
      const nextLines = cur > 0 && cur < node.maxRank ? formatModifierLines(node.mods, cur + 1) : null;
      html = `
        <div class="tt-head">
          <span class="tt-title" style="color:${cur > 0 ? '#fde68a' : '#f1f5f9'}">${escapeHtml(node.name)}</span>
          <span class="tt-rank ${cur >= node.maxRank ? 'maxed' : unlock.unlocked ? 'avail' : ''}">${cur}/${node.maxRank}</span>
        </div>
        <div class="tt-tag">${tag}</div>
        <div class="tt-flavor">${escapeHtml(node.flavor)}</div>
        <ul class="tt-lines">${curLines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
        ${
          nextLines
            ? `<div class="tt-next-label">Next rank (${cur + 1}/${node.maxRank}):</div>
               <ul class="tt-lines tt-next">${nextLines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`
            : ''
        }
      `;
    }

    if (!unlock.unlocked) {
      html += `<div class="tt-req">${escapeHtml(unlock.reason)}</div>`;
    } else if (cur < node.maxRank && spent >= maxPts) {
      html += `<div class="tt-req">No ${pane === 'class' ? 'Class' : 'Spec'} points remaining.</div>`;
    }

    const hint =
      node.shape === 'choice'
        ? cur > 0
          ? 'Left-click: Swap choice · Right-click: Refund'
          : 'Left-click: Choose option'
        : cur > 0 && cur < node.maxRank
        ? 'Left-click: +1 rank · Right-click: Refund'
        : cur >= node.maxRank
        ? 'Right-click (or Shift+Click): Refund'
        : 'Left-click: Learn talent';
    html += `<div class="tt-hint">${hint}</div>`;

    tooltipEl.innerHTML = html;
    positionFloatingBox(tooltipEl, anchorEl.getBoundingClientRect());
  }

  function openChoicePopover(pane, nodeId, anchorEl) {
    if (!choicePopoverEl) return;
    const bundle = getClassTalentBundle(classId);
    const tree = pane === 'class' ? bundle.classTree : getSpecTree(classId, draftState.specId);
    const ranks = pane === 'class' ? draftState.classRanks : draftState.specRanks;
    const choices = pane === 'class' ? draftState.classChoices : draftState.specChoices;
    const budget = getTalentPointBudget(level);
    const maxPts = pane === 'class' ? budget.classPoints : budget.specPoints;
    const node = tree.byId[nodeId];
    if (!node || node.shape !== 'choice') return;

    const cur = ranks[nodeId] || 0;
    const invCheck = cur === 0 ? canInvestNode(tree, nodeId, ranks, maxPts) : { ok: true };
    const pickedIdx = cur > 0 ? (choices[nodeId] === 1 ? 1 : 0) : -1;

    activeChoice = { pane, nodeId, anchorEl };
    tooltipEl.hidden = true;

    choicePopoverEl.innerHTML = `
      <div class="cp-head">
        <span>Select One Talent</span>
        <button type="button" class="cp-close" aria-label="Close">×</button>
      </div>
      <div class="cp-grid">
        ${node.options
          .map((opt, idx) => {
            const lines = formatModifierLines(opt.mods, 1);
            const selected = pickedIdx === idx;
            return `
              <button type="button" class="cp-opt ${selected ? 'selected' : ''}" data-pick="${idx}" ${!invCheck.ok && cur === 0 ? 'disabled' : ''}>
                <div class="cp-opt-icon" style="--ntint:${opt.tint}">
                  ${renderTalentIconSvg(opt.icon, 24)}
                </div>
                <div class="cp-opt-body">
                  <div class="cp-opt-name">${escapeHtml(opt.name)}</div>
                  <div class="cp-opt-flavor">${escapeHtml(opt.flavor)}</div>
                  <ul class="cp-opt-lines">${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
      ${
        !invCheck.ok && cur === 0
          ? `<div class="cp-locked-note">${escapeHtml(invCheck.reason)}</div>`
          : cur > 0
          ? `<div class="cp-foot"><button type="button" class="cp-refund-btn">Refund Choice</button></div>`
          : ''
      }
    `;

    choicePopoverEl.querySelector('.cp-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeChoicePopover();
    });

    choicePopoverEl.querySelectorAll('.cp-opt').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pick = Number(btn.dataset.pick) === 1 ? 1 : 0;
        if (cur === 0) {
          const check = canInvestNode(tree, nodeId, ranks, maxPts);
          if (!check.ok) {
            showInlineStatus(check.reason, 'warn');
            return;
          }
          ranks[nodeId] = 1;
        }
        choices[nodeId] = pick;
        closeChoicePopover();
        renderAll(nodeId);
      });
    });

    choicePopoverEl.querySelector('.cp-refund-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      attemptRefund(pane, nodeId, anchorEl);
      closeChoicePopover();
    });

    positionFloatingBox(choicePopoverEl, anchorEl.getBoundingClientRect(), false);
  }

  function pulseShakeNode(el) {
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  }

  function attemptInvest(pane, nodeId, btnEl) {
    const bundle = getClassTalentBundle(classId);
    const tree = pane === 'class' ? bundle.classTree : getSpecTree(classId, draftState.specId);
    const ranks = pane === 'class' ? draftState.classRanks : draftState.specRanks;
    const budget = getTalentPointBudget(level);
    const maxPts = pane === 'class' ? budget.classPoints : budget.specPoints;
    const node = tree.byId[nodeId];
    if (!node) return;

    if (node.shape === 'choice') {
      if (activeChoice && activeChoice.pane === pane && activeChoice.nodeId === nodeId) {
        closeChoicePopover();
      } else {
        openChoicePopover(pane, nodeId, btnEl);
      }
      return;
    }

    closeChoicePopover();
    const check = canInvestNode(tree, nodeId, ranks, maxPts);
    if (!check.ok) {
      pulseShakeNode(btnEl);
      showInlineStatus(check.reason, 'warn');
      return;
    }
    ranks[nodeId] = (ranks[nodeId] || 0) + 1;
    renderAll(nodeId);
    const freshEl = (pane === 'class' ? classStageEl : specStageEl).querySelector(
      `[data-node-id="${nodeId}"]`,
    );
    if (freshEl && hoveredNode?.nodeId === nodeId && hoveredNode?.pane === pane) {
      renderTooltip(pane, nodeId, freshEl);
    }
  }

  function attemptRefund(pane, nodeId, btnEl) {
    closeChoicePopover();
    const bundle = getClassTalentBundle(classId);
    const tree = pane === 'class' ? bundle.classTree : getSpecTree(classId, draftState.specId);
    const ranks = pane === 'class' ? draftState.classRanks : draftState.specRanks;
    const choices = pane === 'class' ? draftState.classChoices : draftState.specChoices;

    const check = canRefundNode(tree, nodeId, ranks, choices);
    if (!check.ok) {
      pulseShakeNode(btnEl);
      showInlineStatus(check.reason, 'warn');
      return;
    }
    const next = (ranks[nodeId] || 0) - 1;
    if (next <= 0) {
      delete ranks[nodeId];
      delete choices[nodeId];
    } else {
      ranks[nodeId] = next;
    }
    renderAll();
    const freshEl = (pane === 'class' ? classStageEl : specStageEl).querySelector(
      `[data-node-id="${nodeId}"]`,
    );
    if (freshEl && hoveredNode?.nodeId === nodeId && hoveredNode?.pane === pane) {
      renderTooltip(pane, nodeId, freshEl);
    }
  }

  function renderSinglePane(pane, tree, ranks, choices, budget, stageEl, pulseNodeId = null) {
    const spentInfo = getTierSpent(tree, ranks);
    const hasPoint = spentInfo.total < budget;

    const gateLinesHtml = TIER_GATES.map((g, idx) => {
      const prior = idx === 0 ? spentInfo.upper : spentInfo.upperAndMid;
      const met = prior >= g.required;
      const topPct = ((GATE_Y[g.beforeRow] / TREE_VIEW_H) * 100).toFixed(3);
      const rem = Math.max(0, g.required - prior);
      return `<div class="tree-gate-line ${met ? 'met' : 'locked'}" style="top:${topPct}%">
        <span class="tree-gate-pill mono">${met ? `✓ ${g.required}` : `${g.required} Req (${rem} left)`}</span>
      </div>`;
    }).join('');

    const nodesHtml = tree.nodes
      .map((node) => {
        const { x, y } = getNodeCoords(node);
        const leftPct = ((x / TREE_VIEW_W) * 100).toFixed(3);
        const topPct = ((y / TREE_VIEW_H) * 100).toFixed(3);
        const cur = ranks[node.id] || 0;
        const maxed = cur >= node.maxRank;
        const unlock = getNodeUnlockStatus(tree, node.id, ranks);

        let visualState = 'locked';
        if (maxed) visualState = 'maxed';
        else if (cur > 0 && hasPoint) visualState = 'partial';
        else if (cur > 0) visualState = 'maxed';
        else if (unlock.unlocked && hasPoint) visualState = 'available';

        let innerHtml = '';
        let tint = node.tint || tree.accent || '#38bdf8';
        let ariaName = node.name || 'Talent';

        if (node.shape === 'choice') {
          if (cur > 0) {
            const pick = choices[node.id] === 1 ? 1 : 0;
            const opt = node.options[pick];
            tint = opt.tint || tint;
            ariaName = `${opt.name} (Choice ${pick + 1})`;
            innerHtml = `
              <span class="choice-wing left ${pick === 0 ? 'lit' : ''}"></span>
              <span class="node-core">${renderTalentIconSvg(opt.icon, 22)}</span>
              <span class="choice-wing right ${pick === 1 ? 'lit' : ''}"></span>
            `;
          } else {
            const [oA, oB] = node.options;
            tint = oA.tint || tint;
            ariaName = `${oA.name} or ${oB.name}`;
            innerHtml = `
              <span class="choice-wing left"></span>
              <span class="node-core choice-split-core">
                <span class="split-half split-left" style="color:${oA.tint}">${renderTalentIconSvg(oA.icon, 16)}</span>
                <span class="split-seam"></span>
                <span class="split-half split-right" style="color:${oB.tint}">${renderTalentIconSvg(oB.icon, 16)}</span>
              </span>
              <span class="choice-wing right"></span>
            `;
          }
        } else {
          innerHtml = `<span class="node-core">${renderTalentIconSvg(node.icon, node.capstone ? 24 : 22)}</span>`;
        }

        const isPulsed = pulseNodeId === node.id ? 'just-learned' : '';
        return `
          <button
            type="button"
            class="talent-node shape-${node.shape} state-${visualState} ${node.capstone ? 'is-capstone' : ''} ${isPulsed}"
            data-pane="${pane}"
            data-node-id="${node.id}"
            style="left:${leftPct}%;top:${topPct}%;--ntint:${tint}"
            aria-label="${escapeHtml(ariaName)} ${cur}/${node.maxRank}"
          >
            ${innerHtml}
            <span class="node-rank mono">${cur}/${node.maxRank}</span>
          </button>
        `;
      })
      .join('');

    stageEl.innerHTML = `
      ${gateLinesHtml}
      <svg class="tree-edges-svg" viewBox="0 0 ${TREE_VIEW_W} ${TREE_VIEW_H}" preserveAspectRatio="none" aria-hidden="true">
        ${buildEdgeSvg(tree, ranks, budget)}
      </svg>
      <div class="tree-nodes-layer">${nodesHtml}</div>
    `;

    stageEl.querySelectorAll('.talent-node').forEach((btn) => {
      const nid = btn.dataset.nodeId;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (e.shiftKey) {
          attemptRefund(pane, nid, btn);
        } else {
          attemptInvest(pane, nid, btn);
        }
      });
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        attemptRefund(pane, nid, btn);
      });
      btn.addEventListener('mouseenter', () => {
        hoveredNode = { pane, nodeId: nid };
        renderTooltip(pane, nid, btn);
      });
      btn.addEventListener('mouseleave', () => {
        if (hoveredNode?.pane === pane && hoveredNode?.nodeId === nid) {
          hideTooltip();
        }
      });
      btn.addEventListener('focus', () => {
        hoveredNode = { pane, nodeId: nid };
        renderTooltip(pane, nid, btn);
      });
      btn.addEventListener('blur', () => {
        if (hoveredNode?.pane === pane && hoveredNode?.nodeId === nid) {
          hideTooltip();
        }
      });
    });
  }

  function renderAll(pulseNodeId = null) {
    const cls = CLASSES[classId] || CLASSES.warrior;
    const bundle = getClassTalentBundle(classId);
    const specTree = getSpecTree(classId, draftState.specId);
    const budget = getTalentPointBudget(level);
    const counts = getUnspentCounts(draftState);

    if (cardEl) {
      cardEl.style.setProperty('--spec-accent', specTree.accent || bundle.accent);
      cardEl.style.setProperty('--spec-glow', specTree.bgGlow || 'rgba(56,189,248,0.24)');
      cardEl.style.setProperty('--spec-glow-2', specTree.bgGlowSecondary || 'rgba(14,116,144,0.14)');
      cardEl.style.setProperty('--class-accent', bundle.classTree.accent || bundle.accent);
    }

    if (titleEl) titleEl.textContent = `${cls.name} Skill Trees`;
    if (subtitleEl) {
      subtitleEl.textContent = `Lv.${budget.level} · ${budget.levelPoints} level + ${budget.bonusPoints} test pts · Left-click learn · Right-click refund`;
    }

    if (specTabsEl) {
      specTabsEl.innerHTML = bundle.specs
        .map((sp) => {
          const active = sp.id === specTree.id;
          return `
            <button type="button" class="spec-tab-btn ${active ? 'active' : ''}" data-spec-id="${sp.id}" style="--tab-accent:${sp.accent}" role="tab" aria-selected="${active}">
              <span class="spec-tab-icon">${renderTalentIconSvg(sp.icon, 16)}</span>
              <span class="spec-tab-meta">
                <span class="spec-tab-name">${escapeHtml(sp.name)}</span>
                <span class="spec-tab-role">${escapeHtml(sp.role)}</span>
              </span>
            </button>
          `;
        })
        .join('');

      specTabsEl.querySelectorAll('.spec-tab-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const nextSpecId = btn.dataset.specId;
          if (!nextSpecId || nextSpecId === draftState.specId) return;
          closeChoicePopover();
          hideTooltip();
          // Save current spec draft in memory & restore cached draft for target spec
          specDraftCache[draftState.specId] = {
            ranks: { ...draftState.specRanks },
            choices: { ...draftState.specChoices },
          };
          const cached = specDraftCache[nextSpecId];
          draftState.specId = nextSpecId;
          draftState.specRanks = cached ? { ...cached.ranks } : {};
          draftState.specChoices = cached ? { ...cached.choices } : {};
          renderAll();
        });
      });
    }

    if (classHeaderEl) {
      classHeaderEl.innerHTML = `
        <div class="pane-title-wrap">
          <span class="pane-kicker">CLASS TREE</span>
          <span class="pane-title">${escapeHtml(bundle.classTree.name)}</span>
        </div>
        <div class="pane-pts-badge mono ${counts.classLeft > 0 ? 'has-pts' : ''}" title="${counts.classSpent} spent of ${counts.classBudget} (${budget.levelPoints} level + ${budget.bonusPoints} bonus test pts)">
          <span class="pts-left">${counts.classLeft}</span>
          <span class="pts-sub">left · ${counts.classSpent}/${counts.classBudget}</span>
        </div>
      `;
    }

    if (specHeaderEl) {
      specHeaderEl.innerHTML = `
        <div class="pane-title-wrap">
          <span class="pane-kicker">${escapeHtml(specTree.role.toUpperCase())}</span>
          <span class="pane-title">${escapeHtml(specTree.name)}</span>
        </div>
        <div class="pane-pts-badge mono ${counts.specLeft > 0 ? 'has-pts' : ''}" title="${counts.specSpent} spent of ${counts.specBudget} (${budget.levelPoints} level + ${budget.bonusPoints} bonus test pts)">
          <span class="pts-left">${counts.specLeft}</span>
          <span class="pts-sub">left · ${counts.specSpent}/${counts.specBudget}</span>
        </div>
      `;
    }

    if (specBackdropEl) {
      specBackdropEl.innerHTML = renderSpecBackdropSvg(specTree.emblem, specTree.accent);
    }

    if (gateCenterEl) {
      const cSpent = getTierSpent(bundle.classTree, draftState.classRanks);
      const sSpent = getTierSpent(specTree, draftState.specRanks);
      gateCenterEl.innerHTML = TIER_GATES.map((g, idx) => {
        const cMet = (idx === 0 ? cSpent.upper : cSpent.upperAndMid) >= g.required;
        const sMet = (idx === 0 ? sSpent.upper : sSpent.upperAndMid) >= g.required;
        const bothMet = cMet && sMet;
        const topPct = ((GATE_Y[g.beforeRow] / TREE_VIEW_H) * 100).toFixed(3);
        return `<div class="center-gate-label ${bothMet ? 'met' : ''}" style="top:${topPct}%">${escapeHtml(g.label)}</div>`;
      }).join('');
    }

    renderSinglePane(
      'class',
      bundle.classTree,
      draftState.classRanks,
      draftState.classChoices,
      budget.classPoints,
      classStageEl,
      pulseNodeId,
    );

    renderSinglePane(
      'spec',
      specTree,
      draftState.specRanks,
      draftState.specChoices,
      budget.specPoints,
      specStageEl,
      pulseNodeId,
    );

    // Bottom active stat summary pills
    if (statBarEl) {
      const previewMods = computeTalentModifiers(classId, draftState);
      const pills = summarizeActiveTalentMods(previewMods);
      if (pills.length === 0) {
        statBarEl.innerHTML = `<span class="stat-bar-empty">Click glowing green nodes (or press <strong>Recommended</strong>) to build your character.</span>`;
      } else {
        statBarEl.innerHTML = pills
          .map(
            (p) =>
              `<span class="stat-pill tone-${p.tone}"><span class="sp-k">${escapeHtml(p.label)}</span><span class="sp-v mono">${escapeHtml(p.value)}</span></span>`,
          )
          .join('');
      }
    }

    const dirty = isDirty();
    if (revertBtn) revertBtn.disabled = !dirty;
    if (applyBtn) {
      applyBtn.disabled = !dirty;
      applyBtn.classList.toggle('is-dirty', dirty);
      applyBtn.textContent = dirty ? 'Apply Changes' : 'Applied';
    }
    notifyDirty();
  }

  // Static button bindings
  classResetBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeChoicePopover();
    draftState.classRanks = {};
    draftState.classChoices = {};
    renderAll();
  });

  specResetBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeChoicePopover();
    draftState.specRanks = {};
    draftState.specChoices = {};
    specDraftCache[draftState.specId] = { ranks: {}, choices: {} };
    renderAll();
  });

  resetAllBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeChoicePopover();
    draftState.classRanks = {};
    draftState.classChoices = {};
    draftState.specRanks = {};
    draftState.specChoices = {};
    specDraftCache[draftState.specId] = { ranks: {}, choices: {} };
    showInlineStatus('Draft reset — click Apply Changes to commit.', 'info');
    renderAll();
  });

  recommendBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeChoicePopover();
    const rec = buildRecommendedTalentState(classId, draftState.specId, level);
    draftState = cloneTalentState(rec);
    specDraftCache[draftState.specId] = {
      ranks: { ...rec.specRanks },
      choices: { ...rec.specChoices },
    };
    const specTree = getSpecTree(classId, draftState.specId);
    showInlineStatus(`Loaded starter ${specTree.name} build — click Apply Changes to activate!`, 'good');
    renderAll();
  });

  revertBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeChoicePopover();
    draftState = cloneTalentState(committedState);
    showInlineStatus('Reverted unsaved changes.', 'info');
    renderAll();
  });

  applyBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeChoicePopover();
    if (!isDirty()) return;
    onApply?.(cloneTalentState(draftState));
  });

  closeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    close();
  });

  overlayEl?.addEventListener('click', (e) => {
    if (e.target === overlayEl) {
      close();
    } else if (activeChoice && choicePopoverEl && !choicePopoverEl.contains(e.target)) {
      closeChoicePopover();
    }
  });

  cardEl?.addEventListener('pointerdown', (e) => e.stopPropagation());
  cardEl?.addEventListener('wheel', (e) => e.stopPropagation());

  function open() {
    if (!overlayEl) return;
    isOpen = true;
    overlayEl.hidden = false;
    closeChoicePopover();
    hideTooltip();
    renderAll();
  }

  function close() {
    if (!overlayEl) return;
    isOpen = false;
    overlayEl.hidden = true;
    closeChoicePopover();
    hideTooltip();
  }

  function handleEscape() {
    if (!isOpen) return false;
    if (activeChoice) {
      closeChoicePopover();
      return true;
    }
    close();
    return true;
  }

  function setServerState({ classId: nextClassId, level: nextLevel, state, applied = false, error = null }) {
    const classChanged = nextClassId && nextClassId !== classId;
    if (nextClassId) classId = nextClassId;
    if (Number.isFinite(nextLevel) && nextLevel >= 1) level = nextLevel;

    const hadUnsaved = !classChanged && isDirty();
    if (classChanged) {
      specDraftCache = {};
    }
    if (state) {
      committedState = cloneTalentState(state);
      specDraftCache[committedState.specId] = {
        ranks: { ...committedState.specRanks },
        choices: { ...committedState.specChoices },
      };
      if (classChanged || applied || !hadUnsaved) {
        draftState = cloneTalentState(state);
      }
    }

    if (error) {
      showInlineStatus(error, 'warn');
    } else if (applied) {
      const sp = getSpecTree(classId, committedState.specId);
      showInlineStatus(`${sp.name} talents applied!`, 'good');
    }

    if (isOpen) {
      renderAll();
    } else {
      notifyDirty();
    }
  }

  return {
    open,
    close,
    toggle: () => (isOpen ? close() : open()),
    isOpen: () => isOpen,
    handleEscape,
    setServerState,
    getCommittedState: () => cloneTalentState(committedState),
    getUnspentCounts: () => getUnspentCounts(committedState),
    isDirty,
  };
}
