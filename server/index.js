/**
 * Authoritative Game Server (Node.js + ws)
 *
 * Owns all canonical state at a fixed 20 Hz simulation tick:
 * - Players (position, yaw, race, team, class, HP/MP, cooldowns, active effects, death/respawn)
 * - Monster camps (spawning, wandering, aggro, taunt, chasing, melee attacks, leashing, respawns)
 * - Generic data-driven ability & effect execution (`server/effects.js`)
 * - Strict join & ability validation (never trusts client-sent team, damage, or positions)
 * - Also serves /health and (when built with `npm run build`) static files from dist/
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

import {
  ABILITIES,
  CLASSES,
  COMBAT,
  FLIGHT,
  FLIGHT_MODES,
  ITEMS,
  MONSTER_DROP_TABLES,
  MONSTER_TYPES,
  MSG,
  PLAYER,
  RACES,
  SERVER_PORT,
  TEAMS,
  TICK_DT,
  TICK_MS,
  TICK_RATE,
  WORLD,
  WS_PATH,
  computePlayerStats,
  getResourceSpec,
  getItemQualitySpec,
  getItemSpec,
  GATHERING,
  LOOT,
  validateAppearance,
  validateClassId,
  validateClasses,
  validateItemsAndDropTables,
  validatePlayerName,
  RECIPES,
  getRecipeSpec,
} from '../shared/constants.js';
import {
  findNearestTeamCamp,
  getGroundHeight,
  getWorldData,
  isInSafeZone,
  pickRandomTeamCamp,
  pushOutOfSafeZones,
  validateSquares,
} from '../shared/world.js';
import { MAP_SQUARES } from '../shared/squares/index.js';
import { ALL_QUESTS, validateQuests } from '../shared/quests/index.js';
import {
  clearFlightState,
  resolveWorldCollisions,
  sanitizeInput,
  stepPlayerMovement,
} from '../shared/movement.js';
import { createFishingManager } from './fishing.js';
import { createGatheringManager } from './gathering.js';
import { createDefaultProfessions, serializeProfessionState, addProfessionXp } from './professions.js';
import {
  createPlayerQuestState,
  creditMonsterDefeat,
  handleQuestAbandon,
  handleQuestAccept,
  handleQuestComplete,
  serializeQuestState,
} from './quests.js';
import {
  addItemToBag,
  createPlayerInventory,
  getEquippedWeaponQuality,
  grantMonsterDropsToPlayer,
  handleInventoryDrop,
  handleInventoryEquip,
  handleInventoryUnequip,
  handleInventoryUse,
  rollMonsterDrops,
  serializeInventoryState,
  updateCachedEquipStats,
  removeItemsFromBag,
} from './inventory.js';
import {
  applyTalentStatsToBase,
  computeTalentModifiers,
  getAbilityMod,
  getEffectiveAbilityCastTime,
  getEffectiveAbilityCooldown,
  getEffectiveAbilityCost,
  getEffectiveAbilityRange,
  getEffectiveAbilityResourceGain,
  getTalentPointBudget,
  sanitizeTalentState,
  validateTalentTrees,
} from '../shared/talents.js';
import {
  applyCastLock,
  canEntityMove,
  clearAllEffects,
  consumeActiveProc,
  distanceXZ,
  executeAbilityEffects,
  findActiveProcForAbility,
  getDamageDealtMultiplier,
  getDamageTakenMultiplier,
  getEffectiveGcdSeconds,
  getHasteMultiplier,
  getHealingDoneMultiplier,
  getMoveSpeedMultiplier,
  getTauntSourceId,
  isCastLocked,
  isFriendlyTarget,
  isHostileTarget,
  isStunned,
  isTargetProtectedBySafeZone,
  serializeEffects,
  tickEntityEffects,
  tryTriggerProc,
} from './effects.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = Number(process.env.PORT) || SERVER_PORT;
const HOST = process.env.HOST || '0.0.0.0';
const MAX_PLAYERS = 100;
const MAX_INPUT_QUEUE = 16;
const RANGE_LEEWAY = 0.85; // Small latency/hitbox cushion so melee chases feel responsive

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// Validate every registered map square on startup and log clear, actionable errors
const squareValidation = validateSquares(MAP_SQUARES);
if (!squareValidation.ok) {
  console.error('[world] ERROR: Invalid map square data detected:');
  for (const err of squareValidation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const talentValidation = validateTalentTrees();
if (!talentValidation.ok) {
  console.error('[talents] ERROR: Invalid talent tree data detected:');
  for (const err of talentValidation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const worldData = getWorldData();

// Validate every registered quest against compiled NPCs and monster types on startup
const questValidation = validateQuests(ALL_QUESTS, worldData);
if (!questValidation.ok) {
  console.error('[quests] ERROR: Invalid quest data detected:');
  for (const err of questValidation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

// Validate every class definition (optional team id, mutual opposite-team counterparts, abilities)
const classValidation = validateClasses(CLASSES, TEAMS, ABILITIES);
if (!classValidation.ok) {
  console.error('[classes] ERROR: Invalid class data detected:');
  for (const err of classValidation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

// Validate every race's active racial ability reference on startup
for (const race of Object.values(RACES)) {
  if (race.racialAbilityId && !Object.hasOwn(ABILITIES, race.racialAbilityId)) {
    console.error(`[races] ERROR: Race "${race.id}" references unknown racial ability "${race.racialAbilityId}".`);
    process.exit(1);
  }
}

// Validate every item definition & monster drop table on startup
const itemValidation = validateItemsAndDropTables(ITEMS, MONSTER_DROP_TABLES, MONSTER_TYPES);
if (!itemValidation.ok) {
  console.error('[items] ERROR: Invalid item or drop-table data detected:');
  for (const err of itemValidation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const players = new Map(); // id -> player record (string numeric ids: "1", "2", ...)
const monsters = new Map(); // id -> monster record ("m1", "m2", ...)
let nextPlayerId = 1;
let serverTick = 0;

const fishingManager = createFishingManager({ players, worldData, broadcastJson, sendJson, sendInventoryState, sendProfessionState });

function sendProfessionState(player) {
  if (!player || !player.ws) return;
  sendJson(player.ws, {
    type: MSG.PROFESSION_STATE,
    ...serializeProfessionState(player),
  });
}

function sendGatheringState(player) {}

const gatheringManager = createGatheringManager({ players, worldData, broadcastJson, sendJson, sendInventoryState, sendProfessionState });

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function sendJson(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function sendQuestState(player) {
  sendJson(player.ws, {
    type: MSG.QUEST_STATE,
    ...serializeQuestState(player),
  });
}

function sendQuestEvent(player, event) {
  sendJson(player.ws, {
    type: MSG.QUEST_EVENT,
    ...event,
  });
}

function broadcastJson(payload, excludeId = null) {
  const encoded = JSON.stringify(payload);
  for (const player of players.values()) {
    if (excludeId !== null && player.id === excludeId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(encoded);
    }
  }
}

/**
 * Pick a clear spawn point slightly offset inside a specific camp square's safe zone.
 */
function pickSpotInCamp(camp, teamId) {
  const fallbackYaw = TEAMS[teamId]?.defaultFacingYaw ?? 0;
  if (!camp || !camp.safeZone) {
    return { x: 0, y: 0, z: 0, yaw: fallbackYaw, campName: 'Sanctuary' };
  }
  const sz = camp.safeZone;
  const angle = Math.random() * Math.PI * 2;
  const r =
    WORLD.CAMP_SPAWN_MIN_RADIUS +
    Math.random() * (WORLD.CAMP_SPAWN_MAX_RADIUS - WORLD.CAMP_SPAWN_MIN_RADIUS);
  const x = sz.worldX + Math.cos(angle) * r;
  const z = sz.worldZ + Math.sin(angle) * r;
  const pos = {
    x,
    y: 0,
    z,
    yaw: sz.yaw,
  };
  resolveWorldCollisions(pos, PLAYER.RADIUS, worldData, sz.worldX, sz.worldZ);
  return { ...pos, campName: camp.name };
}

/**
 * Players enter the world at one of their team's camps, picked at random.
 */
function pickInitialSpawnPosition(teamId) {
  const camp = pickRandomTeamCamp(teamId, worldData);
  return pickSpotInCamp(camp, teamId);
}

/**
 * Players respawn at their team's nearest camp to where they were defeated.
 */
function pickNearestRespawnPosition(teamId, fromX, fromZ) {
  const camp = findNearestTeamCamp(teamId, fromX, fromZ, worldData);
  return pickSpotInCamp(camp, teamId);
}

/**
 * Initialize deterministic monster groups across every registered map square.
 */
function initMonsters() {
  monsters.clear();
  let seq = 1;
  for (const group of worldData.monsterGroups) {
    const tpl = MONSTER_TYPES[group.type];
    if (!tpl) continue;
    for (let i = 0; i < group.count; i++) {
      // Space out evenly but jitter within the spread so packs don't look stamped
      const baseAngle = (i / Math.max(1, group.count)) * Math.PI * 2 + 0.4;
      // Wide, individually spaced homes — full spread, not half
      const angle = baseAngle + (Math.random() - 0.5) * 0.7;
      const radius = group.count === 1 ? 0 : group.spread * (0.55 + Math.random() * 0.45);
      const homeX = group.worldX + Math.cos(angle) * radius;
      const homeZ = group.worldZ + Math.sin(angle) * radius;
      const id = `m${seq++}`;

      const rec = {
        id,
        kind: 'monster',
        type: tpl.id,
        name: tpl.name,
        level: tpl.level,
        isElite: Boolean(tpl.isElite),
        squareId: group.squareId,
        campId: group.id,
        campX: group.worldX,
        campZ: group.worldZ,
        homeX,
        homeZ,
        x: homeX,
        z: homeZ,
        yaw: angle + Math.PI,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        baseDamageTakenMult: 1.0,
        dead: false,
        respawnTimer: 0,
        aiState: 'idle', // 'idle' | 'wander' | 'chase' | 'return'
        wanderX: homeX,
        wanderZ: homeZ,
        wanderWait: 1.5 + (i * 1.1) % 3,
        targetPlayerId: null,
        attackCooldown: 0,
        spellCooldown: tpl.spell ? 3.2 : 0,
        activeCast: null,
        damagedBy: new Set(), // Player IDs who damaged this monster since spawn/reset (shared credit)
        effects: [],
      };
      resolveWorldCollisions(rec, tpl.radius, worldData, group.worldX, group.worldZ);
      if (!tpl.isDummy) pushOutOfSafeZones(rec, tpl.radius, worldData);
      rec.homeX = rec.x;
      rec.homeZ = rec.z;
      // Dummies face outward from camp center for readability
      if (tpl.isDummy) {
        const camp = worldData.byId.get(group.squareId);
        if (camp && camp.safeZone) {
          const dx = rec.x - camp.safeZone.worldX;
          const dz = rec.z - camp.safeZone.worldZ;
          if (Math.hypot(dx, dz) > 0.1) rec.yaw = Math.atan2(-dx, -dz) + Math.PI;
        }
      }
      monsters.set(id, rec);
    }
  }
}
initMonsters();

// Corpse loot: tipped body holds rolled gold + 1-4 item slots for 60s, F / click to open
const corpses = new Map(); // corpseId -> { id, monsterId, monsterType, x, z, yaw, loot:{ gold, items:[{slot,itemId,qty}] }, createdAt, expiresAt, killerId }

function isCorpseEmpty(corpse) {
  return corpse.loot.gold <= 0 && corpse.loot.items.length === 0;
}

function createCorpseForMonster(monster, killerPlayer) {
  const tpl = MONSTER_TYPES[monster.type];
  // Dummy targets never drop loot corpses
  if (!tpl || tpl.isDummy) return null;
  const roll = rollMonsterDrops(monster.type);
  // Build loot slots (server keeps slot indices stable for LOOT_TAKE)
  const lootItems = roll.items.map((d, i) => ({ slot: i, itemId: d.itemId, qty: d.qty }));
  // Spec: coins + 1-4 item slots — cap at LOOT.MAX_SLOTS, even if roll had more (rare ~5-10%)
  const capped = lootItems.slice(0, LOOT.MAX_SLOTS);
  const corpseId = `c:${monster.id}`;
  const now = Date.now();
  const corpse = {
    id: corpseId,
    monsterId: monster.id,
    monsterType: monster.type,
    x: monster.x,
    z: monster.z,
    yaw: monster.yaw || 0,
    loot: { gold: roll.gold || 0, items: capped },
    createdAt: now,
    expiresAt: now + LOOT.CORPSE_DURATION_MS,
    killerId: killerPlayer ? killerPlayer.id : null,
  };
  corpses.set(corpseId, corpse);
  // Keep monster dead but without its own respawnTimer until corpse clears
  monster.corpseId = corpseId;
  monster.respawnTimer = 0;
  return corpse;
}

