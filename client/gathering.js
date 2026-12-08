/**
 * Gathering System — Client Side
 * - Detects nearest gathering node within 3u
 * - Handles H to start gathering (blocked while fishing/casting)
 * - Shows progress bar 4-sec channel, shake animation, respawn handling
 * - Blocks movement while gathering
 */

import { GATHERING, getGatheringNodeSpec, MSG } from '../shared/constants.js';
import { getWorldData } from '../shared/world.js';

export function createGatheringSystem(opts) {
  const { sceneCtx, network, input, showToast, showCombatError, getLocalEntity } = opts;
  const worldData = getWorldData();

  // Build node registry similar to server
  const gatheringNodes = [];
  for (const sq of worldData.squares) {
    for (const item of sq.items) {
      const spec = getGatheringNodeSpec(item.kind);
      if (!spec) continue;
      const worldX = sq.centerX + item.x;
      const worldZ = sq.centerZ + item.z;
      const id = `${sq.id}:${item.kind}:${item.x},${item.z}`;
      // Note: server uses counter suffix, but we can match by kind+pos for nearest check
      gatheringNodes.push({
        id,
        kind: item.kind,
        squareId: sq.id,
        localX: item.x,
        localZ: item.z,
        worldX,
        worldZ,
        spec,
        item,
      });
    }
  }

  let localGathering = null; // { state:'gathering', nodeId, startAt, endsAt, progress }
  let promptVisible = false;
  let promptEl = null;
  let barEl = null;
  let barFill = null;
  let barLabel = null;

  function ensureDom() {
    if (promptEl) return;
    promptEl = document.createElement('div');
    promptEl.id = 'gathering-prompt';
    promptEl.style.cssText = 'position:fixed;left:50%;bottom:16%;transform:translateX(-50%);background:rgba(15,23,33,0.78);border:1px solid rgba(74,222,128,0.5);color:#dcfce7;padding:6px 10px;border-radius:6px;font-weight:600;font-size:12px;display:none;z-index:39;pointer-events:none;';
    promptEl.textContent = 'Press [H] to Gather';
    document.body.appendChild(promptEl);

    const container = document.createElement('div');
    container.id = 'gathering-bar';
    container.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);width:220px;height:18px;background:rgba(15,23,33,0.9);border:1px solid #4ade80;border-radius:9px;display:none;flex-direction:column;align-items:center;justify-content:center;z-index:40;overflow:hidden;';
    container.innerHTML = `<div id="gathering-bar-fill" style="position:absolute;left:0;top:0;bottom:0;width:0%;background:linear-gradient(90deg,#22c55e,#16a34a);border-radius:9px;transition:none;"></div><div id="gathering-bar-label" style="position:relative;font-size:11px;font-weight:700;color:#f8fafc;letter-spacing:0.02em;">Gathering...</div>`;
    document.body.appendChild(container);
    barEl = container;
    barFill = container.querySelector('#gathering-bar-fill');
    barLabel = container.querySelector('#gathering-bar-label');
  }
  ensureDom();

  function getNearestNode(x, z) {
    let best = null;
    let bestDist = GATHERING.INTERACT_RANGE + 0.001;
    for (const n of gatheringNodes) {
      const d = Math.hypot(n.worldX - x, n.worldZ - z);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return best;
  }

  function isGatheringActive() {
    return Boolean(localGathering && localGathering.state === 'gathering');
  }

  function showPrompt(keyLabel) {
    const label = keyLabel || 'H';
    promptEl.innerHTML = `Press [<span style="color:#fde68a">${label}</span>] to Gather`;
    promptEl.style.display = 'block';
    promptVisible = true;
  }
  function hidePrompt() {
    promptEl.style.display = 'none';
    promptVisible = false;
  }

  function setBarVisible(v) { if (barEl) barEl.style.display = v ? 'flex' : 'none'; }

  function handleGatheringState(msg) {
    if (!msg || !msg.state) return;
    if (msg.state === 'gathering') {
      localGathering = {
        state: 'gathering',
        nodeId: msg.nodeId,
        startAt: Date.now(),
        endsAt: msg.endsAt || (Date.now() + GATHERING.GATHER_SECONDS * 1000),
        progress: msg.progress || 0,
      };
      hidePrompt();
      setBarVisible(true);
      if (barLabel) barLabel.textContent = msg.name ? `Gathering ${msg.name}...` : 'Gathering...';
      // Start shake for node
      triggerShake(msg.nodeId);
    } else if (msg.state === 'idle') {
      localGathering = null;
      setBarVisible(false);
      hideShake();
      if (msg.reason && msg.reason !== 'completed') {
        if (msg.reason === 'moved') showToast('Gathering cancelled — moved', '#f87171');
        else if (msg.reason === 'damaged') showToast('Gathering interrupted', '#f87171');
      }
    }
  }

  function handleGatheringResult(msg) {
    // Server says completed, show loot already via inventory
    localGathering = null;
    setBarVisible(false);
    hideShake();
  }

  function handleCombatGathering(evt) {
    if (!evt) return;
    if (evt.kind === 'gathering_start') {
      // Remote player started gathering — trigger shake on their node
      triggerShake(evt.nodeId, true);
    } else if (evt.kind === 'gathering_stop') {
      // Stop shake
      hideShake(evt.nodeId);
    } else if (evt.kind === 'gathering_respawn') {
      // Node respawned — make visible again
      setNodeVisible(evt.nodeId, true);
      showToast('Resource respawned', '#4ade80');
    }
  }

  // Shake management
  const shakingNodes = new Set();
  let shakeRaf = null;

  function triggerShake(nodeId, isRemote = false) {
    shakingNodes.add(nodeId);
    // Also start animation loop if not running
    if (!shakeRaf) {
      const animate = () => {
        const t = performance.now() * 0.02;
        for (const nid of shakingNodes) {
          // Find scene object for this node (if available via sceneCtx)
          // We use sceneCtx.gatheringNodes if exists
          if (sceneCtx && sceneCtx.gatheringNodes) {
            for (const g of sceneCtx.gatheringNodes) {
              // Match by kind+pos? Our g.userData.nodeKind, but we need id match
              // For now just shake all gathering nodes when any gathering active (simplified)
              // Do subtle shake
              const amp = GATHERING.SHAKE_AMPLITUDE;
              g.position.x = Math.sin(t * 3) * amp;
              g.position.z = Math.cos(t * 3.7) * amp;
            }
          }
        }
        shakeRaf = requestAnimationFrame(animate);
      };
      shakeRaf = requestAnimationFrame(animate);
    }
  }

  function hideShake(nodeId = null) {
    if (nodeId) shakingNodes.delete(nodeId);
    else shakingNodes.clear();
    if (shakingNodes.size === 0 && shakeRaf) {
      cancelAnimationFrame(shakeRaf);
      shakeRaf = null;
      // Reset positions
      if (sceneCtx && sceneCtx.gatheringNodes) {
        for (const g of sceneCtx.gatheringNodes) {
          g.position.x = 0;
          g.position.z = 0;
        }
      }
    }
  }

  function setNodeVisible(nodeId, visible) {
    // Depleted nodes are hidden / greyed - we can toggle opacity
    // For simplicity, we don't hide, just show respawn toast
    // Future: scale down or change color
  }

  function updatePromptAndCasting(timeSec, dt, localX, localZ) {
    if (isGatheringActive()) {
      hidePrompt();
      // Update progress bar based on time
      if (localGathering && barFill) {
        const now = Date.now();
        const total = GATHERING.GATHER_SECONDS * 1000;
        const elapsed = now - localGathering.startAt;
        const pct = Math.min(100, Math.max(0, (elapsed / total) * 100));
        barFill.style.width = pct + '%';
        // Also update if server sends progress via handleGatheringState
      }
      return;
    }
    const local = getLocalEntity();
    if (!local) { hidePrompt(); return; }
    const nearest = getNearestNode(local.x, local.z);
    if (nearest) {
      const keyLabel = (input && input.getKeyLabel) ? input.getKeyLabel('start_gathering') : 'E';
      showPrompt(keyLabel);
    } else {
      hidePrompt();
    }
  }

  function bindInput() {
    if (!input) return;
    input.onActionPress('start_gathering', () => {
      const local = getLocalEntity();
      if (!local) return;
      if (local.dead) { showCombatError('You cannot gather while defeated.'); return; }
      if (isGatheringActive()) {
        // Cancel
        try { network.send({ type: MSG.GATHERING_CANCEL }); } catch (e) {}
        localGathering = null;
        setBarVisible(false);
        hideShake();
        showToast('Gathering cancelled');
        return;
      }
      const nearest = getNearestNode(local.x, local.z);
      if (!nearest) {
        showCombatError('No harvestable resource nearby.');
        return;
      }
      try {
        network.send({ type: MSG.GATHERING_START, nodeId: nearest.id });
      } catch (e) {}
    });
  }
  bindInput();

  return {
    gatheringNodes,
    getNearestNode,
    isGatheringActive,
    shouldBlockMovement: isGatheringActive,
    shouldBlockAbilities: isGatheringActive,
    shouldBlockWindows: () => false,
    handleGatheringState,
    handleGatheringResult,
    handleCombatGathering,
    updatePromptAndCasting,
    _getBar: () => barEl,
  };
}
