/**
 * Dual-Pane Talent Tree Data Definitions (All 7 Playable Classes · 14 Specs)
 *
 * Pure data + compact skeleton builders matching our 10-row dual-pane layout:
 * - Left pane:  Class Tree (`36` nodes, `44` total ranks, 3 roots, 4 choice octagons, 3 capstones)
 * - Right pane: Specialization Tree (`31` nodes, `42` total ranks, 1 apex root, 4 choice octagons, 3 capstones)
 * - 2 switchable Specializations per class (`14` total specs)
 * - `templar` and `reaver` are constructed via a strict mirror helper so their graph,
 *   ranks, shapes, and every single combat modifier match identically while sporting
 *   distinct radiant vs. ashen names, descriptions, and icons.
 *
 * 100% original, IP-safe fantasy names referencing our own Verdant Realms abilities.
 */

export const VALID_TALENT_ICONS = new Set([
  'sword', 'greatsword', 'shield', 'helm', 'axe', 'anvil', 'shout', 'boot',
  'bow', 'arrow', 'quiver', 'volley', 'crosshair', 'trap', 'wind', 'leaf',
  'lantern', 'staff', 'crystal', 'frost', 'star', 'lightning', 'rift', 'blink',
  'skull', 'orb', 'curse', 'chain', 'eye', 'hourglass', 'heart', 'drop',
  'sun', 'flame', 'ash', 'crown', 'wing', 'feather', 'hammer', 'spiral',
  'diamond', 'cross', 'roar', 'fang', 'book', 'chalice', 'moon', 'rune',
]);

// ---------- Shared 10-Row Zero-Crossing Lattice Skeletons ----------

export const CLASS_SKELETON = [
  // Row 0 — 3 root keystones (3 ranks)
  { id: 'c0', row: 0, col: 1.0, shape: 'square', maxRank: 1, requires: [] },
  { id: 'c1', row: 0, col: 4.0, shape: 'square', maxRank: 1, requires: [] },
  { id: 'c2', row: 0, col: 7.0, shape: 'square', maxRank: 1, requires: [] },
  // Row 1 (3 ranks)
  { id: 'c3', row: 1, col: 1.0, shape: 'square', maxRank: 1, requires: ['c0'] },
  { id: 'c4', row: 1, col: 4.0, shape: 'circle', maxRank: 1, requires: ['c1'] },
  { id: 'c5', row: 1, col: 7.0, shape: 'circle', maxRank: 1, requires: ['c2'] },
  // Row 2 — wide fan (6 ranks)
  { id: 'c6', row: 2, col: 0.3, shape: 'square', maxRank: 1, requires: ['c3'] },
  { id: 'c7', row: 2, col: 2.1, shape: 'circle', maxRank: 1, requires: ['c3'] },
  { id: 'c8', row: 2, col: 4.0, shape: 'circle', maxRank: 2, requires: ['c4'] },
  { id: 'c9', row: 2, col: 5.9, shape: 'circle', maxRank: 1, requires: ['c5'] },
  { id: 'c10', row: 2, col: 7.7, shape: 'square', maxRank: 1, requires: ['c5'] },
  // Row 3 — converging above Gate 1 (`8 Required`, 16 upper ranks total)
  { id: 'c11', row: 3, col: 1.2, shape: 'circle', maxRank: 1, requires: ['c6', 'c7'] },
  { id: 'c12', row: 3, col: 3.0, shape: 'square', maxRank: 1, requires: ['c7', 'c8'] },
  { id: 'c13', row: 3, col: 5.0, shape: 'square', maxRank: 1, requires: ['c8', 'c9'] },
  { id: 'c14', row: 3, col: 6.8, shape: 'circle', maxRank: 1, requires: ['c9', 'c10'] },
  // --- Gate 1: 8 Required ---
  // Row 4 (4 ranks)
  { id: 'c15', row: 4, col: 0.8, shape: 'circle', maxRank: 1, requires: ['c11'] },
  { id: 'c16', row: 4, col: 2.9, shape: 'square', maxRank: 1, requires: ['c11', 'c12'] },
  { id: 'c17', row: 4, col: 5.1, shape: 'square', maxRank: 1, requires: ['c13', 'c14'] },
  { id: 'c18', row: 4, col: 7.2, shape: 'circle', maxRank: 1, requires: ['c14'] },
  // Row 5 — 3 choice octagons + 2 multi-rank circles (7 ranks)
  { id: 'c19', row: 5, col: 0.3, shape: 'choice', maxRank: 1, requires: ['c15'] },
  { id: 'c20', row: 5, col: 2.1, shape: 'circle', maxRank: 2, requires: ['c15', 'c16'] },
  { id: 'c21', row: 5, col: 4.0, shape: 'choice', maxRank: 1, requires: ['c16', 'c17'] },
  { id: 'c22', row: 5, col: 5.9, shape: 'circle', maxRank: 2, requires: ['c17', 'c18'] },
  { id: 'c23', row: 5, col: 7.7, shape: 'choice', maxRank: 1, requires: ['c18'] },
  // Row 6 — converging above Gate 2 (`18 Required`, 30 upper+mid ranks total)
  { id: 'c24', row: 6, col: 1.8, shape: 'circle', maxRank: 1, requires: ['c19', 'c20'] },
  { id: 'c25', row: 6, col: 4.0, shape: 'square', maxRank: 1, requires: ['c20', 'c21', 'c22'] },
  { id: 'c26', row: 6, col: 6.2, shape: 'circle', maxRank: 1, requires: ['c22', 'c23'] },
  // --- Gate 2: 18 Required ---
  // Row 7 (5 ranks)
  { id: 'c27', row: 7, col: 1.4, shape: 'circle', maxRank: 2, requires: ['c24'] },
  { id: 'c28', row: 7, col: 4.0, shape: 'choice', maxRank: 1, requires: ['c24', 'c25', 'c26'] },
  { id: 'c29', row: 7, col: 6.6, shape: 'circle', maxRank: 2, requires: ['c26'] },
  // Row 8 (6 ranks)
  { id: 'c30', row: 8, col: 1.8, shape: 'circle', maxRank: 2, requires: ['c27', 'c28'] },
  { id: 'c31', row: 8, col: 4.0, shape: 'circle', maxRank: 2, requires: ['c28'] },
  { id: 'c32', row: 8, col: 6.2, shape: 'circle', maxRank: 2, requires: ['c28', 'c29'] },
  // Row 9 — 3 Capstones (3 ranks -> 44 total)
  { id: 'c33', row: 9, col: 1.8, shape: 'square', maxRank: 1, requires: ['c30'], capstone: true },
  { id: 'c34', row: 9, col: 4.0, shape: 'square', maxRank: 1, requires: ['c31'], capstone: true },
  { id: 'c35', row: 9, col: 6.2, shape: 'square', maxRank: 1, requires: ['c32'], capstone: true },
];

export const SPEC_SKELETON = [
  // Row 0 — single apex keystone (1 rank)
  { id: 's0', row: 0, col: 4.0, shape: 'square', maxRank: 1, requires: [] },
  // Row 1 (2 ranks)
  { id: 's1', row: 1, col: 2.5, shape: 'square', maxRank: 1, requires: ['s0'] },
  { id: 's2', row: 1, col: 5.5, shape: 'square', maxRank: 1, requires: ['s0'] },
  // Row 2 (6 ranks)
  { id: 's3', row: 2, col: 1.4, shape: 'circle', maxRank: 2, requires: ['s1'] },
  { id: 's4', row: 2, col: 4.0, shape: 'circle', maxRank: 2, requires: ['s1', 's2'] },
  { id: 's5', row: 2, col: 6.6, shape: 'circle', maxRank: 2, requires: ['s2'] },
  // Row 3 — converging above Gate 1 (`8 Required`, 13 upper ranks total)
  { id: 's6', row: 3, col: 0.9, shape: 'circle', maxRank: 1, requires: ['s3'] },
  { id: 's7', row: 3, col: 3.0, shape: 'square', maxRank: 1, requires: ['s3', 's4'] },
  { id: 's8', row: 3, col: 5.0, shape: 'square', maxRank: 1, requires: ['s4', 's5'] },
  { id: 's9', row: 3, col: 7.1, shape: 'circle', maxRank: 1, requires: ['s5'] },
  // --- Gate 1: 8 Required ---
  // Row 4 (6 ranks)
  { id: 's10', row: 4, col: 0.8, shape: 'square', maxRank: 1, requires: ['s6'] },
  { id: 's11', row: 4, col: 2.9, shape: 'circle', maxRank: 2, requires: ['s6', 's7'] },
  { id: 's12', row: 4, col: 5.1, shape: 'circle', maxRank: 2, requires: ['s8', 's9'] },
  { id: 's13', row: 4, col: 7.2, shape: 'square', maxRank: 1, requires: ['s9'] },
  // Row 5 (5 ranks)
  { id: 's14', row: 5, col: 0.3, shape: 'choice', maxRank: 1, requires: ['s10'] },
  { id: 's15', row: 5, col: 2.1, shape: 'circle', maxRank: 1, requires: ['s10', 's11'] },
  { id: 's16', row: 5, col: 4.0, shape: 'square', maxRank: 1, requires: ['s11', 's12'] },
  { id: 's17', row: 5, col: 5.9, shape: 'circle', maxRank: 1, requires: ['s12', 's13'] },
  { id: 's18', row: 5, col: 7.7, shape: 'choice', maxRank: 1, requires: ['s13'] },
  // Row 6 — above Gate 2 (`18 Required`, 29 upper+mid ranks total)
  { id: 's19', row: 6, col: 1.8, shape: 'circle', maxRank: 2, requires: ['s14', 's15'] },
  { id: 's20', row: 6, col: 4.0, shape: 'choice', maxRank: 1, requires: ['s15', 's16', 's17'] },
  { id: 's21', row: 6, col: 6.2, shape: 'circle', maxRank: 2, requires: ['s17', 's18'] },
  // --- Gate 2: 18 Required ---
  // Row 7 (5 ranks)
  { id: 's22', row: 7, col: 1.5, shape: 'circle', maxRank: 2, requires: ['s19'] },
  { id: 's23', row: 7, col: 4.0, shape: 'square', maxRank: 1, requires: ['s19', 's20', 's21'] },
  { id: 's24', row: 7, col: 6.5, shape: 'circle', maxRank: 2, requires: ['s21'] },
  // Row 8 (5 ranks)
  { id: 's25', row: 8, col: 1.8, shape: 'circle', maxRank: 2, requires: ['s22', 's23'] },
  { id: 's26', row: 8, col: 4.0, shape: 'choice', maxRank: 1, requires: ['s23'] },
  { id: 's27', row: 8, col: 6.2, shape: 'circle', maxRank: 2, requires: ['s23', 's24'] },
  // Row 9 — 3 Capstones (3 ranks -> 42 total)
  { id: 's28', row: 9, col: 1.8, shape: 'square', maxRank: 1, requires: ['s25'], capstone: true },
  { id: 's29', row: 9, col: 4.0, shape: 'square', maxRank: 1, requires: ['s26'], capstone: true },
  { id: 's30', row: 9, col: 6.2, shape: 'square', maxRank: 1, requires: ['s27'], capstone: true },
];

// Compact shorthand constructors (per-rank `mods` scale linearly with invested rank)
const n = (name, icon, tint, flavor, mods) => ({ name, icon, tint, flavor, mods });
const ab = (abilityId, patch) => ({ abilityMods: { [abilityId]: patch } });
const mix = (...parts) => {
  const out = {};
  for (const p of parts) {
    for (const [k, v] of Object.entries(p)) {
      if (k === 'abilityMods') {
        out.abilityMods = out.abilityMods || {};
        for (const [aid, ap] of Object.entries(v)) {
          out.abilityMods[aid] = { ...(out.abilityMods[aid] || {}), ...ap };
        }
      } else {
        out[k] = (out[k] || 0) + v;
      }
    }
  }
  return out;
};
const ch = (optA, optB) => ({
  choice: [
    { id: 'a', name: optA[0], icon: optA[1], tint: optA[2], flavor: optA[3], mods: optA[4] },
    { id: 'b', name: optB[0], icon: optB[1], tint: optB[2], flavor: optB[3], mods: optB[4] },
  ],
});

function hydrateTree(skeleton, defs, meta) {
  if (defs.length !== skeleton.length) {
    throw new Error(`Tree "${meta.id}" expected ${skeleton.length} node defs, got ${defs.length}.`);
  }
  const nodes = skeleton.map((slot, i) => {
    const d = defs[i];
    if (slot.shape === 'choice') {
      if (!d || !Array.isArray(d.choice) || d.choice.length !== 2) {
        throw new Error(`Tree "${meta.id}" node ${slot.id} must be a choice pair.`);
      }
      return {
        ...slot,
        options: d.choice,
      };
    }
    return {
      ...slot,
      name: d.name,
      icon: d.icon,
      tint: d.tint,
      flavor: d.flavor,
      mods: d.mods,
    };
  });
  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]));
  return { ...meta, nodes, byId };
}

/**
 * Remap every ability key inside a node's `mods` so Reaver mirrors Templar
 * with 100% numeric identity.
 */
