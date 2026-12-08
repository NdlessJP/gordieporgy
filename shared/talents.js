/**
 * Shared Dual-Pane Talent Tree Engine (Server + Client)
 *
 * Pure, deterministic helpers for:
 * - Level + starter/test bonus point budgets (`TALENT_TEST_BONUS_POINTS`)
 * - 10-row layout & dashed horizontal tier gates (`8 Required`, `18 Required`)
 * - Dependency & safe-refund graph checks (prevents orphaned nodes & broken gates)
 * - Authoritative validation & sanitization (`validateTreeAllocation`, `sanitizeTalentState`)
 * - Aggregating active ranks + choice picks into flat combat multipliers & per-ability mods
 * - Effective stat / cost / cooldown / cast-time / range calculations shared by combat & tooltips
 * - Startup integrity validator (`validateTalentTrees`) incl. Templar ↔ Reaver mirroring check
 */

import { ABILITIES, CLASSES, CLASS_IDS, COMBAT, getClassSpec } from './constants.js';
import {
  TALENT_TREES,
  TEMPLAR_TO_REAVER_ABILITY,
  VALID_TALENT_ICONS,
} from './talent-trees.js';

export { TALENT_TREES, VALID_TALENT_ICONS };

export const TALENT_GRID = {
  ROWS: 10,
  COLS: 9, // columns range [0 .. 8]
};

/**
 * Horizontal dashed tier gates matching our dual-pane layout.
 * `beforeRow: 4` requires `8` points in rows 0..3.
 * `beforeRow: 7` requires `18` points in rows 0..6.
 */
export const TIER_GATES = [
  { id: 'gate_1', beforeRow: 4, required: 8, label: '8 Required' },
  { id: 'gate_2', beforeRow: 7, required: 18, label: '18 Required' },
];

/**
 * Bonus starter/test points granted immediately on top of 1 point per character level.
 * At Level 1: 24 + 1 = 25 Class & 25 Spec points (enough to unlock both gates & capstones).
 * At Level 6: 24 + 6 = 30 Class & 30 Spec points (max cap).
 * Set to `0` to switch cleanly to strict level-up-only progression.
 */
export const TALENT_TEST_BONUS_POINTS = 24;
export const MAX_CLASS_TALENT_POINTS = 30;
export const MAX_SPEC_TALENT_POINTS = 30;

export const BASE_CRIT_MULTIPLIER = 1.5;

export const GLOBAL_MOD_KEYS = [
  'maxHpFlat',
  'maxHpPct',
  'maxMpFlat',
  'maxMpPct',
  'damageDealtPct',
  'healingDonePct',
  'damageTakenPct',
  'hastePct',
  'moveSpeedPct',
  'critChancePct',
  'critMultBonus',
  'resourceRegenPct',
  'cooldownReductionPct',
  'costReductionPct',
  'procChanceBonus',
  'dotDamagePct',
  'hotHealingPct',
  'aoeDamagePct',
  'executeBonusPct',
  'rearBonusPct',
  'lifestealPct',
  'ccDurationPct',
];

export const ABILITY_MOD_KEYS = [
  'damagePct',
  'healPct',
  'cooldownFlat',
  'cooldownPct',
  'costFlat',
  'costPct',
  'rangeFlat',
  'radiusFlat',
  'castTimePct',
  'dotPct',
  'hotPct',
  'durationFlat',
  'resourceGainFlat',
  'procChanceBonus',
  'lifestealBonus',
  'maxTargetsFlat',
  'selfHealOnCast',
];

/** Compute authoritative Class & Spec point budget for `level`. */
export function getTalentPointBudget(level = 1) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const raw = TALENT_TEST_BONUS_POINTS + lv;
  return {
    level: lv,
    bonusPoints: TALENT_TEST_BONUS_POINTS,
    levelPoints: lv,
    classPoints: Math.min(MAX_CLASS_TALENT_POINTS, raw),
    specPoints: Math.min(MAX_SPEC_TALENT_POINTS, raw),
  };
}

export function getClassTalentBundle(classId) {
  const cls = getClassSpec(classId);
  return TALENT_TREES[cls.id] || TALENT_TREES.warrior;
}

export function getSpecTree(classId, specId) {
  const bundle = getClassTalentBundle(classId);
  if (typeof specId === 'string') {
    const hit = bundle.specs.find((s) => s.id === specId);
    if (hit) return hit;
  }
  return bundle.specs[0];
}

export function getDefaultSpecId(classId) {
  return getClassTalentBundle(classId).specs[0].id;
}

export function createEmptyTalentState(classId, specId = null) {
  const spec = getSpecTree(classId, specId);
  return {
    specId: spec.id,
    classRanks: {},
    classChoices: {},
    specRanks: {},
    specChoices: {},
  };
}

export function cloneTalentState(state) {
  return {
    specId: state.specId,
    classRanks: { ...(state.classRanks || {}) },
    classChoices: { ...(state.classChoices || {}) },
    specRanks: { ...(state.specRanks || {}) },
    specChoices: { ...(state.specChoices || {}) },
  };
}

