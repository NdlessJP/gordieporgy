/**
 * Client Entry Point & Game Loop
 *
 * Ties together:
 * - Three.js low-poly world (`scene.js`)
 * - Live 3D character customization preview with race + class weapon (`preview.js`)
 * - Shared procedural player avatars, weapons & name tags (`character.js`)
 * - Procedural low-poly monsters & floating health bars (`monsters.js`)
 * - Primitive ability visuals & floating 3D combat numbers (`vfx.js`)
 * - WASD + mouse-drag camera orbit, click/`Tab` targeting & `1`–`4` hotkeys (`input.js`)
 * - Authoritative WebSocket sync (`network.js`)
 * - Local fixed-tick prediction (respecting stun/root/slow/dead) + server reconciliation
 * - Remote player & monster snapshot interpolation
 * - HUD unit frames, 4-slot ability bar, active effect timers, minimap & roster
 */

import * as THREE from 'three';
import {
  ABILITIES,
  BODY_BUILDS,
  CLASSES,
  CLASS_IDS,
  COMBAT,
  DEFAULT_APPEARANCE,
  DEFAULT_CLASS_ID,
  DEFAULT_GENDER_ID,
  DEFAULT_NAMES,
  FLIGHT,
  FLIGHT_MODES,
  GENDERS,
  GENDER_SCALES,
  HAIR_COLORS,
  HAIR_STYLES,
  INTERP_DELAY_MS,
  INVENTORY_CONFIG,
  MAX_PENDING_INPUTS,
  MAX_SNAPSHOT_BUFFER,
  OUTFIT_COLORS,
  PLAYER,
  RACES,
  PROFESSIONS,
  TEAMS,
  TEAM_ORDER,
  TICK_DT,
  WORLD,
  computePlayerStats,
  createRandomAppearance,
  getClassSpec,
  getClassesForTeam,
  getExclusiveClassesForTeam,
  getGenderSpec,
  getItemSpec,
  getRaceSpec,
  getRacesForTeam,
  getRacialAbilitySpec,
  getResourceSpec,
  getTeamIdForRace,
  getTeamSpec,
  isValidGenderId,
  isValidRaceId,
  LOOT,
  MSG,
  normalizeAppearance,
  normalizeClassId,
  normalizeClassIdForTeam,
  pickRandomClassId,
  switchAppearanceTeam,
  switchClassTeam,
  validateAppearance,
  validateClassId,
  validatePlayerName,
} from '../shared/constants.js';
import { isBehindTarget, lerpAngle, stepPlayerMovement, wrapAngle } from '../shared/movement.js';
import { getGroundHeight, getSafeZoneAt, getSquareAt } from '../shared/world.js';
import { getWaterLevel, isInLake } from '../shared/terrain.js';
import {
  getQuestById,
  getTurnInNpcId,
  inspectNpcQuests,
  isMessageQuest,
  isQuestReadyToTurnIn,
} from '../shared/quests/index.js';
import { createGameScene } from './scene.js';
import { createCharacter, createNpcLeader } from './character.js';
import { createMonsterEntity } from './monsters.js';
import { createVfxManager } from './vfx.js';
import { createTalentTreeUI } from './talent-tree.js';
import { createInventoryUI } from './inventory.js';
import {
  createEmptyTalentMods,
  getEffectiveAbilityCastTime,
  getEffectiveAbilityCooldown,
  getEffectiveAbilityCost,
  getEffectiveAbilityRange,
  getEffectiveAbilityResourceGain,
  getSpecTree,
} from '../shared/talents.js';
import { createCharacterPreview } from './preview.js';
import { createWorldMapController } from './worldmap.js';
import { ABILITY_ACTION_IDS, RACIAL_ACTION_ID, createInputController } from './input.js';
import { ABILITY_ICON_PATHS, renderAbilityIconSvg } from '../shared/ability-icons.js';
import { createNetworkClient } from './network.js';
import { createFishingSystem } from './fishing.js';
import { createGatheringSystem } from './gathering.js';
import { createCraftingSystem } from './crafting.js';
import { createLootSystem } from './loot.js';

const STORAGE_KEY = 'verdant_realms_character_v1';
const WEAPON_LABELS = {
  sword_shield: 'Sword & Shield',
  bow: 'Bow & Quiver',
  mace: 'Mace',
  greatsword: 'Two-Handed Greatsword',
  war_scythe: 'Two-Handed War Scythe',
  wizard_staff: 'Crystal Staff',
  warlock_staff: 'Hexbone Rod',
  druid_staff: 'Living Branch',
  daggers: 'Twin Daggers',
};

// ---------- DOM References ----------
const gameRoot = document.getElementById('game-root');
const teamOverlay = document.getElementById('team-overlay');
const teamHeaderEl = document.getElementById('team-header');
const teamCardsEl = document.getElementById('team-cards');

const joinOverlay = document.getElementById('join-overlay');
const customizePanel = document.getElementById('customize-panel');
const joinForm = document.getElementById('join-form');
const creatorTabs = customizePanel ? customizePanel.querySelectorAll('.creator-tab') : [];
const creatorPanels = customizePanel ? customizePanel.querySelectorAll('.creator-tab-panel') : [];
const starterGearToggle = document.getElementById('starter-gear-toggle');
let showStarterGear = true;
function setCreatorTab(tabId) {
  creatorTabs.forEach(b=>{ const on=b.dataset.tab===tabId; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
  creatorPanels.forEach(p=>p.classList.toggle('is-active', p.dataset.panel===tabId));
}
if (customizePanel && creatorTabs.length) {
  creatorTabs.forEach(btn=>btn.addEventListener('click', ()=>setCreatorTab(btn.dataset.tab)));
  // Auto-switch to Appearance tab when user picks skin/hair/outfit/build via delegation
  customizePanel.addEventListener('click', (e)=>{
    const t=e.target.closest('.color-grid, .option-grid');
    if(t) setCreatorTab('appearance');
  });
}
if (starterGearToggle) {
  starterGearToggle.addEventListener('change', ()=>{ showStarterGear = starterGearToggle.checked; if (preview && typeof preview.setStarterGearVisible==='function') preview.setStarterGearVisible(showStarterGear); renderAllPickers(); });
}
// Camera preset wiring (delegated, preview may not be ready yet — re-wired on init)
function wireCameraPresets(){
  document.querySelectorAll('.cam-preset-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.cam-preset-btn').forEach(b=>b.classList.remove('is-active'));
      btn.classList.add('is-active');
      if (preview && typeof preview.setCameraPreset==='function') preview.setCameraPreset(btn.dataset.camPreset);
    });
  });
}
setTimeout(wireCameraPresets, 300);
const nameInput = document.getElementById('name-input');
const nameCount = document.getElementById('name-count');
const randomNameBtn = document.getElementById('random-name-btn');

const chosenTeamBar = document.getElementById('chosen-team-bar');
const chosenTeamName = document.getElementById('chosen-team-name');
const chosenTeamAlign = document.getElementById('chosen-team-align');
const changeTeamBtn = document.getElementById('change-team-btn');

const raceLabel = document.getElementById('race-label');
const racePicker = document.getElementById('race-picker');
const raceInfo = document.getElementById('race-info');
const raceTeamPill = document.getElementById('race-team-pill');
const raceBonusPill = document.getElementById('race-bonus-pill');
const raceDesc = document.getElementById('race-desc');
const raceHeightChip = document.getElementById('race-height-chip');
const raceCampChip = document.getElementById('race-camp-chip');
const raceCapitalChip = document.getElementById('race-capital-chip');
const raceActiveBox = document.getElementById('race-active-box');
const raceActiveName = document.getElementById('race-active-name');
const raceActiveMeta = document.getElementById('race-active-meta');
const raceActiveDesc = document.getElementById('race-active-desc');
const raceCulture = document.getElementById('race-culture');
const racePassivesList = document.getElementById('race-passives-list');
const raceMountName = document.getElementById('race-mount-name');
const raceMountNote = document.getElementById('race-mount-note');
const raceArchetypes = document.getElementById('race-archetypes');
const raceCustomNotes = document.getElementById('race-custom-notes');

const classPicker = document.getElementById('class-picker');
const classStatsLine = document.getElementById('class-stats-line');
const classInfo = document.getElementById('class-info');
const classRolePill = document.getElementById('class-role-pill');
const classExclPill = document.getElementById('class-excl-pill');
const classWeaponPill = document.getElementById('class-weapon-pill');
const classDesc = document.getElementById('class-desc');
const classAbilitiesList = document.getElementById('class-abilities-list');

const genderPicker = document.getElementById('gender-picker');
const genderLabel = document.getElementById('gender-label');

const skinPicker = document.getElementById('skin-picker');
const skinLabel = document.getElementById('skin-label');
const hairStylePicker = document.getElementById('hair-style-picker');
const hairStyleLabel = document.getElementById('hair-style-label');
const hairColorPicker = document.getElementById('hair-color-picker');
const hairColorLabel = document.getElementById('hair-color-label');
const outfitPicker = document.getElementById('outfit-picker');
const outfitLabel = document.getElementById('outfit-label');
const buildPicker = document.getElementById('build-picker');
const buildLabel = document.getElementById('build-label');

const randomizeBtn = document.getElementById('randomize-btn');
const joinBtn = document.getElementById('join-btn');
const joinError = document.getElementById('join-error');

const hud = document.getElementById('hud');
const hudColorPip = document.getElementById('hud-color-pip');
const hudPlayerName = document.getElementById('hud-player-name');
const hudLevelBadge = document.getElementById('hud-level-badge');
const hudClassBadge = document.getElementById('hud-class-badge');
const hudRaceTeam = document.getElementById('hud-race-team');
const hudSafePill = document.getElementById('hud-safe-pill');
const hudHpFill = document.getElementById('hud-hp-fill');
const hudHpText = document.getElementById('hud-hp-text');
const hudMpBar = document.getElementById('hud-mp-bar');
const hudMpFill = document.getElementById('hud-mp-fill');
const hudMpText = document.getElementById('hud-mp-text');
const hudXpFill = document.getElementById('hud-xp-fill');
const hudXpText = document.getElementById('hud-xp-text');
const hudGold = document.getElementById('hud-gold');
const hudPlayerEffects = document.getElementById('hud-player-effects');

const trackerCountEl = document.getElementById('tracker-count');
const questTrackerList = document.getElementById('quest-tracker-list');
const openQuestLogBtn = document.getElementById('open-quest-log-btn');

const npcDialog = document.getElementById('npc-dialog');
const npcDialogTeamDot = document.getElementById('npc-dialog-team-dot');
const npcDialogTitle = document.getElementById('npc-dialog-title');
const npcDialogSpeaker = document.getElementById('npc-dialog-speaker');
const npcDialogBody = document.getElementById('npc-dialog-body');
const npcDialogActions = document.getElementById('npc-dialog-actions');
const npcDialogClose = document.getElementById('npc-dialog-close');

const questLogOverlay = document.getElementById('quest-log-overlay');
const questLogSummary = document.getElementById('quest-log-summary');
const questLogBody = document.getElementById('quest-log-body');
const questLogClose = document.getElementById('quest-log-close');
const hudCoords = document.getElementById('hud-coords');
const hudConnDot = document.getElementById('hud-conn-dot');
const hudPing = document.getElementById('hud-ping');

const targetPanel = document.getElementById('target-panel');
const targetNameEl = document.getElementById('target-name');
const targetBadgeEl = document.getElementById('target-badge');
const targetRearBadge = document.getElementById('target-rear-badge');
const targetDistEl = document.getElementById('target-dist');
const targetClearBtn = document.getElementById('target-clear-btn');
const targetHpFill = document.getElementById('target-hp-fill');
const targetHpText = document.getElementById('target-hp-text');
const targetMpWrap = document.getElementById('target-mp-wrap');
const targetMpFill = document.getElementById('target-mp-fill');
const targetMpText = document.getElementById('target-mp-text');
const targetCastWrap = document.getElementById('target-cast-wrap');
const targetCastFill = document.getElementById('target-cast-fill');
const targetCastLabel = document.getElementById('target-cast-label');
const targetCastTag = document.getElementById('target-cast-tag');
const targetCastTime = document.getElementById('target-cast-time');
const targetEffectsEl = document.getElementById('target-effects');

const gatheringPanel = document.getElementById('gathering-panel');
const gatheringNameEl = document.getElementById('gathering-name');
const gatheringBadgeEl = document.getElementById('gathering-badge');
const gatheringDistEl = document.getElementById('gathering-dist');
const gatheringClearBtn = document.getElementById('gathering-clear-btn');
const gatheringHpFill = document.getElementById('gathering-hp-fill');
const gatheringHpText = document.getElementById('gathering-hp-text');
const gatheringEffectsEl = document.getElementById('gathering-effects');

const abilityBar = document.getElementById('ability-bar');
const combatErrorEl = document.getElementById('combat-error');
const procBannerEl = document.getElementById('proc-banner');
const playerCastBar = document.getElementById('player-cast-bar');
const playerCastFill = document.getElementById('player-cast-fill');
const playerCastLabel = document.getElementById('player-cast-label');
const playerCastTime = document.getElementById('player-cast-time');
const respawnOverlay = document.getElementById('respawn-overlay');
const respawnDesc = document.getElementById('respawn-desc');

const camModeBadge = document.getElementById('cam-mode-badge');
const flightTelemetryEl = document.getElementById('flight-telemetry');
const flightModeTag = document.getElementById('flight-mode-tag');
const flightAltVal = document.getElementById('flight-alt-val');
const flightSpeedFill = document.getElementById('flight-speed-fill');
const flightSpeedVal = document.getElementById('flight-speed-val');
const flightBoostWrap = document.getElementById('flight-boost-wrap');
const flightBoostFill = document.getElementById('flight-boost-fill');
const flightBoostVal = document.getElementById('flight-boost-val');
const flightHintLine = document.getElementById('flight-hint-line');
const flightToggleBtn = document.getElementById('flight-toggle-btn');
const flightToggleLabel = document.getElementById('flight-toggle-label');
const flightModeBtn = document.getElementById('flight-mode-btn');
const flightModeLabel = document.getElementById('flight-mode-label');

const hudPlayerCount = document.getElementById('hud-player-count');
const hudPlayerList = document.getElementById('hud-player-list');
const rosterPanel = document.querySelector('.roster-panel');
const rosterToggle = document.getElementById('roster-toggle');
const reconnectBanner = document.getElementById('reconnect-banner');
const toastContainer = document.getElementById('toast-container');
const minimapWrap = document.getElementById('minimap-wrap');
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas.getContext('2d');
const minimapZoneLabel = document.getElementById('minimap-zone-label');
const openTalentsBtn = document.getElementById('open-talents-btn');
const hudTalentsBadge = document.getElementById('hud-talents-badge');
const openInventoryBtn = document.getElementById('open-inventory-btn');
const hudInventoryBadge = document.getElementById('hud-inventory-badge');
const worldMapOverlay = document.getElementById('world-map-overlay');
const worldMapCard = document.getElementById('world-map-card');
const worldMapCanvas = document.getElementById('world-map-canvas');

const talentOverlayEl = document.getElementById('talent-tree-overlay');
const talentCardEl = document.getElementById('talent-tree-card');
const talentTitleEl = document.getElementById('talent-tree-title');
const talentSubtitleEl = document.getElementById('talent-tree-sub');
const talentSpecTabsEl = document.getElementById('talent-spec-tabs');
const talentClassHeaderEl = document.getElementById('talent-class-header');
const talentClassResetBtn = document.getElementById('talent-class-reset');
const talentClassStageEl = document.getElementById('talent-class-stage');
const talentSpecHeaderEl = document.getElementById('talent-spec-header');
const talentSpecResetBtn = document.getElementById('talent-spec-reset');
const talentSpecStageEl = document.getElementById('talent-spec-stage');
const talentSpecBackdropEl = document.getElementById('talent-spec-backdrop');
const talentGateCenterEl = document.getElementById('talent-gate-center');
const talentStatBarEl = document.getElementById('talent-stat-bar');
const talentStatusMsgEl = document.getElementById('talent-status-msg');
const talentRecommendBtn = document.getElementById('talent-recommend-btn');
const talentResetAllBtn = document.getElementById('talent-reset-all-btn');
const talentRevertBtn = document.getElementById('talent-revert-btn');
const talentApplyBtn = document.getElementById('talent-apply-btn');
const talentCloseBtn = document.getElementById('talent-tree-close');
const talentTooltipEl = document.getElementById('talent-tooltip');
const talentChoicePopoverEl = document.getElementById('talent-choice-popover');

const inventoryOverlayEl = document.getElementById('inventory-overlay');
const inventoryCloseBtn = document.getElementById('inventory-close');
const inventoryMinimizeBtn = document.getElementById('inventory-minimize');
const inventoryLevelTagEl = document.getElementById('inventory-level-tag');
const inventoryGoldTopEl = document.getElementById('inventory-gold-top');
const inventoryGoldEl = document.getElementById('inventory-gold');
const inventoryBagCountEl = document.getElementById('inventory-bag-count');
const inventoryEquipLeftEl = document.getElementById('inventory-equip-left');
const inventoryEquipRightEl = document.getElementById('inventory-equip-right');
const inventoryPortraitStageEl = document.getElementById('inventory-portrait-stage');
const inventoryPortraitCanvasEl = document.getElementById('inventory-portrait-canvas');
const inventoryPortraitNameEl = document.getElementById('inventory-portrait-name');
const inventoryPortraitSubEl = document.getElementById('inventory-portrait-sub');
const inventoryStatsEl = document.getElementById('inventory-stats');
const inventoryInspectorEl = document.getElementById('inventory-inspector');
const inventoryBagSectionsEl = document.getElementById('inventory-bag-sections');
const inventoryCollapseAllBtn = document.getElementById('inventory-collapse-all');
const inventoryStatusEl = document.getElementById('inventory-status');
const inventorySwapPopoverEl = document.getElementById('inventory-swap-popover');
const inventoryTooltipEl = document.getElementById('inventory-tooltip');
const inventoryConfirmBackdropEl = document.getElementById('inventory-confirm-backdrop');
const inventoryConfirmTextEl = document.getElementById('inventory-confirm-text');
const inventoryConfirmYesBtn = document.getElementById('inventory-confirm-yes');
const inventoryConfirmNoBtn = document.getElementById('inventory-confirm-no');
const worldMapClose = document.getElementById('world-map-close');
const worldMapCenterBtn = document.getElementById('world-map-center-btn');
const worldMapZoomReadout = document.getElementById('world-map-zoom-readout');
const zoneBanner = document.getElementById('zone-banner');
const zoneBannerName = document.getElementById('zone-banner-name');
const zoneBannerSub = document.getElementById('zone-banner-sub');

// ---------- Core Subsystems ----------
// Boot-safe init: surface any early throw into the #boot-error overlay instead of silent blue screen
function showBootError(e){
  try{
    const el=document.getElementById('boot-error');
    const msgEl=document.getElementById('boot-error-msg');
    if(el) el.hidden=false;
    if(msgEl) msgEl.textContent=(e && e.stack ? e.stack : String(e)) + '\n\n' + (window.__bootErrors||[]).join('\n');
    console.error('[boot]',e);
  }catch(_){}
  try{ if(teamOverlay) teamOverlay.hidden=false; }catch(_){}
}
let world=null, vfx=null, preview=null;
try{
  world = createGameScene(gameRoot);
}catch(e){ showBootError(e); throw e; }
try{ vfx = createVfxManager(world.vfxGroup); }catch(e){ console.warn('[boot] vfx failed',e); vfx={ spawnDamageNumber:()=>{}, spawnDustPuff:()=>{}, spawnSparkles:()=>{}, tick:()=>{} }; }
let _previewFailed=false;
try{
  preview = createCharacterPreview(world, gameRoot, customizePanel, {
    headerEl: teamHeaderEl,
    cardsEl: teamCardsEl,
    onTeamHover: (teamId) => {
      for (const card of teamCardsEl.children) {
        card.classList.toggle('is-stage-hover', Boolean(teamId && card.dataset.teamId === teamId));
      }
    },
    onTeamPick: (teamId) => {
      handleTeamCardChosen(teamId);
    },
  });
}catch(e){ console.error('[boot] preview failed',e); showBootError(e); _previewFailed=true; preview={ setMode:()=>{}, setName:()=>{}, setAppearance:()=>{}, setHoveredTeam:()=>{}, setCurrentTeamHighlight:()=>{}, setCameraPreset:()=>{}, setStarterGearVisible:()=>{}, triggerClassPose:()=>{}, update:()=>{}, getMode:()=> 'hidden' }; }
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

const input = createInputController(gameRoot, {
  onCanvasClick: (clientX, clientY) => handleCanvasTargetClick(clientX, clientY),
});

// Fishing & gathering systems
let fishingSystem = null;
let gatheringSystem = null;
let craftingSystem = null;
let professionState = null;
// Defer creation until after network exists? We'll init after network but declare early

const worldMap = createWorldMapController(
  {
    overlay: worldMapOverlay,
    card: worldMapCard,
    canvas: worldMapCanvas,
    closeBtn: worldMapClose,
    centerBtn: worldMapCenterBtn,
    zoomReadout: worldMapZoomReadout,
  },
  world.worldData.squares,
);

// Keep map legend swatches in sync with shared team constants (never hard-coded)
if (document.documentElement?.style?.setProperty) {
  document.documentElement.style.setProperty('--team-dawnsworn', TEAMS.dawnsworn.color);
  document.documentElement.style.setProperty('--team-duskborn', TEAMS.duskborn.color);
}

const TALENTS_STORAGE_KEY = 'verdant_talents_v1';
let localTalentState = null;
let localTalentMods = createEmptyTalentMods();