function removeCorpseAndQueueRespawn(corpse, reason = 'looted') {
  if (!corpse) return;
  corpses.delete(corpse.id);
  const monster = monsters.get(corpse.monsterId);
  if (monster) {
    monster.corpseId = null;
    const tpl = MONSTER_TYPES[monster.type];
    // After corpse is gone (looted or timed), respawn after normal tpl delay (keeps farm rhythm)
    monster.respawnTimer = tpl ? tpl.respawnSeconds : 12;
  }
}

function serializeCorpseForSnapshot(corpse, now) {
  const remainsMs = Math.max(0, corpse.expiresAt - now);
  return {
    id: corpse.id,
    monsterId: corpse.monsterId,
    monsterType: corpse.monsterType,
    x: Math.round(corpse.x * 1000) / 1000,
    z: Math.round(corpse.z * 1000) / 1000,
    yaw: Math.round((corpse.yaw || 0) * 1000) / 1000,
    gold: corpse.loot.gold || 0,
    items: corpse.loot.items.map((it) => ({ slot: it.slot, itemId: it.itemId, qty: it.qty })),
    itemCount: corpse.loot.items.length,
    hasLoot: corpse.loot.gold > 0 || corpse.loot.items.length > 0,
    remainsMs,
    killerId: corpse.killerId || null,
  };
}

function serializeCorpsesSnapshot(now) {
  const out = [];
  for (const corpse of corpses.values()) {
    // Only include corpses that still have loot for sparkle cue; empty is removed immediately
    if (corpse.loot.gold > 0 || corpse.loot.items.length > 0) {
      out.push(serializeCorpseForSnapshot(corpse, now));
    }
  }
  return out;
}

function serializeLootStateForPlayer(player, corpse) {
  if (!corpse) return null;
  const items = corpse.loot.items.map((it) => {
    const spec = getItemSpec(it.itemId);
    const qSpec = spec ? getItemQualitySpec(spec.quality) : null;
    return {
      slot: it.slot,
      itemId: it.itemId,
      qty: it.qty,
      name: spec ? spec.name : it.itemId,
      type: spec ? spec.type : 'material',
      quality: spec ? spec.quality : 'crude',
      qualityColor: qSpec ? qSpec.color : '#9ca3af',
      borderColor: qSpec ? qSpec.borderColor : '#9ca3af',
      description: spec ? spec.description : '',
      maxStack: spec ? spec.maxStack : 1,
    };
  });
  return {
    corpseId: corpse.id,
    monsterType: corpse.monsterType,
    gold: corpse.loot.gold || 0,
    items,
    remainsMs: Math.max(0, corpse.expiresAt - Date.now()),
  };
}

function canPlayerLootCorpse(player, corpse) {
  if (!player || !corpse) return { ok: false, error: 'No corpse.' };
  if (player.dead) return { ok: false, error: 'You cannot loot while defeated.' };
  const dx = player.state.x - corpse.x;
  const dz = player.state.z - corpse.z;
  const d = Math.hypot(dx, dz);
  if (d > LOOT.INTERACT_RANGE + 0.6) {
    return { ok: false, error: `Too far to loot (${d.toFixed(1)}m)` };
  }
  if (corpse.loot.gold <= 0 && corpse.loot.items.length === 0) {
    return { ok: false, error: 'That corpse is empty.' };
  }
  return { ok: true };
}

function handleLootOpen(player, msg) {
  const corpseId = typeof msg.corpseId === 'string' ? msg.corpseId : '';
  const corpse = corpses.get(corpseId);
  if (!corpse) {
    sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: false, message: 'That corpse has already vanished.' });
    return;
  }
  const check = canPlayerLootCorpse(player, corpse);
  if (!check.ok) {
    sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: false, message: check.error });
    return;
  }
  const lootState = serializeLootStateForPlayer(player, corpse);
  sendJson(player.ws, { type: MSG.LOOT_STATE, ok: true, ...lootState });
}

function handleLootTake(player, msg) {
  const corpseId = typeof msg.corpseId === 'string' ? msg.corpseId : '';
  const slot = Number.isInteger(msg.slot) ? msg.slot : (Number.isInteger(msg.slotIndex) ? msg.slotIndex : -1);
  const corpse = corpses.get(corpseId);
  if (!corpse) {
    sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: false, message: 'That corpse has already vanished.' });
    return;
  }
  const check = canPlayerLootCorpse(player, corpse);
  if (!check.ok) {
    sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: false, message: check.error });
    return;
  }
  let transferred = null;
  let goldTaken = 0;
  // Gold is separate: client may request slot === 'gold' or -1 sentinel to take coins alone
  if (slot === -1 || msg.takeGold === true || (typeof slot === 'string' && slot === 'gold')) {
    if (corpse.loot.gold > 0) {
      goldTaken = corpse.loot.gold;
      player.gold = (player.gold || 0) + goldTaken;
      corpse.loot.gold = 0;
    }
  } else {
    const idx = corpse.loot.items.findIndex((it) => it.slot === slot);
    if (idx < 0) {
      sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: false, message: 'That loot slot is empty.', ...serializeLootStateForPlayer(player, corpse) });
      return;
    }
    const lootSlot = corpse.loot.items[idx];
    const spec = getItemSpec(lootSlot.itemId);
    if (!spec) {
      corpse.loot.items.splice(idx, 1);
      sendJson(player.ws, { type: MSG.LOOT_STATE, ok: true, ...serializeLootStateForPlayer(player, corpse) });
      sendInventoryState(player);
      return;
    }
    // Try to fit into 24-slot bag (stacking)
    const res = addItemToBag(player.inventory.bag, lootSlot.itemId, lootSlot.qty);
    if (res.added <= 0) {
      sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: false, message: 'Inventory full — cannot loot that item.', ...serializeLootStateForPlayer(player, corpse) });
      return;
    }
    // Partial stack fit (e.g., maxStack limit) — keep remainder in corpse slot
    if (res.lost > 0) {
      lootSlot.qty = res.lost;
      transferred = { itemId: lootSlot.itemId, qty: res.added };
    } else {
      corpse.loot.items.splice(idx, 1);
      transferred = { itemId: lootSlot.itemId, qty: res.added };
    }
    // Also sweep gold into same take when single-click includes coins? For UX, taking any item does NOT auto-take gold — player clicks gold row separately (spec: coins + 1-4 slots). Keep distinct.
  }

  // If corpse now empty, remove and queue monster respawn
  if (isCorpseEmpty(corpse)) {
    // If we took gold separately and items remain, don't despawn yet unless truly empty
    // Handled above — only emptiness triggers removal
    removeCorpseAndQueueRespawn(corpse, 'looted');
    // Notify player inventory + that corpse vanished
    sendInventoryState(player);
    if (transferred) {
      const spec = getItemSpec(transferred.itemId);
      sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: true, looted: transferred, goldTaken, message: spec ? `Looted ${spec.name} ×${transferred.qty}` : 'Looted item', empty: true });
    } else if (goldTaken > 0) {
      sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: true, goldTaken, message: `Looted ${goldTaken} gold`, empty: isCorpseEmpty(corpse) });
    }
    return;
  }

  sendInventoryState(player);
  const lootState = serializeLootStateForPlayer(player, corpse);
  const extra = {};
  if (transferred) {
    const spec = getItemSpec(transferred.itemId);
    extra.looted = transferred;
    extra.message = spec ? `Looted ${spec.name} ×${transferred.qty}` : 'Looted item';
  } else if (goldTaken > 0) {
    extra.goldTaken = goldTaken;
    extra.message = `Looted ${goldTaken} gold`;
  }
  sendJson(player.ws, { type: MSG.LOOT_STATE, ok: true, ...lootState, ...extra });
}

function handleLootTakeAll(player, msg) {
  const corpseId = typeof msg.corpseId === 'string' ? msg.corpseId : '';
  const corpse = corpses.get(corpseId);
  if (!corpse) {
    sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: false, message: 'That corpse has already vanished.' });
    return;
  }
  const check = canPlayerLootCorpse(player, corpse);
  if (!check.ok) {
    sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: false, message: check.error });
    return;
  }
  let totalGold = 0;
  // Take gold first
  if (corpse.loot.gold > 0) {
    totalGold = corpse.loot.gold;
    player.gold = (player.gold || 0) + totalGold;
    corpse.loot.gold = 0;
  }
  // Take items one by one in slot order until bag fills
  let taken = 0;
  let blocked = false;
  // Iterate copy because we splice
  const itemsCopy = [...corpse.loot.items];
  for (const it of itemsCopy) {
    const idx = corpse.loot.items.findIndex((s) => s.slot === it.slot);
    if (idx < 0) continue;
    const res = addItemToBag(player.inventory.bag, it.itemId, it.qty);
    if (res.added <= 0) {
      blocked = true;
      break;
    }
    if (res.lost > 0) {
      // Partial: keep remainder, stop advancing (bag clogged)
      corpse.loot.items[idx].qty = res.lost;
      taken += res.added;
      blocked = true;
      break;
    }
    corpse.loot.items.splice(idx, 1);
    taken += res.added;
  }

  sendInventoryState(player);

  if (isCorpseEmpty(corpse)) {
    removeCorpseAndQueueRespawn(corpse, 'looted');
    const parts = [];
    if (totalGold > 0) parts.push(`${totalGold} gold`);
    if (taken > 0) parts.push(`${taken} item${taken>1?'s':''}`);
    const msgText = parts.length ? `Looted ${parts.join(' + ')}` : 'Corpse looted';
    sendJson(player.ws, { type: MSG.LOOT_STATE, corpseId, ok: true, goldTaken: totalGold, takenCount: taken, message: msgText, empty: true });
    return;
  }

  const lootState = serializeLootStateForPlayer(player, corpse);
  const msgText = blocked ? `Inventory full — looted ${taken} item${taken!==1?'s':''}, ${corpse.loot.items.length} remain` : `Looted all (${taken} items)`;
  sendJson(player.ws, { type: MSG.LOOT_STATE, ok: true, ...lootState, goldTaken: totalGold, takenCount: taken, message: msgText, blocked });
}

function tickCorpses(now) {
  for (const corpse of [...corpses.values()]) {
    if (now >= corpse.expiresAt) {
      // Despawn empty-handed (spec: 60s tipped, then vanish)
      removeCorpseAndQueueRespawn(corpse, 'expired');
    }
  }
}

// ---------- Combat Helpers & Effect Engine Context ----------

function lookupEntity(id) {
  if (typeof id !== 'string' || !id) return null;
  if (id.startsWith('m')) return monsters.get(id) || null;
  return players.get(id) || null;
}

function markInCombat(entity, now) {
  if (entity && entity.kind === 'player') {
    entity.lastCombatAt = now;
  }
}

function onHostileAction(attacker, target, now = Date.now()) {
  if (attacker) markInCombat(attacker, now);
  if (target) markInCombat(target, now);

  if (target && target.kind === 'monster' && !target.dead && attacker && attacker.kind === 'player') {
    if (target.aiState !== 'return' && !target.targetPlayerId) {
      target.targetPlayerId = attacker.id;
      target.aiState = 'chase';
    }
  }
}

function applyDamage(attacker, target, rawAmount, now = Date.now()) {
  if (!target || target.dead) return 0;

  // Players inside their own team's safe zone cannot be damaged by enemy players
  if (isTargetProtectedBySafeZone(attacker, target, worldData)) {
    return 0;
  }
  // Monsters cannot damage players standing inside any safe zone
  if (attacker && attacker.kind === 'monster' && target.kind === 'player') {
    if (isInSafeZone(target.state.x, target.state.z, null, worldData)) {
      return 0;
    }
  }

  const dealtMult = attacker ? getDamageDealtMultiplier(attacker) : 1.0;
  const takenMult = getDamageTakenMultiplier(target);
  const finalDamage = Math.max(1, Math.round(rawAmount * dealtMult * takenMult));

  target.hp = Math.max(0, target.hp - finalDamage);
  if (target.kind === 'monster' && attacker && attacker.kind === 'player' && finalDamage > 0) {
    target.damagedBy.add(attacker.id);
  }
  onHostileAction(attacker, target, now);

  // Fishing auto-stop on PvP hit (if victim was fishing, cancel)
  if (target && target.kind === 'player' && attacker && attacker.kind === 'player' && target.id !== attacker.id) {
    try { fishingManager.onPlayerDamaged(target.id, attacker.id); } catch(e){}
    try { gatheringManager.onPlayerDamaged(target.id); } catch(e){}
  }
  // Monster damage also interrupts gathering
  if (target && target.kind === 'player' && attacker && attacker.kind === 'monster') {
    try { gatheringManager.onPlayerDamaged(target.id); } catch(e){}
  }

  if (target.hp <= 0) {
    handleEntityDeath(target, attacker);
  } else if (target.kind === 'player' && finalDamage > 0) {
    // Tank / melee resources like Grit build passively from absorbing hits
    const res = getResourceSpec(target.classId);
    if (res.gainOnHitTaken > 0 && target.mp < target.maxMp) {
      target.mp = Math.min(target.maxMp, target.mp + res.gainOnHitTaken);
    }
  }
  return finalDamage;
}

