/**
 * Authoritative Server-Side Quest & Lightweight Progression Engine (XP / Level / Gold)
 *
 * Design notes:
 * - Lives purely in memory per player connection until persistence is added later.
 * - Strictly enforces team ownership, NPC proximity, prerequisites, active/completed
 *   uniqueness, and objective completion before accepting or turning in any quest.
 * - Extensible objective handler table (`OBJECTIVE_HANDLERS`) makes adding future
 *   objective types (e.g. `collect_item`, `visit_zone`) straightforward without rewriting flow.
 * - Quest state is serialized privately per player (`MSG.QUEST_STATE`) and sent ONLY
 *   to that player on join and when something changes — never inside world snapshots.
 */

import {
  MONSTER_TYPES,
  PLAYER,
  computePlayerStats,
  getResourceSpec,
  xpForLevel,
} from '../shared/constants.js';
import { applyTalentStatsToBase } from '../shared/talents.js';
import {
  getQuestById,
  getTurnInNpcId,
  isQuestReadyToTurnIn,
} from '../shared/quests/index.js';

/**
 * Map of objective `type` -> delta function(objective, event) => number.
 * Add future objective types here (e.g. `collect_item`).
 */
const OBJECTIVE_HANDLERS = {
  defeat_monster(obj, event) {
    if (event.type !== 'defeat_monster') return 0;
    if (obj.monsterType !== event.monsterType) return 0;
    return Number.isInteger(event.amount) && event.amount > 0 ? event.amount : 1;
  },
};

export function createPlayerQuestState() {
  return {
    active: new Map(), // questId -> { id, progress: number[] }
    completed: new Set(), // Set<questId>
  };
}

export function serializeQuestState(player) {
  const active = [];
  for (const entry of player.quests.active.values()) {
    active.push({
      id: entry.id,
      progress: [...entry.progress],
    });
  }
  return {
    active,
    completed: Array.from(player.quests.completed),
    level: player.level,
    xp: player.xp,
    xpToNext: xpForLevel(player.level),
    gold: player.gold,
  };
}

/**
 * Award XP and gold to a player, handling multi-level gains and stat growth.
 * Leveling up refills HP and MP to the new maximums (if alive).
 */
export function grantRewards(player, xpGain = 0, goldGain = 0) {
  const cleanXp = Math.max(0, Math.round(xpGain));
  const cleanGold = Math.max(0, Math.round(goldGain));

  player.xp += cleanXp;
  player.gold += cleanGold;

  const startLevel = player.level;
  while (player.xp >= xpForLevel(player.level)) {
    player.xp -= xpForLevel(player.level);
    player.level += 1;
  }

  const leveledUp = player.level > startLevel;
  if (leveledUp) {
    const raceId = player.appearance?.race || player.race;
    const baseStats = computePlayerStats(player.classId, raceId, player.level);
    const nextStats = applyTalentStatsToBase(baseStats, player.talentMods);
    const eqHp = player.equipStats?.maxHealth || 0;
    const eqMp = player.equipStats?.maxMana || 0;
    player.maxHp = nextStats.maxHp + eqHp;
    player.maxMp = nextStats.maxMp + eqMp;
    player.baseDamageTakenMult = nextStats.damageTakenMult;
    if (!player.dead) {
      player.hp = player.maxHp;
      player.mp = player.maxMp;
    }
  }

  return {
    xpGain: cleanXp,
    goldGain: cleanGold,
    leveledUp,
    newLevel: player.level,
  };
}

function isWithinNpcRange(player, npc) {
  if (!player || !npc) return false;
  const px = player.state ? player.state.x : player.x;
  const pz = player.state ? player.state.z : player.z;
  return Math.hypot(px - npc.worldX, pz - npc.worldZ) <= PLAYER.NPC_INTERACT_RANGE;
}

export function handleQuestAccept(player, questId, worldData) {
  if (player.dead) {
    return { ok: false, error: 'You cannot accept quests while defeated.' };
  }
  const quest = getQuestById(questId);
  if (!quest) {
    return { ok: false, error: 'Unknown quest.' };
  }
  const giver = worldData.npcsById.get(quest.giver);
  if (!giver) {
    return { ok: false, error: 'Quest leader not found.' };
  }
  if (giver.team !== player.team) {
    return { ok: false, error: `${giver.displayName} will not speak with your team.` };
  }
  if (!isWithinNpcRange(player, giver)) {
    return { ok: false, error: 'Move closer' };
  }
  if (player.quests.completed.has(quest.id)) {
    return { ok: false, error: 'You have already completed that quest.' };
  }
  if (player.quests.active.has(quest.id)) {
    return { ok: false, error: 'You already have that quest.' };
  }
  if (quest.requires && !player.quests.completed.has(quest.requires)) {
    return { ok: false, error: 'You must finish the earlier quest first.' };
  }

  player.quests.active.set(quest.id, {
    id: quest.id,
    progress: quest.objectives.map(() => 0),
  });

  return { ok: true, quest, giver };
}

