/**
 * Shared Quest Registry, Query Helpers & Startup Validator
 *
 * Adding a new leader's quest chain (or individual quests) later only requires:
 *   1. Creating a data file in `shared/quests/<leader>.js`
 *   2. Importing and spreading it into `ALL_QUESTS` below
 *
 * No other client or server code changes are needed.
 */

import { MONSTER_TYPES, QUEST_OBJECTIVE_TYPES } from '../constants.js';
import marenHoltQuests from './maren-holt.js';
import brinFennickQuests from './brin-fennick.js';
import mireFisherQuests from './mire-fisher.js';

export const ALL_QUESTS = [
  ...marenHoltQuests,
  ...brinFennickQuests,
  ...mireFisherQuests,
];

export const QUESTS_BY_ID = new Map(ALL_QUESTS.map((q) => [q.id, q]));

export function getQuestById(questId) {
  return typeof questId === 'string' ? QUESTS_BY_ID.get(questId) || null : null;
}

export function getTurnInNpcId(quest) {
  return quest?.turnIn || quest?.giver || null;
}

export function isMessageQuest(quest) {
  return Boolean(
    quest &&
      Array.isArray(quest.objectives) &&
      quest.objectives.length === 0 &&
      quest.turnIn &&
      quest.turnIn !== quest.giver,
  );
}

/** True when every objective's progress meets/exceeds its target count (always true for message quests). */
export function isQuestReadyToTurnIn(quest, progressArray = []) {
  if (!quest || !Array.isArray(quest.objectives)) return false;
  for (let i = 0; i < quest.objectives.length; i++) {
    const cur = Number(progressArray[i]) || 0;
    if (cur < quest.objectives[i].count) return false;
  }
  return true;
}

/**
 * Determine which quests are turn-in ready, newly available, or in progress
 * for a given NPC from the player's own quest state (`{ active, completed }`).
 */
export function inspectNpcQuests(npc, playerTeam, questState, quests = ALL_QUESTS) {
  if (!npc || npc.team !== playerTeam) {
    return { turnIns: [], available: [], inProgress: [], marker: 'none' };
  }

  const completedSet = new Set(questState?.completed || []);
  const activeMap = new Map((questState?.active || []).map((a) => [a.id, a]));

  const turnIns = [];
  const available = [];
  const inProgress = [];

  for (const q of quests) {
    const turnInId = getTurnInNpcId(q);
    const activeEntry = activeMap.get(q.id);

    if (activeEntry) {
      const ready = isQuestReadyToTurnIn(q, activeEntry.progress);
      if (ready && turnInId === npc.id) {
        turnIns.push({ quest: q, progress: activeEntry.progress });
      } else if (q.giver === npc.id || turnInId === npc.id) {
        inProgress.push({ quest: q, progress: activeEntry.progress, ready });
      }
      continue;
    }

    if (completedSet.has(q.id)) continue;
    if (q.giver !== npc.id) continue;
    if (q.requires && !completedSet.has(q.requires)) continue;

    available.push({ quest: q });
  }

  // Green (turn-in ready) takes priority over gold (new quest available)
  const marker = turnIns.length > 0 ? 'complete' : available.length > 0 ? 'available' : 'none';
  return { turnIns, available, inProgress, marker };
}

/**
 * Validate all quest definitions against the compiled world's NPCs & monster catalog.
 * Checks for missing leaders, wrong-team turn-ins, unknown monster types, bad objectives,
 * missing prerequisites, and prerequisite chain loops (cycles).
 */
