/**
 * Generic Server-Side Combat Effect Engine
 *
 * Processes every ability strictly from its data-driven `effects` array in
 * `shared/constants.js` — zero per-ability special-case code.
 *
 * Supports:
 * - damage       (single, area around target/self, chain maxTargets, execute bonus, rearBonus, lifesteal)
 * - heal         (self, ally_or_self, area_allies_self)
 * - restore_mana (flat amount and/or percentMax of max class resource)
 * - cleanse      (removes matching timed effects: 'root' | 'slow' | 'dot' | 'stun' | 'cast_lock' | 'debuff'; optional healOnCleanse)
 * - interrupt    (cancels active spellcast, applies cast_lock debuff, optional bonusResource)
 * - dot          (damage over time; optional onTickProc)
 * - hot          (heal over time; optional onTickProc)
 * - modifier     (damageDealt, damageTaken, healingDone, moveSpeed, haste)
 * - proc         (timed reactive proc lighting up matching abilities for free/instant/empowered cast)
 * - stun         (blocks movement and abilities; cancels active casts)
 * - root         (blocks movement)
 * - cast_lock    (blocks cast-time spells after being interrupted)
 * - taunt        (forces monsters to attack the caster)
 * - move         (dash_to_target, blink_forward — collision resolved)
 */

import { COMBAT, PLAYER, getArmorDamageMultiplier, getResourceSpec } from '../shared/constants.js';
import { isBehindTarget, resolveWorldCollisions } from '../shared/movement.js';
import { BASE_CRIT_MULTIPLIER, getAbilityMod } from '../shared/talents.js';
import { isInSafeZone } from '../shared/world.js';

export function isStunned(entity) {
  return entity.effects.some((e) => e.type === 'stun' && e.remaining > 0);
}

export function isRooted(entity) {
  return entity.effects.some((e) => e.type === 'root' && e.remaining > 0);
}

export function isCastLocked(entity) {
  return entity.effects.some((e) => (e.type === 'cast_lock' || e.type === 'silence') && e.remaining > 0);
}

export function canEntityMove(entity) {
  if (entity.dead) return false;
  return !isStunned(entity) && !isRooted(entity);
}

export function getMoveSpeedMultiplier(entity) {
  if (!canEntityMove(entity)) return 0;
  let mult = 1.0;
  const spdBonus = entity.talentMods?.moveSpeedPct;
  if (Number.isFinite(spdBonus) && spdBonus !== 0) {
    mult *= 1 + spdBonus / 100;
  }
  for (const e of entity.effects) {
    if (e.type === 'modifier' && e.stat === 'moveSpeed' && e.remaining > 0) {
      mult *= e.multiplier;
    }
  }
  return Math.max(0.15, Math.min(2.5, mult));
}

export function getHasteMultiplier(entity) {
  if (!entity || !Array.isArray(entity.effects)) return 1.0;
  let mult = 1.0;
  const hasteBonus = entity.talentMods?.hastePct;
  if (Number.isFinite(hasteBonus) && hasteBonus !== 0) {
    mult *= 1 + hasteBonus / 100;
  }
  for (const e of entity.effects) {
    if (e.type === 'modifier' && e.stat === 'haste' && e.remaining > 0) {
      mult *= e.multiplier;
    }
  }
  return Math.max(0.5, Math.min(2.25, mult));
}

export function getEffectiveGcdSeconds(entity) {
  return Math.max(COMBAT.MIN_GCD_SECONDS, COMBAT.GCD_SECONDS / getHasteMultiplier(entity));
}

export function getDamageDealtMultiplier(entity) {
  let mult = 1.0;
  const dmgBonus = entity?.talentMods?.damageDealtPct;
  if (Number.isFinite(dmgBonus) && dmgBonus !== 0) {
    mult *= 1 + dmgBonus / 100;
  }
  for (const e of entity.effects) {
    if (e.type === 'modifier' && e.stat === 'damageDealt' && e.remaining > 0) {
      mult *= e.multiplier;
    }
  }
  return mult;
}