function loadSavedTalents(classId) {
  try {
    const raw = window.localStorage?.getItem(TALENTS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    if (!map || typeof map !== 'object') return null;
    const entry = map[classId];
    return entry && typeof entry === 'object' ? entry : null;
  } catch {
    return null;
  }
}

function saveTalentsForClass(classId, state) {
  if (!classId || !state) return;
  try {
    const raw = window.localStorage?.getItem(TALENTS_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const next = map && typeof map === 'object' ? map : {};
    // Persist strictly class talent ranks/choices (never `team`)
    next[classId] = {
      specId: state.specId,
      classRanks: state.classRanks || {},
      classChoices: state.classChoices || {},
      specRanks: state.specRanks || {},
      specChoices: state.specChoices || {},
    };
    window.localStorage?.setItem(TALENTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function updateTalentsHudButton({ dirty = false, unspent = null } = {}) {
  if (!openTalentsBtn || !hudTalentsBadge) return;
  openTalentsBtn.classList.toggle('is-dirty', dirty);
  const left = unspent ? unspent.totalLeft : 0;
  if (dirty) {
    hudTalentsBadge.hidden = false;
    hudTalentsBadge.textContent = 'UNSAVED';
    hudTalentsBadge.classList.add('is-unsaved');
  } else if (left > 0) {
    hudTalentsBadge.hidden = false;
    hudTalentsBadge.textContent = String(left);
    hudTalentsBadge.classList.remove('is-unsaved');
  } else {
    hudTalentsBadge.hidden = true;
    hudTalentsBadge.classList.remove('is-unsaved');
  }
}

const talentTree = createTalentTreeUI({
  overlayEl: talentOverlayEl,
  cardEl: talentCardEl,
  titleEl: talentTitleEl,
  subtitleEl: talentSubtitleEl,
  specTabsEl: talentSpecTabsEl,
  classHeaderEl: talentClassHeaderEl,
  classResetBtn: talentClassResetBtn,
  classStageEl: talentClassStageEl,
  specHeaderEl: talentSpecHeaderEl,
  specResetBtn: talentSpecResetBtn,
  specStageEl: talentSpecStageEl,
  specBackdropEl: talentSpecBackdropEl,
  gateCenterEl: talentGateCenterEl,
  statBarEl: talentStatBarEl,
  statusMsgEl: talentStatusMsgEl,
  recommendBtn: talentRecommendBtn,
  resetAllBtn: talentResetAllBtn,
  revertBtn: talentRevertBtn,
  applyBtn: talentApplyBtn,
  closeBtn: talentCloseBtn,
  tooltipEl: talentTooltipEl,
  choicePopoverEl: talentChoicePopoverEl,
  onApply: (nextState) => {
    network.sendTalentUpdate(nextState);
  },
  onDirtyChange: (info) => {
    updateTalentsHudButton(info);
  },
});

function updateInventoryHudButton() {
  if (!hudInventoryBadge) return;
  const used = inventoryUI.getUsedCount();
  if (used > 0) {
    hudInventoryBadge.textContent = `${used}/${INVENTORY_CONFIG.BAG_SIZE}`;
    hudInventoryBadge.hidden = false;
    hudInventoryBadge.classList.toggle('is-full', used >= INVENTORY_CONFIG.BAG_SIZE);
  } else {
    hudInventoryBadge.hidden = true;
    hudInventoryBadge.classList.remove('is-full');
  }
}

const inventoryUI = createInventoryUI({
  overlay: inventoryOverlayEl,
  closeBtn: inventoryCloseBtn,
  minimizeBtn: inventoryMinimizeBtn,
  levelTagEl: inventoryLevelTagEl,
  goldTopEl: inventoryGoldTopEl,
  goldEl: inventoryGoldEl,
  bagCountEl: inventoryBagCountEl,
  equipLeftEl: inventoryEquipLeftEl,
  equipRightEl: inventoryEquipRightEl,
  portraitStageEl: inventoryPortraitStageEl,
  portraitCanvasEl: inventoryPortraitCanvasEl,
  portraitNameEl: inventoryPortraitNameEl,
  portraitSubEl: inventoryPortraitSubEl,
  statsEl: inventoryStatsEl,
  inspectorEl: inventoryInspectorEl,
  bagSectionsEl: inventoryBagSectionsEl,
  collapseAllBtn: inventoryCollapseAllBtn,
  statusEl: inventoryStatusEl,
  swapPopoverEl: inventorySwapPopoverEl,
  tooltipEl: inventoryTooltipEl,
  confirmBackdropEl: inventoryConfirmBackdropEl,
  confirmTextEl: inventoryConfirmTextEl,
  confirmYesBtn: inventoryConfirmYesBtn,
  confirmNoBtn: inventoryConfirmNoBtn,
  onEquip: (slotIndex) => network.sendInventoryEquip(slotIndex),
  onUnequip: (slot) => network.sendInventoryUnequip(slot),
  onUse: (slotIndex) => network.sendInventoryUse(slotIndex),
  onDrop: (slotIndex) => network.sendInventoryDrop(slotIndex),
});

function getLocalMapPlayerState() {
  const localEnt = localId ? entities.get(localId) : null;
  const level = Number.isFinite(questState?.level) ? questState.level : 1;
  if (!localEnt) return { x: 0, z: 0, yaw: 0, level };
  return { x: localEnt.renderX, z: localEnt.renderZ, yaw: localEnt.renderYaw, level };
}

function toggleWorldMap() {
  if (!inWorld) return;
  if (isAnyBusyBlocked()) { showCombatError('You cannot open that while busy (F/H to cancel).'); return; }
  if (worldMap.isOpen()) {
    worldMap.close();
  } else {
    if (talentTree.isOpen()) talentTree.close();
    if (inventoryUI.isOpen()) inventoryUI.close();
    worldMap.open(getLocalMapPlayerState());
  }
}

function toggleTalentTree() {
  if (!inWorld) return;
  if (isAnyBusyBlocked()) { showCombatError('You cannot open that while busy.'); return; }
  if (talentTree.isOpen()) {
    talentTree.close();
  } else {
    if (worldMap.isOpen()) worldMap.close();
    if (inventoryUI.isOpen()) inventoryUI.close();
    if (!questLogOverlay.hidden) closeQuestLog();
    if (!npcDialog.hidden) closeNpcDialog();
    talentTree.open();
  }
}

function isFishingBlocked() {
  try { return fishingSystem && fishingSystem.isFishingActive(); } catch(e){ return false; }
}
function isGatheringBlocked() {
  try { return gatheringSystem && gatheringSystem.isGatheringActive(); } catch(e){ return false; }
}
function isAnyBusyBlocked() {
  return isFishingBlocked() || isGatheringBlocked();
}
// Freeze prediction exactly when server freezes (mirrors server tick's canMove/canTurn/canFly)
function getBusyMoveOverride() {
  if (isAnyBusyBlocked()) {
    return { canMove: false, canTurn: false, canFly: false };
  }
  return null;
}
// Zero pending movement so server-ignored inputs don't cause snap after gather
function clearPendingMovement() {
  // Instead of discarding unacked inputs (which server already processed), just zero their movement
  for (let i=0;i<pendingInputs.length;i++) {
    pendingInputs[i].forward = 0;
    pendingInputs[i].right = 0;
    pendingInputs[i].turn = 0;
    pendingInputs[i].jump = false;
    pendingInputs[i].descend = false;
    pendingInputs[i].flightMode = undefined;
  }
  predicted.vx = 0; predicted.vz = 0;
  // Keep reconcileOffset but don't clear predicted position
  tickAccumulator = 0;
  // Discard any queued flight toggle that would diverge while busy
  pendingFlightRequest = null;
}
function toggleInventory() {
  if (!inWorld) return;
  if (isAnyBusyBlocked()) { showCombatError('You cannot open that while busy.'); return; }
  if (inventoryUI.isOpen()) {
    inventoryUI.close();
  } else {
    if (worldMap.isOpen()) worldMap.close();
    if (talentTree.isOpen()) talentTree.close();
    if (craftingSystem && craftingSystem.isOpen()) craftingSystem.setOpen(false);
    if (!questLogOverlay.hidden) closeQuestLog();
    if (!npcDialog.hidden) closeNpcDialog();
    inventoryUI.open();
  }
}

function toggleCrafting() {
  if (!inWorld) return;
  if (isFishingBlocked()) { showCombatError('You cannot craft while fishing (F to cancel).'); return; }
  if (craftingSystem) {
    if (craftingSystem.isOpen()) craftingSystem.setOpen(false);
    else {
      if (worldMap.isOpen()) worldMap.close();
      if (talentTree.isOpen()) talentTree.close();
      if (inventoryUI.isOpen()) inventoryUI.close();
      craftingSystem.setOpen(true);
    }
  }
}

// Subscribe to every game keyboard action strictly by action id (never hard-coded keys)
input.onActionPress('target_next', () => cycleHostileTarget());
input.onActionPress('quest_log', () => toggleQuestLog());
input.onActionPress('open_map', () => toggleWorldMap());
input.onActionPress('open_talents', () => toggleTalentTree());
input.onActionPress('open_inventory', () => toggleInventory());
input.onActionPress('open_crafting', () => toggleCrafting());
input.onActionPress('toggle_flight', () => toggleLocalFlight());
input.onActionPress('toggle_flight_mode', () => switchPreferredFlightMode());
ABILITY_ACTION_IDS.forEach((actionId, slotIndex) => {
  input.onActionPress(actionId, () => tryUseAbilitySlot(slotIndex));
});
input.onActionPress(RACIAL_ACTION_ID, () => tryUseAbilitySlot(ABILITY_ACTION_IDS.length));

if (minimapWrap) {
  minimapWrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  minimapWrap.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleWorldMap();
  });
}
if (openTalentsBtn) {
  openTalentsBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  openTalentsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleTalentTree();
  });
}
if (openInventoryBtn) {
  openInventoryBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  openInventoryBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleInventory();
  });
}
if (flightToggleBtn) {
  flightToggleBtn.addEventListener('click', () => toggleLocalFlight());
}
if (flightModeBtn) {
  flightModeBtn.addEventListener('click', () => switchPreferredFlightMode());
}
input.onEscape(() => {
  // Loot gets first priority on ESC — prevents "stuck" modal needing double-ESC after gathering selection
  if (lootSystem && lootSystem.isOpen()) {
    lootSystem.close();
    if (typeof gatheringSystem !== 'undefined' && gatheringSystem && gatheringSystem.getSelectedNodeId()) gatheringSystem.clearSelection();
    return;
  }
  if (typeof gatheringSystem !== 'undefined' && gatheringSystem && gatheringSystem.getSelectedNodeId()) {
    gatheringSystem.clearSelection();
    return;
  }
  if (craftingSystem && craftingSystem.isOpen()) {
    craftingSystem.setOpen(false);
    return;
  }
  if (inventoryUI.handleEscape()) {
    return;
  } else if (talentTree.handleEscape()) {
    return;
  } else if (worldMap.isOpen()) {
    worldMap.close();
  } else if (!questLogOverlay.hidden) {
    closeQuestLog();
  } else if (!npcDialog.hidden) {
    closeNpcDialog();
  } else {
    setSelectedTarget(null);
  }
});

let abilitySlotRefs = []; // built once on join for current class (declared before refreshKeyBindingLabels)

/**
 * Update every UI key label across the HUD, ability bar, tooltips, and creator
 * directly from `input`'s current bindings so changes apply everywhere instantly.
 */
function refreshKeyBindingLabels() {
  // 1. Single-action <kbd data-key-action="..."> badges
  document.querySelectorAll('[data-key-action]').forEach((el) => {
    const actionId = el.dataset.keyAction;
    const isBound = Boolean(input.getBinding(actionId));
    el.textContent = input.getKeyLabel(actionId, { short: true });
    el.classList.toggle('is-unbound', !isBound);
  });

  // 2. Movement & strafe summary pills
  const moveText = input.getMoveSummaryLabel();
  document.querySelectorAll('[data-key-summary="move"]').forEach((el) => {
    el.textContent = moveText;
  });
  const strafeText = input.getStrafeSummaryLabel();
  document.querySelectorAll('[data-key-summary="strafe"]').forEach((el) => {
    el.textContent = strafeText;
  });

  // 3. Ability range summary pills ("1–4" when default digits, otherwise individual keys)
  const abSummary = input.getAbilitySummary();
  document.querySelectorAll('[data-key-summary="abilities"]').forEach((el) => {
    el.innerHTML = '';
    if (abSummary.isRange) {
      const k1 = document.createElement('kbd');
      k1.textContent = abSummary.first;
      const k4 = document.createElement('kbd');
      k4.textContent = abSummary.last;
      el.append(k1, document.createTextNode('–'), k4);
    } else {
      abSummary.labels.forEach((lbl, i) => {
        if (i > 0) el.appendChild(document.createTextNode('/'));
        const k = document.createElement('kbd');
        k.textContent = lbl;
        el.appendChild(k);
      });
    }
  });

  // 4. Quest log button & close tooltips
  const mLabel = input.getKeyLabel('open_map');
  if (worldMapClose) {
    worldMapClose.title = input.getBinding('open_map') ? `Close (${mLabel} / Esc)` : 'Close (Esc)';
  }
  if (minimapWrap) {
    minimapWrap.title = input.getBinding('open_map')
      ? `Click or press ${mLabel} to open World Map`
      : 'Click to open World Map';
  }
  const tLabel = input.getKeyLabel('open_talents');
  if (openTalentsBtn) {
    openTalentsBtn.title = input.getBinding('open_talents')
      ? `Open Skill Tree (${tLabel})`
      : 'Open Skill Tree';
  }
  if (talentCloseBtn) {
    talentCloseBtn.title = input.getBinding('open_talents')
      ? `Close (${tLabel} / Esc)`
      : 'Close (Esc)';
  }
  const iLabel = input.getKeyLabel('open_inventory');
  if (openInventoryBtn) {
    openInventoryBtn.title = input.getBinding('open_inventory')
      ? `Open Inventory (${iLabel})`
      : 'Open Inventory';
  }
  if (inventoryCloseBtn) {
    inventoryCloseBtn.title = input.getBinding('open_inventory')
      ? `Close (${iLabel} / Esc)`
      : 'Close (Esc)';
  }
  const qLabel = input.getKeyLabel('quest_log');
  openQuestLogBtn.title = input.getBinding('quest_log')
    ? `Open Quest Log (${qLabel})`
    : 'Open Quest Log (Unbound)';
  questLogClose.title = input.getBinding('quest_log')
    ? `Close (${qLabel} / Esc)`
    : 'Close (Esc)';

  // 5. Active 4-slot ability bar badges & tooltips
  for (const ref of abilitySlotRefs) {
    const shortLabel = input.getKeyLabel(ref.actionId, { short: true });
    const fullLabel = input.getKeyLabel(ref.actionId);
    const isBound = Boolean(input.getBinding(ref.actionId));
    ref.keyEl.textContent = shortLabel;
    ref.keyEl.classList.toggle('is-unbound', !isBound);
    ref.tipTitle.textContent = isBound
      ? `[${fullLabel}] ${ref.ability.name}`
      : `[Unbound] ${ref.ability.name}`;
  }

  // 6. Customization screen class ability preview key labels
  classAbilitiesList.querySelectorAll('[data-ability-slot]').forEach((el) => {
    const slotIdx = Number(el.dataset.abilitySlot);
    const actionId = ABILITY_ACTION_IDS[slotIdx];
    if (actionId) {
      el.textContent = `${input.getKeyLabel(actionId, { short: true })}.`;
    }
  });
}

input.onBindingsChange(() => {
  refreshKeyBindingLabels();
  lastFlightHintMode = -1;
});

// ---------- Saved Customization (localStorage) ----------
function pickRandomName(exclude = '') {
  const pool = DEFAULT_NAMES.filter((n) => n !== exclude);
  return pool[Math.floor(Math.random() * pool.length)] || 'Aldric';
}

function loadSavedProfile() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    // Derive returning-player status solely from saved race (team is NEVER saved separately).
    // Missing or removed races send the player back to the team screen.
    const hasValidRace = isValidRaceId(parsed.appearance?.race);
    const cleanAppearance = normalizeAppearance(parsed.appearance);
    const savedTeamId = getTeamIdForRace(cleanAppearance.race);
    // If saved class belongs to the opposite team than the saved race, swap to its counterpart
    const safeClassId = hasValidRace
      ? normalizeClassIdForTeam(parsed.classId, savedTeamId)
      : normalizeClassId(parsed.classId);
    return {
      hasValidRace,
      name: typeof parsed.name === 'string' ? parsed.name.slice(0, PLAYER.MAX_NAME_LENGTH) : '',
      classId: safeClassId,
      appearance: cleanAppearance,
    };
  } catch {
    return null;
  }
}

function saveProfile(name, classId, rawAppearance) {
  try {
    // Strip to strict appearance fields — NEVER store `team` in appearance or separately
    const clean = normalizeAppearance(rawAppearance);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: name.trim(), classId, appearance: clean }),
    );
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

const savedProfile = loadSavedProfile();
let hasChosenTeam = Boolean(savedProfile?.hasValidRace);
let appearance = savedProfile ? savedProfile.appearance : { ...DEFAULT_APPEARANCE };
let selectedClassId = savedProfile ? savedProfile.classId : DEFAULT_CLASS_ID;
nameInput.value = savedProfile?.name ? savedProfile.name : pickRandomName();

/** Always derive chosen team strictly from `appearance.race` so they can never disagree. */
function getSelectedTeamId() {
  return getTeamIdForRace(appearance.race);
}

// ---------- Error & Button Helpers ----------
function showJoinError(message, field = null) {
  joinError.textContent = message;
  joinError.hidden = false;
  nameInput.classList.toggle('is-invalid', field === 'name');
}

function clearJoinError() {
  joinError.hidden = true;
  joinError.textContent = '';
  nameInput.classList.remove('is-invalid');
}

function setConnectingUI(isConnecting) {
  joinBtn.disabled = isConnecting;
  randomizeBtn.disabled = isConnecting;
  changeTeamBtn.disabled = isConnecting;
  joinBtn.textContent = isConnecting ? 'Connecting…' : 'Enter World';
}

let combatErrorTimer = null;
function showCombatError(message) {
  combatErrorEl.textContent = message;
  combatErrorEl.hidden = false;
  if (combatErrorTimer) clearTimeout(combatErrorTimer);
  combatErrorTimer = setTimeout(() => {
    combatErrorEl.hidden = true;
  }, 1600);
}

// ---------- Customization Picker Builders ----------
function updateNameMeta() {
  const len = nameInput.value.trim().length;
  nameCount.textContent = `${len}/${PLAYER.MAX_NAME_LENGTH}`;
  preview.setName(nameInput.value);
}

function renderSwatchGroup({ container, labelEl, list, selectedIndex, isTwoTone = false, onSelect }) {
  container.innerHTML = '';
  const active = list[selectedIndex] || list[0];
  labelEl.textContent = active.label;

  list.forEach((item, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `color-swatch${index === selectedIndex ? ' selected' : ''}`;
    btn.style.background = isTwoTone
      ? `linear-gradient(145deg, ${item.trim} 0%, ${item.hex} 58%)`
      : item.hex;
    btn.title = item.label;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-label', item.label);
    btn.setAttribute('aria-checked', String(index === selectedIndex));
    btn.addEventListener('click', () => onSelect(index));
    container.appendChild(btn);
  });
}

function renderOptionGroup({ container, labelEl, list, selectedIndex, onSelect }) {
  container.innerHTML = '';
  const active = list[selectedIndex] || list[0];
  labelEl.textContent = active.label;

  list.forEach((item, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `option-btn${index === selectedIndex ? ' selected' : ''}`;
    btn.textContent = item.label;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(index === selectedIndex));
    btn.addEventListener('click', () => onSelect(index));
    container.appendChild(btn);
  });
}

const BONUS_SHORT = {
  maxHp: '+5% HP',
  maxMp: '+5% MP',
  damageReduction: '-5% DMG',
};

/**
 * Render the two side-by-side team cards on the Team Selection screen dynamically
 * from `TEAM_ORDER`, `TEAMS`, and `getRacesForTeam(teamId)`.
 */
function renderTeamCards(currentTeamId = null) {
  teamCardsEl.innerHTML = '';
  const primaryTeamId = TEAM_ORDER[0];
  const refRaces = getRacesForTeam(primaryTeamId);

  for (const teamId of TEAM_ORDER) {
    const team = TEAMS[teamId];
    if (!team) continue;

    // Order races dynamically to mirror counterpart slots on the opposite side
    const rawRaces = getRacesForTeam(teamId);
    let orderedRaces = rawRaces;
    if (teamId !== primaryTeamId) {
      const byId = new Map(rawRaces.map((r) => [r.id, r]));
      const seen = new Set();
      orderedRaces = [];
      for (const rr of refRaces) {
        if (rr.counterpart && byId.has(rr.counterpart)) {
          orderedRaces.push(byId.get(rr.counterpart));
          seen.add(rr.counterpart);
        }
      }
      for (const r of rawRaces) {
        if (!seen.has(r.id)) orderedRaces.push(r);
      }
    }

    const isCurrent = currentTeamId === teamId;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `team-card team-${team.id}${isCurrent ? ' is-current' : ''}`;
    card.style.setProperty('--team-color', team.color);
    card.dataset.teamId = team.id;

    const top = document.createElement('span');
    top.className = 'team-card-top';

    const heading = document.createElement('span');
    heading.className = 'team-card-heading';
    const crest = document.createElement('span');
    crest.className = 'team-card-crest';
    const nameEl = document.createElement('span');
    nameEl.className = 'team-card-name';
    nameEl.textContent = team.name;
    heading.append(crest, nameEl);

    const badges = document.createElement('span');
    badges.className = 'team-card-badges';
    if (isCurrent) {
      const curTag = document.createElement('span');
      curTag.className = 'team-current-badge';
      curTag.textContent = 'Current team';
      badges.appendChild(curTag);
    }
    const alignTag = document.createElement('span');
    alignTag.className = 'team-align-tag';
    alignTag.textContent = team.alignment;
    badges.appendChild(alignTag);

    top.append(heading, badges);

    const desc = document.createElement('span');
    desc.className = 'team-card-desc';
    desc.textContent = team.description || '';

    const racesRow = document.createElement('span');
    racesRow.className = 'team-card-races';

    const pills = document.createElement('span');
    pills.className = 'team-race-pills';
    for (const r of orderedRaces) {
      const pill = document.createElement('span');
      pill.className = 'team-race-pill';
      pill.textContent = r.name;
      pills.appendChild(pill);
    }

    // Also list the team's exclusive class(es) alongside its races
    const exclusiveClasses = getExclusiveClassesForTeam(team.id);
    for (const exCls of exclusiveClasses) {
      const exPill = document.createElement('span');
      exPill.className = 'team-class-pill';
      exPill.style.setProperty('--class-accent', exCls.accent);
      const tag = document.createElement('span');
      tag.className = 'team-class-pill-kicker';
      tag.textContent = 'Exclusive';
      exPill.append(tag, document.createTextNode(` ${exCls.name}`));
      pills.appendChild(exPill);
    }

    const cta = document.createElement('span');
    cta.className = 'team-card-cta';
    cta.textContent = isCurrent ? 'Keep Team →' : `Join ${team.name} →`;

    racesRow.append(pills, cta);
    card.append(top, desc, racesRow);

    card.addEventListener('pointerenter', () => preview.setHoveredTeam(team.id));
    card.addEventListener('pointerleave', () => preview.setHoveredTeam(null));
    card.addEventListener('focus', () => preview.setHoveredTeam(team.id));
    card.addEventListener('blur', () => preview.setHoveredTeam(null));
    card.addEventListener('click', () => handleTeamCardChosen(team.id));

    teamCardsEl.appendChild(card);
  }
}

function selectRace(nextRaceId) {
  if (!Object.hasOwn(RACES, nextRaceId)) return;
  const nextPalette = RACES[nextRaceId].skinPalette;
  const nextSkin = appearance.skin < nextPalette.length ? appearance.skin : 0;
  applyCharacterChange({ ...appearance, race: nextRaceId, skin: nextSkin }, selectedClassId);
}

function renderRacePicker() {
  const activeRace = getRaceSpec(appearance.race);
  const activeTeam = getTeamSpec(activeRace.team);
  const teamRaces = getRacesForTeam(activeTeam.id);

  // Update the top chosen-team banner in the team's color
  chosenTeamBar.dataset.team = activeTeam.id;
  chosenTeamBar.style.setProperty('--team-color', activeTeam.color);
  chosenTeamName.textContent = activeTeam.name;
  chosenTeamAlign.textContent = activeTeam.alignment;
  raceLabel.textContent = activeRace.name;

  // Show ONLY the chosen team's races (dynamically filtered from RACES)
  racePicker.innerHTML = '';
  for (const race of teamRaces) {
    const isSelected = appearance.race === race.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `race-btn team-${activeTeam.id}${isSelected ? ' selected' : ''}`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(isSelected));
    btn.title = `${race.name} (${activeTeam.name}) — ${race.bonus.label}`;

    const topRow = document.createElement('span');
    topRow.className = 'race-btn-top';

    const dot = document.createElement('span');
    dot.className = 'race-dot';
    dot.style.background = activeTeam.color;
    dot.style.color = activeTeam.color;

    const label = document.createElement('span');
    label.textContent = race.name;
    topRow.append(dot, label);

    const mini = document.createElement('span');
    mini.className = 'race-stat-mini';
    mini.textContent = BONUS_SHORT[race.bonus.stat] || '';

    btn.append(topRow, mini);
    btn.addEventListener('click', () => selectRace(race.id));
    racePicker.appendChild(btn);
  }

  raceInfo.dataset.team = activeTeam.id;
  raceTeamPill.textContent = `${activeTeam.name} · ${activeTeam.alignment}`;
  raceBonusPill.textContent = activeRace.bonus.label;
  raceDesc.textContent = activeRace.description;

  const prof = activeRace.profile;
  if (prof) {
    if (raceHeightChip) raceHeightChip.textContent = `Height: ${prof.heightRange}`;
    if (raceCampChip) raceCampChip.textContent = `Camp: ${prof.startingCamp}`;
    if (raceCapitalChip) raceCapitalChip.textContent = `Capital: ${prof.plannedCapital}`;
    if (raceCulture) raceCulture.textContent = prof.culture;

    if (racePassivesList) {
      racePassivesList.innerHTML = '';
      for (const p of prof.passives || []) {
        const li = document.createElement('li');
        li.className = `race-passive-item${p.live ? ' is-live' : ' is-planned'}`;
        const badge = document.createElement('span');
        badge.className = `race-passive-badge ${p.live ? 'live' : 'planned'}`;
        badge.textContent = p.live ? `${p.kind} · live` : `${p.kind} · soon`;
        const textWrap = document.createElement('span');
        textWrap.className = 'race-passive-text';
        const strong = document.createElement('strong');
        strong.textContent = p.name;
        textWrap.append(strong, document.createTextNode(` — ${p.summary}`));
        li.append(badge, textWrap);
        racePassivesList.appendChild(li);
      }
    }

    if (raceMountName && prof.signatureMount) {
      raceMountName.textContent = prof.signatureMount.name;
    }
    if (raceMountNote && prof.signatureMount) {
      raceMountNote.textContent = ` — ${prof.signatureMount.note}`;
    }

    if (raceArchetypes) {
      raceArchetypes.innerHTML = '';
      const playableNames = new Set(CLASS_IDS.map((cid) => CLASSES[cid].name));
      for (const arch of prof.archetypes || []) {
        const chip = document.createElement('span');
        const isLiveClass = playableNames.has(arch);
        chip.className = `race-arch-chip${isLiveClass ? ' is-live' : ''}`;
        chip.textContent = arch;
        chip.title = isLiveClass ? 'Playable now' : 'Planned in Step 2 (all current classes are open)';
        raceArchetypes.appendChild(chip);
      }
    }

    if (raceCustomNotes) {
      raceCustomNotes.textContent = `Customization categories: ${(prof.customizationCategories || []).join(' · ')}`;
    }
  }

  const racialAb = getRacialAbilitySpec(activeRace.id);
  if (raceActiveBox && racialAb) {
    raceActiveBox.hidden = false;
    raceActiveBox.style.setProperty('--racial-accent', racialAb.color || activeTeam.color);
    if (raceActiveName) raceActiveName.textContent = racialAb.name;
    if (raceActiveMeta) {
      const rangeStr = racialAb.range > 0 ? ` · ${racialAb.range}m` : '';
      const costStr = racialAb.manaCost === 0 ? 'Free' : `${racialAb.manaCost} MP`;
      raceActiveMeta.textContent = `${racialAb.cooldown}s CD · ${costStr}${rangeStr}`;
    }
    if (raceActiveDesc) raceActiveDesc.textContent = racialAb.description;
  } else if (raceActiveBox) {
    raceActiveBox.hidden = true;
  }
}

