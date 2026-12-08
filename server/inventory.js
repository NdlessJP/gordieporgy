/**
 * Authoritative Server Inventory, Equipment, Consumable & Monster Drop Engine (Step 1)
 *
 * The server owns every bag slot, equipped slot, shared consumable cooldown, and
 * monster drop roll. Nothing in here is trusted from the client or placed into
 * world snapshots — private state is sent only to the owning player via
 * `MSG.INVENTORY_STATE` on join and whenever inventory/equipment/stats change.
 *
 * Step 1: Monster drops go straight into the killing-blow player's bag, and
 * dropped items are permanently removed. (Step 2 adds ground loot, quest item
 * rewards, persistence, and side-by-side comparison tooltips.)
 */

import {
  ABILITIES,
  CLASS_STARTER_ITEMS,
  EQUIPMENT_SLOTS,
  INVENTORY_CONFIG,
  MONSTER_DROP_TABLES,
  computeEquipmentStats,
  getArmorDamageMultiplier,
  getClassSpec,
  getItemSpec,
  getResourceSpec,
  isEquipmentType,
} from '../shared/constants.js';

const COOLDOWN_MS = INVENTORY_CONFIG.CONSUMABLE_COOLDOWN_SEC * 1000;

/**
 * Create a fresh in-memory inventory for a newly joined player.
 * When `classId` is supplied, seeds the pure-data starter loadout from
 * `CLASS_STARTER_ITEMS[classId]` (equipped class gear + starter draughts).
 * Omit `classId` to get a blank inventory (useful for isolated unit tests).
 */
export function createPlayerInventory(classId = null) {
  const inv = {
    bag: Array.from({ length: INVENTORY_CONFIG.BAG_SIZE }, () => null),
    equipment: {
      weapon: null,
      chest: null,
      boots: null,
      ring: null,
      amulet: null,
    },
    consumableCooldownEndsAt: 0,
  };

  const loadout =
    typeof classId === 'string' && Object.hasOwn(CLASS_STARTER_ITEMS, classId)
      ? CLASS_STARTER_ITEMS[classId]
      : null;

  if (loadout) {
    if (loadout.equipment && typeof loadout.equipment === 'object') {
      for (const slot of EQUIPMENT_SLOTS) {
        const itemId = loadout.equipment[slot];
        if (!itemId) continue;
        const spec = getItemSpec(itemId);
        if (spec && spec.slot === slot) {
          inv.equipment[slot] = { itemId: spec.id };
        }
      }
    }
    if (Array.isArray(loadout.bag)) {
      for (const entry of loadout.bag) {
        if (!entry || !entry.itemId) continue;
        const qty = Number.isInteger(entry.qty) && entry.qty > 0 ? entry.qty : 1;
        addItemToBag(inv.bag, entry.itemId, qty);
      }
    }
  }

  return inv;
}

/**
 * Return the quality id ('crude'|'refined'|'fine'|'relic') of the player's
 * equipped weapon, or `null` if no weapon is equipped.
 * Used solely for tinting the 3D weapon model without revealing inventory data.
 */
export function getEquippedWeaponQuality(player) {
  const w = player?.inventory?.equipment?.weapon;
  if (!w || !w.itemId) return null;
  const item = getItemSpec(w.itemId);
  return item ? item.quality : null;
}

/**
 * Recompute cached flat equipment stat bonuses on `player.equipStats`.
 */
export function updateCachedEquipStats(player) {
  player.equipStats = computeEquipmentStats(player?.inventory?.equipment);
  return player.equipStats;
}

/**
 * Find the player's primary slot-1 attack base damage (for the stats summary card).
 */
function getBasePrimaryDamage(classId) {
  const cls = getClassSpec(classId);
  if (!cls || !Array.isArray(cls.abilities)) return 0;
  for (const abId of cls.abilities) {
    const ab = ABILITIES[abId];
    if (!ab || !Array.isArray(ab.effects)) continue;
    const dmgEff = ab.effects.find((e) => e.type === 'damage' && Number.isFinite(e.amount));
    if (dmgEff) return dmgEff.amount;
  }
  return 0;
}

/**
 * Compute authoritative summary figures displayed at the bottom of the Inventory window.
 */
