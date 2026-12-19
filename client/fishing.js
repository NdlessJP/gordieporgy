/**
 * Fishing System — Client Side (Step 1)
 *
 * - Detects nearest fishing_spot within 3u using worldData
 * - Handles F (start_fishing) press: starts waiting, cancels if already fishing
 * - Shows faint-blue ring pulsing (scene.js), waiting text, rod/line/float
 * - Receives server bite event with fishId/difficulty/weight, auto-starts minigame
 * - Minigame overlay: 250×400 centered, bar 200×350 dark bg water-blue border,
 *   fish icon tier-colored, lure zone 50-80px green momentum tap click/Space,
 *   progress meter left edge 40/s fill inside /25 drain outside, glow/wiggle etc.
 * - Blocks move/abilities/windows while fishing/waiting (queried by main.js)
 * - Broadcast fishing rod for remote players (others see rod)
 */
import * as THREE from 'three';
import { FISHING, getItemSpec, getItemQualitySpec, MSG } from '../shared/constants.js';
import { getWorldData } from '../shared/world.js';

export function createFishingSystem(opts) {
  const { sceneCtx, camera, world, network, input, showToast, showCombatError, getLocalEntity, entities } = opts;
  const worldData = getWorldData();

  function getEntityPos(ent) {
    if (!ent) return null;
    const x = ent.renderX ?? ent.x ?? ent.state?.x ?? 0;
    const z = ent.renderZ ?? ent.z ?? ent.state?.z ?? 0;
    return { x, z };
  }

  // --- Spot registry from scenery ---
  const fishingSpots = [];
  for (const sq of worldData.squares) {
    for (const item of sq.items) {
      if (item.kind === 'fishing_spot') {
        const worldX = sq.centerX + item.x;
        const worldZ = sq.centerZ + item.z;
        const id = `${sq.id}_spot_${fishingSpots.length}`;
        fishingSpots.push({
          id,
          squareId: sq.id,
          localX: item.x,
          localZ: item.z,
          worldX,
          worldZ,
          // original item for reference
          item,
        });
        // Assign id back to spot for server correlation (server uses same generation)
        item._fishingSpotId = id;
      }
    }
  }
  // Re-assign stable ids based on sorted order to match server
  fishingSpots.sort((a,b)=> a.id.localeCompare(b.id));
  // Actually server will generate spots similarly; ensure deterministic ids
  // Overwrite ids to be deterministic by squareId + local coords
  for (const sp of fishingSpots) {
    sp.id = `${sp.squareId}:${sp.localX},${sp.localZ}`;
  }

  // --- State ---
  let localFishing = null; // { state:'waiting'|'bite'|'minigame', spotId, startAt, fishId, fishName, quality, difficulty, weight, value, lureSize }
  let promptVisible = false;
  let waitingEl = null;
  let promptEl = null;
  let overlay = null;
  let barEl = null;
  let fishEl = null;
  let lureEl = null;
  let progressFillEl = null;
  let progressLabelEl = null;
  let headerEl = null;

  // Minigame runtime
  let mgActive = false;
  let mgFishY = 175;
  let mgFishTargetY = 175;
  let mgFishSpeed = 120;
  let mgNextTargetIn = 1.0;
  let mgLureY = 135; // top of lure zone
  let mgLureVy = 0;
  let mgProgress = 50; // start halfway? spec says 0? but we start at 0? For testing, start at 50% to allow quicker test
  let mgLastTime = 0;
  let mgRaf = null;
  let mgFishDifficulty = 1;
  let mgBarHeight = 350;
  let mgLureHeight = 80;
  let mgResultSent = false;

  // Rod visuals per playerId
  const fishingRods = new Map(); // playerId -> { group, float, line, ripple1, ripple2, biteDipUntil, spotId }

  // --- DOM setup ---
  function ensureDom() {
    if (waitingEl) return;
    // Waiting / bite text centered near bottom
    waitingEl = document.createElement('div');
    waitingEl.id = 'fishing-waiting';
    waitingEl.style.cssText = 'position:fixed;left:50%;bottom:18%;transform:translateX(-50%);background:rgba(15,23,33,0.88);border:1px solid #60a5fa;color:#e0f2fe;padding:8px 14px;border-radius:8px;font-weight:700;font-size:13px;letter-spacing:0.02em;display:none;z-index:40;pointer-events:none;';
    waitingEl.textContent = 'Waiting for a bite... (F to stop)';
    document.body.appendChild(waitingEl);

    promptEl = document.createElement('div');
    promptEl.id = 'fishing-prompt';
    promptEl.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);background:rgba(15,23,33,0.78);border:1px solid rgba(96,165,250,0.5);color:#bfdbfe;padding:6px 10px;border-radius:6px;font-weight:600;font-size:12px;display:none;z-index:39;pointer-events:none;';
    promptEl.textContent = 'Press [F] to Start Fishing';
    document.body.appendChild(promptEl);

    // Minigame overlay 250x400 centered
    overlay = document.createElement('div');
    overlay.id = 'fishing-overlay';
    overlay.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:250px;height:400px;background:rgba(8,14,22,0.92);border:2px solid #3b82f6;border-radius:12px;display:none;flex-direction:column;align-items:center;padding:10px;z-index:50;box-shadow:0 20px 50px rgba(0,0,0,0.5);';
    overlay.innerHTML = `
      <div id="fishing-header" style="font-weight:800;font-size:13px;color:#f1f5f9;text-align:center;margin-bottom:6px;min-height:18px;">Fish</div>
      <div style="display:flex;align-items:flex-start;gap:6px;">
        <div style="display:flex;flex-direction:column;align-items:center;">
          <div id="fishing-progress-label" style="font-size:9px;font-weight:700;color:#4ade80;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:4px;">Catch progress</div>
          <div style="width:14px;height:350px;background:rgba(15,23,33,1);border:1px solid rgba(59,130,246,0.5);border-radius:7px;position:relative;overflow:hidden;">
            <div id="fishing-progress-fill" style="position:absolute;bottom:0;left:0;right:0;height:50%;background:linear-gradient(180deg,#22c55e,#16a34a);border-radius:6px;transition:none;"></div>
          </div>
        </div>
        <div id="fishing-bar" style="width:200px;height:350px;background:rgba(15,23,33,0.96);border:2px solid #3b82f6;border-radius:10px;position:relative;overflow:hidden;box-shadow:inset 0 2px 8px rgba(0,0,0,0.4);">
          <div id="fishing-lure" style="position:absolute;left:0;right:0;height:80px;background:rgba(34,197,94,0.55);border-top:2px solid #22c55e;border-bottom:2px solid #22c55e;border-left:2px solid #4ade80;border-right:2px solid #4ade80;box-shadow:0 0 10px rgba(34,197,94,0.4);border-radius:6px;pointer-events:none;"></div>
          <div id="fishing-fish" style="position:absolute;left:50%;width:34px;height:18px;background:#9ca3af;border-radius:50% 50% 40% 40%;transform:translate(-50%,-50%);box-shadow:0 1px 4px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:10px;">🐟</div>
        </div>
      </div>
      <div style="margin-top:6px;font-size:10px;color:#94a3b8;">Click / Space to move lure</div>
    `;
    document.body.appendChild(overlay);
    barEl = overlay.querySelector('#fishing-bar');
    fishEl = overlay.querySelector('#fishing-fish');
    lureEl = overlay.querySelector('#fishing-lure');
    progressFillEl = overlay.querySelector('#fishing-progress-fill');
    progressLabelEl = overlay.querySelector('#fishing-progress-label');
    headerEl = overlay.querySelector('#fishing-header');

    // Click to boost lure
    barEl.addEventListener('click', () => {
      if (mgActive) {
        mgLureVy = -420;
      }
    });
    // Also Space handled via input polling; global key handled in tick
  }
  ensureDom();

  function getNearestSpot(x, z) {
    let best = null;
    let bestDist = FISHING.INTERACT_RANGE + 0.001;
    for (const sp of fishingSpots) {
      const d = Math.hypot(sp.worldX - x, sp.worldZ - z);
      if (d < bestDist) {
        bestDist = d;
        best = sp;
      }
    }
    return best;
  }
  function isSpotHotspot(spot) {
    if (!spot) return false;
    const hotspots = (sceneCtx && (sceneCtx.bubbleHotspots || sceneCtx.buildCtx?.bubbleHotspots)) || (world && world.bubbleHotspots) || [];
    if (!hotspots.length) return false;
    for (const hs of hotspots) {
      const hx = hs.worldX ?? hs.group?.position.x;
      const hz = hs.worldZ ?? hs.group?.position.z;
      if (hs.worldX !== undefined && Math.hypot(spot.worldX - hs.worldX, spot.worldZ - hs.worldZ) < 7.5) return true;
      // fallback: check lake proximity — if spot within 8 of any lake that has hotspot, treat as hotspot if hotspot is near spot's lake
      if (hs.lakeWorldX !== undefined && Math.hypot(spot.worldX - hs.lakeWorldX, spot.worldZ - hs.lakeWorldZ) < (hs.radius||10)+6) return false;
    }
    return false;
  }
  // also check player is physically near bubbling water (more generous)
  function isNearBubbleWater(x,z){
    const hotspots = (sceneCtx && (sceneCtx.bubbleHotspots || sceneCtx.buildCtx?.bubbleHotspots)) || (world && world.bubbleHotspots) || [];
    for(const hs of hotspots){
      if(hs.worldX!==undefined && Math.hypot(x - hs.worldX, z - hs.worldZ) < 3.2) return true;
    }
    return false;
  }

  function isFishingActive() {
    return Boolean(localFishing && (localFishing.state === 'waiting' || localFishing.state === 'bite' || localFishing.state === 'minigame'));
  }

  function isMinigameActive() {
    return Boolean(localFishing && localFishing.state === 'minigame' && mgActive);
  }

  function showWaiting(text) {
    waitingEl.textContent = text;
    waitingEl.style.display = 'block';
  }
  function hideWaiting() {
    waitingEl.style.display = 'none';
  }
  function showPrompt(keyLabel, isHotspot=false) {
    const label = keyLabel || 'F';
    if(isHotspot){
      promptEl.innerHTML = `Press [<span style="color:#fde68a">${label}</span>] to Fish <span style="color:#7dd3fc">〰 Bubbling Hotspot!</span>`;
      promptEl.style.borderColor = 'rgba(125,211,252,0.85)';
      promptEl.style.boxShadow = '0 0 10px rgba(56,189,248,0.35)';
    } else {
      promptEl.innerHTML = `Press [<span style="color:#fde68a">${label}</span>] to Start Fishing`;
      promptEl.style.borderColor = 'rgba(96,165,250,0.5)';
      promptEl.style.boxShadow = 'none';
    }
    promptEl.style.display = 'block';
    promptVisible = true;
  }
  function hidePrompt() {
    promptEl.style.display = 'none';
    promptVisible = false;
  }

  function setOverlayVisible(v) {
    overlay.style.display = v ? 'flex' : 'none';
  }

  // --- Rod / float visuals ---
  function createFishingVisuals(playerId, spotWorldX, spotWorldZ) {
    const group = new THREE.Group();
    group.name = `fishing:${playerId}`;

    // Thin brown rod cylinder (held by player)
    const rodGeo = new THREE.CylinderGeometry(0.025, 0.032, 1.45, 6);
    const matRod = new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.85 });
    const rod = new THREE.Mesh(rodGeo, matRod);
    rod.position.set(0, 0.85, 0);
    rod.rotation.z = Math.PI / 3.2;
    rod.rotation.x = 0.2;
    group.add(rod);

    // White line as THREE.Line from rod tip to float
    const lineMat = new THREE.LineBasicMaterial({ color: '#f1f5f9', transparent: true, opacity: 0.92 });
    const lineGeo = new THREE.BufferGeometry();
    const linePos = new Float32Array(6);
    // start near rod tip, end at float (will update per frame if needed)
    linePos[0]=0.45; linePos[1]=1.15; linePos[2]=0;
    linePos[3]=0; linePos[4]=0.15; linePos[5]=0;
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    const line = new THREE.Line(lineGeo, lineMat);
    group.add(line);

    // Blue sphere float bobbing at water
    const floatMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.4 });
    const floatMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), floatMat);
    floatMesh.position.set(0, 0.15, 0);
    floatMesh.castShadow = true;
    group.add(floatMesh);

    // Ripple rings at water (two concentric)
    const rippleMat1 = new THREE.MeshBasicMaterial({ color:'#7dd3fc', transparent:true, opacity:0.45, side:THREE.DoubleSide, depthWrite:false });
    const ripple1 = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.40, 16), rippleMat1);
    ripple1.rotation.x = -Math.PI/2;
    ripple1.position.set(0, 0.02, 0);
    ripple1.visible = false;
    group.add(ripple1);
    const rippleMat2 = new THREE.MeshBasicMaterial({ color:'#7dd3fc', transparent:true, opacity:0.35, side:THREE.DoubleSide, depthWrite:false });
    const ripple2 = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.66, 16), rippleMat2);
    ripple2.rotation.x = -Math.PI/2;
    ripple2.position.set(0, 0.021, 0);
    ripple2.visible = false;
    group.add(ripple2);

    group.userData = { rod, line, floatMesh, ripple1, ripple2, spotWorldX, spotWorldZ, biteDipUntil:0, playerId };
    return group;
  }

  function ensureFishingVisual(playerId, spotId) {
    if (fishingRods.has(playerId)) return fishingRods.get(playerId);
    const spot = fishingSpots.find(s=>s.id===spotId);
    if (!spot) return null;
    const g = createFishingVisuals(playerId, spot.worldX, spot.worldZ);
    // Position float at spot, rod will follow player via per-frame update; for now place at spot
    g.position.set(spot.worldX, 0, spot.worldZ);
    if (sceneCtx && sceneCtx.vfxGroup) sceneCtx.vfxGroup.add(g);
    else if (sceneCtx && sceneCtx.scene) sceneCtx.scene.add(g);
    else if (world && world.scene) world.scene.add(g);
    fishingRods.set(playerId, { group:g, float:g.userData.floatMesh, line:g.userData.line, ripple1:g.userData.ripple1, ripple2:g.userData.ripple2, spotId, worldX:spot.worldX, worldZ:spot.worldZ, biteDipUntil:0 });
    return fishingRods.get(playerId);
  }

  function removeFishingVisual(playerId) {
    const rec = fishingRods.get(playerId);
    if (!rec) return;
    if (rec.group && rec.group.parent) rec.group.parent.remove(rec.group);
    fishingRods.delete(playerId);
  }

  function triggerBiteVisual(playerId) {
    const rec = fishingRods.get(playerId);
    if (!rec) return;
    rec.biteDipUntil = performance.now() + FISHING.BITE_DIP_MS;
    rec.ripple1.visible = true;
    rec.ripple2.visible = true;
    rec.ripple1.scale.setScalar(0.6);
    rec.ripple2.scale.setScalar(0.6);
  }

  // --- Server handlers ---
  function handleFishingState(msg) {
    if (!msg || !msg.state) return;
    if (msg.state === 'waiting') {
      localFishing = {
        state: 'waiting',
        spotId: msg.spotId,
        startAt: Date.now(),
        fishId: null,
      };
      showWaiting('Waiting for a bite... (F to stop)');
      hidePrompt();
      // Show rod for local
      if (msg.spotId) ensureFishingVisual(msg.playerId || 'local', msg.spotId);
      // Also broadcast rod for self
      if (msg.spotId) {
        const pid = msg.playerId || (getLocalEntity() ? getLocalEntity().id : 'local');
        ensureFishingVisual(pid, msg.spotId);
      }
    } else if (msg.state === 'idle') {
      // Cancelled
      const wasFishing = Boolean(localFishing);
      localFishing = null;
      hideWaiting();
      setOverlayVisible(false);
      stopMinigameLoop();
      if (msg.playerId) removeFishingVisual(msg.playerId);
      else {
        // local cancel: remove local visual
        const local = getLocalEntity();
        if (local) removeFishingVisual(local.id);
        // also try generic
        for (const [pid, rec] of fishingRods) {
          if (pid === 'local') removeFishingVisual(pid);
        }
      }
    }
  }

  function handleFishingBite(msg) {
    // Server says bite! auto-start minigame with fish data
    const { fishId, difficulty, weight, value, spotId } = msg;
    const spec = getItemSpec(fishId);
    if (!spec) return;
    const qualitySpec = getItemQualitySpec(spec.quality);
    // Bubbling hotspot bonus: easier minigame (larger lure, -1 difficulty) if fishing at hotspot
    let effDifficulty = difficulty;
    let effLure = msg.lureSize || getLureSizeForDifficulty(difficulty);
    try {
      const local = getLocalEntity(); const pos = local ? getEntityPos(local) : null;
      let hotspot = false;
      if (pos) hotspot = isNearBubbleWater(pos.x, pos.z);
      if (!hotspot && spotId) {
        const sp = fishingSpots.find(s=>s.id===spotId);
        if (sp) hotspot = isSpotHotspot(sp);
      }
      if (hotspot) {
        effDifficulty = Math.max(1, difficulty - 1);
        effLure = Math.round(effLure * 1.22);
        showToast('Bubbling Hotspot — easier catch!', '#7dd3fc');
      }
    } catch(e){}
    const lureSize = effLure;
    const difficultyAdj = effDifficulty;
    // Update local fishing to minigame
    if (!localFishing) {
      localFishing = { state:'minigame', spotId, startAt: Date.now(), fishId, fishName: spec.name, quality: spec.quality, difficulty: difficultyAdj, weight, value, lureSize };
    } else {
      localFishing.state = 'minigame';
      localFishing.fishId = fishId;
      localFishing.fishName = spec.name;
      localFishing.quality = spec.quality;
      localFishing.difficulty = difficultyAdj;
      localFishing.weight = weight;
      localFishing.value = value;
      localFishing.lureSize = lureSize;
    }
    showWaiting('Bite!');
    setTimeout(()=> { if (localFishing && localFishing.state==='minigame') hideWaiting(); }, 520);
    // Trigger bite dip + ripple
    const pid = msg.playerId || (getLocalEntity() ? getLocalEntity().id : null);
    if (pid) {
      ensureFishingVisual(pid, spotId);
      triggerBiteVisual(pid);
    }
    // Start minigame overlay (use hotspot-adjusted difficulty/lure)
    startMinigame(spec, qualitySpec, difficultyAdj ?? difficulty, lureSize, weight, value);
  }

  function handleCombatFishing(evt) {
    if (!evt || evt.kind === 'fishing_start') {
      // Remote player started fishing — show rod
      ensureFishingVisual(evt.playerId, evt.spotId);
      if (evt.playerId !== (getLocalEntity()&&getLocalEntity().id)) {
        // optionally show small indicator
      }
    } else if (evt.kind === 'fishing_stop') {
      removeFishingVisual(evt.playerId);
    } else if (evt.kind === 'fishing_bite') {
      // Optional remote bite ripple
      ensureFishingVisual(evt.playerId, evt.spotId);
      triggerBiteVisual(evt.playerId);
    } else if (evt.kind === 'fishing_caught' || evt.kind === 'fishing_relic') {
      // Show toast for relic banner
      if (evt.kind === 'fishing_relic' && evt.playerId) {
        showToast(`${evt.playerName} caught a ${evt.fishName} (Relic)!`, '#fbbf24');
      }
    }
  }

  function handleInventoryStateWithFishingEvents(events) {
    if (!Array.isArray(events)) return;
    for (const ev of events) {
      if (ev.kind === 'fishing_caught' || ev.kind === 'caught' || ev.kind === 'fish_caught') {
        // handled
      }
    }
  }

  // --- Minigame logic ---
  function startMinigame(spec, qualitySpec, difficulty, lureSize, weight, value) {
    ensureDom();
    mgActive = true;
    mgResultSent = false;
    mgFishDifficulty = difficulty;
    mgLureHeight = lureSize;
    mgProgress = 35;
    mgFishY = 175;
    mgFishTargetY = Math.random() * (mgBarHeight - 30) + 15;
    const speedCfg = FISHING.FISH_SPEED[difficulty] || FISHING.FISH_SPEED[1];
    mgFishSpeed = speedCfg.min + Math.random() * (speedCfg.max - speedCfg.min);
    mgNextTargetIn = speedCfg.intervalMin + Math.random() * (speedCfg.intervalMax - speedCfg.intervalMin);
    mgLureY = (mgBarHeight - mgLureHeight) / 2;
    mgLureVy = 0;
    mgLastTime = performance.now();
    mgStartAt = performance.now();

    headerEl.textContent = `${spec.name} · ${qualitySpec.label}`;
    headerEl.style.color = qualitySpec.color;
    lureEl.style.height = `${mgLureHeight}px`;
    fishEl.style.background = qualitySpec.color;
    fishEl.style.border = `2px solid ${qualitySpec.borderColor}`;
    lureEl.style.background = 'rgba(34,197,94,0.55)';
    lureEl.style.borderColor = '#4ade80';
    fishEl.style.transform = 'translate(-50%,-50%) scale(1)';
    fishEl.style.opacity = '1';
    progressFillEl.style.background = 'linear-gradient(180deg,#22c55e,#16a34a)';
    progressLabelEl.textContent = 'Catch progress';
    progressLabelEl.style.color = '#4ade80';
    overlay.style.borderColor = '#3b82f6';
    overlay.style.opacity = '1';
    setOverlayVisible(true);
    // Start RAF
    if (mgRaf) cancelAnimationFrame(mgRaf);
    mgRaf = requestAnimationFrame(tickMinigame);
  }

  function stopMinigameLoop() {
    mgActive = false;
    if (mgRaf) { cancelAnimationFrame(mgRaf); mgRaf=null; }
  }

  function tickMinigame(now) {
    if (!mgActive) return;
    const dt = Math.min(0.05, (now - mgLastTime)/1000);
    mgLastTime = now;

    // Fish movement: move toward target at speed, periodically pick new target
    mgNextTargetIn -= dt;
    if (mgNextTargetIn <= 0) {
      mgFishTargetY = Math.random() * (mgBarHeight - 20) + 10;
      const cfg = FISHING.FISH_SPEED[mgFishDifficulty] || FISHING.FISH_SPEED[1];
      mgFishSpeed = cfg.min + Math.random() * (cfg.max - cfg.min);
      mgNextTargetIn = cfg.intervalMin + Math.random() * (cfg.intervalMax - cfg.intervalMin);
    }
    const diff = mgFishTargetY - mgFishY;
    const dir = Math.sign(diff);
    const step = mgFishSpeed * dt;
    if (Math.abs(diff) <= step) {
      mgFishY = mgFishTargetY;
    } else {
      mgFishY += dir * step;
    }
    mgFishY = Math.max(10, Math.min(mgBarHeight - 10, mgFishY));

    // Lure physics: gravity 900 down, tap gives -420 up, clamp
    const gravity = 950;
    mgLureVy += gravity * dt;
    mgLureY += mgLureVy * dt;
    // friction
    mgLureVy *= (1 - 2.5*dt);
    if (mgLureY < 0) { mgLureY=0; mgLureVy=0; }
    if (mgLureY > mgBarHeight - mgLureHeight) { mgLureY = mgBarHeight - mgLureHeight; mgLureVy=0; }

    // Check overlap: fishY is center of fish icon (18px tall), lure covers [lureY, lureY+height]
    const fishTop = mgFishY - 9;
    const fishBottom = mgFishY + 9;
    const inside = fishBottom >= mgLureY && fishTop <= mgLureY + mgLureHeight;

    // Progress
    if (inside) {
      mgProgress += FISHING.PROGRESS_FILL_PER_SEC * dt;
      // glow/wiggle inside
      fishEl.style.boxShadow = '0 0 10px rgba(34,197,94,0.9)';
      fishEl.style.transform = `translate(-50%,-50%) scale(1.08) rotate(${Math.sin(now*0.02)*2}deg)`;
      lureEl.style.background = 'rgba(34,197,94,0.62)';
      lureEl.style.boxShadow = '0 0 12px rgba(34,197,94,0.6)';
      progressFillEl.style.background = 'linear-gradient(180deg,#22c55e,#16a34a)';
      progressLabelEl.style.color = '#4ade80';
    } else {
      mgProgress -= FISHING.PROGRESS_DRAIN_PER_SEC * dt;
      fishEl.style.boxShadow = '0 1px 4px rgba(0,0,0,0.3)';
      fishEl.style.transform = `translate(-50%,-50%) scale(0.92)`;
      lureEl.style.background = 'rgba(34,197,94,0.28)';
      lureEl.style.boxShadow = 'none';
      progressFillEl.style.background = 'linear-gradient(180deg,#ef4444,#dc2626)';
      progressLabelEl.style.color = '#f87171';
    }
    mgProgress = Math.max(0, Math.min(100, mgProgress));

    // Render positions
    fishEl.style.top = `${mgFishY}px`;
    lureEl.style.top = `${mgLureY}px`;
    progressFillEl.style.height = `${mgProgress}%`;

    // Check win/lose (guard early fail for first 1s)
    if (mgProgress >= 100 && !mgResultSent) {
      mgResultSent = true;
      onMinigameEnd(true);
      return;
    }
    if (mgProgress <= 0 && !mgResultSent) {
      if (now - mgStartAt < 900) {
        mgProgress = 0.5; // grace period to prevent instant snap
      } else {
        mgResultSent = true;
        fishEl.style.background = '#ef4444';
        overlay.style.borderColor = '#ef4444';
        overlay.style.boxShadow = '0 0 18px rgba(239,68,68,0.6)';
        onMinigameEnd(false);
        return;
      }
    }

    mgRaf = requestAnimationFrame(tickMinigame);
  }

  let mgStartAt = 0;

  function onMinigameEnd(caught) {
    stopMinigameLoop();
    // Visual feedback
    if (caught) {
      progressFillEl.style.background = 'linear-gradient(180deg,#22c55e,#16a34a)';
      progressFillEl.style.boxShadow = '0 0 12px rgba(34,197,94,0.8)';
      headerEl.textContent += ' — Caught!';
    } else {
      // red flash
      progressFillEl.style.background = '#ef4444';
      fishEl.style.transform = 'translate(-50%,-50%) scale(1.3)';
      lureEl.style.background = 'rgba(239,68,68,0.25)';
    }
    // Fade 1s + rod animations
    overlay.style.transition = 'opacity 1s ease';
    overlay.style.opacity = '0.0';
    setTimeout(()=>{
      setOverlayVisible(false);
      overlay.style.transition = '';
      overlay.style.opacity = '1';
      // Remove rod visual after catch (server will handle inventory)
      // Send result to server with elapsed time
      const elapsedMs = Date.now() - (localFishing ? localFishing.startAt : Date.now());
      const payload = { type: MSG.FISHING_RESULT, caught, elapsedMs };
      if (caught && localFishing) {
        payload.fishId = localFishing.fishId;
      }
      try { network.send(payload); } catch(e){}
      // Temporarily keep fishing state until server confirms, but clear overlay
      // Show toast locally after server reply will come via inventory_state events
      if (!caught) {
        showToast('The fish got away', '#94a3b8');
        // Clear local
        localFishing = null;
        const local = getLocalEntity();
        if (local) removeFishingVisual(local.id);
        hideWaiting();
      } else {
        // Keep waiting for server to grant fish; server will send inventory update + clear fishing
        // But we clear localFishing after server responds via FISHING_STATE idle
        // For now set to awaiting
        if (localFishing) localFishing.state = 'awaiting';
      }
    }, 1000);
    // Rod pull/drop anim: scale rod briefly
    const local = getLocalEntity();
    if (local) {
      const rec = fishingRods.get(local.id);
      if (rec && rec.group) {
        rec.group.scale.setScalar(1.08);
        setTimeout(()=>{ if(rec.group) rec.group.scale.setScalar(1); }, 260);
      }
    }
  }

  // External API: check if input should be blocked
  function shouldBlockMovement() { return isFishingActive(); }
  function shouldBlockAbilities() { return isFishingActive(); }
  function shouldBlockWindows() { return isFishingActive(); }

  // --- Interaction tick (called from main loop) ---
  function updatePromptAndCasting(timeSec, dt, localX, localZ) {
    if (isFishingActive()) {
      hidePrompt();
      // Update rod position to follow player (if local entity exists)
      const local = getLocalEntity();
      if (local) {
        const rec = fishingRods.get(local.id);
        if (rec) {
          // Keep float at spot, rod at player? For simplicity float already at spot, rod group at spot too
          // Animate bobbing float up/down slightly
          const bob = Math.sin(timeSec * 2.2) * 0.04;
          if (rec.float) rec.float.position.y = 0.15 + bob;
          // Bite dip
          if (rec.biteDipUntil && performance.now() < rec.biteDipUntil) {
            const dip = Math.sin(performance.now()*0.02)*0.12;
            rec.float.position.y = 0.06 + dip;
          }
          // Ripple scaling
          if (rec.ripple1.visible) {
            const age = (performance.now() - (rec.biteDipUntil - FISHING.BITE_DIP_MS))/ FISHING.BITE_DIP_MS;
            const s1 = 0.6 + age*0.9;
            const s2 = 0.6 + age*0.7;
            rec.ripple1.scale.setScalar(s1);
            rec.ripple2.scale.setScalar(s2);
            rec.ripple1.material.opacity = 0.45 * (1-age);
            rec.ripple2.material.opacity = 0.35 * (1-age);
            if (age>=1) { rec.ripple1.visible=false; rec.ripple2.visible=false; }
          }
        }
      }
      // Update remote rods similarly
      for (const [pid, rec] of fishingRods) {
        if (pid === (local ? local.id : null)) continue;
        const ent = entities.get(pid);
        if (!ent) continue;
        // Animate remote float bob
        const bob = Math.sin(timeSec * 2.2 + pid.charCodeAt(0))*0.04;
        if (rec.float) rec.float.position.y = 0.15 + bob;
        if (rec.biteDipUntil && performance.now() < rec.biteDipUntil) {
          rec.float.position.y = 0.06 + Math.sin(performance.now()*0.02)*0.12;
        }
        if (rec.ripple1.visible) {
          const age = (performance.now() - (rec.biteDipUntil - FISHING.BITE_DIP_MS))/FISHING.BITE_DIP_MS;
          const s1 = 0.6 + age*0.9;
          rec.ripple1.scale.setScalar(s1);
          rec.ripple1.material.opacity = 0.45*(1-age);
          if (age>=1) rec.ripple1.visible=false;
        }
      }
      return;
    }
    // Not fishing: check nearest spot prompt
    const local = getLocalEntity();
    if (!local) { hidePrompt(); return; }
    const pos = getEntityPos(local);
    if (!pos) { hidePrompt(); return; }
    const nearest = getNearestSpot(pos.x, pos.z);
    if (nearest) {
      const keyLabel = (input && input.getKeyLabel) ? input.getKeyLabel('start_fishing') : 'F';
      const hotspot = isSpotHotspot(nearest) || isNearBubbleWater(pos.x, pos.z);
      showPrompt(keyLabel, hotspot);
    } else {
      hidePrompt();
    }
  }

  // --- Input binding ---
  function bindInput() {
    if (!input) return;
    input.onActionPress('start_fishing', () => {
      // Corpse loot takes priority on F when within melee range of a sparkling corpse
      try {
        const lc = window._latestCorpses || [];
        const localEnt = getLocalEntity();
        if (localEnt && !localEnt.dead && Array.isArray(lc) && lc.length) {
          const maxD = 3.8;
          for (const c of lc) {
            if (!c || !c.hasLoot) continue;
            const d = Math.hypot(c.x - (localEnt.renderX ?? localEnt.x ?? 0), c.z - (localEnt.renderZ ?? localEnt.z ?? 0));
            if (d <= maxD) { return; }
          }
        }
      } catch(e){}
      const local = getLocalEntity();
      if (!local) return;
      if (local.dead) { showCombatError('You cannot fish while defeated.'); return; }
      if (isFishingActive()) {
        // Cancel via F
        try { network.send({ type: MSG.FISHING_CANCEL }); } catch(e){}
        localFishing = null;
        hideWaiting();
        setOverlayVisible(false);
        stopMinigameLoop();
        const pid = local.id;
        removeFishingVisual(pid);
        removeFishingVisual('local');
        showToast('Fishing cancelled');
        return;
      }
      // Try start
      const pos = getEntityPos(local);
    if (!pos) { hidePrompt(); return; }
    const nearest = getNearestSpot(pos.x, pos.z);
      if (!nearest) {
        // Not near spot, maybe still allow? Check server will validate
        showCombatError('No fishing spot nearby.');
        return;
      }
      try {
        network.send({ type: MSG.FISHING_START, spotId: nearest.id });
      } catch(e){}
    });
    // Space for lure boost during minigame (poll via keydown)
    window.addEventListener('keydown', (e)=>{
      if (e.code === 'Space' && mgActive) {
        e.preventDefault();
        mgLureVy = -480;
      }
    });
    // Also handle click via barEl already
  }
  bindInput();

  // Expose for main.js to route server messages
  return {
    fishingSpots,
    getNearestSpot,
    isFishingActive,
    isMinigameActive,
    shouldBlockMovement,
    shouldBlockAbilities,
    shouldBlockWindows,
    handleFishingState,
    handleFishingBite,
    handleCombatFishing,
    updatePromptAndCasting,
    ensureFishingVisual,
    removeFishingVisual,
    showToast,
    triggerBiteVisual,
    // For anti-cheat test: expose overlay
    _getOverlay: ()=>overlay,
    _getWaiting: ()=>waitingEl,
  };
}

function getLureSizeForDifficulty(diff) {
  if (diff <= 1) return FISHING.LURE_SIZE_EASY;
  if (diff >= 5) return FISHING.LURE_SIZE_HARD;
  return Math.round(FISHING.LURE_SIZE_EASY - (FISHING.LURE_SIZE_EASY - FISHING.LURE_SIZE_HARD) * (diff - 1) / 4);
}
