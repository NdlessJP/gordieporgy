/**
 * Live 3D Pre-Game Stage (Team Selection Lineup + Character Customization Preview)
 *
 * Uses the SINGLE shared Three.js scene, canvas, and renderer (`world`):
 * - `'team'` mode: shows all playable races standing in two rows (good karma left,
 *   bad karma right) in matching counterpart order, facing the camera above the two
 *   team cards. Built with `createCharacterMesh` using the first option in every list.
 * - `'character'` mode: shows only the single customizable hero on a low-poly stone
 *   turntable with pointer drag-to-spin and slow auto-rotation.
 * - `'hidden'` mode: hides both stages once the player enters the world.
 */

import * as THREE from 'three';
import {
  CLASS_IDS,
  DEFAULT_CLASS_ID,
  TEAM_ORDER,
  TEAMS,
  getRacesForTeam,
} from '../shared/constants.js';
import {
  animateCharacterMesh,
  createCharacterMesh,
  createNameTagSprite,
  disposeCharacterMesh,
  setCharacterEquipment,
} from './character.js';

const STAGE_X = 0;
const STAGE_Z = 1.5; // Clear center of Meadow Camp plaza
const PEDESTAL_HEIGHT = 0.2;
const INITIAL_YAW = Math.PI - 0.32; // Facing +Z (toward camera) at a heroic 3/4 angle
const AUTO_ROTATE_SPEED = 0.38; // Radians per second
const AUTO_RESUME_DELAY = 2.0; // Seconds after dragging before slow spin resumes
const DRAG_SENSITIVITY = 0.011;

/**
 * Order a team's races to match its opposing team's counterpart ordering so
 * counterparts always stand in the exact same left-to-right slot on both sides.
 */
function getAlignedTeamRaces(teamId, referenceTeamId) {
  const own = getRacesForTeam(teamId);
  if (!referenceTeamId || teamId === referenceTeamId) return own;

  const ref = getRacesForTeam(referenceTeamId);
  const byId = new Map(own.map((r) => [r.id, r]));
  const ordered = [];
  const used = new Set();

  for (const refRace of ref) {
    if (refRace.counterpart && byId.has(refRace.counterpart)) {
      ordered.push(byId.get(refRace.counterpart));
      used.add(refRace.counterpart);
    }
  }
  for (const r of own) {
    if (!used.has(r.id)) ordered.push(r);
  }
  return ordered;
}