export function computeEffectiveStatsSummary(player) {
  const eq = player.equipStats || computeEquipmentStats(player?.inventory?.equipment);
  const res = getResourceSpec(player.classId);
  const basePrimary = getBasePrimaryDamage(player.classId);
  const talentDmgPct = player.talentMods?.damageDealtPct || 0;
  const talentHealPct = player.talentMods?.healingDonePct || 0;
  const effectiveDamage = Math.round((basePrimary + eq.damage) * (1 + talentDmgPct / 100));
  const armorMult = getArmorDamageMultiplier(eq.armor);
  const armorReductionPct = Math.round((1 - armorMult) * 1000) / 10;

  return {
    baseAttackDamage: basePrimary,
    bonusDamage: eq.damage,
    effectiveDamage,
    damageDealtPct: talentDmgPct,
    armor: eq.armor,
    armorReductionPct,
    maxHp: player.maxHp,
    bonusMaxHp: eq.maxHealth,
    maxMp: player.maxMp,
    bonusMaxMp: eq.maxMana,
    resourceLabel: res.short || res.name || 'Mana',
    healing: eq.healing,
    healingDonePct: talentHealPct,
  };
}

/**
 * Add `qty` copies of `itemId` into `bag`, stacking into existing partial stacks
 * first when stackable, then occupying empty slots.
 * Returns `{ item, added, lost }`.
 */
export function addItemToBag(bag, itemId, qty = 1) {
  const item = getItemSpec(itemId);
  if (!item || !Array.isArray(bag)) {
    return { item: null, added: 0, lost: Math.max(0, Math.floor(qty)) };
  }
  let remaining = Math.max(1, Math.floor(qty));
  const requested = remaining;

  if (item.stackable && item.maxStack > 1) {
    // 1. Fill existing stacks of the same item first
    for (let i = 0; i < bag.length && remaining > 0; i++) {
      const slot = bag[i];
      if (!slot || slot.itemId !== item.id || slot.qty >= item.maxStack) continue;
      const room = item.maxStack - slot.qty;
      const take = Math.min(room, remaining);
      slot.qty += take;
      remaining -= take;
    }
    // 2. Overflow into empty slots
    for (let i = 0; i < bag.length && remaining > 0; i++) {
      if (bag[i] !== null) continue;
      const take = Math.min(item.maxStack, remaining);
      bag[i] = { itemId: item.id, qty: take };
      remaining -= take;
    }
  } else {
    // Non-stackable equipment: 1 per empty slot
    for (let i = 0; i < bag.length && remaining > 0; i++) {
      if (bag[i] !== null) continue;
      bag[i] = { itemId: item.id, qty: 1 };
      remaining -= 1;
    }
  }

  return {
    item,
    added: requested - remaining,
    lost: remaining,
  };
}

function rollIntInclusive(min, max, rng) {
  if (max <= min) return min;
  return min + Math.floor(rng() * (max - min + 1));
}

/**
 * Roll the shared drop table for `monsterType`.
 * Returns `{ gold, items: [{ itemId, qty }] }`.
 */
export function rollMonsterDrops(monsterType, rng = Math.random) {
  const table = MONSTER_DROP_TABLES[monsterType];
  if (!table) return { gold: 0, items: [] };

  const gold = rollIntInclusive(table.gold[0], table.gold[1], rng);
  const items = [];
  for (const entry of table.drops) {
    if (rng() < entry.chance) {
      let qty = 1;
      if (Array.isArray(entry.qty)) {
        qty = rollIntInclusive(entry.qty[0], entry.qty[1], rng);
      } else if (Number.isInteger(entry.qty) && entry.qty > 1) {
        qty = entry.qty;
      }
      items.push({ itemId: entry.itemId, qty });
    }
  }
  return { gold, items };
}

/**
 * Step 1: Roll monster drop table for the player who dealt the killing blow,
 * add gold and insert items directly into their inventory.
 * Any item that does not fit emits an "Inventory full" notice and is lost.
 */
export function grantMonsterDropsToPlayer(player, monsterType, rng = Math.random) {
  const roll = rollMonsterDrops(monsterType, rng);
  const events = [];
  const gained = [];
  const lost = [];

  if (roll.gold > 0) {
    player.gold = (player.gold || 0) + roll.gold;
  }

  let notifiedFull = false;
  for (const drop of roll.items) {
    const res = addItemToBag(player.inventory.bag, drop.itemId, drop.qty);
    if (!res.item) continue;
    if (res.added > 0) {
      gained.push({ item: res.item, qty: res.added });
      const qtyLabel = res.added > 1 ? ` ×${res.added}` : '';
      events.push({
        kind: 'loot',
        itemId: res.item.id,
        quality: res.item.quality,
        message: `You got ${res.item.name}${qtyLabel}`,
      });
    }
    if (res.lost > 0) {
      lost.push({ item: res.item, qty: res.lost });
      if (!notifiedFull) {
        notifiedFull = true;
        events.push({
          kind: 'full',
          itemId: res.item.id,
          quality: res.item.quality,
          message: `Inventory full — lost ${res.item.name}`,
        });
      }
    }
  }

  return { gold: roll.gold, gained, lost, events };
}