function applyHeal(caster, target, rawAmount, now = Date.now()) {
  if (!target || target.dead) return 0;
  const before = target.hp;
  const healMult = caster ? getHealingDoneMultiplier(caster) : 1.0;
  const amount = Math.max(0, Math.round(rawAmount * healMult));
  target.hp = Math.min(target.maxHp, target.hp + amount);
  if (caster && caster.kind === 'player' && target.kind === 'player') {
    if (now - target.lastCombatAt < PLAYER.COMBAT_REGEN_DELAY * 1000) {
      caster.lastCombatAt = now;
    }
  }
  return Math.round(target.hp - before);
}

function applyMana(_caster, target, rawAmount) {
  if (!target || target.dead || !Number.isFinite(target.maxMp)) return 0;
  const before = target.mp;
  const amount = Math.max(0, Math.round(rawAmount));
  target.mp = Math.min(target.maxMp, target.mp + amount);
  return Math.round(target.mp - before);
}

function handleEntityDeath(entity, killer) {
  entity.dead = true;
  entity.hp = 0;
  if (entity.activeCast) {
    cancelEntityCast(entity, 'died');
  }
  clearAllEffects(entity);

  if (entity.kind === 'monster') {
    const killerPlayer =
      killer && killer.kind === 'player' && players.has(killer.id) ? players.get(killer.id) : null;

    // Corpse loot: roll drop table into a tipped 60s corpse (coins + 1–4 slots) instead of direct bag grant
    const corpse = createCorpseForMonster(entity, killerPlayer);

    // Award shared XP, assist gold, and active quest credit to every player who damaged this monster
    let killerWasCredited = false;
    creditMonsterDefeat(
      entity,
      players,
      worldData,
      (creditedPlayer, { events }) => {
        sendQuestState(creditedPlayer);
        if (events.some((ev) => ev.kind === 'level_up')) {
          sendTalentState(creditedPlayer);
        }
        // XP/gold assists still via creditMonsterDefeat; loot is now via corpse — don't direct-grant here
        if (killerPlayer && creditedPlayer.id === killerPlayer.id) {
          killerWasCredited = true;
        }
        sendInventoryState(creditedPlayer);
        for (const ev of events) {
          sendQuestEvent(creditedPlayer, ev);
        }
      },
      { killerIdForDropGold: killerPlayer ? killerPlayer.id : null },
    );
    if (killerPlayer && !killerWasCredited) {
      sendQuestState(killerPlayer);
      sendInventoryState(killerPlayer);
    }
    // If corpse has no loot (rare: gold 0 + no rolls), ensure it still shows as empty coin-only? Keep 0 gold but visible for 60s; tickCorpses will clean it
    entity.damagedBy.clear();

    // respawnTimer is now driven by corpse expiry (see removeCorpseAndQueueRespawn); keep monster dead until corpse clears
    if (!corpse) {
      const tpl = MONSTER_TYPES[entity.type];
      entity.respawnTimer = tpl ? tpl.respawnSeconds : 12.0;
    } else {
      entity.respawnTimer = 0;
    }
    entity.targetPlayerId = null;
    entity.aiState = 'idle';
  } else if (entity.kind === 'player') {
    try { fishingManager.onPlayerDeath(entity.id); } catch(e){}
    try { gatheringManager.onPlayerDeath(entity.id); } catch(e){}
    entity.respawnTimer = PLAYER.RESPAWN_SECONDS;
    const nearestCamp = findNearestTeamCamp(entity.team, entity.state.x, entity.state.z, worldData);
    entity.respawnCampName = nearestCamp ? nearestCamp.name : 'your camp';
    entity.state.vx = 0;
    entity.state.vz = 0;
    clearFlightState(entity.state);
    entity.inputQueue.length = 0;
    entity.lastInput.forward = 0;
    entity.lastInput.right = 0;
    entity.lastInput.turn = 0;
    entity.lastInput.jump = false;
    entity.lastInput.descend = false;
    entity.lastInput.flightMode = undefined;

    // Clear monster aggro on fallen player
    for (const m of monsters.values()) {
      if (m.targetPlayerId === entity.id) {
        m.targetPlayerId = null;
      }
    }

    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'player_died',
      targetId: entity.id,
      targetName: entity.name,
      killerName: killer ? killer.name : null,
      respawnSeconds: PLAYER.RESPAWN_SECONDS,
    });
  }
}

function emitFloatingTexts(texts) {
  if (!texts || texts.length === 0) return;
  broadcastJson({
    type: MSG.COMBAT_EVENT,
    kind: 'floating_text',
    floatingTexts: texts.map((ft) => ({
      targetId: ft.targetId,
      x: round3(ft.x),
      z: round3(ft.z),
      text: ft.text,
      kind: ft.kind,
    })),
  });
}

function cancelEntityCast(entity, reason = 'cancelled', interrupterId = null) {
  if (!entity || !entity.activeCast) return false;
  const cast = entity.activeCast;
  entity.activeCast = null;
  // Voluntary movement cancel refunds GCD so repositioning feels responsive
  if (entity.kind === 'player' && reason === 'moved') {
    entity.gcdEndsAt = 0;
  }
  broadcastJson({
    type: MSG.COMBAT_EVENT,
    kind: 'cast_cancel',
    casterId: entity.id,
    abilityId: cast.abilityId || null,
    abilityName: cast.name,
    reason,
    interrupterId,
  });
  return true;
}

function interruptEntityCast(target, interrupter, lockDuration = COMBAT.INTERRUPT_LOCK_SECONDS, label = 'Cast Locked', color = '#67e8f9', now = Date.now()) {
  if (!target || target.dead || !target.activeCast) return false;
  cancelEntityCast(target, 'interrupted', interrupter ? interrupter.id : null);
  if (lockDuration > 0) {
    applyCastLock(target, interrupter ? interrupter.id : null, lockDuration, now, label, color);
  }
  if (target.kind === 'monster') {
    const tpl = MONSTER_TYPES[target.type];
    const baseCd = tpl?.spell?.cooldown || 10.0;
    target.spellCooldown = Math.max(target.spellCooldown || 0, baseCd * 0.7);
  }
  return true;
}

function serializeActiveCast(entity, now) {
  const c = entity?.activeCast;
  if (!c) return undefined;
  const rem = Math.max(0, (c.endsAt - now) / 1000);
  const dur = Math.max(0.1, c.durationMs / 1000);
  return {
    id: c.abilityId || undefined,
    name: c.name,
    rem: round1(rem),
    dur: round1(dur),
    color: c.color || '#fde073',
    int: 1,
  };
}

function emitProcEvent(owner, procRes) {
  if (!owner || !procRes?.triggered || !procRes.proc) return;
  broadcastJson({
    type: MSG.COMBAT_EVENT,
    kind: 'proc',
    playerId: owner.id,
    procId: procRes.proc.id,
    label: procRes.proc.label,
    banner: procRes.proc.banner,
    color: procRes.proc.color,
    grants: procRes.proc.grantsAbilityIds,
    resetCooldowns: procRes.resetCooldowns,
  });
}

function createEffectContext(now) {
  return {
    now,
    players,
    monsters,
    worldData,
    colliders: worldData.colliders,
    applyDamage: (attacker, target, amt) => applyDamage(attacker, target, amt, now),
    applyHeal: (caster, target, amt) => applyHeal(caster, target, amt, now),
    applyMana: (caster, target, amt) => applyMana(caster, target, amt),
    interruptCast: (target, interrupter, lockDur, label, color) =>
      interruptEntityCast(target, interrupter, lockDur, label, color, now),
    onProcTriggered: (owner, procRes) => emitProcEvent(owner, procRes),
    onHostileAction: (attacker, target) => onHostileAction(attacker, target, now),
    emitFloatingTexts,
  };
}

// ---------- Serialization (Static metadata sent ONCE on join; snapshots stay compact) ----------

function serializePlayerMeta(player) {
  const eq = player?.inventory?.equipment || null;
  return {
    id: player.id,
    name: player.name,
    team: player.team,
    classId: player.classId,
    appearance: player.appearance,
    weaponQuality: getEquippedWeaponQuality(player),
    equipment: eq
      ? {
          chest: eq.chest ? { itemId: eq.chest.itemId } : null,
          boots: eq.boots ? { itemId: eq.boots.itemId } : null,
        }
      : null,
    hp: Math.round(player.hp),
    maxHp: player.maxHp,
    mp: Math.round(player.mp),
    maxMp: player.maxMp,
    dead: player.dead,
    x: round3(player.state.x),
    y: round3(player.state.y),
    z: round3(player.state.z),
    vx: round3(player.state.vx),
    vy: round3(player.state.vy),
    vz: round3(player.state.vz),
    yaw: round3(player.state.yaw),
  };
}

function serializeMonsterMeta(monster) {
  return {
    id: monster.id,
    type: monster.type,
    name: monster.name,
    level: monster.level,
    hp: Math.round(monster.hp),
    maxHp: monster.maxHp,
    dead: monster.dead,
    x: round3(monster.x),
    z: round3(monster.z),
    yaw: round3(monster.yaw),
  };
}

function sendTalentState(player, { applied = false, error = null } = {}) {
  sendJson(player.ws, {
    type: MSG.TALENT_STATE,
    classId: player.classId,
    level: player.level,
    budget: getTalentPointBudget(player.level),
    state: player.talents,
    mods: player.talentMods,
    ...(applied ? { applied: true } : {}),
    ...(error ? { error } : {}),
  });
}

function sendInventoryState(player, events = null, now = Date.now()) {
  if (!player || !player.inventory) return;
  sendJson(player.ws, {
    type: MSG.INVENTORY_STATE,
    ...serializeInventoryState(player, now, events),
  });
}

function broadcastWeaponTint(player, weaponQuality) {
  broadcastJson({
    type: MSG.COMBAT_EVENT,
    kind: 'weapon_tint',
    playerId: player.id,
    weaponQuality: weaponQuality || null,
  });
}

function broadcastEquipment(player) {
  const eq = player?.inventory?.equipment || null;
  broadcastJson({
    type: MSG.COMBAT_EVENT,
    kind: 'equipment',
    playerId: player.id,
    equipment: eq
      ? {
          chest: eq.chest ? { itemId: eq.chest.itemId } : null,
          boots: eq.boots ? { itemId: eq.boots.itemId } : null,
        }
      : null,
  });
}

function recomputePlayerTalents(player, { preserveRatio = true } = {}) {
  const prevMaxHp = Math.max(1, player.maxHp || 1);
  const prevMaxMp = Math.max(1, player.maxMp || 1);
  const hpRatio = player.hp / prevMaxHp;
  const mpRatio = player.mp / prevMaxMp;

  const mods = computeTalentModifiers(player.classId, player.talents);
  player.talentMods = mods;

  const baseStats = computePlayerStats(player.classId, player.appearance.race, player.level);
  const nextStats = applyTalentStatsToBase(baseStats, mods);
  const eqHp = player.equipStats?.maxHealth || 0;
  const eqMp = player.equipStats?.maxMana || 0;
  player.maxHp = nextStats.maxHp + eqHp;
  player.maxMp = nextStats.maxMp + eqMp;
  player.baseDamageTakenMult = nextStats.damageTakenMult;

  if (!player.dead) {
    if (preserveRatio) {
      player.hp = Math.max(1, Math.min(player.maxHp, Math.round(hpRatio * player.maxHp)));
      const resSpec = getResourceSpec(player.classId);
      player.mp = resSpec.startsFull
        ? Math.max(0, Math.min(player.maxMp, Math.round(mpRatio * player.maxMp)))
        : Math.max(0, Math.min(player.maxMp, player.mp));
    } else {
      player.hp = Math.min(player.maxHp, player.hp);
      player.mp = Math.min(player.maxMp, player.mp);
    }
  }
}

/**
 * Recompute max HP / max resource after equipping or unequipping gear.
 * Clamps current HP/MP without granting free healing (prevents toggle exploits).
 */
