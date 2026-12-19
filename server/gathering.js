/**
 * Authoritative Gathering Server Logic
 * - Harvestable trees/rock nodes (8 kinds, 3u range, 4-sec channel, shake, 45s respawn, cancel on move/damage/conflict)
 * - Single reservation per node (conflict handling)
 * - Profession XP + level checks
 */
import { GATHERING, GATHERING_NODES, getGatheringNodeSpec, MSG, getItemSpec } from '../shared/constants.js';
import { getWorldData } from '../shared/world.js';
import { addItemToBag } from './inventory.js';
import { addProfessionXp, serializeProfessionState } from './professions.js';

export function createGatheringManager({ players, worldData, broadcastJson, sendJson, sendInventoryState, sendProfessionState }) {
  const nodes = new Map(); // nodeId -> { id, kind, squareId, worldX, worldZ, localX, localZ, spec, depletedUntil:0, occupiedBy:null }
  const playerGathering = new Map(); // playerId -> { nodeId, startAt, endsAt, spec }

  function rebuildNodes() {
    nodes.clear();
    const wd = worldData || getWorldData();
    for (const sq of wd.squares) {
      for (const item of sq.items) {
        const spec = getGatheringNodeSpec(item.kind);
        if (!spec) continue;
        const id = `${sq.id}:${item.kind}:${item.x},${item.z}`;
        const worldX = sq.centerX + item.x;
        const worldZ = sq.centerZ + item.z;
        nodes.set(id, {
          id,
          kind: item.kind,
          squareId: sq.id,
          worldX,
          worldZ,
          localX: item.x,
          localZ: item.z,
          spec,
          depletedUntil: 0,
          occupiedBy: null,
        });
      }
    }
  }
  rebuildNodes();

  function getNode(nodeId) {
    if (nodes.has(nodeId)) return nodes.get(nodeId);
    // Fuzzy: try prefix match (old counter suffix)
    for (const [k,v] of nodes) {
      if (nodeId.startsWith(k) || k.startsWith(nodeId)) return v;
    }
    return null;
  }
  function getNodeByPrefix(prefix) {
    if (nodes.has(prefix)) return nodes.get(prefix);
    for (const [k,v] of nodes) if (prefix.startsWith(k) || k.startsWith(prefix)) return v;
    return null;
  }

  function findNearestNodeForPlayer(player, maxDist = GATHERING.INTERACT_RANGE + 0.01) {
    let best = null;
    let bestDist = maxDist;
    const now = Date.now();
    for (const n of nodes.values()) {
      if (n.depletedUntil > now) continue;
      const d = Math.hypot(n.worldX - player.state.x, n.worldZ - player.state.z);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return best;
  }

  function isGathering(playerId) {
    return playerGathering.has(playerId);
  }

  function sendGatheringState(player, state, nodeId = null, extra = {}) {
    sendJson(player.ws, {
      type: MSG.GATHERING_STATE,
      state,
      nodeId,
      playerId: player.id,
      ...extra,
    });
  }

  function startGathering(player, requestedNodeId = null) {
    if (player.dead) {
      sendGatheringState(player, 'idle');
      sendJson(player.ws, { type: MSG.ERROR, message: 'You cannot gather while defeated.' });
      return { ok: false };
    }
    if (playerGathering.has(player.id)) {
      sendJson(player.ws, { type: MSG.ERROR, message: 'You are already gathering.' });
      return { ok: false };
    }
    // Check if player is fishing
    // fishingManager is external, but we can check via players map flag? We'll allow server/index.js to block

    let node = null;
    if (requestedNodeId) {
      node = getNode(requestedNodeId);
      if (node) {
        const dist = Math.hypot(node.worldX - player.state.x, node.worldZ - player.state.z);
        if (dist > GATHERING.INTERACT_RANGE + 0.2) {
          sendJson(player.ws, { type: MSG.ERROR, message: 'Too far from that resource.' });
          return { ok: false };
        }
      }
    }
    if (!node) {
      node = findNearestNodeForPlayer(player);
      if (!node) {
        sendJson(player.ws, { type: MSG.ERROR, message: 'No harvestable resource nearby.' });
        return { ok: false };
      }
    }

    // Depleted check
    const now = Date.now();
    if (node.depletedUntil > now) {
      sendJson(player.ws, { type: MSG.ERROR, message: 'That resource is depleted.' });
      return { ok: false };
    }

    // Conflict check
    if (node.occupiedBy && node.occupiedBy !== player.id) {
      sendJson(player.ws, { type: MSG.ERROR, message: 'Someone else is gathering there.' });
      return { ok: false };
    }

    // Level check
    const prof = player.professions?.[node.spec.profession];
    if (!prof || prof.level < node.spec.levelReq) {
      sendJson(player.ws, { type: MSG.ERROR, message: `Requires ${node.spec.profession} level ${node.spec.levelReq}.` });
      return { ok: false };
    }

    // Reserve
    node.occupiedBy = player.id;
    const startAt = now;
    const endsAt = now + GATHERING.GATHER_SECONDS * 1000;
    const rec = {
      nodeId: node.id,
      squareId: node.squareId,
      worldX: node.worldX,
      worldZ: node.worldZ,
      startAt,
      endsAt,
      spec: node.spec,
      initialX: player.state.x,
      initialZ: player.state.z,
    };
    playerGathering.set(player.id, rec);

    sendGatheringState(player, 'gathering', node.id, {
      progress: 0,
      endsAt,
      durationMs: GATHERING.GATHER_SECONDS * 1000,
      profession: node.spec.profession,
      name: node.spec.name,
    });

    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'gathering_start',
      playerId: player.id,
      playerName: player.name,
      nodeId: node.id,
      kindNode: node.kind,
      x: node.worldX,
      z: node.worldZ,
    });

    console.log(`[gathering] ${player.name} started gathering ${node.spec.name} (${node.id})`);
    return { ok: true, node, rec };
  }

  function cancelGathering(player, reason = 'cancelled', notifyOwner = true) {
    const rec = playerGathering.get(player.id);
    if (!rec) return;
    const node = nodes.get(rec.nodeId);
    if (node && node.occupiedBy === player.id) node.occupiedBy = null;
    playerGathering.delete(player.id);
    if (notifyOwner) {
      sendGatheringState(player, 'idle', null, { reason });
    }
    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'gathering_stop',
      playerId: player.id,
      reason,
    });
    console.log(`[gathering] ${player.name} stopped gathering (${reason})`);
  }

  function completeGathering(player, rec) {
    const node = nodes.get(rec.nodeId);
    if (!node) {
      playerGathering.delete(player.id);
      return;
    }
    // Grant item
    const dropQty = Array.isArray(node.spec.dropQty) ? (node.spec.dropQty[0] + Math.floor(Math.random() * (node.spec.dropQty[1] - node.spec.dropQty[0] + 1))) : (node.spec.dropQty || 1);
    const itemId = node.spec.dropItemId;
    const specItem = getItemSpec(itemId);
    let grantedText = `Gathered ${dropQty}x ${specItem ? specItem.name : itemId}`;
    let added = 0;
    if (specItem) {
      const res = addItemToBag(player.inventory.bag, itemId, dropQty);
      added = res.added;
      if (res.lost > 0) {
        grantedText += ' — dropped on ground (inventory full)';
      }
    }
    // Award profession XP
    const xpGain = node.spec.xp || 10;
    const xpRes = addProfessionXp(player, node.spec.profession, xpGain);
    let levelUpText = '';
    if (xpRes && xpRes.leveled) {
      levelUpText = ` — ${node.spec.profession} level up! ${xpRes.newLevel}`;
    }

    // Mark node depleted (per-spec respawn for commons vs rares)
    const respawnMs = (node.spec.respawnSec || GATHERING.RESPAWN_SECONDS) * 1000;
    node.depletedUntil = Date.now() + respawnMs;
    node.occupiedBy = null;
    playerGathering.delete(player.id);

    // Notify all of depletion (for visuals)
    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'gathering_depleted',
      nodeId: node.id,
      kindNode: node.kind,
      x: node.worldX,
      z: node.worldZ,
    });

    // Broadcast stop + floating text
    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'gathering_stop',
      playerId: player.id,
      reason: 'completed',
      nodeId: node.id,
    });

    // Active Wild Zones: if node grants a temporary buff (herb/ruin), apply it as a timed modifier effect
    let buffApplied = null;
    if (node.spec.buff && !player.dead) {
      const b = node.spec.buff;
      const buffEff = {
        id: b.id,
        type: 'modifier',
        label: b.label,
        category: 'buff',
        color: b.color || '#fde68a',
        sourceId: player.id,
        duration: b.duration,
        remaining: b.duration,
        stat: b.stat,
        multiplier: b.multiplier,
        appliedAt: Date.now(),
      };
      // Replace existing same id or push
      const existingIdx = player.effects.findIndex((e) => e.id === b.id);
      if (existingIdx >= 0) player.effects[existingIdx] = buffEff;
      else player.effects.push(buffEff);
      buffApplied = b;
      grantedText += ` — ${b.label}!`;
    }

    // Send inventory and profession updates
    if (sendInventoryState) {
      sendInventoryState(player, [{ kind: 'loot', itemId, quality: specItem ? specItem.quality : 'crude', message: grantedText + ` (+${xpGain} ${node.spec.profession} XP${levelUpText})` }]);
    }
    if (sendProfessionState) {
      sendProfessionState(player);
    }
    // Also send gathering result for UI
    sendJson(player.ws, {
      type: MSG.GATHERING_RESULT,
      nodeId: node.id,
      itemId,
      qty: added,
      xpGain,
      profession: node.spec.profession,
      leveled: xpRes ? xpRes.leveled : false,
      newLevel: xpRes ? xpRes.newLevel : null,
      buff: buffApplied || undefined,
    });

    // Floating text — includes buff name if applied
    const ftText = buffApplied ? `${grantedText}` : grantedText;
    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'floating_text',
      floatingTexts: [{ targetId: player.id, x: Math.round(player.state.x * 1000) / 1000, z: Math.round(player.state.z * 1000) / 1000, text: ftText, kind: buffApplied ? 'buff' : 'loot' }],
    });

    if (buffApplied) {
      // Also push a buff visual event so client can show VFX
      broadcastJson({
        type: MSG.COMBAT_EVENT,
        kind: 'buff_gained',
        targetId: player.id,
        buffId: buffApplied.id,
        label: buffApplied.label,
        color: buffApplied.color,
      });
    }

    console.log(`[gathering] ${player.name} completed ${node.spec.name} got ${itemId} x${dropQty} +${xpGain} xp${buffApplied ? ' +buff '+buffApplied.id : ''}`);
  }

  function tick(now) {
    // Handle completions and respawns
    for (const [pid, rec] of playerGathering.entries()) {
      const player = players.get(pid);
      if (!player) {
        const node = nodes.get(rec.nodeId);
        if (node) node.occupiedBy = null;
        playerGathering.delete(pid);
        continue;
      }
      // Check cancel conditions: moved too far
      const dist = Math.hypot(player.state.x - rec.initialX, player.state.z - rec.initialZ);
      // If moved >0.5 units or target distance > 4, cancel
      if (dist > 1.2) {
        cancelGathering(player, 'moved');
        continue;
      }
      const node = nodes.get(rec.nodeId);
      if (!node) {
        cancelGathering(player, 'gone');
        continue;
      }
      const distToNode = Math.hypot(player.state.x - node.worldX, player.state.z - node.worldZ);
      if (distToNode > GATHERING.INTERACT_RANGE + 1.0) {
        cancelGathering(player, 'moved');
        continue;
      }
      if (now >= rec.endsAt) {
        completeGathering(player, rec);
      } else {
        // Send progress update periodically (every tick, but client can interpolate)
        const elapsed = now - rec.startAt;
        const progress = Math.min(1, elapsed / (GATHERING.GATHER_SECONDS * 1000));
        // Throttle progress broadcasts to avoid spam: only when progress crosses 0.25 increments or every 500ms
        // For simplicity, send every tick via gathering_state? But we can send via broadcastJson gathering_progress
        // We'll send to owner via GATHERING_STATE progress
        // To avoid spam, only send every 100ms
        if ((elapsed % 250) < 50) {
          sendJson(player.ws, {
            type: MSG.GATHERING_STATE,
            state: 'gathering',
            nodeId: rec.nodeId,
            playerId: player.id,
            progress,
            endsAt: rec.endsAt,
          });
        }
      }
    }

    // Handle node respawns
    for (const n of nodes.values()) {
      if (n.depletedUntil > 0 && now >= n.depletedUntil) {
        n.depletedUntil = 0;
        broadcastJson({
          type: MSG.COMBAT_EVENT,
          kind: 'gathering_respawn',
          nodeId: n.id,
          kindNode: n.kind,
          x: n.worldX,
          z: n.worldZ,
        });
      }
    }
  }

  function onPlayerDamaged(playerId) {
    // Gathering is not interrupted by damage (allows harvesting near monsters after clearing)
    // Previously cancelled on damage, which made starter nodes impossible when slimes wandered nearby.
    return;
  }

  function onPlayerDisconnect(playerId) {
    const rec = playerGathering.get(playerId);
    if (!rec) return;
    const node = nodes.get(rec.nodeId);
    if (node && node.occupiedBy === playerId) node.occupiedBy = null;
    playerGathering.delete(playerId);
    broadcastJson({ type: MSG.COMBAT_EVENT, kind: 'gathering_stop', playerId, reason: 'disconnect' });
  }

  function onPlayerDeath(playerId) {
    const rec = playerGathering.get(playerId);
    if (!rec) return;
    const player = players.get(playerId);
    if (player) cancelGathering(player, 'died');
    else {
      const node = nodes.get(rec.nodeId);
      if (node) node.occupiedBy = null;
      playerGathering.delete(playerId);
    }
  }

  function getNodesForSnapshot() {
    const out = [];
    const now = Date.now();
    for (const n of nodes.values()) {
      out.push({
        id: n.id,
        kind: n.kind,
        squareId: n.squareId,
        worldX: Math.round(n.worldX * 1000) / 1000,
        worldZ: Math.round(n.worldZ * 1000) / 1000,
        depleted: n.depletedUntil > now ? 1 : 0,
        respawnIn: n.depletedUntil > now ? Math.max(0, (n.depletedUntil - now) / 1000) : 0,
        occupiedBy: n.occupiedBy || null,
      });
    }
    return out;
  }

  return {
    nodes,
    playerGathering,
    rebuildNodes,
    startGathering,
    cancelGathering,
    tick,
    isGathering,
    findNearestNodeForPlayer,
    onPlayerDamaged,
    onPlayerDisconnect,
    onPlayerDeath,
    getNodesForSnapshot,
    getNode,
  };
}