export function getHealingDoneMultiplier(entity) {
  if (!entity || !Array.isArray(entity.effects)) return 1.0;
  let mult = 1.0;
  const healBonus = entity.talentMods?.healingDonePct;
  if (Number.isFinite(healBonus) && healBonus !== 0) {
    mult *= 1 + healBonus / 100;
  }
  for (const e of entity.effects) {
    if (e.type === 'modifier' && e.stat === 'healingDone' && e.remaining > 0) {
      mult *= e.multiplier;
    }
  }
  return Math.max(0.25, Math.min(3.5, mult));
}

export function getDamageTakenMultiplier(entity) {
  // Includes passive racial reduction (e.g. 0.95 for Dwarf & Gnome) + talent reduction
  let mult = entity.baseDamageTakenMult ?? 1.0;
  for (const e of entity.effects) {
    if (e.type === 'modifier' && e.stat === 'damageTaken' && e.remaining > 0) {
      mult *= e.multiplier;
    }
  }
  const baseMult = Math.max(0.1, mult);
  // Equipment armor mitigation: incoming * 100 / (100 + totalArmor) — never reaches zero
  const totalArmor = entity?.equipStats?.armor || 0;
  return totalArmor > 0 ? baseMult * getArmorDamageMultiplier(totalArmor) : baseMult;
}

export function findActiveProcForAbility(entity, abilityId) {
  if (!entity || !Array.isArray(entity.effects) || !abilityId) return null;
  return (
    entity.effects.find(
      (e) =>
        e.type === 'proc' &&
        e.remaining > 0 &&
        Array.isArray(e.grantsAbilityIds) &&
        e.grantsAbilityIds.includes(abilityId),
    ) || null
  );
}

export function consumeActiveProc(entity, procId) {
  if (!entity || !Array.isArray(entity.effects) || !procId) return null;
  const idx = entity.effects.findIndex((e) => e.type === 'proc' && e.id === procId);
  if (idx < 0) return null;
  const [removed] = entity.effects.splice(idx, 1);
  return removed;
}

export function applyCastLock(target, sourceId, duration, now, label = 'Cast Locked', color = '#67e8f9') {
  if (!target || target.dead || !(duration > 0)) return;
  upsertTimedEffect(target, {
    id: 'cast_lock',
    type: 'cast_lock',
    label,
    category: 'debuff',
    color,
    sourceId,
    duration,
    remaining: duration,
    appliedAt: now,
  });
}

/**
 * Roll a data-driven reactive proc for `owner`.
 * Returns `{ triggered, proc, resetCooldowns, floatingText }`.
 */
export function tryTriggerProc(procSpec, owner, ctx, rng = Math.random, extraChance = 0) {
  if (!procSpec || !owner || owner.dead) {
    return { triggered: false, proc: null, resetCooldowns: [], floatingText: null };
  }
  const baseChance = Number.isFinite(procSpec.chance) ? procSpec.chance : 0;
  const talentBonus = Number.isFinite(owner.talentMods?.procChanceBonus)
    ? owner.talentMods.procChanceBonus
    : 0;
  const extra = Number.isFinite(extraChance) ? extraChance : 0;
  const chance = Math.min(0.95, baseChance + talentBonus + extra);
  if (chance <= 0 || rng() >= chance) {
    return { triggered: false, proc: null, resetCooldowns: [], floatingText: null };
  }
  const grants = Array.isArray(procSpec.grantsAbilityIds) ? [...procSpec.grantsAbilityIds] : [];
  const duration = procSpec.duration || 8.0;
  const record = {
    id: procSpec.id,
    type: 'proc',
    label: procSpec.label || 'Proc',
    banner: procSpec.banner || procSpec.label || 'Empowered!',
    category: 'buff',
    color: procSpec.color || '#fde68a',
    sourceId: owner.id,
    grantsAbilityIds: grants,
    freeCost: Boolean(procSpec.freeCost),
    instantCast: Boolean(procSpec.instantCast),
    resetCooldown: Boolean(procSpec.resetCooldown),
    damageMult: Number.isFinite(procSpec.damageMult) ? procSpec.damageMult : 1.0,
    healMult: Number.isFinite(procSpec.healMult) ? procSpec.healMult : 1.0,
    duration,
    remaining: duration,
    appliedAt: ctx?.now ?? Date.now(),
  };
  upsertTimedEffect(owner, record);

  const resetCooldowns = [];
  if (record.resetCooldown && owner.cooldowns instanceof Map) {
    for (const abId of grants) {
      if (owner.cooldowns.has(abId)) {
        owner.cooldowns.delete(abId);
      }
      resetCooldowns.push(abId);
    }
  }

  const pos = getPos(owner);
  return {
    triggered: true,
    proc: record,
    resetCooldowns,
    floatingText: {
      targetId: owner.id,
      x: pos.x,
      z: pos.z,
      text: `✦ ${record.label}!`,
      kind: 'proc',
    },
  };
}