export function areTalentStatesEqual(a, b) {
  if (!a || !b || a.specId !== b.specId) return false;
  const eqMap = (m1 = {}, m2 = {}) => {
    const k1 = Object.keys(m1).filter((k) => m1[k] !== undefined && m1[k] !== 0);
    const k2 = Object.keys(m2).filter((k) => m2[k] !== undefined && m2[k] !== 0);
    if (k1.length !== k2.length) return false;
    return k1.every((k) => m1[k] === m2[k]);
  };
  const eqChoices = (c1 = {}, c2 = {}, r1 = {}, r2 = {}) => {
    const active1 = Object.keys(r1).filter((k) => (r1[k] || 0) > 0);
    const active2 = Object.keys(r2).filter((k) => (r2[k] || 0) > 0);
    if (active1.length !== active2.length) return false;
    return active1.every((k) => (c1[k] ?? 0) === (c2[k] ?? 0));
  };
  return (
    eqMap(a.classRanks, b.classRanks) &&
    eqMap(a.specRanks, b.specRanks) &&
    eqChoices(a.classChoices, b.classChoices, a.classRanks, b.classRanks) &&
    eqChoices(a.specChoices, b.specChoices, a.specRanks, b.specRanks)
  );
}

/** Count invested points per tier section (upper: 0..3, mid: 4..6, lower: 7..9). */
export function getTierSpent(tree, ranks = {}) {
  let upper = 0;
  let mid = 0;
  let lower = 0;
  for (const node of tree.nodes) {
    const r = Number.isInteger(ranks[node.id]) ? ranks[node.id] : 0;
    if (r <= 0) continue;
    if (node.row < TIER_GATES[0].beforeRow) upper += r;
    else if (node.row < TIER_GATES[1].beforeRow) mid += r;
    else lower += r;
  }
  return { upper, mid, lower, upperAndMid: upper + mid, total: upper + mid + lower };
}

/** Count total maximum spendable ranks in a tree (or tier section). */
export function getTreeMaxRanks(tree) {
  let upper = 0;
  let mid = 0;
  let lower = 0;
  for (const node of tree.nodes) {
    if (node.row < TIER_GATES[0].beforeRow) upper += node.maxRank;
    else if (node.row < TIER_GATES[1].beforeRow) mid += node.maxRank;
    else lower += node.maxRank;
  }
  return { upper, mid, lower, upperAndMid: upper + mid, total: upper + mid + lower };
}

/** Check if a node at `row` passes all preceding horizontal tier gates. */
export function getGateStatusForRow(tree, row, ranks = {}) {
  const spent = getTierSpent(tree, ranks);
  for (let i = TIER_GATES.length - 1; i >= 0; i--) {
    const gate = TIER_GATES[i];
    if (row >= gate.beforeRow) {
      const prior = i === 0 ? spent.upper : spent.upperAndMid;
      if (prior < gate.required) {
        return {
          passed: false,
          gate,
          spent: prior,
          missing: gate.required - prior,
        };
      }
    }
  }
  return { passed: true, gate: null, spent: spent.total, missing: 0 };
}

/**
 * Determine whether `nodeId` satisfies tier gates AND parent prerequisites.
 * A node with multiple incoming edges unlocks once ANY single parent is fully ranked (`rank >= maxRank`).
 */
export function getNodeUnlockStatus(tree, nodeId, ranks = {}) {
  const node = tree.byId[nodeId];
  if (!node) return { unlocked: false, reason: 'Unknown talent.' };

  const gateCheck = getGateStatusForRow(tree, node.row, ranks);
  if (!gateCheck.passed) {
    return {
      unlocked: false,
      gateBlocked: true,
      gate: gateCheck.gate,
      missing: gateCheck.missing,
      reason: `Spend ${gateCheck.missing} more point${gateCheck.missing === 1 ? '' : 's'} above to reach ${gateCheck.gate.required} Required.`,
    };
  }

  if (node.requires.length === 0) {
    return { unlocked: true, reason: '' };
  }

  const anyParentMaxed = node.requires.some((pid) => {
    const p = tree.byId[pid];
    return p && (ranks[pid] || 0) >= p.maxRank;
  });
  if (anyParentMaxed) {
    return { unlocked: true, reason: '' };
  }

  const parentLabels = node.requires.map((pid) => {
    const p = tree.byId[pid];
    if (!p) return pid;
    const label = p.shape === 'choice' ? `${p.options[0].name} / ${p.options[1].name}` : p.name;
    return p.maxRank > 1 ? `${label} (${p.maxRank}/${p.maxRank})` : label;
  });

  return {
    unlocked: false,
    parentBlocked: true,
    reason: `Requires ${parentLabels.join(' or ')}.`,
  };
}

export function canInvestNode(tree, nodeId, ranks = {}, budget = 0) {
  const node = tree.byId[nodeId];
  if (!node) return { ok: false, reason: 'Unknown talent.' };
  const cur = ranks[nodeId] || 0;
  if (cur >= node.maxRank) return { ok: false, reason: 'Talent is already maxed.' };
  const spent = getTierSpent(tree, ranks).total;
  if (spent >= budget) return { ok: false, reason: 'No talent points remaining.' };
  const unlock = getNodeUnlockStatus(tree, nodeId, ranks);
  if (!unlock.unlocked) return { ok: false, reason: unlock.reason };
  return { ok: true, reason: '' };
}