function recomputePlayerVitalsForEquipment(player) {
  const baseStats = computePlayerStats(player.classId, player.appearance.race, player.level);
  const nextStats = applyTalentStatsToBase(baseStats, player.talentMods);
  const eqHp = player.equipStats?.maxHealth || 0;
  const eqMp = player.equipStats?.maxMana || 0;
  player.maxHp = nextStats.maxHp + eqHp;
  player.maxMp = nextStats.maxMp + eqMp;
  player.baseDamageTakenMult = nextStats.damageTakenMult;
  if (!player.dead) {
    player.hp = Math.max(1, Math.min(player.maxHp, player.hp));
    player.mp = Math.max(0, Math.min(player.maxMp, player.mp));
  }
}

function handleTalentUpdate(player, msg) {
  if (player.dead) {
    sendTalentState(player, { error: 'Wait until you respawn to change talents.' });
    return;
  }
  if (player.activeCast) {
    sendTalentState(player, { error: 'Finish or cancel your active cast before changing talents.' });
    return;
  }
  const check = sanitizeTalentState(
    player.classId,
    {
      specId: msg.specId,
      classRanks: msg.classRanks,
      classChoices: msg.classChoices,
      specRanks: msg.specRanks,
      specChoices: msg.specChoices,
    },
    player.level,
    { strict: true },
  );
  if (!check.ok) {
    sendTalentState(player, { error: check.error || 'Invalid talent allocation.' });
    return;
  }
  player.talents = check.state;
  recomputePlayerTalents(player, { preserveRatio: true });
  sendTalentState(player, { applied: true });
  sendInventoryState(player);
}

// ---------- Authoritative Ability Use Handler ----------

function validateAbilityTarget(player, ability, targetId, extraRange = 0) {
  const requestedTarget = lookupEntity(targetId);
  const effectiveRange = getEffectiveAbilityRange(ability, player.talentMods);

  if (ability.targeting === 'enemy') {
    if (!requestedTarget) {
      return { ok: false, error: 'Select an enemy target first.' };
    }
    if (requestedTarget.dead) {
      return { ok: false, error: 'Target is already defeated.' };
    }
    if (isTargetProtectedBySafeZone(player, requestedTarget, worldData)) {
      return { ok: false, error: 'That player is protected inside their camp safe zone.' };
    }
    if (!isHostileTarget(player, requestedTarget, worldData)) {
      return { ok: false, error: 'You can only attack monsters or opposing players.' };
    }
    const dist = distanceXZ(player, requestedTarget);
    if (dist > effectiveRange + RANGE_LEEWAY + extraRange) {
      return { ok: false, error: `Target is out of range (${dist.toFixed(1)}m / ${effectiveRange}m).` };
    }
    return { ok: true, target: requestedTarget };
  }

  if (ability.targeting === 'ally_or_self') {
    if (requestedTarget && isFriendlyTarget(player, requestedTarget) && requestedTarget.id !== player.id) {
      const dist = distanceXZ(player, requestedTarget);
      if (dist > effectiveRange + RANGE_LEEWAY + extraRange) {
        return { ok: false, error: `Teammate is out of range (${dist.toFixed(1)}m / ${effectiveRange}m).` };
      }
      return { ok: true, target: requestedTarget };
    }
    return { ok: true, target: player };
  }

  return { ok: true, target: player };
}

function faceTargetEntity(player, resolvedTarget) {
  if (resolvedTarget && resolvedTarget.id !== player.id) {
    const tx = resolvedTarget.state ? resolvedTarget.state.x : resolvedTarget.x;
    const tz = resolvedTarget.state ? resolvedTarget.state.z : resolvedTarget.z;
    const dx = tx - player.state.x;
    const dz = tz - player.state.z;
    if (Math.hypot(dx, dz) > 0.05) {
      player.state.yaw = Math.atan2(-dx, -dz);
    }
  }
}

function commitAbilityCast(player, ability, resolvedTarget, activeProc, now, { triggerGcd = true } = {}) {
  const effectiveCost = getEffectiveAbilityCost(ability, player.talentMods, activeProc);
  const effCtx = createEffectContext(now);
  const resSpec = getResourceSpec(player.classId);

  faceTargetEntity(player, resolvedTarget);

  // Spend resource (free if proc waives cost)
  if (effectiveCost > 0) {
    player.mp = Math.max(0, player.mp - effectiveCost);
  }

  // Consume reactive proc right before executing effects
  let consumedProc = null;
  if (activeProc) {
    consumedProc = consumeActiveProc(player, activeProc.id) || activeProc;
  }

  // Start ability cooldown & haste-scaled Global Cooldown (unless off-GCD)
  const haste = getHasteMultiplier(player);
  const gcdMs = !ability.offGcd && triggerGcd
    ? Math.round(getEffectiveGcdSeconds(player) * 1000)
    : 0;
  if (gcdMs > 0) {
    player.gcdEndsAt = Math.max(player.gcdEndsAt || 0, now + gcdMs);
  }
  const cooldownSec = getEffectiveAbilityCooldown(ability, player.talentMods, haste);
  const cooldownMs = Math.round(cooldownSec * 1000);
  player.cooldowns.set(ability.id, now + cooldownMs);

  // Execute generic data-driven effects
  const result = executeAbilityEffects(ability, player, resolvedTarget, effCtx, {
    activeProc: consumedProc,
  });

  // Builder resource generation (with talent flat bonuses)
  const effectiveGain = getEffectiveAbilityResourceGain(ability, player.talentMods);
  if (effectiveGain > 0 && !player.dead) {
    const gained = applyMana(player, player, effectiveGain);
    if (gained > 0 && resSpec.short) {
      result.floatingTexts.push({
        targetId: player.id,
        x: player.state.x,
        z: player.state.z,
        text: `+${gained} ${resSpec.short}`,
        kind: 'mana',
      });
    }
  }

  // Roll reactive procs declared on this ability (with global + per-ability talent bonuses)
  const resetCooldowns = [];
  const triggeredProcs = [];
  const abProcBonus = getAbilityMod(player.talentMods, ability.id)?.procChanceBonus || 0;
  if (Array.isArray(ability.procs) && !player.dead) {
    for (const procSpec of ability.procs) {
      const pr = tryTriggerProc(procSpec, player, effCtx, Math.random, abProcBonus);
      if (pr.triggered) {
        if (pr.floatingText) result.floatingTexts.push(pr.floatingText);
        for (const abId of pr.resetCooldowns) {
          if (!resetCooldowns.includes(abId)) resetCooldowns.push(abId);
        }
        triggeredProcs.push({
          id: pr.proc.id,
          label: pr.proc.label,
          banner: pr.proc.banner,
          color: pr.proc.color,
          grants: pr.proc.grantsAbilityIds,
        });
      }
    }
  }

  broadcastJson({
    type: MSG.COMBAT_EVENT,
    kind: 'ability',
    abilityId: ability.id,
    casterId: player.id,
    targetId: resolvedTarget ? resolvedTarget.id : null,
    fromX: round3(result.fromX),
    fromZ: round3(result.fromZ),
    toX: round3(result.toX),
    toZ: round3(result.toZ),
    endCasterX: round3(result.endCasterX),
    endCasterZ: round3(result.endCasterZ),
    yaw: round3(player.state.yaw),
    vfx: ability.vfx,
    cooldownMs,
    gcdMs,
    wasProc: Boolean(consumedProc),
    interrupted: result.interruptedAny || undefined,
    rearHit: result.rearHitAny || undefined,
    resetCooldowns: resetCooldowns.length > 0 ? resetCooldowns : undefined,
    procs: triggeredProcs.length > 0 ? triggeredProcs : undefined,
    affected: result.affectedPositions.map((a) => ({
      id: a.id,
      x: round3(a.x),
      z: round3(a.z),
    })),
    floatingTexts: result.floatingTexts.map((ft) => ({
      targetId: ft.targetId,
      x: round3(ft.x),
      z: round3(ft.z),
      text: ft.text,
      kind: ft.kind,
    })),
  });
}

function handleUseAbility(player, msg) {
  const sendReject = (message, code = null) => {
    sendJson(player.ws, {
      type: MSG.ABILITY_ERROR,
      abilityId: typeof msg.abilityId === 'string' ? msg.abilityId : '',
      message,
      ...(code ? { code } : {}),
    });
  };

  if (player.dead) {
    sendReject('You cannot use abilities while defeated.');
    return;
  }

  if ((() => { try { return fishingManager.isFishing(player.id); } catch(e){ return false; }})()) {
    sendReject('You cannot use abilities while fishing.');
    return;
  }
  if ((() => { try { return gatheringManager.isGathering(player.id); } catch(e){ return false; }})()) {
    sendReject('You cannot use abilities while gathering.');
    return;
  }

  if (isStunned(player)) {
    sendReject('You are stunned!');
    return;
  }

  const abilityId = typeof msg.abilityId === 'string' ? msg.abilityId : '';
  const classSpec = CLASSES[player.classId];
  const raceSpec = RACES[player.appearance?.race];
  const isClassAbility = Boolean(classSpec && classSpec.abilities.includes(abilityId));
  const isRacialAbility = Boolean(raceSpec && raceSpec.racialAbilityId === abilityId);
  if (!isClassAbility && !isRacialAbility) {
    sendReject('Your character cannot use that ability.');
    return;
  }

  const ability = ABILITIES[abilityId];
  if (!ability) {
    sendReject('Unknown ability.');
    return;
  }

  const now = Date.now();
  const resSpec = getResourceSpec(player.classId);

  // Off-GCD instant utilities/defensives can fire while casting; on-GCD abilities wait for active cast
  if (player.activeCast && !ability.offGcd) {
    sendReject('Already casting another ability.');
    return;
  }

  const activeProc = findActiveProcForAbility(player, abilityId);
  const haste = getHasteMultiplier(player);
  const effectiveCost = getEffectiveAbilityCost(ability, player.talentMods, activeProc);
  const effectiveCastSec = getEffectiveAbilityCastTime(ability, player.talentMods, haste, activeProc);

  if (effectiveCastSec > 0 && isCastLocked(player)) {
    sendReject('Spellcasting is locked!');
    return;
  }

  // Enforce universal Global Cooldown (~1.5s, haste-scaled) unless off-GCD
  if (!ability.offGcd && now < (player.gcdEndsAt || 0) - 35) {
    const rem = Math.max(0.1, (player.gcdEndsAt - now) / 1000).toFixed(1);
    sendReject(`Wait ${rem}s (global cooldown).`, 'gcd');
    return;
  }

  const readyAt = player.cooldowns.get(abilityId) || 0;
  if (now < readyAt - 30) {
    const rem = Math.max(0.1, (readyAt - now) / 1000).toFixed(1);
    sendReject(`${ability.name} ready in ${rem}s.`);
    return;
  }

  if (player.mp + 0.001 < effectiveCost) {
    sendReject(`Not enough ${resSpec.name}.`);
    return;
  }

  const targetCheck = validateAbilityTarget(player, ability, msg.targetId);
  if (!targetCheck.ok) {
    sendReject(targetCheck.error);
    return;
  }
  const resolvedTarget = targetCheck.target;

  // Cast-time ability: player must plant their feet to finish the progress bar
  if (effectiveCastSec > 0) {
    const horizSpeed = Math.hypot(player.state.vx, player.state.vz);
    if (horizSpeed > COMBAT.CAST_MOVE_CANCEL_SPEED || player.state.y > 0.08) {
      sendReject(`Stand still to cast ${ability.name}.`);
      return;
    }

    faceTargetEntity(player, resolvedTarget);
    const durationMs = Math.max(250, Math.round(effectiveCastSec * 1000));
    const gcdMs = !ability.offGcd ? Math.round(getEffectiveGcdSeconds(player) * 1000) : 0;
    if (gcdMs > 0) {
      player.gcdEndsAt = now + gcdMs;
    }
    player.activeCast = {
      abilityId: ability.id,
      name: ability.name,
      color: ability.color || '#fde073',
      targetId: resolvedTarget ? resolvedTarget.id : null,
      startedAt: now,
      endsAt: now + durationMs,
      durationMs,
      procId: activeProc ? activeProc.id : null,
    };

    broadcastJson({
      type: MSG.COMBAT_EVENT,
      kind: 'cast_start',
      casterId: player.id,
      abilityId: ability.id,
      abilityName: ability.name,
      targetId: resolvedTarget ? resolvedTarget.id : null,
      durationMs,
      gcdMs,
      color: ability.color || '#fde073',
    });
    return;
  }

  // Instant-cast ability: auto-dismount if flying so players engage in ground combat cleanly
  if (player.state.flightMode !== FLIGHT_MODES.NONE) {
    clearFlightState(player.state);
    player.lastInput.flightMode = undefined;
  }
  commitAbilityCast(player, ability, resolvedTarget, activeProc, now, { triggerGcd: true });
}

// ---------- Authoritative Monster Camp AI ----------

