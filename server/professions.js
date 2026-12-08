/**
 * Server-side Profession helpers
 * Handles XP gain, level ups, and serialization for 4 professions (timbering, mining, fishing, crafting)
 */
import { PROFESSION_IDS, PROFESSIONS, professionXpForLevel, PROFESSION_MAX_LEVEL } from '../shared/constants.js';

export function createDefaultProfessions() {
  const out = {};
  for (const id of PROFESSION_IDS) {
    out[id] = { level: 1, xp: 0, xpToNext: professionXpForLevel(1) };
  }
  return out;
}

export function cloneProfessions(src) {
  const out = {};
  for (const id of PROFESSION_IDS) {
    const s = src?.[id];
    out[id] = s ? { level: s.level, xp: s.xp, xpToNext: s.xpToNext } : { level: 1, xp: 0, xpToNext: professionXpForLevel(1) };
  }
  return out;
}

export function addProfessionXp(player, profId, amount) {
  if (!player || !player.professions || !PROFESSIONS[profId]) return { leveled: false, levelsGained: 0 };
  if (!Number.isFinite(amount) || amount <= 0) return { leveled: false, levelsGained: 0 };
  const prof = player.professions[profId];
  prof.xp += Math.floor(amount);
  let leveled = false;
  let gained = 0;
  const events = [];
  while (prof.level < PROFESSION_MAX_LEVEL) {
    const need = professionXpForLevel(prof.level);
    if (prof.xp < need) break;
    prof.xp -= need;
    prof.level++;
    leveled = true;
    gained++;
    events.push({ kind: 'profession_level_up', profession: profId, level: prof.level, name: PROFESSIONS[profId].name });
  }
  if (prof.level >= PROFESSION_MAX_LEVEL) {
    prof.xp = 0;
    prof.xpToNext = 0;
  } else {
    prof.xpToNext = professionXpForLevel(prof.level) - prof.xp;
  }
  return { leveled, levelsGained: gained, newLevel: prof.level, events };
}

export function serializeProfessionState(player) {
  if (!player || !player.professions) return { professions: createDefaultProfessions() };
  const out = {};
  for (const id of PROFESSION_IDS) {
    const p = player.professions[id];
    out[id] = { level: p.level, xp: p.xp, xpToNext: p.xpToNext, maxLevel: PROFESSION_MAX_LEVEL, xpForNext: professionXpForLevel(p.level) };
  }
  return { professions: out };
}

export function canGatherWithLevel(player, professionId, levelReq) {
  if (!player || !player.professions) return false;
  const p = player.professions[professionId];
  if (!p) return false;
  return p.level >= levelReq;
}