export function getTauntSourceId(entity) {
  let latest = null;
  for (const e of entity.effects) {
    if (e.type === 'taunt' && e.remaining > 0) {
      if (!latest || e.appliedAt >= latest.appliedAt) {
        latest = e;
      }
    }
  }
  return latest ? latest.sourceId : null;
}

export function clearAllEffects(entity) {
  entity.effects.length = 0;
}

/**
 * Remove timed effects matching any selector in `removes`
 * ('root' | 'slow' | 'dot' | 'stun' | 'taunt' | 'debuff').
 * Returns how many active effects were removed.
 */
export function cleanseEntityEffects(entity, removes = []) {
  if (!entity || !Array.isArray(entity.effects) || entity.effects.length === 0) return 0;
  const allow = new Set(Array.isArray(removes) ? removes : []);
  if (allow.size === 0) return 0;
  let removed = 0;
  for (let i = entity.effects.length - 1; i >= 0; i--) {
    const e = entity.effects[i];
    const isSlow =
      e.type === 'modifier' &&
      e.stat === 'moveSpeed' &&
      Number.isFinite(e.multiplier) &&
      e.multiplier < 1;
    const matched =
      (allow.has('debuff') && e.category === 'debuff') ||
      (allow.has('slow') && isSlow) ||
      allow.has(e.type);
    if (matched) {
      entity.effects.splice(i, 1);
      removed++;
    }
  }
  return removed;
}

/**
 * Compact effect representation sent inside SNAPSHOT when an entity has active effects.
 */
export function serializeEffects(entity) {
  if (!entity.effects || entity.effects.length === 0) return undefined;
  return entity.effects.map((e) => {
    const out = {
      id: e.id,
      label: e.label,
      cat: e.category,
      rem: Math.round(e.remaining * 10) / 10,
      color: e.color,
      type: e.type,
      stat: e.stat,
      mult: e.multiplier,
    };
    if (e.type === 'proc') {
      out.grants = e.grantsAbilityIds;
      if (e.freeCost) out.free = 1;
      if (e.instantCast) out.inst = 1;
      if (e.banner) out.banner = e.banner;
    }
    return out;
  });
}

export function isTargetProtectedBySafeZone(attacker, target, worldData) {
  if (!attacker || !target || target.kind !== 'player' || target.dead) return false;
  if (attacker.kind === 'player' && attacker.team !== target.team) {
    const pos = target.state ? target.state : target;
    return isInSafeZone(pos.x, pos.z, target.team, worldData);
  }
  return false;
}

export function isHostileTarget(caster, target, worldData) {
  if (!target || target.dead) return false;
  if (target.kind === 'monster') return true;
  if (target.kind === 'player') {
    if (target.id === caster.id || target.team === caster.team) return false;
    if (isTargetProtectedBySafeZone(caster, target, worldData)) return false;
    return true;
  }
  return false;
}

export function isFriendlyTarget(caster, target) {
  if (!target || target.dead) return false;
  return target.kind === 'player' && target.team === caster.team;
}

export function distanceXZ(a, b) {
  const ax = a.state ? a.state.x : a.x;
  const az = a.state ? a.state.z : a.z;
  const bx = b.state ? b.state.x : b.x;
  const bz = b.state ? b.state.z : b.z;
  return Math.hypot(ax - bx, az - bz);
}