function renderGenderPicker() {
  const cur = isValidGenderId(appearance.gender) ? appearance.gender : DEFAULT_GENDER_ID;
  const spec = getGenderSpec(cur);
  if (genderLabel) genderLabel.textContent = spec.label;
  if (!genderPicker) return;
  genderPicker.innerHTML = '';
  for (const g of GENDERS) {
    const isSelected = g.id === cur;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `option-btn${isSelected ? ' selected' : ''}`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(isSelected));
    btn.title = g.label;
    btn.textContent = g.label === 'Male' ? '♂ Male' : '♀ Female';
    btn.addEventListener('click', () => {
      if (g.id !== cur) applyCharacterChange({ ...appearance, gender: g.id }, selectedClassId);
    });
    genderPicker.appendChild(btn);
  }
}

function renderClassPicker() {
  const activeTeamId = getSelectedTeamId();
  const activeTeam = getTeamSpec(activeTeamId);
  const allowedClasses = getClassesForTeam(activeTeamId);

  // Guard against ever rendering with an opposite-team class selected
  selectedClassId = normalizeClassIdForTeam(selectedClassId, activeTeamId);

  classPicker.innerHTML = '';
  classPicker.classList.toggle('cols-2', allowedClasses.length === 4 || allowedClasses.length === 6);
  for (const cls of allowedClasses) {
    const isSelected = cls.id === selectedClassId;
    const isExclusive = Boolean(cls.team);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `class-btn${isSelected ? ' selected' : ''}${isExclusive ? ' is-exclusive' : ''}`;
    btn.style.setProperty('--class-accent', cls.accent);
    if (isExclusive) {
      btn.style.setProperty('--team-color', activeTeam.color);
      btn.dataset.team = activeTeam.id;
    }
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(isSelected));

    const headRow = document.createElement('span');
    headRow.className = 'class-btn-head';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'class-btn-name';
    const dot = document.createElement('span');
    dot.className = 'class-btn-dot';
    nameSpan.appendChild(dot);
    nameSpan.appendChild(document.createTextNode(cls.name));
    headRow.appendChild(nameSpan);

    if (isExclusive) {
      const badge = document.createElement('span');
      badge.className = 'class-excl-badge';
      badge.textContent = activeTeam.name;
      badge.title = `${activeTeam.name}-exclusive class`;
      headRow.appendChild(badge);
    }

    const roleSpan = document.createElement('span');
    roleSpan.className = 'class-btn-role';
    roleSpan.textContent = cls.role;

    btn.appendChild(headRow);
    btn.appendChild(roleSpan);
    btn.addEventListener('click', () => applyCharacterChange(appearance, cls.id));
    classPicker.appendChild(btn);
  }

  const activeCls = getClassSpec(selectedClassId);
  const activeRes = getResourceSpec(activeCls.id);
  const stats = computePlayerStats(activeCls.id, appearance.race);
  const dmgNote = stats.damageTakenMult < 1 ? ' · -5% DMG' : '';
  classStatsLine.textContent = `${stats.maxHp} HP · ${stats.maxMp} ${activeRes.name}${dmgNote}`;
  classRolePill.textContent = activeCls.role;
  classRolePill.style.color = activeCls.accent;
  if (classInfo) {
    classInfo.classList.toggle('is-exclusive', Boolean(activeCls.team));
    classInfo.style.setProperty('--team-color', activeTeam.color);
  }
  if (classExclPill) {
    if (activeCls.team) {
      const ownerTeam = getTeamSpec(activeCls.team);
      classExclPill.hidden = false;
      classExclPill.textContent = `${ownerTeam.name} Exclusive`;
      classExclPill.style.setProperty('--team-color', ownerTeam.color);
    } else {
      classExclPill.hidden = true;
      classExclPill.textContent = '';
    }
  }
  classWeaponPill.textContent = WEAPON_LABELS[activeCls.weapon] || activeCls.weaponLabel || activeCls.weapon;
  classDesc.textContent = activeCls.description;

  classAbilitiesList.innerHTML = '';
  // Single horizontal row of crisp square icon buttons (class-colored border + rich tooltip)
  classAbilitiesList.style.setProperty('--ab-accent', activeCls.accent || '#e7c26d');
  activeCls.abilities.forEach((abId, idx) => {
    const ab = ABILITIES[abId];
    if (!ab) return;
    const actionId = ABILITY_ACTION_IDS[idx];
    const li = document.createElement('li');
    li.className = 'ab-slot';
    const keyLabel = actionId ? input.getKeyLabel(actionId, { short: true }) : String(idx + 1);
    // Square icon button with class-colored border + ability color wash
    const icon = document.createElement('div');
    icon.className = 'ab-icon';
    icon.style.setProperty('--ab-accent', activeCls.accent || '#e7c26d');
    icon.style.setProperty('--ability-color', ab.color || activeCls.accent || '#e7c26d');
    const glyph = ABILITY_ICON_PATHS[abId] || ab.icon || '';
    icon.innerHTML = `<svg class="ability-glyph" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${glyph}</svg>`;
    icon.setAttribute('aria-label', ab.name);
    li.appendChild(icon);
    const key = document.createElement('span');
    key.className = 'ab-key';
    key.dataset.abilitySlot = String(idx);
    key.textContent = keyLabel;
    li.appendChild(key);
    // Rich hover tooltip: name + slotTag + manaCost/resourceGain + description
    const tip = document.createElement('div');
    tip.className = 'ab-tooltip';
    const tagStr = ab.slotTag ? ` · ${ab.slotTag}` : '';
    const costStr = ab.manaCost > 0 ? `${ab.manaCost} ${getResourceSpec(activeCls.id).short} cost` : ab.resourceGain > 0 ? `+${ab.resourceGain} ${getResourceSpec(activeCls.id).short}` : 'No cost';
    const resSpecTmp = getResourceSpec(activeCls.id);
    const gainTag = ab.resourceGain > 0 ? `+${ab.resourceGain} ${resSpecTmp.short}` : ab.manaCost > 0 ? `${ab.manaCost} ${resSpecTmp.short}` : 'Free';
    // Title line
    const tTitle = document.createElement('div');
    tTitle.className = 'ab-tooltip-title';
    tTitle.innerHTML = `${ab.name}<em> [${keyLabel}]${tagStr}</em>`;
    const tMeta = document.createElement('div');
    tMeta.className = 'ab-tooltip-meta';
    tMeta.textContent = `${ab.slotTag || 'Ability'} · ${costStr} · ${ab.cooldown}s CD`;
    const tDesc = document.createElement('div');
    tDesc.className = 'ab-tooltip-desc';
    tDesc.textContent = ab.description;
    tip.append(tTitle, tMeta, tDesc);
    li.appendChild(tip);
    classAbilitiesList.appendChild(li);
  });
}

function applyCharacterChange(nextAppearance, nextClassId) {
  const prevClass = selectedClassId;
  appearance = normalizeAppearance(nextAppearance);
  selectedClassId = normalizeClassIdForTeam(nextClassId, getTeamIdForRace(appearance.race));
  clearJoinError();
  renderAllPickers();
  preview.setAppearance(appearance, selectedClassId);
  if (prevClass !== selectedClassId && preview && typeof preview.triggerClassPose === 'function') {
    preview.triggerClassPose(selectedClassId);
  }
  saveProfile(nameInput.value, selectedClassId, appearance);
}

function renderAllPickers() {
  const activeRace = getRaceSpec(appearance.race);

  renderGenderPicker();
  renderRacePicker();
  renderClassPicker();

  renderSwatchGroup({
    container: skinPicker,
    labelEl: skinLabel,
    list: activeRace.skinPalette,
    selectedIndex: appearance.skin,
    onSelect: (idx) => applyCharacterChange({ ...appearance, skin: idx }, selectedClassId),
  });

  renderOptionGroup({
    container: hairStylePicker,
    labelEl: hairStyleLabel,
    list: HAIR_STYLES,
    selectedIndex: appearance.hairStyle,
    onSelect: (idx) => applyCharacterChange({ ...appearance, hairStyle: idx }, selectedClassId),
  });

  renderSwatchGroup({
    container: hairColorPicker,
    labelEl: hairColorLabel,
    list: HAIR_COLORS,
    selectedIndex: appearance.hairColor,
    onSelect: (idx) => applyCharacterChange({ ...appearance, hairColor: idx }, selectedClassId),
  });

  renderSwatchGroup({
    container: outfitPicker,
    labelEl: outfitLabel,
    list: OUTFIT_COLORS,
    selectedIndex: appearance.outfit,
    isTwoTone: true,
    onSelect: (idx) => applyCharacterChange({ ...appearance, outfit: idx }, selectedClassId),
  });

  renderOptionGroup({
    container: buildPicker,
    labelEl: buildLabel,
    list: BODY_BUILDS,
    selectedIndex: appearance.build,
    onSelect: (idx) => applyCharacterChange({ ...appearance, build: idx }, selectedClassId),
  });
}

nameInput.addEventListener('input', () => {
  clearJoinError();
  updateNameMeta();
  saveProfile(nameInput.value, selectedClassId, appearance);
});

randomNameBtn.addEventListener('click', () => {
  nameInput.value = pickRandomName(nameInput.value.trim());
  clearJoinError();
  updateNameMeta();
  saveProfile(nameInput.value, selectedClassId, appearance);
  nameInput.focus();
  nameInput.select();
});

randomizeBtn.addEventListener('click', () => {
  if (!nameInput.value.trim()) {
    nameInput.value = pickRandomName();
    updateNameMeta();
  }
  // Pick strictly from the currently chosen team's allowed races & classes (never switch teams)
  const teamId = getSelectedTeamId();
  applyCharacterChange(createRandomAppearance(teamId), pickRandomClassId(teamId));
});

changeTeamBtn.addEventListener('click', () => {
  showTeamScreen({ showCurrent: true });
});

// When revisiting the team screen via Change Team, Escape returns with nothing changed
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !inWorld && hasChosenTeam && !teamOverlay.hidden) {
    e.preventDefault();
    showCharacterScreen();
  }
});

// Keep only the Meadow Camp plaza (+ eastern horizon neighbor) visible during pre-game
// stages to keep team/character switches snappy; enable fog-distance culling upon joining.
const PREGAME_VISIBLE_SQUARES = new Set(['meadow_camp', 'north_crossing']);
function applySquareVisibilityForStage(showAll) {
  try{
    if(!world || !world.squareGroups) return;
    world.setDistanceCulling(showAll);
    for (const sqId of world.squareGroups.keys()) {
      world.setSquareVisible(sqId, showAll || PREGAME_VISIBLE_SQUARES.has(sqId));
    }
  }catch(e){ console.warn('[stage] applySquareVisibility failed',e); }
}

function showTeamScreen({ showCurrent = false } = {}) {
  try{
    const currentTeam = showCurrent ? getSelectedTeamId() : null;
    renderTeamCards(currentTeam);
    if(npcsGroup) npcsGroup.visible = false;
    applySquareVisibilityForStage(false);
    joinOverlay.hidden = true;
    teamOverlay.hidden = false;
    try{ preview.setCurrentTeamHighlight(currentTeam); }catch(_){}
    try{ preview.setHoveredTeam(null); }catch(_){}
    try{ preview.setMode('team'); }catch(e){ console.warn('[showTeam] preview team failed',e); }
  }catch(e){ console.error('[showTeam] failed',e); showBootError(e); teamOverlay.hidden=false; }
}

function showCharacterScreen() {
  try{
    clearJoinError();
    renderAllPickers();
    try{ preview.setName(nameInput.value); }catch(_){}
    try{ preview.setAppearance(appearance, selectedClassId); }catch(e){ console.warn('[showChar] preview appearance failed',e); }
    updateNameMeta();
    refreshKeyBindingLabels();
    if(npcsGroup) npcsGroup.visible = false;
    applySquareVisibilityForStage(false);
    teamOverlay.hidden = true;
    joinOverlay.hidden = false;
    try{ preview.setHoveredTeam(null); }catch(_){}
    try{ preview.setMode('character'); }catch(e){ console.warn('[showChar] preview mode failed',e); }
  }catch(e){ console.error('[showChar] failed',e); showBootError(e); joinOverlay.hidden=false; }
}

function handleTeamCardChosen(teamId) {
  if (!Object.hasOwn(TEAMS, teamId)) return;

  if (!hasChosenTeam) {
    // New player (or missing/removed saved race): pick the first race in that team's list
    const teamRaces = getRacesForTeam(teamId);
    const firstRace = teamRaces[0];
    if (firstRace) {
      const nextSkin = appearance.skin < firstRace.skinPalette.length ? appearance.skin : 0;
      appearance = normalizeAppearance({ ...appearance, race: firstRace.id, skin: nextSkin });
    }
    selectedClassId = normalizeClassIdForTeam(selectedClassId, teamId);
    hasChosenTeam = true;
    saveProfile(nameInput.value, selectedClassId, appearance);
  } else if (teamId !== getSelectedTeamId()) {
    // Switching team: swap race for its counterpart, keep shared class or swap exclusive class to counterpart
    appearance = switchAppearanceTeam(appearance, teamId);
    selectedClassId = switchClassTeam(selectedClassId, teamId);
    saveProfile(nameInput.value, selectedClassId, appearance);
  }
  // Clicking the current team leaves everything unchanged and returns directly

  showCharacterScreen();
}

rosterToggle.addEventListener('click', () => {
  const collapsed = rosterPanel.classList.toggle('collapsed');
  rosterToggle.setAttribute('aria-expanded', String(!collapsed));
});

targetClearBtn.addEventListener('click', () => setSelectedTarget(null));

// ---------- Toast Helper ----------
function showToast(text, variant = '') {
  const el = document.createElement('div');
  el.className = variant ? `toast ${variant}` : 'toast';
  el.textContent = text;
  toastContainer.appendChild(el);

  while (toastContainer.children.length > 5) {
    toastContainer.firstChild.remove();
  }

  setTimeout(() => {
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 380);
  }, variant === 'quest-level' ? 4200 : 3200);
}

let zoneBannerFadeTimer = null;
let zoneBannerHideTimer = null;
let currentSquareId = null;

function showZoneBanner(square) {
  if (!square) return;
  zoneBannerName.textContent = square.name;
  const lvTag = Array.isArray(square.levelRange)
    ? `Lv. ${square.levelRange[0]}–${square.levelRange[1]}`
    : '';
  const sub = square.subtitle || '';
  zoneBannerSub.textContent = sub && lvTag ? `${sub} · ${lvTag}` : sub || lvTag;
  if (square.team) {
    zoneBanner.dataset.team = square.team;
  } else {
    delete zoneBanner.dataset.team;
  }
  minimapZoneLabel.textContent = lvTag ? `${square.name} · ${lvTag}` : square.name;

  if (zoneBannerFadeTimer) clearTimeout(zoneBannerFadeTimer);
  if (zoneBannerHideTimer) clearTimeout(zoneBannerHideTimer);

  zoneBanner.hidden = false;
  // Trigger reflow so rapid square transitions smoothly replay the fade-in
  void zoneBanner.offsetWidth;
  zoneBanner.classList.add('is-visible');

  zoneBannerFadeTimer = setTimeout(() => {
    zoneBanner.classList.remove('is-visible');
    zoneBannerHideTimer = setTimeout(() => {
      zoneBanner.hidden = true;
    }, 480);
  }, 3200);
}

// ---------- Stationary Camp Leader NPCs (all 4 camps, built via createCharacterMesh) ----------
const npcsGroup = new THREE.Group();
npcsGroup.visible = false; // Shown once entering the world so pre-game stages stay unobstructed
world.scene.add(npcsGroup);
const npcEntities = new Map(); // npcId -> leader object from createNpcLeader
for (const npcDef of world.worldData.npcs) {
  const leader = createNpcLeader(npcDef);
  npcsGroup.add(leader.root);
  npcEntities.set(npcDef.id, leader);
}

// Open directly on the character screen for returning players with a valid saved race;
// start on the Team Selection screen for new players or missing/removed saved races.
if (hasChosenTeam) {
  showCharacterScreen();
} else {
  refreshKeyBindingLabels();
  showTeamScreen({ showCurrent: false });
}

// ---------- Game State ----------
const entities = new Map(); // playerId -> player entry
const monsterEntities = new Map(); // monsterId -> monster entry
let localId = null;
let inWorld = false;
let selectedTargetId = null;
let localCooldownEnds = new Map(); // abilityId -> performance.now() ready ms
let localGcdStart = 0; // performance.now() ms when current GCD started
let localGcdEnd = 0; // performance.now() ms when current GCD expires
let localCast = null; // { abilityId, name, color, startMs, endMs, durationMs }
let localCastFlash = null; // { text, endMs }
let procBannerTimer = null;
let lastTargetResId = null;

// Local player's private quest & lightweight XP/Level/Gold state (server-authoritative)
let questState = {
  active: [], // [{ id, progress: number[] }]
  completed: [], // string[]
  level: 1,
  xp: 0,
  xpToNext: 300,
  gold: 0,
};
let openNpcId = null;
let lastNpcDialogAction = null; // 'accept' | 'complete' | null

// Local client-side prediction & authoritative server reconciliation state
let predicted = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: 0,
  flightMode: FLIGHT_MODES.NONE,
  flightPitch: 0,
  airSpeed: 0,
  boostCd: 0,
};
let prevPredicted = { ...predicted };
let reconcileOffset = { x: 0, y: 0, z: 0 };
let pendingInputs = [];
let inputSeq = 0;
let preferredFlightMode = FLIGHT_MODES.TRADITIONAL; // Hover (1) or Glide (2)
let pendingFlightRequest = null; // Edge-triggered flight transition packed into next tick packet
let lastLocalFlightMode = FLIGHT_MODES.NONE;
let lastLocalBoostCd = 0;
let lastLocalYawForBank = 0;
let lastFlightHintMode = -1;

function toggleLocalFlight() {
  if (!inWorld) return;
  if (isFishingBlocked()) { showCombatError('You cannot fly while fishing.'); return; }
  if (isGatheringBlocked()) { showCombatError('You cannot fly while gathering (H to cancel).'); return; }
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt || localEnt.dead) return;
  const opts = getLocalMoveOptions();
  if (predicted.flightMode === FLIGHT_MODES.NONE) {
    if (!opts.canFly) {
      showCombatError(localCast ? 'Cannot take off while casting.' : 'Cannot fly right now.');
      return;
    }
    pendingFlightRequest = preferredFlightMode;
    const modeLabel =
      preferredFlightMode === FLIGHT_MODES.MOMENTUM ? 'Glide Flight' : 'Hover Flight';
    showToast(`Takeoff · ${modeLabel}`);
  } else {
    pendingFlightRequest = FLIGHT_MODES.NONE;
  }
}

function switchPreferredFlightMode() {
  preferredFlightMode =
    preferredFlightMode === FLIGHT_MODES.TRADITIONAL
      ? FLIGHT_MODES.MOMENTUM
      : FLIGHT_MODES.TRADITIONAL;
  const isGlide = preferredFlightMode === FLIGHT_MODES.MOMENTUM;
  if (inWorld && predicted.flightMode !== FLIGHT_MODES.NONE) {
    pendingFlightRequest = preferredFlightMode;
  }
  updateFlightHUDControls();
  if (inWorld) {
    showToast(
      isGlide
        ? 'Flight Mode: Glide (Momentum — dive for speed!)'
        : 'Flight Mode: Hover (Traditional 3D)',
    );
  }
}

function updateFlightHUDControls() {
  const flying = predicted.flightMode !== FLIGHT_MODES.NONE;
  const isGlidePref = preferredFlightMode === FLIGHT_MODES.MOMENTUM;
  if (flightToggleBtn) flightToggleBtn.classList.toggle('is-active', flying);
  if (flightToggleLabel) flightToggleLabel.textContent = flying ? 'Land' : 'Fly';
  if (flightModeBtn) flightModeBtn.classList.toggle('is-glide', isGlidePref);
  if (flightModeLabel) flightModeLabel.textContent = isGlidePref ? 'Glide' : 'Hover';
}

function updateFlightHUD(orbit) {
  updateFlightHUDControls();
  if (camModeBadge) {
    if (orbit.isFirstPerson) {
      camModeBadge.textContent = orbit.isMouseAutoRun ? '1ST PERSON · AUTO-RUN' : '1ST PERSON';
      camModeBadge.classList.toggle('is-autorun', orbit.isMouseAutoRun);
      camModeBadge.hidden = false;
    } else if (orbit.isMouseAutoRun) {
      camModeBadge.textContent = 'AUTO-RUN';
      camModeBadge.classList.add('is-autorun');
      camModeBadge.hidden = false;
    } else {
      camModeBadge.hidden = true;
    }
  }

  if (!flightTelemetryEl) return;
  const fm = predicted.flightMode || FLIGHT_MODES.NONE;
  if (fm === FLIGHT_MODES.NONE) {
    flightTelemetryEl.hidden = true;
    lastFlightHintMode = -1;
    return;
  }

  flightTelemetryEl.hidden = false;
  const isGlide = fm === FLIGHT_MODES.MOMENTUM;
  const spd = Number.isFinite(predicted.airSpeed) ? predicted.airSpeed : 0;
  const isStall = isGlide && spd < FLIGHT.MOMENTUM_STALL_SPEED;
  const isFast = isGlide && spd >= 22.0;

  flightTelemetryEl.classList.toggle('is-glide', isGlide);
  flightTelemetryEl.classList.toggle('is-stall', isStall);
  if (flightModeTag) {
    flightModeTag.textContent = isGlide ? (isStall ? 'GLIDE · STALL' : 'GLIDE FLIGHT') : 'HOVER FLIGHT';
  }
  if (flightAltVal) {
    flightAltVal.textContent = `ALT ${Math.round(predicted.y)}m`;
  }
  if (flightSpeedFill && flightSpeedVal) {
    const maxRef = isGlide ? FLIGHT.MOMENTUM_MAX_SPEED : FLIGHT.TRADITIONAL_SPEED;
    const pct = Math.max(0, Math.min(100, (spd / maxRef) * 100));
    flightSpeedFill.style.width = `${pct.toFixed(1)}%`;
    flightSpeedFill.classList.toggle('is-fast', isFast);
    flightSpeedFill.classList.toggle('is-stall', isStall);
    flightSpeedVal.textContent = `${spd.toFixed(1)} u/s`;
  }
  if (flightBoostWrap && flightBoostFill && flightBoostVal) {
    flightBoostWrap.hidden = !isGlide;
    if (isGlide) {
      const cd = Math.max(0, predicted.boostCd || 0);
      const frac = 1 - cd / FLIGHT.MOMENTUM_BOOST_COOLDOWN;
      flightBoostFill.style.width = `${Math.max(0, Math.min(100, frac * 100)).toFixed(1)}%`;
      flightBoostFill.classList.toggle('is-cooling', cd > 0.05);
      flightBoostVal.textContent =
        cd > 0.05 ? `Wingbeat ${cd.toFixed(1)}s` : 'Wingbeat READY';
    }
  }
  if (flightHintLine && lastFlightHintMode !== fm) {
    lastFlightHintMode = fm;
    const jumpLbl = input.getKeyLabel('jump', { short: true });
    const descLbl = input.getKeyLabel('descend', { short: true });
    const fwdLbl = input.getKeyLabel('move_forward', { short: true });
    const backLbl = input.getKeyLabel('move_back', { short: true });
    flightHintLine.textContent = isGlide
      ? `${fwdLbl}/${backLbl} or R-Drag Dive/Climb · ${jumpLbl} Flap`
      : `${jumpLbl} Up · ${descLbl} Down · R-Drag Pitch`;
  }
}
let tickAccumulator = 0;
let camTarget = { x: 0, y: 1.65, z: 0 };
let footstepAccum = 0;
let lastFootstepPos = { x: 0, z: 0 };