export function handleQuestComplete(player, questId, worldData) {
  if (player.dead) {
    return { ok: false, error: 'You cannot complete quests while defeated.' };
  }
  const quest = getQuestById(questId);
  if (!quest) {
    return { ok: false, error: 'Unknown quest.' };
  }
  const entry = player.quests.active.get(quest.id);
  if (!entry) {
    return { ok: false, error: 'That quest is not active.' };
  }
  const turnInId = getTurnInNpcId(quest);
  const turnInNpc = worldData.npcsById.get(turnInId);
  if (!turnInNpc) {
    return { ok: false, error: 'Turn-in leader not found.' };
  }
  if (turnInNpc.team !== player.team) {
    return { ok: false, error: `${turnInNpc.displayName} will not accept quests from your team.` };
  }
  if (!isWithinNpcRange(player, turnInNpc)) {
    return { ok: false, error: 'Move closer' };
  }
  if (!isQuestReadyToTurnIn(quest, entry.progress)) {
    return { ok: false, error: 'Quest objectives are not finished yet.' };
  }

  player.quests.active.delete(quest.id);
  player.quests.completed.add(quest.id);

  const reward = grantRewards(player, quest.rewards.xp, quest.rewards.gold);
  return { ok: true, quest, turnInNpc, reward };
}

export function handleQuestAbandon(player, questId) {
  const quest = getQuestById(questId);
  if (!quest || !player.quests.active.has(quest.id)) {
    return { ok: false, error: 'That quest is not active.' };
  }
  player.quests.active.delete(quest.id);
  return { ok: true, quest };
}

/**
 * Apply an arbitrary gameplay event across all of a player's active quests.
 * Returns an array of objective progress updates that changed state.
 */
export function recordObjectiveEvent(player, event) {
  const updates = [];
  if (!player?.quests?.active || player.quests.active.size === 0) return updates;

  for (const entry of player.quests.active.values()) {
    const quest = getQuestById(entry.id);
    if (!quest || !Array.isArray(quest.objectives) || quest.objectives.length === 0) continue;

    const wasReady = isQuestReadyToTurnIn(quest, entry.progress);
    let touched = false;

    for (let i = 0; i < quest.objectives.length; i++) {
      const obj = quest.objectives[i];
      const cur = entry.progress[i] || 0;
      if (cur >= obj.count) continue;

      const handler = OBJECTIVE_HANDLERS[obj.type];
      if (!handler) continue;

      const delta = handler(obj, event);
      if (delta <= 0) continue;

      const next = Math.min(obj.count, cur + delta);
      entry.progress[i] = next;
      touched = true;

      updates.push({
        quest,
        objIndex: i,
        label: obj.label || obj.monsterType,
        current: next,
        count: obj.count,
        objectiveJustFinished: next >= obj.count && cur < obj.count,
        questJustReady: false,
      });
    }

    if (touched && !wasReady && isQuestReadyToTurnIn(quest, entry.progress)) {
      const lastUpdate = updates[updates.length - 1];
      if (lastUpdate) lastUpdate.questJustReady = true;
    }
  }

  return updates;
}

/**
 * Grant shared kill rewards (XP, gold, and `defeat_monster` quest credit)
 * to EVERY player who damaged the defeated monster (not just the last hit).
 * Pass `{ killerIdForDropGold }` when the killing blow's gold is rolled from
 * `MONSTER_DROP_TABLES` instead of the flat `tpl.goldReward`.
 */
export function creditMonsterDefeat(
  monster,
  playersMap,
  worldData,
  onPlayerUpdate,
  options = {},
) {
  const tpl = MONSTER_TYPES[monster.type];
  if (!tpl || !monster.damagedBy || monster.damagedBy.size === 0) return;

  const xpReward = tpl.xpReward || 0;
  const goldReward = tpl.goldReward || 0;
  const killerDropId = options.killerIdForDropGold ?? null;

  for (const attackerId of monster.damagedBy) {
    const player = playersMap.get(attackerId);
    if (!player) continue;

    const grantedGold = killerDropId !== null && attackerId === killerDropId ? 0 : goldReward;
    const reward = grantRewards(player, xpReward, grantedGold);
    const updates = recordObjectiveEvent(player, {
      type: 'defeat_monster',
      monsterType: monster.type,
      amount: 1,
    });

    const events = [];
    for (const u of updates) {
      if (u.questJustReady) {
        const turnInNpc = worldData.npcsById.get(getTurnInNpcId(u.quest));
        const who = turnInNpc ? turnInNpc.displayName : 'the camp leader';
        events.push({
          kind: 'ready',
          questId: u.quest.id,
          questName: u.quest.name,
          message: `Quest ready: ${u.quest.name} — return to ${who}!`,
        });
      } else if (u.objectiveJustFinished) {
        events.push({
          kind: 'objective_complete',
          questId: u.quest.id,
          questName: u.quest.name,
          message: `Objective complete: ${u.label} (${u.current}/${u.count})`,
        });
      }
    }

    if (reward.leveledUp) {
      const res = getResourceSpec(player.classId);
      const gainStr = res.scalesWithLevel ? `+14 HP, +8 ${res.short}` : '+14 HP';
      events.push({
        kind: 'level_up',
        level: reward.newLevel,
        message: `Level Up! You reached Level ${reward.newLevel} (${gainStr}, +1 Class & +1 Spec talent pt).`,
      });
    }

    if (onPlayerUpdate) {
      onPlayerUpdate(player, { reward, updates, events });
    }
  }
}