export function createCharacterPreview(world, dragTarget, panelElement, teamLayoutRefs = {}) {
  // ---------- 1. Single-Hero Customization Turntable (`'character'` mode) ----------
  const stageGroup = new THREE.Group();
  stageGroup.position.set(STAGE_X, 0, STAGE_Z);

  const pedOuterMat = new THREE.MeshStandardMaterial({
    color: '#67717d',
    flatShading: true,
    roughness: 0.9,
  });
  const pedTopMat = new THREE.MeshStandardMaterial({
    color: '#9aa4b0',
    flatShading: true,
    roughness: 0.85,
  });
  const pedRingMat = new THREE.MeshBasicMaterial({
    color: '#f2cf78',
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const pedBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.38, PEDESTAL_HEIGHT, 10),
    pedOuterMat,
  );
  pedBase.position.y = PEDESTAL_HEIGHT * 0.5;
  pedBase.receiveShadow = true;
  pedBase.castShadow = true;
  stageGroup.add(pedBase);

  const pedTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.06, 1.12, 0.03, 10),
    pedTopMat,
  );
  pedTop.position.y = PEDESTAL_HEIGHT + 0.01;
  pedTop.receiveShadow = true;
  stageGroup.add(pedTop);

  const pedRing = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.16, 20), pedRingMat);
  pedRing.rotation.x = -Math.PI / 2;
  pedRing.position.y = PEDESTAL_HEIGHT + 0.028;
  stageGroup.add(pedRing);

  const shadowGeo = new THREE.CircleGeometry(0.64, 16);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#121c16',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = PEDESTAL_HEIGHT + 0.032;
  stageGroup.add(shadowDisc);

  const turntable = new THREE.Group();
  turntable.position.y = PEDESTAL_HEIGHT + 0.025;
  turntable.rotation.y = INITIAL_YAW;
  stageGroup.add(turntable);

  stageGroup.visible = false;
  world.scene.add(stageGroup);

  // ---------- 2. Team Selection 6-Race 3D Lineup (`'team'` mode) ----------
  const teamGroup = new THREE.Group();
  teamGroup.position.set(STAGE_X, 0, STAGE_Z);

  const firstClassId = CLASS_IDS[0] || DEFAULT_CLASS_ID;
  const primaryTeamId = TEAM_ORDER[0];
  const teamLineupEntries = []; // { teamId, mesh, tag, baseY, ringMat, shadowMat }
  const teamPadRingMats = new Map(); // teamId -> ringMat
  const teamOwnedGeos = [];
  const teamOwnedMats = [];

  const teamLists = TEAM_ORDER.map((teamId) => ({
    teamId,
    team: TEAMS[teamId],
    races: getAlignedTeamRaces(teamId, primaryTeamId),
  }));

  const maxRowCount = Math.max(1, ...teamLists.map((t) => t.races.length));
  const isLargeRoster = maxRowCount > 3;
  const FIGURE_SPACING = isLargeRoster ? 1.48 : 1.62;
  const TEAM_GAP = isLargeRoster ? 2.4 : 3.2;
  const padDepth = isLargeRoster ? 2.85 : 2.15;
  const tagScaleFactor = isLargeRoster ? 0.72 : 0.86;

  const rowWidth = (maxRowCount - 1) * FIGURE_SPACING;
  const teamCenterOffset = rowWidth * 0.5 + TEAM_GAP * 0.5 + 0.65;
  const totalLineupSpanX = teamCenterOffset * 2 + rowWidth + 2.5;

  teamLists.forEach(({ teamId, team, races }, teamIdx) => {
    const sideSign = teamIdx === 0 ? -1 : 1; // Good karma on the left (-X), bad karma on the right (+X)
    const groupCenterX = sideSign * teamCenterOffset;
    const padWidth = Math.max(2.6, (races.length - 1) * FIGURE_SPACING + 2.2);

    // Low-poly flat stone riser beneath each team's row
    const padGeo = new THREE.BoxGeometry(padWidth, PEDESTAL_HEIGHT, padDepth);
    const padMat = new THREE.MeshStandardMaterial({
      color: teamIdx === 0 ? '#6f7c8a' : '#585156',
      flatShading: true,
      roughness: 0.9,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(groupCenterX, PEDESTAL_HEIGHT * 0.5, 0);
    pad.receiveShadow = true;
    pad.castShadow = false;
    pad.userData.pickTeamId = teamId;
    teamGroup.add(pad);

    // Team-colored glowing border frame outlining the team's platform
    const trimGeo = new THREE.BoxGeometry(padWidth + 0.14, 0.055, padDepth + 0.14);
    const trimMat = new THREE.MeshBasicMaterial({
      color: team.color,
      transparent: true,
      opacity: 0.52,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(groupCenterX, PEDESTAL_HEIGHT + 0.01, 0);
    trim.userData.pickTeamId = teamId;
    teamGroup.add(trim);
    teamPadRingMats.set(teamId, trimMat);
    teamOwnedGeos.push(padGeo, trimGeo);
    teamOwnedMats.push(padMat, trimMat);

    // Place each race using `createCharacterMesh` with the FIRST option (index 0) in every list
    const thisRowW = (races.length - 1) * FIGURE_SPACING;
    races.forEach((raceSpec, rIdx) => {
      const rx = groupCenterX - thisRowW * 0.5 + rIdx * FIGURE_SPACING;
      // Subtle front/back stagger when a team has >3 races so wide wings & tags never overlap
      const rz = isLargeRoster ? (rIdx % 2 === 1 ? -0.48 : 0.34) : 0;
      const firstOptionAppearance = {
        race: raceSpec.id,
        skin: 0,
        hairStyle: 0,
        hairColor: 0,
        outfit: 0,
        build: 0,
      };
      const mesh = createCharacterMesh(firstOptionAppearance, firstClassId, { showArmor: true });
      // Avoid redundant PCFSoftShadowMap draw calls on the lineup figures;
      // each figure already has a crisp grounded contact shadow disc on its stone pad.
      mesh.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
          obj.userData.pickTeamId = teamId;
        }
      });
      const { rig } = mesh.userData;
      // Stand facing the camera (+Z) with a slight natural turn inward toward the center
      mesh.position.set(rx, PEDESTAL_HEIGHT + 0.035, rz);
      mesh.rotation.y = Math.PI - sideSign * 0.08 + (rIdx - (races.length - 1) * 0.5) * -0.04;
      teamGroup.add(mesh);

      const figShadowMat = new THREE.MeshBasicMaterial({
        color: '#101814',
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      });
      const figShadow = new THREE.Mesh(shadowGeo, figShadowMat);
      figShadow.rotation.x = -Math.PI / 2;
      figShadow.position.set(rx, PEDESTAL_HEIGHT + 0.042, rz);
      figShadow.scale.setScalar(rig.shadowScale * 0.92);
      teamGroup.add(figShadow);
      teamOwnedMats.push(figShadowMat);

      const tag = createNameTagSprite(raceSpec.name, teamId, false);
      tag.sprite.scale.multiplyScalar(tagScaleFactor);
      const tagLift = isLargeRoster && rIdx % 2 === 1 ? 0.16 : 0;
      tag.sprite.position.set(rx, PEDESTAL_HEIGHT + 0.035 + rig.headTopY + 0.42 + tagLift, rz);
      teamGroup.add(tag.sprite);

      teamLineupEntries.push({
        teamId,
        raceId: raceSpec.id,
        mesh,
        tag,
        baseX: rx,
        baseY: PEDESTAL_HEIGHT + 0.035,
        baseZ: rz,
      });
    });
  });

  teamGroup.visible = false;
  world.scene.add(teamGroup);

  // ---------- Preview State ----------
  let mode = 'hidden'; // 'team' | 'character' | 'hidden'
  let cardHoveredTeamId = null;
  let stageHoveredTeamId = null;
  let currentTeamHighlight = null;

  // Cached DOM rects so `update()` never forces synchronous layout reflow every animation frame
  let cachedOpenTop = 0;
  let cachedOpenBottom = 0;
  let cachedPanelLeft = null;
  let cachedPanelTop = null;
  let layoutMeasureRaf = 0;

  const teamRaycaster = new THREE.Raycaster();
  const teamPointerNdc = new THREE.Vector2();
  const teamPickTargets = [];
  teamGroup.traverse((obj) => {
    if (obj.isMesh && obj.userData.pickTeamId) {
      teamPickTargets.push(obj);
    }
  });

  function refreshLayout() {
    const vh = window.innerHeight || 720;
    const headerRect = teamLayoutRefs.headerEl?.getBoundingClientRect?.();
    const cardsRect = teamLayoutRefs.cardsEl?.getBoundingClientRect?.();
    cachedOpenTop = headerRect && headerRect.height > 0 ? headerRect.bottom : vh * 0.14;
    cachedOpenBottom = cardsRect && cardsRect.height > 0 ? cardsRect.top : vh * 0.56;

    const panelRect = panelElement?.getBoundingClientRect?.();
    if (panelRect && panelRect.width > 0 && panelRect.height > 0) {
      cachedPanelLeft = panelRect.left;
      cachedPanelTop = panelRect.top;
    } else {
      cachedPanelLeft = null;
      cachedPanelTop = null;
    }
  }

  function scheduleLayoutRefresh() {
    refreshLayout();
    if (typeof requestAnimationFrame === 'function') {
      if (layoutMeasureRaf && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(layoutMeasureRaf);
      }
      layoutMeasureRaf = requestAnimationFrame(() => {
        layoutMeasureRaf = 0;
        refreshLayout();
      });
    }
  }

  function pickTeamAtClientPoint(clientX, clientY) {
    const vw = window.innerWidth || 1280;
    const vh = Math.max(1, window.innerHeight || 720);
    teamPointerNdc.set((clientX / vw) * 2 - 1, -(clientY / vh) * 2 + 1);
    teamRaycaster.setFromCamera(teamPointerNdc, world.camera);
    const hits = teamRaycaster.intersectObjects(teamPickTargets, false);
    if (hits.length > 0) {
      return hits[0].object.userData.pickTeamId || null;
    }
    return null;
  }

  function getActiveHoveredTeam() {
    return cardHoveredTeamId || stageHoveredTeamId;
  }

  let currentMesh = null;
  let currentNameTag = null;
  let currentNameText = '';
  let currentTeamId = 'dawnsworn';
  let currentClassId = DEFAULT_CLASS_ID;
  let currentHeadTopY = 2.0;
  let previewPendingEquipment = null;

  // Rotation & drag-to-spin state (character screen only)
  let yaw = INITIAL_YAW;
  let angularVelocity = 0;
  let resumeAutoAt = 0;
  let activePointerId = null;
  let lastPointerX = 0;
  let lastMoveMs = 0;

  function rebuildNameTag(label, teamId) {
    if (currentNameTag) {
      stageGroup.remove(currentNameTag.sprite);
      currentNameTag.dispose();
      currentNameTag = null;
    }
    const cleanLabel = (label || '').trim() || 'Adventurer';
    currentNameText = cleanLabel;
    currentTeamId = teamId;

    currentNameTag = createNameTagSprite(cleanLabel, teamId, true);
    currentNameTag.sprite.position.set(0, PEDESTAL_HEIGHT + 0.025 + currentHeadTopY + 0.48, 0);
    stageGroup.add(currentNameTag.sprite);
  }

  function setAppearance(appearance, classId = currentClassId) {
    currentClassId = classId || DEFAULT_CLASS_ID;
    if (currentMesh) {
      turntable.remove(currentMesh);
      disposeCharacterMesh(currentMesh);
      currentMesh = null;
    }

    currentMesh = createCharacterMesh(appearance, currentClassId, { showArmor: true });
    const { rig } = currentMesh.userData;
    currentHeadTopY = rig.headTopY;
    shadowDisc.scale.setScalar(rig.shadowScale);
    pedRingMat.color.set(rig.teamColor);
    turntable.add(currentMesh);
    if (previewPendingEquipment) {
      try { setPreviewEquipment(previewPendingEquipment); } catch {}
    }

    if (rig.teamId !== currentTeamId || !currentNameTag) {
      rebuildNameTag(currentNameText, rig.teamId);
    } else {
      currentNameTag.sprite.position.y = PEDESTAL_HEIGHT + 0.025 + currentHeadTopY + 0.48;
    }
  }

  function setName(name) {
    const clean = (name || '').trim() || 'Adventurer';
    if (clean === currentNameText && currentNameTag) return;
    rebuildNameTag(clean, currentTeamId);
  }

  function setPreviewEquipment(equipment) {
    previewPendingEquipment = equipment || null;
    if (!currentMesh) return;
    setCharacterEquipment(currentMesh, equipment);
  }

  // Pointer drag handlers attached to the open 3D canvas (only active in `'character'` mode)
  const stopDrag = () => {
    if (activePointerId !== null) {
      try {
        dragTarget.releasePointerCapture(activePointerId);
      } catch {
        // Ignore if already released
      }
      activePointerId = null;
    }
    dragTarget.classList.remove('is-dragging');
  };

  let teamDownPos = null;
  let teamDownTeamId = null;

  const onPointerDown = (e) => {
    if (mode === 'team') {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      teamDownPos = { x: e.clientX, y: e.clientY };
      teamDownTeamId = pickTeamAtClientPoint(e.clientX, e.clientY);
      return;
    }
    if (mode !== 'character') return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    if (activePointerId !== null) return;

    activePointerId = e.pointerId;
    lastPointerX = e.clientX;
    lastMoveMs = performance.now();
    angularVelocity = 0;
    dragTarget.classList.add('is-dragging');
    try {
      dragTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const onPointerMove = (e) => {
    if (mode === 'team') {
      if (typeof teamLayoutRefs.onTeamHover === 'function' || typeof teamLayoutRefs.onTeamPick === 'function') {
        const hitTeam = pickTeamAtClientPoint(e.clientX, e.clientY);
        if (hitTeam !== stageHoveredTeamId) {
          stageHoveredTeamId = hitTeam;
          dragTarget.classList.toggle('is-team-hover', Boolean(hitTeam));
          teamLayoutRefs.onTeamHover?.(hitTeam);
        }
      }
      return;
    }
    if (mode !== 'character' || e.pointerId !== activePointerId) return;
    const now = performance.now();
    const dx = e.clientX - lastPointerX;
    const dtSec = Math.max(0.004, (now - lastMoveMs) / 1000);
    lastPointerX = e.clientX;
    lastMoveMs = now;

    const deltaYaw = dx * DRAG_SENSITIVITY;
    yaw += deltaYaw;
    angularVelocity = THREE.MathUtils.clamp(deltaYaw / dtSec, -8, 8);
    resumeAutoAt = now / 1000 + AUTO_RESUME_DELAY;
  };

  const onPointerUp = (e) => {
    if (mode === 'team') {
      if (teamDownPos && e.type === 'pointerup') {
        const moved = Math.hypot(e.clientX - teamDownPos.x, e.clientY - teamDownPos.y);
        const picked = teamDownTeamId || pickTeamAtClientPoint(e.clientX, e.clientY);
        if (moved < 10 && picked) {
          teamLayoutRefs.onTeamPick?.(picked);
        }
      }
      teamDownPos = null;
      teamDownTeamId = null;
      return;
    }
    if (e.pointerId !== activePointerId) return;
    const idleMs = performance.now() - lastMoveMs;
    if (idleMs > 90) angularVelocity = 0;
    resumeAutoAt = performance.now() / 1000 + AUTO_RESUME_DELAY;
    stopDrag();
  };

  const onPointerLeave = () => {
    if (stageHoveredTeamId) {
      stageHoveredTeamId = null;
      dragTarget.classList.remove('is-team-hover');
      teamLayoutRefs.onTeamHover?.(null);
    }
  };

  const onWindowResize = () => {
    if (mode !== 'hidden') {
      refreshLayout();
    }
  };

  dragTarget.addEventListener('pointerdown', onPointerDown);
  dragTarget.addEventListener('pointermove', onPointerMove);
  dragTarget.addEventListener('pointerup', onPointerUp);
  dragTarget.addEventListener('pointercancel', onPointerUp);
  dragTarget.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener?.('resize', onWindowResize);

  function setMode(nextMode) {
    mode = nextMode;
    stageGroup.visible = mode === 'character';
    teamGroup.visible = mode === 'team';
    dragTarget.classList.toggle?.('is-team-mode', mode === 'team');
    if (mode !== 'character') {
      stopDrag();
    }
    if (mode !== 'team') {
      cardHoveredTeamId = null;
      stageHoveredTeamId = null;
      teamDownPos = null;
      teamDownTeamId = null;
      dragTarget.classList.remove?.('is-team-hover');
    }
    if (mode !== 'hidden') {
      scheduleLayoutRefresh();
    }
  }

  function updateTeamStage(timeSec, dt) {
    for (const entry of teamLineupEntries) {
      animateCharacterMesh(entry.mesh, dt, 0, 0, timeSec);
    }

    const activeHover = getActiveHoveredTeam();
    for (const [teamId, trimMat] of teamPadRingMats.entries()) {
      const isHovered = activeHover === teamId;
      const isCurrent = currentTeamHighlight === teamId;
      const targetOpacity = isHovered
        ? 0.96
        : isCurrent
          ? 0.68 + Math.sin(timeSec * 2.6) * 0.1
          : activeHover
            ? 0.28
            : 0.46 + Math.sin(timeSec * 2.1) * 0.08;
      trimMat.opacity += (targetOpacity - trimMat.opacity) * (1 - Math.exp(-12 * dt));
    }

    // Pull the camera back cleanly so ALL six figures fit above the two side-by-side cards
    const vw = Math.max(200, window.innerWidth || 1280);
    const vh = Math.max(200, window.innerHeight || 720);
    const aspect = vw / vh;
    const fovRad = THREE.MathUtils.degToRad(world.camera.fov || 56);
    const tanHalfFov = Math.max(0.1, Math.tan(fovRad * 0.5));

    const distForWidth = (totalLineupSpanX * 0.56) / Math.max(0.18, tanHalfFov * aspect) + padDepth * 0.55;
    const dist = THREE.MathUtils.clamp(Math.max(11.6, distForWidth), 11.6, 72);
    const visibleH = 2 * dist * tanHalfFov;

    // Position the six figures inside the cached open vertical band between heading and cards
    const openTop = cachedOpenTop > 0 ? cachedOpenTop : vh * 0.14;
    const openBottom = cachedOpenBottom > openTop ? cachedOpenBottom : Math.max(openTop + 60, vh * 0.56);
    const bandMidPx = Math.max(vh * 0.22, Math.min(vh * 0.46, (openTop + openBottom) * 0.52));
    const targetFracY = bandMidPx / vh;
    const ndcY = 1 - 2 * targetFracY;

    const figuresMidY = 1.45;
    const lookY = figuresMidY - ndcY * (visibleH * 0.5);
    const camY = Math.max(1.5, lookY + 1.9 + (dist - 11.6) * 0.12);

    world.camera.position.set(STAGE_X, camY, STAGE_Z + dist);
    world.camera.lookAt(STAGE_X, lookY, STAGE_Z);

    world.updateEnvironment(timeSec, dt, STAGE_X, STAGE_Z);
  }

  function updateCharacterStage(timeSec, dt) {
    if (activePointerId === null) {
      if (Math.abs(angularVelocity) > 0.01) {
        yaw += angularVelocity * dt;
        angularVelocity *= Math.exp(-5.5 * dt);
      } else if (timeSec >= resumeAutoAt) {
        yaw += AUTO_ROTATE_SPEED * dt;
      }
    }

    turntable.rotation.y = yaw;
    pedRingMat.opacity = 0.36 + Math.sin(timeSec * 2.5) * 0.1;

    if (currentMesh) {
      animateCharacterMesh(currentMesh, dt, 0, 0, timeSec);
    }

    const vw = Math.max(200, window.innerWidth || 1280);
    const vh = Math.max(200, window.innerHeight || 720);
    const aspect = vw / vh;
    const fovRad = THREE.MathUtils.degToRad(world.camera.fov || 56);

    if (vw >= 820) {
      const dist = 5.95;
      const visibleH = 2 * dist * Math.tan(fovRad * 0.5);
      const visibleW = visibleH * aspect;
      const occupiedRightPx = cachedPanelLeft !== null ? Math.max(0, vw - cachedPanelLeft) : 420;
      const shiftX = (occupiedRightPx / (2 * vw)) * visibleW;

      world.camera.position.set(STAGE_X + shiftX, 2.1, STAGE_Z + dist);
      world.camera.lookAt(STAGE_X + shiftX, 1.56, STAGE_Z);
    } else {
      const dist = 6.9;
      const visibleH = 2 * dist * Math.tan(fovRad * 0.5);
      const occupiedBottomPx = cachedPanelTop !== null ? Math.max(0, vh - cachedPanelTop) : vh * 0.5;
      const shiftY = -(occupiedBottomPx / (2 * vh)) * visibleH * 0.55;

      world.camera.position.set(STAGE_X, Math.max(0.95, 2.05 + shiftY), STAGE_Z + dist);
      world.camera.lookAt(STAGE_X, Math.max(0.3, 1.52 + shiftY), STAGE_Z);
    }

    world.updateEnvironment(timeSec, dt, STAGE_X, STAGE_Z);
  }

  function update(timeSec, dt) {
    if (mode === 'team') {
      updateTeamStage(timeSec, dt);
    } else if (mode === 'character') {
      updateCharacterStage(timeSec, dt);
    }
  }

  return {
    setAppearance,
    setName,
    setMode,
    setPreviewEquipment,
    refreshLayout,
    getMode() {
      return mode;
    },
    setHoveredTeam(teamId) {
      cardHoveredTeamId = teamId || null;
    },
    setCurrentTeamHighlight(teamId) {
      currentTeamHighlight = teamId || null;
    },
    getTeamLineupOrder() {
      return teamLineupEntries.map((e) => ({ teamId: e.teamId, raceId: e.raceId }));
    },
    resetSpin() {
      yaw = INITIAL_YAW;
      angularVelocity = 0;
      resumeAutoAt = performance.now() / 1000 + AUTO_RESUME_DELAY;
    },
    // Backwards-compatible alias
    setVisible(visible) {
      setMode(visible ? 'character' : 'hidden');
    },
    update,
    dispose() {
      stopDrag();
      if (layoutMeasureRaf && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(layoutMeasureRaf);
      }
      dragTarget.removeEventListener('pointerdown', onPointerDown);
      dragTarget.removeEventListener('pointermove', onPointerMove);
      dragTarget.removeEventListener('pointerup', onPointerUp);
      dragTarget.removeEventListener('pointercancel', onPointerUp);
      dragTarget.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener?.('resize', onWindowResize);
      if (currentMesh) disposeCharacterMesh(currentMesh);
      if (currentNameTag) currentNameTag.dispose();
      for (const e of teamLineupEntries) {
        disposeCharacterMesh(e.mesh);
        e.tag.dispose();
      }
      for (const g of teamOwnedGeos) g.dispose();
      for (const m of teamOwnedMats) m.dispose();
      shadowGeo.dispose();
      pedOuterMat.dispose();
      pedTopMat.dispose();
      pedRingMat.dispose();
      shadowMat.dispose();
      world.scene.remove(stageGroup);
      world.scene.remove(teamGroup);
    },
  };
}