/** Validate a full single-tree allocation against graph edges, tier gates, choices, and budget. */
export function validateTreeAllocation(tree, ranks = {}, choices = {}, budget = Infinity) {
  const errors = [];
  let totalSpent = 0;

  if (!ranks || typeof ranks !== 'object' || Array.isArray(ranks)) {
    return { ok: false, errors: ['Invalid ranks map.'], spent: 0 };
  }

  for (const [nid, rawVal] of Object.entries(ranks)) {
    if (rawVal === 0) continue;
    const node = tree.byId[nid];
    if (!node) {
      errors.push(`Unknown talent node "${nid}" in ${tree.id}.`);
      continue;
    }
    if (!Number.isInteger(rawVal) || rawVal < 0 || rawVal > node.maxRank) {
      errors.push(`Invalid rank ${rawVal} for "${nid}" (max ${node.maxRank}).`);
      continue;
    }
    totalSpent += rawVal;
    if (node.shape === 'choice' && rawVal > 0) {
      const pick = choices?.[nid];
      if (pick !== 0 && pick !== 1) {
        errors.push(`Choice node "${nid}" must pick option 0 or 1.`);
      }
    }
  }

  if (totalSpent > budget) {
    errors.push(`Spent ${totalSpent} points in ${tree.name}, exceeding budget of ${budget}.`);
  }

  // Verify every invested node satisfies tier gates and has a maxed parent
  for (const node of tree.nodes) {
    const r = ranks[node.id] || 0;
    if (r <= 0) continue;
    const gateCheck = getGateStatusForRow(tree, node.row, ranks);
    if (!gateCheck.passed) {
      errors.push(`Node "${node.id}" violates ${gateCheck.gate.label} gate.`);
    }
    if (node.requires.length > 0) {
      const okParent = node.requires.some((pid) => {
        const p = tree.byId[pid];
        return p && (ranks[pid] || 0) >= p.maxRank;
      });
      if (!okParent) {
        errors.push(`Node "${node.id}" is missing a completed prerequisite.`);
      }
    }
  }

  return { ok: errors.length === 0, errors, spent: totalSpent };
}

/** Check whether removing 1 rank from `nodeId` leaves the remaining tree completely valid. */
export function canRefundNode(tree, nodeId, ranks = {}, choices = {}) {
  const node = tree.byId[nodeId];
  if (!node) return { ok: false, reason: 'Unknown talent.' };
  const cur = ranks[nodeId] || 0;
  if (cur <= 0) return { ok: false, reason: 'No points invested.' };

  const nextRanks = { ...ranks };
  if (cur - 1 <= 0) delete nextRanks[nodeId];
  else nextRanks[nodeId] = cur - 1;

  // Give a specific human-friendly error if a direct child or gate would break
  for (const child of tree.nodes) {
    if ((nextRanks[child.id] || 0) <= 0) continue;
    if (child.requires.includes(nodeId)) {
      const stillHasParent = child.requires.some((pid) => {
        const p = tree.byId[pid];
        return p && (nextRanks[pid] || 0) >= p.maxRank;
      });
      if (!stillHasParent) {
        const label =
          child.shape === 'choice'
            ? `${child.options[0].name} / ${child.options[1].name}`
            : child.name;
        return { ok: false, reason: `Refund ${label} first.` };
      }
    }
  }

  const nextSpent = getTierSpent(tree, nextRanks);
  if (nextSpent.mid > 0 && nextSpent.upper < TIER_GATES[0].required) {
    return { ok: false, reason: `Needed to maintain ${TIER_GATES[0].label} gate.` };
  }
  if (nextSpent.lower > 0 && nextSpent.upperAndMid < TIER_GATES[1].required) {
    return { ok: false, reason: `Needed to maintain ${TIER_GATES[1].label} gate.` };
  }

  const check = validateTreeAllocation(tree, nextRanks, choices, Infinity);
  if (!check.ok) {
    return { ok: false, reason: check.errors[0] || 'Dependent talent requires this node.' };
  }
  return { ok: true, reason: '' };
}

function cleanMapsForTree(tree, rawRanks, rawChoices) {
  const ranks = {};
  const choices = {};
  if (rawRanks && typeof rawRanks === 'object' && !Array.isArray(rawRanks)) {
    for (const node of tree.nodes) {
      const val = rawRanks[node.id];
      if (Number.isInteger(val) && val > 0) {
        ranks[node.id] = Math.min(node.maxRank, val);
        if (node.shape === 'choice') {
          const pick = rawChoices?.[node.id];
          choices[node.id] = pick === 1 ? 1 : 0;
        }
      }
    }
  }
  return { ranks, choices };
}

/**
 * Authoritatively validate (or softly recover) a client talent state payload.
 * When `strict: true` (used on `MSG.TALENT_UPDATE`), rejects illegal graphs/budgets.
 * When `strict: false` (used on optional `MSG.JOIN` saved payload), falls back cleanly to empty state on tampering.
 */