function tickMonsters(dt, now, effCtx) {
  for (const m of monsters.values()) {
    const tpl = MONSTER_TYPES[m.type];
    if (!tpl) continue;

    if (m.dead) {
      // While a 60s corpse with loot is present, don't start respawn countdown — corpse expiry drives respawn (removeCorpseAndQueueRespawn)
      if (m.corpseId && corpses.has(m.corpseId)) {
        continue;
      }
      m.respawnTimer -= dt;
      if (m.respawnTimer <= 0) {
        m.dead = false;
        m.hp = m.maxHp;
        m.x = m.homeX;
        m.z = m.homeZ;
        m.aiState = 'idle';
        m.targetPlayerId = null;
        m.attackCooldown = 0;
        m.spellCooldown = tpl.spell ? 3.2 : 0;
        m.activeCast = null;
        m.damagedBy.clear();
        clearAllEffects(m);
      }
      continue;
    }

    // Training dummies: static, no AI, no aggro, never move
    if (tpl.isDummy) {
      tickEntityEffects(m, dt, effCtx);
      continue;
    }

    tickEntityEffects(m, dt, effCtx);
    if (m.dead) continue;

    if (m.attackCooldown > 0) {
      m.attackCooldown = Math.max(0, m.attackCooldown - dt);
    }
    if (m.spellCooldown > 0) {
      m.spellCooldown = Math.max(0, m.spellCooldown - dt);
    }

    // Stunned monsters cannot move, cast, or swing
    if (isStunned(m)) {
      if (m.activeCast) cancelEntityCast(m, 'stunned');
      continue;
    }

    // ── Active Wild Zones: Predator vs Prey — neutral critters flee from players & predators ──
    if (tpl.isCritter) {
      let fleeDx = 0, fleeDz = 0, fleeScore = 0;
      const fleeRange = tpl.fleeRange || 11;
      // Flee from nearest player inside fleeRange (unsafe only)
      let nearestPlayer = null, nearestPDist = Infinity;
      for (const p of players.values()) {
        if (p.dead) continue;
        if (isInSafeZone(p.state.x, p.state.z, null, worldData)) continue;
        if (p.state.y > FLIGHT.AGGRO_CLEAR_HEIGHT) continue;
        const d = Math.hypot(m.x - p.state.x, m.z - p.state.z);
        if (d < fleeRange && d < nearestPDist) { nearestPDist = d; nearestPlayer = p; }
      }
      if (nearestPlayer) {
        const dx = m.x - nearestPlayer.state.x;
        const dz = m.z - nearestPlayer.state.z;
        const len = Math.hypot(dx, dz) || 1;
        // weight inversely with distance
        const w = (fleeRange - nearestPDist) / fleeRange + 0.2;
        fleeDx += (dx/len) * w;
        fleeDz += (dz/len) * w;
        fleeScore += w;
      }
      // Also flee from nearby predator wolves
      for (const other of monsters.values()) {
        if (other.id === m.id || other.dead) continue;
        const otpl = MONSTER_TYPES[other.type];
        if (!otpl || !otpl.isPredator) continue;
        const d = Math.hypot(m.x - other.x, m.z - other.z);
        if (d < 9) {
          const dx = m.x - other.x;
          const dz = m.z - other.z;
          const len = Math.hypot(dx, dz) || 1;
          const w = (9 - d)/9 + 0.5;
          fleeDx += (dx/len) * w;
          fleeDz += (dz/len) * w;
          fleeScore += w;
        }
      }
      if (fleeScore > 0.01) {
        const len = Math.hypot(fleeDx, fleeDz) || 1;
        fleeDx/=len; fleeDz/=len;
        const fleeSpeed = tpl.speed * 1.25;
        const prevX = m.x, prevZ = m.z;
        m.x += fleeDx * fleeSpeed * dt;
        m.z += fleeDz * fleeSpeed * dt;
        m.yaw = Math.atan2(-fleeDx, -fleeDz);
        resolveWorldCollisions(m, tpl.radius, worldData, prevX, prevZ);
        pushOutOfSafeZones(m, tpl.radius, worldData);
        m.aiState = 'flee';
        continue;
      }
      // Gentle wander when not fleeing
      if (!m.wanderX || m.aiState === 'flee') {
        m.aiState = 'idle';
        m.wanderWait = Math.random()*1.0;
      }
      // fall through to wander logic below (shared)
    }

    // ── Active Wild Zones: Predator hunt — wolves chase nearest critter when no player target ──
    if (tpl.isPredator) {
      let nearestCritter = null, nearestCDist = Infinity;
      const huntRange = tpl.huntRange || 18;
      for (const other of monsters.values()) {
        if (other.dead) continue;
        const otpl = MONSTER_TYPES[other.type];
        if (!otpl || !otpl.isCritter) continue;
        const d = Math.hypot(m.x - other.x, m.z - other.z);
        if (d < huntRange && d < nearestCDist) { nearestCDist = d; nearestCritter = other; }
      }
      if (nearestCritter) {
        // If player not already targeted or critter closer than player, chase critter
        let chaseCritter = false;
        const targetPlayer = m.targetPlayerId ? players.get(m.targetPlayerId) : null;
        if (!targetPlayer) chaseCritter = true;
        else {
          const dPlayer = Math.hypot(m.x - targetPlayer.state.x, m.z - targetPlayer.state.z);
          if (nearestCDist < dPlayer * 0.9) chaseCritter = true;
        }
        if (chaseCritter) {
          const dx = nearestCritter.x - m.x;
          const dz = nearestCritter.z - m.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.05) m.yaw = Math.atan2(-dx, -dz);
          if (dist <= tpl.attackRange + 0.4 && m.attackCooldown <= 0) {
            m.attackCooldown = tpl.attackCooldown;
            // Deal damage to critter directly (monster vs monster)
            const dmg = tpl.damage;
            nearestCritter.hp -= dmg;
            if (nearestCritter.hp <= 0) {
              nearestCritter.dead = true;
              const ctpl = MONSTER_TYPES[nearestCritter.type];
              nearestCritter.respawnTimer = (ctpl && ctpl.respawnSeconds) || 12;
              nearestCritter.hp = 0;
              // Brief broadcast so client can show chase impact
              broadcastJson({ type: MSG.COMBAT_EVENT, kind: 'monster_attack', monsterId: m.id, targetId: nearestCritter.id, x: Math.round(nearestCritter.x*1000)/1000, z: Math.round(nearestCritter.z*1000)/1000, amount: dmg, vsCritter: true });
            } else {
              broadcastJson({ type: MSG.COMBAT_EVENT, kind: 'monster_attack', monsterId: m.id, targetId: nearestCritter.id, x: Math.round(nearestCritter.x*1000)/1000, z: Math.round(nearestCritter.z*1000)/1000, amount: dmg, vsCritter: true });
            }
          } else if (canEntityMove(m)) {
            const prevX=m.x, prevZ=m.z;
            const step = Math.min(dist, tpl.speed * 1.05 * dt);
            m.x += (dx/dist)*step;
            m.z += (dz/dist)*step;
            resolveWorldCollisions(m, tpl.radius, worldData, prevX, prevZ);
          }
          continue;
        }
      }
    }

    // ── Active Wild Zones: Road Scout patrol — walks the road between starter camps ──
    if (tpl.isPatrol) {
      // Initialize patrol waypoints on first tick
      if (!m.patrolPoints || m.patrolPoints.length === 0) {
        // Two-point back-and-forth along the dirt road through this camp's center
        // Uses world X axis; offset 38 units east/west keeps inside square and on path
        m.patrolPoints = [
          { x: m.homeX - 38, z: m.homeZ },
          { x: m.homeX + 38, z: m.homeZ },
        ];
        // If this scout is placed in a north/south road, use Z axis instead
        // Heuristic: if square paths contain north/south but not east/west dominance
        // We detect via square def — but fallback to X; scout in sunlit_glade uses X which matches its east/west roads
        m.patrolIdx = 0;
      }
      // If player aggro exists, normal chase logic will handle (below). Otherwise patrol
      // Check if currently chasing player — if so skip patrol movement (let chase code run)
      // We determine by looking ahead: if we have a valid player target within aggro, don't patrol
      let hasPlayerTarget = false;
      if (players.size>0) {
        for (const p of players.values()) {
          if (p.dead) continue;
          if (isInSafeZone(p.state.x, p.state.z, null, worldData)) continue;
          if (Math.hypot(m.x - p.state.x, m.z - p.state.z) < tpl.aggroRange) { hasPlayerTarget = true; break; }
        }
      }
      if (!hasPlayerTarget && !m.targetPlayerId) {
        const pt = m.patrolPoints[m.patrolIdx];
        const dx = pt.x - m.x;
        const dz = pt.z - m.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.8) {
          m.patrolIdx = (m.patrolIdx + 1) % m.patrolPoints.length;
        } else if (canEntityMove(m)) {
          const prevX=m.x, prevZ=m.z;
          const pmult = tpl.patrolSpeedMult || 0.6;
          const step = Math.min(dist, tpl.speed * pmult * dt);
          m.x += (dx/dist)*step;
          m.z += (dz/dist)*step;
          m.yaw = Math.atan2(-dx, -dz);
          resolveWorldCollisions(m, tpl.radius, worldData, prevX, prevZ);
        }
        // Don't run normal idle/wander — keep patrolling
        // Still tick effects already done, continue to next monster (skip normal aggro scan)
        // But we allow attack if player comes close mid-patrol — handled on next tick via hasPlayerTarget
        continue;
      }
    }

    const distFromCamp = Math.hypot(m.x - m.campX, m.z - m.campZ);

    // Check active taunt override first — ignore taunter if they stepped into a safe zone
    const taunterId = getTauntSourceId(m);
    if (taunterId) {
      const taunter = players.get(taunterId);
      const taunterSafe =
        taunter && isInSafeZone(taunter.state.x, taunter.state.z, null, worldData);
      if (taunter && !taunter.dead && !taunterSafe && distFromCamp <= tpl.leashRange * 1.45) {
        m.targetPlayerId = taunter.id;
        m.aiState = 'chase';
      }
    }

    if (m.aiState === 'return') {
      const dx = m.homeX - m.x;
      const dz = m.homeZ - m.z;
      const dist = Math.hypot(dx, dz);
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.25 * dt);
      if (dist <= 0.6) {
        m.x = m.homeX;
        m.z = m.homeZ;
        m.hp = m.maxHp;
        m.aiState = 'idle';
        m.wanderWait = 1.5;
        m.damagedBy.clear();
      } else if (canEntityMove(m)) {
        const prevX = m.x;
        const prevZ = m.z;
        const step = Math.min(dist, tpl.speed * 1.35 * dt);
        m.x += (dx / dist) * step;
        m.z += (dz / dist) * step;
        m.yaw = Math.atan2(-dx, -dz);
        resolveWorldCollisions(m, tpl.radius, worldData, prevX, prevZ);
        pushOutOfSafeZones(m, tpl.radius, worldData);
      }
      continue;
    }

    // Validate current target: stop chasing & walk back if target enters ANY safe zone
    let target = m.targetPlayerId ? players.get(m.targetPlayerId) : null;
    if (target && target.dead) {
      if (m.activeCast) cancelEntityCast(m, 'lost_target');
      target = null;
      m.targetPlayerId = null;
    } else if (
      target &&
      (isInSafeZone(target.state.x, target.state.z, null, worldData) ||
        target.state.y > FLIGHT.AGGRO_CLEAR_HEIGHT)
    ) {
      if (m.activeCast) cancelEntityCast(m, 'lost_target');
      m.targetPlayerId = null;
      m.aiState = 'return';
      clearAllEffects(m);
      continue;
    }

    // Scan for aggro (ignore players inside safe zones or soaring high overhead)
    if (!target && players.size > 0) {
      let bestDist = tpl.aggroRange;
      for (const p of players.values()) {
        if (p.dead) continue;
        if (p.state.y > FLIGHT.AGGRO_CLEAR_HEIGHT) continue;
        if (isInSafeZone(p.state.x, p.state.z, null, worldData)) continue;
        const d = distanceXZ(m, p);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }
      if (target) {
        m.targetPlayerId = target.id;
        m.aiState = 'chase';
      }
    }

    // Leash back home if pulled too far from the group's center
    if (target && distFromCamp > tpl.leashRange) {
      if (m.activeCast) cancelEntityCast(m, 'leashed');
      m.targetPlayerId = null;
      m.aiState = 'return';
      clearAllEffects(m);
      continue;
    }

    if (target) {
      const dx = target.state.x - m.x;
      const dz = target.state.z - m.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05) {
        m.yaw = Math.atan2(-dx, -dz);
      }

      // Advance an active telegraphed monster spellcast (plants feet until finished or interrupted)
      if (m.activeCast) {
        if (now >= m.activeCast.endsAt) {
          const cast = m.activeCast;
          m.activeCast = null;
          const sp = cast.spell;
          m.spellCooldown = sp.cooldown || 10.0;
          m.attackCooldown = Math.max(m.attackCooldown, 0.9);

          const isAoe = sp.vfxKind === 'shout_ring' && sp.radius > 0;
          const recipients = [];
          if (isAoe) {
            for (const p of players.values()) {
              if (p.dead) continue;
              if (isInSafeZone(p.state.x, p.state.z, null, worldData)) continue;
              if (distanceXZ(m, p) <= sp.radius + 0.5) recipients.push(p);
            }
          } else if (dist <= (sp.range || 12) + 3.0) {
            recipients.push(target);
          }

          const fts = [];
          const affected = [];
          for (const rec of recipients) {
            const dealt = applyDamage(m, rec, sp.damage, now);
            affected.push({ id: rec.id, x: round3(rec.state.x), z: round3(rec.state.z) });
            if (dealt > 0) {
              fts.push({
                targetId: rec.id,
                x: round3(rec.state.x),
                z: round3(rec.state.z),
                text: `-${dealt}`,
                kind: 'damage',
              });
            }
            if (!rec.dead && sp.debuff) {
              const db = sp.debuff;
              const existingIdx = rec.effects.findIndex((e) => e.id === db.id);
              const fxRec = {
                id: db.id,
                type: db.type,
                label: db.label,
                category: 'debuff',
                color: db.color || sp.color || '#f59e0b',
                sourceId: m.id,
                duration: db.duration,
                remaining: db.duration,
                interval: db.interval,
                tickTimer: db.interval,
                tickAmount: db.tickAmount,
                stat: db.stat,
                multiplier: db.multiplier,
                appliedAt: now,
              };
              if (existingIdx >= 0) rec.effects[existingIdx] = fxRec;
              else rec.effects.push(fxRec);
              if (db.type === 'stun' && rec.activeCast) {
                cancelEntityCast(rec, 'stunned');
              }
              fts.push({
                targetId: rec.id,
                x: round3(rec.state.x),
                z: round3(rec.state.z),
                text: db.label.toUpperCase(),
                kind: 'status',
              });
            }
          }

          broadcastJson({
            type: MSG.COMBAT_EVENT,
            kind: 'monster_spell',
            monsterId: m.id,
            targetId: target.id,
            spellName: sp.name,
            fromX: round3(m.x),
            fromZ: round3(m.z),
            toX: round3(target.state.x),
            toZ: round3(target.state.z),
            vfx: isAoe
              ? { kind: 'shout_ring', color: sp.color || '#f59e0b', radius: sp.radius }
              : { kind: 'projectile', shape: 'orb', color: sp.color || '#f59e0b', speed: 34 },
            affected,
            floatingTexts: fts,
          });
        }
        continue;
      }

      // Start a telegraphed, interruptible monster spellcast when off cooldown & in range
      if (tpl.spell && m.spellCooldown <= 0 && !isCastLocked(m) && dist <= tpl.spell.range) {
        const durationMs = Math.round(tpl.spell.castTime * 1000);
        m.activeCast = {
          abilityId: `${m.type}_spell`,
          name: tpl.spell.name,
          color: tpl.spell.color || '#f59e0b',
          targetId: target.id,
          startedAt: now,
          endsAt: now + durationMs,
          durationMs,
          spell: tpl.spell,
        };
        broadcastJson({
          type: MSG.COMBAT_EVENT,
          kind: 'cast_start',
          casterId: m.id,
          abilityName: tpl.spell.name,
          targetId: target.id,
          durationMs,
          color: tpl.spell.color || '#f59e0b',
        });
        continue;
      }

      const stopRange = Math.max(1.4, tpl.attackRange - 0.35);
      if (dist > stopRange && canEntityMove(m)) {
        const prevX = m.x;
        const prevZ = m.z;
        const moveMult = getMoveSpeedMultiplier(m);
        const step = Math.min(dist - stopRange, tpl.speed * moveMult * dt);
        m.x += (dx / dist) * step;
        m.z += (dz / dist) * step;
        resolveWorldCollisions(m, tpl.radius, worldData, prevX, prevZ);
        pushOutOfSafeZones(m, tpl.radius, worldData);
      }

      if (dist <= tpl.attackRange + 0.25 && m.attackCooldown <= 0) {
        m.attackCooldown = tpl.attackCooldown;
        const dealt = applyDamage(m, target, tpl.damage, now);
        if (dealt > 0) {
          broadcastJson({
            type: MSG.COMBAT_EVENT,
            kind: 'monster_attack',
            monsterId: m.id,
            targetId: target.id,
            x: round3(target.state.x),
            z: round3(target.state.z),
            amount: dealt,
          });
        }
      }
      continue;
    }

    // Out of combat: gentle HP regen & slow wandering near group center
    if (m.hp < m.maxHp) {
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.12 * dt);
      if (m.hp >= m.maxHp && m.damagedBy.size > 0) {
        m.damagedBy.clear();
      }
    }

    if (m.aiState === 'chase') {
      m.aiState = 'idle';
      m.wanderWait = 1.2;
    }

    if (m.aiState === 'idle') {
      m.wanderWait -= dt;
      if (m.wanderWait <= 0) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 1.5 + Math.random() * 7.0;
        const wx = m.homeX + Math.cos(angle) * radius;
        const wz = m.homeZ + Math.sin(angle) * radius;
        if (!isInSafeZone(wx, wz, null, worldData)) {
          m.wanderX = wx;
          m.wanderZ = wz;
          m.aiState = 'wander';
        } else {
          m.wanderWait = 1.0;
        }
      }
    } else if (m.aiState === 'wander') {
      const dx = m.wanderX - m.x;
      const dz = m.wanderZ - m.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.45) {
        m.aiState = 'idle';
        m.wanderWait = 2.0 + Math.random() * 3.2;
      } else if (canEntityMove(m)) {
        const prevX = m.x;
        const prevZ = m.z;
        const moveMult = getMoveSpeedMultiplier(m);
        const step = Math.min(dist, tpl.speed * 0.36 * moveMult * dt);
        m.x += (dx / dist) * step;
        m.z += (dz / dist) * step;
        m.yaw = Math.atan2(-dx, -dz);
        resolveWorldCollisions(m, tpl.radius, worldData, prevX, prevZ);
        pushOutOfSafeZones(m, tpl.radius, worldData);
      }
    }
  }
}

