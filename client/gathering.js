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

  function getEntityPos(ent) {
    if (!ent) return null;
    // Server player entity uses renderX/renderZ, predicted uses x/z
    const x = ent.renderX ?? ent.x ?? ent.state?.x ?? 0;
    const z = ent.renderZ ?? ent.z ?? ent.state?.z ?? 0;
    return { x, z };
  }

  let localGathering = null; // { state:'gathering', nodeId, startAt, endsAt, progress }
  const depletedNodes = new Set(); // ids that are depleted
  let selectedNodeId = null;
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
      if (depletedNodes && depletedNodes.has(n.id)) continue;
      const d = Math.hypot(n.worldX - x, n.worldZ - z);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return best;
  }

  function getNearestNodeIgnoringDepleted(x,z) {
    let best = null;
    let bestDist = GATHERING.INTERACT_RANGE + 0.001;
    for (const n of gatheringNodes) {
      const d = Math.hypot(n.worldX - x, n.worldZ - z);
      if (d < bestDist) { bestDist = d; best = n; }
    }
    return best;
  }

  function isGatheringActive() {
    return Boolean(localGathering && localGathering.state === 'gathering');
  }

  function showPrompt(keyLabel, nearest=null) {
    const label = keyLabel || 'H';
    const name = nearest ? ` ${nearest.spec ? nearest.spec.name : nearest.kind}` : '';
    promptEl.innerHTML = `Press [<span style="color:#fde68a">${label}</span>] to Gather${name ? ' <span style="color:#fde68a">'+name+'</span>' : ''}`;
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
      // Authoritative server time; if we already have optimistic gathering keep earliest endsAt to avoid extending freeze
      const serverEnds = msg.endsAt || (Date.now() + GATHERING.GATHER_SECONDS * 1000);
      if (localGathering && localGathering.state === 'gathering' && localGathering.nodeId === msg.nodeId) {
        // Update to server-authoritative endsAt (may be +RTT later) but keep startAt for progress
        localGathering.endsAt = serverEnds;
        if (msg.progress !== undefined) localGathering.progress = msg.progress;
      } else {
        localGathering = {
          state: 'gathering',
          nodeId: msg.nodeId,
          startAt: Date.now(),
          endsAt: serverEnds,
          progress: msg.progress || 0,
        };
      }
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
    if (msg && msg.nodeId) {
      // Mark depleted for 45s visually until server respawn
      setNodeVisible(msg.nodeId, false);
      // Also try client id mapping
      for (const gn of gatheringNodes) {
        if (msg.nodeId.startsWith(gn.id) || gn.id === msg.nodeId) {
          setNodeVisible(gn.id, false);
        }
      }
    }
  }

  function handleGatheringError(message) {
    if (!message || !localGathering) return;
    const m = message.toLowerCase();
    if (m.includes('gather') || m.includes('resource') || m.includes('too far') || m.includes('depleted') || m.includes('level') || m.includes('already gathering') || m.includes('someone else')) {
      localGathering = null;
      setBarVisible(false);
      hideShake();
    }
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
      // Node respawned — make visible again (handle both id formats)
      setNodeVisible(evt.nodeId, true);
      for (const gn of gatheringNodes) {
        if (evt.nodeId.startsWith(gn.id) || gn.id === evt.nodeId) setNodeVisible(gn.id, true);
      }
      showToast('Resource respawned', '#4ade80');
    } else if (evt.kind === 'gathering_depleted') {
      setNodeVisible(evt.nodeId, false);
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
        const amp = GATHERING.SHAKE_AMPLITUDE;
        if (sceneCtx && sceneCtx.gatheringNodes) {
          for (const g of sceneCtx.gatheringNodes) {
            const nid = g.userData && g.userData.nodeId;
            if (!nid || !shakingNodes.has(nid)) continue;
            // Preserve original offset per node
            if (g.userData.origX === undefined) {
              g.userData.origX = g.position.x;
              g.userData.origZ = g.position.z;
            }
            g.position.x = g.userData.origX + Math.sin(t * 3) * amp;
            g.position.z = g.userData.origZ + Math.cos(t * 3.7) * amp;
          }
        }
        shakeRaf = requestAnimationFrame(animate);
      };
      shakeRaf = requestAnimationFrame(animate);
    }
  }

  function hideShake(nodeId = null) {
    if (nodeId) {
      shakingNodes.delete(nodeId);
      // restore single node immediately
      if (sceneCtx && sceneCtx.gatheringNodes) {
        for (const g of sceneCtx.gatheringNodes) {
          if (g.userData && g.userData.nodeId === nodeId && g.userData.origX !== undefined) {
            g.position.x = g.userData.origX;
            g.position.z = g.userData.origZ;
          }
        }
      }
    } else shakingNodes.clear();
    if (shakingNodes.size === 0 && shakeRaf) {
      cancelAnimationFrame(shakeRaf);
      shakeRaf = null;
      // Reset remaining shaken nodes to original offsets (not 0,0 middle)
      if (sceneCtx && sceneCtx.gatheringNodes) {
        for (const g of sceneCtx.gatheringNodes) {
          if (g.userData && g.userData.origX !== undefined) {
            g.position.x = g.userData.origX;
            g.position.z = g.userData.origZ;
          }
        }
      }
    }
  }

  function setNodeVisible(nodeId, visible) {
    if (visible) depletedNodes.delete(nodeId);
    else depletedNodes.add(nodeId);
    setNodeVisual(nodeId, visible);
    // Also handle prefix-matched client ids
    for (const gn of gatheringNodes) {
      if (gn.id === nodeId) continue;
      if (nodeId.startsWith(gn.id) || gn.id.startsWith(nodeId)) {
        if (visible) depletedNodes.delete(gn.id);
        else depletedNodes.add(gn.id);
        setNodeVisual(gn.id, visible);
      }
    }
  }

  function setSelectedNode(nodeId) {
    selectedNodeId = nodeId || null;
    // Highlight ring + world target ring (green like friendly)
    if (sceneCtx && sceneCtx.gatheringNodes) {
      for (const g of sceneCtx.gatheringNodes) {
        const isSel = g.userData.nodeId === selectedNodeId;
        if (g.userData.gatherRing) {
          g.userData.gatherRing.visible = isSel && !depletedNodes.has(g.userData.nodeId);
          if (isSel) g.userData.gatherRing.material.opacity = 0.95;
        }
        if (isSel) g.userData.wasSelected = true;
      }
    }
    // Also update world target ring for green selection feedback
    if (selectedNodeId) {
      const node = gatheringNodes.find(n=>n.id===selectedNodeId);
      if (node && sceneCtx && typeof sceneCtx.setTargetRing === 'function') {
        const depleted = depletedNodes.has(selectedNodeId);
        if (depleted) {
          sceneCtx.setTargetRing(false);
        } else {
          const rgb = node.spec && node.spec.color ? node.spec.color : '#4ade80';
          sceneCtx.setTargetRing(true, node.worldX, node.worldZ, 1.15, '#4ade80', null);
        }
      }
    } else {
      // Clear target ring only if no combat target selected
      if (sceneCtx && typeof sceneCtx.setTargetRing === 'function') {
        // Don't clear if combat target exists - leave to main.js tick
        // For now clear gathering ring
        try {
          const hasCombatTarget = typeof getSelectedCombatTarget === 'function' && getSelectedCombatTarget();
          if (!hasCombatTarget) sceneCtx.setTargetRing(false);
        } catch(e) { sceneCtx.setTargetRing(false); }
      }
    }
  }
  function clearSelection() { setSelectedNode(null); }

  function syncDepletedFromSnapshot(nodes) {
    if (!Array.isArray(nodes)) return;
    // Build quick map of server depleted states keyed by base id
    const serverMap = new Map();
    for (const n of nodes) {
      serverMap.set(n.id, n.depleted);
      // Also store without counter suffix for prefix matching
      const base = n.id.split(':').slice(0,3).join(':'); // squareId:kind:x,z  (no counter now, but keep compat)
      if (!serverMap.has(base)) serverMap.set(base, n.depleted);
    }
    depletedNodes.clear();
    for (const gn of gatheringNodes) {
      let depleted = serverMap.get(gn.id);
      if (depleted === undefined) {
        // Try prefix match
        for (const [k,v] of serverMap) if (k.startsWith(gn.id) || gn.id.startsWith(k)) { depleted = v; break; }
      }
      if (depleted) {
        depletedNodes.add(gn.id);
        setNodeVisual(gn.id, false);
      } else {
        depletedNodes.delete(gn.id);
        setNodeVisual(gn.id, true);
      }
    }
  }

  function setNodeVisual(nodeId, visible) {
    if (sceneCtx && sceneCtx.gatheringNodes) {
      for (const g of sceneCtx.gatheringNodes) {
        if (g.userData.nodeId === nodeId) {
          // Toggle opacity on all meshes in group
          const opacity = visible ? 1.0 : 0.25;
          g.traverse((child) => {
            if (child.isMesh && child.material && child.material.color) {
              if (child.userData.isGatheringHitbox) return;
              if (child.name === 'gatherRing') return;
              // Keep ring handling separate
              if (!child.material.transparent && opacity < 1) {
                child.material.transparent = true;
              }
              child.material.opacity = opacity;
              child.visible = visible ? true : false; // hide stump? Actually show depleted stump
              if (!visible && child.material.opacity !== undefined) child.material.opacity = 0.25;
            }
          });
          // Handle ring and foliage specifically
          if (g.userData.gatherRing) g.userData.gatherRing.visible = false; // ring hidden when depleted, shown when selected
          if (g.userData.gatherPuff) g.userData.gatherPuff.visible = visible;
          if (g.userData.gatherRock) g.userData.gatherRock.visible = visible;
          // For depleted, hide foliage/rock but keep trunk? For trees, hide puff only
          if (!visible) {
            if (g.userData.gatherPuff) g.userData.gatherPuff.visible = false;
          }
          g.visible = true; // keep group visible so hitbox still discoverable but prompt blocked
          break;
        }
      }
    }
  }

  function updatePromptAndCasting(timeSec, dt, localX, localZ) {
    // Pulse selected ring
    if (selectedNodeId && sceneCtx && sceneCtx.gatheringNodes) {
      for (const g of sceneCtx.gatheringNodes) {
        if (g.userData.nodeId === selectedNodeId && g.userData.gatherRing) {
          const pulse = 0.75 + Math.sin(timeSec * 3.2) * 0.25;
          g.userData.gatherRing.material.opacity = pulse;
          g.userData.gatherRing.scale.setScalar(1.0 + Math.sin(timeSec*2.8)*0.04);
          g.userData.gatherRing.visible = !depletedNodes.has(selectedNodeId);
        }
      }
    }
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
        // Keep rooted but allow movement to resume exactly when bar completes (hide latency)
        if (now >= localGathering.endsAt) {
          // Optimistic completion – server will confirm via handleGatheringResult/idle; just unfreeze locally
          localGathering = null;
          setBarVisible(false);
          hideShake();
          // Do not show toast; wait for server result for loot
        }
      }
      // If we just optimistically completed, fall through to prompt logic next frame; return now to avoid flicker
      if (isGatheringActive()) return;
    }
    const local = getLocalEntity();
    if (!local) { hidePrompt(); return; }
    const pos = getEntityPos(local);
    if (!pos) { hidePrompt(); return; }
    const nearest = getNearestNode(pos.x, pos.z);
    // Also check depletedNodes
    if (nearest && depletedNodes.has(nearest.id)) {
      hidePrompt();
      return;
    }
    if (nearest) {
      const keyLabel = (input && input.getKeyLabel) ? input.getKeyLabel('start_gathering') : 'H';
      showPrompt(keyLabel, nearest);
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
        try { network.send({ type: MSG.GATHERING_CANCEL }); } catch (e) {}
        localGathering = null;
        setBarVisible(false);
        hideShake();
        showToast('Gathering cancelled');
        return;
      }
      const pos = getEntityPos(local);
      if (!pos) { showCombatError('No harvestable resource nearby.'); return; }
      const nearest = selectedNodeId ? gatheringNodes.find(n=>n.id===selectedNodeId) : getNearestNode(pos.x, pos.z);
      // If selected node is depleted or too far, fallback to nearest valid
      let target = nearest;
      if (selectedNodeId) {
        const sel = gatheringNodes.find(n=>n.id===selectedNodeId);
        if (sel) {
          const d = Math.hypot(sel.worldX - pos.x, sel.worldZ - pos.z);
          if (d <= GATHERING.INTERACT_RANGE + 0.2 && !depletedNodes.has(sel.id)) {
            target = sel;
          } else if (!nearest) {
            showCombatError('Selected resource is too far. Move closer.');
            return;
          }
        }
      }
      if (!target) {
        showCombatError('No harvestable resource nearby.');
        return;
      }
      if (depletedNodes.has(target.id)) {
        showCombatError('That resource is depleted. Try again in a few seconds.');
        return;
      }
      // Optimistic rooted freeze – prediction matches server freeze without RTT delay
      const now = Date.now();
      localGathering = {
        state: 'gathering',
        nodeId: target.id,
        startAt: now,
        endsAt: now + GATHERING.GATHER_SECONDS * 1000,
        progress: 0,
      };
      hidePrompt();
      setBarVisible(true);
      if (barLabel) barLabel.textContent = target.spec ? `Gathering ${target.spec.name}...` : 'Gathering...';
      triggerShake(target.id);
      try { network.send({ type: MSG.GATHERING_START, nodeId: target.id }); } catch (e) {}
    });
  }
  bindInput();

  function _getGathering(){ return localGathering; }
  return {
    gatheringNodes,
    getNearestNode,
    getSelectedNodeId: () => selectedNodeId,
    setSelectedNode,
    clearSelection,
    getNearestNodeIgnoringDepleted,
    syncDepletedFromSnapshot,
    setNodeVisible,
    depletedNodes,
    _getGathering,
    isGatheringActive,
    shouldBlockMovement: isGatheringActive,
    shouldBlockAbilities: isGatheringActive,
    shouldBlockWindows: () => false,
    handleGatheringState,
    handleGatheringResult,
    handleGatheringError,
    handleCombatGathering,
    updatePromptAndCasting,
    _getBar: () => barEl,
  };
}