function getPos(ent) {
  return ent.state ? ent.state : ent;
}

function upsertTimedEffect(target, effectRecord) {
  const existing = target.effects.find(
    (e) => e.id === effectRecord.id && e.sourceId === effectRecord.sourceId,
  );
  if (existing) {
    existing.remaining = effectRecord.remaining;
    existing.duration = effectRecord.duration;
    existing.appliedAt = effectRecord.appliedAt;
    existing.multiplier = effectRecord.multiplier;
    existing.tickAmount = effectRecord.tickAmount;
    return;
  }
  target.effects.push(effectRecord);
}

/**
 * Collect recipients for a single effect descriptor based on its `target` mode.
 */
function resolveRecipients(eff, caster, primaryTarget, ctx, abilityMod = null) {
  const mode = eff.target || 'enemy';
  const radius = (eff.radius || 0) + (eff.radius > 0 && abilityMod?.radiusFlat ? abilityMod.radiusFlat : 0);

  if (mode === 'self') {
    return [caster];
  }

  if (mode === 'ally_or_self') {
    if (primaryTarget && isFriendlyTarget(caster, primaryTarget)) {
      return [primaryTarget];
    }
    return [caster];
  }

  if (mode === 'enemy') {
    return primaryTarget && isHostileTarget(caster, primaryTarget, ctx.worldData) ? [primaryTarget] : [];
  }

  if (mode === 'area_allies_self') {
    const out = [];
    for (const p of ctx.players.values()) {
      if (!p.dead && p.team === caster.team && distanceXZ(caster, p) <= radius) {
        out.push(p);
      }
    }
    return out;
  }

  if (mode === 'area_monsters_self') {
    const out = [];
    for (const m of ctx.monsters.values()) {
      if (!m.dead && distanceXZ(caster, m) <= radius) {
        out.push(m);
      }
    }
    return out;
  }

  if (mode === 'area_enemies_self' || mode === 'area_enemies_target') {
    const center = mode === 'area_enemies_target' && primaryTarget ? primaryTarget : caster;
    const candidates = [];

    for (const m of ctx.monsters.values()) {
      if (m.dead) continue;
      const d = distanceXZ(center, m);
      if (d <= radius) candidates.push({ ent: m, dist: d, isPrimary: primaryTarget && m.id === primaryTarget.id });
    }
    for (const p of ctx.players.values()) {
      if (!isHostileTarget(caster, p, ctx.worldData)) continue;
      const d = distanceXZ(center, p);
      if (d <= radius) candidates.push({ ent: p, dist: d, isPrimary: primaryTarget && p.id === primaryTarget.id });
    }

    // Put primary target first, then closest enemies (supports chain limits via maxTargets)
    candidates.sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      return a.dist - b.dist;
    });

    const effectiveMaxTargets = Number.isInteger(eff.maxTargets)
      ? Math.max(1, eff.maxTargets + Math.round(abilityMod?.maxTargetsFlat || 0))
      : null;
    const capped = effectiveMaxTargets !== null ? candidates.slice(0, effectiveMaxTargets) : candidates;
    return capped.map((c) => c.ent);
  }

  return [];
}

/**
 * Execute all effects listed in `ability.effects` for `caster`.
 * Returns a summary object with start/end coordinates (useful for dash/blink visuals)
 * and the list of impacted target coordinates.
 */