// ---------- HTTP + WebSocket Server ----------

const httpServer = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(
      JSON.stringify({
        status: 'ok',
        players: players.size,
        monsters: monsters.size,
        squares: worldData.squares.length,
        npcs: worldData.npcs.length,
        quests: ALL_QUESTS.length,
        gatheringNodes: (()=>{ try{return gatheringManager.nodes.size}catch(e){return 0}})(),
        tick: serverTick,
        tickRate: TICK_RATE,
        uptimeSeconds: Math.floor(process.uptime()),
      }),
    );
    return;
  }

  const distIndex = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(distIndex)) {
    const safeRel = path.normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
    let filePath = path.join(DIST_DIR, safeRel);
    if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = distIndex;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Game Server</title></head>
<body style="font-family:system-ui,sans-serif;background:#101720;color:#e5eef7;padding:2rem;line-height:1.6">
  <h1 style="margin-top:0">Verdant Realms — Authoritative Game Server</h1>
  <p>WebSocket endpoint is active on <code>${WS_PATH}</code> at <strong>${TICK_RATE} Hz</strong>.</p>
  <p>Connected players: <strong>${players.size}</strong> · Active monsters: <strong>${monsters.size}</strong></p>
  <p>In development mode, open the Vite client on port <code>5173</code>, or run <code>npm run build</code> to serve the client here.</p>
</body>
</html>`);
});

const wss = new WebSocketServer({
  server: httpServer,
  path: WS_PATH,
  maxPayload: 4096,
});

function consumeMaterialsAndCraft(player, recipe) {
  // Validate inventory has required items
  // Build counts
  const bag = player.inventory.bag;
  // Check level
  const prof = player.professions[recipe.profession];
  if (!prof || prof.level < recipe.levelReq) {
    sendJson(player.ws, { type: MSG.CRAFT_RESULT, ok: false, message: `Requires ${recipe.profession} level ${recipe.levelReq}.`, recipeId: recipe.id });
    return;
  }
  // Check materials
  const counts = new Map();
  for (let i=0;i<bag.length;i++) {
    const slot = bag[i];
    if (!slot) continue;
    counts.set(slot.itemId, (counts.get(slot.itemId)||0)+slot.qty);
  }
  for (const inp of recipe.inputs) {
    const have = counts.get(inp.itemId)||0;
    if (have < inp.qty) {
      sendJson(player.ws, { type: MSG.CRAFT_RESULT, ok: false, message: `Missing ${inp.qty}x ${getItemSpec(inp.itemId)?.name || inp.itemId}`, recipeId: recipe.id });
      return;
    }
  }
  // Consume
  for (const inp of recipe.inputs) {
    let need = inp.qty;
    for (let i=0;i<bag.length && need>0;i++) {
      const slot=bag[i];
      if (!slot || slot.itemId!==inp.itemId) continue;
      const take = Math.min(slot.qty, need);
      slot.qty -= take;
      need -= take;
      if (slot.qty<=0) bag[i]=null;
    }
  }
  // Grant output
  const out = recipe.output;
  const outSpec = getItemSpec(out.itemId);
  if (!outSpec) {
    sendJson(player.ws, { type: MSG.CRAFT_RESULT, ok: false, message: 'Unknown output item', recipeId: recipe.id });
    return;
  }
  const addRes = addItemToBag(bag, out.itemId, out.qty);
  let message = `Crafted ${out.qty}x ${outSpec.name}`;
  if (addRes.lost>0) message += ' (inventory full, dropped)';
  // Grant crafting XP
  const xpGain = recipe.xp || 15;
  const xpRes = addProfessionXp(player, recipe.profession, xpGain);
  if (xpRes && xpRes.leveled) message += ` (+${xpGain} ${recipe.profession} XP — Level ${xpRes.newLevel}!)`;
  else message += ` (+${xpGain} ${recipe.profession} XP)`;
  sendInventoryState(player, [{ kind: 'craft', itemId: out.itemId, quality: outSpec.quality, message }]);
  sendProfessionState(player);
  sendJson(player.ws, { type: MSG.CRAFT_RESULT, ok: true, message, recipeId: recipe.id, itemId: out.itemId, qty: out.qty, xpGain, leveled: xpRes?.leveled||false, newLevel: xpRes?.newLevel||null });
  broadcastJson({ type: MSG.COMBAT_EVENT, kind: 'floating_text', floatingTexts: [{ targetId: player.id, x: Math.round(player.state.x*1000)/1000, z: Math.round(player.state.z*1000)/1000, text: message, kind: 'loot' }] });
}

function handleCraftRequest(player, msg) {
  const recipeId = typeof msg.recipeId === 'string' ? msg.recipeId : '';
  const recipe = getRecipeSpec(recipeId);
  if (!recipe) {
    sendJson(player.ws, { type: MSG.CRAFT_RESULT, ok: false, message: 'Unknown recipe.', recipeId });
    return;
  }
  if (player.dead) {
    sendJson(player.ws, { type: MSG.CRAFT_RESULT, ok: false, message: 'You cannot craft while defeated.', recipeId });
    return;
  }
  consumeMaterialsAndCraft(player, recipe);
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  let joinedPlayer = null;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (rawData) => {
    let msg;
    try {
      msg = JSON.parse(rawData.toString('utf8'));
    } catch {
      return;
    }

    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === MSG.PING) {
      const clientTime = Number.isFinite(msg.t) ? msg.t : 0;
      sendJson(ws, { type: MSG.PONG, t: clientTime, serverTime: Date.now() });
      return;
    }

    if (msg.type === MSG.JOIN) {
      if (joinedPlayer) return;
      if (players.size >= MAX_PLAYERS) {
        sendJson(ws, { type: MSG.ERROR, message: 'Server is full. Please try again shortly.' });
        ws.close(1013, 'Server full');
        return;
      }

      const nameCheck = validatePlayerName(msg.name);
      if (!nameCheck.ok) {
        sendJson(ws, { type: MSG.ERROR, field: 'name', message: nameCheck.error });
        return;
      }

      const classCheck = validateClassId(msg.classId);
      if (!classCheck.ok) {
        sendJson(ws, { type: MSG.ERROR, field: 'class', message: classCheck.error });
        return;
      }

      const appearanceCheck = validateAppearance(msg.appearance);
      if (!appearanceCheck.ok) {
        sendJson(ws, { type: MSG.ERROR, field: 'appearance', message: appearanceCheck.error });
        return;
      }

      const appearance = appearanceCheck.value;
      // Derive team & stats strictly server-side from race — never trust client-sent values
      const team = RACES[appearance.race].team;
      const teamClassCheck = validateClassId(classCheck.value, team);
      if (!teamClassCheck.ok) {
        sendJson(ws, { type: MSG.ERROR, field: 'class', message: teamClassCheck.error });
        return;
      }

      const id = String(nextPlayerId++);
      const name = nameCheck.value;
      const classId = teamClassCheck.value;
      const initialTalents = sanitizeTalentState(classId, msg.talents, 1, { strict: false }).state;
      const initialTalentMods = computeTalentModifiers(classId, initialTalents);
      const baseStats = computePlayerStats(classId, appearance.race);
      const stats = applyTalentStatsToBase(baseStats, initialTalentMods);
      const spawn = pickInitialSpawnPosition(team);
      const initialInventory = createPlayerInventory(classId);

      joinedPlayer = {
        id,
        kind: 'player',
        name,
        team,
        classId,
        appearance,
        ws,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        mp: stats.startMp,
        maxMp: stats.maxMp,
        baseDamageTakenMult: stats.damageTakenMult,
        talents: initialTalents,
        talentMods: initialTalentMods,
        inventory: initialInventory,
        equipStats: { damage: 0, armor: 0, maxHealth: 0, maxMana: 0, healing: 0 },
        dead: false,
        respawnTimer: 0,
        respawnCampName: spawn.campName,
        lastCombatAt: 0,
        level: 1,
        xp: 0,
        gold: 0,
        quests: createPlayerQuestState(),
        professions: createDefaultProfessions(),
        cooldowns: new Map(),
        gcdEndsAt: 0,
        activeCast: null,
        effects: [],
        state: {
          x: spawn.x,
          y: spawn.y,
          z: spawn.z,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: spawn.yaw,
          flightMode: FLIGHT_MODES.NONE,
          flightPitch: 0,
          airSpeed: 0,
          boostCd: 0,
        },
        inputQueue: [],
        lastInput: {
          seq: 0,
          forward: 0,
          right: 0,
          turn: 0,
          cameraYaw: spawn.yaw,
          cameraPitch: 0,
          steer: false,
          jump: false,
          descend: false,
          flightMode: undefined,
        },
        lastProcessedSeq: 0,
        lastActiveAt: Date.now(),
      };

      const initEq = updateCachedEquipStats(joinedPlayer);
      if (initEq.maxHealth > 0) {
        joinedPlayer.maxHp += initEq.maxHealth;
        joinedPlayer.hp = joinedPlayer.maxHp;
      }
      if (initEq.maxMana > 0) {
        joinedPlayer.maxMp += initEq.maxMana;
        if (stats.startMp > 0) {
          joinedPlayer.mp = Math.min(joinedPlayer.maxMp, joinedPlayer.mp + initEq.maxMana);
        }
      }

      players.set(id, joinedPlayer);

      // Static metadata (name, team, classId, appearance, monster roster) sent ONCE here
      sendJson(ws, {
        type: MSG.WELCOME,
        id,
        serverTime: Date.now(),
        tick: serverTick,
        tickRate: TICK_RATE,
        worldSeed: WORLD.SEED,
        players: Array.from(players.values()).map(serializePlayerMeta),
        monsters: Array.from(monsters.values()).map(serializeMonsterMeta),
      });

      // Send this player's own private quest, talent & inventory state on join ONLY
      sendQuestState(joinedPlayer);
      sendTalentState(joinedPlayer);
      sendInventoryState(joinedPlayer);
      sendProfessionState(joinedPlayer);

      broadcastJson(
        {
          type: MSG.PLAYER_JOIN,
          player: serializePlayerMeta(joinedPlayer),
        },
        id,
      );

      console.log(
        `[join] #${id} "${name}" [${appearance.race} ${classId} / ${team}] @ ${spawn.campName} (${stats.maxHp} HP, ${stats.maxMp} MP) (${players.size} online)`,
      );
      return;
    }

    if (msg.type === MSG.INPUT) {
      if (!joinedPlayer) return;
      const input = sanitizeInput(msg);
      if (input.seq > 0 && input.seq <= joinedPlayer.lastProcessedSeq) return;
      if (
        joinedPlayer.inputQueue.length > 0 &&
        input.seq > 0 &&
        input.seq <= joinedPlayer.inputQueue[joinedPlayer.inputQueue.length - 1].seq
      ) {
        return;
      }
      if (joinedPlayer.inputQueue.length >= MAX_INPUT_QUEUE) {
        joinedPlayer.inputQueue.shift();
      }
      joinedPlayer.inputQueue.push(input);
      joinedPlayer.lastActiveAt = Date.now();
      return;
    }

    if (msg.type === MSG.USE_ABILITY) {
      if (!joinedPlayer) return;
      handleUseAbility(joinedPlayer, msg);
      return;
    }

    if (msg.type === MSG.TALENT_UPDATE) {
      if (!joinedPlayer) return;
      handleTalentUpdate(joinedPlayer, msg);
      return;
    }

    if (msg.type === MSG.INVENTORY_EQUIP) {
      if (!joinedPlayer) return;
      const res = handleInventoryEquip(joinedPlayer, msg.slotIndex);
      if (!res.ok) {
        sendInventoryState(joinedPlayer, [{ kind: 'error', message: res.error }]);
        return;
      }
      recomputePlayerVitalsForEquipment(joinedPlayer);
      sendInventoryState(joinedPlayer, [
        { kind: 'equip', itemId: res.item.id, quality: res.item.quality, message: res.message },
      ]);
      if (res.weaponChanged) {
        broadcastWeaponTint(joinedPlayer, res.weaponQuality);
      }
      if (res.item.slot === 'chest' || res.item.slot === 'boots') {
        broadcastEquipment(joinedPlayer);
      }
      return;
    }

    if (msg.type === MSG.INVENTORY_UNEQUIP) {
      if (!joinedPlayer) return;
      const res = handleInventoryUnequip(joinedPlayer, msg.slot);
      if (!res.ok) {
        sendInventoryState(joinedPlayer, [{ kind: 'error', message: res.error }]);
        return;
      }
      recomputePlayerVitalsForEquipment(joinedPlayer);
      sendInventoryState(joinedPlayer, [
        {
          kind: 'unequip',
          itemId: res.item?.id || null,
          quality: res.item?.quality || null,
          message: res.message,
        },
      ]);
      if (res.weaponChanged) {
        broadcastWeaponTint(joinedPlayer, null);
      }
      if (msg.slot === 'chest' || msg.slot === 'boots') {
        broadcastEquipment(joinedPlayer);
      }
      return;
    }

    if (msg.type === MSG.INVENTORY_USE) {
      if (!joinedPlayer) return;
      const now = Date.now();
      const res = handleInventoryUse(joinedPlayer, msg.slotIndex, now, {
        applyHeal,
        applyMana,
      });
      if (!res.ok) {
        sendInventoryState(joinedPlayer, [{ kind: 'error', message: res.error }], now);
        return;
      }
      sendInventoryState(
        joinedPlayer,
        [{ kind: 'use', itemId: res.item.id, quality: res.item.quality, message: res.message }],
        now,
      );
      if (res.restored > 0) {
        const resSpec = getResourceSpec(joinedPlayer.classId);
        broadcastJson({
          type: MSG.COMBAT_EVENT,
          kind: 'floating_text',
          floatingTexts: [
            {
              targetId: joinedPlayer.id,
              x: round3(joinedPlayer.state.x),
              z: round3(joinedPlayer.state.z),
              text:
                res.effectKind === 'heal'
                  ? `+${res.restored}`
                  : `+${res.restored} ${resSpec.short || 'MP'}`,
              kind: res.effectKind === 'heal' ? 'heal' : 'status',
            },
          ],
        });
      }
      return;
    }

    if (msg.type === MSG.INVENTORY_DROP) {
      if (!joinedPlayer) return;
      const res = handleInventoryDrop(joinedPlayer, msg.slotIndex);
      if (!res.ok) {
        sendInventoryState(joinedPlayer, [{ kind: 'error', message: res.error }]);
        return;
      }
      sendInventoryState(joinedPlayer, [
        {
          kind: 'drop',
          itemId: res.item?.id || null,
          quality: res.item?.quality || null,
          message: res.message,
        },
      ]);
      return;
    }

    if (msg.type === MSG.FISHING_START) {
      if (!joinedPlayer) return;
      // Block fishing while casting or dead
      if (joinedPlayer.activeCast) {
        sendJson(joinedPlayer.ws, { type: MSG.ERROR, message: 'Finish casting before fishing.' });
        return;
      }
      fishingManager.startFishing(joinedPlayer, msg.spotId);
      return;
    }

    if (msg.type === MSG.FISHING_CANCEL) {
      if (!joinedPlayer) return;
      fishingManager.cancelFishing(joinedPlayer, 'cancelled');
      return;
    }

    if (msg.type === MSG.FISHING_RESULT) {
      if (!joinedPlayer) return;
      fishingManager.handleResult(joinedPlayer, msg);
      return;
    }

    if (msg.type === MSG.GATHERING_START) {
      if (!joinedPlayer) return;
      if (joinedPlayer.activeCast) {
        sendJson(joinedPlayer.ws, { type: MSG.ERROR, message: 'Finish casting before gathering.' });
        return;
      }
      if (fishingManager.isFishing(joinedPlayer.id)) {
        sendJson(joinedPlayer.ws, { type: MSG.ERROR, message: 'You cannot gather while fishing.' });
        return;
      }
      gatheringManager.startGathering(joinedPlayer, msg.nodeId);
      return;
    }

    if (msg.type === MSG.GATHERING_CANCEL) {
      if (!joinedPlayer) return;
      gatheringManager.cancelGathering(joinedPlayer, 'cancelled');
      return;
    }

    if (msg.type === MSG.CRAFT_REQUEST) {
      if (!joinedPlayer) return;
      handleCraftRequest(joinedPlayer, msg);
      return;
    }

    if (msg.type === MSG.LOOT_OPEN) {
      if (!joinedPlayer) return;
      handleLootOpen(joinedPlayer, msg);
      return;
    }
    if (msg.type === MSG.LOOT_TAKE) {
      if (!joinedPlayer) return;
      handleLootTake(joinedPlayer, msg);
      return;
    }
    if (msg.type === MSG.LOOT_TAKE_ALL) {
      if (!joinedPlayer) return;
      handleLootTakeAll(joinedPlayer, msg);
      return;
    }

    if (msg.type === MSG.QUEST_ACCEPT) {
      if (!joinedPlayer) return;
      const res = handleQuestAccept(joinedPlayer, msg.questId, worldData);
      if (!res.ok) {
        sendQuestEvent(joinedPlayer, { kind: 'error', message: res.error });
        return;
      }
      sendQuestState(joinedPlayer);
      sendQuestEvent(joinedPlayer, {
        kind: 'accepted',
        questId: res.quest.id,
        questName: res.quest.name,
        message: `Quest accepted: ${res.quest.name}`,
      });
      return;
    }

    if (msg.type === MSG.QUEST_COMPLETE) {
      if (!joinedPlayer) return;
      const res = handleQuestComplete(joinedPlayer, msg.questId, worldData);
      if (!res.ok) {
        sendQuestEvent(joinedPlayer, { kind: 'error', message: res.error });
        return;
      }
      sendQuestState(joinedPlayer);
      sendInventoryState(joinedPlayer);
      sendQuestEvent(joinedPlayer, {
        kind: 'completed',
        questId: res.quest.id,
        questName: res.quest.name,
        xp: res.reward.xpGain,
        gold: res.reward.goldGain,
        message: `Quest completed: ${res.quest.name} (+${res.reward.xpGain} XP, +${res.reward.goldGain} Gold)`,
      });
      if (res.reward.leveledUp) {
        sendTalentState(joinedPlayer);
        const resSpec = getResourceSpec(joinedPlayer.classId);
        const gainStr = resSpec.scalesWithLevel ? `+14 HP, +8 ${resSpec.short}` : '+14 HP';
        sendQuestEvent(joinedPlayer, {
          kind: 'level_up',
          level: res.reward.newLevel,
          message: `Level Up! You reached Level ${res.reward.newLevel} (${gainStr}, +1 Class & +1 Spec talent pt).`,
        });
      }
      return;
    }

    if (msg.type === MSG.QUEST_ABANDON) {
      if (!joinedPlayer) return;
      const res = handleQuestAbandon(joinedPlayer, msg.questId);
      if (!res.ok) {
        sendQuestEvent(joinedPlayer, { kind: 'error', message: res.error });
        return;
      }
      sendQuestState(joinedPlayer);
      sendQuestEvent(joinedPlayer, {
        kind: 'abandoned',
        questId: res.quest.id,
        questName: res.quest.name,
        message: `Quest abandoned: ${res.quest.name}`,
      });
    }
  });

  const cleanup = () => {
    if (!joinedPlayer) return;
    const { id, name } = joinedPlayer;
    try { fishingManager.onPlayerDisconnect(id); } catch(e){}
    try { gatheringManager.onPlayerDisconnect(id); } catch(e){}
    joinedPlayer = null;
    if (players.delete(id)) {
      for (const m of monsters.values()) {
        if (m.targetPlayerId === id) m.targetPlayerId = null;
      }
      broadcastJson({ type: MSG.PLAYER_LEAVE, id });
      console.log(`[leave] #${id} "${name}" (${players.size} online)`);
    }
  };

  ws.on('close', cleanup);
  ws.on('error', cleanup);
});