export function sanitizeTalentState(classId, rawState, level = 1, { strict = true } = {}) {
  const bundle = getClassTalentBundle(classId);
  const budget = getTalentPointBudget(level);

  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    return strict
      ? { ok: false, error: 'Missing talent allocation payload.', state: createEmptyTalentState(classId) }
      : { ok: true, error: null, state: createEmptyTalentState(classId) };
  }

  const rawSpecId = typeof rawState.specId === 'string' ? rawState.specId : bundle.specs[0].id;
  const specTree = bundle.specs.find((s) => s.id === rawSpecId);
  if (!specTree) {
    return strict
      ? { ok: false, error: `Unknown specialization "${rawSpecId}" for ${classId}.`, state: createEmptyTalentState(classId) }
      : { ok: true, error: null, state: createEmptyTalentState(classId) };
  }

  if (strict) {
    // Reject unknown keys up front in strict mode
    const rawClassRanks = rawState.classRanks || {};
    const rawSpecRanks = rawState.specRanks || {};
    const rawClassChoices = rawState.classChoices || {};
    const rawSpecChoices = rawState.specChoices || {};
    const cCheck = validateTreeAllocation(bundle.classTree, rawClassRanks, rawClassChoices, budget.classPoints);
    if (!cCheck.ok) {
      return { ok: false, error: cCheck.errors[0], state: null };
    }
    const sCheck = validateTreeAllocation(specTree, rawSpecRanks, rawSpecChoices, budget.specPoints);
    if (!sCheck.ok) {
      return { ok: false, error: sCheck.errors[0], state: null };
    }
  }

  const cleanClass = cleanMapsForTree(bundle.classTree, rawState.classRanks, rawState.classChoices);
  const cleanSpec = cleanMapsForTree(specTree, rawState.specRanks, rawState.specChoices);

  const cValid = validateTreeAllocation(bundle.classTree, cleanClass.ranks, cleanClass.choices, budget.classPoints);
  const sValid = validateTreeAllocation(specTree, cleanSpec.ranks, cleanSpec.choices, budget.specPoints);

  const state = {
    specId: specTree.id,
    classRanks: cValid.ok ? cleanClass.ranks : {},
    classChoices: cValid.ok ? cleanClass.choices : {},
    specRanks: sValid.ok ? cleanSpec.ranks : {},
    specChoices: sValid.ok ? cleanSpec.choices : {},
  };

  return { ok: true, error: null, state };
}

/** Auto-fill a curated starter build for `classId` / `specId` up to the player's current budget. */
export function buildRecommendedTalentState(classId, specId = null, level = 1) {
  const bundle = getClassTalentBundle(classId);
  const specTree = getSpecTree(classId, specId);
  const budget = getTalentPointBudget(level);

  const fill = (tree, order, maxPts) => {
    const ranks = {};
    const choices = {};
    let spent = 0;
    for (const step of order || []) {
      if (spent >= maxPts) break;
      const [nid, targetRank, choiceIdx] = step;
      const node = tree.byId[nid];
      if (!node) continue;
      const want = Math.min(node.maxRank, targetRank || 1);
      while ((ranks[nid] || 0) < want && spent < maxPts) {
        if (!canInvestNode(tree, nid, ranks, maxPts).ok) break;
        ranks[nid] = (ranks[nid] || 0) + 1;
        if (node.shape === 'choice') choices[nid] = choiceIdx === 1 ? 1 : 0;
        spent++;
      }
    }
    return { ranks, choices };
  };

  const c = fill(bundle.classTree, bundle.classTree.recommendedOrder, budget.classPoints);
  const s = fill(specTree, specTree.recommendedOrder, budget.specPoints);
  return {
    specId: specTree.id,
    classRanks: c.ranks,
    classChoices: c.choices,
    specRanks: s.ranks,
    specChoices: s.choices,
  };
}

// ---------- Modifier Aggregation & Effective Combat Calculations ----------

export function createEmptyTalentMods() {
  const out = { abilityMods: {} };
  for (const k of GLOBAL_MOD_KEYS) out[k] = 0;
  return out;
}

function accumulateMods(target, source, rank = 1) {
  if (!source || rank <= 0) return;
  for (const [k, v] of Object.entries(source)) {
    if (k === 'abilityMods' && v && typeof v === 'object') {
      for (const [aid, patch] of Object.entries(v)) {
        if (!target.abilityMods[aid]) target.abilityMods[aid] = {};
        const dst = target.abilityMods[aid];
        for (const [ak, av] of Object.entries(patch)) {
          if (Number.isFinite(av)) {
            dst[ak] = Math.round(((dst[ak] || 0) + av * rank) * 10000) / 10000;
          }
        }
      }
    } else if (Number.isFinite(v) && Object.hasOwn(target, k)) {
      target[k] = Math.round((target[k] + v * rank) * 10000) / 10000;
    }
  }
}

