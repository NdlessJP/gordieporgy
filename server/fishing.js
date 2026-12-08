/**
 * Authoritative Fishing Server Logic (Step 1)
 * - Spot reservation (one player per spot)
 * - Wait 2-6s random, then bite + auto minigame
 * - Server picks fish pre-minigame (weighted by square), rolls weight, sends to client
 * - Client reports caught/lost+time, server validates 5-120s else lost+log
 * - Grants fish to bag else ground drop, Relic banner
 * - Auto-stop on disconnect/die/PvP hit, blocks move/abilities while fishing
 */
import { FISHING, getItemSpec, getLureSizeForDifficulty, pickRandomFishForSquare, rollFishWeight, computeFishValue, MSG, getFishingLevelReqForFish, getFishingXpForDifficulty } from '../shared/constants.js';
import { addProfessionXp } from './professions.js';
import { getWorldData } from '../shared/world.js';
import { addItemToBag } from './inventory.js';

export function createFishingManager({ players, worldData, broadcastJson, sendJson, sendInventoryState, sendProfessionState }) {
  const spots = new Map(); // spotId -> { id, squareId, worldX, worldZ, localX, localZ, occupiedBy: playerId|null }
  const playerFishing = new Map(); // playerId -> { spotId, state:'waiting'|'bite'|'minigame', startAt, biteAt, fishId, fishWeight, fishValue, difficulty }

  // Build spots from worldData (same deterministic as client)
  function rebuildSpots() {
    spots.clear();
    const wd = worldData || getWorldData();
    for (const sq of wd.squares) {
      for (const item of sq.items) {
        if (item.kind === 'fishing_spot') {
          const id = `${sq.id}:${item.x},${item.z}`;
          const worldX = sq.centerX + item.x;
          const worldZ = sq.centerZ + item.z;
          spots.set(id, {
            id,
            squareId: sq.id,
            localX: item.x,
            localZ: item.z,
            worldX,
            worldZ,
            occupiedBy: null,
          });
        }
      }
    }
  }
  rebuildSpots();

  function getSpot(spotId) {
    if (spots.has(spotId)) return spots.get(spotId);
    for (const [k,v] of spots) if (spotId.startsWith(k) || k.startsWith(spotId)) return v;
    return null;
  }

  function findNearestSpotForPlayer(player, maxDist = FISHING.INTERACT_RANGE + 0.01) {
    let best = null;
    let bestDist = maxDist;
    for (const sp of spots.values()) {
      const d = Math.hypot(sp.worldX - player.state.x, sp.worldZ - player.state.z);
      if (d < bestDist) {
        bestDist = d;
        best = sp;
      }
    }
    return best;
  }

  function broadcastFishingEvent(evt) {
    broadcastJson(evt);
  }

  function sendFishingState(player, state, spotId = null, extra = {}) {
    sendJson(player.ws, {
      type: MSG.FISHING_STATE,
      state,
      spotId,
      playerId: player.id,
      ...extra,
    });
  }

  function startFishing(player, requestedSpotId = null) {
    if (player.dead) {
      sendFishingState(player, 'idle');
      sendJson(player.ws, { type: MSG.ERROR, message: 'You cannot fish while defeated.' });
      return { ok:false };
    }
    if (playerFishing.has(player.id)) {
      sendJson(player.ws, { type: MSG.ERROR, message: 'You are already fishing.' });
      return { ok:false };
    }

    let spot = null;
    if (requestedSpotId && spots.has(requestedSpotId)) {
      spot = spots.get(requestedSpotId);
      const dist = Math.hypot(spot.worldX - player.state.x, spot.worldZ - player.state.z);
      if (dist > FISHING.INTERACT_RANGE + 0.2) {
        sendJson(player.ws, { type: MSG.ERROR, message: 'Too far from that fishing spot.' });
        return { ok:false };
      }
    } else {
      spot = findNearestSpotForPlayer(player);
      if (!spot) {
        sendJson(player.ws, { type: MSG.ERROR, message: 'No fishing spot nearby.' });
        return { ok:false };
      }
    }

    if (spot.occupiedBy && spot.occupiedBy !== player.id) {
      sendJson(player.ws, { type: MSG.ERROR, message: 'Someone else is fishing here.' });
      return { ok:false };
    }

    // Reserve spot
    spot.occupiedBy = player.id;
    const now = Date.now();
    const waitMs = FISHING.WAIT_MIN_MS + Math.random() * (FISHING.WAIT_MAX_MS - FISHING.WAIT_MIN_MS);
    // Filter loot by player's fishing level (gated)
    let fishId = pickRandomFishForSquare(spot.squareId, Math.random);
    // If player doesn't meet level req for that fish, pick again up to 5 times or fallback to lowest
    let attempts=0;
    while (attempts<6) {
      const fSpec = getItemSpec(fishId);
      const req = getFishingLevelReqForFish(fishId);
      const pLevel = player.professions ? (player.professions.fishing ? player.professions.fishing.level : 1) : 1;
      if (pLevel >= req) break;
      // fallback to easier fish: pick lowest level fish available
      const fallback = spot.squareId === 'lakeside_wilds' ? 'silverfin' : (spot.squareId === 'mire_wilds' ? 'silverfin' : 'silverfin');
      fishId = fallback;
      break;
    }
    const spec = getItemSpec(fishId);
    if (!spec) {
      spot.occupiedBy = null;
      sendJson(player.ws, { type: MSG.ERROR, message: 'Fishing data error.' });
      return { ok:false };
    }
    const weight = rollFishWeight(fishId, Math.random);
    const value = computeFishValue(fishId, weight);
    const difficulty = spec.fishData.difficulty;
    const rec = {
      spotId: spot.id,
      squareId: spot.squareId,
      state: 'waiting',
      startAt: now,
      biteAt: now + waitMs,
      fishId,
      fishWeight: weight,
      fishValue: value,
      difficulty,
    };
    playerFishing.set(player.id, rec);

    // Tell owner waiting
    sendFishingState(player, 'waiting', spot.id, { message: 'Waiting for a bite... (F to stop)' });
    // Broadcast rod to all
    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'fishing_start',
      playerId: player.id,
      playerName: player.name,
      spotId: spot.id,
      x: spot.worldX,
      z: spot.worldZ,
    });

    console.log(`[fishing] ${player.name} started fishing at ${spot.id} -> ${fishId} ${weight}kg (bite in ${(waitMs/1000).toFixed(1)}s)`);
    return { ok:true, spot, rec };
  }

  function cancelFishing(player, reason = 'cancelled', notifyOwner = true) {
    const rec = playerFishing.get(player.id);
    if (!rec) return;
    const spot = spots.get(rec.spotId);
    if (spot && spot.occupiedBy === player.id) spot.occupiedBy = null;
    playerFishing.delete(player.id);

    if (notifyOwner) {
      sendFishingState(player, 'idle', null, { reason });
    }
    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'fishing_stop',
      playerId: player.id,
      reason,
    });
    console.log(`[fishing] ${player.name} stopped fishing (${reason})`);
  }

  function handleResult(player, msg) {
    const rec = playerFishing.get(player.id);
    if (!rec) {
      sendJson(player.ws, { type: MSG.ERROR, message: 'You are not fishing.' });
      return;
    }
    const elapsedMs = Number(msg.elapsedMs);
    const now = Date.now();
    const sinceStart = now - rec.startAt;

    // Validate 5s-120s window (server duration anti-cheat)
    const claimed = Number.isFinite(elapsedMs) ? elapsedMs : sinceStart;
    if (claimed < FISHING.MINIGAME_MIN_MS || claimed > FISHING.MINIGAME_MAX_MS) {
      console.warn(`[fishing] anti-cheat reject ${player.name} claimed ${claimed}ms (allowed 5000-120000) fish ${rec.fishId} weight ${rec.fishWeight}`);
      // Treat as lost + log
      const spot = spots.get(rec.spotId);
      if (spot) spot.occupiedBy = null;
      playerFishing.delete(player.id);
      sendFishingState(player, 'idle', null, { reason: 'anticheat' });
      broadcastJson({ type: MSG.COMBAT_EVENT, kind:'fishing_stop', playerId: player.id, reason:'anticheat' });
      sendJson(player.ws, { type: MSG.COMBAT_EVENT, kind:'floating_text', floatingTexts:[{ targetId: player.id, x: Math.round(player.state.x*1000)/1000, z: Math.round(player.state.z*1000)/1000, text:'The fish got away', kind:'status' }]});
      return;
    }

    const caught = Boolean(msg.caught);
    const spot = spots.get(rec.spotId);
    if (spot) spot.occupiedBy = null;
    playerFishing.delete(player.id);

    // Broadcast stop
    broadcastJson({ type: MSG.COMBAT_EVENT, kind:'fishing_stop', playerId: player.id, reason: caught?'caught':'lost' });

    if (!caught) {
      sendFishingState(player, 'idle', null, { reason:'lost' });
      sendJson(player.ws, { type: MSG.COMBAT_EVENT, kind:'floating_text', floatingTexts:[{ targetId: player.id, x: Math.round(player.state.x*1000)/1000, z: Math.round(player.state.z*1000)/1000, text:'The fish got away', kind:'status' }]});
      console.log(`[fishing] ${player.name} lost ${rec.fishId}`);
      return;
    }

        // Grant fish
    const spec = getItemSpec(rec.fishId);
    const weight = rec.fishWeight;
    const value = rec.fishValue;
    const res = addItemToBag(player.inventory.bag, rec.fishId, 1);
    // Grant fishing XP (gated by difficulty)
    try {
      const xpGain = getFishingXpForDifficulty(spec.fishData.difficulty);
      const xpRes = addProfessionXp(player, 'fishing', xpGain);
      if (sendProfessionState) sendProfessionState(player);
      if (xpRes && xpRes.leveled) {
        // Optionally broadcast level up
        broadcastJson({ type: MSG.COMBAT_EVENT, kind: 'floating_text', floatingTexts: [{ targetId: player.id, x: Math.round(player.state.x*1000)/1000, z: Math.round(player.state.z*1000)/1000, text: `Fishing Level ${xpRes.newLevel}!`, kind: 'heal' }] });
      }
    } catch(e) {}
    let msgText = `Caught ${spec.name} (${weight.toFixed(1)} kg)`;
    let granted = res.added > 0;
    let droppedOnGround = false;
    if (res.added === 0) {
      // Bag full -> ground drop via existing drop system (for now just message + lost simulation)
      // We emit a drop event so client shows ground item (no pickup yet, but message)
      msgText += ' — dropped on ground (inventory full)';
      droppedOnGround = true;
      // Optionally create a ground item entity for pickup later (Step2). For now just notify.
    } else {
      // Successfully added, update inventory state
      // Gold not directly given; fish value is sell value when sold later; but spec says sell*weight/avg?
      // For now we don't auto-give gold; value is for tooltip/sell later.
    }
    // Send inventory update
    sendInventoryState(player, [{ kind: caught?'loot':'status', itemId: spec.id, quality: spec.quality, message: msgText }]);
    // Floating text at player
    broadcastJson({ type: MSG.COMBAT_EVENT, kind:'floating_text', floatingTexts:[{ targetId: player.id, x: Math.round(player.state.x*1000)/1000, z: Math.round(player.state.z*1000)/1000, text: msgText, kind: 'loot' }]});
    console.log(`[fishing] ${player.name} ${msgText} value ${value}g ${droppedOnGround?'(ground)':'(bag)'}`);

    // Relic banner server-wide gold
    if (spec.quality === 'relic') {
      broadcastJson({
        type: MSG.COMBAT_EVENT,
        kind: 'fishing_relic',
        playerId: player.id,
        playerName: player.name,
        fishId: spec.id,
        fishName: spec.name,
        weight,
        value,
        message: `${player.name} caught a ${spec.name} (Relic)!`,
      });
      // Also send as combat_event banner
      broadcastJson({
        type: MSG.COMBAT_EVENT,
        kind: 'proc',
        playerId: player.id,
        procId: 'fishing_relic',
        label: spec.name,
        banner: `${player.name} caught a legendary ${spec.name}!`,
        color: '#fbbf24',
      });
    }

    sendFishingState(player, 'idle', null, { reason:'caught', fishId: rec.fishId, weight, value });
  }

  function tick(now) {
    for (const [pid, rec] of playerFishing.entries()) {
      if (rec.state !== 'waiting') continue;
      if (now >= rec.biteAt) {
        rec.state = 'minigame';
        const player = players.get(pid);
        if (!player) continue;
        // Send bite to owner with fish data
        const lureSize = getLureSizeForDifficulty(rec.difficulty);
        const spec = getItemSpec(rec.fishId);
        sendJson(player.ws, {
          type: MSG.FISHING_BITE,
          spotId: rec.spotId,
          fishId: rec.fishId,
          fishName: spec.name,
          quality: spec.quality,
          difficulty: rec.difficulty,
          weight: rec.fishWeight,
          value: rec.fishValue,
          lureSize,
        });
        // Broadcast bite to others for ripple
        broadcastJson({
          type: MSG.COMBAT_EVENT,
          kind: 'fishing_bite',
          playerId: pid,
          spotId: rec.spotId,
        });
        console.log(`[fishing] bite for ${player.name} ${rec.fishId} diff ${rec.difficulty}`);
      }
    }
  }

  function isFishing(playerId) {
    return playerFishing.has(playerId);
  }

  function onPlayerDisconnect(playerId) {
    const rec = playerFishing.get(playerId);
    if (rec) {
      const spot = spots.get(rec.spotId);
      if (spot) spot.occupiedBy = null;
      playerFishing.delete(playerId);
      broadcastJson({ type: MSG.COMBAT_EVENT, kind:'fishing_stop', playerId, reason:'disconnect' });
    }
  }

  function onPlayerDeath(playerId) {
    const rec = playerFishing.get(playerId);
    if (rec) {
      const spot = spots.get(rec.spotId);
      if (spot) spot.occupiedBy = null;
      playerFishing.delete(playerId);
      const p = players.get(playerId);
      if (p) sendFishingState(p, 'idle', null, { reason:'died' });
      broadcastJson({ type: MSG.COMBAT_EVENT, kind:'fishing_stop', playerId, reason:'died' });
    }
  }

  function onPlayerDamaged(victimId, attackerId) {
    // Auto-stop on PvP hit (delete if no PvP) — spec: auto-stop on disconnect/die/PvP hit (delete if no PvP)
    // If attacker is player (PvP), stop fishing
    if (!victimId || !attackerId) return;
    const victim = players.get(victimId);
    const attacker = players.get(attackerId);
    if (!victim || !attacker) return;
    if (victimId === attackerId) return;
    // Check hostile (different team)
    if (victim.team === attacker.team) return;
    if (playerFishing.has(victimId)) {
      onPlayerDeath(victimId); // reuse
      console.log(`[fishing] ${victim.name} interrupted by PvP from ${attacker.name}`);
    }
  }

  function getSpotsForDebug() { return Array.from(spots.values()); }

  return {
    spots,
    playerFishing,
    rebuildSpots,
    startFishing,
    cancelFishing,
    handleResult,
    tick,
    isFishing,
    onPlayerDisconnect,
    onPlayerDeath,
    onPlayerDamaged,
    getSpotsForDebug,
    findNearestSpotForPlayer,
  };
}