function isValidBagIndex(slotIndex) {
  return (
    Number.isInteger(slotIndex) &&
    slotIndex >= 0 &&
    slotIndex < INVENTORY_CONFIG.BAG_SIZE
  );
}

/**
 * Equip an equipment item from `bag[slotIndex]`, swapping with whatever is
 * currently in that slot. Rejects if invalid, dead, casting, or if a swap
 * cannot return the old item to the bag.
 */
export function handleInventoryEquip(player, slotIndex) {
  if (player.dead) {
    return { ok: false, error: 'You cannot change equipment while defeated.' };
  }
  if (player.activeCast) {
    return { ok: false, error: 'Finish casting before changing equipment.' };
  }
  if (!isValidBagIndex(slotIndex)) {
    return { ok: false, error: 'Invalid bag slot.' };
  }

  const { bag, equipment } = player.inventory;
  const entry = bag[slotIndex];
  if (!entry) {
    return { ok: false, error: 'That bag slot is empty.' };
  }
  const item = getItemSpec(entry.itemId);
  if (!item || !isEquipmentType(item.type) || !item.slot) {
    return { ok: false, error: 'That item cannot be equipped.' };
  }

  const prevEquipped = equipment[item.slot];
  if (entry.qty > 1) {
    // Defensive guard if a stackable/multi-qty slot ever reached equip
    const emptyIdx = bag.findIndex((s) => s === null);
    if (prevEquipped && emptyIdx < 0) {
      return { ok: false, error: 'Inventory full — cannot swap equipped item back into bag.' };
    }
    entry.qty -= 1;
    if (prevEquipped) {
      bag[emptyIdx] = { itemId: prevEquipped.itemId, qty: 1 };
    }
  } else {
    bag[slotIndex] = prevEquipped ? { itemId: prevEquipped.itemId, qty: 1 } : null;
  }

  equipment[item.slot] = { itemId: item.id };
  updateCachedEquipStats(player);

  const swappedItem = prevEquipped ? getItemSpec(prevEquipped.itemId) : null;
  const weaponChanged = item.slot === 'weapon';
  return {
    ok: true,
    item,
    swappedItem,
    weaponChanged,
    weaponQuality: weaponChanged ? item.quality : getEquippedWeaponQuality(player),
    message: swappedItem
      ? `Equipped ${item.name} (swapped with ${swappedItem.name})`
      : `Equipped ${item.name}`,
  };
}

/**
 * Unequip an item from `equipment[slot]` back into the first empty bag slot.
 * Refuses if the 24-slot bag is full.
 */
export function handleInventoryUnequip(player, slot) {
  if (player.dead) {
    return { ok: false, error: 'You cannot change equipment while defeated.' };
  }
  if (player.activeCast) {
    return { ok: false, error: 'Finish casting before changing equipment.' };
  }
  if (typeof slot !== 'string' || !EQUIPMENT_SLOTS.includes(slot)) {
    return { ok: false, error: 'Invalid equipment slot.' };
  }

  const { bag, equipment } = player.inventory;
  const equipped = equipment[slot];
  if (!equipped) {
    return { ok: false, error: 'Nothing is equipped in that slot.' };
  }

  const emptyIdx = bag.findIndex((s) => s === null);
  if (emptyIdx < 0) {
    return { ok: false, error: 'Inventory full — cannot unequip item.' };
  }

  const item = getItemSpec(equipped.itemId);
  bag[emptyIdx] = { itemId: equipped.itemId, qty: 1 };
  equipment[slot] = null;
  updateCachedEquipStats(player);

  const weaponChanged = slot === 'weapon';
  return {
    ok: true,
    item,
    weaponChanged,
    weaponQuality: weaponChanged ? null : getEquippedWeaponQuality(player),
    message: item ? `Unequipped ${item.name}` : 'Item unequipped',
  };
}

/**
 * Use a consumable in `bag[slotIndex]`.
 * - Shares a 30-second cooldown across all consumables.
 * - Blocks health potions at full HP ("Already at full health") and mana potions
 *   at full mana ("Already at full mana") without consuming the item.
 * - Equipment `+healing` adds to the amount restored by health potions.
 */