export function executeAbilityEffects(ability, caster, primaryTarget, ctx, options = {}) {
  const now = ctx.now;
  const activeProc = options.activeProc || null;
  const tMods = caster?.talentMods || null;
  const abMod = getAbilityMod(tMods, ability.id);
  const rng = typeof ctx.rng === 'function' ? ctx.rng : Math.random;
  const startPos = { x: caster.state.x, z: caster.state.z };
  const affectedPositions = [];
  const floatingTexts = [];
  let interruptedAny = false;
  let rearHitAny = false;
  const ccMult = tMods?.ccDurationPct ? 1 + tMods.ccDurationPct / 100 : 1.0;

  for (const eff of ability.effects) {
    if (eff.type === 'move') {
      if (eff.mode === 'dash_to_target' && primaryTarget) {
        const tp = getPos(primaryTarget);
        const dx = tp.x - caster.state.x;
        const dz = tp.z - caster.state.z;
        const dist = Math.hypot(dx, dz);
        const stopDist = eff.stopDistance ?? 1.8;
        if (dist > stopDist) {
          const prevX = caster.state.x;
          const prevZ = caster.state.z;
          const travel = dist - stopDist;
          caster.state.x += (dx / dist) * travel;
          caster.state.z += (dz / dist) * travel;
          caster.state.yaw = Math.atan2(-dx, -dz);
          resolveWorldCollisions(
            caster.state,
            PLAYER.RADIUS,
            ctx.worldData || ctx.colliders,
            prevX,
            prevZ,
          );
        }
      } else if (eff.mode === 'blink_forward') {
        const distance = eff.distance ?? 10;
        const yaw = caster.lastInput?.cameraYaw ?? caster.state.yaw;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const steps = 6;
        for (let s = 0; s < steps; s++) {
          const prevX = caster.state.x;
          const prevZ = caster.state.z;
          caster.state.x += (fwdX * distance) / steps;
          caster.state.z += (fwdZ * distance) / steps;
          resolveWorldCollisions(
            caster.state,
            PLAYER.RADIUS,
            ctx.worldData || ctx.colliders,
            prevX,
            prevZ,
          );
        }
        caster.state.yaw = yaw;
      }
      continue;
    }

    const recipients = resolveRecipients(eff, caster, primaryTarget, ctx, abMod);

    for (const target of recipients) {
      const tp = getPos(target);
      affectedPositions.push({ id: target.id, x: tp.x, z: tp.z });

      if (eff.type === 'damage') {
        const equipDmg = Number.isFinite(caster?.equipStats?.damage) ? caster.equipStats.damage : 0;
        let raw = eff.amount + equipDmg;
        if (abMod?.damagePct) {
          raw *= 1 + abMod.damagePct / 100;
        }
        const isAreaEffect =
          eff.target === 'area_enemies_self' ||
          eff.target === 'area_enemies_target' ||
          eff.target === 'area_monsters_self';
        if (isAreaEffect && tMods?.aoeDamagePct) {
          raw *= 1 + tMods.aoeDamagePct / 100;
        }
        const hpRatio = target.hp / Math.max(1, target.maxHp);
        const execThresh = eff.executeBelowHpRatio || (tMods?.executeBonusPct ? 0.35 : 0);
        if (execThresh > 0 && hpRatio < execThresh) {
          const baseExecMult = eff.executeBelowHpRatio && eff.executeMultiplier ? eff.executeMultiplier : 1.0;
          const bonusExec = tMods?.executeBonusPct ? tMods.executeBonusPct / 100 : 0;
          raw *= baseExecMult + bonusExec;
        }
        let isRear = false;
        if (eff.rearBonus && eff.rearBonus > 1) {
          const targetYaw = target.state ? target.state.yaw : target.yaw;
          if (
            isBehindTarget(
              caster.state.x,
              caster.state.z,
              tp.x,
              tp.z,
              targetYaw,
              eff.rearArcCos ?? COMBAT.REAR_ARC_COS,
            )
          ) {
            const rearBonus = eff.rearBonus + (tMods?.rearBonusPct ? tMods.rearBonusPct / 100 : 0);
            raw *= rearBonus;
            isRear = true;
            rearHitAny = true;
          }
        }
        let isEmpowered = false;
        if (activeProc && Number.isFinite(activeProc.damageMult) && activeProc.damageMult > 1) {
          raw *= activeProc.damageMult;
          isEmpowered = true;
        }
        let isCrit = false;
        if (tMods?.critChancePct > 0 && rng() * 100 < tMods.critChancePct) {
          raw *= BASE_CRIT_MULTIPLIER + (tMods.critMultBonus || 0);
          isCrit = true;
        }
        const dealt = ctx.applyDamage(caster, target, raw);
        if (dealt > 0) {
          const tags = [];
          if (isRear) tags.push(isCrit || isEmpowered ? 'BACK' : 'BACK!');
          if (isCrit) tags.push('CRIT!');
          const suffix = (tags.length > 0 ? ` ${tags.join(' ')}` : '') + (isEmpowered ? '✦' : '');
          floatingTexts.push({
            targetId: target.id,
            x: tp.x,
            z: tp.z,
            text: `-${dealt}${suffix}`,
            kind: isRear || isEmpowered || isCrit ? 'crit' : 'damage',
          });
          const totalDrain =
            (eff.lifestealRatio || 0) +
            (abMod?.lifestealBonus || 0) +
            (tMods?.lifestealPct ? tMods.lifestealPct / 100 : 0);
          if (totalDrain > 0 && !caster.dead) {
            const drained = ctx.applyHeal(caster, caster, Math.max(1, Math.round(dealt * totalDrain)));
            if (drained > 0) {
              floatingTexts.push({
                targetId: caster.id,
                x: caster.state.x,
                z: caster.state.z,
                text: `+${drained}`,
                kind: 'heal',
              });
            }
          }
        }
        continue;
      }

      if (eff.type === 'heal') {
        const equipHeal = Number.isFinite(caster?.equipStats?.healing) ? caster.equipStats.healing : 0;
        let rawHeal = eff.amount + equipHeal;
        if (abMod?.healPct) {
          rawHeal *= 1 + abMod.healPct / 100;
        }
        const isEmpowered = Boolean(
          activeProc && Number.isFinite(activeProc.healMult) && activeProc.healMult > 1,
        );
        if (isEmpowered) {
          rawHeal *= activeProc.healMult;
        }
        let isHealCrit = false;
        if (tMods?.critChancePct > 0 && rng() * 100 < tMods.critChancePct) {
          rawHeal *= BASE_CRIT_MULTIPLIER + (tMods.critMultBonus || 0);
          isHealCrit = true;
        }
        const healed = ctx.applyHeal(caster, target, rawHeal);
        floatingTexts.push({
          targetId: target.id,
          x: tp.x,
          z: tp.z,
          text: healed > 0 ? `+${healed}${isHealCrit ? ' CRIT!' : ''}${isEmpowered ? '✦' : ''}` : 'FULL',
          kind: 'heal',
        });
        continue;
      }

      if (eff.type === 'restore_mana') {
        if (target.dead) continue;
        const maxMp = Number.isFinite(target.maxMp) ? target.maxMp : 0;
        const flat = Number.isFinite(eff.amount) ? eff.amount : 0;
        const pct = Number.isFinite(eff.percentMax) ? Math.round((maxMp * eff.percentMax) / 100) : 0;
        const rawMana = Math.max(0, flat + pct);
        const restored =
          typeof ctx.applyMana === 'function'
            ? ctx.applyMana(caster, target, rawMana)
            : (() => {
                if (!Number.isFinite(target.mp) || maxMp <= 0) return 0;
                const before = target.mp;
                target.mp = Math.min(maxMp, target.mp + rawMana);
                return Math.round(target.mp - before);
              })();
        const resShort = target.classId ? getResourceSpec(target.classId).short : 'MP';
        floatingTexts.push({
          targetId: target.id,
          x: tp.x,
          z: tp.z,
          text: restored > 0 ? `+${restored} ${resShort}` : `FULL ${resShort}`,
          kind: 'mana',
        });
        continue;
      }

      if (eff.type === 'cleanse') {
        if (target.dead) continue;
        const removed = cleanseEntityEffects(target, eff.removes);
        if (removed > 0) {
          floatingTexts.push({
            targetId: target.id,
            x: tp.x,
            z: tp.z,
            text: eff.label || 'Cleansed',
            kind: 'buff',
          });
          if (eff.healOnCleanse && eff.healOnCleanse > 0) {
            const bonusHeal = ctx.applyHeal(caster, target, eff.healOnCleanse);
            if (bonusHeal > 0) {
              floatingTexts.push({
                targetId: target.id,
                x: tp.x,
                z: tp.z,
                text: `+${bonusHeal}`,
                kind: 'heal',
              });
            }
          }
        }
        continue;
      }

      if (eff.type === 'interrupt') {
        if (target.dead) continue;
        ctx.onHostileAction(caster, target);
        const baseLock = (eff.lockDuration ?? COMBAT.INTERRUPT_LOCK_SECONDS) + (abMod?.durationFlat || 0);
        const effLock = Math.round(baseLock * ccMult * 100) / 100;
        const didInterrupt =
          typeof ctx.interruptCast === 'function'
            ? ctx.interruptCast(
                target,
                caster,
                effLock,
                eff.label || 'Cast Locked',
                eff.color || '#67e8f9',
              )
            : false;
        if (didInterrupt) {
          interruptedAny = true;
          floatingTexts.push({
            targetId: target.id,
            x: tp.x,
            z: tp.z,
            text: 'INTERRUPTED!',
            kind: 'interrupt',
          });
          if (eff.bonusResource && eff.bonusResource > 0 && !caster.dead) {
            const gained =
              typeof ctx.applyMana === 'function'
                ? ctx.applyMana(caster, caster, eff.bonusResource)
                : 0;
            if (gained > 0) {
              const resShort = caster.classId ? getResourceSpec(caster.classId).short : 'MP';
              floatingTexts.push({
                targetId: caster.id,
                x: caster.state.x,
                z: caster.state.z,
                text: `+${gained} ${resShort}`,
                kind: 'mana',
              });
            }
          }
        }
        continue;
      }

      if (eff.type === 'dot' || eff.type === 'hot') {
        if (target.dead) continue;
        const dur = Math.max(eff.interval || 1, eff.duration + (abMod?.durationFlat || 0));
        let tickAmt = eff.tickAmount;
        if (eff.type === 'dot') {
          if (abMod?.dotPct) tickAmt *= 1 + abMod.dotPct / 100;
          if (tMods?.dotDamagePct) tickAmt *= 1 + tMods.dotDamagePct / 100;
        } else {
          if (abMod?.hotPct) tickAmt *= 1 + abMod.hotPct / 100;
          if (tMods?.hotHealingPct) tickAmt *= 1 + tMods.hotHealingPct / 100;
        }
        upsertTimedEffect(target, {
          id: eff.id,
          type: eff.type,
          label: eff.label,
          category: eff.category || (eff.type === 'dot' ? 'debuff' : 'buff'),
          color: eff.color || (eff.type === 'dot' ? '#a855f7' : '#6ee7b7'),
          sourceId: caster.id,
          duration: dur,
          remaining: dur,
          interval: eff.interval,
          tickTimer: eff.interval,
          tickAmount: Math.max(1, Math.round(tickAmt * 10) / 10),
          onTickProc: eff.onTickProc || null,
          appliedAt: now,
        });
        if (eff.type === 'dot') {
          ctx.onHostileAction(caster, target);
        }
        continue;
      }

      if (eff.type === 'modifier') {
        if (target.dead) continue;
        const isSlowDebuff = eff.category === 'debuff' && eff.stat === 'moveSpeed' && eff.multiplier < 1;
        const dur = Math.max(
          0.5,
          Math.round((eff.duration + (abMod?.durationFlat || 0)) * (isSlowDebuff ? ccMult : 1) * 100) / 100,
        );
        upsertTimedEffect(target, {
          id: eff.id,
          type: 'modifier',
          stat: eff.stat,
          multiplier: eff.multiplier,
          label: eff.label,
          category: eff.category || 'buff',
          color: eff.color || '#78ccff',
          sourceId: caster.id,
          duration: dur,
          remaining: dur,
          appliedAt: now,
        });
        if (eff.category === 'debuff') {
          ctx.onHostileAction(caster, target);
          floatingTexts.push({ targetId: target.id, x: tp.x, z: tp.z, text: eff.label.toUpperCase(), kind: 'status' });
        } else {
          floatingTexts.push({ targetId: target.id, x: tp.x, z: tp.z, text: eff.label, kind: 'buff' });
        }
        continue;
      }

      if (eff.type === 'stun' || eff.type === 'root' || eff.type === 'taunt') {
        if (target.dead) continue;
        const dur = Math.max(
          0.5,
          Math.round((eff.duration + (abMod?.durationFlat || 0)) * ccMult * 100) / 100,
        );
        upsertTimedEffect(target, {
          id: eff.id,
          type: eff.type,
          label: eff.label,
          category: 'debuff',
          color: eff.color || '#ffd166',
          sourceId: caster.id,
          duration: dur,
          remaining: dur,
          appliedAt: now,
        });
        ctx.onHostileAction(caster, target);
        if (eff.type === 'stun' && typeof ctx.interruptCast === 'function') {
          if (ctx.interruptCast(target, caster, 0)) {
            interruptedAny = true;
            floatingTexts.push({
              targetId: target.id,
              x: tp.x,
              z: tp.z,
              text: 'INTERRUPTED!',
              kind: 'interrupt',
            });
          }
        }
        if (eff.type === 'taunt' && target.kind === 'monster') {
          target.targetPlayerId = caster.id;
          target.aiState = 'chase';
        }
        floatingTexts.push({ targetId: target.id, x: tp.x, z: tp.z, text: `${eff.label.toUpperCase()}!`, kind: 'status' });
      }
    }
  }

  if (abMod?.selfHealOnCast > 0 && !caster.dead) {
    const healed = ctx.applyHeal(caster, caster, abMod.selfHealOnCast);
    if (healed > 0) {
      floatingTexts.push({
        targetId: caster.id,
        x: caster.state.x,
        z: caster.state.z,
        text: `+${healed}`,
        kind: 'heal',
      });
    }
  }

  return {
    fromX: startPos.x,
    fromZ: startPos.z,
    toX: primaryTarget ? getPos(primaryTarget).x : caster.state.x,
    toZ: primaryTarget ? getPos(primaryTarget).z : caster.state.z,
    endCasterX: caster.state.x,
    endCasterZ: caster.state.z,
    affectedPositions,
    floatingTexts,
    interruptedAny,
    rearHitAny,
  };
}