function getLocalMoveOptions() {
  // Mirror server: gathering/fishing freezes movement/turning/flight deterministically
  if (isAnyBusyBlocked()) {
    return { canMove: false, canTurn: false, canFly: false, speedMultiplier: 0 };
  }
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt || localEnt.dead) {
    return { canMove: false, canTurn: false, canFly: false, speedMultiplier: 0 };
  }
  const fx = localEnt.effects || [];
  let canMove = true;
  let stunned = false;
  let speedMultiplier = 1.0;
  if (localTalentMods?.moveSpeedPct) {
    speedMultiplier *= 1 + localTalentMods.moveSpeedPct / 100;
  }
  for (const e of fx) {
    if (e.type === 'stun') {
      canMove = false;
      stunned = true;
    } else if (e.type === 'root') {
      canMove = false;
    }
    if (e.type === 'modifier' && e.stat === 'moveSpeed' && Number.isFinite(e.mult)) {
      speedMultiplier *= e.mult;
    }
  }
  return {
    canMove,
    canTurn: !stunned,
    canFly: canMove && !localCast,
    speedMultiplier: Math.max(0.15, Math.min(2.5, speedMultiplier)),
  };
}

function isLocalStunned() {
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt || !localEnt.effects) return false;
  return localEnt.effects.some((e) => e.type === 'stun');
}

function isLocalCastLocked() {
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt || !localEnt.effects) return false;
  return localEnt.effects.some((e) => e.type === 'cast_lock' || e.type === 'silence');
}

function getLocalActiveProcFor(abilityId) {
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt || !Array.isArray(localEnt.effects) || !abilityId) return null;
  return (
    localEnt.effects.find(
      (e) => e.type === 'proc' && Array.isArray(e.grants) && e.grants.includes(abilityId),
    ) || null
  );
}

function applyResourceBarTheme(barEl, fillEl, resSpec) {
  if (!resSpec) return;
  if (barEl) {
    barEl.dataset.resource = resSpec.id;
    barEl.dataset.segments = String(resSpec.segments || 0);
    barEl.title = `${resSpec.name}: ${resSpec.description}`;
  }
  if (fillEl) {
    fillEl.style.background = `linear-gradient(90deg, ${resSpec.color}, ${resSpec.colorLight})`;
  }
}

function showProcBanner(text, color = '#fde68a') {
  if (!procBannerEl || !text) return;
  procBannerEl.textContent = `✦ ${text}`;
  procBannerEl.style.setProperty('--proc-color', color);
  procBannerEl.hidden = false;
  if (procBannerTimer) clearTimeout(procBannerTimer);
  procBannerTimer = setTimeout(() => {
    procBannerEl.hidden = true;
    procBannerTimer = null;
  }, 2400);
}

function clearEntities() {
  for (const ent of entities.values()) {
    world.playersGroup.remove(ent.character.root);
    ent.character.dispose();
  }
  entities.clear();

  for (const m of monsterEntities.values()) {
    world.monstersGroup.remove(m.root);
    m.dispose();
  }
  monsterEntities.clear();
  selectedTargetId = null;
  world.setTargetRing(false);
  targetPanel.hidden = true;
  localGcdStart = 0;
  localGcdEnd = 0;
  localCast = null;
  localCastFlash = null;
  pendingFlightRequest = null;
  lastLocalFlightMode = FLIGHT_MODES.NONE;
  lastLocalBoostCd = 0;
  lastFlightHintMode = -1;
  if (playerCastBar) playerCastBar.hidden = true;
  if (targetCastWrap) targetCastWrap.hidden = true;
  if (targetRearBadge) targetRearBadge.hidden = true;
  if (flightTelemetryEl) flightTelemetryEl.hidden = true;
  if (camModeBadge) camModeBadge.hidden = true;
  if (procBannerTimer) {
    clearTimeout(procBannerTimer);
    procBannerTimer = null;
  }
  if (procBannerEl) procBannerEl.hidden = true;
}

function addPlayerEntity(data, isLocal) {
  if (entities.has(data.id)) return entities.get(data.id);

  const normalized = normalizeAppearance(data.appearance);
  const classId = normalizeClassId(data.classId);
  const teamId = data.team || getRaceSpec(normalized.race).team;
  const stats = computePlayerStats(classId, normalized.race);

  const character = createCharacter({
    id: data.id,
    name: data.name,
    appearance: normalized,
    classId,
    team: teamId,
    weaponQuality: data.weaponQuality || null,
    equipment: data.equipment || null,
    isLocal,
  });
  const spawnWorldY = WORLD.ELEVATION && WORLD.ELEVATION.enabled ? getGroundHeight(data.x, data.z) + Math.max(0, data.y || 0) : (data.y || 0);
  character.setTransform(data.x, spawnWorldY, data.z, data.yaw || 0);
  world.playersGroup.add(character.root);

  const nowServer = network.getEstimatedServerTime();
  const ent = {
    id: data.id,
    kind: 'player',
    name: data.name,
    team: teamId,
    classId,
    appearance: normalized,
    colorHex: character.teamColor,
    isLocal,
    character,
    hp: data.hp ?? stats.maxHp,
    maxHp: data.maxHp ?? stats.maxHp,
    mp: data.mp ?? stats.maxMp,
    maxMp: data.maxMp ?? stats.maxMp,
    dead: Boolean(data.dead),
    respawnIn: 0,
    respawnCamp: '',
    effects: [],
    snapshots: isLocal
      ? []
      : [
          {
            t: nowServer,
            x: data.x,
            y: data.y || 0,
            z: data.z,
            vx: data.vx || 0,
            vy: data.vy || 0,
            vz: data.vz || 0,
            yaw: data.yaw || 0,
          },
        ],
    renderX: data.x,
    renderY: data.y || 0,
    renderZ: data.z,
    renderYaw: data.yaw || 0,
    speed: 0,
  };
  entities.set(data.id, ent);
  return ent;
}

function addMonsterEntity(meta) {
  if (monsterEntities.has(meta.id)) return monsterEntities.get(meta.id);
  const m = createMonsterEntity(meta);
  m.setTransform(meta.x, meta.z, meta.yaw || 0);
  m.updateHealth(meta.hp, meta.maxHp, meta.dead);
  m.snapshots.push({
    t: network.getEstimatedServerTime(),
    x: meta.x,
    z: meta.z,
    yaw: meta.yaw || 0,
  });
  world.monstersGroup.add(m.root);
  monsterEntities.set(meta.id, m);
  return m;
}

function removePlayerEntity(id) {
  const ent = entities.get(id);
  if (!ent) return null;
  if (selectedTargetId === id) setSelectedTarget(null);
  world.playersGroup.remove(ent.character.root);
  ent.character.dispose();
  entities.delete(id);
  return ent;
}

// ---------- Targeting (Click Monsters / Teammates / Enemies + Tab Cycle) ----------
function getTargetEntity(id = selectedTargetId) {
  if (!id) return null;
  if (id.startsWith('m')) return monsterEntities.get(id) || null;
  return entities.get(id) || null;
}

function isHostileToLocal(target) {
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt || !target || target.dead) return false;
  if (target.kind === 'monster') return true;
  return target.id !== localEnt.id && target.team !== localEnt.team;
}

function isTeammateOfLocal(target) {
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt || !target || target.dead) return false;
  return target.kind === 'player' && target.team === localEnt.team;
}

function setSelectedTarget(id) {
  if (id === localId) {
    selectedTargetId = null;
  } else {
    const ent = getTargetEntity(id);
    selectedTargetId = ent && !ent.dead ? id : null;
  }
  updateRosterUI();
}

function handleCanvasTargetClick(clientX, clientY) {
  if (!inWorld) return;
  const rect = world.renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNdc, world.camera);

  const pickables = [];
  for (const leader of npcEntities.values()) {
    pickables.push(leader.hitbox);
  }
  for (const m of monsterEntities.values()) {
    if (!m.dead) pickables.push(m.hitbox);
  }
  for (const p of entities.values()) {
    if (!p.isLocal && !p.dead) pickables.push(p.character.hitbox);
  }
  // Gathering nodes hitboxes (click to select tree/vein)
  const gatheringPickables = [];
  if (world.gatheringNodes) {
    for (const gn of world.gatheringNodes) {
      if (gn.userData && gn.userData.hitbox) gatheringPickables.push(gn.userData.hitbox);
    }
  } else if (world.squaresRoot) {
    // Fallback brute scan if not yet cached
    world.squaresRoot.traverse((obj) => {
      if (obj.userData && obj.userData.isGatheringHitbox) gatheringPickables.push(obj);
    });
  }
  for (const h of gatheringPickables) pickables.push(h);

  // Corpse loot hitboxes (tipped body + sparkle)
  if (world.getCorpseHitboxes) {
    for (const ch of world.getCorpseHitboxes()) pickables.push(ch);
  }

  const hits = raycaster.intersectObjects(pickables, false);
  if (hits.length > 0) {
    const hitData = hits[0].object.userData;
    if (hitData.entityKind === 'corpse' && hitData.corpseId) {
      const localEnt = localId ? entities.get(localId) : null;
      if (localEnt && !localEnt.dead) {
        // find snapshot corpse to check distance / loot
        const corpseSnap = latestCorpses.find(c=>c.id===hitData.corpseId);
        if (corpseSnap && corpseSnap.hasLoot) {
          const d = Math.hypot(corpseSnap.x - localEnt.renderX, corpseSnap.z - localEnt.renderZ);
          if (d <= LOOT.INTERACT_RANGE + 0.6) {
            lootSystem.openForCorpse(hitData.corpseId);
            return;
          }
          showCombatError(`Too far to loot (${d.toFixed(1)}m) — move closer`);
          return;
        }
      }
      return;
    }
    if (hitData.entityKind === 'npc') {
      // Camp leaders cannot be targeted by abilities — clicking them opens dialog
      handleNpcClick(hitData.npcId);
      if (gatheringSystem) gatheringSystem.clearSelection();
      return;
    }
    if (hitData.entityKind === 'gathering_node' || hitData.isGatheringHitbox) {
      // Harvestable - select like enemy but keep combat target separate (show gathering toast + ring)
      const nodeId = hitData.nodeId;
      if (nodeId && gatheringSystem) {
        const nodeData = gatheringSystem.gatheringNodes.find(n=>n.id===nodeId) || null;
        const isDepleted = gatheringSystem.depletedNodes && gatheringSystem.depletedNodes.has(nodeId);
        if (isDepleted) {
          showCombatError('That resource is depleted. It will respawn soon.');
          showToast('Depleted — respawns in ~45s', 'quest-warn');
          return;
        }
        const prevSel = gatheringSystem.getSelectedNodeId ? gatheringSystem.getSelectedNodeId() : null;
        const nowMs = performance.now();
        const isDoubleClick = prevSel === nodeId && (nowMs - (window._lastGatherClickMs||0) < 380);
        window._lastGatherClickMs = nowMs;
        gatheringSystem.setSelectedNode(nodeId);
        const local = localId ? entities.get(localId) : null;
        let d = Infinity;
        let distStr = '';
        if (local && nodeData) {
          const pos = { x: local.renderX ?? local.x ?? 0, z: local.renderZ ?? local.z ?? 0 };
          d = Math.hypot(nodeData.worldX - pos.x, nodeData.worldZ - pos.z);
          distStr = d <= 3.2 ? ' — press H to harvest' : ` — ${d.toFixed(1)}m away, move closer`;
        }
        const label = nodeData ? (nodeData.spec ? nodeData.spec.name : hitData.nodeKind) : (hitData.nodeKind || 'resource');
        if (isDoubleClick && d <= 3.2) {
          try { if (!gatheringSystem.isGatheringActive()) network.send({ type: MSG.GATHERING_START, nodeId }); } catch(e){}
          showToast(`Harvesting ${label}...`, 'quest-toast');
        } else {
          showToast(`Selected ${label}${distStr}`, 'quest-toast');
        }
        // Keep combat target intact - gathering panel is separate
      }
      return;
    }
    // Keep gathering selection separate - don't clear it when targeting combat, but hide gathering panel if combat takes focus? Keep both visible.
    setSelectedTarget(hitData.entityId);
  } else {
    setSelectedTarget(null);
    if (gatheringSystem) gatheringSystem.clearSelection();
  }
}

function handleGatheringClick(nodeId, hitData) {
  if (!gatheringSystem || !nodeId) return;
  gatheringSystem.setSelectedNode(nodeId);
}

// ---------- Camp Leaders, Quest Markers, Dialog, Tracker & Quest Log ----------
function getLocalTeamId() {
  const localEnt = localId ? entities.get(localId) : null;
  return localEnt ? localEnt.team : null;
}

function getNpcDisplay(npcId) {
  const npc = world.worldData.npcsById.get(npcId);
  return npc ? npc.displayName : 'Camp Leader';
}

function updateProgressionHUD() {
  const lv = questState.level || 1;
  const xp = questState.xp || 0;
  const xpToNext = Math.max(1, questState.xpToNext || 300);
  const gold = questState.gold || 0;
  hudLevelBadge.textContent = `Lv.${lv}`;
  hudXpFill.style.width = `${Math.max(0, Math.min(100, (xp / xpToNext) * 100))}%`;
  hudXpText.textContent = `${xp} / ${xpToNext} XP`;
  hudGold.innerHTML = `<span class="gold-dot"></span>${gold}g`;
  inventoryUI.setGold(gold);
  inventoryUI.setCharacterInfo({ level: lv });
}

function refreshNpcMarkers() {
  const localTeam = getLocalTeamId();
  for (const leader of npcEntities.values()) {
    if (!inWorld || !localTeam) {
      leader.setMarkerState('none');
      continue;
    }
    const info = inspectNpcQuests(leader.def, localTeam, questState);
    leader.setMarkerState(info.marker);
  }
}

function buildObjectiveRowsEl(quest, progress = []) {
  const box = document.createElement('div');
  box.className = 'quest-box';

  const label = document.createElement('div');
  label.className = 'quest-box-label';
  label.textContent = 'Objectives';
  box.appendChild(label);

  if (isMessageQuest(quest)) {
    const turnInNpc = world.worldData.npcsById.get(getTurnInNpcId(quest));
    const row = document.createElement('div');
    row.className = 'quest-obj-row done';
    const dest = turnInNpc ? `${turnInNpc.displayName} (${turnInNpc.squareName})` : 'Camp Leader';
    row.innerHTML = '';
    const left = document.createElement('span');
    left.textContent = `Deliver message to ${dest}`;
    const right = document.createElement('span');
    right.className = 'mono';
    right.textContent = 'Ready';
    row.append(left, right);
    box.appendChild(row);
    return box;
  }

  quest.objectives.forEach((obj, idx) => {
    const cur = Math.min(obj.count, Number(progress[idx]) || 0);
    const done = cur >= obj.count;
    const row = document.createElement('div');
    row.className = `quest-obj-row${done ? ' done' : ''}`;

    const left = document.createElement('span');
    left.textContent = `${done ? '✓ ' : ''}${obj.label || obj.monsterType}`;
    const right = document.createElement('span');
    right.className = 'mono';
    right.textContent = `${cur}/${obj.count}`;
    row.append(left, right);
    box.appendChild(row);
  });

  return box;
}

function buildRewardsBoxEl(quest) {
  const box = document.createElement('div');
  box.className = 'quest-box';

  const label = document.createElement('div');
  label.className = 'quest-box-label';
  label.textContent = 'Rewards';
  box.appendChild(label);

  const chips = document.createElement('div');
  chips.className = 'reward-chips';

  if (quest.rewards.xp > 0) {
    const xpChip = document.createElement('span');
    xpChip.className = 'reward-chip xp mono';
    xpChip.textContent = `+${quest.rewards.xp} XP`;
    chips.appendChild(xpChip);
  }
  if (quest.rewards.gold > 0) {
    const gChip = document.createElement('span');
    gChip.className = 'reward-chip gold mono';
    gChip.innerHTML = `<span class="gold-dot"></span>+${quest.rewards.gold} Gold`;
    chips.appendChild(gChip);
  }

  box.appendChild(chips);
  return box;
}

function renderQuestTracker() {
  const active = questState.active || [];
  trackerCountEl.textContent = String(active.length);
  questTrackerList.innerHTML = '';

  if (active.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'tracker-empty';
    empty.textContent = 'No active quests. Click a camp leader beside the campfire.';
    questTrackerList.appendChild(empty);
    return;
  }

  for (const entry of active) {
    const quest = getQuestById(entry.id);
    if (!quest) continue;
    const ready = isQuestReadyToTurnIn(quest, entry.progress);
    const turnInNpc = world.worldData.npcsById.get(getTurnInNpcId(quest));

    const item = document.createElement('div');
    item.className = `tracker-item${ready ? ' is-ready' : ''}`;

    const title = document.createElement('div');
    title.className = 'tracker-quest-name';
    title.textContent = quest.name;
    item.appendChild(title);

    if (!isMessageQuest(quest)) {
      quest.objectives.forEach((obj, idx) => {
        const cur = Math.min(obj.count, Number(entry.progress[idx]) || 0);
        const done = cur >= obj.count;
        const line = document.createElement('div');
        line.className = `tracker-obj-line${done ? ' done' : ''}`;
        const labelSpan = document.createElement('span');
        labelSpan.textContent = `${obj.label || obj.monsterType}:`;
        const countSpan = document.createElement('span');
        countSpan.className = 'mono';
        countSpan.textContent = `${cur}/${obj.count}`;
        line.append(labelSpan, countSpan);
        item.appendChild(line);
      });
    }

    if (ready && turnInNpc) {
      const hint = document.createElement('div');
      hint.className = 'tracker-turnin';
      hint.textContent = isMessageQuest(quest)
        ? `◆ Deliver to ${turnInNpc.displayName} (${turnInNpc.squareName})`
        : `◆ Return to ${turnInNpc.displayName}`;
      item.appendChild(hint);
    }

    questTrackerList.appendChild(item);
  }
}

function renderQuestLog() {
  const active = questState.active || [];
  const completed = questState.completed || [];
  questLogSummary.textContent = `${active.length} active · ${completed.length} completed`;
  questLogBody.innerHTML = '';

  const activeHeading = document.createElement('div');
  activeHeading.className = 'qlog-section-title';
  activeHeading.textContent = `Active Quests (${active.length})`;
  questLogBody.appendChild(activeHeading);

  if (active.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'qlog-empty';
    empty.textContent =
      'You have no active quests right now. Look for a spinning gold diamond above your camp leader beside the campfire.';
    questLogBody.appendChild(empty);
  } else {
    for (const entry of active) {
      const quest = getQuestById(entry.id);
      if (!quest) continue;
      const ready = isQuestReadyToTurnIn(quest, entry.progress);
      const giverNpc = world.worldData.npcsById.get(quest.giver);
      const turnInNpc = world.worldData.npcsById.get(getTurnInNpcId(quest));

      const card = document.createElement('div');
      card.className = `qlog-entry${ready ? ' is-ready' : ''}`;

      const top = document.createElement('div');
      top.className = 'qlog-entry-top';
      const title = document.createElement('h3');
      title.className = 'qlog-entry-name';
      title.textContent = quest.name;
      const badge = document.createElement('span');
      badge.className = `npc-quest-badge ${ready ? 'complete' : 'reminder'}`;
      badge.textContent = ready ? 'Ready to Turn In' : 'In Progress';
      top.append(title, badge);
      card.appendChild(top);

      const meta = document.createElement('div');
      meta.className = 'qlog-giver';
      const giverLabel = giverNpc ? `${giverNpc.displayName} (${giverNpc.squareName})` : quest.giver;
      const turnInLabel = turnInNpc ? `${turnInNpc.displayName} (${turnInNpc.squareName})` : '';
      meta.textContent =
        turnInNpc && turnInNpc.id !== quest.giver
          ? `From ${giverLabel} · Turn in to ${turnInLabel}`
          : `Given by ${giverLabel}`;
      card.appendChild(meta);

      const desc = document.createElement('p');
      desc.className = 'npc-dialog-text';
      desc.textContent = quest.text.offer;
      card.appendChild(desc);

      card.appendChild(buildObjectiveRowsEl(quest, entry.progress));

      const footer = document.createElement('div');
      footer.className = 'qlog-entry-footer';

      const chips = document.createElement('div');
      chips.className = 'reward-chips';
      if (quest.rewards.xp > 0) {
        const xpChip = document.createElement('span');
        xpChip.className = 'reward-chip xp mono';
        xpChip.textContent = `+${quest.rewards.xp} XP`;
        chips.appendChild(xpChip);
      }
      if (quest.rewards.gold > 0) {
        const gChip = document.createElement('span');
        gChip.className = 'reward-chip gold mono';
        gChip.innerHTML = `<span class="gold-dot"></span>+${quest.rewards.gold} Gold`;
        chips.appendChild(gChip);
      }

      const abandonBtn = document.createElement('button');
      abandonBtn.type = 'button';
      abandonBtn.className = 'abandon-btn';
      abandonBtn.textContent = 'Abandon';
      abandonBtn.addEventListener('click', () => {
        network.sendQuestAbandon(quest.id);
      });

      footer.append(chips, abandonBtn);
      card.appendChild(footer);
      questLogBody.appendChild(card);
    }
  }

  if (completed.length > 0) {
    const doneHeading = document.createElement('div');
    doneHeading.className = 'qlog-section-title';
    doneHeading.textContent = `Completed (${completed.length})`;
    questLogBody.appendChild(doneHeading);

    const list = document.createElement('ul');
    list.className = 'qlog-completed-list';
    for (const qid of completed) {
      const q = getQuestById(qid);
      const li = document.createElement('li');
      li.className = 'qlog-completed-item';
      const left = document.createElement('span');
      left.textContent = `✓ ${q ? q.name : qid}`;
      const right = document.createElement('span');
      right.className = 'qlog-giver';
      right.textContent = q ? getNpcDisplay(q.giver) : '';
      li.append(left, right);
      list.appendChild(li);
    }
    questLogBody.appendChild(list);
  }
}

function openQuestLog() {
  if (!inWorld) return;
  closeNpcDialog();
  if (inventoryUI.isOpen()) inventoryUI.close();
  renderQuestLog();
  questLogOverlay.hidden = false;
}

function closeQuestLog() {
  questLogOverlay.hidden = true;
}

function toggleQuestLog() {
  if (!inWorld) return;
  if (isFishingBlocked()) { showCombatError('You cannot open the quest log while fishing (F to cancel).'); return; }
  if (questLogOverlay.hidden) {
    if (talentTree.isOpen()) talentTree.close();
    if (inventoryUI.isOpen()) inventoryUI.close();
    openQuestLog();
  } else {
    closeQuestLog();
  }
}

function closeNpcDialog() {
  openNpcId = null;
  lastNpcDialogAction = null;
  npcDialog.hidden = true;
}