export function handleInventoryUse(player, slotIndex, now, { applyHeal, applyMana }) {
  if (player.dead) {
    return { ok: false, error: 'You cannot use items while defeated.' };
  }
  if (!isValidBagIndex(slotIndex)) {
    return { ok: false, error: 'Invalid bag slot.' };
  }

  const { bag } = player.inventory;
  const entry = bag[slotIndex];
  if (!entry) {
    return { ok: false, error: 'That bag slot is empty.' };
  }
  const item = getItemSpec(entry.itemId);
  if (!item || item.type !== 'consumable' || !item.effect) {
    return { ok: false, error: 'That item cannot be used.' };
  }

  const cdRemaining = (player.inventory.consumableCooldownEndsAt || 0) - now;
  if (cdRemaining > 0) {
    const secs = Math.ceil(cdRemaining / 1000);
    return { ok: false, error: `Consumables on cooldown (${secs}s)` };
  }

  let restored = 0;
  let message = '';

  if (item.effect.kind === 'heal') {
    if (player.hp >= player.maxHp) {
      return { ok: false, error: 'Already at full health' };
    }
    const healingBonus = player.equipStats?.healing || 0;
    const rawHeal = item.effect.amount + healingBonus;
    restored = applyHeal(player, player, rawHeal, now);
    message = `Used ${item.name} (+${restored} health)`;
  } else if (item.effect.kind === 'mana') {
    if (player.mp >= player.maxMp) {
      return { ok: false, error: 'Already at full mana' };
    }
    restored = applyMana(player, player, item.effect.amount);
    const res = getResourceSpec(player.classId);
    const resLabel = (res.short || 'mana').toLowerCase();
    message = `Used ${item.name} (+${restored} ${resLabel})`;
  } else {
    return { ok: false, error: 'Unsupported consumable effect.' };
  }

  entry.qty -= 1;
  if (entry.qty <= 0) {
    bag[slotIndex] = null;
  }
  player.inventory.consumableCooldownEndsAt = now + COOLDOWN_MS;

  return {
    ok: true,
    item,
    effectKind: item.effect.kind,
    restored,
    cooldownMs: COOLDOWN_MS,
    message,
  };
}

/**
 * Step 1: Drop (destroy) the item stack at `bag[slotIndex]`.
 */
export function removeItemsFromBag(bag, itemId, qty) {
  let need = Math.max(1, Math.floor(qty));
  for (let i=0;i<bag.length && need>0;i++) {
    const slot=bag[i];
    if (!slot || slot.itemId!==itemId) continue;
    const take=Math.min(slot.qty, need);
    slot.qty-=take;
    need-=take;
    if (slot.qty<=0) bag[i]=null;
  }
  return need===0;
}

export function handleInventoryDrop(player, slotIndex) {
  if (player.dead) {
    return { ok: false, error: 'You cannot drop items while defeated.' };
  }
  if (!isValidBagIndex(slotIndex)) {
    return { ok: false, error: 'Invalid bag slot.' };
  }
  const { bag } = player.inventory;
  const entry = bag[slotIndex];
  if (!entry) {
    return { ok: false, error: 'That bag slot is empty.' };
  }
  const item = getItemSpec(entry.itemId);
  const qty = entry.qty;
  bag[slotIndex] = null;

  const qtyLabel = qty > 1 ? ` ×${qty}` : '';
  return {
    ok: true,
    item,
    qty,
    message: item ? `Dropped ${item.name}${qtyLabel}` : 'Dropped item',
  };
}

/**
 * Serialize a player's own private inventory, equipment, cooldown, gold, and
 * authoritative effective stats for `MSG.INVENTORY_STATE`.
 */
export function serializeInventoryState(player, now = Date.now(), events = null) {
  const inv = player.inventory;
  const eqStats = player.equipStats || computeEquipmentStats(inv.equipment);
  const cdRemainingMs = Math.max(0, (inv.consumableCooldownEndsAt || 0) - now);

  return {
    bag: inv.bag.map((slot) => (slot ? { itemId: slot.itemId, qty: slot.qty } : null)),
    equipment: {
      weapon: inv.equipment.weapon ? { itemId: inv.equipment.weapon.itemId } : null,
      chest: inv.equipment.chest ? { itemId: inv.equipment.chest.itemId } : null,
      boots: inv.equipment.boots ? { itemId: inv.equipment.boots.itemId } : null,
      ring: inv.equipment.ring ? { itemId: inv.equipment.ring.itemId } : null,
      amulet: inv.equipment.amulet ? { itemId: inv.equipment.amulet.itemId } : null,
    },
    gold: player.gold || 0,
    consumableCooldownMs: cdRemainingMs,
    consumableCooldownTotalMs: COOLDOWN_MS,
    equipStats: { ...eqStats },
    effectiveStats: computeEffectiveStatsSummary(player),
    ...(Array.isArray(events) && events.length > 0 ? { events } : {}),
  };
}