/**
 * Fixed 20 Hz authoritative simulation loop.
 */
function tick() {
  serverTick++;
  // Fishing bite timers (even with no players, but need players.size check after)
  try { fishingManager.tick(Date.now()); } catch(e){}
  try { gatheringManager.tick(Date.now()); } catch(e){}
  if (players.size === 0) return;

  const now = Date.now();
  const effCtx = createEffectContext(now);
  const snapshotPlayers = [];

  for (const player of players.values()) {
    // Handle death & automatic respawn at the team's NEAREST camp
    if (player.dead) {
      player.respawnTimer -= TICK_DT;
      if (player.respawnTimer <= 0) {
        const spawn = pickNearestRespawnPosition(player.team, player.state.x, player.state.z);
        const rSpec = getResourceSpec(player.classId);
        player.dead = false;
        player.respawnTimer = 0;
        player.respawnCampName = spawn.campName;
        player.hp = player.maxHp;
        player.mp = rSpec.startsFull ? player.maxMp : 0;
        player.lastCombatAt = 0;
        player.gcdEndsAt = 0;
        player.activeCast = null;
        clearAllEffects(player);
        player.state.x = spawn.x;
        player.state.y = 0;
        player.state.z = spawn.z;
        player.state.vx = 0;
        player.state.vy = 0;
        player.state.vz = 0;
        player.state.yaw = spawn.yaw;
        clearFlightState(player.state);
        player.inputQueue.length = 0;
        player.lastInput.flightMode = undefined;
      }
    } else {
      tickEntityEffects(player, TICK_DT, effCtx);

      // Passive HP regen & role-specific resource regeneration / decay
      if (!player.dead) {
        const outOfCombat = now - player.lastCombatAt >= PLAYER.COMBAT_REGEN_DELAY * 1000;
        if (outOfCombat && player.hp < player.maxHp) {
          player.hp = Math.min(player.maxHp, player.hp + PLAYER.HP_REGEN_OOC * TICK_DT);
        }
        const resSpec = getResourceSpec(player.classId);
        let resRate = outOfCombat ? resSpec.regenOoc : resSpec.regenInCombat;
        if (resRate > 0 && player.talentMods?.resourceRegenPct) {
          resRate *= 1 + player.talentMods.resourceRegenPct / 100;
        }
        if (resRate !== 0) {
          player.mp = Math.max(0, Math.min(player.maxMp, player.mp + resRate * TICK_DT));
        }
      }
    }

    const isBusyGatherOrFish = (() => { try { return fishingManager.isFishing(player.id) || gatheringManager.isGathering(player.id); } catch(e){ return false; }})();
    let input;
    if (player.inputQueue.length > 0) {
      if (player.inputQueue.length > 1) {
        const latest = player.inputQueue[player.inputQueue.length - 1];
        if (latest.seq > player.lastProcessedSeq) player.lastProcessedSeq = latest.seq;
        input = latest;
        player.lastInput = { ...latest, jump: false, flightMode: undefined };
        player.inputQueue.length = 0;
      } else {
        input = player.inputQueue.shift();
        player.lastInput = { ...input, jump: false, flightMode: undefined };
        if (input.seq > player.lastProcessedSeq) player.lastProcessedSeq = input.seq;
      }
    } else {
      if (now - player.lastActiveAt > 500) {
        player.lastInput.forward = 0;
        player.lastInput.right = 0;
        player.lastInput.turn = 0;
        player.lastInput.descend = false;
      }
      player.lastInput.flightMode = undefined;
      input = player.lastInput;
    }

    // Block movement while fishing or gathering (F/E to cancel instead)
    // Also zero lastInput so idle replay after gather/fish doesn't replay stale movement (fixes "moving on own" after harvest)
    if (isBusyGatherOrFish) {
      input.forward = 0; input.right = 0; input.turn = 0; input.jump = false; input.descend = false; input.flightMode = undefined;
      player.lastInput.forward = 0; player.lastInput.right = 0; player.lastInput.turn = 0; player.lastInput.descend = false; player.lastInput.jump = false; player.lastInput.flightMode = undefined;
    }
    const movable = canEntityMove(player) && !(() => { try { return fishingManager.isFishing(player.id) || gatheringManager.isGathering(player.id); } catch(e){ return false; }})();
    stepPlayerMovement(player.state, input, TICK_DT, worldData, {
      canMove: movable,
      canTurn: !player.dead && !isStunned(player) && !(() => { try { return fishingManager.isFishing(player.id) || gatheringManager.isGathering(player.id); } catch(e){ return false; }})(),
      canFly: !player.dead && movable && !player.activeCast,
      speedMultiplier: getMoveSpeedMultiplier(player),
    });

    // Advance active player cast bar: moving, jumping, or getting stunned cancels it!
    if (player.activeCast) {
      const horizSpeed = Math.hypot(player.state.vx, player.state.vz);
      if (player.dead) {
        cancelEntityCast(player, 'died');
      } else if (isStunned(player)) {
        cancelEntityCast(player, 'stunned');
      } else if (horizSpeed > COMBAT.CAST_MOVE_CANCEL_SPEED || player.state.y > 0.08) {
        cancelEntityCast(player, 'moved');
      } else if (now >= player.activeCast.endsAt) {
        const cast = player.activeCast;
        player.activeCast = null;
        const ability = ABILITIES[cast.abilityId];
        if (ability) {
          const activeProc = cast.procId
            ? findActiveProcForAbility(player, ability.id)
            : null;
          const cost = getEffectiveAbilityCost(ability, player.talentMods, activeProc);
          const tCheck = validateAbilityTarget(player, ability, cast.targetId, 1.8);
          if (!tCheck.ok) {
            sendJson(player.ws, {
              type: MSG.ABILITY_ERROR,
              abilityId: ability.id,
              message: tCheck.error,
            });
          } else if (player.mp + 0.001 < cost) {
            sendJson(player.ws, {
              type: MSG.ABILITY_ERROR,
              abilityId: ability.id,
              message: `Not enough ${getResourceSpec(player.classId).name}.`,
            });
          } else {
            // GCD was already started on cast_start
            commitAbilityCast(player, ability, tCheck.target, activeProc, now, { triggerGcd: false });
          }
        }
      }
    }

    const entry = {
      id: player.id,
      x: round3(player.state.x),
      y: round3(player.state.y),
      z: round3(player.state.z),
      vx: round3(player.state.vx),
      vy: round3(player.state.vy),
      vz: round3(player.state.vz),
      yaw: round3(player.state.yaw),
      seq: player.lastProcessedSeq,
      hp: Math.round(player.hp),
      maxHp: player.maxHp,
      mp: Math.round(player.mp),
      maxMp: player.maxMp,
      dead: player.dead ? 1 : 0,
    };
    // Attach gathering indicator for shake (so clients know who is gathering)
    try {
      const g = gatheringManager.playerGathering.get(player.id);
      if (g) {
        entry.gathering = 1;
        entry.gatherNode = g.nodeId;
      }
    } catch(e) {}
    try {
      const f = fishingManager.playerFishing.get(player.id);
      if (f) entry.fishing = 1;
    } catch(e) {}

    if (player.state.flightMode > 0) {
      entry.fl = player.state.flightMode;
      entry.fp = round2(player.state.flightPitch || 0);
      entry.as = round1(player.state.airSpeed || 0);
      if (player.state.boostCd > 0.02) entry.bc = round1(player.state.boostCd);
    }
    if (player.dead) {
      entry.respawnIn = round1(Math.max(0, player.respawnTimer));
      entry.respawnCamp = player.respawnCampName || 'camp';
    }
    const serializedFx = serializeEffects(player);
    if (serializedFx) entry.fx = serializedFx;
    const serializedCast = serializeActiveCast(player, now);
    if (serializedCast) entry.cast = serializedCast;
    // Debug: send server move state so client can log mismatches (canMove/speedMult/busy)
    try {
      const dbgMovable = canEntityMove(player) && !(() => { try { return fishingManager.isFishing(player.id) || gatheringManager.isGathering(player.id); } catch(e){ return false; }})();
      entry.dbgCanMove = dbgMovable ? 1 : 0;
      entry.dbgSpeed = Math.round(getMoveSpeedMultiplier(player)*100)/100;
      entry.dbgQ = player.inputQueue.length;
      entry.dbgLastIn = player.lastInput ? `${player.lastInput.forward},${player.lastInput.turn}` : '';
    } catch(e){}
    snapshotPlayers.push(entry);
  }

  // Advance corpse expiry (60s) — despawn triggers monster respawn queue
  try { tickCorpses(now); } catch(e){}

  // Advance monsters inside the same fixed 20 Hz tick loop
  tickMonsters(TICK_DT, now, effCtx);

  const snapshotMonsters = [];
  for (const m of monsters.values()) {
    const entry = {
      id: m.id,
      x: round3(m.x),
      z: round3(m.z),
      yaw: round3(m.yaw),
      hp: Math.round(m.hp),
      maxHp: m.maxHp,
      dead: m.dead ? 1 : 0,
      st: m.aiState,
    };
    const serializedFx = serializeEffects(m);
    if (serializedFx) entry.fx = serializedFx;
    const serializedCast = serializeActiveCast(m, now);
    if (serializedCast) entry.cast = serializedCast;
    snapshotMonsters.push(entry);
  }

  // Gathering nodes: throttle to 1/sec (was every tick = 1494*20 = huge 1.5MB/s causing input lag/pend overflow)
  let gatheringNodesSnapshot = null;
  if (serverTick % 20 === 0) {
    try { gatheringNodesSnapshot = gatheringManager.getNodesForSnapshot(); } catch(e){}
  }
  // Include corpses in snapshot if any exist (client drives tipped mesh + sparkle)
  let corpsesSnapshot = null;
  try { corpsesSnapshot = serializeCorpsesSnapshot(now); } catch(e){}
  broadcastJson({
    type: MSG.SNAPSHOT,
    tick: serverTick,
    t: now,
    players: snapshotPlayers,
    monsters: snapshotMonsters,
    ...(gatheringNodesSnapshot ? { gatheringNodes: gatheringNodesSnapshot } : {}),
    ...(corpsesSnapshot && corpsesSnapshot.length ? { corpses: corpsesSnapshot } : {}),
  });
}