export function computeTalentModifiers(classId, talentState) {
  const mods = createEmptyTalentMods();
  if (!talentState) return mods;

  const bundle = getClassTalentBundle(classId);
  const specTree = getSpecTree(classId, talentState.specId);

  const walk = (tree, ranks = {}, choices = {}) => {
    for (const node of tree.nodes) {
      const r = ranks[node.id] || 0;
      if (r <= 0) continue;
      if (node.shape === 'choice') {
        const pick = choices[node.id] === 1 ? 1 : 0;
        const opt = node.options[pick];
        if (opt) accumulateMods(mods, opt.mods, r);
      } else {
        accumulateMods(mods, node.mods, r);
      }
    }
  };

  walk(bundle.classTree, talentState.classRanks, talentState.classChoices);
  walk(specTree, talentState.specRanks, talentState.specChoices);

  // Clamp dangerous extremes safely so builds always remain balanced & responsive
  mods.damageTakenPct = Math.max(-45, Math.min(40, mods.damageTakenPct));
  mods.cooldownReductionPct = Math.max(0, Math.min(45, mods.cooldownReductionPct));
  mods.costReductionPct = Math.max(0, Math.min(50, mods.costReductionPct));
  mods.critChancePct = Math.max(0, Math.min(75, mods.critChancePct));
  mods.lifestealPct = Math.max(0, Math.min(45, mods.lifestealPct));
  mods.procChanceBonus = Math.max(0, Math.min(0.55, mods.procChanceBonus));
  mods.moveSpeedPct = Math.max(-30, Math.min(60, mods.moveSpeedPct));

  return mods;
}

/** Combine base race/class/level stats from `computePlayerStats()` with talent modifiers. */
export function applyTalentStatsToBase(baseStats, mods) {
  if (!mods) return { ...baseStats };
  const maxHp = Math.max(
    1,
    Math.round((baseStats.maxHp + (mods.maxHpFlat || 0)) * (1 + (mods.maxHpPct || 0) / 100)),
  );
  const maxMp = Math.max(
    0,
    Math.round((baseStats.maxMp + (mods.maxMpFlat || 0)) * (1 + (mods.maxMpPct || 0) / 100)),
  );
  const dmgTakenFactor = Math.max(0.55, 1 + (mods.damageTakenPct || 0) / 100);
  const damageTakenMult = Math.max(0.2, Math.round(baseStats.damageTakenMult * dmgTakenFactor * 10000) / 10000);
  const startMp = baseStats.startMp > 0 ? maxMp : 0;
  return {
    ...baseStats,
    maxHp,
    maxMp,
    startMp,
    damageTakenMult,
  };
}

export function getAbilityMod(mods, abilityId) {
  if (!mods || !mods.abilityMods || !abilityId) return null;
  return mods.abilityMods[abilityId] || null;
}

export function getEffectiveAbilityCost(ability, mods, activeProc = null) {
  if (!ability) return 0;
  if (activeProc?.freeCost) return 0;
  const base = ability.manaCost || 0;
  if (base <= 0) return 0;
  const am = getAbilityMod(mods, ability.id);
  const flat = am?.costFlat || 0;
  const pct = (mods?.costReductionPct || 0) + Math.max(0, -(am?.costPct || 0));
  const scaled = (base + flat) * Math.max(0.35, 1 - pct / 100);
  return Math.max(0, Math.round(scaled));
}

export function getEffectiveAbilityCooldown(ability, mods, haste = 1.0) {
  if (!ability) return 0;
  const base = ability.cooldown || 0;
  if (base <= 0) return 0;
  const safeHaste = Math.max(0.5, haste || 1.0);
  const isBaseGcdCd = !ability.offGcd && base <= COMBAT.GCD_SECONDS + 0.01;
  if (isBaseGcdCd) {
    return Math.max(COMBAT.MIN_GCD_SECONDS, base / safeHaste);
  }
  const am = getAbilityMod(mods, ability.id);
  const flat = am?.cooldownFlat || 0;
  const cdrPct = (mods?.cooldownReductionPct || 0) + Math.max(0, -(am?.cooldownPct || 0));
  const raw = (base + flat) * Math.max(0.4, 1 - cdrPct / 100);
  return Math.max(ability.offGcd ? 0.8 : COMBAT.MIN_GCD_SECONDS, Math.round(raw * 100) / 100);
}

export function getEffectiveAbilityCastTime(ability, mods, haste = 1.0, activeProc = null) {
  if (!ability) return 0;
  if (activeProc?.instantCast) return 0;
  const base = ability.castTime || 0;
  if (base <= 0) return 0;
  const am = getAbilityMod(mods, ability.id);
  const castFactor = Math.max(0.45, 1 + (am?.castTimePct || 0) / 100);
  const safeHaste = Math.max(0.5, haste || 1.0);
  return Math.max(0.25, Math.round(((base * castFactor) / safeHaste) * 100) / 100);
}

export function getEffectiveAbilityRange(ability, mods) {
  if (!ability || !ability.range) return 0;
  const am = getAbilityMod(mods, ability.id);
  return Math.max(1, Math.round((ability.range + (am?.rangeFlat || 0)) * 10) / 10);
}

export function getEffectiveAbilityResourceGain(ability, mods) {
  if (!ability) return 0;
  const base = ability.resourceGain || 0;
  const am = getAbilityMod(mods, ability.id);
  return Math.max(0, Math.round(base + (am?.resourceGainFlat || 0)));
}

// ---------- Tooltip & Stat Summary Formatters ----------