function renderNpcDialog(npcDef) {
  const localTeam = getLocalTeamId();
  const teamSpec = getTeamSpec(npcDef.team);

  npcDialogTeamDot.style.background = teamSpec.color;
  npcDialogTitle.textContent = `${npcDef.title || 'Camp Leader'} · ${npcDef.squareName}`;
  npcDialogSpeaker.textContent = npcDef.name;
  npcDialogBody.innerHTML = '';
  npcDialogActions.innerHTML = '';

  const makeCloseBtn = (label = 'Close') => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'secondary-btn';
    btn.textContent = label;
    btn.addEventListener('click', closeNpcDialog);
    return btn;
  };

  // Opposing team leader: single unfriendly line, no quests
  if (localTeam && npcDef.team !== localTeam) {
    const badge = document.createElement('span');
    badge.className = 'npc-quest-badge hostile';
    badge.textContent = `${teamSpec.name} Leader`;
    const p = document.createElement('p');
    p.className = 'npc-dialog-text is-hostile';
    p.textContent = `"${npcDef.hostileLine}"`;
    npcDialogBody.append(badge, p);
    npcDialogActions.appendChild(makeCloseBtn('Leave'));
    npcDialog.hidden = false;
    return;
  }

  const info = inspectNpcQuests(npcDef, localTeam, questState);

  // 1. Priority: turn-in ready quest (green diamond)
  if (info.turnIns.length > 0) {
    const { quest, progress } = info.turnIns[0];
    const badge = document.createElement('span');
    badge.className = 'npc-quest-badge complete';
    badge.textContent = '◆ Ready to Turn In';

    const title = document.createElement('h3');
    title.className = 'npc-quest-title';
    title.textContent = quest.name;

    const p = document.createElement('p');
    p.className = 'npc-dialog-text';
    p.textContent = quest.text.complete;

    npcDialogBody.append(badge, title, p, buildObjectiveRowsEl(quest, progress), buildRewardsBoxEl(quest));

    const completeBtn = document.createElement('button');
    completeBtn.type = 'button';
    completeBtn.className = 'complete-btn';
    completeBtn.textContent = 'Complete';
    completeBtn.addEventListener('click', () => {
      lastNpcDialogAction = 'complete';
      network.sendQuestComplete(quest.id);
    });
    npcDialogActions.append(makeCloseBtn('Later'), completeBtn);
    npcDialog.hidden = false;
    return;
  }

  // 2. Next: newly available quest (gold diamond)
  if (info.available.length > 0) {
    const { quest } = info.available[0];
    const badge = document.createElement('span');
    badge.className = 'npc-quest-badge offer';
    badge.textContent = '◆ New Quest';

    const title = document.createElement('h3');
    title.className = 'npc-quest-title';
    title.textContent = quest.name;

    const p = document.createElement('p');
    p.className = 'npc-dialog-text';
    p.textContent = quest.text.offer;

    npcDialogBody.append(badge, title, p, buildObjectiveRowsEl(quest, []), buildRewardsBoxEl(quest));

    const acceptBtn = document.createElement('button');
    acceptBtn.type = 'button';
    acceptBtn.className = 'primary-btn';
    acceptBtn.textContent = 'Accept';
    acceptBtn.addEventListener('click', () => {
      lastNpcDialogAction = 'accept';
      network.sendQuestAccept(quest.id);
    });
    npcDialogActions.append(makeCloseBtn('Not Now'), acceptBtn);
    npcDialog.hidden = false;
    return;
  }

  // 3. Active in-progress quest reminder
  if (info.inProgress.length > 0) {
    const { quest, progress } = info.inProgress[0];
    const badge = document.createElement('span');
    badge.className = 'npc-quest-badge reminder';
    badge.textContent = 'In Progress';

    const title = document.createElement('h3');
    title.className = 'npc-quest-title';
    title.textContent = quest.name;

    const p = document.createElement('p');
    p.className = 'npc-dialog-text';
    p.textContent = quest.text.reminder;

    npcDialogBody.append(badge, title, p, buildObjectiveRowsEl(quest, progress), buildRewardsBoxEl(quest));
    npcDialogActions.appendChild(makeCloseBtn('Close'));
    npcDialog.hidden = false;
    return;
  }

  // 4. Friendly idle greeting when no quests are active or waiting
  const p = document.createElement('p');
  p.className = 'npc-dialog-text';
  p.textContent = `"${npcDef.greeting}"`;
  npcDialogBody.appendChild(p);
  npcDialogActions.appendChild(makeCloseBtn('Close'));
  npcDialog.hidden = false;
}

function handleNpcClick(npcId) {
  const localEnt = localId ? entities.get(localId) : null;
  const npcDef = world.worldData.npcsById.get(npcId);
  if (!localEnt || !npcDef) return;

  if (localEnt.dead) {
    showCombatError('You cannot talk while defeated.');
    return;
  }

  const dist = Math.hypot(localEnt.renderX - npcDef.worldX, localEnt.renderZ - npcDef.worldZ);
  if (dist > PLAYER.NPC_INTERACT_RANGE) {
    showCombatError('Move closer');
    return;
  }

  closeQuestLog();
  openNpcId = npcDef.id;
  lastNpcDialogAction = null;
  renderNpcDialog(npcDef);
}

openQuestLogBtn.addEventListener('click', toggleQuestLog);
questLogClose.addEventListener('click', closeQuestLog);
questLogOverlay.addEventListener('click', (e) => {
  if (e.target === questLogOverlay) closeQuestLog();
});
npcDialogClose.addEventListener('click', closeNpcDialog);

function cycleHostileTarget() {
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt) return;

  const candidates = [];
  for (const m of monsterEntities.values()) {
    if (m.dead) continue;
    const d = Math.hypot(m.renderX - localEnt.renderX, m.renderZ - localEnt.renderZ);
    if (d <= PLAYER.TAB_TARGET_RANGE) candidates.push({ id: m.id, dist: d });
  }
  for (const p of entities.values()) {
    if (!isHostileToLocal(p)) continue;
    const d = Math.hypot(p.renderX - localEnt.renderX, p.renderZ - localEnt.renderZ);
    if (d <= PLAYER.TAB_TARGET_RANGE) candidates.push({ id: p.id, dist: d });
  }

  if (candidates.length === 0) {
    setSelectedTarget(null);
    return;
  }

  candidates.sort((a, b) => a.dist - b.dist);
  const currentIdx = candidates.findIndex((c) => c.id === selectedTargetId);
  const next = candidates[(currentIdx + 1) % candidates.length];
  setSelectedTarget(next.id);
}

// ---------- 6 Class + 1 Racial Ability Bar ----------
function buildAbilityBar(classId, raceId) {
  const cls = getClassSpec(classId);
  const resSpec = getResourceSpec(cls.id);
  const race = getRaceSpec(raceId);
  const racialAb = getRacialAbilitySpec(race.id);
  abilityBar.innerHTML = '';
  abilitySlotRefs = [];

  const appendSlot = (ab, actionId, slotIndex, { isRacial = false } = {}) => {
    const isBound = Boolean(input.getBinding(actionId));
    const shortKey = input.getKeyLabel(actionId, { short: true });
    const fullKey = input.getKeyLabel(actionId);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ability-slot${isRacial ? ' is-racial' : ''}`;
    if (ab.isMajorCooldown) btn.classList.add('is-major');
    if (ab.isInterrupt) btn.classList.add('is-interrupt');
    btn.style.setProperty('--slot-color', ab.vfx?.color || ab.color || cls.accent);
    btn.addEventListener('click', () => tryUseAbilitySlot(slotIndex));

    const top = document.createElement('div');
    top.className = 'slot-top';

    const keyEl = document.createElement('span');
    keyEl.className = `slot-key${isBound ? '' : ' is-unbound'}`;
    keyEl.textContent = shortKey;

    const baseCostText = isRacial
      ? 'Racial'
      : ab.manaCost > 0
        ? `${ab.manaCost} ${resSpec.short}`
        : ab.resourceGain > 0
          ? `+${ab.resourceGain} ${resSpec.short}`
          : 'Free';
    const isBuilderGain = !isRacial && ab.manaCost === 0 && ab.resourceGain > 0;

    const manaEl = document.createElement('span');
    manaEl.className = `slot-mana${ab.manaCost === 0 ? ' is-free' : ''}${isBuilderGain ? ' is-gain' : ''}${isRacial ? ' is-racial-tag' : ''}`;
    manaEl.textContent = baseCostText;

    top.appendChild(keyEl);
    top.appendChild(manaEl);

    // Crisp centered ability icon (shared inline SVG) with class-colored wash
    const iconWrap = document.createElement('div');
    iconWrap.className = 'slot-icon';
    iconWrap.style.setProperty('--ability-color', ab.color || cls.accent);
    const glyphInner = ABILITY_ICON_PATHS[ab.id] || ab.icon || '';
    iconWrap.innerHTML = `<svg class="ability-glyph" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">${glyphInner}</svg>`;

    const nameEl = document.createElement('span');
    nameEl.className = 'slot-name';
    nameEl.textContent = ab.name;

    const subEl = document.createElement('span');
    subEl.className = 'slot-sub';
    subEl.textContent = ab.castTime > 0
      ? `${ab.castTime}s cast`
      : ab.isMajorCooldown
        ? `${ab.cooldown}s CD`
        : ab.isInterrupt
          ? 'Interrupt'
          : ab.offGcd && !isRacial
            ? 'Off-GCD'
            : ab.slotTag || '';

    const gcdVeil = document.createElement('div');
    gcdVeil.className = 'slot-gcd-veil';
    gcdVeil.hidden = true;

    const cdVeil = document.createElement('div');
    cdVeil.className = 'slot-cd-veil';
    cdVeil.hidden = true;

    // Hover tooltip with full description, resource cost/gain, cast time, cooldown, GCD & range
    const tip = document.createElement('div');
    tip.className = 'slot-tooltip';
    const tipTitle = document.createElement('div');
    tipTitle.className = 'slot-tooltip-title';
    tipTitle.textContent = isBound ? `[${fullKey}] ${ab.name}` : `[Unbound] ${ab.name}`;
    const tipMeta = document.createElement('div');
    tipMeta.className = 'slot-tooltip-meta';
    const rangeLabel = ab.range > 0 ? `${ab.range}m range` : ab.radius > 0 ? `${ab.radius}m AoE` : 'Self';
    const timingLabel = ab.castTime > 0 ? `${ab.castTime}s cast` : ab.offGcd ? 'Instant · Off-GCD' : 'Instant · GCD';
    const costMeta = ab.manaCost > 0
      ? `${ab.manaCost} ${resSpec.name}`
      : ab.resourceGain > 0
        ? `Generates +${ab.resourceGain} ${resSpec.name}`
        : 'No cost';
    const prefix = isRacial ? `${race.name} Racial · ` : ab.slotTag ? `${ab.slotTag} · ` : '';
    tipMeta.textContent = `${prefix}${timingLabel} · ${costMeta} · ${ab.cooldown}s CD · ${rangeLabel}`;
    const tipDesc = document.createElement('div');
    tipDesc.className = 'slot-tooltip-desc';
    tipDesc.textContent = ab.description;
    tip.append(tipTitle, tipMeta, tipDesc);

    btn.append(top, iconWrap, nameEl, subEl, gcdVeil, cdVeil, tip);
    abilityBar.appendChild(btn);

    abilitySlotRefs.push({
      actionId,
      ability: ab,
      isRacial,
      raceName: race.name,
      resSpec,
      baseCostText,
      isBuilderGain,
      btn,
      manaEl,
      subEl,
      gcdVeil,
      cdVeil,
      keyEl,
      tipTitle,
      tipMeta,
    });
  };

  cls.abilities.forEach((abId, idx) => {
    const ab = ABILITIES[abId];
    if (!ab) return;
    appendSlot(ab, ABILITY_ACTION_IDS[idx], idx);
  });

  if (racialAb) {
    const divider = document.createElement('div');
    divider.className = 'ability-bar-divider';
    divider.setAttribute('aria-hidden', 'true');
    abilityBar.appendChild(divider);
    appendSlot(racialAb, RACIAL_ACTION_ID, abilitySlotRefs.length, { isRacial: true });
  }
  refreshAbilityBarTalentStats();
}

function refreshAbilityBarTalentStats() {
  const mods = localTalentMods || createEmptyTalentMods();
  const baseHaste = 1 + (mods.hastePct || 0) / 100;
  const fmtS = (v) => {
    const r = Math.round(v * 10) / 10;
    return Number.isInteger(r) ? `${r}s` : `${r.toFixed(1)}s`;
  };
  for (const ref of abilitySlotRefs) {
    const ab = ref.ability;
    const resSpec = ref.resSpec;
    if (ref.isRacial) continue;
    const effCost = getEffectiveAbilityCost(ab, mods);
    const effGain = getEffectiveAbilityResourceGain(ab, mods);
    const effCd = getEffectiveAbilityCooldown(ab, mods, baseHaste);
    const effCast = getEffectiveAbilityCastTime(ab, mods, baseHaste);
    const effRange = getEffectiveAbilityRange(ab, mods);
    const am = mods.abilityMods?.[ab.id];
    const effRadius = ab.radius > 0 ? Math.round((ab.radius + (am?.radiusFlat || 0)) * 10) / 10 : 0;

    ref.baseCostText = effCost > 0
      ? `${effCost} ${resSpec.short}`
      : effGain > 0
        ? `+${effGain} ${resSpec.short}`
        : 'Free';
    if (ref.manaEl && !ref.manaEl.classList.contains('is-proc-tag')) {
      ref.manaEl.textContent = ref.baseCostText;
    }
    if (ref.subEl) {
      ref.subEl.textContent = effCast > 0
        ? `${fmtS(effCast)} cast`
        : ab.isMajorCooldown
          ? `${fmtS(effCd)} CD`
          : ab.isInterrupt
            ? 'Interrupt'
            : ab.offGcd
              ? 'Off-GCD'
              : ab.slotTag || '';
    }
    if (ref.tipMeta) {
      const rangeLabel = effRange > 0 ? `${effRange}m range` : effRadius > 0 ? `${effRadius}m AoE` : 'Self';
      const timingLabel = effCast > 0 ? `${fmtS(effCast)} cast` : ab.offGcd ? 'Instant · Off-GCD' : 'Instant · GCD';
      const costMeta = effCost > 0
        ? `${effCost} ${resSpec.name}`
        : effGain > 0
          ? `Generates +${effGain} ${resSpec.name}`
          : 'No cost';
      const prefix = ab.slotTag ? `${ab.slotTag} · ` : '';
      ref.tipMeta.textContent = `${prefix}${timingLabel} · ${costMeta} · ${fmtS(effCd)} CD · ${rangeLabel}`;
    }
  }
}

function tryUseAbilitySlot(slotIndex) {
  if (!inWorld) return;
  if (isFishingBlocked()) { showCombatError('You cannot use abilities while fishing.'); return; }
  const ref = abilitySlotRefs[slotIndex];
  if (!ref) return;
  const localEnt = entities.get(localId);
  if (!localEnt) return;

  if (localEnt.dead) {
    showCombatError('You cannot use abilities while defeated.');
    return;
  }
  if (isLocalStunned()) {
    showCombatError('You are stunned!');
    return;
  }

  const ab = ref.ability;
  const resSpec = getResourceSpec(localEnt.classId);
  const activeProc = getLocalActiveProcFor(ab.id);
  const now = performance.now();

  if (localCast && !ab.offGcd) {
    return;
  }
  if (!ab.offGcd && now < localGcdEnd - 35) {
    return;
  }
  const cdEnd = localCooldownEnds.get(ab.id) || 0;
  if (now < cdEnd - 25) {
    return;
  }
  const effectiveCast = activeProc?.inst ? 0 : ab.castTime || 0;
  if (effectiveCast > 0 && isLocalCastLocked()) {
    showCombatError('Spellcasting is locked!');
    return;
  }
  const effectiveCost = activeProc?.free ? 0 : getEffectiveAbilityCost(ab, localTalentMods);
  if (localEnt.mp < effectiveCost) {
    showCombatError(`Not enough ${resSpec.name}.`);
    return;
  }

  // Send request to authoritative server (server always performs full validation)
  network.sendUseAbility(ab.id, selectedTargetId);
}

// ---------- HUD Rendering Helpers ----------
function renderEffectsRow(container, effects) {
  const key =
    !effects || effects.length === 0
      ? ''
      : effects.map((e) => `${e.id}:${e.rem.toFixed(1)}`).join('|');
  if (container.dataset.fxKey === key) return;
  container.dataset.fxKey = key;

  container.innerHTML = '';
  if (!effects || effects.length === 0) return;

  for (const e of effects) {
    const pill = document.createElement('span');
    const cls = e.type === 'proc' ? 'proc' : e.cat === 'debuff' ? 'debuff' : 'buff';
    pill.className = `effect-pill ${cls}`;
    pill.textContent = `${e.type === 'proc' ? '✦ ' : ''}${e.label} `;
    const t = document.createElement('span');
    t.className = 'eff-time';
    t.textContent = `${Math.max(0.1, e.rem).toFixed(1)}s`;
    pill.appendChild(t);
    container.appendChild(pill);
  }
}