/**
 * Advance all active timed effects on an entity by `dt` seconds.
 * Triggers periodic DoT / HoT ticks and prunes expired effects.
 */
export function tickEntityEffects(entity, dt, ctx) {
  if (entity.dead) {
    if (entity.effects.length > 0) clearAllEffects(entity);
    return;
  }
  if (entity.effects.length === 0) return;

  const floatingTexts = [];
  for (let i = entity.effects.length - 1; i >= 0; i--) {
    const eff = entity.effects[i];
    eff.remaining -= dt;

    if (eff.type === 'dot' || eff.type === 'hot') {
      eff.tickTimer -= dt;
      if (eff.tickTimer <= 0.0001) {
        eff.tickTimer += eff.interval;
        const source = ctx.players.get(eff.sourceId) || null;
        const pos = getPos(entity);

        if (eff.type === 'dot') {
          const dealt = ctx.applyDamage(source, entity, eff.tickAmount);
          if (dealt > 0) {
            floatingTexts.push({ targetId: entity.id, x: pos.x, z: pos.z, text: `-${dealt}`, kind: 'damage' });
          }
          if (entity.dead) break; // Entity died and effects were cleared
        } else if (eff.type === 'hot') {
          const healed = ctx.applyHeal(source, entity, eff.tickAmount);
          if (healed > 0) {
            floatingTexts.push({ targetId: entity.id, x: pos.x, z: pos.z, text: `+${healed}`, kind: 'heal' });
          }
        }

        if (eff.onTickProc && source && !source.dead) {
          const procRes = tryTriggerProc(eff.onTickProc, source, ctx, ctx.rng);
          if (procRes.triggered) {
            if (procRes.floatingText) floatingTexts.push(procRes.floatingText);
            if (typeof ctx.onProcTriggered === 'function') {
              ctx.onProcTriggered(source, procRes);
            }
          }
        }
      }
    }

    if (eff.remaining <= 0) {
      entity.effects.splice(i, 1);
    }
  }

  if (floatingTexts.length > 0) {
    ctx.emitFloatingTexts(floatingTexts);
  }
}