const fmtNum = (val) => {
  const r = Math.round(val * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

const GLOBAL_LABELS = {
  maxHpFlat: (v) => `+${fmtNum(v)} Max Health`,
  maxHpPct: (v) => `+${fmtNum(v)}% Max Health`,
  maxMpFlat: (v) => `+${fmtNum(v)} Max Resource`,
  maxMpPct: (v) => `+${fmtNum(v)}% Max Resource`,
  damageDealtPct: (v) => `+${fmtNum(v)}% Damage Dealt`,
  healingDonePct: (v) => `+${fmtNum(v)}% Healing Done`,
  damageTakenPct: (v) => (v < 0 ? `${fmtNum(v)}% Damage Taken` : `+${fmtNum(v)}% Damage Taken`),
  hastePct: (v) => `+${fmtNum(v)}% Haste`,
  moveSpeedPct: (v) => `+${fmtNum(v)}% Movement Speed`,
  critChancePct: (v) => `+${fmtNum(v)}% Critical Chance`,
  critMultBonus: (v) => `+${fmtNum(v * 100)}% Critical Power`,
  resourceRegenPct: (v) => `+${fmtNum(v)}% Resource Regen`,
  cooldownReductionPct: (v) => `-${fmtNum(v)}% All Cooldowns`,
  costReductionPct: (v) => `-${fmtNum(v)}% All Ability Costs`,
  procChanceBonus: (v) => `+${fmtNum(v * 100)}% Proc Chance`,
  dotDamagePct: (v) => `+${fmtNum(v)}% DoT Damage`,
  hotHealingPct: (v) => `+${fmtNum(v)}% HoT Healing`,
  aoeDamagePct: (v) => `+${fmtNum(v)}% AoE Damage`,
  executeBonusPct: (v) => `+${fmtNum(v)}% Execute Bonus`,
  rearBonusPct: (v) => `+${fmtNum(v)}% Backstab Bonus`,
  lifestealPct: (v) => `+${fmtNum(v)}% Lifesteal`,
  ccDurationPct: (v) => `+${fmtNum(v)}% Control Duration`,
};

/** Produce crisp human-readable effect lines for a node's `mods` scaled by `rank`. */
export function formatModifierLines(mods, rank = 1) {
  const lines = [];
  if (!mods) return lines;
  const r = Math.max(1, rank);

  if (mods.abilityMods) {
    for (const [aid, patch] of Object.entries(mods.abilityMods)) {
      const aName = ABILITIES[aid]?.name || aid;
      if (patch.damagePct) lines.push(`${aName}: +${fmtNum(patch.damagePct * r)}% damage`);
      if (patch.healPct) lines.push(`${aName}: +${fmtNum(patch.healPct * r)}% healing`);
      if (patch.dotPct) lines.push(`${aName}: +${fmtNum(patch.dotPct * r)}% DoT damage`);
      if (patch.hotPct) lines.push(`${aName}: +${fmtNum(patch.hotPct * r)}% HoT healing`);
      if (patch.cooldownFlat) lines.push(`${aName}: ${fmtNum(patch.cooldownFlat * r)}s cooldown`);
      if (patch.cooldownPct) lines.push(`${aName}: ${fmtNum(patch.cooldownPct * r)}% cooldown`);
      if (patch.costFlat) lines.push(`${aName}: ${fmtNum(patch.costFlat * r)} resource cost`);
      if (patch.costPct) lines.push(`${aName}: ${fmtNum(patch.costPct * r)}% cost`);
      if (patch.castTimePct) lines.push(`${aName}: ${fmtNum(patch.castTimePct * r)}% cast time`);
      if (patch.rangeFlat) lines.push(`${aName}: +${fmtNum(patch.rangeFlat * r)}m range`);
      if (patch.radiusFlat) lines.push(`${aName}: +${fmtNum(patch.radiusFlat * r)}m radius`);
      if (patch.durationFlat) lines.push(`${aName}: +${fmtNum(patch.durationFlat * r)}s duration`);
      if (patch.resourceGainFlat) lines.push(`${aName}: +${fmtNum(patch.resourceGainFlat * r)} resource gain`);
      if (patch.procChanceBonus) lines.push(`${aName}: +${fmtNum(patch.procChanceBonus * 100 * r)}% proc chance`);
      if (patch.lifestealBonus) lines.push(`${aName}: +${fmtNum(patch.lifestealBonus * 100 * r)}% drain`);
      if (patch.maxTargetsFlat) {
        const extra = Math.round(patch.maxTargetsFlat * r);
        lines.push(`${aName}: +${extra} max target${extra === 1 ? '' : 's'}`);
      }
      if (patch.selfHealOnCast) lines.push(`${aName}: restores ${fmtNum(patch.selfHealOnCast * r)} HP on cast`);
    }
  }

  for (const key of GLOBAL_MOD_KEYS) {
    const val = mods[key];
    if (Number.isFinite(val) && val !== 0 && GLOBAL_LABELS[key]) {
      lines.push(GLOBAL_LABELS[key](val * r));
    }
  }

  return lines;
}

/** Compact badges displayed along the bottom stat summary bar of the skill tree window. */
export function summarizeActiveTalentMods(mods) {
  if (!mods) return [];
  const pills = [];
  const push = (label, value, tone = 'gold') => pills.push({ label, value, tone });

  if (mods.maxHpFlat || mods.maxHpPct) {
    const parts = [];
    if (mods.maxHpFlat) parts.push(`+${fmtNum(mods.maxHpFlat)}`);
    if (mods.maxHpPct) parts.push(`+${fmtNum(mods.maxHpPct)}%`);
    push('HP', parts.join(' / '), 'green');
  }
  if (mods.maxMpFlat || mods.maxMpPct) {
    const parts = [];
    if (mods.maxMpFlat) parts.push(`+${fmtNum(mods.maxMpFlat)}`);
    if (mods.maxMpPct) parts.push(`+${fmtNum(mods.maxMpPct)}%`);
    push('RES', parts.join(' / '), 'blue');
  }
  if (mods.damageDealtPct) push('DMG', `+${fmtNum(mods.damageDealtPct)}%`, 'crimson');
  if (mods.healingDonePct) push('HEAL', `+${fmtNum(mods.healingDonePct)}%`, 'green');
  if (mods.damageTakenPct) push('DEF', `${fmtNum(-mods.damageTakenPct)}%`, 'amber');
  if (mods.hastePct) push('HASTE', `+${fmtNum(mods.hastePct)}%`, 'cyan');
  if (mods.critChancePct) push('CRIT', `+${fmtNum(mods.critChancePct)}%`, 'gold');
  if (mods.critMultBonus) push('CRIT DMG', `+${fmtNum(mods.critMultBonus * 100)}%`, 'gold');
  if (mods.moveSpeedPct) push('SPD', `+${fmtNum(mods.moveSpeedPct)}%`, 'cyan');
  if (mods.cooldownReductionPct) push('CDR', `-${fmtNum(mods.cooldownReductionPct)}%`, 'violet');
  if (mods.costReductionPct) push('COST', `-${fmtNum(mods.costReductionPct)}%`, 'blue');
  if (mods.procChanceBonus) push('PROC', `+${fmtNum(mods.procChanceBonus * 100)}%`, 'gold');
  if (mods.lifestealPct) push('LEECH', `+${fmtNum(mods.lifestealPct)}%`, 'crimson');
  if (mods.dotDamagePct) push('DoT', `+${fmtNum(mods.dotDamagePct)}%`, 'violet');
  if (mods.hotHealingPct) push('HoT', `+${fmtNum(mods.hotHealingPct)}%`, 'green');
  if (mods.aoeDamagePct) push('AoE', `+${fmtNum(mods.aoeDamagePct)}%`, 'amber');
  if (mods.executeBonusPct) push('EXEC', `+${fmtNum(mods.executeBonusPct)}%`, 'crimson');
  if (mods.ccDurationPct) push('CC', `+${fmtNum(mods.ccDurationPct)}%`, 'violet');
  if (mods.resourceRegenPct) push('REGEN', `+${fmtNum(mods.resourceRegenPct)}%`, 'blue');

  const abCount = Object.keys(mods.abilityMods || {}).length;
  if (abCount > 0) push('SKILLS', `${abCount} enhanced`, 'gold');

  return pills;
}

// ---------- Startup & Unit-Test Tree Integrity Validator ----------

function normalizeModsForMirrorCompare(mods, map) {
  const out = {};
  for (const [k, v] of Object.entries(mods || {})) {
    if (k === 'abilityMods') {
      out.abilityMods = {};
      for (const [aid, patch] of Object.entries(v)) {
        const mapped = map ? map[aid] || aid : aid;
        out.abilityMods[mapped] = Object.fromEntries(
          Object.entries(patch).sort(([a], [b]) => a.localeCompare(b)),
        );
      }
      out.abilityMods = Object.fromEntries(
        Object.entries(out.abilityMods).sort(([a], [b]) => a.localeCompare(b)),
      );
    } else {
      out[k] = v;
    }
  }
  return JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b))));
}