export function validateQuests(quests = ALL_QUESTS, worldData) {
  const errors = [];
  if (!Array.isArray(quests)) {
    return { ok: false, errors: ['Quest registry must be an array.'] };
  }

  const npcMap = worldData?.npcsById || new Map();
  const seenIds = new Map();

  for (let i = 0; i < quests.length; i++) {
    const q = quests[i];
    const tag = q && typeof q.id === 'string' && q.id.trim() ? `quest "${q.id}"` : `quest #${i}`;

    if (!q || typeof q !== 'object') {
      errors.push(`${tag}: must be an object.`);
      continue;
    }
    if (typeof q.id !== 'string' || !q.id.trim()) {
      errors.push(`${tag}: missing non-empty string "id".`);
    } else if (seenIds.has(q.id)) {
      errors.push(`Duplicate quest id "${q.id}" (already defined at index ${seenIds.get(q.id)}).`);
    } else {
      seenIds.set(q.id, q);
    }

    if (typeof q.name !== 'string' || !q.name.trim()) {
      errors.push(`${tag}: missing non-empty "name".`);
    }

    const giverNpc = npcMap.get(q.giver);
    if (!giverNpc) {
      errors.push(`${tag}: giver NPC "${q.giver}" does not exist in any map square.`);
    }

    const turnInId = getTurnInNpcId(q);
    const turnInNpc = npcMap.get(turnInId);
    if (!turnInNpc) {
      errors.push(`${tag}: turnIn NPC "${turnInId}" does not exist in any map square.`);
    } else if (giverNpc && turnInNpc.team !== giverNpc.team) {
      errors.push(
        `${tag}: turnIn NPC "${turnInId}" (${turnInNpc.team}) is on a different team than giver "${q.giver}" (${giverNpc.team}).`,
      );
    }

    if (!Array.isArray(q.objectives)) {
      errors.push(`${tag}: "objectives" must be an array (use [] for message quests).`);
    } else if (q.objectives.length === 0) {
      if (!q.turnIn || q.turnIn === q.giver) {
        errors.push(`${tag}: has no objectives, so it must specify a different "turnIn" NPC (message quest).`);
      }
    } else {
      q.objectives.forEach((obj, oi) => {
        if (!obj || typeof obj !== 'object') {
          errors.push(`${tag}: objectives[${oi}] must be an object.`);
          return;
        }
        if (!QUEST_OBJECTIVE_TYPES.includes(obj.type)) {
          errors.push(`${tag}: objectives[${oi}] has unsupported type "${obj.type}".`);
          return;
        }
        if (obj.type === 'defeat_monster') {
          if (!Object.hasOwn(MONSTER_TYPES, obj.monsterType)) {
            errors.push(`${tag}: objectives[${oi}] names unknown monsterType "${obj.monsterType}".`);
          }
          if (!Number.isInteger(obj.count) || obj.count <= 0) {
            errors.push(`${tag}: objectives[${oi}] must have a positive integer "count".`);
          }
        }
      });
    }

    if (!q.rewards || typeof q.rewards !== 'object') {
      errors.push(`${tag}: missing "rewards" object ({ xp, gold }).`);
    } else {
      if (!Number.isFinite(q.rewards.xp) || q.rewards.xp < 0) {
        errors.push(`${tag}: rewards.xp must be a non-negative number.`);
      }
      if (!Number.isFinite(q.rewards.gold) || q.rewards.gold < 0) {
        errors.push(`${tag}: rewards.gold must be a non-negative number.`);
      }
    }

    if (!q.text || typeof q.text !== 'object') {
      errors.push(`${tag}: missing "text" object ({ offer, reminder, complete }).`);
    } else {
      for (const field of ['offer', 'reminder', 'complete']) {
        if (typeof q.text[field] !== 'string' || !q.text[field].trim()) {
          errors.push(`${tag}: text.${field} must be a non-empty string.`);
        }
      }
    }
  }

  // Validate `requires` links exist
  for (const q of seenIds.values()) {
    if (q.requires !== null && q.requires !== undefined) {
      if (typeof q.requires !== 'string' || !seenIds.has(q.requires)) {
        errors.push(`quest "${q.id}": requires unknown quest "${q.requires}".`);
      } else if (q.requires === q.id) {
        errors.push(`quest "${q.id}": prerequisite loop — quest requires itself.`);
      }
    }
  }

  // Detect any cycle / loop in the `requires` prerequisite graph (3-color DFS)
  const state = new Map(); // 0=unvisited, 1=visiting, 2=done
  for (const id of seenIds.keys()) {
    if (state.get(id) === 2) continue;
    const trail = [];
    let cur = id;
    while (cur && seenIds.has(cur)) {
      const st = state.get(cur) || 0;
      if (st === 1) {
        const startIdx = trail.indexOf(cur);
        const loopIds = [...trail.slice(startIdx), cur];
        errors.push(`Quest prerequisite chain loops: ${loopIds.join(' -> ')}.`);
        break;
      }
      if (st === 2) break;
      state.set(cur, 1);
      trail.push(cur);
      cur = seenIds.get(cur).requires || null;
    }
    for (const visitedId of trail) state.set(visitedId, 2);
  }

  return { ok: errors.length === 0, errors };
}