function remapAbilityMods(mods, abilityMap) {
  if (!mods) return {};
  const out = {};
  for (const [k, v] of Object.entries(mods)) {
    if (k === 'abilityMods') {
      out.abilityMods = {};
      for (const [aid, patch] of Object.entries(v)) {
        const mapped = abilityMap[aid] || aid;
        out.abilityMods[mapped] = { ...patch };
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

function buildMirroredDefs(sourceDefs, skinList, abilityMap) {
  if (sourceDefs.length !== skinList.length) {
    throw new Error(`Mirror skin length mismatch: ${sourceDefs.length} vs ${skinList.length}`);
  }
  return sourceDefs.map((src, i) => {
    const sk = skinList[i];
    if (src.choice) {
      return {
        choice: [
          {
            id: 'a',
            name: sk[0][0],
            icon: sk[0][1],
            tint: sk[0][2],
            flavor: sk[0][3],
            mods: remapAbilityMods(src.choice[0].mods, abilityMap),
          },
          {
            id: 'b',
            name: sk[1][0],
            icon: sk[1][1],
            tint: sk[1][2],
            flavor: sk[1][3],
            mods: remapAbilityMods(src.choice[1].mods, abilityMap),
          },
        ],
      };
    }
    return {
      name: sk[0],
      icon: sk[1],
      tint: sk[2],
      flavor: sk[3],
      mods: remapAbilityMods(src.mods, abilityMap),
    };
  });
}

// ---------- Default Recommended Order Presets (valid up to 30 pts) ----------

const DEFAULT_CLASS_ORDER = [
  ['c0', 1], ['c3', 1], ['c6', 1], ['c7', 1], ['c11', 1],
  ['c1', 1], ['c4', 1], ['c8', 2], ['c12', 1],
  ['c15', 1], ['c16', 1], ['c19', 1, 0], ['c20', 2], ['c24', 1],
  ['c21', 1, 0], ['c25', 1],
  ['c27', 2], ['c30', 2], ['c33', 1],
  ['c28', 1, 0], ['c31', 2], ['c34', 1],
  ['c2', 1], ['c5', 1], ['c9', 1],
];

const DEFAULT_SPEC_ORDER = [
  ['s0', 1], ['s1', 1], ['s2', 1], ['s3', 2], ['s4', 2], ['s7', 1],
  ['s6', 1], ['s10', 1], ['s11', 2], ['s14', 1, 0], ['s15', 1],
  ['s16', 1], ['s19', 2], ['s20', 1, 0],
  ['s23', 1], ['s26', 1, 0], ['s29', 1],
  ['s25', 2], ['s28', 1],
  ['s22', 2], ['s5', 2], ['s8', 1], ['s12', 2],
];

// ============================================================================
// 1. WARRIOR — Soldier's Discipline | Specs: Bastion & Breaker
// ============================================================================

const warriorClassDefs = [
  // R0
  n('Honed Bladework', 'sword', '#f97316', 'Sharpens your foundational opening swing.', ab('heavy_slash', { damagePct: 10 })),
  n('Iron Sinew', 'heart', '#ef4444', 'Conditioned resilience forged in frontline skirmishes.', { maxHpFlat: 24 }),
  n('Battle Footing', 'boot', '#f59e0b', 'Balanced stride keeps pace with fleeing foes.', { moveSpeedPct: 6 }),
  // R1
  n('Furious Momentum', 'axe', '#f97316', 'Follow-through momentum generates extra Grit.', ab('heavy_slash', { resourceGainFlat: 5 })),
  n('Tempered Plate', 'shield', '#d97706', 'Reinforced pauldrons dull incoming blows.', { damageTakenPct: -4 }),
  n('Booming Lungs', 'shout', '#eab308', 'Your war-cry carries farther across the field.', ab('goading_shout', { radiusFlat: 2.5, cooldownFlat: -1.2 })),
  // R2
  n('Sweeping Heavy Slash', 'greatsword', '#fb923c', 'Extended blade reach catches wary targets.', ab('heavy_slash', { rangeFlat: 0.8, damagePct: 8 })),
  n('Sharpened Rhythm', 'hourglass', '#f59e0b', 'Faster cadence between martial strikes.', { hastePct: 5 }),
  n('Stalwart Frame', 'helm', '#dc2626', 'Heavy armor training bolsters maximum health.', { maxHpPct: 5 }),
  n('Grit Wellspring', 'drop', '#f97316', 'Steady resolve slows Grit loss between skirmishes.', { maxMpFlat: 15, resourceRegenPct: 12 }),
  n('Charging Stride', 'wind', '#fbbf24', 'Bull Rush explodes forward from farther away.', ab('bull_rush', { rangeFlat: 3.5, cooldownFlat: -1.5 })),
  // R3
  n('Merciless Edge', 'crosshair', '#ef4444', 'Trained eye finds seams in enemy armor.', { critChancePct: 5 }),
  n('Brace Reflex', 'shield', '#f59e0b', 'Snapping Iron Brace into position costs less Grit.', ab('iron_brace', { costFlat: -6, durationFlat: 1.0 })),
  n('Disciplined Guard', 'anvil', '#d97706', 'Absorbing blows sustains your breathing.', ab('iron_brace', { selfHealOnCast: 12 })),
  n('Swift Pommel', 'hammer', '#eab308', 'Ready your hilt faster to shut down casters.', ab('pommel_strike', { cooldownFlat: -2.0, rangeFlat: 0.9 })),
  // --- Gate 1: 8 Required ---
  // R4
  n('Cleaving Might', 'axe', '#f97316', 'Put your whole shoulder behind wide strikes.', { aoeDamagePct: 10, damageDealtPct: 4 }),
  n('Thunderous Rush', 'lightning', '#fb923c', 'Bull Rush slams hard enough to rattle bone.', ab('bull_rush', { damagePct: 18, costFlat: -5 })),
  n('Taunting Cadence', 'roar', '#f59e0b', 'Goading Shout demands attention longer.', ab('goading_shout', { durationFlat: 1.5, costFlat: -4 })),
  n('Field Stamina', 'leaf', '#22c55e', 'Recover health steadily through combat grit.', { lifestealPct: 4 }),
  // R5 (3 choices)
  ch(
    ['Flanking Feint', 'fang', '#ef4444', 'Punish exposed backs with cruel melee precision.', { rearBonusPct: 12 }],
    ['Crushing Tempo', 'hourglass', '#f97316', 'Accelerate every swing and cooldown cycle.', { hastePct: 8 }],
  ),
  n('Veterans Vigor', 'heart', '#dc2626', 'Battle-hardened vitality scales with every rank.', { maxHpFlat: 22, damageTakenPct: -2 }),
  ch(
    ['Stonewall Oath', 'shield', '#d97706', 'Trade aggression for unwavering guard.', { damageTakenPct: -6, maxHpFlat: 20 }],
    ['Vanguard Drive', 'boot', '#f59e0b', 'Close distances rapidly across open ground.', { moveSpeedPct: 10, cooldownReductionPct: 5 }],
  ),
  n('Seasoned Surge', 'star', '#fbbf24', 'Heightened instincts awaken reactive surges more often.', { procChanceBonus: 0.06 }),
  ch(
    ['Ringing Interrupt', 'shout', '#eab308', 'Pommel Strike locks casters down longer.', mix(ab('pommel_strike', { durationFlat: 1.5, damagePct: 25 }), { ccDurationPct: 10 })],
    ['Efficient Grip', 'rune', '#f59e0b', 'Conserve Grit across every martial technique.', { costReductionPct: 10 }],
  ),
  // R6
  n('Executioner Eye', 'sword', '#ef4444', 'Deal extra damage to wounded foes.', { executeBonusPct: 12, critChancePct: 3 }),
  n('Steadfast Banner', 'crown', '#f59e0b', 'Stand Firm rallies sooner in pitched fights.', ab('stand_firm', { cooldownFlat: -12, selfHealOnCast: 18 })),
  n('Unrelenting Will', 'anvil', '#d97706', 'Extend stun and control effects on enemies.', { ccDurationPct: 15, maxMpFlat: 15 }),
  // --- Gate 2: 18 Required ---
  // R7
  n('Steel Mastery', 'greatsword', '#f97316', 'Broad mastery over heavy melee warfare.', { damageDealtPct: 5, critMultBonus: 0.1 }),
  ch(
    ['Bloodied Resolve', 'drop', '#ef4444', 'Siphon vitality from every heavy strike.', { lifestealPct: 7, maxHpPct: 4 }],
    ['Tactician Pace', 'hourglass', '#fbbf24', 'Trim cooldowns across your entire kit.', { cooldownReductionPct: 8, hastePct: 5 }],
  ),
  n('Warplate Bulk', 'helm', '#d97706', 'Layered plates deflect crushing impacts.', { damageTakenPct: -3, maxHpPct: 4 }),
  // R8
  n('Savage Leverage', 'axe', '#ef4444', 'Punishing critical blows cleave deeper.', { critChancePct: 4, damageDealtPct: 4 }),
  n('Rallying Breath', 'heart', '#f59e0b', 'Stand Firm bolsters endurance and Grit.', mix(ab('stand_firm', { resourceGainFlat: 10, durationFlat: 1.5 }), { healingDonePct: 8 })),
  n('Fortified Stride', 'shield', '#d97706', 'March through chaos unshaken.', { maxHpFlat: 25, moveSpeedPct: 4 }),
  // R9 — 3 Capstones
  n('Titan Cleaver', 'greatsword', '#fb923c', 'Capstone: Heavy Slash and Bull Rush strike with overwhelming force.', mix(ab('heavy_slash', { damagePct: 24, resourceGainFlat: 6 }), ab('bull_rush', { damagePct: 22 }), { critMultBonus: 0.25 })),
  n('Unyielding Paragon', 'crown', '#fbbf24', 'Capstone: Stand Firm becomes an unbreakable fortress of vitality.', mix(ab('stand_firm', { cooldownFlat: -15, durationFlat: 3.0, selfHealOnCast: 35 }), { maxHpPct: 10, damageTakenPct: -5 })),
  n('Warlord Instinct', 'roar', '#ef4444', 'Capstone: Relentless cadence accelerates every shout, swing, and surge.', { hastePct: 12, cooldownReductionPct: 10, procChanceBonus: 0.1, damageDealtPct: 6 }),
];

const warriorBastionDefs = [
  n('Bastion Stance', 'shield', '#f59e0b', 'Adopt a fortress guard, hardening armor and threat.', { damageTakenPct: -6, maxHpFlat: 30 }),
  n('Shielded Bash', 'anvil', '#d97706', 'Iron Brace strikes steady, lasting longer per cast.', ab('iron_brace', { durationFlat: 1.5, cooldownFlat: -1.0 })),
  n('Commanding Voice', 'shout', '#eab308', 'Goading Shout rattles nearby foes harder.', ab('goading_shout', { damagePct: 20, radiusFlat: 2.0 })),
  n('Riveted Greaves', 'helm', '#d97706', 'Extra plating lifts total maximum health.', { maxHpPct: 5 }),
  n('Measured Swing', 'sword', '#f59e0b', 'Controlled Heavy Slash yields steadier Grit.', ab('heavy_slash', { resourceGainFlat: 4, damagePct: 5 })),
  n('Stoic Recovery', 'heart', '#22c55e', 'Bolsters all self-healing and brace mends.', { healingDonePct: 10 }),
  n('Deflecting Rim', 'shield', '#fbbf24', 'Glancing blows lose their sting.', { damageTakenPct: -4 }),
  n('Brace Renewal', 'cross', '#f59e0b', 'Activating Iron Brace knits shallow wounds.', ab('iron_brace', { selfHealOnCast: 20 })),
  n('Shockwave Charge', 'boot', '#fb923c', 'Bull Rush slams home with firmer control.', ab('bull_rush', { cooldownFlat: -1.8, durationFlat: 0.6 })),
  n('Grit Reserve', 'drop', '#d97706', 'Deepen your Grit pool for emergency braces.', { maxMpFlat: 25 }),
  // Gate 1
  n('Fortress Wall', 'anvil', '#f59e0b', 'Stand Firm fortifies your body longer.', ab('stand_firm', { durationFlat: 2.5, cooldownFlat: -10 })),
  n('Phalanx Rhythm', 'hourglass', '#eab308', 'Tighter rotation between guard and counter.', { cooldownReductionPct: 4, hastePct: 3 }),
  n('Thornguard Steel', 'axe', '#f97316', 'Counter-blows punish surrounded foes.', { aoeDamagePct: 10, damageTakenPct: -2 }),
  n('Hilt Lock', 'hammer', '#d97706', 'Pommel Strike locks down enemy spells with authority.', ab('pommel_strike', { cooldownFlat: -2.0, durationFlat: 1.0 })),
  ch(
    ['Bulwark Mend', 'heart', '#22c55e', 'Heavy Slash siphons a pulse of self-sustain.', ab('heavy_slash', { selfHealOnCast: 7 })],
    ['Iron Economy', 'rune', '#f59e0b', 'Reduce Grit costs across every defensive skill.', { costReductionPct: 14 }],
  ),
  n('Challenge Echo', 'roar', '#eab308', 'Goading Shout recharges swiftly to hold packs.', ab('goading_shout', { cooldownFlat: -1.8, costFlat: -5 })),
  n('Stalwart Anchor', 'shield', '#fbbf24', 'Unshakable poise raises armor and vitality.', { maxHpFlat: 35, damageTakenPct: -5 }),
  n('Calm Focus', 'eye', '#d97706', 'Higher surge frequency keeps braces rolling.', { procChanceBonus: 0.08 }),
  ch(
    ['Stride of Iron', 'boot', '#f59e0b', 'Move briskly despite full tower plate.', { moveSpeedPct: 12 }],
    ['Vengeful Counter', 'sword', '#ef4444', 'Turn defense into sharpened counter-strikes.', { damageDealtPct: 9 }],
  ),
  n('Living Rampart', 'helm', '#d97706', 'Stalwart layers amplify max HP and healing.', { maxHpPct: 4, healingDonePct: 7 }),
  ch(
    ['Warding Cry', 'shout', '#fbbf24', 'Goading Shout restores health on impact.', ab('goading_shout', { selfHealOnCast: 18, radiusFlat: 2.0 })],
    ['Battering Ram', 'lightning', '#f97316', 'Bull Rush extends stun and slashes cooldown.', ab('bull_rush', { cooldownFlat: -2.5, damagePct: 20 })],
  ),
  n('Hardened Core', 'diamond', '#f59e0b', 'Shrug off relentless incoming damage.', { damageTakenPct: -3, resourceRegenPct: 10 }),
  // Gate 2
  n('Aegis Plate', 'shield', '#fbbf24', 'Masterwork forging cuts damage received.', { damageTakenPct: -3, maxHpFlat: 24 }),
  n('Citadel Vow', 'crown', '#f59e0b', 'Iron Brace cycles nearly without interruption.', ab('iron_brace', { cooldownFlat: -1.5, costFlat: -6, selfHealOnCast: 16 })),
  n('Enduring Pulse', 'heart', '#22c55e', 'Steady lifesteal anchors long boss fights.', { lifestealPct: 5, healingDonePct: 6 }),
  n('Sentinel Weight', 'anvil', '#d97706', 'Punish foes locked down by your stuns.', { ccDurationPct: 10, damageDealtPct: 4 }),
  ch(
    ['Immortal Stand', 'crown', '#fbbf24', 'Stand Firm heals massively and cuts cooldown.', ab('stand_firm', { cooldownFlat: -18, selfHealOnCast: 55 })],
    ['Relentless Shield', 'shield', '#f59e0b', 'Permanent flat armor & rapid global cooldowns.', { damageTakenPct: -7, hastePct: 8 }],
  ),
  n('Sovereign Guard', 'helm', '#eab308', 'Massive health reserve resists spike damage.', { maxHpPct: 6 }),
  // Capstones
  n('Unbreakable Keep', 'shield', '#fbbf24', 'Capstone: Become a living fortress of steel and resolve.', { maxHpPct: 12, damageTakenPct: -10, healingDonePct: 15 }),
  n('Heart of the Wall', 'crown', '#f59e0b', 'Capstone: Iron Brace & Stand Firm surge with healing and speed.', mix(ab('iron_brace', { durationFlat: 2.0, selfHealOnCast: 25 }), ab('stand_firm', { cooldownFlat: -15, durationFlat: 3.0 }), { maxMpFlat: 20 })),
  n('Earthshaker Marshal', 'roar', '#f97316', 'Capstone: Command the entire battlefield with crushing shouts and charges.', mix(ab('goading_shout', { damagePct: 45, radiusFlat: 4.0 }), ab('bull_rush', { damagePct: 35, rangeFlat: 4.0 }), { ccDurationPct: 20 })),
];

const warriorBreakerDefs = [
  n('Breaker Fervor', 'axe', '#ef4444', 'Embrace ferocious two-handed momentum.', { damageDealtPct: 8, critChancePct: 4 }),
  n('Splitting Arc', 'greatsword', '#f97316', 'Heavy Slash tears through soft defenses.', ab('heavy_slash', { damagePct: 15 })),
  n('Wild Rush', 'lightning', '#fb923c', 'Bull Rush crashes like a falling boulder.', ab('bull_rush', { damagePct: 20, rangeFlat: 2.5 })),
  n('Rending Tempo', 'hourglass', '#ef4444', 'Strike faster to pile on relentless pressure.', { hastePct: 5 }),
  n('Keen Carnage', 'crosshair', '#dc2626', 'Critical hits land with terrifying regularity.', { critChancePct: 4 }),
  n('Fury Fuel', 'flame', '#f97316', 'Heavy Slash floods your bar with extra Grit.', ab('heavy_slash', { resourceGainFlat: 5 })),
  n('Overpowering Grip', 'anvil', '#ef4444', 'Critical strikes deal magnified damage.', { critMultBonus: 0.15 }),
  n('Shatter Cry', 'shout', '#f97316', 'Goading Shout damages nearby foes harder.', ab('goading_shout', { damagePct: 25, cooldownFlat: -1.5 })),
  n('Backbreaker', 'fang', '#dc2626', 'Punish turning foes from behind.', { rearBonusPct: 14 }),
  n('Bloodrush', 'drop', '#ef4444', 'Aggressive blows mend scrapes in melee.', { lifestealPct: 5 }),
  // Gate 1
  n('Warbringer Charge', 'boot', '#f97316', 'Bull Rush recovers rapidly for constant dives.', ab('bull_rush', { cooldownFlat: -2.5, costFlat: -8 })),
  n('Brutal Precision', 'sword', '#ef4444', 'Elevates all offensive output per rank.', { damageDealtPct: 5, executeBonusPct: 6 }),
  n('Cyclone Sweeps', 'wind', '#fb923c', 'Area blows devastate clustered packs.', { aoeDamagePct: 12 }),
  n('Crushing Pommel', 'hammer', '#dc2626', 'Pommel Strike hits hard while interrupting.', ab('pommel_strike', { damagePct: 45, cooldownFlat: -2.0 })),
  ch(
    ['Reckless Edge', 'axe', '#ef4444', 'Massive critical damage multiplier.', { critMultBonus: 0.28, critChancePct: 4 }],
    ['Whirlwind Pace', 'hourglass', '#f97316', 'Blistering haste accelerates every strike.', { hastePct: 12 }],
  ),
  n('Deep Wounds', 'drop', '#dc2626', 'Amplifies sustained bleed and pressure damage.', { dotDamagePct: 18, damageDealtPct: 5 }),
  n('Surge Hunter', 'star', '#fbbf24', 'Trigger reactive surges dramatically more often.', { procChanceBonus: 0.12 }),
  n('Cheap Aggression', 'rune', '#f97316', 'Reduce Grit expenses across offensive spenders.', { costReductionPct: 12 }),
  ch(
    ['Hunter Stride', 'boot', '#fb923c', 'Sprint after targets trying to kite away.', { moveSpeedPct: 12, maxMpFlat: 15 }],
    ['Iron Thirst', 'heart', '#ef4444', 'Heal aggressively through raw melee damage.', { lifestealPct: 8 }],
  ),
  n('Guillotine Weight', 'greatsword', '#dc2626', 'Low-health enemies fall swiftly.', { executeBonusPct: 10, critChancePct: 3 }),
  ch(
    ['Frenzied Banner', 'crown', '#f97316', 'Stand Firm grants huge Grit and recovers faster.', ab('stand_firm', { cooldownFlat: -16, resourceGainFlat: 25 })],
    ['Counter Brace', 'shield', '#ef4444', 'Iron Brace stays cheap and heals slightly.', ab('iron_brace', { costFlat: -10, selfHealOnCast: 22 })],
  ),
  n('Relentless Edge', 'axe', '#ef4444', 'Haste and raw steel power combined.', { damageDealtPct: 4, hastePct: 4 }),
  // Gate 2
  n('Juggernaut Blows', 'anvil', '#dc2626', 'Devastating power behind every swing.', { damageDealtPct: 6, maxHpFlat: 18 }),
  n('Sundering Slash', 'greatsword', '#ef4444', 'Heavy Slash becomes a fearsome core nuke.', ab('heavy_slash', { damagePct: 26, rangeFlat: 0.8 })),
  n('Apex Hunter', 'crosshair', '#f97316', 'Heightened critical frequency and impact.', { critChancePct: 5, critMultBonus: 0.1 }),
  n('Red Tide', 'flame', '#dc2626', 'Shorter cooldowns fuel endless assault.', { cooldownReductionPct: 6, damageDealtPct: 4 }),
  ch(
    ['Finisher Vow', 'fang', '#ef4444', 'Massive execute bonus against wounded prey.', { executeBonusPct: 25, critChancePct: 5 }],
    ['Shock Assault', 'lightning', '#f97316', 'Bull Rush obliterates targets on impact.', ab('bull_rush', { damagePct: 45, cooldownFlat: -2.0 })],
  ),
  n('Berserk Stamina', 'drop', '#ef4444', 'Sustain through sheer violence.', { lifestealPct: 5, maxHpPct: 4 }),
  // Capstones
  n('Sundering Colossal', 'greatsword', '#ef4444', 'Capstone: Heavy Slash hits like a siege engine with lethal crits.', mix(ab('heavy_slash', { damagePct: 35, resourceGainFlat: 8 }), { critChancePct: 8, critMultBonus: 0.3 })),
  n('Crimson Tempest', 'flame', '#f97316', 'Capstone: Unstoppable haste, cooldown flow, and blood-fueled sustain.', { hastePct: 15, cooldownReductionPct: 10, lifestealPct: 10, damageDealtPct: 8 }),
  n('Cataclysm Charge', 'lightning', '#fbbf24', 'Capstone: Bull Rush & Goading Shout erupt across a vast radius.', mix(ab('bull_rush', { damagePct: 50, rangeFlat: 5.0, cooldownFlat: -2.5 }), ab('goading_shout', { damagePct: 45, radiusFlat: 3.5 }), { aoeDamagePct: 18 })),
];

// ============================================================================
// 2. RANGER — Wayfarer's Craft | Specs: Deadeye & Galehunter
// ============================================================================

const rangerClassDefs = [
  n('Featherweight Draw', 'bow', '#22c55e', 'Smooth recurve pull sharpens Quick Shot.', ab('quick_shot', { damagePct: 10 })),
  n('Trail Toughness', 'leaf', '#10b981', 'Life in the wilds builds wiry stamina.', { maxHpFlat: 20 }),
  n('Windstep Gait', 'boot', '#14b8a6', 'Fleet footwork across meadow and ridge.', { moveSpeedPct: 7 }),
  n('Brisk Nocking', 'arrow', '#22c55e', 'Quick Shot restores bonus Vigor per loose.', ab('quick_shot', { resourceGainFlat: 5 })),
  n('Camouflage Cloak', 'feather', '#059669', 'Layered pelts blunt incoming blows.', { damageTakenPct: -4 }),
  n('Deep Quiver', 'quiver', '#14b8a6', 'Room for extra fletching expands max Vigor.', { maxMpFlat: 15, resourceRegenPct: 12 }),
  n('Long-Limb Yew', 'crosshair', '#4ade80', 'Extend the firing range of Quick Shot.', ab('quick_shot', { rangeFlat: 3.0, damagePct: 6 })),
  n('Steady Cadence', 'hourglass', '#22c55e', 'Snappier bowstring recovery between shots.', { hastePct: 5 }),
  n('Ranger Grit', 'heart', '#10b981', 'Endure ambushes far from camp.', { maxHpPct: 5 }),
  n('Barbed Fletching', 'trap', '#14b8a6', 'Hobble Shot binds prey longer at lower cost.', ab('hobble_shot', { durationFlat: 1.2, costFlat: -4 })),
  n('Silencing Shaft', 'wind', '#2dd4bf', 'Muzzle Shot cycles sooner against casters.', ab('muzzle_shot', { cooldownFlat: -2.0, rangeFlat: 2.5 })),
  n('Hawk Focus', 'eye', '#22c55e', 'Pick out vitals at distance.', { critChancePct: 5 }),
  n('Heavy Bowstring', 'bow', '#16a34a', 'Full Draw packs heavier punch.', ab('full_draw', { damagePct: 12, rangeFlat: 2.0 })),
  n('Broad Volley', 'volley', '#14b8a6', 'Arrow Rain blankets a wider circle.', ab('arrow_rain', { radiusFlat: 1.8, costFlat: -5 })),
  n('Herb Salve', 'leaf', '#22c55e', 'Field poultices mend wounds passively.', { lifestealPct: 4 }),
  // Gate 1
  n('True Sight', 'crosshair', '#4ade80', 'Precision shooting boosts all outgoing damage.', { damageDealtPct: 5, critChancePct: 3 }),
  n('Snare Mastery', 'chain', '#10b981', 'Hobble Shot strikes harder and reaches farther.', ab('hobble_shot', { damagePct: 20, rangeFlat: 3.0 })),
  n('Skyward Arc', 'arrow', '#14b8a6', 'Arrow Rain drops sooner and hits harder.', ab('arrow_rain', { castTimePct: -15, damagePct: 12 })),
  n('Breezeborn', 'feather', '#2dd4bf', 'Regenerate Vigor swiftly in long chases.', { resourceRegenPct: 16 }),
  ch(
    ['Ambusher Angle', 'fang', '#22c55e', 'Punish exposed backs with pinpoint shots.', { rearBonusPct: 14 }],
    ['Fleet Draw', 'hourglass', '#14b8a6', 'Fluid firing cadence accelerates casts.', { hastePct: 8 }],
  ),
  n('Wilds Conditioning', 'heart', '#10b981', 'Tough hide and agility preserve health.', { maxHpFlat: 18, damageTakenPct: -2 }),
  ch(
    ['Strider Pace', 'boot', '#2dd4bf', 'Outrun pursuing predators effortlessly.', { moveSpeedPct: 11 }],
    ['Stalker Ward', 'shield', '#059669', 'Hunker down to reduce damage taken.', { damageTakenPct: -6, maxHpFlat: 18 }],
  ),
  n('Keen Instinct', 'star', '#fde047', 'Reactive procs awaken far more reliably.', { procChanceBonus: 0.06 }),
  ch(
    ['Gag Arrow', 'wind', '#14b8a6', 'Muzzle Shot locks casting longer.', mix(ab('muzzle_shot', { durationFlat: 1.5, damagePct: 25 }), { ccDurationPct: 10 })],
    ['Spare Arrows', 'quiver', '#22c55e', 'Trim Vigor costs across every shot.', { costReductionPct: 10 }],
  ),
  n('Mercy Shot', 'arrow', '#4ade80', 'Drop wounded targets decisively.', { executeBonusPct: 14 }),
  n('Tailwind Quiver', 'crown', '#14b8a6', 'Gale Quiver refreshes faster between fights.', ab('gale_quiver', { cooldownFlat: -12, resourceGainFlat: 15 })),
  n('Pinning Barbs', 'trap', '#10b981', 'Snares and locks cling stubbornly.', { ccDurationPct: 16 }),
  // Gate 2
  n('Heartwood Recurve', 'bow', '#22c55e', 'Raw draw weight amplifies every arrow.', { damageDealtPct: 5, critMultBonus: 0.1 }),
  ch(
    ['Leech Sap', 'drop', '#10b981', 'Treated arrowheads siphon vitality.', { lifestealPct: 7 }],
    ['Skirmish Tempo', 'hourglass', '#2dd4bf', 'Lower cooldowns keep tools ready.', { cooldownReductionPct: 8, hastePct: 5 }],
  ),
  n('Outrider Poise', 'feather', '#059669', 'Resilient footing for high-speed kiting.', { maxHpPct: 4, moveSpeedPct: 4 }),
  n('Viper Precision', 'crosshair', '#4ade80', 'Pinpoint accuracy raises crit rate & damage.', { critChancePct: 4, damageDealtPct: 4 }),
  n('Gale Refill', 'quiver', '#14b8a6', 'Gale Quiver lasts longer and heals slightly.', ab('gale_quiver', { durationFlat: 1.5, selfHealOnCast: 16 })),
  n('Horizon Range', 'eye', '#22c55e', 'Longer reach on signature spenders.', mix(ab('full_draw', { rangeFlat: 2.0 }), ab('arrow_rain', { rangeFlat: 2.0 }))),
  // Capstones
  n('Master Fletcher', 'bow', '#4ade80', 'Capstone: Quick Shot & Full Draw gain towering impact and crit damage.', mix(ab('quick_shot', { damagePct: 22, resourceGainFlat: 6 }), ab('full_draw', { damagePct: 24 }), { critMultBonus: 0.25 })),
  n('Spirit of the Gale', 'crown', '#2dd4bf', 'Capstone: Gale Quiver sweeps over you faster, longer, and stronger.', mix(ab('gale_quiver', { cooldownFlat: -18, durationFlat: 3.0, resourceGainFlat: 25 }), { hastePct: 10, moveSpeedPct: 8 })),
  n('Apex Pathfinder', 'eye', '#22c55e', 'Capstone: Superior tempo, procs, and survival across every terrain.', { cooldownReductionPct: 10, procChanceBonus: 0.1, critChancePct: 7, maxHpPct: 8 }),
];

const rangerDeadeyeDefs = [
  n('Deadeye Stance', 'crosshair', '#22c55e', 'Lock breath and focus into devastating single-target arrows.', { critChancePct: 6, damageDealtPct: 6 }),
  n('Anchored Draw', 'bow', '#16a34a', 'Full Draw punches cleanly through heavy hide.', ab('full_draw', { damagePct: 16 })),
  n('Spotter Scope', 'eye', '#4ade80', 'Strike from well outside retaliation range.', mix(ab('full_draw', { rangeFlat: 3.5 }), ab('quick_shot', { rangeFlat: 2.5 }))),
  n('Vital Mark', 'arrow', '#22c55e', 'Consistent critical shots on every pull.', { critChancePct: 4 }),
  n('Broadhead Weight', 'fang', '#16a34a', 'Heavier steel multiplies critical damage.', { critMultBonus: 0.12 }),
  n('Patient Aim', 'hourglass', '#10b981', 'Shortens Full Draw cast duration.', ab('full_draw', { castTimePct: -9 })),
  n('Calm Exhale', 'leaf', '#22c55e', 'Trim Vigor drain on Full Draw.', ab('full_draw', { costFlat: -7 })),
  n('Quick Reload', 'quiver', '#4ade80', 'Full Draw returns off cooldown sooner.', ab('full_draw', { cooldownFlat: -1.1 })),
  n('Crippling Spine', 'trap', '#10b981', 'Hobble Shot hits harder while pinning prey.', ab('hobble_shot', { damagePct: 24, durationFlat: 1.0 })),
  n('Heartseeker Edge', 'diamond', '#22c55e', 'Low-HP targets shatter beneath your shot.', { executeBonusPct: 14 }),
  // Gate 1
  n('Piercing Shaft', 'arrow', '#4ade80', 'Full Draw ignores glancing resistance.', ab('full_draw', { damagePct: 22 })),
  n('Still-Hand Focus', 'eye', '#16a34a', 'Boosts base damage across all bow skills.', { damageDealtPct: 5 }),
  n('Keen Sight Flow', 'star', '#fde047', 'Quick Shot triggers reactive procs reliably.', ab('quick_shot', { procChanceBonus: 0.08 })),
  n('Pinpoint Silence', 'wind', '#10b981', 'Muzzle Shot hits sharply when interrupting.', ab('muzzle_shot', { damagePct: 45, cooldownFlat: -2.5 })),
  ch(
    ['Sniper Rig', 'crosshair', '#4ade80', 'Enormous crit multiplier for patient shooters.', { critMultBonus: 0.3, critChancePct: 4 }],
    ['Snap Draw', 'hourglass', '#22c55e', 'Cut Full Draw cast time drastically.', ab('full_draw', { castTimePct: -24, cooldownFlat: -0.8 })],
  ),
  n('Opening Salvo', 'bow', '#16a34a', 'Quick Shot feeds bonus Vigor for rapid follow-ups.', ab('quick_shot', { resourceGainFlat: 7, damagePct: 12 })),
  n('Finisher Instinct', 'fang', '#22c55e', 'Execute shots deal devastating overkill.', { executeBonusPct: 18, critChancePct: 4 }),
  n('Conserved Draw', 'rune', '#10b981', 'Smooth Vigor economy during burst phases.', { costReductionPct: 12 }),
  ch(
    ['Camo Retreat', 'feather', '#059669', 'Stay safer while lining up casts.', { damageTakenPct: -8, maxHpFlat: 22 }],
    ['High-Ground Range', 'eye', '#4ade80', 'Outrange nearly every monster and caster.', mix(ab('full_draw', { rangeFlat: 4.5 }), ab('hobble_shot', { rangeFlat: 3.5 }))],
  ),
  n('Lethal Calibration', 'crosshair', '#22c55e', 'Sharpen critical strike rate and haste.', { critChancePct: 4, hastePct: 4 }),
  ch(
    ['True Gale', 'crown', '#4ade80', 'Gale Quiver refreshes faster for frequent burst.', ab('gale_quiver', { cooldownFlat: -16, durationFlat: 2.0 })],
    ['Focused Rain', 'volley', '#10b981', 'Arrow Rain hits significantly harder.', ab('arrow_rain', { damagePct: 28, costFlat: -8 })],
  ),
  n('Steady Pulse', 'heart', '#22c55e', 'Sustain slightly from precision hits.', { lifestealPct: 4, maxHpFlat: 15 }),
  // Gate 2
  n('Eagle Mastery', 'eye', '#4ade80', 'Unmatched accuracy raises damage and crit.', { damageDealtPct: 6, critChancePct: 4 }),
  n('Sunwood String', 'bow', '#16a34a', 'Full Draw fires swiftly with minimal Vigor.', ab('full_draw', { costFlat: -8, castTimePct: -14, damagePct: 16 })),
  n('Coup de Grace', 'arrow', '#22c55e', 'Execute multiplier spikes sharply.', { executeBonusPct: 12, critMultBonus: 0.12 }),
  n('Rhythmic Sniping', 'hourglass', '#10b981', 'Tighter cooldown cadence across your kit.', { cooldownReductionPct: 6, hastePct: 4 }),
  ch(
    ['One-Shot Legend', 'diamond', '#4ade80', 'Supercharge Full Draw into a sky-splitting bolt.', ab('full_draw', { damagePct: 42, rangeFlat: 3.0 })],
    ['Endless Procs', 'star', '#fde047', 'Flood your rotation with instant free Full Draws.', { procChanceBonus: 0.16, resourceRegenPct: 18 }],
  ),
  n('Marksman Nerves', 'crosshair', '#22c55e', 'Deadly consistency on every arrow.', { critChancePct: 5, damageDealtPct: 4 }),
  // Capstones
  n('Grand Longbow', 'bow', '#4ade80', 'Capstone: Full Draw becomes an unstoppable long-range cannon.', mix(ab('full_draw', { damagePct: 45, cooldownFlat: -1.5, rangeFlat: 4.0 }), { critMultBonus: 0.35 })),
  n('Sovereign Eye', 'eye', '#fde047', 'Capstone: Massive critical chance, execute power, and instant proc flow.', { critChancePct: 12, executeBonusPct: 24, procChanceBonus: 0.12 }),
  n('Silent Horizon', 'feather', '#10b981', 'Capstone: Quick Shot & Muzzle Shot punish foes effortlessly from afar.', mix(ab('quick_shot', { damagePct: 32, rangeFlat: 4.0 }), ab('muzzle_shot', { cooldownFlat: -4.0, damagePct: 60 }), { hastePct: 10 })),
];

const rangerGalehunterDefs = [
  n('Galehunter Rhythm', 'wind', '#14b8a6', 'Channel rushing wind into swift movement and volleys.', { hastePct: 8, moveSpeedPct: 6 }),
  n('Storm Volley', 'volley', '#2dd4bf', 'Arrow Rain batters packs with wider reach.', ab('arrow_rain', { damagePct: 15, radiusFlat: 1.5 })),
  n('Rapid Release', 'arrow', '#0d9488', 'Quick Shot fires harder and refills Vigor.', ab('quick_shot', { damagePct: 12, resourceGainFlat: 4 })),
  n('Zephyr Haste', 'hourglass', '#14b8a6', 'Swifter cadence speeds shots and GCD.', { hastePct: 5 }),
  n('Gusting Rain', 'volley', '#2dd4bf', 'Widen and empower every area barrage.', { aoeDamagePct: 10 }),
  n('Boundless Vigor', 'quiver', '#0d9488', 'Accelerate Vigor recovery in motion.', { resourceRegenPct: 14, maxMpFlat: 10 }),
  n('Cloudburst Drop', 'wind', '#2dd4bf', 'Arrow Rain finishes casting much faster.', ab('arrow_rain', { castTimePct: -20 })),
  n('Tempest Cooldown', 'hourglass', '#14b8a6', 'Arrow Rain cycles faster for sustained AoE.', ab('arrow_rain', { cooldownFlat: -2.0 })),
  n('Slipstream Step', 'boot', '#2dd4bf', 'Outpace melee pursuers with ease.', { moveSpeedPct: 9 }),
  n('Twinned Barbs', 'trap', '#0d9488', 'Hobble Shot chills momentum longer.', ab('hobble_shot', { cooldownFlat: -1.8, durationFlat: 1.2 })),
  // Gate 1
  n('Squall Barrage', 'volley', '#2dd4bf', 'Arrow Rain costs less Vigor and hits harder.', ab('arrow_rain', { costFlat: -10, damagePct: 18 })),
  n('Whirling Quiver', 'feather', '#14b8a6', 'Reduce cooldowns and raise global haste.', { cooldownReductionPct: 5, hastePct: 4 }),
  n('Flurry Strikes', 'arrow', '#0d9488', 'Boost damage dealt and proc triggers.', { damageDealtPct: 4, procChanceBonus: 0.05 }),
  n('Gale Surge', 'crown', '#2dd4bf', 'Gale Quiver recovers faster.', ab('gale_quiver', { cooldownFlat: -12, durationFlat: 1.5 })),
  ch(
    ['Monsoon Canopy', 'volley', '#2dd4bf', 'Massive Arrow Rain radius for huge pulls.', ab('arrow_rain', { radiusFlat: 3.5, damagePct: 15 })],
    ['Machine Draw', 'hourglass', '#14b8a6', 'Relentless single-target and AoE haste.', { hastePct: 13 }],
  ),
  n('Breeze Siphon', 'leaf', '#10b981', 'Keep healthy while kiting large packs.', { lifestealPct: 6 }),
  n('Eye of the Squall', 'star', '#fde047', 'Surge procs spark frequently during volleys.', { procChanceBonus: 0.11 }),
  n('Feather Cost', 'rune', '#14b8a6', 'Lower Vigor cost across all bow techniques.', { costReductionPct: 12 }),
  ch(
    ['Mirage Cloak', 'wing', '#2dd4bf', 'Wind shields deflect incoming attacks.', { damageTakenPct: -7, moveSpeedPct: 8 }],
    ['Piercing Squall', 'lightning', '#06b6d4', 'Critical strikes surge across volleys.', { critChancePct: 8, critMultBonus: 0.15 }],
  ),
  n('Crosswind Power', 'wind', '#14b8a6', 'Area shots cleave harder per rank.', { aoeDamagePct: 10, damageDealtPct: 4 }),
  ch(
    ['Snap Full Draw', 'bow', '#2dd4bf', 'Cut Full Draw cast time while weaving.', ab('full_draw', { castTimePct: -25, costFlat: -8 })],
    ['Tangle Gust', 'chain', '#0d9488', 'Hobble Shot hits fast and holds hard.', ab('hobble_shot', { cooldownFlat: -2.5, damagePct: 30, durationFlat: 1.5 })],
  ),
  n('Windborne Vitality', 'heart', '#10b981', 'Stay durable during daring pulls.', { maxHpFlat: 24, resourceRegenPct: 10 }),
  // Gate 2
  n('Hurricane Volleys', 'volley', '#2dd4bf', 'Arrow Rain punishes clustered monsters.', { aoeDamagePct: 12, critChancePct: 3 }),
  n('Endless Quiver', 'quiver', '#14b8a6', 'Deep Vigor reserves never run dry.', { maxMpFlat: 30, resourceRegenPct: 22 }),
  n('Jetstream Pace', 'boot', '#2dd4bf', 'Swifter arrows and fleet dodging.', { hastePct: 5, moveSpeedPct: 5 }),
  n('Storm Cycle', 'hourglass', '#0d9488', 'Shave precious seconds off all cooldowns.', { cooldownReductionPct: 6, damageDealtPct: 4 }),
  ch(
    ['Skyfall', 'lightning', '#2dd4bf', 'Arrow Rain becomes a terrifying rapid barrage.', ab('arrow_rain', { damagePct: 40, cooldownFlat: -2.5 })],
    ['Wind Dancer', 'wing', '#06b6d4', 'Unmatched mobility, haste, and lifesteal.', { moveSpeedPct: 14, hastePct: 10, lifestealPct: 6 }],
  ),
  n('Cyclone Edge', 'arrow', '#14b8a6', 'Quick Shot rockets out with vicious force.', ab('quick_shot', { damagePct: 16, resourceGainFlat: 4 })),
  // Capstones
  n('Tempest Downpour', 'volley', '#2dd4bf', 'Capstone: Arrow Rain engulfs a colossal zone on a brief cooldown.', mix(ab('arrow_rain', { damagePct: 48, radiusFlat: 4.0, cooldownFlat: -3.0, castTimePct: -25 }), { aoeDamagePct: 20 })),
  n('Lord of the Winds', 'crown', '#06b6d4', 'Capstone: Gale Quiver delivers relentless haste and Vigor.', mix(ab('gale_quiver', { cooldownFlat: -22, durationFlat: 4.0, resourceGainFlat: 35 }), { hastePct: 14, moveSpeedPct: 10 })),
  n('Arrowstorm Weaver', 'star', '#fde047', 'Capstone: Instant procs, free casts, and lightning cooldown loops.', { procChanceBonus: 0.15, cooldownReductionPct: 12, costReductionPct: 15, critChancePct: 6 }),
];

// ============================================================================
// 3. CLERIC — Lantern Creed | Specs: Beacon & Sunscribe
// ============================================================================

const clericClassDefs = [
  n('Kindled Wick', 'lantern', '#fbbf24', 'Warm radiance empowers Mend.', ab('mend', { healPct: 10 })),
  n('Blessed Vitality', 'heart', '#f59e0b', 'Inner calm fortifies body and spirit.', { maxHpFlat: 22 }),
  n('Searing Gleam', 'sun', '#fde047', 'Sharpen the sacred beam of Gleam.', ab('gleam', { damagePct: 12 })),
  n('Merciful Hands', 'cross', '#fbbf24', 'Shortens Mend casting slightly.', ab('mend', { castTimePct: -10, rangeFlat: 2.0 })),
  n('Sanctuary Robes', 'shield', '#d97706', 'Woven wards dampen harsh strikes.', { damageTakenPct: -4 }),
  n('Devout Wellspring', 'chalice', '#38bdf8', 'Deepen your Mana reserve and recovery.', { maxMpFlat: 22, resourceRegenPct: 12 }),
  n('Gentle Persistence', 'feather', '#fde047', 'Lingering Grace mends longer per cast.', ab('lingering_grace', { durationFlat: 2.0, hotPct: 10 })),
  n('Prayer Cadence', 'hourglass', '#fbbf24', 'Faster chants speed healing and spells.', { hastePct: 5 }),
  n('Shepherd Endurance', 'heart', '#f59e0b', 'Stand firm while rescuing allies.', { maxHpPct: 5 }),
  n('Gleaming Tithe', 'drop', '#38bdf8', 'Gleam returns extra Mana on cast.', ab('gleam', { resourceGainFlat: 6 })),
  n('Swift Purify', 'leaf', '#34d399', 'Cleanse roots, slows, and hexes more often.', ab('purify', { cooldownFlat: -2.0, costFlat: -5 })),
  n('Luminous Grace', 'star', '#fde047', 'Raise global healing output.', { healingDonePct: 8 }),
  n('Resonant Choir', 'wing', '#fbbf24', 'Chorus of Light reaches farther allies.', ab('chorus_of_light', { radiusFlat: 2.5, costFlat: -6 })),
  n('Radiant Judgment', 'sun', '#f59e0b', 'Augment offensive spell potency.', { damageDealtPct: 8 }),
  n('Pilgrim Stride', 'boot', '#fbbf24', 'Keep pace with charging frontline allies.', { moveSpeedPct: 7 }),
  // Gate 1
  n('Bountiful Mend', 'cross', '#fde047', 'Mend costs less Mana and heals harder.', ab('mend', { healPct: 12, costFlat: -5 })),
  n('Soothing Hymn', 'chalice', '#fbbf24', 'Periodic HoTs mend significantly stronger.', { hotHealingPct: 16 }),
  n('Solar Precision', 'crosshair', '#f59e0b', 'Critical strikes empower heals and beams.', { critChancePct: 6 }),
  n('Purifying Balm', 'leaf', '#34d399', 'Purify mends the caster lightly on use.', ab('purify', { selfHealOnCast: 18, rangeFlat: 3.0 })),
  ch(
    ['Far Lantern', 'lantern', '#fde047', 'Extend the reach of Mend & Lingering Grace.', mix(ab('mend', { rangeFlat: 4.0 }), ab('lingering_grace', { rangeFlat: 4.0 }))],
    ['Quick Prayer', 'hourglass', '#fbbf24', 'Accelerate spellcasting across your kit.', { hastePct: 9 }],
  ),
  n('Acolyte Fortitude', 'shield', '#d97706', 'Vital armor and stamina per rank.', { maxHpFlat: 20, damageTakenPct: -2 }),
  ch(
    ['Aegis of Calm', 'shield', '#fbbf24', 'Reduce incoming damage steadily.', { damageTakenPct: -7 }],
    ['Herald Speed', 'boot', '#fde047', 'Glide swiftly between wounded allies.', { moveSpeedPct: 11 }],
  ),
  n('Dawn Spark Affinity', 'star', '#fde047', 'Trigger reactive Cleric procs more reliably.', { procChanceBonus: 0.06 }),
  ch(
    ['Frugal Spirit', 'rune', '#38bdf8', 'Trim Mana cost across every prayer.', { costReductionPct: 12 }],
    ['Solar Flow', 'drop', '#fbbf24', 'Accelerate Mana regeneration rapidly.', { resourceRegenPct: 20 }],
  ),
  n('Chorus Echo', 'wing', '#fde047', 'Chorus of Light returns off cooldown faster.', ab('chorus_of_light', { cooldownFlat: -2.0, healPct: 14 })),
  n('Grand Lantern', 'crown', '#fbbf24', 'Lantern Hymn refreshes sooner.', ab('lantern_hymn', { cooldownFlat: -14, resourceGainFlat: 15 })),
  n('Searing Wit', 'sun', '#f59e0b', 'Gleam casts faster and hits farther.', ab('gleam', { castTimePct: -15, rangeFlat: 3.5 })),
  // Gate 2
  n('Sacred Mastery', 'cross', '#fde047', 'Elevates all healing and HoTs per rank.', { healingDonePct: 6, hotHealingPct: 6 }),
  ch(
    ['Selfless Pulse', 'heart', '#34d399', 'Siphon light from offensive spells.', { lifestealPct: 10, healingDonePct: 5 }],
    ['Timeless Chant', 'hourglass', '#fbbf24', 'Shorten all cooldowns across your kit.', { cooldownReductionPct: 9, hastePct: 5 }],
  ),
  n('Golden Reserve', 'chalice', '#38bdf8', 'Vast Mana pool sustains long battles.', { maxMpPct: 8, resourceRegenPct: 10 }),
  n('Miracle Light', 'star', '#fde047', 'Critical rate & magnitude boost output.', { critChancePct: 4, critMultBonus: 0.12 }),
  n('Hymn Extension', 'lantern', '#fbbf24', 'Lantern Hymn sustains its aura longer.', ab('lantern_hymn', { durationFlat: 1.8, selfHealOnCast: 18 })),
  n('Sanctified Steel', 'shield', '#d97706', 'Endure enemy dives without faltering.', { maxHpPct: 5, damageTakenPct: -2 }),
  // Capstones
  n('Well of Dawn', 'lantern', '#fde047', 'Capstone: Mend & Chorus of Light radiate massive healing.', mix(ab('mend', { healPct: 28, costFlat: -6 }), ab('chorus_of_light', { healPct: 26, radiusFlat: 3.0 }), { healingDonePct: 12 })),
  n('Cathedral Hymn', 'crown', '#fbbf24', 'Capstone: Lantern Hymn restores huge Mana and refreshes quickly.', mix(ab('lantern_hymn', { cooldownFlat: -20, durationFlat: 3.5, resourceGainFlat: 35, selfHealOnCast: 40 }), { maxMpPct: 12 })),
  n('Radiant Arbiter', 'sun', '#f59e0b', 'Capstone: Gleam accelerates procs, haste, and damage output.', mix(ab('gleam', { damagePct: 36, resourceGainFlat: 8 }), { hastePct: 12, procChanceBonus: 0.12, damageDealtPct: 10 })),
];

const clericBeaconDefs = [
  n('Beacon Vow', 'lantern', '#fde047', 'Dedicate the lantern wholly to preserving teammates.', { healingDonePct: 12, maxMpFlat: 25 }),
  n('Lifebinder Mend', 'cross', '#fbbf24', 'Mend surges with rich restorative warmth.', ab('mend', { healPct: 18 })),
  n('Evergreen Grace', 'leaf', '#34d399', 'Lingering Grace ticks stronger from start to end.', ab('lingering_grace', { hotPct: 18 })),
  n('Tender Focus', 'heart', '#fde047', 'Steadily lifts every direct heal.', { healingDonePct: 6 }),
  n('Sustained Prayer', 'chalice', '#38bdf8', 'HoTs carry increased soothing strength.', { hotHealingPct: 12 }),
  n('Serene Pool', 'drop', '#38bdf8', 'Expand maximum Mana for triage bursts.', { maxMpFlat: 25, resourceRegenPct: 10 }),
  n('Urgent Hands', 'hourglass', '#fbbf24', 'Mend completes noticeably sooner.', ab('mend', { castTimePct: -18 })),
  n('Wide Sanctuary', 'wing', '#fde047', 'Chorus of Light embraces distant teammates.', ab('chorus_of_light', { radiusFlat: 3.5, healPct: 14 })),
  n('Cleansing Light', 'leaf', '#34d399', 'Purify costs nearly nothing and recycles rapidly.', ab('purify', { cooldownFlat: -2.5, costFlat: -8 })),
  n('Graceful Reach', 'feather', '#fbbf24', 'Lingering Grace extends farther and longer.', ab('lingering_grace', { rangeFlat: 3.5, durationFlat: 2.0 })),
  // Gate 1
  n('Emergency Chorus', 'wing', '#fde047', 'Chorus of Light drops cooldown & Mana cost.', ab('chorus_of_light', { cooldownFlat: -2.5, costFlat: -10 })),
  n('Flowing Grace', 'hourglass', '#fbbf24', 'Swifter cast speed and shorter cooldowns.', { hastePct: 5, cooldownReductionPct: 4 }),
  n('Miraculous Spark', 'star', '#fde047', 'Raise Dawn Spark & Lingering Grace proc odds.', { procChanceBonus: 0.08 }),
  n('Ward of Mercy', 'shield', '#d97706', 'Keep the healer standing through ambush.', { damageTakenPct: -6, maxHpFlat: 28 }),
  ch(
    ['Flash Triage', 'hourglass', '#fde047', 'Mend casts rapidly with lowered cooldown.', ab('mend', { castTimePct: -24, cooldownFlat: -0.5 })],
    ['Ocean of Grace', 'leaf', '#34d399', 'Massive Lingering Grace HoT scaling.', ab('lingering_grace', { hotPct: 38, durationFlat: 3.0 })],
  ),
  n('Tithing Mana', 'chalice', '#38bdf8', 'Save substantial Mana on repeated heals.', { costReductionPct: 14 }),
  n('Lantern Shield', 'lantern', '#fbbf24', 'Casting Mend also restores a touch of your own HP.', ab('mend', { selfHealOnCast: 12 })),
  n('Refreshed Choir', 'cross', '#fde047', 'Chorus heals surge stronger.', ab('chorus_of_light', { healPct: 22 })),
  ch(
    ['Swift Angel', 'boot', '#fbbf24', 'Dart toward wounded allies quickly.', { moveSpeedPct: 13 }],
    ['Blessed Bulwark', 'heart', '#34d399', 'Heavy HP reserve protects your life.', { maxHpPct: 10 }],
  ),
  n('Bright Mending', 'star', '#fde047', 'Critical healing rate climbs higher.', { critChancePct: 5, healingDonePct: 5 }),
  ch(
    ['Hymn of Refuge', 'crown', '#fbbf24', 'Lantern Hymn cuts cooldown & heals big.', ab('lantern_hymn', { cooldownFlat: -20, selfHealOnCast: 50 })],
    ['Pure Heart', 'leaf', '#34d399', 'Purify resets rapidly and heals softly.', ab('purify', { cooldownFlat: -3.0, selfHealOnCast: 32 })],
  ),
  n('Mana Fountain', 'drop', '#38bdf8', 'Rapid passive Mana regeneration.', { resourceRegenPct: 18 }),
  // Gate 2
  n('Overflowing Light', 'cross', '#fde047', 'Raw healing multiplier per rank.', { healingDonePct: 8 }),
  n('Choir Sovereign', 'wing', '#fbbf24', 'Chorus of Light heals for a towering burst.', ab('chorus_of_light', { healPct: 30, costFlat: -8 })),
  n('Eternal Wick', 'lantern', '#fde047', 'HoTs persist with deep restorative power.', { hotHealingPct: 14, maxMpPct: 5 }),
  n('Calm Cadence', 'hourglass', '#fbbf24', 'Speed all recovery cycles.', { hastePct: 5, cooldownReductionPct: 5 }),
  ch(
    ['Guardian Mend', 'shield', '#fde047', 'Mend becomes a mammoth direct save.', ab('mend', { healPct: 45, costFlat: -8 })],
    ['Endless Dawn', 'star', '#fbbf24', 'Frequent free instant heals via procs.', { procChanceBonus: 0.16, resourceRegenPct: 20 }],
  ),
  n('Grace Mastery', 'heart', '#34d399', 'Direct & over-time heals flourish together.', { healingDonePct: 6, maxHpFlat: 22 }),
  // Capstones
  n('Grand Sanctuary', 'wing', '#fde047', 'Capstone: Chorus of Light revives whole squads effortlessly.', mix(ab('chorus_of_light', { healPct: 45, radiusFlat: 5.0, cooldownFlat: -3.5 }), { healingDonePct: 15 })),
  n('Immortal Lantern', 'crown', '#fbbf24', 'Capstone: Near-boundless Mana & blazing Lantern Hymn uptime.', mix(ab('lantern_hymn', { cooldownFlat: -24, durationFlat: 4.5, resourceGainFlat: 50 }), { maxMpPct: 15, resourceRegenPct: 25 })),
  n('Living Benediction', 'leaf', '#34d399', 'Capstone: Lingering Grace & Mend pulse with swift, free-flowing light.', mix(ab('lingering_grace', { hotPct: 45, durationFlat: 4.0, cooldownFlat: -1.5 }), ab('mend', { castTimePct: -20, healPct: 25 }), { hastePct: 12 })),
];

const clericSunscribeDefs = [
  n('Sunscribe Writ', 'book', '#f59e0b', 'Inscribe radiant verses that empower offensive magic.', { damageDealtPct: 12, hastePct: 5 }),
  n('Blinding Gleam', 'sun', '#fde047', 'Gleam strikes harder and flies faster.', ab('gleam', { damagePct: 22, castTimePct: -10 })),
  n('Ink of Radiance', 'flame', '#f97316', 'Gleam refills generous Mana on every verse.', ab('gleam', { resourceGainFlat: 8 })),
  n('Solar Ferocity', 'sun', '#f59e0b', 'Lifts all outgoing spell damage.', { damageDealtPct: 6 }),
  n('Gilded Crit', 'crosshair', '#fde047', 'Solar beams strike critical vitals.', { critChancePct: 5 }),
  n('Quill Haste', 'hourglass', '#fbbf24', 'Quicker chanting shortens cast bars.', { hastePct: 5 }),
  n('Sunburn Ray', 'flame', '#f97316', 'Gleam reaches far across the battlefield.', ab('gleam', { rangeFlat: 4.5 })),
  n('Battle Mending', 'cross', '#fde047', 'Damage dealt gently sustains your health.', { lifestealPct: 8 }),
  n('Verse of Mercy', 'leaf', '#34d399', 'Lingering Grace keeps ticking while you smite.', ab('lingering_grace', { durationFlat: 3.0, costFlat: -5 })),
  n('Seared Precision', 'diamond', '#f59e0b', 'Critical beams burn dramatically brighter.', { critMultBonus: 0.16 }),
  // Gate 1
  n('Noonday Lance', 'sun', '#fde047', 'Gleam casts rapidly with blazing force.', ab('gleam', { damagePct: 28, castTimePct: -15 })),
  n('Scribe Tempo', 'hourglass', '#fbbf24', 'Shorter cooldowns fuel hybrid weaving.', { cooldownReductionPct: 5, hastePct: 4 }),
  n('Atoning Warmth', 'heart', '#f59e0b', 'Healing stays crisp alongside heavy smites.', { healingDonePct: 6, damageDealtPct: 4 }),
  n('Flare Spark', 'star', '#fde047', 'Trigger Dawn Spark rapidly from Gleam.', ab('gleam', { procChanceBonus: 0.12 })),
  ch(
    ['Scorching Ink', 'flame', '#f97316', 'Heavy critical strike damage bonus.', { critMultBonus: 0.3, critChancePct: 4 }],
    ['Rapid Chant', 'hourglass', '#fde047', 'Blistering cast haste across every spell.', { hastePct: 14 }],
  ),
  n('Radiant Tithing', 'chalice', '#38bdf8', 'Reduce Mana cost of hybrid casts.', { costReductionPct: 12, maxMpFlat: 20 }),
  n('Lightward Mantle', 'shield', '#d97706', 'Solar barrier cushions enemy hits.', { damageTakenPct: -7, maxHpFlat: 24 }),
  n('Searing Finish', 'arrow', '#f59e0b', 'Gleam executes weakened foes fiercely.', { executeBonusPct: 18 }),
  ch(
    ['Sunstep', 'boot', '#fde047', 'Swift footwork between radiant volleys.', { moveSpeedPct: 12 }],
    ['Vampiric Dawn', 'drop', '#f97316', 'Substantial lifesteal from Gleam damage.', { lifestealPct: 12 }],
  ),
  n('Luminous Mastery', 'book', '#fbbf24', 'Empowers both fire and mending.', { damageDealtPct: 5, healingDonePct: 5 }),
  ch(
    ['Solar Hymn', 'crown', '#f59e0b', 'Lantern Hymn speeds back up for burst phases.', ab('lantern_hymn', { cooldownFlat: -20, durationFlat: 2.5 })],
    ['Quick Mend', 'cross', '#fde047', 'Instant-feeling Mend keeps you dueling.', ab('mend', { castTimePct: -30, healPct: 20 })],
  ),
  n('Sunfire Cadence', 'sun', '#f97316', 'Extra crit chance & Mana flow.', { critChancePct: 4, resourceRegenPct: 12 }),
  // Gate 2
  n('Helios Focus', 'sun', '#fde047', 'Pure solar power elevates damage per rank.', { damageDealtPct: 7, critMultBonus: 0.1 }),
  n('Sacred Leech', 'heart', '#f97316', 'Gleam directly restores self HP on every cast.', ab('gleam', { selfHealOnCast: 10, damagePct: 16 })),
  n('Chronicle Haste', 'hourglass', '#fbbf24', 'Fluid casting rhythm with tight cooldowns.', { hastePct: 6, cooldownReductionPct: 5 }),
  n('Judgment Eye', 'crosshair', '#f59e0b', 'Merciless execute & crit scaling.', { critChancePct: 5, executeBonusPct: 10 }),
  ch(
    ['Zenith Beam', 'diamond', '#fde047', 'Turn Gleam into a monstrous radiant lance.', ab('gleam', { damagePct: 48, rangeFlat: 3.0 })],
    ['Battle Chorale', 'wing', '#fbbf24', 'Supercharge Chorus & procs for skirmishes.', mix(ab('chorus_of_light', { cooldownFlat: -3.5, healPct: 35 }), { procChanceBonus: 0.15 })],
  ),
  n('Scribe Reserve', 'chalice', '#38bdf8', 'Unending Mana fuels constant aggression.', { maxMpPct: 8, resourceRegenPct: 16 }),
  // Capstones
  n('Solstice Codex', 'book', '#fde047', 'Capstone: Gleam becomes a relentless high-speed solar cannon.', mix(ab('gleam', { damagePct: 55, castTimePct: -22, resourceGainFlat: 10 }), { critChancePct: 8, critMultBonus: 0.3 })),
  n('Herald of Noon', 'crown', '#f59e0b', 'Capstone: Blazing haste, cooldown cycling, and lifesteal.', { hastePct: 16, cooldownReductionPct: 12, lifestealPct: 12, damageDealtPct: 12 }),
  n('Twin-Flame Vow', 'sun', '#fbbf24', 'Capstone: Peak hybrid mastery of radiant damage and lifesaving heals.', { damageDealtPct: 16, healingDonePct: 20, maxHpPct: 10, procChanceBonus: 0.1 }),
];

// ============================================================================
// 4. WIZARD — Arcane Fundamentals | Specs: Glacierborn & Astralmancer
// ============================================================================

const wizardClassDefs = [
  n('Chilled Focus', 'frost', '#38bdf8', 'Refines the crystalline core of Frost Shard.', ab('frost_shard', { damagePct: 10 })),
  n('Woven Aegis', 'shield', '#60a5fa', 'Threaded flux wards bolster fragile health.', { maxHpFlat: 20 }),
  n('Shimmer Stride', 'blink', '#7dd3fc', 'Step lightly across arcane currents.', { moveSpeedPct: 6 }),
  n('Siphoning Rime', 'crystal', '#38bdf8', 'Frost Shard condenses bonus Flux per cast.', ab('frost_shard', { resourceGainFlat: 5 })),
  n('Prism Barrier', 'diamond', '#60a5fa', 'Refract a portion of incoming damage.', { damageTakenPct: -4 }),
  n('Flux Reservoir', 'drop', '#38bdf8', 'Deepen your Flux vessel and passive flow.', { maxMpFlat: 22, resourceRegenPct: 12 }),
  n('Glacial Reach', 'frost', '#7dd3fc', 'Extend Frost Shard casting distance.', ab('frost_shard', { rangeFlat: 3.0, castTimePct: -8 })),
  n('Quickened Mind', 'hourglass', '#60a5fa', 'Accelerate every incantation and GCD.', { hastePct: 5 }),
  n('Scholar Vitality', 'heart', '#38bdf8', 'Stamina brewed for long expeditions.', { maxHpPct: 5 }),
  n('Starlight Edge', 'star', '#818cf8', 'Starburst illuminates foes harder.', ab('starburst', { damagePct: 10, costFlat: -4 })),
  n('Slipstream Blink', 'blink', '#7dd3fc', 'Phase Step returns faster with lower Flux cost.', ab('phase_step', { cooldownFlat: -2.0, costFlat: -5 })),
  n('Keen Geometry', 'crosshair', '#38bdf8', 'Angled spell vectors land sharper crits.', { critChancePct: 5 }),
  n('Wide Rime Ring', 'spiral', '#7dd3fc', 'Expand the freezing ring around you.', ab('rime_ring', { radiusFlat: 2.0, durationFlat: 0.7 })),
  n('Branching Arc', 'lightning', '#60a5fa', 'Forked Bolt jumps to an additional foe.', ab('forked_bolt', { maxTargetsFlat: 1, damagePct: 8 })),
  n('Arcane Mend', 'crystal', '#38bdf8', 'Phase Step mends bruises as you fold space.', ab('phase_step', { selfHealOnCast: 16 })),
  // Gate 1
  n('Crystalline Might', 'diamond', '#7dd3fc', 'Pure potency elevates every spell.', { damageDealtPct: 5, critChancePct: 3 }),
  n('Deep Freeze', 'frost', '#38bdf8', 'Extend all chill, slow, and root durations.', { ccDurationPct: 15 }),
  n('Storm Reach', 'lightning', '#818cf8', 'Forked Bolt reaches farther & wider.', ab('forked_bolt', { rangeFlat: 2.5, radiusFlat: 1.5 })),
  n('Mana Current', 'wind', '#7dd3fc', 'Flux pours back faster between bursts.', { resourceRegenPct: 16 }),
  ch(
    ['Rapid Weaving', 'hourglass', '#38bdf8', 'Faster spellcasting speed.', { hastePct: 9 }],
    ['Refracted Crits', 'diamond', '#818cf8', 'Sharper critical strike multiplier.', { critMultBonus: 0.22 }],
  ),
  n('Runic Cloak', 'shield', '#60a5fa', 'Protective glyphs harden robes per rank.', { maxHpFlat: 18, damageTakenPct: -2 }),
  ch(
    ['Mirror Mobility', 'boot', '#7dd3fc', 'Swift footing while kiting melee foes.', { moveSpeedPct: 11 }],
    ['Ward of Glass', 'shield', '#38bdf8', 'Stronger passive damage mitigation.', { damageTakenPct: -7 }],
  ),
  n('Bright Surge Flow', 'star', '#fde047', 'Bright Surge triggers far more frequently.', { procChanceBonus: 0.07 }),
  ch(
    ['Thrifty Ink', 'rune', '#60a5fa', 'Cut Flux costs across your entire spellbook.', { costReductionPct: 12 }],
    ['Voltaic Pool', 'drop', '#38bdf8', 'Expand maximum Flux substantially.', { maxMpFlat: 35 }],
  ),
  n('Shatter Finish', 'frost', '#7dd3fc', 'Low-HP targets splinter swiftly.', { executeBonusPct: 14 }),
  n('Focused Prism', 'crown', '#60a5fa', 'Prism Focus recovers sooner.', ab('prism_focus', { cooldownFlat: -12, durationFlat: 1.5 })),
  n('Snap Frost', 'spiral', '#38bdf8', 'Rime Ring recycles sooner to peel threats.', ab('rime_ring', { cooldownFlat: -2.2, costFlat: -6 })),
  // Gate 2
  n('Grand Arcane', 'staff', '#60a5fa', 'Elevate spell damage and crit impact.', { damageDealtPct: 5, critMultBonus: 0.1 }),
  ch(
    ['Frost Siphon', 'drop', '#38bdf8', 'Convert a sliver of spell damage into HP.', { lifestealPct: 7 }],
    ['Chrono Shift', 'hourglass', '#818cf8', 'Trim cooldowns across all Wizard spells.', { cooldownReductionPct: 9, hastePct: 5 }],
  ),
  n('Aether Lining', 'diamond', '#7dd3fc', 'Expanded health & Flux reserves.', { maxHpPct: 4, maxMpPct: 6 }),
  n('Stellar Precision', 'crosshair', '#818cf8', 'Consistent critical hits per rank.', { critChancePct: 4, damageDealtPct: 4 }),
  n('Prism Recharge', 'crystal', '#38bdf8', 'Prism Focus lasts longer and restores health.', ab('prism_focus', { durationFlat: 1.5, selfHealOnCast: 18 })),
  n('Tempest Chain', 'lightning', '#60a5fa', 'Widen AoE potency across spells.', { aoeDamagePct: 10 }),
  // Capstones
  n('Rime-Star Matrix', 'frost', '#38bdf8', 'Capstone: Frost Shard & Starburst interlock with lethal potency.', mix(ab('frost_shard', { damagePct: 26, resourceGainFlat: 6 }), ab('starburst', { damagePct: 26 }), { critMultBonus: 0.25 })),
  n('Sovereign Prism', 'crown', '#818cf8', 'Capstone: Prism Focus becomes a frequent, supercharged burst window.', mix(ab('prism_focus', { cooldownFlat: -18, durationFlat: 3.5, selfHealOnCast: 35 }), { hastePct: 12, maxMpPct: 10 })),
  n('Archmage Cadence', 'staff', '#7dd3fc', 'Capstone: Relentless procs, cheap spells, and rapid Phase Steps.', mix(ab('phase_step', { cooldownFlat: -4.0 }), { cooldownReductionPct: 10, procChanceBonus: 0.12, costReductionPct: 12 })),
];

const wizardGlacierbornDefs = [
  n('Glacierborn Heart', 'frost', '#38bdf8', 'Awaken winter sovereignty over ice shards and roots.', { critChancePct: 6, ccDurationPct: 15, damageDealtPct: 5 }),
  n('Jagged Icicle', 'crystal', '#7dd3fc', 'Frost Shard cuts deeper with sharper ice.', ab('frost_shard', { damagePct: 18 })),
  n('Permafrost Ring', 'spiral', '#0ea5e9', 'Rime Ring grips foes longer across a wider circle.', ab('rime_ring', { radiusFlat: 2.5, durationFlat: 1.0 })),
  n('Brittle Veins', 'crosshair', '#38bdf8', 'Critical strikes shatter frozen prey.', { critChancePct: 4 }),
  n('Shatter Glass', 'diamond', '#7dd3fc', 'Heavy critical damage bonus.', { critMultBonus: 0.14 }),
  n('Winter Stillness', 'hourglass', '#0ea5e9', 'Shorten Frost Shard cast bar.', ab('frost_shard', { castTimePct: -10 })),
  n('Glacial Surge', 'star', '#fde047', 'Frost Shard triggers Bright Surge more often.', ab('frost_shard', { procChanceBonus: 0.1 })),
  n('Cold Snap Ring', 'frost', '#38bdf8', 'Rime Ring deals sharper AoE freeze damage.', ab('rime_ring', { damagePct: 35, cooldownFlat: -2.0 })),
  n('Ice-Woven Ward', 'shield', '#7dd3fc', 'Crystalline shell reduces incoming damage.', { damageTakenPct: -7, maxHpFlat: 25 }),
  n('Hoarfrost Reach', 'arrow', '#0ea5e9', 'Hurl Frost Shards from far downrange.', ab('frost_shard', { rangeFlat: 4.0 })),
  // Gate 1
  n('Rime Barrage', 'crystal', '#38bdf8', 'Frost Shard fuels huge Flux generation.', ab('frost_shard', { damagePct: 20, resourceGainFlat: 7 })),
  n('Crystalline Haste', 'hourglass', '#7dd3fc', 'Snappy winter casting rhythm.', { hastePct: 5, cooldownReductionPct: 4 }),
  n('Frigid Grasp', 'chain', '#0ea5e9', 'Roots and chills stubbornly refuse to thaw.', { ccDurationPct: 14, damageDealtPct: 4 }),
  n('Frostblink', 'blink', '#7dd3fc', 'Phase Step cools down rapidly and restores HP.', ab('phase_step', { cooldownFlat: -3.0, selfHealOnCast: 22 })),
  ch(
    ['Shattered Lance', 'diamond', '#38bdf8', 'Colossal critical strike multiplier.', { critMultBonus: 0.32, critChancePct: 4 }],
    ['Flash Glaciation', 'spiral', '#0ea5e9', 'Massive Rime Ring radius and freeze duration.', ab('rime_ring', { radiusFlat: 3.5, durationFlat: 1.5, cooldownFlat: -2.5 })],
  ),
  n('Star-Ice Impact', 'star', '#7dd3fc', 'Starburst blasts chilled prey much harder.', ab('starburst', { damagePct: 20, costFlat: -6 })),
  n('Subzero Economy', 'rune', '#38bdf8', 'Efficient Flux discipline.', { costReductionPct: 14 }),
  n('Arctic Siphon', 'drop', '#0ea5e9', 'Draw soothing frost vitality from spells.', { lifestealPct: 7 }),
  ch(
    ['Skating Wind', 'boot', '#7dd3fc', 'Effortless kiting speed across any square.', { moveSpeedPct: 13 }],
    ['Glacier Shell', 'shield', '#0284c7', 'Thick ice carapace absorbs brutal blows.', { damageTakenPct: -9, maxHpPct: 8 }],
  ),
  n('Hypothermia', 'frost', '#38bdf8', 'Low-HP targets snap under intense cold.', { executeBonusPct: 12, critChancePct: 3 }),
  ch(
    ['Whiteout Storm', 'lightning', '#7dd3fc', 'Forked Bolt chains to 2 extra frozen foes.', ab('forked_bolt', { maxTargetsFlat: 2, damagePct: 18 })],
    ['Mirrored Prism', 'crown', '#38bdf8', 'Prism Focus recharges much sooner.', ab('prism_focus', { cooldownFlat: -18, durationFlat: 2.0 })],
  ),
  n('Deep Well', 'drop', '#0ea5e9', 'Generous Flux pool & regen.', { maxMpFlat: 28, resourceRegenPct: 14 }),
  // Gate 2
  n('Wyrmfrost Core', 'frost', '#38bdf8', 'Raw winter potency per rank.', { damageDealtPct: 6, critChancePct: 4 }),
  n('Avalanche Ring', 'spiral', '#7dd3fc', 'Rime Ring erupts with fierce AoE cold.', ab('rime_ring', { damagePct: 60, costFlat: -10 })),
  n('Icebound Flow', 'star', '#fde047', 'Bright Surge procs cascade nonstop.', { procChanceBonus: 0.08, hastePct: 4 }),
  n('Winter Cycle', 'hourglass', '#0ea5e9', 'Trim every spell cooldown.', { cooldownReductionPct: 6, damageDealtPct: 4 }),
  ch(
    ['Permafrost Spear', 'crystal', '#38bdf8', 'Supercharge Frost Shard damage & cast speed.', ab('frost_shard', { damagePct: 42, castTimePct: -18 })],
    ['Absolute Zero', 'diamond', '#7dd3fc', 'Extreme execute & shatter crit damage.', { executeBonusPct: 24, critMultBonus: 0.28 }],
  ),
  n('Frozen Bastion', 'shield', '#0284c7', 'Unflinching cold resilience.', { maxHpFlat: 24, damageTakenPct: -3 }),
  // Capstones
  n('Frostwyrm Breath', 'frost', '#38bdf8', 'Capstone: Rime Ring & Frost Shard dominate packs with biting ice.', mix(ab('frost_shard', { damagePct: 45, resourceGainFlat: 8 }), ab('rime_ring', { damagePct: 75, radiusFlat: 3.5, durationFlat: 1.5 }), { critChancePct: 8 })),
  n('Diamond Shatter', 'diamond', '#7dd3fc', 'Capstone: Instant Bright Surge bursts shatter foes for colossal crits.', mix(ab('starburst', { damagePct: 42 }), { critMultBonus: 0.4, procChanceBonus: 0.16 })),
  n('Eternal Winter', 'crown', '#0ea5e9', 'Capstone: Effortless kiting, control, ice armor, and rapid Prism Focus.', mix(ab('phase_step', { cooldownFlat: -4.5 }), ab('prism_focus', { cooldownFlat: -16, durationFlat: 3.0 }), { ccDurationPct: 25, damageTakenPct: -8 })),
];

const wizardAstralmancerDefs = [
  n('Astral Alignment', 'star', '#818cf8', 'Bend starlight and storm arcs into dazzling burst.', { damageDealtPct: 8, hastePct: 6 }),
  n('Supernova Core', 'orb', '#60a5fa', 'Starburst unleashes searing stellar energy.', ab('starburst', { damagePct: 18 })),
  n('Storm Conduit', 'lightning', '#38bdf8', 'Forked Bolt arcs harder across clusters.', ab('forked_bolt', { damagePct: 16, maxTargetsFlat: 1 })),
  n('Comet Haste', 'hourglass', '#818cf8', 'Shorten all cast bars and GCD.', { hastePct: 5 }),
  n('Starlight Charge', 'star', '#60a5fa', 'Boost raw outgoing spell output.', { damageDealtPct: 5 }),
  n('Arcane Capacitor', 'drop', '#38bdf8', 'Deepen Flux reserves for burst chains.', { maxMpFlat: 25, resourceRegenPct: 12 }),
  n('Falling Star', 'orb', '#818cf8', 'Starburst casts much faster.', ab('starburst', { castTimePct: -16 })),
  n('Chain Split', 'lightning', '#60a5fa', 'Forked Bolt strikes wider and costs less.', ab('forked_bolt', { radiusFlat: 2.0, costFlat: -8 })),
  n('Celestial Range', 'eye', '#a5b4fc', 'Reach distant foes with stellar fire.', mix(ab('starburst', { rangeFlat: 4.0 }), ab('forked_bolt', { rangeFlat: 3.0 }))),
  n('Nebula Crit', 'crosshair', '#818cf8', 'Precision celestial flares.', { critChancePct: 6 }),
  // Gate 1
  n('Collapsed Star', 'star', '#818cf8', 'Starburst cooldown shrinks while power climbs.', ab('starburst', { cooldownFlat: -1.2, damagePct: 18 })),
  n('Thunderweave', 'lightning', '#60a5fa', 'Area lightning deals heavier devastation.', { aoeDamagePct: 12 }),
  n('Bright Cascade', 'diamond', '#fde047', 'Raise Bright Surge proc probability.', { procChanceBonus: 0.08 }),
  n('Overcharged Prism', 'crown', '#818cf8', 'Prism Focus recovers briskly.', ab('prism_focus', { cooldownFlat: -14, durationFlat: 2.0 })),
  ch(
    ['Twin-Arc Bolt', 'lightning', '#60a5fa', 'Forked Bolt jumps to 3 more enemies.', ab('forked_bolt', { maxTargetsFlat: 3, cooldownFlat: -1.8 })],
    ['Solar Flare Burst', 'orb', '#818cf8', 'Starburst fires swiftly at reduced cost.', ab('starburst', { castTimePct: -24, costFlat: -10 })],
  ),
  n('Flux Conduit', 'rune', '#38bdf8', 'Cut Flux expense across every nuke.', { costReductionPct: 14 }),
  n('Dimensional Warp', 'blink', '#a5b4fc', 'Phase Step returns quickly for slick repositioning.', ab('phase_step', { cooldownFlat: -3.5, costFlat: -8 })),
  n('Dying Star', 'fang', '#818cf8', 'Execute scaling skyrockets against weak targets.', { executeBonusPct: 18 }),
  ch(
    ['Starlight Leech', 'heart', '#60a5fa', 'Heal from scorching arcane explosions.', { lifestealPct: 8 }],
    ['Astral Speed', 'boot', '#a5b4fc', 'Float swiftly between cast positions.', { moveSpeedPct: 13 }],
  ),
  n('Cosmic Intensity', 'star', '#818cf8', 'Boost critical chance and multiplier.', { critChancePct: 4, critMultBonus: 0.12 }),
  ch(
    ['Chain Overdrive', 'lightning', '#60a5fa', 'Forked Bolt finishes casting rapidly.', ab('forked_bolt', { castTimePct: -28, damagePct: 22 })],
    ['Refracting Frost', 'frost', '#38bdf8', 'Frost Shard fuels huge Flux bursts.', ab('frost_shard', { resourceGainFlat: 10, castTimePct: -15 })],
  ),
  n('Aether Surge', 'drop', '#818cf8', 'Massive passive Flux recovery.', { resourceRegenPct: 18, maxMpPct: 5 }),
  // Gate 2
  n('Quasar Might', 'orb', '#818cf8', 'Towering spell potency per rank.', { damageDealtPct: 7 }),
  n('Tempest Matrix', 'lightning', '#60a5fa', 'Forked Bolt blasts wide with low cooldown.', ab('forked_bolt', { cooldownFlat: -2.2, damagePct: 26 })),
  n('Lightspeed Chant', 'hourglass', '#a5b4fc', 'Blistering haste and cooldown reduction.', { hastePct: 6, cooldownReductionPct: 5 }),
  n('Supercritical', 'crosshair', '#818cf8', 'Devastating critical flares.', { critChancePct: 5, critMultBonus: 0.14 }),
  ch(
    ['Void-Star Nova', 'star', '#818cf8', 'Turn Starburst into a colossal single-target nuke.', ab('starburst', { damagePct: 48, rangeFlat: 3.0 })],
    ['Endless Prism', 'crown', '#60a5fa', 'Drastically extend & speed Prism Focus.', ab('prism_focus', { cooldownFlat: -22, durationFlat: 4.0 })],
  ),
  n('Voidflow Pool', 'crystal', '#38bdf8', 'Bottomless Flux for non-stop casting.', { maxMpPct: 8, costReductionPct: 6 }),
  // Capstones
  n('Celestial Cataclysm', 'star', '#818cf8', 'Capstone: Starburst detonates with astronomical burst & execute.', mix(ab('starburst', { damagePct: 52, cooldownFlat: -1.5, costFlat: -8 }), { executeBonusPct: 24, critMultBonus: 0.32 })),
  n('Sky-Splitting Arc', 'lightning', '#60a5fa', 'Capstone: Forked Bolt chains across whole camps at blinding speed.', mix(ab('forked_bolt', { damagePct: 48, maxTargetsFlat: 4, radiusFlat: 3.5, cooldownFlat: -2.5 }), { aoeDamagePct: 22 })),
  n('Astral Ascendant', 'crown', '#fde047', 'Capstone: Unrivaled haste, Bright Surge procs, and cooldown velocity.', { hastePct: 16, cooldownReductionPct: 12, procChanceBonus: 0.16, damageDealtPct: 10 }),
];

// ============================================================================
// 5. WARLOCK — Pact Lore | Specs: Plagueweaver & Eclipsecaller
// ============================================================================

const warlockClassDefs = [
  n('Darkened Bolt', 'orb', '#a855f7', 'Heavy dusk resonance empowers Dusk Bolt.', ab('dusk_bolt', { damagePct: 10 })),
  n('Pact Vitality', 'heart', '#c084fc', 'Forbidden resilience hardens flesh and bone.', { maxHpFlat: 26 }),
  n('Shadow Gait', 'boot', '#9333ea', 'Slip across battlefields like smoke.', { moveSpeedPct: 6 }),
  n('Gloom Harvest', 'drop', '#a855f7', 'Dusk Bolt extracts bonus Gloom.', ab('dusk_bolt', { resourceGainFlat: 5 })),
  n('Umbral Hide', 'shield', '#7e22ce', 'Pact wards dull physical and arcane blows.', { damageTakenPct: -4 }),
  n('Abyssal Vessel', 'chalice', '#a855f7', 'Expand Gloom storage and steady inflow.', { maxMpFlat: 22, resourceRegenPct: 12 }),
  n('Lingering Blight', 'curse', '#22c55e', 'Blight Curse festers harder per tick.', ab('blight_curse', { dotPct: 12, rangeFlat: 2.5 })),
  n('Whispered Haste', 'hourglass', '#c084fc', 'Swifter incantations flow effortlessly.', { hastePct: 5 }),
  n('Iron Pact', 'skull', '#9333ea', 'Endure punishment that drops lesser casters.', { maxHpPct: 6 }),
  n('Thirsting Tether', 'chain', '#d946ef', 'Life Tether drains additional health.', ab('life_tether', { lifestealBonus: 0.15, damagePct: 8 })),
  n('Cruel Hush', 'eye', '#a855f7', 'Hush Curse recycles faster to silence foes.', ab('hush_curse', { cooldownFlat: -2.0, rangeFlat: 2.5 })),
  n('Hex Sight', 'crosshair', '#c084fc', 'Uncanny accuracy finds weak spots.', { critChancePct: 5 }),
  n('Swollen Orb', 'orb', '#9333ea', 'Ruin Orb expands its blast circle.', ab('ruin_orb', { radiusFlat: 1.5, damagePct: 8 })),
  n('Rot Potency', 'curse', '#22c55e', 'All damage-over-time effects burn stronger.', { dotDamagePct: 12 }),
  n('Blood Tithe', 'drop', '#ec4899', 'Siphon vitality from every hostile spell.', { lifestealPct: 5 }),
  // Gate 1
  n('Forbidden Lore', 'book', '#c084fc', 'Elevates all outgoing dark magic.', { damageDealtPct: 5, critChancePct: 3 }),
  n('Festering Grip', 'chain', '#22c55e', 'Blight Curse clings longer to targets.', ab('blight_curse', { durationFlat: 2.0, costFlat: -4 })),
  n('Dread Tether', 'heart', '#d946ef', 'Life Tether slows harder and recharges sooner.', ab('life_tether', { cooldownFlat: -1.4, durationFlat: 1.0 })),
  n('Well of Night', 'moon', '#9333ea', 'Gloom flows swiftly during protracted battles.', { resourceRegenPct: 16 }),
  ch(
    ['Malefic Pace', 'hourglass', '#c084fc', 'Quickens all spell casts and GCD.', { hastePct: 9 }],
    ['Vicious Hexes', 'fang', '#a855f7', 'Empowers critical hit magnitude.', { critMultBonus: 0.22 }],
  ),
  n('Bonebound Armor', 'skull', '#7e22ce', 'Substantial health & mitigation per rank.', { maxHpFlat: 22, damageTakenPct: -2 }),
  ch(
    ['Soul Ward', 'shield', '#9333ea', 'Strong passive damage reduction.', { damageTakenPct: -7 }],
    ['Night Strider', 'boot', '#c084fc', 'Swift evasion across cursed ground.', { moveSpeedPct: 11 }],
  ),
  n('Omen Whisper', 'star', '#e879f9', 'Hex Omen awakens far more often.', { procChanceBonus: 0.07 }),
  ch(
    ['Muzzled Terror', 'eye', '#a855f7', 'Hush Curse locks enemy spells longer.', mix(ab('hush_curse', { durationFlat: 1.5, damagePct: 30 }), { ccDurationPct: 10 })],
    ['Cheap Pacts', 'rune', '#c084fc', 'Trim Gloom costs across every curse.', { costReductionPct: 12 }],
  ),
  n('Grim Harvest', 'skull', '#d946ef', 'Execute weakened foes mercilessly.', { executeBonusPct: 14 }),
  n('Dark Eclipse', 'crown', '#a855f7', 'Eclipse Pact returns off cooldown sooner.', ab('eclipse_pact', { cooldownFlat: -12, selfHealOnCast: 18 })),
  n('Grasping Gloom', 'chain', '#9333ea', 'Snares and cast locks cling longer.', { ccDurationPct: 16 }),
  // Gate 2
  n('Eldritch Weight', 'staff', '#c084fc', 'Raw pact mastery lifts all damage.', { damageDealtPct: 5, critMultBonus: 0.1 }),
  ch(
    ['Leech Sovereign', 'drop', '#ec4899', 'Generous healing from every tick and blast.', { lifestealPct: 8, healingDonePct: 10 }],
    ['Cycle of Dusk', 'hourglass', '#a855f7', 'Faster cooldown rotation across your kit.', { cooldownReductionPct: 9, hastePct: 5 }],
  ),
  n('Duskblood Bulk', 'heart', '#7e22ce', 'Towering caster health & Gloom.', { maxHpPct: 5, maxMpPct: 5 }),
  n('Ruinous Focus', 'crosshair', '#d946ef', 'Critical chance & spell power per rank.', { critChancePct: 4, damageDealtPct: 4 }),
  n('Long Eclipse', 'moon', '#a855f7', 'Eclipse Pact endures longer and restores more.', ab('eclipse_pact', { durationFlat: 1.6, selfHealOnCast: 16 })),
  n('Spreading Rot', 'curse', '#22c55e', 'Boosts both DoT ticks and AoE blasts.', { dotDamagePct: 8, aoeDamagePct: 8 }),
  // Capstones
  n('Lord of Hexes', 'curse', '#22c55e', 'Capstone: Blight Curse & Dusk Bolt overwhelm foes with ticks and Gloom.', mix(ab('blight_curse', { dotPct: 35, durationFlat: 4.0 }), ab('dusk_bolt', { damagePct: 24, resourceGainFlat: 6 }), { dotDamagePct: 15 })),
  n('Crown of Eclipse', 'crown', '#c084fc', 'Capstone: Eclipse Pact surges sooner with massive healing and haste.', mix(ab('eclipse_pact', { cooldownFlat: -18, durationFlat: 3.5, selfHealOnCast: 45 }), { maxHpPct: 10, hastePct: 10 })),
  n('Doom Weaver', 'orb', '#d946ef', 'Capstone: Ruin Orb detonates massively with constant Hex Omen procs.', mix(ab('ruin_orb', { damagePct: 30, radiusFlat: 2.0 }), { procChanceBonus: 0.12, cooldownReductionPct: 10, lifestealPct: 6 })),
];

const warlockPlagueweaverDefs = [
  n('Plagueweaver Seal', 'curse', '#22c55e', 'Infuse every curse with creeping, relentless blight.', { dotDamagePct: 18, procChanceBonus: 0.05 }),
  n('Creeping Blight', 'drop', '#4ade80', 'Blight Curse deals heightened damage per tick.', ab('blight_curse', { dotPct: 20 })),
  n('Wither Bolt', 'orb', '#a855f7', 'Dusk Bolt casts briskly and restores Gloom.', ab('dusk_bolt', { castTimePct: -12, resourceGainFlat: 5 })),
  n('Virulent Ticks', 'curse', '#22c55e', 'Sustained DoTs gnaw relentlessly.', { dotDamagePct: 12 }),
  n('Foul Tempo', 'hourglass', '#a855f7', 'Quicker cadence spreads curses fast.', { hastePct: 5 }),
  n('Omen Fever', 'star', '#e879f9', 'Raise Hex Omen trigger rates on bolts & ticks.', { procChanceBonus: 0.06 }),
  n('Endless Rot', 'moon', '#22c55e', 'Blight Curse lingers far longer.', ab('blight_curse', { durationFlat: 4.0 })),
  n('Rapid Contagion', 'wind', '#4ade80', 'Blight Curse cools down swiftly to multi-dot.', ab('blight_curse', { cooldownFlat: -1.5, costFlat: -6 })),
  n('Venom Tether', 'chain', '#a855f7', 'Life Tether leeches fiercely while rot ticks.', ab('life_tether', { lifestealBonus: 0.2, durationFlat: 1.2 })),
  n('Far Hex', 'eye', '#22c55e', 'Infect targets from commanding range.', mix(ab('blight_curse', { rangeFlat: 4.0 }), ab('dusk_bolt', { rangeFlat: 3.0 }))),
  // Gate 1
  n('Necrotic Bloom', 'curse', '#4ade80', 'Blight Curse upfront & tick damage spike.', ab('blight_curse', { damagePct: 45, dotPct: 22 })),
  n('Blight Mastery', 'skull', '#a855f7', 'Elevate all dark damage and DoTs.', { damageDealtPct: 4, dotDamagePct: 8 }),
  n('Siphon Rot', 'heart', '#ec4899', 'Healthy sustain while dots erode packs.', { lifestealPct: 5, healingDonePct: 6 }),
  n('Stifling Miasma', 'eye', '#22c55e', 'Hush Curse silences harder and faster.', ab('hush_curse', { cooldownFlat: -2.5, durationFlat: 1.5 })),
  ch(
    ['Pandemic Omen', 'star', '#e879f9', 'Flood yourself with instant free Ruin Orbs.', { procChanceBonus: 0.16 }],
    ['Terminal Decay', 'curse', '#22c55e', 'Massive direct multiplier to all DoT ticks.', { dotDamagePct: 34 }],
  ),
  n('Miserly Hex', 'rune', '#a855f7', 'Cast curses nearly free of Gloom strain.', { costReductionPct: 14 }),
  n('Mire Fortitude', 'shield', '#15803d', 'Toughen your body through toxic tolerance.', { maxHpFlat: 30, damageTakenPct: -6 }),
  n('Quickened Ruin', 'orb', '#c084fc', 'Ruin Orb flies out faster and cheaper.', ab('ruin_orb', { castTimePct: -18, costFlat: -8 })),
  ch(
    ['Drifting Spore', 'boot', '#4ade80', 'Kite afflicted packs effortlessly.', { moveSpeedPct: 13 }],
    ['Putrid Carapace', 'skull', '#7e22ce', 'Heavy health reserve for face-tanking.', { maxHpPct: 10, damageTakenPct: -4 }],
  ),
  n('Rotting Vitals', 'crosshair', '#22c55e', 'Criticals and execute punish decaying foes.', { critChancePct: 4, executeBonusPct: 8 }),
  ch(
    ['Plague Eclipse', 'crown', '#a855f7', 'Eclipse Pact returns briskly with longer buff.', ab('eclipse_pact', { cooldownFlat: -18, durationFlat: 2.5 })],
    ['Tether Drain', 'chain', '#ec4899', 'Life Tether recycles rapidly and heals big.', ab('life_tether', { cooldownFlat: -2.2, lifestealBonus: 0.25, damagePct: 18 })],
  ),
  n('Gloom Seep', 'drop', '#9333ea', 'Constant Gloom generation.', { resourceRegenPct: 18, maxMpFlat: 20 }),
  // Gate 2
  n('Black Ichor', 'curse', '#22c55e', 'Savage DoT scaling per rank.', { dotDamagePct: 15, damageDealtPct: 4 }),
  n('Blight Sovereign', 'skull', '#4ade80', 'Blight Curse erupts for massive tick pain.', ab('blight_curse', { dotPct: 30, costFlat: -6 })),
  n('Fevered Cadence', 'hourglass', '#a855f7', 'Rapid ticks, fast casts, short cooldowns.', { hastePct: 6, cooldownReductionPct: 5 }),
  n('Reaper’s Due', 'fang', '#c084fc', 'Wounded cursed foes collapse rapidly.', { executeBonusPct: 12, critChancePct: 4 }),
  ch(
    ['Undying Rot', 'curse', '#22c55e', 'Extreme Blight Curse duration & tick potency.', ab('blight_curse', { durationFlat: 6.0, dotPct: 40 })],
    ['Omen Deluge', 'orb', '#e879f9', 'Supercharged instant Ruin Orbs on proc.', mix(ab('ruin_orb', { damagePct: 35, radiusFlat: 2.0 }), { procChanceBonus: 0.14 })],
  ),
  n('Vampiric Plague', 'heart', '#ec4899', 'Constant health drain sustains solo pulls.', { lifestealPct: 6, maxHpFlat: 20 }),
  // Capstones
  n('Grand Pestilence', 'curse', '#4ade80', 'Capstone: Blight Curse becomes a terrifying, unstoppable plague.', mix(ab('blight_curse', { dotPct: 55, durationFlat: 6.0, cooldownFlat: -2.0 }), { dotDamagePct: 28 })),
  n('Prophet of Omens', 'star', '#e879f9', 'Capstone: Relentless Hex Omen procs unleash nonstop free Ruin Orbs.', mix(ab('ruin_orb', { damagePct: 35 }), { procChanceBonus: 0.2, hastePct: 12, cooldownReductionPct: 10 })),
  n('Immortal Leech', 'heart', '#ec4899', 'Capstone: Overwhelming life drain and monstrous pact durability.', mix(ab('life_tether', { damagePct: 40, lifestealBonus: 0.4, cooldownFlat: -2.5 }), { lifestealPct: 12, maxHpPct: 12 })),
];

const warlockEclipsecallerDefs = [
  n('Eclipse Calling', 'moon', '#c084fc', 'Channel collapsing shadow moons into shattering blasts.', { damageDealtPct: 8, critChancePct: 5 }),
  n('Shatter Orb', 'orb', '#d946ef', 'Ruin Orb explodes with crushing AoE weight.', ab('ruin_orb', { damagePct: 18, radiusFlat: 1.5 })),
  n('Soul Conduit', 'chain', '#ec4899', 'Life Tether tears health straight from foes.', ab('life_tether', { damagePct: 18, lifestealBonus: 0.15 })),
  n('Void Crit', 'crosshair', '#c084fc', 'Heavy blasts strike critical faults.', { critChancePct: 4 }),
  n('Dark Magnitude', 'diamond', '#d946ef', 'Amplifies critical explosion damage.', { critMultBonus: 0.14 }),
  n('Twilight Haste', 'hourglass', '#a855f7', 'Trim cast bars on heavy spenders.', { hastePct: 5 }),
  n('Gravity Well', 'spiral', '#d946ef', 'Ruin Orb expands wide and returns sooner.', ab('ruin_orb', { radiusFlat: 2.2, cooldownFlat: -1.2 })),
  n('Quickened Ruin', 'orb', '#c084fc', 'Shorten Ruin Orb cast time.', ab('ruin_orb', { castTimePct: -18 })),
  n('Dusk Surge', 'drop', '#a855f7', 'Dusk Bolt yields generous Gloom.', ab('dusk_bolt', { resourceGainFlat: 7, damagePct: 12 })),
  n('Final Eclipse', 'fang', '#ec4899', 'Massive bonus against low-health prey.', { executeBonusPct: 16 }),
  // Gate 1
  n('Cataclysm Orb', 'orb', '#d946ef', 'Ruin Orb strikes brutally at lower cost.', ab('ruin_orb', { damagePct: 22, costFlat: -8 })),
  n('Wide Shadow', 'moon', '#c084fc', 'All area spells deal amplified pain.', { aoeDamagePct: 12 }),
  n('Crimson Siphon', 'heart', '#ec4899', 'Heal heavily through spell devastation.', { lifestealPct: 6 }),
  n('Eclipse Ascent', 'crown', '#a855f7', 'Eclipse Pact returns sooner and burns brighter.', ab('eclipse_pact', { cooldownFlat: -15, durationFlat: 2.0 })),
  ch(
    ['Singularity Blast', 'orb', '#d946ef', 'Huge Ruin Orb radius & AoE potency.', mix(ab('ruin_orb', { radiusFlat: 3.5, damagePct: 20 }), { aoeDamagePct: 14 })],
    ['Blood Drain', 'chain', '#ec4899', 'Massive Life Tether damage & leech.', ab('life_tether', { damagePct: 38, lifestealBonus: 0.35, castTimePct: -20 })],
  ),
  n('Abyssal Economy', 'rune', '#a855f7', 'Reduce Gloom costs across your arsenal.', { costReductionPct: 14 }),
  n('Night Aegis', 'shield', '#7e22ce', 'Resilient shadow plate protects casters.', { maxHpFlat: 28, damageTakenPct: -7 }),
  n('Omen Calling', 'star', '#e879f9', 'More frequent instant Ruin Orb procs.', { procChanceBonus: 0.1 }),
  ch(
    ['Umbral Crit', 'diamond', '#d946ef', 'Colossal critical strike damage.', { critMultBonus: 0.32 }],
    ['Phantom Step', 'boot', '#c084fc', 'High mobility between orbital casts.', { moveSpeedPct: 13 }],
  ),
  n('Shadow Weight', 'staff', '#a855f7', 'Raw spell damage per rank.', { damageDealtPct: 6 }),
  ch(
    ['Dusk Volley', 'lightning', '#c084fc', 'Dusk Bolt accelerates & hits fiercely.', ab('dusk_bolt', { damagePct: 32, castTimePct: -20 })],
    ['Silencing Void', 'eye', '#9333ea', 'Hush Curse devastates enemy casters.', ab('hush_curse', { cooldownFlat: -3.5, damagePct: 65, durationFlat: 2.0 })],
  ),
  n('Deep Gloom', 'chalice', '#a855f7', 'Expansive Gloom pool and recovery.', { maxMpFlat: 30, resourceRegenPct: 16 }),
  // Gate 2
  n('Midnight Nova', 'moon', '#d946ef', 'Amplifies direct and AoE ruin.', { damageDealtPct: 6, aoeDamagePct: 8 }),
  n('Crushing Orb', 'orb', '#c084fc', 'Ruin Orb recharges rapidly with extra range.', ab('ruin_orb', { cooldownFlat: -1.6, rangeFlat: 3.5, damagePct: 18 })),
  n('Blood-Haste', 'hourglass', '#ec4899', 'Rapid casting & tighter cooldown flow.', { hastePct: 6, cooldownReductionPct: 5 }),
  n('Execution Moon', 'crosshair', '#d946ef', 'Merciless execute & crit frequency.', { critChancePct: 5, executeBonusPct: 14 }),
  ch(
    ['Black Sun', 'orb', '#d946ef', 'Turn Ruin Orb into a devastating meteor.', ab('ruin_orb', { damagePct: 50, costFlat: -10 })],
    ['Endless Pact', 'crown', '#a855f7', 'Huge Eclipse Pact uptime and healing.', ab('eclipse_pact', { cooldownFlat: -22, durationFlat: 4.5, selfHealOnCast: 60 })],
  ),
  n('Siphon Shell', 'heart', '#ec4899', 'Heavy vitality and passive leech.', { maxHpPct: 6, lifestealPct: 4 }),
  // Capstones
  n('Total Eclipse', 'moon', '#d946ef', 'Capstone: Ruin Orb obliterates wide areas with brutal execute crits.', mix(ab('ruin_orb', { damagePct: 55, radiusFlat: 3.5, cooldownFlat: -2.0 }), { executeBonusPct: 28, critMultBonus: 0.35 })),
  n('Sovereign of Night', 'crown', '#c084fc', 'Capstone: Blazing Eclipse Pact uptime, haste, and cooldown loops.', mix(ab('eclipse_pact', { cooldownFlat: -20, durationFlat: 4.0, selfHealOnCast: 50 }), { hastePct: 14, cooldownReductionPct: 12 })),
  n('Soulbreaker Tether', 'chain', '#ec4899', 'Capstone: Life Tether becomes an unstoppable draining engine.', mix(ab('life_tether', { damagePct: 55, lifestealBonus: 0.45, cooldownFlat: -2.8, rangeFlat: 4.0 }), { lifestealPct: 10, maxHpPct: 10 })),
];

// ============================================================================
// 6 & 7. TEMPLAR ↔ REAVER (STRICTLY MIRRORED GRAPH, RANKS & MODIFIERS!)
// ============================================================================

const TEMPLAR_TO_REAVER_ABILITY = {
  sunsteel_cut: 'grim_slash',
  halo_sweep: 'ashen_sweep',
  fetter_of_light: 'mire_shackle',
  righteous_stride: 'dread_stride',
  solar_rebuke: 'ash_rebuke',
  crest_of_dawn: 'mantle_of_ash',
};

const templarClassDefs = [
  n('Sunforged Edge', 'sword', '#fbbf24', 'Tempers your opening Sunsteel Cut.', ab('sunsteel_cut', { damagePct: 10 })),
  n('Solstice Heart', 'heart', '#f59e0b', 'Steadfast devotion fortifies body and blood.', { maxHpFlat: 24 }),
  n('Dawnward Gait', 'boot', '#fde047', 'March briskly under the rising sun.', { moveSpeedPct: 6 }),
  n('Radiant Momentum', 'sun', '#fbbf24', 'Sunsteel Cut kindles bonus Radiance.', ab('sunsteel_cut', { resourceGainFlat: 5 })),
  n('Gilded Plate', 'shield', '#d97706', 'Burnished steel deflects glancing hits.', { damageTakenPct: -4 }),
  n('Sunlit Reserve', 'chalice', '#fde047', 'Holds extra Radiance with steadier poise.', { maxMpFlat: 15, resourceRegenPct: 12 }),
  n('Wide Halo', 'wing', '#fbbf24', 'Halo Sweep cuts a broader arc.', ab('halo_sweep', { radiusFlat: 1.5, damagePct: 8 })),
  n('Measured Vow', 'hourglass', '#f59e0b', 'Swifter strikes and shorter global cycles.', { hastePct: 5 }),
  n('Oathbound Frame', 'helm', '#d97706', 'Heavy ceremonial armor elevates max HP.', { maxHpPct: 5 }),
  n('Luminous Chain', 'chain', '#fde047', 'Fetter of Light reaches farther and binds longer.', ab('fetter_of_light', { rangeFlat: 3.0, durationFlat: 0.8 })),
  n('Crisp Rebuke', 'hammer', '#fbbf24', 'Solar Rebuke refreshes faster against casters.', ab('solar_rebuke', { cooldownFlat: -2.0, rangeFlat: 0.8 })),
  n('True Judgment', 'crosshair', '#fde047', 'Clear-eyed strikes hit critical seams.', { critChancePct: 5 }),
  n('Stride Grace', 'feather', '#fbbf24', 'Righteous Stride clears snares sooner.', ab('righteous_stride', { cooldownFlat: -2.5, costFlat: -5 })),
  n('Sunsteel Reach', 'greatsword', '#f59e0b', 'Extended haft reaches evasive prey.', ab('sunsteel_cut', { rangeFlat: 0.8, damagePct: 6 })),
  n('Warmth of Dawn', 'leaf', '#34d399', 'Righteous Stride heals a touch on cast.', ab('righteous_stride', { selfHealOnCast: 16 })),
  // Gate 1
  n('Cleave of Noon', 'sun', '#fde047', 'Area sweeps strike significantly harder.', { aoeDamagePct: 10, damageDealtPct: 4 }),
  n('Seared Halo', 'flame', '#fbbf24', 'Halo Sweep costs less Radiance.', ab('halo_sweep', { costFlat: -6, cooldownFlat: -0.8 })),
  n('Radiant Shackle', 'chain', '#f59e0b', 'Fetter of Light yields extra Radiance.', ab('fetter_of_light', { resourceGainFlat: 8, cooldownFlat: -1.5 })),
  n('Light Siphon', 'drop', '#fde047', 'Sustain yourself through steady combat blows.', { lifestealPct: 4 }),
  ch(
    ['Flanking Oath', 'fang', '#fbbf24', 'Punish exposed backs decisively.', { rearBonusPct: 12 }],
    ['Hallowed Tempo', 'hourglass', '#fde047', 'Accelerate every swing and cooldown.', { hastePct: 8 }],
  ),
  n('Vanguard Mail', 'shield', '#d97706', 'Layered protection against heavy hits.', { maxHpFlat: 20, damageTakenPct: -2 }),
  ch(
    ['Sanctified Guard', 'shield', '#f59e0b', 'Trade speed for resolute mitigation.', { damageTakenPct: -6, maxHpFlat: 20 }],
    ['Herald March', 'boot', '#fde047', 'Close distances rapidly across open grass.', { moveSpeedPct: 10, cooldownReductionPct: 5 }],
  ),
  n('Sunflare Resonance', 'star', '#fde047', 'Awaken reactive class procs more often.', { procChanceBonus: 0.06 }),
  ch(
    ['Stern Rebuke', 'hammer', '#fbbf24', 'Solar Rebuke locks spellcasting longer.', mix(ab('solar_rebuke', { durationFlat: 1.5, damagePct: 25 }), { ccDurationPct: 10 })],
    ['Tempered Cost', 'rune', '#f59e0b', 'Reduce Radiance cost across all spenders.', { costReductionPct: 10 }],
  ),
  n('Merciful Verdict', 'sword', '#fde047', 'Finish wounded enemies cleanly.', { executeBonusPct: 12, critChancePct: 3 }),
  n('Dawn Crest', 'crown', '#fbbf24', 'Crest of Dawn returns sooner.', ab('crest_of_dawn', { cooldownFlat: -12, selfHealOnCast: 18 })),
  n('Unbreaking Bind', 'chain', '#d97706', 'Extend root, slow, and interrupt durations.', { ccDurationPct: 15, maxMpFlat: 15 }),
  // Gate 2
  n('Solar Mastery', 'greatsword', '#fbbf24', 'Broad mastery of radiant arms.', { damageDealtPct: 5, critMultBonus: 0.1 }),
  ch(
    ['Dawnbound Leech', 'drop', '#34d399', 'Restore health on every resolute blow.', { lifestealPct: 7, maxHpPct: 4 }],
    ['Ordered Pace', 'hourglass', '#fde047', 'Trim cooldowns across the full kit.', { cooldownReductionPct: 8, hastePct: 5 }],
  ),
  n('Sunplate Bulk', 'helm', '#d97706', 'Resilient plate absorbs fierce strikes.', { damageTakenPct: -3, maxHpPct: 4 }),
  n('Luminous Edge', 'sun', '#fde047', 'Higher crit rate & weapon force.', { critChancePct: 4, damageDealtPct: 4 }),
  n('Morning Banner', 'heart', '#fbbf24', 'Crest of Dawn lasts longer with extra resource.', mix(ab('crest_of_dawn', { resourceGainFlat: 10, durationFlat: 1.5 }), { healingDonePct: 8 })),
  n('Beacon Stride', 'wing', '#f59e0b', 'Endurance & mobility united.', { maxHpFlat: 24, moveSpeedPct: 4 }),
  // Capstones
  n('High Sunsteel', 'greatsword', '#fde047', 'Capstone: Sunsteel Cut & Halo Sweep blaze with heroic might.', mix(ab('sunsteel_cut', { damagePct: 24, resourceGainFlat: 6 }), ab('halo_sweep', { damagePct: 24 }), { critMultBonus: 0.25 })),
  n('Aegis of Morning', 'crown', '#fbbf24', 'Capstone: Crest of Dawn shields and heals at towering scale.', mix(ab('crest_of_dawn', { cooldownFlat: -16, durationFlat: 3.0, selfHealOnCast: 35 }), { maxHpPct: 10, damageTakenPct: -5 })),
  n('Paragon of Light', 'sun', '#f59e0b', 'Capstone: Blazing tempo, procs, and cooldown velocity.', { hastePct: 12, cooldownReductionPct: 10, procChanceBonus: 0.1, damageDealtPct: 6 }),
];

const reaverClassSkins = [
  ['Grimforged Edge', 'sword', '#ef4444', 'Hardens your opening Grim Slash.'],
  ['Cinder Heart', 'heart', '#dc2626', 'Relentless pact fortifies body and blood.'],
  ['Ashward Gait', 'boot', '#f87171', 'Stalk briskly beneath drifting embers.'],
  ['Dread Momentum', 'ash', '#ef4444', 'Grim Slash stokes bonus Dread.'],
  ['Smoked Plate', 'shield', '#b91c1c', 'Blackened steel deflects glancing hits.'],
  ['Ashen Reserve', 'chalice', '#f87171', 'Holds extra Dread with steadier poise.'],
  ['Wide Ash-Arc', 'axe', '#ef4444', 'Ashen Sweep cuts a broader arc.'],
  ['Measured Pact', 'hourglass', '#dc2626', 'Swifter strikes and shorter global cycles.'],
  ['Pactbound Frame', 'helm', '#b91c1c', 'Heavy blackened armor elevates max HP.'],
  ['Mire Chain', 'chain', '#f87171', 'Mire Shackle reaches farther and binds longer.'],
  ['Crisp Lash', 'hammer', '#ef4444', 'Ash Rebuke refreshes faster against casters.'],
  ['Cold Verdict', 'crosshair', '#f87171', 'Merciless strikes hit critical seams.'],
  ['Stride Malice', 'wind', '#ef4444', 'Dread Stride clears snares sooner.'],
  ['Dreadblade Reach', 'greatsword', '#dc2626', 'Extended haft reaches evasive prey.'],
  ['Warmth of Ash', 'drop', '#f87171', 'Dread Stride heals a touch on cast.'],
  // Gate 1
  ['Cleave of Dusk', 'ash', '#f87171', 'Area sweeps strike significantly harder.'],
  ['Seared Sweep', 'flame', '#ef4444', 'Ashen Sweep costs less Dread.'],
  ['Mire Shackleflow', 'chain', '#dc2626', 'Mire Shackle yields extra Dread.'],
  ['Ember Siphon', 'drop', '#f87171', 'Sustain yourself through steady combat blows.'],
  [
    ['Flanking Pact', 'fang', '#ef4444', 'Punish exposed backs decisively.'],
    ['Dread Tempo', 'hourglass', '#f87171', 'Accelerate every swing and cooldown.'],
  ],
  ['Ironclad Ash', 'shield', '#b91c1c', 'Layered protection against heavy hits.'],
  [
    ['Cinder Guard', 'shield', '#dc2626', 'Trade speed for resolute mitigation.'],
    ['Reaver March', 'boot', '#f87171', 'Close distances rapidly across scorched ground.'],
  ],
  ['Cinderflare Pulse', 'star', '#f87171', 'Awaken reactive class procs more often.'],
  [
    ['Harsh Rebuke', 'hammer', '#ef4444', 'Ash Rebuke locks spellcasting longer.'],
    ['Tempered Drain', 'rune', '#dc2626', 'Reduce Dread cost across all spenders.'],
  ],
  ['Cruel Verdict', 'sword', '#f87171', 'Finish wounded enemies cleanly.'],
  ['Ashen Mantle', 'crown', '#ef4444', 'Mantle of Ash returns sooner.'],
  ['Unbreaking Snare', 'chain', '#b91c1c', 'Extend root, slow, and interrupt durations.'],
  // Gate 2
  ['Cinder Mastery', 'greatsword', '#ef4444', 'Broad mastery of dread arms.'],
  [
    ['Ashbound Leech', 'drop', '#f87171', 'Restore health on every brutal blow.'],
    ['Relentless Pace', 'hourglass', '#ef4444', 'Trim cooldowns across the full kit.'],
  ],
  ['Dreadplate Bulk', 'helm', '#b91c1c', 'Resilient plate absorbs fierce strikes.'],
  ['Smoldering Edge', 'flame', '#f87171', 'Higher crit rate & weapon force.'],
  ['Cinder Banner', 'heart', '#ef4444', 'Mantle of Ash lasts longer with extra resource.'],
  ['Smokewing Stride', 'wing', '#dc2626', 'Endurance & mobility united.'],
  // Capstones
  ['High Grimsteel', 'greatsword', '#f87171', 'Capstone: Grim Slash & Ashen Sweep burn with fearsome might.'],
  ['Shroud of Cinder', 'crown', '#ef4444', 'Capstone: Mantle of Ash shields and heals at towering scale.'],
  ['Harbinger of Ash', 'ash', '#dc2626', 'Capstone: Blazing tempo, procs, and cooldown velocity.'],
];

const templarSpec1Defs = [ // Dawnwarden ↔ Ashwarden
  n('Dawnwarden Stance', 'shield', '#fbbf24', 'Anchor the frontline in radiant resilience.', { damageTakenPct: -6, maxHpFlat: 28, healingDonePct: 6 }),
  n('Mending Sweep', 'wing', '#fde047', 'Halo Sweep returns health on every swing.', ab('halo_sweep', { selfHealOnCast: 12, damagePct: 10 })),
  n('Sun-Chain Anchor', 'chain', '#f59e0b', 'Fetter of Light slows harder and returns sooner.', ab('fetter_of_light', { cooldownFlat: -1.8, durationFlat: 1.0 })),
  n('Dawnplate Core', 'helm', '#d97706', 'Boost maximum health reserves.', { maxHpPct: 5 }),
  n('Steady Cut', 'sword', '#fbbf24', 'Sunsteel Cut yields reliable Radiance.', ab('sunsteel_cut', { resourceGainFlat: 4, damagePct: 6 })),
  n('Warm Restoration', 'heart', '#34d399', 'Amplifies all self-healing effects.', { healingDonePct: 10 }),
  n('Glancing Halo', 'shield', '#fde047', 'Diminish incoming strike impact.', { damageTakenPct: -4 }),
  n('Stride Mend', 'feather', '#fbbf24', 'Righteous Stride restores generous health.', ab('righteous_stride', { selfHealOnCast: 24, cooldownFlat: -2.5 })),
  n('Iron Rebuke', 'hammer', '#f59e0b', 'Solar Rebuke cycles briskly.', ab('solar_rebuke', { cooldownFlat: -2.2, durationFlat: 0.8 })),
  n('Vessel of Light', 'chalice', '#fde047', 'Higher Radiance ceiling for clutch sweeps.', { maxMpFlat: 25 }),
  // Gate 1
  n('Bastion Crest', 'crown', '#fbbf24', 'Crest of Dawn protects longer and sooner.', ab('crest_of_dawn', { durationFlat: 2.5, cooldownFlat: -12 })),
  n('Warden Rhythm', 'hourglass', '#f59e0b', 'Tighter cadence between guard & control.', { cooldownReductionPct: 4, hastePct: 3 }),
  n('Bright Bulwark', 'sun', '#fde047', 'AoE pressure combined with mitigation.', { aoeDamagePct: 10, damageTakenPct: -2 }),
  n('Wide Fetter', 'chain', '#d97706', 'Extend Fetter of Light reach & Radiance.', ab('fetter_of_light', { rangeFlat: 4.0, resourceGainFlat: 8 })),
  ch(
    ['Sunsteel Balm', 'heart', '#34d399', 'Sunsteel Cut mends wounds with each hit.', ab('sunsteel_cut', { selfHealOnCast: 8 })],
    ['Thrifty Vow', 'rune', '#fbbf24', 'Trim Radiance spend across every tool.', { costReductionPct: 14 }],
  ),
  n('Sweeping Guard', 'wing', '#fde047', 'Halo Sweep widens & cools down faster.', ab('halo_sweep', { radiusFlat: 2.0, cooldownFlat: -1.0 })),
  n('Living Pillar', 'shield', '#fbbf24', 'Heavy armor & vitality.', { maxHpFlat: 34, damageTakenPct: -5 }),
  n('Golden Spark', 'star', '#fde047', 'Consistent reactive proc cadence.', { procChanceBonus: 0.08 }),
  ch(
    ['Fleet Warden', 'boot', '#fbbf24', 'Outpace threats in full plate.', { moveSpeedPct: 12 }],
    ['Vengeful Dawn', 'sword', '#f59e0b', 'Stronger retaliation damage.', { damageDealtPct: 9 }],
  ),
  n('Radiant Stamina', 'helm', '#d97706', 'Amplify health and healing output.', { maxHpPct: 4, healingDonePct: 7 }),
  ch(
    ['Freeing Stride', 'feather', '#fde047', 'Righteous Stride returns rapidly.', ab('righteous_stride', { cooldownFlat: -4.0, costFlat: -10 })],
    ['Holding Chains', 'chain', '#f59e0b', 'Fetter of Light grips foes relentlessly.', ab('fetter_of_light', { durationFlat: 1.8, damagePct: 28 })],
  ),
  n('Unshaken Vow', 'diamond', '#fbbf24', 'Mitigation & resource steadiness.', { damageTakenPct: -3, resourceRegenPct: 10 }),
  // Gate 2
  n('Sanctuary Steel', 'shield', '#fde047', 'Masterwork plate mitigates damage.', { damageTakenPct: -3, maxHpFlat: 24 }),
  n('Halcyon Sweep', 'wing', '#fbbf24', 'Halo Sweep heals heavily on lower cost.', ab('halo_sweep', { costFlat: -8, selfHealOnCast: 22, damagePct: 14 })),
  n('Dawn Leech', 'heart', '#34d399', 'Reliable combat lifesteal.', { lifestealPct: 5, healingDonePct: 6 }),
  n('Sentinel Weight', 'anvil', '#d97706', 'Stronger holds and steady blows.', { ccDurationPct: 10, damageDealtPct: 4 }),
  ch(
    ['Immortal Dawn', 'crown', '#fde047', 'Crest of Dawn becomes a huge clutch save.', ab('crest_of_dawn', { cooldownFlat: -18, selfHealOnCast: 55 })],
    ['Eternal Guard', 'shield', '#fbbf24', 'Permanent mitigation and brisk haste.', { damageTakenPct: -7, hastePct: 8 }],
  ),
  n('Sovereign Plate', 'helm', '#f59e0b', 'Deep maximum health reserve.', { maxHpPct: 6 }),
  // Capstones
  n('Citadel of Sun', 'shield', '#fde047', 'Capstone: Unbreakable bastion of golden steel and healing.', { maxHpPct: 12, damageTakenPct: -10, healingDonePct: 16 }),
  n('Crown of Sunrise', 'crown', '#fbbf24', 'Capstone: Crest of Dawn & Righteous Stride sustain endlessly.', mix(ab('crest_of_dawn', { cooldownFlat: -16, durationFlat: 3.5 }), ab('righteous_stride', { cooldownFlat: -4.0, selfHealOnCast: 32 }), { maxMpFlat: 20 })),
  n('Halo Sentinel', 'wing', '#f59e0b', 'Capstone: Halo Sweep & Fetter of Light dominate skirmishes.', mix(ab('halo_sweep', { damagePct: 38, radiusFlat: 3.0, selfHealOnCast: 24 }), ab('fetter_of_light', { cooldownFlat: -2.5, durationFlat: 1.5 }), { ccDurationPct: 20 })),
];

const reaverSpec1Skins = [ // Ashwarden (exact mirror of Dawnwarden)
  ['Ashwarden Stance', 'shield', '#ef4444', 'Anchor the frontline in blackened resilience.'],
  ['Siphoning Sweep', 'axe', '#f87171', 'Ashen Sweep returns health on every swing.'],
  ['Mire-Chain Anchor', 'chain', '#dc2626', 'Mire Shackle slows harder and returns sooner.'],
  ['Ashplate Core', 'helm', '#b91c1c', 'Boost maximum health reserves.'],
  ['Steady Slash', 'sword', '#ef4444', 'Grim Slash yields reliable Dread.'],
  ['Blood Restoration', 'heart', '#f87171', 'Amplifies all self-healing effects.'],
  ['Glancing Cinder', 'shield', '#ef4444', 'Diminish incoming strike impact.'],
  ['Stride Drain', 'wind', '#dc2626', 'Dread Stride restores generous health.'],
  ['Iron Lash', 'hammer', '#b91c1c', 'Ash Rebuke cycles briskly.'],
  ['Vessel of Dread', 'chalice', '#f87171', 'Higher Dread ceiling for clutch sweeps.'],
  // Gate 1
  ['Bastion Mantle', 'crown', '#ef4444', 'Mantle of Ash protects longer and sooner.'],
  ['Warden Cadence', 'hourglass', '#dc2626', 'Tighter cadence between guard & control.'],
  ['Smoldering Bulwark', 'ash', '#f87171', 'AoE pressure combined with mitigation.'],
  ['Wide Shackle', 'chain', '#b91c1c', 'Extend Mire Shackle reach & Dread.'],
  [
    ['Grimsteel Balm', 'heart', '#f87171', 'Grim Slash mends wounds with each hit.'],
    ['Thrifty Pact', 'rune', '#ef4444', 'Trim Dread spend across every tool.'],
  ],
  ['Sweeping Shroud', 'axe', '#f87171', 'Ashen Sweep widens & cools down faster.'],
  ['Living Monolith', 'shield', '#ef4444', 'Heavy armor & vitality.'],
  ['Cinder Spark', 'star', '#f87171', 'Consistent reactive proc cadence.'],
  [
    ['Fleet Ashwarden', 'boot', '#ef4444', 'Outpace threats in full plate.'],
    ['Vengeful Dusk', 'sword', '#dc2626', 'Stronger retaliation damage.'],
  ],
  ['Ashen Stamina', 'helm', '#b91c1c', 'Amplify health and healing output.'],
  [
    ['Freeing Dread', 'wind', '#f87171', 'Dread Stride returns rapidly.'],
    ['Grasping Chains', 'chain', '#dc2626', 'Mire Shackle grips foes relentlessly.'],
  ],
  ['Unshaken Pact', 'diamond', '#ef4444', 'Mitigation & resource steadiness.'],
  // Gate 2
  ['Obsidian Steel', 'shield', '#f87171', 'Masterwork plate mitigates damage.'],
  ['Cinder Sweep', 'axe', '#ef4444', 'Ashen Sweep heals heavily on lower cost.'],
  ['Ash Leech', 'heart', '#f87171', 'Reliable combat lifesteal.'],
  ['Warden Weight', 'anvil', '#b91c1c', 'Stronger holds and steady blows.'],
  [
    ['Immortal Ash', 'crown', '#f87171', 'Mantle of Ash becomes a huge clutch save.'],
    ['Eternal Shroud', 'shield', '#ef4444', 'Permanent mitigation and brisk haste.'],
  ],
  ['Sovereign Iron', 'helm', '#dc2626', 'Deep maximum health reserve.'],
  // Capstones
  ['Citadel of Cinder', 'shield', '#f87171', 'Capstone: Unbreakable bastion of blackened steel and healing.'],
  ['Crown of Embers', 'crown', '#ef4444', 'Capstone: Mantle of Ash & Dread Stride sustain endlessly.'],
  ['Ashen Sentinel', 'axe', '#dc2626', 'Capstone: Ashen Sweep & Mire Shackle dominate skirmishes.'],
];

const templarSpec2Defs = [ // Solstriker ↔ Cinderblade
  n('Solstriker Zeal', 'sun', '#fde047', 'Ignite your blade with blistering solar cleave.', { damageDealtPct: 8, critChancePct: 4 }),
  n('Radiant Sweep', 'wing', '#fbbf24', 'Halo Sweep cleaves fiercely through packs.', ab('halo_sweep', { damagePct: 18 })),
  n('Gleaming Cut', 'sword', '#fde047', 'Sunsteel Cut slices harder with bonus reach.', ab('sunsteel_cut', { damagePct: 14, rangeFlat: 0.6 })),
  n('Zealous Haste', 'hourglass', '#fbbf24', 'Faster blade rhythm accelerates every cast.', { hastePct: 5 }),
  n('Blinding Crits', 'crosshair', '#fde047', 'Raise critical strike rate.', { critChancePct: 4 }),
  n('Sunfire Fuel', 'flame', '#f59e0b', 'Sunsteel Cut fills Radiance rapidly.', ab('sunsteel_cut', { resourceGainFlat: 5 })),
  n('Solar Weight', 'diamond', '#fde047', 'Heavier critical strikes.', { critMultBonus: 0.15 }),
  n('Arcing Halo', 'wing', '#fbbf24', 'Widen & hasten Halo Sweep.', ab('halo_sweep', { radiusFlat: 2.0, cooldownFlat: -1.0 })),
  n('Backlight Strike', 'fang', '#f59e0b', 'Punish turning foes from behind.', { rearBonusPct: 14 }),
  n('Warm Siphon', 'drop', '#fde047', 'Aggressive hits restore shallow wounds.', { lifestealPct: 5 }),
  // Gate 1
  n('Noon Cleave', 'sun', '#fde047', 'Halo Sweep costs less & hits harder.', ab('halo_sweep', { costFlat: -8, damagePct: 18 })),
  n('Fervent Steel', 'greatsword', '#fbbf24', 'Lifts global damage & execute power.', { damageDealtPct: 5, executeBonusPct: 6 }),
  n('Sunburst Arcs', 'flame', '#f59e0b', 'Amplify every area blow.', { aoeDamagePct: 12 }),
  n('Searing Rebuke', 'hammer', '#fbbf24', 'Solar Rebuke cracks hard on interrupts.', ab('solar_rebuke', { damagePct: 45, cooldownFlat: -2.0 })),
  ch(
    ['Corona Edge', 'diamond', '#fde047', 'Colossal critical strike multiplier.', { critMultBonus: 0.3, critChancePct: 4 }],
    ['Solar Frenzy', 'hourglass', '#fbbf24', 'Blistering global haste.', { hastePct: 12 }],
  ),
  n('Seared Chains', 'chain', '#f59e0b', 'Fetter of Light hits sharper & fuels Radiance.', ab('fetter_of_light', { damagePct: 30, resourceGainFlat: 10 })),
  n('Flare Surge', 'star', '#fde047', 'Trigger Sunflare procs dramatically more often.', { procChanceBonus: 0.12 }),
  n('Bright Economy', 'rune', '#fbbf24', 'Reduce Radiance costs across spenders.', { costReductionPct: 12 }),
  ch(
    ['Pursuit Stride', 'boot', '#fde047', 'Swift footwork prevents kiting.', { moveSpeedPct: 12, maxMpFlat: 15 }],
    ['Radiant Thirst', 'heart', '#34d399', 'Generous healing from raw melee damage.', { lifestealPct: 8 }],
  ),
  n('Dawn Verdict', 'greatsword', '#fbbf24', 'Execute low-HP enemies cleanly.', { executeBonusPct: 10, critChancePct: 3 }),
  ch(
    ['Zenith Crest', 'crown', '#fde047', 'Crest of Dawn recharges briskly with bonus resource.', ab('crest_of_dawn', { cooldownFlat: -16, resourceGainFlat: 25 })],
    ['Golden Rush', 'feather', '#fbbf24', 'Righteous Stride resets rapidly.', ab('righteous_stride', { cooldownFlat: -4.0, selfHealOnCast: 22 })],
  ),
  n('Incandescent Pace', 'sun', '#f59e0b', 'Balanced power & swing speed.', { damageDealtPct: 4, hastePct: 4 }),
  // Gate 2
  n('Starsteel Might', 'anvil', '#fde047', 'Heavy impact behind every slash.', { damageDealtPct: 6, maxHpFlat: 18 }),
  n('Blazing Cut', 'sword', '#fbbf24', 'Sunsteel Cut becomes a ferocious core strike.', ab('sunsteel_cut', { damagePct: 26, rangeFlat: 0.8 })),
  n('Apex Radiance', 'crosshair', '#fde047', 'High crit chance & impact.', { critChancePct: 5, critMultBonus: 0.1 }),
  n('Daybreak Cycle', 'hourglass', '#f59e0b', 'Shorter cooldowns sustain nonstop pressure.', { cooldownReductionPct: 6, damageDealtPct: 4 }),
  ch(
    ['Final Judgment', 'fang', '#fde047', 'Massive execute bonus on weakened foes.', { executeBonusPct: 26, critChancePct: 5 }],
    ['Halo Storm', 'wing', '#fbbf24', 'Supercharge Halo Sweep damage & speed.', ab('halo_sweep', { damagePct: 42, cooldownFlat: -1.4 })],
  ),
  n('Sunblood Vigor', 'drop', '#fbbf24', 'Sustain through fierce skirmishes.', { lifestealPct: 5, maxHpPct: 4 }),
  // Capstones
  n('Solaris Glaive', 'greatsword', '#fde047', 'Capstone: Sunsteel Cut hits like blazing starlight with lethal crits.', mix(ab('sunsteel_cut', { damagePct: 35, resourceGainFlat: 8 }), { critChancePct: 8, critMultBonus: 0.3 })),
  n('Ring of Noon', 'wing', '#fbbf24', 'Capstone: Halo Sweep erupts across wide packs with relentless power.', mix(ab('halo_sweep', { damagePct: 48, radiusFlat: 3.5, cooldownFlat: -1.6 }), { aoeDamagePct: 20 })),
  n('Avatar of Dawn', 'crown', '#f59e0b', 'Capstone: Unstoppable haste, cooldown cycling, and lifesteal.', { hastePct: 15, cooldownReductionPct: 10, lifestealPct: 10, damageDealtPct: 8 }),
];

const reaverSpec2Skins = [ // Cinderblade (exact mirror of Solstriker)
  ['Cinderblade Fury', 'flame', '#f87171', 'Ignite your blade with blistering ashen cleave.'],
  ['Scorched Sweep', 'axe', '#ef4444', 'Ashen Sweep cleaves fiercely through packs.'],
  ['Rending Slash', 'sword', '#f87171', 'Grim Slash slices harder with bonus reach.'],
  ['Fevered Haste', 'hourglass', '#ef4444', 'Faster blade rhythm accelerates every cast.'],
  ['Cruel Crits', 'crosshair', '#f87171', 'Raise critical strike rate.'],
  ['Ember Fuel', 'ash', '#dc2626', 'Grim Slash fills Dread rapidly.'],
  ['Ashen Weight', 'diamond', '#f87171', 'Heavier critical strikes.'],
  ['Arcing Ash', 'axe', '#ef4444', 'Widen & hasten Ashen Sweep.'],
  ['Backstab Pact', 'fang', '#dc2626', 'Punish turning foes from behind.'],
  ['Blood Siphon', 'drop', '#f87171', 'Aggressive hits restore shallow wounds.'],
  // Gate 1
  ['Dusk Cleave', 'flame', '#f87171', 'Ashen Sweep costs less & hits harder.'],
  ['Wicked Steel', 'greatsword', '#ef4444', 'Lifts global damage & execute power.'],
  ['Ember Arcs', 'ash', '#dc2626', 'Amplify every area blow.'],
  ['Searing Lash', 'hammer', '#ef4444', 'Ash Rebuke cracks hard on interrupts.'],
  [
    ['Pyre Edge', 'diamond', '#f87171', 'Colossal critical strike multiplier.'],
    ['Ash Frenzy', 'hourglass', '#ef4444', 'Blistering global haste.'],
  ],
  ['Seared Mire', 'chain', '#dc2626', 'Mire Shackle hits sharper & fuels Dread.'],
  ['Cinder Surge', 'star', '#f87171', 'Trigger Cinderflare procs dramatically more often.'],
  ['Dark Economy', 'rune', '#ef4444', 'Reduce Dread costs across spenders.'],
  [
    ['Pursuit Dread', 'boot', '#f87171', 'Swift footwork prevents kiting.'],
    ['Crimson Thirst', 'heart', '#ef4444', 'Generous healing from raw melee damage.'],
  ],
  ['Dusk Verdict', 'greatsword', '#ef4444', 'Execute low-HP enemies cleanly.'],
  [
    ['Zenith Mantle', 'crown', '#f87171', 'Mantle of Ash recharges briskly with bonus resource.'],
    ['Shadow Rush', 'wind', '#ef4444', 'Dread Stride resets rapidly.'],
  ],
  ['Smoldering Pace', 'flame', '#dc2626', 'Balanced power & swing speed.'],
  // Gate 2
  ['Dreadsteel Might', 'anvil', '#f87171', 'Heavy impact behind every slash.'],
  ['Blazing Slash', 'sword', '#ef4444', 'Grim Slash becomes a ferocious core strike.'],
  ['Apex Dread', 'crosshair', '#f87171', 'High crit chance & impact.'],
  ['Nightfall Cycle', 'hourglass', '#dc2626', 'Shorter cooldowns sustain nonstop pressure.'],
  [
    ['Final Sentence', 'fang', '#f87171', 'Massive execute bonus on weakened foes.'],
    ['Ash Storm', 'axe', '#ef4444', 'Supercharge Ashen Sweep damage & speed.'],
  ],
  ['Ashblood Vigor', 'drop', '#ef4444', 'Sustain through fierce skirmishes.'],
  // Capstones
  ['Dreadfire Halberd', 'greatsword', '#f87171', 'Capstone: Grim Slash hits like falling slag with lethal crits.'],
  ['Ring of Cinders', 'axe', '#ef4444', 'Capstone: Ashen Sweep erupts across wide packs with relentless power.'],
  ['Avatar of Ash', 'crown', '#dc2626', 'Capstone: Unstoppable haste, cooldown cycling, and lifesteal.'],
];

const reaverClassDefs = buildMirroredDefs(templarClassDefs, reaverClassSkins, TEMPLAR_TO_REAVER_ABILITY);
const reaverSpec1Defs = buildMirroredDefs(templarSpec1Defs, reaverSpec1Skins, TEMPLAR_TO_REAVER_ABILITY);
const reaverSpec2Defs = buildMirroredDefs(templarSpec2Defs, reaverSpec2Skins, TEMPLAR_TO_REAVER_ABILITY);

// ============================================================================
// 8 & 9. DRUID ↔ ROGUE (NEW — versatile nature & cunning trickster)
// ============================================================================

const DRUID_ABILITY_MAP = {
  heavy_slash: 'thorn_wrath',
  goading_shout: 'rejuvenating_bloom',
  bull_rush: 'entangling_roots',
  iron_brace: 'bear_embrace',
  pommel_strike: 'verdant_swarm',
  stand_firm: 'heart_of_the_grove',
};

const ROGUE_ABILITY_MAP = {
  quick_shot: 'sinister_strike',
  full_draw: 'eviscerate',
  hobble_shot: 'garrote',
  arrow_rain: 'garrote',
  muzzle_shot: 'kidney_shot',
  gale_quiver: 'cloak_of_shadows',
  // also support warrior->rogue fallback for shared skeletons (class tree skeletons are warrior-based)
  heavy_slash: 'sinister_strike',
  goading_shout: 'garrote',
  bull_rush: 'eviscerate',
  iron_brace: 'shadow_step',
  pommel_strike: 'kidney_shot',
  stand_firm: 'cloak_of_shadows',
};

// helper to auto-generate nature/trickster flavored skin lists matching any source skeleton
function genSkins(sourceDefs, prefix, tint, icon, flavor) {
  return sourceDefs.map((def, i) => {
    if (def && Array.isArray(def.choice)) {
      return [
        [`${prefix} Path A ${i}`, icon, tint, flavor],
        [`${prefix} Path B ${i}`, icon, tint, flavor],
      ];
    }
    return [`${prefix} ${i + 1}`, icon, tint, flavor];
  });
}

// Druid uses warrior skeletons (class 36, specs 31) — mirrored with verdant skins
const druidClassSkins = genSkins(warriorClassDefs, 'Bloom', '#4aa85a', 'leaf', 'Verdant growth strengthens every vine.');
const druidWardenSkins = genSkins(warriorBastionDefs, 'Warden', '#6ee7a0', 'leaf', 'Guardian of the grove.');
const druidFeralSkins = genSkins(warriorBreakerDefs, 'Feral Bloom', '#4aa85a', 'fang', 'Wild shape unleashed.');

const druidClassDefs = buildMirroredDefs(warriorClassDefs, druidClassSkins, DRUID_ABILITY_MAP);
const druidWardenDefs = buildMirroredDefs(warriorBastionDefs, druidWardenSkins, DRUID_ABILITY_MAP);
const druidFeralDefs = buildMirroredDefs(warriorBreakerDefs, druidFeralSkins, DRUID_ABILITY_MAP);

// Rogue uses ranger skeletons for variety (class 36) — but also map warrior abilities for fallback
const rogueClassSkins = genSkins(rangerClassDefs, 'Trick', '#c9a84c', 'fang', 'Cunning misdirection.');
const rogueAssassinSkins = genSkins(rangerDeadeyeDefs, 'Assassin', '#f6d56b', 'fang', 'Precise lethal strikes.');
const rogueShadowSkins = genSkins(rangerGalehunterDefs, 'Shadow', '#a0a0c0', 'wind', 'Unseen footwork.');

const rogueClassDefs = buildMirroredDefs(rangerClassDefs, rogueClassSkins, ROGUE_ABILITY_MAP);
const rogueAssassinDefs = buildMirroredDefs(rangerDeadeyeDefs, rogueAssassinSkins, ROGUE_ABILITY_MAP);
const rogueShadowDefs = buildMirroredDefs(rangerGalehunterDefs, rogueShadowSkins, ROGUE_ABILITY_MAP);

// ============================================================================
// 10. MONK — Dawnsworn martial discipline (Chi builder/spender, stone wards)
// ============================================================================

const MONK_ABILITY_MAP = {
  heavy_slash: 'palm_strike',
  goading_shout: 'whirling_kick',
  bull_rush: 'paralyzing_palm',
  iron_brace: 'stone_stance',
  pommel_strike: 'wind_rebuke',
  stand_firm: 'serenity',
};

const monkClassSkins = genSkins(warriorClassDefs, 'Discipline', '#2dd4bf', 'wind', 'Centered breath sharpens every strike.');
const monkStoneSkins = genSkins(warriorBastionDefs, 'Stonefist', '#a8a29e', 'shield', 'Unshakable stone endures every blow.');
const monkGaleSkins = genSkins(warriorBreakerDefs, 'Galefist', '#5eead4', 'wind', 'Wind-like flurries overwhelm foes.');

const monkClassDefs = buildMirroredDefs(warriorClassDefs, monkClassSkins, MONK_ABILITY_MAP);
const monkStoneDefs = buildMirroredDefs(warriorBastionDefs, monkStoneSkins, MONK_ABILITY_MAP);
const monkGaleDefs = buildMirroredDefs(warriorBreakerDefs, monkGaleSkins, MONK_ABILITY_MAP);

// ============================================================================
// Exported Complete Class + Dual-Spec Registry
// ============================================================================

export const TALENT_TREES = {
  warrior: {
    classId: 'warrior',
    accent: '#e07052',
    classTree: hydrateTree(CLASS_SKELETON, warriorClassDefs, {
      id: 'warrior_class',
      name: "Soldier's Discipline",
      subtitle: 'Warrior Class Tree',
      accent: '#f97316',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, warriorBastionDefs, {
        id: 'bastion',
        name: 'Bastion',
        role: 'Tank · Bulwark',
        tagline: 'Fortress armor, sustaining Iron Braces, and battlefield threat.',
        icon: 'shield',
        accent: '#f59e0b',
        bgGlow: 'rgba(245, 158, 11, 0.24)',
        bgGlowSecondary: 'rgba(180, 83, 9, 0.16)',
        emblem: 'fortress',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, warriorBreakerDefs, {
        id: 'breaker',
        name: 'Breaker',
        role: 'Damage · Melee',
        tagline: 'Crushing Heavy Slashes, savage crits, and relentless bloodrush.',
        icon: 'axe',
        accent: '#ef4444',
        bgGlow: 'rgba(239, 68, 68, 0.26)',
        bgGlowSecondary: 'rgba(153, 27, 27, 0.18)',
        emblem: 'anvil_axe',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  ranger: {
    classId: 'ranger',
    accent: '#5ec467',
    classTree: hydrateTree(CLASS_SKELETON, rangerClassDefs, {
      id: 'ranger_class',
      name: "Wayfarer's Craft",
      subtitle: 'Ranger Class Tree',
      accent: '#22c55e',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, rangerDeadeyeDefs, {
        id: 'deadeye',
        name: 'Deadeye',
        role: 'Damage · Sniper',
        tagline: 'Extended-range Full Draws, lethal crits, and ruthless executes.',
        icon: 'crosshair',
        accent: '#22c55e',
        bgGlow: 'rgba(34, 197, 94, 0.24)',
        bgGlowSecondary: 'rgba(21, 128, 61, 0.16)',
        emblem: 'longbow',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, rangerGalehunterDefs, {
        id: 'galehunter',
        name: 'Galehunter',
        role: 'Damage · Volley',
        tagline: 'Blistering haste, sweeping Arrow Rain barrages, and windstep kiting.',
        icon: 'wind',
        accent: '#14b8a6',
        bgGlow: 'rgba(20, 184, 166, 0.26)',
        bgGlowSecondary: 'rgba(13, 148, 136, 0.16)',
        emblem: 'tempest_hawk',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  cleric: {
    classId: 'cleric',
    accent: '#f4d06f',
    classTree: hydrateTree(CLASS_SKELETON, clericClassDefs, {
      id: 'cleric_class',
      name: 'Lantern Creed',
      subtitle: 'Cleric Class Tree',
      accent: '#fbbf24',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, clericBeaconDefs, {
        id: 'beacon',
        name: 'Beacon',
        role: 'Healer · Triage',
        tagline: 'Soothing HoTs, rapid Mends, and colossal Chorus of Light saves.',
        icon: 'lantern',
        accent: '#fde047',
        bgGlow: 'rgba(250, 204, 21, 0.24)',
        bgGlowSecondary: 'rgba(202, 138, 4, 0.16)',
        emblem: 'lantern_wings',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, clericSunscribeDefs, {
        id: 'sunscribe',
        name: 'Sunscribe',
        role: 'Hybrid · Radiant',
        tagline: 'High-speed solar Gleams, lifestealing verses, and battle mending.',
        icon: 'sun',
        accent: '#f59e0b',
        bgGlow: 'rgba(245, 158, 11, 0.26)',
        bgGlowSecondary: 'rgba(234, 88, 12, 0.16)',
        emblem: 'sun_quill',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  wizard: {
    classId: 'wizard',
    accent: '#56b4ff',
    classTree: hydrateTree(CLASS_SKELETON, wizardClassDefs, {
      id: 'wizard_class',
      name: 'Arcane Fundamentals',
      subtitle: 'Wizard Class Tree',
      accent: '#38bdf8',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, wizardGlacierbornDefs, {
        id: 'glacierborn',
        name: 'Glacierborn',
        role: 'Damage · Frost',
        tagline: 'Shattering Frost Shards, wide Rime Rings, and icy control.',
        icon: 'frost',
        accent: '#38bdf8',
        bgGlow: 'rgba(56, 189, 248, 0.30)',
        bgGlowSecondary: 'rgba(14, 116, 144, 0.22)',
        emblem: 'frost_wyrm',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, wizardAstralmancerDefs, {
        id: 'astralmancer',
        name: 'Astralmancer',
        role: 'Damage · Starlight',
        tagline: 'Astronomical Starbursts, branching Forked Bolts, and Prism haste.',
        icon: 'star',
        accent: '#818cf8',
        bgGlow: 'rgba(129, 140, 248, 0.28)',
        bgGlowSecondary: 'rgba(59, 130, 246, 0.18)',
        emblem: 'star_prism',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  warlock: {
    classId: 'warlock',
    accent: '#a855f7',
    classTree: hydrateTree(CLASS_SKELETON, warlockClassDefs, {
      id: 'warlock_class',
      name: 'Pact Lore',
      subtitle: 'Warlock Class Tree',
      accent: '#a855f7',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, warlockPlagueweaverDefs, {
        id: 'plagueweaver',
        name: 'Plagueweaver',
        role: 'Damage · Curses',
        tagline: 'Relentless Blight Curse ticks and cascades of free Hex Omens.',
        icon: 'curse',
        accent: '#22c55e',
        bgGlow: 'rgba(168, 85, 247, 0.24)',
        bgGlowSecondary: 'rgba(34, 197, 94, 0.18)',
        emblem: 'blight_eye',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, warlockEclipsecallerDefs, {
        id: 'eclipsecaller',
        name: 'Eclipsecaller',
        role: 'Damage · Ruin',
        tagline: 'Colossal Ruin Orb detonations, heavy drains, and brutal executes.',
        icon: 'moon',
        accent: '#d946ef',
        bgGlow: 'rgba(217, 70, 239, 0.28)',
        bgGlowSecondary: 'rgba(126, 34, 206, 0.20)',
        emblem: 'eclipse_crown',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  templar: {
    classId: 'templar',
    accent: '#f5c84c',
    mirrorOf: 'reaver',
    classTree: hydrateTree(CLASS_SKELETON, templarClassDefs, {
      id: 'templar_class',
      name: 'Sunsteel Oath',
      subtitle: 'Templar Class Tree',
      accent: '#fbbf24',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, templarSpec1Defs, {
        id: 'dawnwarden',
        name: 'Dawnwarden',
        role: 'Bruiser · Bulwark',
        tagline: 'Radiant sustain, golden armor, and unbreakable chains of light.',
        icon: 'shield',
        accent: '#fbbf24',
        bgGlow: 'rgba(251, 191, 36, 0.26)',
        bgGlowSecondary: 'rgba(217, 119, 6, 0.18)',
        emblem: 'dawn_shield',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, templarSpec2Defs, {
        id: 'solstriker',
        name: 'Solstriker',
        role: 'Damage · Cleave',
        tagline: 'Blazing Sunsteel Cuts, sweeping Halo arcs, and zealous crits.',
        icon: 'sun',
        accent: '#fde047',
        bgGlow: 'rgba(253, 224, 71, 0.26)',
        bgGlowSecondary: 'rgba(245, 158, 11, 0.18)',
        emblem: 'solar_glaive',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  reaver: {
    classId: 'reaver',
    accent: '#e05561',
    mirrorOf: 'templar',
    classTree: hydrateTree(CLASS_SKELETON, reaverClassDefs, {
      id: 'reaver_class',
      name: 'Ashen Pact',
      subtitle: 'Reaver Class Tree',
      accent: '#ef4444',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, reaverSpec1Defs, {
        id: 'ashwarden',
        name: 'Ashwarden',
        role: 'Bruiser · Bulwark',
        tagline: 'Cinder sustain, blackened armor, and inescapable mire shackles.',
        icon: 'shield',
        accent: '#ef4444',
        bgGlow: 'rgba(239, 68, 68, 0.28)',
        bgGlowSecondary: 'rgba(153, 27, 27, 0.20)',
        emblem: 'cinder_shield',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, reaverSpec2Defs, {
        id: 'cinderblade',
        name: 'Cinderblade',
        role: 'Damage · Cleave',
        tagline: 'Scorching Grim Slashes, wide Ashen Sweeps, and merciless crits.',
        icon: 'flame',
        accent: '#f87171',
        bgGlow: 'rgba(248, 113, 113, 0.28)',
        bgGlowSecondary: 'rgba(185, 28, 28, 0.18)',
        emblem: 'dread_halberd',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  druid: {
    classId: 'druid',
    accent: '#4aa85a',
    classTree: hydrateTree(CLASS_SKELETON, druidClassDefs, {
      id: 'druid_class',
      name: 'Verdant Circle',
      subtitle: 'Druid Class Tree',
      accent: '#4aa85a',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, druidWardenDefs, {
        id: 'warden',
        name: 'Warden',
        role: 'Hybrid · Guardian',
        tagline: 'Living bark armor, blooming mends, and steadfast root guardianship.',
        icon: 'leaf',
        accent: '#4aa85a',
        bgGlow: 'rgba(74, 168, 90, 0.26)',
        bgGlowSecondary: 'rgba(34, 107, 54, 0.18)',
        emblem: 'oak_shield',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, druidFeralDefs, {
        id: 'feral_bloom',
        name: 'Feral Bloom',
        role: 'Damage · Swarm',
        tagline: 'Thorny wrath barrages, parasitic swarms, and wild shapeshift surges.',
        icon: 'fang',
        accent: '#86f0aa',
        bgGlow: 'rgba(110, 217, 150, 0.26)',
        bgGlowSecondary: 'rgba(74, 168, 90, 0.18)',
        emblem: 'thorn_claw',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  rogue: {
    classId: 'rogue',
    accent: '#c9a84c',
    classTree: hydrateTree(CLASS_SKELETON, rogueClassDefs, {
      id: 'rogue_class',
      name: 'Shadowcraft',
      subtitle: 'Rogue Class Tree',
      accent: '#c9a84c',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, rogueAssassinDefs, {
        id: 'assassin',
        name: 'Assassin',
        role: 'Damage · Burst',
        tagline: 'Lethal garrotes, brutal eviscerates, and ruthless executes from behind.',
        icon: 'fang',
        accent: '#f6d56b',
        bgGlow: 'rgba(201, 168, 76, 0.26)',
        bgGlowSecondary: 'rgba(139, 111, 24, 0.18)',
        emblem: 'twin_daggers',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, rogueShadowDefs, {
        id: 'nightblade',
        name: 'Nightblade',
        role: 'Damage · Evasion',
        tagline: 'Shadow steps, kidney locks, and cloaked haste that vanishes mid-fight.',
        icon: 'wind',
        accent: '#a0a0c0',
        bgGlow: 'rgba(160, 160, 192, 0.26)',
        bgGlowSecondary: 'rgba(100, 100, 132, 0.18)',
        emblem: 'shadow_step',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },

  monk: {
    classId: 'monk',
    accent: '#2dd4bf',
    classTree: hydrateTree(CLASS_SKELETON, monkClassDefs, {
      id: 'monk_class',
      name: 'Way of Still Wind',
      subtitle: 'Monk Class Tree',
      accent: '#2dd4bf',
      recommendedOrder: DEFAULT_CLASS_ORDER,
    }),
    specs: [
      hydrateTree(SPEC_SKELETON, monkStoneDefs, {
        id: 'stonefist',
        name: 'Stonefist',
        role: 'Tank · Bulwark',
        tagline: 'Rooted stone stances, enduring wards, and mending breath.',
        icon: 'shield',
        accent: '#a8a29e',
        bgGlow: 'rgba(168, 162, 158, 0.26)',
        bgGlowSecondary: 'rgba(120, 113, 108, 0.18)',
        emblem: 'oak_shield',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
      hydrateTree(SPEC_SKELETON, monkGaleDefs, {
        id: 'galefist',
        name: 'Galefist',
        role: 'Damage · Flurry',
        tagline: 'Whirling kicks, paralyzing palms, and serenity burst windows.',
        icon: 'wind',
        accent: '#5eead4',
        bgGlow: 'rgba(45, 212, 191, 0.26)',
        bgGlowSecondary: 'rgba(20, 184, 166, 0.18)',
        emblem: 'tempest_hawk',
        recommendedOrder: DEFAULT_SPEC_ORDER,
      }),
    ],
  },
};

export { TEMPLAR_TO_REAVER_ABILITY };