export function validateTalentTrees() {
  const errors = [];

  for (const classId of CLASS_IDS) {
    const bundle = TALENT_TREES[classId];
    if (!bundle) {
      errors.push(`Missing talent bundle for class "${classId}".`);
      continue;
    }
    const cls = CLASSES[classId];
    const allowedAbilities = new Set(cls.abilities);
    if (!Array.isArray(bundle.specs) || bundle.specs.length !== 2) {
      errors.push(`Class "${classId}" must have exactly 2 specs.`);
      continue;
    }

    const checkTree = (tree) => {
      const seen = new Set();
      const caps = getTreeMaxRanks(tree);
      if (caps.upper < TIER_GATES[0].required) {
        errors.push(`Tree "${tree.id}" upper rows only hold ${caps.upper} ranks (need >= ${TIER_GATES[0].required}).`);
      }
      if (caps.upperAndMid < TIER_GATES[1].required) {
        errors.push(`Tree "${tree.id}" upper+mid rows only hold ${caps.upperAndMid} ranks (need >= ${TIER_GATES[1].required}).`);
      }

      const validateModBag = (mods, label) => {
        if (!mods || typeof mods !== 'object') {
          errors.push(`${label} missing mods object.`);
          return;
        }
        for (const [k, v] of Object.entries(mods)) {
          if (k === 'abilityMods') {
            for (const [aid, patch] of Object.entries(v)) {
              if (!allowedAbilities.has(aid)) {
                errors.push(`${label} references non-class ability "${aid}".`);
              }
              for (const [ak, av] of Object.entries(patch)) {
                if (!ABILITY_MOD_KEYS.includes(ak) || !Number.isFinite(av)) {
                  errors.push(`${label} invalid ability mod "${ak}" on "${aid}".`);
                }
              }
            }
          } else if (!GLOBAL_MOD_KEYS.includes(k) || !Number.isFinite(v)) {
            errors.push(`${label} invalid global mod "${k}".`);
          }
        }
      };

      for (const node of tree.nodes) {
        if (seen.has(node.id)) errors.push(`Duplicate node id "${node.id}" in ${tree.id}.`);
        seen.add(node.id);
        if (node.row < 0 || node.row >= TALENT_GRID.ROWS) {
          errors.push(`Node ${tree.id}.${node.id} row out of bounds: ${node.row}.`);
        }
        for (const pid of node.requires) {
          const parent = tree.byId[pid];
          if (!parent) {
            errors.push(`Node ${tree.id}.${node.id} requires missing "${pid}".`);
          } else if (parent.row >= node.row) {
            errors.push(`Node ${tree.id}.${node.id} requires non-earlier node "${pid}".`);
          }
        }
        if (node.shape === 'choice') {
          if (node.maxRank !== 1) errors.push(`Choice node ${tree.id}.${node.id} must have maxRank 1.`);
          if (!Array.isArray(node.options) || node.options.length !== 2) {
            errors.push(`Choice node ${tree.id}.${node.id} must have 2 options.`);
          } else {
            for (const opt of node.options) {
              if (!VALID_TALENT_ICONS.has(opt.icon)) {
                errors.push(`Unknown icon "${opt.icon}" in ${tree.id}.${node.id}.${opt.id}.`);
              }
              validateModBag(opt.mods, `${tree.id}.${node.id}.${opt.id}`);
            }
          }
        } else {
          if (!VALID_TALENT_ICONS.has(node.icon)) {
            errors.push(`Unknown icon "${node.icon}" in ${tree.id}.${node.id}.`);
          }
          validateModBag(node.mods, `${tree.id}.${node.id}`);
        }
      }

      // BFS reachability from row-0 roots
      const roots = tree.nodes.filter((nd) => nd.requires.length === 0);
      const reachable = new Set(roots.map((nd) => nd.id));
      let changed = true;
      while (changed) {
        changed = false;
        for (const nd of tree.nodes) {
          if (reachable.has(nd.id)) continue;
          if (nd.requires.some((pid) => reachable.has(pid))) {
            reachable.add(nd.id);
            changed = true;
          }
        }
      }
      if (reachable.size !== tree.nodes.length) {
        errors.push(`Tree "${tree.id}" has unreachable nodes (${tree.nodes.length - reachable.size}).`);
      }
    };

    checkTree(bundle.classTree);
    for (const sp of bundle.specs) {
      checkTree(sp);
      // Verify recommended starter build passes strict validation at Lv. 1 and Lv. 6
      for (const lv of [1, 6]) {
        const rec = buildRecommendedTalentState(classId, sp.id, lv);
        const res = sanitizeTalentState(classId, rec, lv, { strict: true });
        if (!res.ok) {
          errors.push(`Recommended build for ${classId}/${sp.id} @ Lv.${lv} invalid: ${res.error}`);
        }
      }
    }
  }

  // Strict Templar ↔ Reaver mirroring assertion
  const t = TALENT_TREES.templar;
  const r = TALENT_TREES.reaver;
  const compareMirrors = (tTree, rTree, label) => {
    if (tTree.nodes.length !== rTree.nodes.length) {
      errors.push(`Mirror length mismatch on ${label}.`);
      return;
    }
    for (let i = 0; i < tTree.nodes.length; i++) {
      const tn = tTree.nodes[i];
      const rn = rTree.nodes[i];
      if (
        tn.id !== rn.id ||
        tn.row !== rn.row ||
        tn.col !== rn.col ||
        tn.shape !== rn.shape ||
        tn.maxRank !== rn.maxRank ||
        JSON.stringify(tn.requires) !== JSON.stringify(rn.requires)
      ) {
        errors.push(`Mirror topology mismatch at ${label}.${tn.id}.`);
      }
      if (tn.shape === 'choice') {
        for (let o = 0; o < 2; o++) {
          const a = normalizeModsForMirrorCompare(tn.options[o].mods, TEMPLAR_TO_REAVER_ABILITY);
          const b = normalizeModsForMirrorCompare(rn.options[o].mods, null);
          if (a !== b) errors.push(`Mirror choice mods mismatch at ${label}.${tn.id}[${o}].`);
        }
      } else {
        const a = normalizeModsForMirrorCompare(tn.mods, TEMPLAR_TO_REAVER_ABILITY);
        const b = normalizeModsForMirrorCompare(rn.mods, null);
        if (a !== b) errors.push(`Mirror mods mismatch at ${label}.${tn.id}.`);
      }
    }
  };
  if (t && r) {
    compareMirrors(t.classTree, r.classTree, 'classTree');
    compareMirrors(t.specs[0], r.specs[0], 'spec[0]');
    compareMirrors(t.specs[1], r.specs[1], 'spec[1]');
  }

  return { ok: errors.length === 0, errors };
}