let nextTickAt = Date.now() + TICK_MS;
let tickTimer = null;

function scheduleTick() {
  const now = Date.now();
  if (now - nextTickAt > TICK_MS * 5) {
    nextTickAt = now;
  }
  tick();
  nextTickAt += TICK_MS;
  const delay = Math.max(1, nextTickAt - Date.now());
  tickTimer = setTimeout(scheduleTick, delay);
}

const heartbeatTimer = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);

httpServer.listen(PORT, HOST, () => {
  console.log(`[server] Verdant Realms listening on http://${HOST}:${PORT} (ws path: ${WS_PATH}, ${TICK_RATE} Hz)`);
  console.log(
    `[server] Validated ${worldData.squares.length} map squares (${worldData.squares.map((s) => `${s.name} [${s.col},${s.row}]`).join(', ')})`,
  );
  console.log(
    `[server] Loaded ${worldData.colliders.length} colliders, ${monsters.size} monsters across ${worldData.monsterGroups.length} groups, ${worldData.npcs.length} camp leaders, ${ALL_QUESTS.length} quests, ${Object.keys(ITEMS).length} items & ${Object.keys(MONSTER_DROP_TABLES).length} drop tables`,
  );
  nextTickAt = Date.now() + TICK_MS;
  tickTimer = setTimeout(scheduleTick, TICK_MS);
});

function shutdown() {
  console.log('\n[server] Shutting down...');
  if (tickTimer) clearTimeout(tickTimer);
  clearInterval(heartbeatTimer);
  for (const ws of wss.clients) {
    ws.close(1001, 'Server shutting down');
  }
  wss.close(() => {
    httpServer.close(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