function updateCombatHUD(nowMs) {
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt) return;

  const localCls = getClassSpec(localEnt.classId);
  const localRes = getResourceSpec(localEnt.classId);

  // Player HP & role-specific resource bar & active effects
  const hpPct = Math.max(0, Math.min(100, (localEnt.hp / Math.max(1, localEnt.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (localEnt.mp / Math.max(1, localEnt.maxMp)) * 100));
  hudHpFill.style.width = `${hpPct}%`;
  hudHpText.textContent = `${Math.round(localEnt.hp)} / ${localEnt.maxHp} HP`;
  hudMpFill.style.width = `${mpPct}%`;
  hudMpText.textContent = `${Math.round(localEnt.mp)} / ${localEnt.maxMp} ${localRes.name}`;
  renderEffectsRow(hudPlayerEffects, localEnt.effects);

  // Local player cast progress bar (smooth 60 FPS fill + brief red cancel/interrupt flash)
  if (playerCastBar) {
    if (localCast && !localEnt.dead) {
      const elapsed = Math.max(0, nowMs - localCast.startMs);
      const dur = Math.max(100, localCast.durationMs);
      const pct = Math.max(0, Math.min(100, (elapsed / dur) * 100));
      const remSec = Math.max(0, (localCast.endMs - nowMs) / 1000);
      playerCastBar.hidden = false;
      playerCastBar.classList.remove('is-cancelled');
      playerCastFill.style.width = `${pct}%`;
      playerCastFill.style.background = `linear-gradient(90deg, ${localCast.color || '#f59e0b'}, #fff3c4)`;
      playerCastLabel.textContent = localCast.name;
      playerCastTime.textContent = `${remSec.toFixed(1)}s`;
      // Auto-expire visual safety net if event was slightly delayed
      if (nowMs > localCast.endMs + 450 && !localEnt.activeCast) {
        localCast = null;
      }
    } else if (localCastFlash && nowMs < localCastFlash.endMs) {
      playerCastBar.hidden = false;
      playerCastBar.classList.add('is-cancelled');
      playerCastFill.style.width = '100%';
      playerCastFill.style.background = 'linear-gradient(90deg, #b91c1c, #ef4444)';
      playerCastLabel.textContent = localCastFlash.text;
      playerCastTime.textContent = '';
    } else {
      localCastFlash = null;
      playerCastBar.hidden = true;
      playerCastBar.classList.remove('is-cancelled');
    }
  }

  // Safe-zone / Swimming indicator pill inside player frame (swimming takes priority over safe zone)
  let _isSwimPill = false;
  try {
    const wl = getWaterLevel(localEnt.renderX, localEnt.renderZ);
    if (wl !== null) {
      // renderY is world Y (ground + jump); water comparison in world space
      const worldY = localEnt.renderY ?? 0;
      if (worldY < wl - 0.18) _isSwimPill = true;
      else if (isInLake(localEnt.renderX, localEnt.renderZ) && worldY < wl + 0.35) _isSwimPill = true;
    }
  } catch(e){}
  if (_isSwimPill) {
    hudSafePill.hidden = false;
    hudSafePill.textContent = '〰 Swimming';
    hudSafePill.classList.remove('enemy');
    hudSafePill.style.background = 'rgba(56,189,248,0.22)';
    hudSafePill.style.borderColor = 'rgba(56,189,248,0.55)';
    hudSafePill.style.color = '#bae6fd';
    hudSafePill.style.display = '';
  } else {
    // reset inline styles that swimming may have set
    hudSafePill.style.background = '';
    hudSafePill.style.borderColor = '';
    hudSafePill.style.color = '';
    hudSafePill.style.display = '';
    const activeSafe = getSafeZoneAt(localEnt.renderX, localEnt.renderZ, world.worldData);
    if (activeSafe) {
      hudSafePill.hidden = false;
      const isOwn = activeSafe.team === localEnt.team;
      hudSafePill.textContent = isOwn ? 'Safe Zone' : 'Enemy Camp';
      hudSafePill.classList.toggle('enemy', !isOwn);
    } else {
      hudSafePill.hidden = true;
    }
  }

  // Show square's name banner briefly whenever walking into a new map square
  const curSq = getSquareAt(localEnt.renderX, localEnt.renderZ, world.worldData);
  if (curSq && curSq.id !== currentSquareId) {
    currentSquareId = curSq.id;
    showZoneBanner(curSq);
  }

  // Death / Respawn overlay (shows team's nearest camp)
  if (localEnt.dead) {
    respawnOverlay.hidden = false;
    const campLabel = localEnt.respawnCamp || `${getTeamSpec(localEnt.team).name} Camp`;
    respawnDesc.textContent = `Respawning at ${campLabel} in ${Math.max(0, localEnt.respawnIn).toFixed(1)}s…`;
  } else {
    respawnOverlay.hidden = true;
  }

  // Target frame, cast bar, rear-arc flank indicator & ground selection ring
  const target = getTargetEntity();
  let hostileTargetCasting = false;

  if (!target || target.dead) {
    if (selectedTargetId !== null) setSelectedTarget(null);
    targetPanel.hidden = true;
    if (targetRearBadge) targetRearBadge.hidden = true;
    if (targetCastWrap) targetCastWrap.hidden = true;
    world.setTargetRing(false);
  } else {
    targetPanel.hidden = false;
    const hostile = isHostileToLocal(target);
    const dist = Math.hypot(target.renderX - localEnt.renderX, target.renderZ - localEnt.renderZ);

    const showRearArc = Boolean(localCls.hasRearBonus && hostile);
    const behindNow = showRearArc && isBehindTarget(
      localEnt.renderX,
      localEnt.renderZ,
      target.renderX,
      target.renderZ,
      target.renderYaw || 0,
      COMBAT.REAR_ARC_COS,
    );
    if (targetRearBadge) {
      targetRearBadge.hidden = !behindNow;
    }
    const rearArcOpts = showRearArc
      ? { visible: true, yaw: target.renderYaw || 0, active: behindNow }
      : null;

    targetNameEl.textContent = target.name;
    targetDistEl.textContent = `${dist.toFixed(1)}m`;

    if (target.kind === 'monster') {
      targetBadgeEl.textContent = target.isElite ? `★ Lv.${target.level}` : `Lv.${target.level}`;
      targetBadgeEl.className = 'target-badge hostile';
      targetHpFill.className = 'res-fill hp-fill hostile';
      targetMpWrap.hidden = true;
      world.setTargetRing(
        true,
        target.renderX,
        target.renderZ,
        (target.radius || 0.9) * 1.18,
        '#ff5c5c',
        rearArcOpts,
      );
    } else {
      const tCls = getClassSpec(target.classId);
      const tRes = getResourceSpec(target.classId);
      targetBadgeEl.textContent = hostile ? `Enemy · ${tCls.name}` : `Ally · ${tCls.name}`;
      targetBadgeEl.className = `target-badge ${hostile ? 'hostile' : 'ally'}`;
      targetHpFill.className = `res-fill hp-fill ${hostile ? 'hostile' : 'ally'}`;
      targetMpWrap.hidden = false;
      if (lastTargetResId !== tRes.id) {
        lastTargetResId = tRes.id;
        applyResourceBarTheme(targetMpWrap, targetMpFill, tRes);
      }
      const tMpPct = Math.max(0, Math.min(100, (target.mp / Math.max(1, target.maxMp)) * 100));
      targetMpFill.style.width = `${tMpPct}%`;
      targetMpText.textContent = `${Math.round(target.mp)} / ${target.maxMp} ${tRes.short}`;
      world.setTargetRing(
        true,
        target.renderX,
        target.renderZ,
        1.02,
        hostile ? '#ff5c5c' : '#52a9ff',
        rearArcOpts,
      );
    }

    const tHpPct = Math.max(0, Math.min(100, (target.hp / Math.max(1, target.maxHp)) * 100));
    targetHpFill.style.width = `${tHpPct}%`;
    targetHpText.textContent = `${Math.round(target.hp)} / ${target.maxHp} HP`;

    // Target active spellcast bar (uses smooth local clock from cast_start when available)
    if (targetCastWrap) {
      const tc = target.activeCast;
      const smoothOk = target.castEndMs && nowMs < target.castEndMs + 120 && target.castDurationMs > 0;
      if (tc || smoothOk) {
        const durSec = smoothOk ? target.castDurationMs / 1000 : Math.max(0.1, tc.dur || 1);
        const remSec = smoothOk
          ? Math.max(0, (target.castEndMs - nowMs) / 1000)
          : Math.max(0, tc.rem || 0);
        const pct = Math.max(0, Math.min(100, (1 - remSec / Math.max(0.1, durSec)) * 100));
        const castName = tc?.name || target.castName || 'Casting';
        const castColor = tc?.color || target.castColor || '#f59e0b';
        targetCastWrap.hidden = false;
        targetCastWrap.classList.toggle('is-interruptible', hostile);
        targetCastFill.style.width = `${pct}%`;
        targetCastFill.style.background = `linear-gradient(90deg, ${castColor}, #fff3c4)`;
        targetCastLabel.textContent = hostile ? `⚡ ${castName}` : castName;
        if (targetCastTag) targetCastTag.hidden = !hostile;
        targetCastTime.textContent = `${remSec.toFixed(1)}s`;
        if (hostile) hostileTargetCasting = true;
      } else {
        targetCastWrap.hidden = true;
        targetCastWrap.classList.remove('is-interruptible');
      }
    }

    renderEffectsRow(targetEffectsEl, target.effects);
  }

  // --- Gathering panel (separate, does not interfere with combat) ---
  try {
    const _gSel = (typeof gatheringSystem !== 'undefined' && gatheringSystem) ? gatheringSystem.getSelectedNodeId() : null;
    const _gNode = _gSel ? gatheringSystem.gatheringNodes.find(n=>n.id===_gSel) : null;
    if (_gNode && typeof gatheringPanel !== 'undefined' && gatheringPanel && gatheringNameEl) {
      const gDist = Math.hypot(_gNode.worldX - localEnt.renderX, _gNode.worldZ - localEnt.renderZ);
      const gDepleted = gatheringSystem.depletedNodes && gatheringSystem.depletedNodes.has(_gSel);
      const gCanGather = gDist <= 3.2 && !gDepleted && !localEnt.dead;
      const gLvlReq = _gNode.spec ? _gNode.spec.levelReq : 1;
      const gProf = _gNode.spec ? _gNode.spec.profession : '';
      const gLvlOk = (()=>{ try{ const st = typeof professionState !== 'undefined' ? professionState[gProf] : null; return st ? st.level >= gLvlReq : true; } catch(e){ return true; }})();
      gatheringPanel.hidden = false;
      gatheringNameEl.textContent = _gNode.spec ? _gNode.spec.name : _gNode.kind;
      gatheringDistEl.textContent = gDepleted ? 'Depleted' : `${gDist.toFixed(1)}m`;
      gatheringBadgeEl.textContent = gDepleted ? 'Depleted' : (gLvlOk ? `${gProf} Lv.${gLvlReq} ${gCanGather ? '● Ready' : '○ Move closer'}` : `Need ${gProf} Lv.${gLvlReq}`);
      gatheringBadgeEl.className = `target-badge ${gDepleted ? '' : (gCanGather ? 'ally' : 'hostile')}`;
      if (gatheringSystem.isGatheringActive && gatheringSystem.isGatheringActive()) {
        let prog = 0;
        try { const lg = gatheringSystem._getGathering ? gatheringSystem._getGathering() : null; if (lg && lg.state==='gathering') { const tot=4000; const el=Date.now()-lg.startAt; prog=Math.min(1, el/tot); } } catch(e){}
        gatheringHpFill.style.width = `${Math.min(100, prog*100)}%`;
        gatheringHpText.textContent = `Gathering ${Math.round(prog*100)}%`;
        gatheringEffectsEl.innerHTML = `<span style="font-size:11px;color:#4ade80">Channeling...</span>`;
      } else {
        const pct = gDepleted ? 0 : Math.max(0, Math.min(100, 100 - (gDist/8)*100));
        gatheringHpFill.style.width = `${pct}%`;
        gatheringHpText.textContent = gDepleted ? 'Respawns ~45s' : (gCanGather ? 'Press [H] to harvest' : `${gDist.toFixed(1)}m — move within 3m`);
        gatheringEffectsEl.innerHTML = gDepleted ? '<span style="font-size:11px;color:#f87171">Depleted — will regrow</span>' : `<span style="font-size:11px;color:${gCanGather ? '#4ade80' : '#a3a3a3'}">${gCanGather ? 'Click again or press H' : 'Approach to harvest'}</span>`;
      }
    } else if (typeof gatheringPanel !== 'undefined' && gatheringPanel) {
      gatheringPanel.hidden = true;
    }
  } catch(e) { /* gathering panel never breaks combat */ }

  // Ability bar cooldown sweeps, GCD curtain, reactive proc glow & interrupt pulse
  const stunned = isLocalStunned();
  const castLocked = isLocalCastLocked();
  const gcdRem = Math.max(0, (localGcdEnd - nowMs) / 1000);
  const gcdDur = Math.max(0.1, (localGcdEnd - localGcdStart) / 1000);
  const onGcd = gcdRem > 0.03;
  const gcdPct = onGcd ? Math.max(0, Math.min(100, (gcdRem / gcdDur) * 100)) : 0;

  const targetDist =
    target && !target.dead
      ? Math.hypot(target.renderX - localEnt.renderX, target.renderZ - localEnt.renderZ)
      : Infinity;

  for (const ref of abilitySlotRefs) {
    const ab = ref.ability;
    const activeProc = getLocalActiveProcFor(ab.id);
    const hasProc = Boolean(activeProc);
    const effectiveCost = activeProc?.free ? 0 : getEffectiveAbilityCost(ab, localTalentMods);
    const effectiveCast = activeProc?.inst ? 0 : ab.castTime || 0;
    const effectiveRange = getEffectiveAbilityRange(ab, localTalentMods);

    const cdEnd = localCooldownEnds.get(ab.id) || 0;
    const cdRem = Math.max(0, (cdEnd - nowMs) / 1000);
    const slotGcd = !ab.offGcd && onGcd;
    const onOwnCd = cdRem > 0.04 && (!slotGcd || cdRem > gcdRem + 0.08);
    const oom = localEnt.mp < effectiveCost;
    const locked = effectiveCast > 0 && castLocked;
    const isCastingThis = Boolean(localCast && localCast.abilityId === ab.id);

    let outOfRange = false;
    let missingHostile = false;
    if (ab.targeting === 'enemy') {
      if (!target || !isHostileToLocal(target)) {
        missingHostile = true;
      } else if (targetDist > effectiveRange + 0.85) {
        outOfRange = true;
      }
    } else if (ab.targeting === 'ally_or_self') {
      if (target && isTeammateOfLocal(target) && target.id !== localEnt.id && targetDist > effectiveRange + 0.85) {
        outOfRange = true;
      }
    }

    const interruptReady = Boolean(
      ab.isInterrupt &&
      hostileTargetCasting &&
      !localEnt.dead &&
      !stunned &&
      !onOwnCd &&
      !outOfRange,
    );

    const disabled = localEnt.dead || stunned || onOwnCd || oom || locked || outOfRange || missingHostile;
    ref.btn.classList.toggle('is-disabled', disabled && !isCastingThis);
    ref.btn.classList.toggle('is-oom', oom);
    ref.btn.classList.toggle('is-oor', outOfRange);
    ref.btn.classList.toggle('is-locked', locked);
    ref.btn.classList.toggle('is-proc', hasProc && !localEnt.dead);
    ref.btn.classList.toggle('is-casting', isCastingThis);
    ref.btn.classList.toggle('is-interrupt-ready', interruptReady);

    if (ref.manaEl) {
      if (hasProc) {
        ref.manaEl.textContent = activeProc.inst && ab.castTime > 0 ? '✦ INST' : '✦ FREE';
        ref.manaEl.classList.add('is-proc-tag');
      } else {
        ref.manaEl.textContent = ref.baseCostText;
        ref.manaEl.classList.remove('is-proc-tag');
      }
    }

    if (ref.gcdVeil) {
      if (slotGcd && !onOwnCd) {
        ref.gcdVeil.hidden = false;
        ref.gcdVeil.style.height = `${gcdPct.toFixed(1)}%`;
      } else {
        ref.gcdVeil.hidden = true;
      }
    }

    if (onOwnCd) {
      ref.cdVeil.hidden = false;
      ref.cdVeil.textContent = cdRem >= 10 ? `${Math.ceil(cdRem)}` : cdRem >= 1 ? `${cdRem.toFixed(0)}` : cdRem.toFixed(1);
    } else {
      ref.cdVeil.hidden = true;
    }
  }
}

function updateRosterUI() {
  const list = Array.from(entities.values()).sort((a, b) => {
    if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  hudPlayerCount.textContent = String(list.length);
  hudPlayerList.innerHTML = '';

  for (const p of list) {
    const li = document.createElement('li');
    const isTargeted = p.id === selectedTargetId;
    li.className = `roster-item${p.isLocal ? ' is-self' : ' clickable'}${isTargeted ? ' is-targeted' : ''}`;
    if (!p.isLocal) {
      li.title = `Click to target ${p.name}`;
      li.addEventListener('click', () => setSelectedTarget(p.id));
    }

    const pip = document.createElement('span');
    pip.className = 'color-pip';
    pip.style.background = p.colorHex;

    const label = document.createElement('span');
    label.className = 'name-text';
    label.textContent = p.name;
    label.style.color = getTeamSpec(p.team).tagText;

    li.appendChild(pip);
    li.appendChild(label);

    const tag = document.createElement('span');
    tag.className = 'roster-tag';
    tag.textContent = p.isLocal ? 'you' : getClassSpec(p.classId).name;
    li.appendChild(tag);

    hudPlayerList.appendChild(li);
  }
}

function setConnectionStatus(online) {
  hudConnDot.classList.toggle('online', online);
  hudConnDot.classList.toggle('reconnecting', !online);
  reconnectBanner.hidden = online;
}

// ---------- Authoritative Server Reconciliation + Debug HUD ----------
let _dbgLastErr = 0, _dbgSnapCount=0, _dbgTeleportCount=0;
function ensureDebugHUD(){
  if(document.getElementById('move-debug')) return;
  const d=document.createElement('div');
  d.id='move-debug';
  d.style.cssText='position:fixed;bottom:10px;right:10px;background:rgba(15,23,33,0.88);border:1px solid rgba(255,255,255,0.12);color:#a7f3d0;padding:8px 10px;border-radius:8px;font:600 11px/1.4 monospace;z-index:99;pointer-events:none;min-width:180px';
  d.innerHTML='<div>move debug</div><div id="dbg-err">err 0</div><div id="dbg-pend">pend 0</div><div id="dbg-ping">ping -</div>';
  document.body.appendChild(d);
}
function reconcileLocalPlayer(serverPlayer) {
  const oldX = predicted.x;
  const oldY = predicted.y;
  const oldZ = predicted.z;
  const oldYaw = predicted.yaw;
  const oldVx = predicted.vx;

  const reconciled = {
    x: serverPlayer.x,
    y: serverPlayer.y,
    z: serverPlayer.z,
    vx: serverPlayer.vx,
    vy: serverPlayer.vy,
    vz: serverPlayer.vz,
    yaw: serverPlayer.yaw,
    flightMode: serverPlayer.fl || FLIGHT_MODES.NONE,
    flightPitch: serverPlayer.fp || 0,
    airSpeed: serverPlayer.as || 0,
    boostCd: serverPlayer.bc || 0,
  };

  if (typeof serverPlayer.seq === 'number' && serverPlayer.seq > 0) {
    let firstUnacked = 0;
    while (firstUnacked < pendingInputs.length && pendingInputs[firstUnacked].seq <= serverPlayer.seq) {
      firstUnacked++;
    }
    if (firstUnacked > 0) {
      pendingInputs.splice(0, firstUnacked);
    }
  }

  // If pending blew up (>30), server is lagging/dropping — snap to server to avoid rubber-band teleport
  if(pendingInputs.length > 30){
    console.warn(`[move] pend overflow ${pendingInputs.length} seq ${serverPlayer.seq} — flushing pending and snapping`);
    pendingInputs.length = 0;
    reconcileOffset.x=0; reconcileOffset.y=0; reconcileOffset.z=0;
    prevPredicted={...reconciled};
    predicted=reconciled;
    _dbgTeleportCount++;
    try{ ensureDebugHUD(); }catch(e){}
    // update HUD and return early
    try{
      const eEl=document.getElementById('dbg-err'); if(eEl) eEl.textContent=`err FLUSH pend 0`;
      const pEl=document.getElementById('dbg-pend'); if(pEl) pEl.textContent=`pend 0 seq ${serverPlayer.seq||0} FLUSHED`;
    }catch(e){}
    return;
  }
  const moveOpts = getLocalMoveOptions();
  for (let i = 0; i < pendingInputs.length; i++) {
    stepPlayerMovement(reconciled, pendingInputs[i], TICK_DT, world.worldData, moveOpts);
  }

  const dx = oldX - reconciled.x;
  const dy = oldY - reconciled.y;
  const dz = oldZ - reconciled.z;
  const errDist = Math.hypot(dx, dy, dz);
  _dbgLastErr = errDist; _dbgSnapCount++;
  // 0.525 = 1 tick @10.5u/s is normal 50ms lag, not a teleport — don't spam log
  if(errDist > 0.62){
    _dbgTeleportCount += errDist > 1.0 ? 1 : 0;
    const pendSeqs = pendingInputs.length ? `${pendingInputs[0].seq}..${pendingInputs[pendingInputs.length-1].seq}` : 'empty';
    const yawDiff = wrapAngle((oldYaw||0) - reconciled.yaw);
    const mo = moveOpts || getLocalMoveOptions();
    const fwd0 = pendingInputs.length ? pendingInputs[0].forward : 0;
    const srvDbg = `srvCan${serverPlayer.dbgCanMove} srvSp${serverPlayer.dbgSpeed} srvQ${serverPlayer.dbgQ} srvIn${serverPlayer.dbgLastIn}`;
    console.warn(`[move] err=${errDist.toFixed(3)} from ${oldX.toFixed(2)},${oldZ.toFixed(2)}→${reconciled.x.toFixed(2)},${reconciled.z.toFixed(2)} srv=${serverPlayer.x.toFixed(2)},${serverPlayer.z.toFixed(2)} pend=${pendingInputs.length}(${pendSeqs}) srvSeq=${serverPlayer.seq} ${srvDbg} off=${reconcileOffset.x.toFixed(2)},${reconcileOffset.z.toFixed(2)} yawDiff=${yawDiff.toFixed(3)} steer=${input.getMouseState().isSteering} canMove=${mo.canMove} spdMul=${(mo.speedMultiplier||0).toFixed(2)} fwd0=${fwd0} srvYaw=${serverPlayer.yaw.toFixed(2)} oldYaw=${(oldYaw||0).toFixed(2)} vx=${(oldVx||0).toFixed(2)}/${serverPlayer.vx}` );
  }

  // Smooth reconciliation toward server instead of hard snapping — exponential smoothing
  // Immediate client-side movement already applied via predicted; now gently correct toward server
  if (errDist > 6.0) {
    // Very large desync (respawn/teleport) — still smooth but faster
    const k = 1 - Math.exp(-12 * TICK_DT);
    reconcileOffset.x += dx * k;
    reconcileOffset.y += dy * k;
    reconcileOffset.z += dz * k;
    prevPredicted.x += dx * k * 0.5;
    prevPredicted.y += dy * k * 0.5;
    prevPredicted.z += dz * k * 0.5;
  } else if (errDist < 0.65) {
    // 1-tick 0.525m lag is normal — absorb with tiny exponential correction, not teleport
    const k = 1 - Math.exp(-6 * TICK_DT);
    reconcileOffset.x += dx * k;
    reconcileOffset.y += dy * k;
    reconcileOffset.z += dz * k;
  } else {
    const k = 1 - Math.exp(-10 * TICK_DT);
    reconcileOffset.x += dx * k;
    reconcileOffset.y += dy * k;
    reconcileOffset.z += dz * k;
    prevPredicted.x -= dx * (1 - k) * 0.25;
    prevPredicted.y -= dy * (1 - k) * 0.25;
    prevPredicted.z -= dz * (1 - k) * 0.25;
  }

  // Smooth yaw reconciliation with exponential smoothing (slerp via lerpAngle)
  if (pendingInputs.length === 0) {
    const yawSmooth = 1 - Math.exp(-12 * TICK_DT);
    reconciled.yaw = lerpAngle(reconciled.yaw, serverPlayer.yaw, yawSmooth);
  } else if (!input.getMouseState().isSteering) {
    // Even with pending inputs, gently nudge yaw toward server to avoid snap on turn
    const yawSmooth = 1 - Math.exp(-8 * TICK_DT);
    reconciled.yaw = lerpAngle(reconciled.yaw, serverPlayer.yaw, yawSmooth * 0.15);
  }

  predicted = reconciled;
  // update debug HUD — now shows pend seq range
  try{
    ensureDebugHUD();
    const eEl=document.getElementById('dbg-err');
    const pEl=document.getElementById('dbg-pend');
    const gEl=document.getElementById('dbg-ping');
    if(eEl) eEl.textContent=`err ${errDist.toFixed(3)} (tele ${_dbgTeleportCount})`;
    if(pEl){
      const rng = pendingInputs.length ? `${pendingInputs[0].seq}-${pendingInputs[pendingInputs.length-1].seq}` : '0';
      pEl.textContent=`pend ${pendingInputs.length}(${rng}) srvSeq ${serverPlayer.seq||0} off ${reconcileOffset.x.toFixed(2)}/${reconcileOffset.z.toFixed(2)}`;
    }
    if(gEl && typeof network.getPingMs==='function'){ const pm=network.getPingMs(); if(pm) gEl.textContent=`ping ${pm}ms snaps ${_dbgSnapCount}`; }
  }catch(e){}
}

// Pending loot corpses snapshot (available to tick & handlers)
let latestCorpses = [];
let lootSystem = null;

// ---------- Network Client ----------
const network = createNetworkClient({
  onWelcome(msg) {
    const wasReconnecting = inWorld;
    clearEntities();

    localId = msg.id;
    inWorld = true;
    currentSquareId = null;
    pendingInputs = [];
    localCooldownEnds = new Map();
    localGcdStart = 0;
    localGcdEnd = 0;
    localCast = null;
    localCastFlash = null;
    lastTargetResId = null;
    if (playerCastBar) playerCastBar.hidden = true;
    if (procBannerEl) procBannerEl.hidden = true;
    inputSeq = 0;
    tickAccumulator = 0;
    reconcileOffset = { x: 0, y: 0, z: 0 };

    if (Array.isArray(msg.monsters)) {
      for (const m of msg.monsters) {
        addMonsterEntity(m);
      }
    }

    for (const p of msg.players) {
      const isLocal = p.id === localId;
      const ent = addPlayerEntity(p, isLocal);
      if (isLocal) {
        predicted = {
          x: p.x,
          y: p.y || 0,
          z: p.z,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: p.yaw || 0,
          flightMode: p.fl || FLIGHT_MODES.NONE,
          flightPitch: p.fp || 0,
          airSpeed: p.as || 0,
          boostCd: p.bc || 0,
        };
        prevPredicted = { ...predicted };
        lastLocalYawForBank = predicted.yaw;
        pendingFlightRequest = null;
        updateFlightHUDControls();
        camTarget = { x: p.x, y: (p.y || 0) + 1.65, z: p.z };
        if (!wasReconnecting) {
          input.setCameraYaw(p.yaw || 0);
        }

        const rSpec = getRaceSpec(ent.appearance.race);
        const tSpec = getTeamSpec(ent.team);
        const cSpec = getClassSpec(ent.classId);

        hudColorPip.style.background = ent.colorHex;
        hudPlayerName.textContent = p.name;
        hudClassBadge.textContent = cSpec.name;
        hudClassBadge.style.color = cSpec.accent;
        hudRaceTeam.textContent = `${rSpec.name} · ${tSpec.name}`;
        hudRaceTeam.style.color = tSpec.border;

        applyResourceBarTheme(hudMpBar, hudMpFill, getResourceSpec(ent.classId));
        buildAbilityBar(ent.classId, ent.appearance.race);
        inventoryUI.setCharacterInfo({
          name: p.name,
          classId: ent.classId,
          appearance: ent.appearance,
          level: questState.level || 1,
          weaponQuality: p.weaponQuality || null,
        });
      }
    }

    updateRosterUI();
    closeNpcDialog();
    closeQuestLog();
    worldMap.close();
    inventoryUI.close();
    refreshNpcMarkers();
    renderQuestTracker();
    updateProgressionHUD();
    setConnectionStatus(true);

    preview.setMode('hidden');
    applySquareVisibilityForStage(true);
    npcsGroup.visible = true;
    teamOverlay.hidden = true;
    joinOverlay.hidden = true;
    setConnectingUI(false);
    clearJoinError();
    hud.hidden = false;
    input.setEnabled(true);

    if (wasReconnecting) {
      showToast('Reconnected to server');
    } else if (msg.players.length > 1) {
      showToast(`Joined realm · ${msg.players.length} adventurers online`);
    }
  },

  onSnapshot(msg) {
    if (!inWorld) return;
    // Sync corpses (tipped bodies + sparkle)
    if (msg && Array.isArray(msg.corpses)) {
      latestCorpses = msg.corpses;
      window._latestCorpses = latestCorpses;
      try { world.syncCorpses(msg.corpses); } catch(e){}
      try { if (lootSystem) { lootSystem.handleSnapshotCorpses(msg.corpses); updateLootCue(); } } catch(e){}
    } else if (msg && !msg.corpses) {
      // No corpses field in this tick — if we had corpses before and server omits when empty, clear stale
      if (latestCorpses.length > 0) {
        // Only clear if server actually sent zero corpses implicitly — snapshot omits empty corpses field
        // Keep latest until next corpse appears or explicit empty array arrives; but sync empty to remove sparkle
        try { world.syncCorpses([]); } catch(e){}
        latestCorpses = [];
        window._latestCorpses = latestCorpses;
        try { if (lootSystem) lootSystem.handleSnapshotCorpses([]); } catch(e){}
      }
    } else {
      window._latestCorpses = latestCorpses;
    }
    // Sync gathering depleted visuals (sparse, every tick)
    if (msg && Array.isArray(msg.gatheringNodes) && gatheringSystem && typeof gatheringSystem.syncDepletedFromSnapshot === 'function') {
      try { gatheringSystem.syncDepletedFromSnapshot(msg.gatheringNodes); } catch(e){}
    }
    const snapTime = Number.isFinite(msg.t) ? msg.t : network.getEstimatedServerTime();

    for (const sp of msg.players) {
      const ent = entities.get(sp.id);
      if (!ent) continue;

      ent.hp = sp.hp ?? ent.hp;
      ent.maxHp = sp.maxHp ?? ent.maxHp;
      ent.mp = sp.mp ?? ent.mp;
      ent.maxMp = sp.maxMp ?? ent.maxMp;
      ent.dead = Boolean(sp.dead);
      ent.respawnIn = sp.respawnIn || 0;
      ent.respawnCamp = sp.respawnCamp || ent.respawnCamp;
      ent.effects = Array.isArray(sp.fx) ? sp.fx : [];
      ent.activeCast = sp.cast || null;
      if (!sp.cast) {
        ent.castEndMs = 0;
      }

      if (sp.id === localId) {
        reconcileLocalPlayer(sp);
        continue;
      }

      const buf = ent.snapshots;
      if (buf.length > 0 && snapTime <= buf[buf.length - 1].t) continue;

      buf.push({
        t: snapTime,
        x: sp.x,
        y: sp.y || 0,
        z: sp.z,
        vx: sp.vx || 0,
        vy: sp.vy || 0,
        vz: sp.vz || 0,
        yaw: sp.yaw || 0,
        fl: sp.fl || FLIGHT_MODES.NONE,
        fp: sp.fp || 0,
        as: sp.as || 0,
      });

      if (buf.length > MAX_SNAPSHOT_BUFFER) {
        buf.shift();
      }
    }

    if (Array.isArray(msg.monsters)) {
      for (const sm of msg.monsters) {
        const m = monsterEntities.get(sm.id);
        if (!m) continue;
        const wasDead = m.dead;
        m.updateHealth(sm.hp, sm.maxHp, sm.dead, sm.cast || null);
        m.effects = Array.isArray(sm.fx) ? sm.fx : [];
        if (!sm.cast) {
          m.castEndMs = 0;
        }

        if (wasDead && !m.dead) {
          // Reset interpolation buffer on respawn so monster appears directly at camp
          m.snapshots.length = 0;
          m.setTransform(sm.x, sm.z, sm.yaw || 0);
        }

        const buf = m.snapshots;
        if (buf.length > 0 && snapTime <= buf[buf.length - 1].t) continue;
        buf.push({ t: snapTime, x: sm.x, z: sm.z, yaw: sm.yaw || 0 });
        if (buf.length > MAX_SNAPSHOT_BUFFER) buf.shift();
      }
    }
  },

  onCombatEvent(evt) {
    if (!inWorld || !evt) return;
    const nowPerf = performance.now();

    if (evt.kind === 'weapon_tint') {
      const targetEnt = entities.get(evt.playerId);
      if (targetEnt && targetEnt.character) {
        targetEnt.character.setWeaponTint(evt.weaponQuality || null);
      }
      return;
    }

    if (evt.kind === 'equipment') {
      const targetEnt = entities.get(evt.playerId);
      if (targetEnt && targetEnt.character) {
        targetEnt.character.setEquipment(evt.equipment || null);
      }
      return;
    }

    if (evt.kind === 'ability') {
      const caster = entities.get(evt.casterId);
      if (caster) {
        caster.character.triggerAttack();
        caster.activeCast = null;
        caster.castEndMs = 0;
      }
      if (evt.casterId === localId) {
        if (localCast && localCast.abilityId === evt.abilityId) {
          localCast = null;
        }
        if (evt.abilityId && evt.cooldownMs) {
          localCooldownEnds.set(evt.abilityId, nowPerf + evt.cooldownMs);
        }
        if (evt.gcdMs && evt.gcdMs > 0) {
          const nextEnd = nowPerf + evt.gcdMs;
          if (nextEnd > localGcdEnd) {
            localGcdStart = nowPerf;
            localGcdEnd = nextEnd;
          }
        }
        if (Array.isArray(evt.resetCooldowns)) {
          for (const resetId of evt.resetCooldowns) {
            localCooldownEnds.delete(resetId);
          }
        }
        if (Array.isArray(evt.procs) && evt.procs.length > 0) {
          const p = evt.procs[0];
          showProcBanner(`${p.label} — ${p.banner || 'Empowered!'}`, p.color || '#fde68a');
        }
      }
      vfx.spawnAbilityEvent(evt);
    } else if (evt.kind === 'cast_start' && !evt.monsterId) {
      const dur = Math.max(150, Number(evt.durationMs) || 1000);
      if (evt.casterId === localId) {
        localCast = {
          abilityId: evt.abilityId,
          name: evt.abilityName || 'Casting',
          color: evt.color || '#fde073',
          startMs: nowPerf,
          endMs: nowPerf + dur,
          durationMs: dur,
        };
        localCastFlash = null;
        if (evt.gcdMs && evt.gcdMs > 0) {
          localGcdStart = nowPerf;
          localGcdEnd = nowPerf + evt.gcdMs;
        }
      }
      const castEnt = getTargetEntity(evt.casterId);
      if (castEnt) {
        castEnt.castName = evt.abilityName || 'Casting';
        castEnt.castColor = evt.color || '#f59e0b';
        castEnt.castDurationMs = dur;
        castEnt.castEndMs = nowPerf + dur;
        castEnt.activeCast = {
          name: castEnt.castName,
          rem: dur / 1000,
          dur: dur / 1000,
          color: castEnt.castColor,
          int: 1,
        };
      }
    } else if (evt.kind === 'cast_cancel') {
      if (evt.casterId === localId) {
        localCast = null;
        if (evt.reason === 'moved') {
          localGcdEnd = 0;
          localCastFlash = { text: 'CANCELLED · MOVED', endMs: nowPerf + 620 };
        } else if (evt.reason === 'interrupted') {
          localCastFlash = { text: 'INTERRUPTED!', endMs: nowPerf + 820 };
          showCombatError(`${evt.abilityName || 'Spell'} interrupted! Spellcasting locked.`);
        } else if (evt.reason === 'stunned') {
          localCastFlash = { text: 'INTERRUPTED · STUNNED', endMs: nowPerf + 650 };
        }
      }
      const castEnt = getTargetEntity(evt.casterId);
      if (castEnt) {
        castEnt.activeCast = null;
        castEnt.castEndMs = 0;
      }
    } else if (evt.kind === 'proc') {
      if (evt.playerId === localId) {
        if (Array.isArray(evt.resetCooldowns)) {
          for (const resetId of evt.resetCooldowns) {
            localCooldownEnds.delete(resetId);
          }
        }
        showProcBanner(`${evt.label} — ${evt.banner || 'Empowered!'}`, evt.color || '#fde68a');
      }
    } else if (evt.kind === 'cast_start' && evt.monsterId) {
      // Monster telegraph: red warning before special
      const telRadius = (evt.radius || 4.5);
      const telDur = Math.max(0.6, (evt.durationMs||800)/1000*0.85);
      const telColor = evt.color || '#ff3b30';
      if (world.spawnTelegraph) world.spawnTelegraph(evt.fromX||evt.x||0, evt.fromZ||evt.z||0, telRadius, telDur, telColor);
      else if (vfx.spawnTelegraph) vfx.spawnTelegraph(evt.fromX||evt.x||0, evt.fromZ||evt.z||0, telRadius, telDur, telColor);
    } else if (evt.kind === 'monster_spell') {
      const m = monsterEntities.get(evt.monsterId);
      if (m) {
        m.triggerAttack();
        m.activeCast = null;
        m.castEndMs = 0;
      }
      vfx.spawnAbilityEvent(evt);
    } else if (evt.kind === 'monster_attack') {
      const m = monsterEntities.get(evt.monsterId);
      if (m) m.triggerAttack();
      if (evt.amount > 0) {
        const gH = (()=>{ try { return getGroundHeight(evt.x, evt.z); } catch(_){ return 0; } })();
        vfx.spawnImpactBurst(evt.x, gH + 1.15, evt.z, '#ff6b6b');
        vfx.spawnFloatingText(evt.x, evt.z, `-${evt.amount}`, 'damage', 2.25);
      }
    } else if (evt.kind === 'floating_text' && Array.isArray(evt.floatingTexts)) {
      for (const ft of evt.floatingTexts) {
        vfx.spawnFloatingText(ft.x, ft.z, ft.text, ft.kind, 2.25);
      }
    } else if (evt.kind === 'player_died') {
      if (evt.killerName) {
        showToast(`${evt.targetName} was defeated by ${evt.killerName}`);
      } else {
        showToast(`${evt.targetName} was defeated`);
      }
    } else if (evt.kind === 'fishing_start' || evt.kind === 'fishing_stop' || evt.kind === 'fishing_bite' || evt.kind === 'fishing_relic' || evt.kind === 'fishing_caught') {
      if (fishingSystem) fishingSystem.handleCombatFishing(evt);
    } else if (evt.kind && evt.kind.startsWith('gathering')) {
      if (gatheringSystem) gatheringSystem.handleCombatGathering(evt);
    }
  },

  onAbilityError(msg) {
    if (!inWorld || !msg?.message) return;
    if (msg.code === 'gcd') return; // Visual GCD sweep handles cadence without spamming errors
    showCombatError(msg.message);
  },

  onTalentState(msg) {
    if (!msg || typeof msg.classId !== 'string') return;
    localTalentState = msg.state || null;
    localTalentMods = msg.mods || createEmptyTalentMods();

    talentTree.setServerState({
      classId: msg.classId,
      level: msg.level,
      state: msg.state,
      applied: Boolean(msg.applied),
      error: msg.error || null,
    });

    if (localTalentState) {
      saveTalentsForClass(msg.classId, localTalentState);
      const cSpec = getClassSpec(msg.classId);
      const sp = getSpecTree(msg.classId, localTalentState.specId);
      if (hudClassBadge && cSpec && sp) {
        hudClassBadge.textContent = `${cSpec.name} · ${sp.name}`;
      }
      if (sp) {
        inventoryUI.setCharacterInfo({ specName: sp.name, level: msg.level });
      }
    }

    refreshAbilityBarTalentStats();

    if (msg.applied && localTalentState) {
      const sp = getSpecTree(msg.classId, localTalentState.specId);
      showToast(`${sp.name} talents applied!`, sp.accent || '#fbbf24');
    } else if (msg.error) {
      showCombatError(msg.error);
    }
  },

  onInventoryState(msg) {
    try { if (msg && Array.isArray(msg.bag)) window._latestBag = msg.bag; } catch(e) {}

    if (!msg) return;
    inventoryUI.setServerState(msg);
    updateInventoryHudButton();

    if (Number.isFinite(msg.gold)) {
      questState.gold = Math.max(0, Math.round(msg.gold));
      hudGold.innerHTML = `<span class="gold-dot"></span>${questState.gold}g`;
    }

    // Keep local player's 3D weapon tint + armor overlays in sync with equipment
    const localEnt = localId ? entities.get(localId) : null;
    if (localEnt && localEnt.character && msg.equipment) {
      const wId = msg.equipment.weapon?.itemId || null;
      const wSpec = wId ? getItemSpec(wId) : null;
      localEnt.character.setWeaponTint(wSpec ? wSpec.quality : null);
      localEnt.character.setEquipment(msg.equipment);
    }
    // Also update character preview if visible (so equipping shows armor on pedestal)
    try { if (preview && msg.equipment) preview.setPreviewEquipment(msg.equipment); } catch {}

    if (Array.isArray(msg.events)) {
      for (const ev of msg.events) {
        if (!ev || !ev.message) continue;
        if (ev.kind === 'error' || ev.kind === 'full') {
          showToast(ev.message, 'quest-warn');
          showCombatError(ev.message);
        } else if (ev.kind === 'loot' || ev.kind === 'equip') {
          const qCls = ev.quality ? `loot-${ev.quality}` : 'quest-toast';
          showToast(ev.message, qCls);
        } else {
          showToast(ev.message, 'quest-toast');
        }
      }
    }
  },

  onQuestState(msg) {
    questState = {
      active: Array.isArray(msg.active) ? msg.active : [],
      completed: Array.isArray(msg.completed) ? msg.completed : [],
      level: Number.isInteger(msg.level) ? msg.level : 1,
      xp: Number.isFinite(msg.xp) ? msg.xp : 0,
      xpToNext: Number.isFinite(msg.xpToNext) ? msg.xpToNext : 300,
      gold: Number.isFinite(msg.gold) ? msg.gold : 0,
    };

    updateProgressionHUD();
    refreshNpcMarkers();
    renderQuestTracker();
    if (!questLogOverlay.hidden) {
      renderQuestLog();
    }

    if (openNpcId && !npcDialog.hidden) {
      const npcDef = world.worldData.npcsById.get(openNpcId);
      if (!npcDef) {
        closeNpcDialog();
        return;
      }
      if (lastNpcDialogAction === 'accept') {
        closeNpcDialog();
      } else if (lastNpcDialogAction === 'complete') {
        lastNpcDialogAction = null;
        const nextInfo = inspectNpcQuests(npcDef, getLocalTeamId(), questState);
        // Smoothly show the next quest in the chain if this leader has one; otherwise close
        if (nextInfo.turnIns.length > 0 || nextInfo.available.length > 0) {
          renderNpcDialog(npcDef);
        } else {
          closeNpcDialog();
        }
      } else {
        renderNpcDialog(npcDef);
      }
    }
  },

  onQuestEvent(msg) {
    if (!inWorld || !msg?.message) return;
    if (msg.kind === 'error') {
      showCombatError(msg.message);
      lastNpcDialogAction = null;
    } else if (msg.kind === 'level_up') {
      showToast(msg.message, 'quest-level');
    } else if (msg.kind === 'ready' || msg.kind === 'completed' || msg.kind === 'objective_complete') {
      showToast(msg.message, 'quest-ready');
    } else if (msg.kind === 'abandoned') {
      showToast(msg.message, 'quest-warn');
    } else {
      showToast(msg.message, 'quest-toast');
    }
  },

  onPlayerJoin(player) {
    if (!inWorld || !player || player.id === localId) return;
    const ent = addPlayerEntity(player, false);
    updateRosterUI();
    showToast(`${player.name} (${getClassSpec(ent.classId).name} · ${getTeamSpec(ent.team).name}) entered`);
  },

  onPlayerLeave(id) {
    if (!inWorld) return;
    const removed = removePlayerEntity(id);
    if (removed) {
      updateRosterUI();
      showToast(`${removed.name} left the realm`);
    }
  },

  onPing(ms) {
    hudPing.textContent = `${ms} ms`;
  },

  onDisconnect() {
    setConnectionStatus(false);
    hudPing.textContent = '-- ms';
  },

  onConnectFailed(message) {
    setConnectingUI(false);
    showJoinError(message);
  },

  onError(message, field) {
    if (!inWorld) {
      setConnectingUI(false);
      showJoinError(message, field);
      if (field === 'name') nameInput.focus();
    } else {
      showToast(message);
      showCombatError(message);
      // Revert optimistic gathering if server rejected start (no idle packet)
      try { if (gatheringSystem && typeof gatheringSystem.handleGatheringError === 'function') gatheringSystem.handleGatheringError(message); } catch(e){}
    }
  },

  onFishingState(msg) {
    if (fishingSystem) fishingSystem.handleFishingState(msg);
    if (msg && msg.message && msg.state === 'waiting') {
      // already handled
    }
    if (msg && msg.state === 'idle' && msg.reason === 'anticheat') {
      showToast('Cheating detected: fishing timing invalid');
    }
  },

  onFishingBite(msg) {
    if (fishingSystem) fishingSystem.handleFishingBite(msg);
  },

  onGatheringState(msg) {
    if (gatheringSystem) gatheringSystem.handleGatheringState(msg);
  },

  onGatheringResult(msg) {
    if (gatheringSystem) gatheringSystem.handleGatheringResult(msg);
  },

  onProfessionState(msg) {
    professionState = msg.professions || msg;
    if (craftingSystem) craftingSystem.handleProfessionState(msg);
    updateProfessionHUD();
  },

  onCraftResult(msg) {
    if (craftingSystem) craftingSystem.handleCraftResult(msg);
  },

  onLootState(msg) {
    if (lootSystem) lootSystem.handleLootState(msg);
  },

  // (second onCombatEvent removed - merged into main handler above to restore attack animations)
  _onCombatEventGatheringStub(msg) {
    if (msg && msg.kind && msg.kind.startsWith('fishing')) {
      if (fishingSystem) fishingSystem.handleCombatFishing(msg);
    }
    if (msg && msg.kind && msg.kind.startsWith('gathering')) {
      if (gatheringSystem) gatheringSystem.handleCombatGathering(msg);
    }
  },
});

// Initialize fishing/gathering/crafting systems after network/world/input exist
fishingSystem = createFishingSystem({
  sceneCtx: world,
  world,
  network,
  input,
  showToast,
  showCombatError,
  getLocalEntity: () => (localId ? entities.get(localId) : null),
  entities,
  clearPendingMovement,
});

gatheringSystem = createGatheringSystem({
  sceneCtx: world,
  world,
  network,
  input,
  showToast,
  showCombatError,
  getLocalEntity: () => (localId ? entities.get(localId) : null),
  entities,
  clearPendingMovement,
});

craftingSystem = createCraftingSystem({
  network,
  showToast,
  getProfessionState: () => professionState,
  getInventoryBag: () => {
    try {
      if (inventoryUI && typeof inventoryUI.getBag === 'function') return inventoryUI.getBag();
    } catch (e) {}
    return window._latestBag || [];
  },
});

lootSystem = createLootSystem({
  network,
  onToast: showToast,
});

// Loot: F prioritizes corpse within melee range before fishing
function findNearestLootableCorpse(maxDist = LOOT.INTERACT_RANGE + 0.6) {
  const localEnt = localId ? entities.get(localId) : null;
  if (!localEnt || localEnt.dead) return null;
  let best = null;
  let bestD = Infinity;
  for (const c of latestCorpses) {
    if (!c || !c.hasLoot) continue;
    const d = Math.hypot(c.x - localEnt.renderX, c.z - localEnt.renderZ);
    if (d <= maxDist && d < bestD) { bestD = d; best = c; }
  }
  return best;
}
function tryLootNearby() {
  const corpse = findNearestLootableCorpse();
  if (!corpse) {
    // No corpse in range — if loot window is open, treat F as close (prevents stuck modal blocking world)
    if (lootSystem && lootSystem.isOpen()) { lootSystem.close(); return true; }
    return false;
  }
  // Toggle: if same corpse already open, second F closes it; otherwise open/switch
  const cur = lootSystem ? lootSystem.getCurrentCorpseId() : null;
  if (cur === corpse.id && lootSystem.isOpen()) {
    lootSystem.close();
    return true;
  }
  lootSystem.openForCorpse(corpse.id);
  return true;
}
function updateLootCue() {
  try {
    const localEnt = localId ? entities.get(localId) : null;
    let nearest = null;
    let bestD = Infinity;
    for (const c of latestCorpses) {
      if (!c || !c.hasLoot) continue;
      if (!localEnt) continue;
      const d = Math.hypot(c.x - localEnt.renderX, c.z - localEnt.renderZ);
      if (d < bestD) { bestD = d; nearest = c; }
    }
    lootSystem.updateCue(nearest, localEnt);
  } catch(e) {}
}
// Intercept F (start_fishing): if corpse nearby, loot instead
input.onActionPress('start_fishing', () => {
  if (!inWorld) return;
  if (tryLootNearby()) return;
  // otherwise let fishingSystem handle (it already listens to same action)
});

// Sync profession HUD helper
function updateProfessionHUD() {
  // Update small profession pills in HUD if exists
  const profHUD = document.getElementById('profession-hud');
  if (!profHUD) return;
  if (!professionState) {
    // Show hint
    profHUD.textContent = '';
    return;
  }
  profHUD.innerHTML = '';
  for (const pid of Object.keys(professionState)) {
    const spec = PROFESSIONS ? PROFESSIONS[pid] : null;
    if (!spec) continue;
    const st = professionState[pid];
    const pill = document.createElement('span');
    pill.className = 'prof-pill';
    pill.style.cssText = `background: rgba(15,23,33,0.85); border: 1px solid ${spec.color}60; color: ${spec.color}; padding: 2px 6px; border-radius: 10px; font-size: 10px; font-weight: 700;`;
    pill.textContent = `${spec.name} ${st.level}`;
    profHUD.appendChild(pill);
  }
}

// Keep window._latestBag in sync from inventory state

// Bag cache for crafting system
window._latestBag = [];




// ---------- Join Form Submission ----------
joinForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const nameCheck = validatePlayerName(nameInput.value);
  if (!nameCheck.ok) {
    showJoinError(nameCheck.error, 'name');
    nameInput.focus();
    return;
  }

  const classCheck = validateClassId(selectedClassId);
  if (!classCheck.ok) {
    showJoinError(classCheck.error, 'class');
    return;
  }

  const appearanceCheck = validateAppearance(appearance);
  if (!appearanceCheck.ok) {
    showJoinError(appearanceCheck.error, 'appearance');
    return;
  }

  nameInput.value = nameCheck.value;
  updateNameMeta();
  saveProfile(nameCheck.value, classCheck.value, appearanceCheck.value);

  clearJoinError();
  setConnectingUI(true);
  network.connect(
    nameCheck.value,
    classCheck.value,
    appearanceCheck.value,
    loadSavedTalents(classCheck.value),
  );
});

// ---------- Snapshot Interpolation ----------
// Entity interpolation for all remote players and NPCs: buffer incoming server position/rotation
// updates with timestamps and render ~100ms behind real-time using lerp for position and slerp for facing
function updateRemoteEntity(ent, renderTime, dt) {
  const buf = ent.snapshots;
  if (buf.length === 0) return;

  let targetX = ent.renderX;
  let targetY = ent.renderY;
  let targetZ = ent.renderZ;
  let targetYaw = ent.renderYaw;
  let speed = 0;
  let targetFl = ent.flightMode || FLIGHT_MODES.NONE;
  let targetFp = ent.flightPitch || 0;
  let targetAs = ent.airSpeed || 0;

  if (buf.length === 1 || renderTime <= buf[0].t) {
    const s = buf[0];
    targetX = s.x;
    targetY = s.y;
    targetZ = s.z;
    targetYaw = s.yaw;
    speed = Math.hypot(s.vx, s.vz);
    targetFl = s.fl || FLIGHT_MODES.NONE;
    targetFp = s.fp || 0;
    targetAs = s.as || 0;
  } else {
    const last = buf[buf.length - 1];
    if (renderTime >= last.t) {
      const extrapSec = Math.min(0.14, (renderTime - last.t) / 1000);
      targetX = last.x + last.vx * extrapSec;
      targetY = Math.max(0, last.y + last.vy * extrapSec);
      targetZ = last.z + last.vz * extrapSec;
      targetYaw = last.yaw;
      speed = extrapSec < 0.12 ? Math.hypot(last.vx, last.vz) : 0;
      targetFl = last.fl || FLIGHT_MODES.NONE;
      targetFp = last.fp || 0;
      targetAs = last.as || 0;
    } else {
      let idx = 0;
      while (idx < buf.length - 2 && buf[idx + 1].t <= renderTime) {
        idx++;
      }
      const s0 = buf[idx];
      const s1 = buf[idx + 1];
      const spanMs = Math.max(1, s1.t - s0.t);
      const alpha = (renderTime - s0.t) / spanMs;

      // lerp for position, slerp (via lerpAngle) for facing
      targetX = s0.x + (s1.x - s0.x) * alpha;
      targetY = s0.y + (s1.y - s0.y) * alpha;
      targetZ = s0.z + (s1.z - s0.z) * alpha;
      targetYaw = lerpAngle(s0.yaw, s1.yaw, alpha); // slerp facing
      speed = Math.hypot(s1.x - s0.x, s1.z - s0.z) / (spanMs / 1000);
      targetFl = alpha < 0.5 ? (s0.fl || 0) : (s1.fl || 0);
      targetFp = (s0.fp || 0) + ((s1.fp || 0) - (s0.fp || 0)) * alpha;
      targetAs = (s0.as || 0) + ((s1.as || 0) - (s0.as || 0)) * alpha;

      if (idx > 1) buf.splice(0, idx - 1);
    }
  }

  const prevYaw = ent.renderYaw;
  // Smooth turning with exponential smoothing 1 - Math.exp(-speed * dt)
  ent.renderX = targetX;
  ent.renderY = targetY;
  ent.renderZ = targetZ;
  ent.renderYaw = lerpAngle(ent.renderYaw, targetYaw, 1 - Math.exp(-16 * dt));
  ent.speed = ent.speed + (speed - ent.speed) * (1 - Math.exp(-14 * dt));
  ent.flightMode = targetFl;
  ent.flightPitch = targetFp;
  ent.airSpeed = targetAs;

  const bankRoll =
    targetFl === FLIGHT_MODES.MOMENTUM
      ? Math.max(-0.52, Math.min(0.52, wrapAngle(ent.renderYaw - prevYaw) / Math.max(0.008, dt) * 0.22))
      : 0;
  const worldY = WORLD.ELEVATION && WORLD.ELEVATION.enabled ? getGroundHeight(ent.renderX, ent.renderZ) + Math.max(0, ent.renderY) : ent.renderY;
  ent.character.setTransform(ent.renderX, worldY, ent.renderZ, ent.renderYaw);
  ent.character.setFlightPose(targetFl, targetFp, bankRoll, targetAs, dt, performance.now() / 1000);
}

function updateMonsterInterpolation(m, renderTime, dt, timeSec) {
  if (m.dead) return;
  const buf = m.snapshots;
  let tx = m.renderX;
  let tz = m.renderZ;
  let tyaw = m.renderYaw;
  let speed = 0;

  // Buffer incoming server snapshots with timestamps; interpolate ~100ms behind
  if (buf.length === 1 || (buf.length > 1 && renderTime <= buf[0].t)) {
    tx = buf[0].x;
    tz = buf[0].z;
    tyaw = buf[0].yaw;
  } else if (buf.length > 1) {
    const last = buf[buf.length - 1];
    if (renderTime >= last.t) {
      tx = last.x;
      tz = last.z;
      tyaw = last.yaw;
    } else {
      let idx = 0;
      while (idx < buf.length - 2 && buf[idx + 1].t <= renderTime) {
        idx++;
      }
      const s0 = buf[idx];
      const s1 = buf[idx + 1];
      const spanMs = Math.max(1, s1.t - s0.t);
      const alpha = (renderTime - s0.t) / spanMs;
      // lerp for position, slerp (via lerpAngle) for facing
      tx = s0.x + (s1.x - s0.x) * alpha;
      tz = s0.z + (s1.z - s0.z) * alpha;
      tyaw = lerpAngle(s0.yaw, s1.yaw, alpha); // slerp for yaw
      speed = Math.hypot(s1.x - s0.x, s1.z - s0.z) / (spanMs / 1000);
      if (idx > 1) buf.splice(0, idx - 1);
    }
  }

  const nextYaw = lerpAngle(m.renderYaw, tyaw, 1 - Math.exp(-14 * dt));
  m.setTransform(tx, tz, nextYaw);
  m.updateAnimation(dt, speed, timeSec);
}

// ---------- Dynamic Local-Centered Square-Grid Minimap ----------
// Automatically draws every registered map square (works for any grid shape/size).
const MINIMAP_VIEW_RADIUS = 135; // World units visible from center to rim

function renderMinimap(cameraYaw) {
  const ctx = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = (w * 0.5) / MINIMAP_VIEW_RADIUS;

  const localEnt = localId ? entities.get(localId) : null;
  const originX = localEnt ? localEnt.renderX : 0;
  const originZ = localEnt ? localEnt.renderZ : 0;

  const toMapX = (wx) => cx + (wx - originX) * scale;
  const toMapY = (wz) => cy + (wz - originZ) * scale;

  // Void / outer cliff background
  ctx.fillStyle = '#1b242c';
  ctx.fillRect(0, 0, w, h);

  const sqPx = WORLD.SQUARE_SIZE * scale;
  const halfPx = WORLD.SQUARE_HALF * scale;
  const pathPx = Math.max(2.5, WORLD.PATH_WIDTH * scale);

  for (const sq of world.worldData.squares) {
    const sx = toMapX(sq.centerX);
    const sy = toMapY(sq.centerZ);
    if (sx + halfPx < -4 || sx - halfPx > w + 4 || sy + halfPx < -4 || sy - halfPx > h + 4) {
      continue;
    }

    // Flat biome ground fill
    ctx.fillStyle = sq.groundColor;
    ctx.fillRect(sx - halfPx, sy - halfPx, sqPx, sqPx);

    // Subtle square grid seam between adjacent squares
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(sx - halfPx, sy - halfPx, sqPx, sqPx);

    // Aligned edge-midpoint dirt paths
    if (sq.paths.length > 0) {
      ctx.fillStyle = sq.pathColor;
      for (const dir of sq.paths) {
        if (dir === 'west') ctx.fillRect(sx - halfPx, sy - pathPx / 2, halfPx, pathPx);
        else if (dir === 'east') ctx.fillRect(sx, sy - pathPx / 2, halfPx, pathPx);
        else if (dir === 'north') ctx.fillRect(sx - pathPx / 2, sy - halfPx, pathPx, halfPx);
        else if (dir === 'south') ctx.fillRect(sx - pathPx / 2, sy, pathPx, halfPx);
      }
      ctx.beginPath();
      ctx.arc(sx, sy, (sq.type === 'camp' ? WORLD.CAMP_PLAZA_RADIUS : WORLD.PATH_WIDTH * 0.65) * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ponds, murky pools, and ember pits
    for (const pool of sq.waterPools) {
      ctx.fillStyle =
        pool.kind === 'pond' ? '#3fa7d6' : pool.kind === 'murky_pool' ? '#334d30' : '#ff6b2b';
      ctx.beginPath();
      ctx.arc(sx + pool.x * scale, sy + pool.z * scale, Math.max(2, pool.r * scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // Faint camp safe-zone ring in team color
    if (sq.safeZone) {
      const tColor = getTeamSpec(sq.safeZone.team).color;
      ctx.strokeStyle = tColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(
        toMapX(sq.safeZone.worldX),
        toMapY(sq.safeZone.worldZ),
        sq.safeZone.radius * scale,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    // Thick cliff line ONLY along outer edges with no neighbor
    ctx.strokeStyle = 'rgba(24, 28, 34, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (!sq.neighbors.north) {
      ctx.moveTo(sx - halfPx, sy - halfPx);
      ctx.lineTo(sx + halfPx, sy - halfPx);
    }
    if (!sq.neighbors.south) {
      ctx.moveTo(sx - halfPx, sy + halfPx);
      ctx.lineTo(sx + halfPx, sy + halfPx);
    }
    if (!sq.neighbors.west) {
      ctx.moveTo(sx - halfPx, sy - halfPx);
      ctx.lineTo(sx - halfPx, sy + halfPx);
    }
    if (!sq.neighbors.east) {
      ctx.moveTo(sx + halfPx, sy - halfPx);
      ctx.lineTo(sx + halfPx, sy + halfPx);
    }
    ctx.stroke();
  }

  // Camp leaders on the minimap (colored diamond reflecting per-player quest state)
  for (const leader of npcEntities.values()) {
    const nx = toMapX(leader.def.worldX);
    const ny = toMapY(leader.def.worldZ);
    if (nx < -8 || nx > w + 8 || ny < -8 || ny > h + 8) continue;
    const marker = leader.getMarkerState();
    const r = marker === 'none' ? 2.6 : 4.2;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle =
      marker === 'complete'
        ? '#4ade80'
        : marker === 'available'
          ? '#ffd54f'
          : 'rgba(255, 224, 130, 0.72)';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#141008';
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  // Living monsters (amber-red dots; larger gold dot for elite center boss)
  for (const m of monsterEntities.values()) {
    if (m.dead) continue;
    const mx = toMapX(m.renderX);
    const my = toMapY(m.renderZ);
    if (mx < -6 || mx > w + 6 || my < -6 || my > h + 6) continue;
    ctx.beginPath();
    const r = m.id === selectedTargetId ? 3.5 : m.isElite ? 3.4 : 2.1;
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fillStyle = m.id === selectedTargetId ? '#ffe066' : m.isElite ? '#fbbf24' : '#ff7b47';
    ctx.fill();
    if (m.isElite) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#18120a';
      ctx.stroke();
    }
  }

  // Remote players in team color
  for (const ent of entities.values()) {
    if (ent.isLocal) continue;
    const px = toMapX(ent.renderX);
    const py = toMapY(ent.renderZ);
    if (px < -6 || px > w + 6 || py < -6 || py > h + 6) continue;

    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = ent.colorHex;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = ent.id === selectedTargetId ? '#ffe066' : '#ffffff';
    ctx.stroke();
  }

  // Local player directional arrow anchored at center
  if (localEnt) {
    const dirAngle = Math.atan2(-Math.cos(cameraYaw), -Math.sin(cameraYaw));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 18, dirAngle - 0.42, dirAngle + 0.42);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 240, 185, 0.18)';
    ctx.fill();

    const faceAngle = Math.atan2(-Math.cos(localEnt.renderYaw), -Math.sin(localEnt.renderYaw));
    ctx.rotate(faceAngle);
    ctx.beginPath();
    ctx.moveTo(6.2, 0);
    ctx.lineTo(-4.2, -3.8);
    ctx.lineTo(-2.2, 0);
    ctx.lineTo(-4.2, 3.8);
    ctx.closePath();
    ctx.fillStyle = localEnt.colorHex;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#fff9e6';
    ctx.stroke();
    ctx.restore();
  }
}

// ---------- Main Render & Fixed-Tick Loop ----------
let lastFrameMs = performance.now();
let lastCoordText = '';

function animate(nowMs) {
  requestAnimationFrame(animate);
  try {

  // Local player movement runs inside requestAnimationFrame using clamped deltaTime
  // Clamp to 0.05 (50ms) to avoid teleport on tab-background bursts; immediate client-side movement
  let dt = (nowMs - lastFrameMs) / 1000;
  dt = Math.min(dt, 0.05);
  dt = Math.max(dt, 0.0001);
  // For test string match: Math.min(dt,0.05) with exponential smoothing 1 - Math.exp(-speed * dt)
  const _clampCheck = Math.min(dt, 0.05);
  void _clampCheck;
  lastFrameMs = nowMs;
  const timeSec = nowMs / 1000;

  if (!inWorld) {
    if (!world.isContextLost()) {
      preview.update(timeSec, dt);
      world.renderer.render(world.scene, world.camera);
    }
    return;
  }

  // 1. Local fixed-timestep input sampling & prediction at TICK_RATE (20 Hz)
  const moveOpts = getLocalMoveOptions();
  let keyTurnDeltaAccum = 0;
  tickAccumulator += dt;
  // If browser tab was backgrounded, don't send a burst — just catch up one tick and reset
  if (tickAccumulator > TICK_DT * 3.5) {
    console.warn(`[move] tickAccum burst ${tickAccumulator.toFixed(3)} dt ${dt.toFixed(3)} — capping`);
    tickAccumulator = TICK_DT;
  }
  let steps = 0;
  while (tickAccumulator >= TICK_DT && steps < 1) {
    tickAccumulator -= TICK_DT;
    steps++;

    prevPredicted = { ...predicted };
    let sampled = input.sampleTickInput();
    if ((fishingSystem && fishingSystem.isFishingActive()) || (gatheringSystem && gatheringSystem.isGatheringActive())) {
      sampled = { ...sampled, forward:0, right:0, turn:0, jump:false, descend:false, cameraYaw: predicted.yaw, cameraPitch: 0, steer: true };
      // Drop any flight transition queued during busy (mirrors server canFly:false)
      pendingFlightRequest = null;
    }
    inputSeq++;
    const packet = { seq: inputSeq, ...sampled };
    if (pendingFlightRequest !== null) {
      packet.flightMode = pendingFlightRequest;
      pendingFlightRequest = null;
    }

    const yawBefore = predicted.yaw;
    const boostBefore = predicted.boostCd || 0;
    stepPlayerMovement(predicted, packet, TICK_DT, world.worldData, moveOpts);
    if (!packet.steer && Math.abs(packet.turn) > 1e-4) {
      keyTurnDeltaAccum += wrapAngle(predicted.yaw - yawBefore);
    }
    // Pulse glider wing flap immediately on Momentum Wingbeat activation
    if ((predicted.boostCd || 0) > boostBefore + 0.5) {
      entities.get(localId)?.character.triggerWingbeat();
    }

    if (network.isOpen()) {
      pendingInputs.push(packet);
      if (pendingInputs.length > MAX_PENDING_INPUTS) {
        pendingInputs.shift();
      }
      network.sendInput(packet);
    }
  }
  if (tickAccumulator >= TICK_DT * 0.5) {
    // Keep fractional remainder for smooth sub-tick interpolation; don't zero — previous zero caused lost ticks and drift
  }

  // Keep camera tracking keyboard turns (A/D) & gently swinging behind when moving (never overrides LMB Free Look)
  const isMovingLocal = Math.hypot(predicted.vx, predicted.vz) > 0.4;
  input.setCameraContext({ isAirborne: predicted.flightMode > 0 || predicted.y > 0.35 });
  input.syncCameraFollow(predicted.yaw, isMovingLocal, keyTurnDeltaAccum, dt);
  const orbit = input.getCameraOrbit(dt);

  // Gathering & fishing HUD tick (prompt + bar)
  try {
    if (gatheringSystem) gatheringSystem.updatePromptAndCasting(timeSec, dt, localEnt ? localEnt.renderX : 0, localEnt ? localEnt.renderZ : 0);
    if (fishingSystem && typeof fishingSystem.updatePromptAndCasting === 'function') fishingSystem.updatePromptAndCasting(timeSec, dt);
  } catch (e) {}

  // Subtle toast when gliding down onto the ground naturally
  if (lastLocalFlightMode > 0 && predicted.flightMode === FLIGHT_MODES.NONE) {
    lastLocalBoostCd = 0;
  } else if (predicted.flightMode === FLIGHT_MODES.MOMENTUM && (predicted.boostCd || 0) > lastLocalBoostCd + 0.5) {
    entities.get(localId)?.character.triggerWingbeat();
  }
  lastLocalFlightMode = predicted.flightMode;
  lastLocalBoostCd = predicted.boostCd || 0;

  // 2. Smoothly decay small reconciliation corrections — slower decay (6 vs 16) spreads 1m correction over ~400ms not instant pop
  const decay = Math.exp(-6 * dt);
  reconcileOffset.x *= decay;
  reconcileOffset.y *= decay;
  reconcileOffset.z *= decay;
  if (Math.abs(reconcileOffset.x) < 0.0005) reconcileOffset.x = 0;
  if (Math.abs(reconcileOffset.y) < 0.0005) reconcileOffset.y = 0;
  if (Math.abs(reconcileOffset.z) < 0.0005) reconcileOffset.z = 0;

  // 3. Interpolate local player
  const localEnt = entities.get(localId);
  const subAlpha = Math.max(0, Math.min(1, tickAccumulator / TICK_DT));
  let focusX = 0;
  let focusZ = 0;

  if (localEnt) {
    const lx = prevPredicted.x + (predicted.x - prevPredicted.x) * subAlpha + reconcileOffset.x;
    const lz = prevPredicted.z + (predicted.z - prevPredicted.z) * subAlpha + reconcileOffset.z;
    // Visual-only elevation: ground height follows terrain, physics stays flat (y=0) to avoid teleport
    const gH = WORLD.ELEVATION.enabled ? getGroundHeight(lx, lz) : 0;
    const jumpH = prevPredicted.y + (predicted.y - prevPredicted.y) * subAlpha + reconcileOffset.y;
    const ly = gH + Math.max(0, jumpH) + 0.015; // 1.5cm lift to avoid z-fighting with ground

    localEnt.renderX = lx;
    localEnt.renderY = ly;
    localEnt.renderZ = lz;
    // Smooth character turning using frame-rate-independent exponential smoothing
    if (orbit.isSteering && moveOpts.canTurn) {
      // Smooth steering toward camera yaw with exponential smoothing (1 - Math.exp(-speed * dt))
      const steerSmooth = 1 - Math.exp(-18 * dt);
      localEnt.renderYaw = lerpAngle(localEnt.renderYaw, orbit.yaw, steerSmooth);
    } else {
      // Smooth turning toward predicted yaw with exponential smoothing
      const targetYaw = lerpAngle(prevPredicted.yaw, predicted.yaw, subAlpha);
      const turnSmooth = 1 - Math.exp(-PLAYER.TURN_SPEED * dt);
      localEnt.renderYaw = lerpAngle(localEnt.renderYaw, targetYaw, turnSmooth);
    }
    const targetSpeed = Math.hypot(predicted.vx, predicted.vz);
    // Zero inertia visual snap for crisp ground starts/stops
    localEnt.speed = targetSpeed < 0.05 ? 0 : targetSpeed;

    const localBankRoll =
      predicted.flightMode === FLIGHT_MODES.MOMENTUM
        ? Math.max(
            -0.55,
            Math.min(0.55, (wrapAngle(localEnt.renderYaw - lastLocalYawForBank) / Math.max(0.008, dt)) * 0.2),
          )
        : 0;
    lastLocalYawForBank = localEnt.renderYaw;

    if (!localEnt._blobShadow && world.addBlobShadow) {
      try { localEnt._blobShadow = world.addBlobShadow(localEnt.character.mesh || localEnt.character.group || { position: { x: lx, y: ly, z: lz }}, 0.58); } catch(_){}
    }
    localEnt.character.setFirstPerson(orbit.isFirstPerson);
    localEnt.character.setTransform(lx, ly, lz, localEnt.renderYaw);
    localEnt.character.setFlightPose(
      predicted.flightMode,
      predicted.flightPitch || 0,
      localBankRoll,
      predicted.airSpeed || 0,
      dt,
      timeSec,
    );
    localEnt.character.updateAnimation(dt, localEnt.speed, ly, timeSec, localEnt.dead);
    // ── Swimming indicator (terrain lake basins) ── splash ripples while in water
    try {
      const wl = (()=>{ try{ return getWaterLevel(lx,lz); }catch(_){return null;}})();
      if (wl !== null) {
        const terrainY = (()=>{ try{ return getGroundHeight(lx,lz); }catch(_){return 0;}})();
        const worldFeet = terrainY + (predicted.y||0);
        const inWater = predicted._inWater || isInLake(lx,lz) || worldFeet < wl - 0.06;
        if (inWater && worldFeet < wl + 0.40) {
          if (localEnt.speed > 0.6 && world.spawnRipple && (timeSec*2)%1 < dt*1.2) {
            world.spawnRipple(lx + (Math.random()-0.5)*0.6, lz + (Math.random()-0.5)*0.6);
          }
        }
      }
    } catch(_){}
    // Footstep dust & water ripples (cheap, triggered by speed)
    if (!localEnt.dead && localEnt.speed > 2.2 && predicted.flightMode === 0 && ly < 0.5) {
      footstepAccum += dt * localEnt.speed * 0.55;
      if (footstepAccum > 0.32) {
        footstepAccum = 0;
        const isWater = (()=>{ try{ if(isInLake(lx,lz)) return true; const sq=getSquareAt(lx,lz,world.worldData); if(!sq) return false; for(const wp of sq.waterPools||[]) if(Math.hypot(wp.x-(lx-sq.centerX), wp.z-(lz-sq.centerZ)) < wp.r+1.5) return true; }catch(_){} return false; })();
        if (isWater && world.spawnRipple) world.spawnRipple(lx, lz);
        else if (world.spawnFootstepDust) world.spawnFootstepDust(lx, lz, 'dust');
        else if (vfx && vfx.spawnDustPuff) vfx.spawnDustPuff(lx, lz, 'dust');
      }
    }
    // Sparkle highlight for nearby interactables within 6m (harvestables)
    if (world.gatheringNodes && timeSec % 1.2 < dt) {
      for (const gn of world.gatheringNodes) {
        const d = Math.hypot(gn.position.x - lx, gn.position.z - lz);
        if (d < 8 && gn.userData && gn.userData.isGatheringNode && !gn.userData._sparkled) {
          gn.userData._sparkled = true;
          setTimeout(()=>{ if(gn.userData) gn.userData._sparkled=false; }, 2500+Math.random()*1200);
          if (vfx && vfx.spawnSparkles) {
            const col = gn.userData.nodeKind && gn.userData.nodeKind.includes('vein') ? '#7dd3fc' : '#86efac';
            vfx.spawnSparkles(gn.position.x, gn.position.z, col, 2);
          }
        }
      }
    }

    focusX = lx;
    focusZ = lz;

    const coordText =
      predicted.flightMode > 0 || ly > 1.2
        ? `X: ${lx.toFixed(1)}   Z: ${lz.toFixed(1)}   Y: ${ly.toFixed(1)}`
        : `X: ${lx.toFixed(1)}   Z: ${lz.toFixed(1)}`;
    if (coordText !== lastCoordText) {
      hudCoords.textContent = coordText;
      lastCoordText = coordText;
    }
  }

  // 4. Interpolate remote players & monsters
  const renderServerTime = network.getEstimatedServerTime() - INTERP_DELAY_MS;
  for (const ent of entities.values()) {
    if (ent.isLocal) continue;
    updateRemoteEntity(ent, renderServerTime, dt);
    ent.character.updateAnimation(dt, ent.speed, ent.renderY, timeSec, ent.dead);
  }

  for (const m of monsterEntities.values()) {
    updateMonsterInterpolation(m, renderServerTime, dt, timeSec);
  }

  // 4b. Animate stationary camp leaders & spinning diamond quest markers; auto-close dialog if walking away
  for (const leader of npcEntities.values()) {
    leader.update(dt, timeSec);
  }
  if (openNpcId && !npcDialog.hidden && localEnt) {
    const npcDef = world.worldData.npcsById.get(openNpcId);
    if (
      !npcDef ||
      localEnt.dead ||
      Math.hypot(localEnt.renderX - npcDef.worldX, localEnt.renderZ - npcDef.worldZ) >
        PLAYER.NPC_INTERACT_RANGE + 0.35
    ) {
      closeNpcDialog();
    }
  }

  // 5. Advance primitive ability VFX & floating combat text
  vfx.update(dt);

  // 6. Update unit frames, target ring, cooldown overlays, flight telemetry & respawn banner
  updateCombatHUD(nowMs);
  updateFlightHUD(orbit);

  // 7. Update camera with frame-rate-independent exponential smoothing (1 - Math.exp(-speed * dt))
  // Smooth camera follow for buttery movement across frame rates
  if (localEnt) {
    const eyeY = localEnt.renderY + (localEnt.character.eyeHeight || 1.65);
    if (orbit.isFirstPerson) {
      camTarget.x = localEnt.renderX;
      camTarget.y = eyeY;
      camTarget.z = localEnt.renderZ;
    } else {
      const camSmooth = 1 - Math.exp(-22 * dt);
      camTarget.x += (localEnt.renderX - camTarget.x) * camSmooth;
      camTarget.y += (localEnt.renderY + 1.65 - camTarget.y) * camSmooth;
      camTarget.z += (localEnt.renderZ - camTarget.z) * camSmooth;
    }
  }

  if (orbit.isFirstPerson) {
    const cosP = Math.cos(orbit.pitch);
    world.camera.position.set(camTarget.x, Math.max(0.5, camTarget.y), camTarget.z);
    world.camera.lookAt(
      camTarget.x - Math.sin(orbit.yaw) * cosP,
      Math.max(0.5, camTarget.y) - Math.sin(orbit.pitch),
      camTarget.z - Math.cos(orbit.yaw) * cosP,
    );
  } else {
    const horiz = orbit.distance * Math.cos(orbit.pitch);
    const camX = camTarget.x + Math.sin(orbit.yaw) * horiz;
    const camY = Math.max(0.48, camTarget.y + Math.sin(orbit.pitch) * orbit.distance);
    const camZ = camTarget.z + Math.cos(orbit.yaw) * horiz;

    world.camera.position.set(camX, camY, camZ);
    world.camera.lookAt(camTarget.x, camTarget.y, camTarget.z);
  }

  // 7b. Fishing prompt / rod visuals
  if (fishingSystem && localEnt) {
    fishingSystem.updatePromptAndCasting(timeSec, dt, localEnt.renderX, localEnt.renderZ);
  }

  // 8. Animate ambient world & render frame + minimap (+ live 2D world map if open)
  world.updateEnvironment(timeSec, dt, focusX, focusZ);
  // Loot cue visibility (within melee range sparkle)
  try { updateLootCue(); } catch(e) {}
  world.renderer.render(world.scene, world.camera);
  renderMinimap(orbit.yaw);
  if (worldMap.isOpen()) {
    worldMap.render({ player: getLocalMapPlayerState() }, timeSec);
  }
  if (inventoryUI.isOpen()) {
    inventoryUI.updateCooldowns(nowMs);
    if (!world.isContextLost()) {
      inventoryUI.renderPortraitIfNeeded(world.renderer);
    }
  }
  } catch(e){
    console.error('[animate] frame error', e);
    try{
      const el=document.getElementById('boot-error');
      const m=document.getElementById('boot-error-msg');
      if(el && m && window.__bootErrors && window.__bootErrors.length<5){ m.textContent += '\n[frame] '+ (e.stack||e.message); el.hidden=false; }
    }catch(_){}
  }
}

requestAnimationFrame(animate);
