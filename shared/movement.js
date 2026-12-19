/**
 * Shared Movement, Jump-Arc, Dual-Flight & Collision Math
 *
 * Pure deterministic physics executed identically on:
 * - Authoritative Node.js server (canonical state at 20 Hz)
 * - Browser client (local prediction & server reconciliation)
 *
 * Coordinate convention (Three.js right-handed, +Y up):
 * - yaw = 0 faces -Z (North)
 * - yaw = -PI/2 faces +X (East), yaw = +PI/2 faces -X (West)
 * - Forward unit vector = (-sin(yaw), 0, -cos(yaw))
 * - Right unit vector   = ( cos(yaw), 0, -sin(yaw))
 * - cameraPitch > 0 means camera sits ABOVE the player looking DOWN,
 *   so the player's 3D look elevation angle is `lookPitch = -cameraPitch`
 *   (> 0 looking UP into the sky, < 0 diving DOWN toward the ground).
 */

import { FLIGHT, FLIGHT_MODES, PLAYER, WORLD } from './constants.js';
import { clampPositionToWorld, getCollidersNear, getWorldData } from './world.js';
import { getLakeAt, getTerrainHeight, getTerrainNormal, getWaterLevel, isTerrainSteep } from './terrain.js';

export function wrapAngle(rad) {
  if (!Number.isFinite(rad)) return 0;
  let a = (rad + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

export function lerpAngle(a, b, t) {
  return a + wrapAngle(b - a) * t;
}

export function clampFlightMode(raw) {
  if (raw === FLIGHT_MODES.TRADITIONAL) return FLIGHT_MODES.TRADITIONAL;
  if (raw === FLIGHT_MODES.MOMENTUM) return FLIGHT_MODES.MOMENTUM;
  return FLIGHT_MODES.NONE;
}

export function sanitizeInput(raw) {
  const seq = Number.isInteger(raw?.seq) && raw.seq >= 0 ? raw.seq : 0;
  const rawF = Number(raw?.forward);
  const rawR = Number(raw?.right);
  const rawT = Number(raw?.turn);
  const forward = Number.isFinite(rawF) ? Math.max(-1, Math.min(1, rawF)) : 0;
  const right = Number.isFinite(rawR) ? Math.max(-1, Math.min(1, rawR)) : 0;
  const turn = Number.isFinite(rawT) ? Math.max(-1, Math.min(1, rawT)) : 0;
  const cameraYaw = wrapAngle(Number(raw?.cameraYaw) || 0);
  const rawPitch = Number(raw?.cameraPitch);
  const cameraPitch = Number.isFinite(rawPitch)
    ? Math.max(-1.45, Math.min(1.45, rawPitch))
    : 0;
  // Backward compatibility: legacy packets omitting `steer` steer toward cameraYaw.
  // The live client explicitly sends `steer: false` (Free Look / keyboard) or `steer: true` (RMB / LMB+RMB).
  const steer = raw?.steer === undefined ? true : Boolean(raw.steer);
  const jump = Boolean(raw?.jump);
  const descend = Boolean(raw?.descend);
  const flightMode =
    raw?.flightMode === undefined ? undefined : clampFlightMode(Number(raw.flightMode));
  return { seq, forward, right, turn, cameraYaw, cameraPitch, steer, jump, descend, flightMode };
}

/**
 * Reset flight fields cleanly onto the ground (or fall under normal gravity if mid-air).
 */
export function clearFlightState(state) {
  state.flightMode = FLIGHT_MODES.NONE;
  state.flightPitch = 0;
  state.airSpeed = 0;
  state.boostCd = 0;
}

/**
 * Resolve horizontal collisions against static circle obstacles and enforce
 * that the entity remains strictly inside the registered map squares.
 * When flying above `FLIGHT.COLLIDER_CLEAR_HEIGHT`, low ground obstacles are skipped
 * while square-grid outer borders remain enforced.
 */
export function resolveWorldCollisions(
  state,
  radius,
  worldOrColliders,
  prevX = state.x,
  prevZ = state.z,
) {
  const isWorldObj = worldOrColliders && Array.isArray(worldOrColliders.squares);
  const worldData = isWorldObj ? worldOrColliders : getWorldData();
  const skipGroundProps = (state.y || 0) >= FLIGHT.COLLIDER_CLEAR_HEIGHT;

  if (!skipGroundProps) {
    const colliders = isWorldObj
      ? getCollidersNear(state.x, state.z, worldData)
      : Array.isArray(worldOrColliders)
        ? worldOrColliders
        : getCollidersNear(state.x, state.z, worldData);

    if (colliders && colliders.length > 0) {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          const dx = state.x - c.x;
          const dz = state.z - c.z;
          const minDist = radius + c.r;
          const distSq = dx * dx + dz * dz;
          if (distSq < minDist * minDist) {
            if (distSq > 1e-8) {
              const dist = Math.sqrt(distSq);
              const push = minDist - dist;
              state.x += (dx / dist) * push;
              state.z += (dz / dist) * push;
            } else {
              state.x += minDist;
            }
          }
        }
      }
    }
  }

  // Slope blocking: when grounded, prevent walking up walls (>~43deg)
  try{
    if((state.y||0) < 0.5){
      const maxSlope = WORLD.ELEVATION?.maxSlope ?? 0.95;
      const nextNormal = getTerrainNormal(state.x, state.z);
      if(nextNormal.slope >= maxSlope){
        // project velocity away from uphill, slide along contour
        const dx = state.x - prevX, dz = state.z - prevZ;
        const len = Math.hypot(dx, dz);
        if(len > 1e-6){
          // block movement that goes uphill: if next higher than prev by threshold, revert X/Z
          // cheaper: just revert and slide
          const n = nextNormal;
          // normalXZ pushback
          const dot = (dx*n.x + dz*n.z);
          if(dot < 0){ // moving into slope
            const pushX = n.x * dot;
            const pushZ = n.z * dot;
            state.x -= pushX * 1.1;
            state.z -= pushZ * 1.1;
          } else {
            // still steep, revert
            state.x = prevX;
            state.z = prevZ;
          }
        } else {
          state.x = prevX; state.z = prevZ;
        }
      }
    }
  }catch(e){}
  return clampPositionToWorld(state, prevX, prevZ, radius, worldData);
}

/**
 * Compute horizontal ground velocity multiplier:
 * - Forward & pure lateral strafe: full 1.0x speed
 * - Straight backpedal: heavily reduced (0.55x)
 * - Back-diagonal shuffle: reduced (0.62x)
 */
export function getGroundDirectionalSpeedMult(forward, right) {
  if (forward < -1e-4) {
    return Math.abs(right) > 1e-4 ? PLAYER.BACKPEDAL_DIAG_MULT : PLAYER.BACKPEDAL_SPEED_MULT;
  }
  return 1.0;
}

/**
 * Advance a player's physics state by `dt` seconds using `input`:
 *
 * Ground mechanics:
 * - Zero inertia/momentum lag: starts, stops, and pivots on the exact tick keys change
 * - Free Look (`steer: false`): camera orbits without altering `state.yaw`
 * - Character Steering (`steer: true`, RMB or LMB+RMB): snaps `state.yaw` instantly to `cameraYaw`
 * - Keyboard turning (`turn`): rotates `state.yaw` slowly at `PLAYER.KEY_TURN_RATE`
 * - Strafing (`right`) moves laterally at full speed while keeping `state.yaw` facing your target
 * - Backpedaling (`forward < 0`) moves at heavily reduced speed (`0.55x` / `0.62x`)
 * - Fixed jump arcs: once airborne (`y > 0 || vy > 0`), `(vx, vz)` stays locked to takeoff
 *   trajectory (cannot steer mid-air), while `state.yaw` can still spin freely!
 *
 * Dual Flight mechanics (`options.canFly !== false`):
 * - Mode 1 (`FLIGHT_MODES.TRADITIONAL`): Weightless 3D hover flight
 * - Mode 2 (`FLIGHT_MODES.MOMENTUM`): Gravity-based dive-and-glide dynamic flight w/ Wingbeat boost
 */
export function stepPlayerMovement(state, input, dt, worldOrColliders, options = {}) {
  const canMove = options.canMove !== false;
  const canFly = options.canFly !== false && canMove;
  const speedMultiplier =
    Number.isFinite(options.speedMultiplier) ? Math.max(0, options.speedMultiplier) : 1;

  if (!Number.isFinite(state.yaw)) state.yaw = 0;
  if (!Number.isFinite(state.flightMode)) state.flightMode = FLIGHT_MODES.NONE;
  if (!Number.isFinite(state.flightPitch)) state.flightPitch = 0;
  if (!Number.isFinite(state.airSpeed)) state.airSpeed = 0;
  if (!Number.isFinite(state.boostCd)) state.boostCd = 0;

  if (state.boostCd > 0) {
    state.boostCd = Math.max(0, state.boostCd - dt);
  }

  const prevX = state.x;
  const prevZ = state.z;
  const {
    forward = 0,
    right = 0,
    turn = 0,
    cameraYaw = state.yaw,
    cameraPitch = 0,
    steer = true,
    jump = false,
    descend = false,
    flightMode: reqFlightMode,
  } = input;

  // Apply requested flight mode transitions deterministically
  if (!canFly) {
    if (state.flightMode !== FLIGHT_MODES.NONE) {
      clearFlightState(state);
    }
  } else if (reqFlightMode !== undefined && reqFlightMode !== state.flightMode) {
    if (reqFlightMode === FLIGHT_MODES.NONE) {
      clearFlightState(state);
    } else {
      const wasGround = state.flightMode === FLIGHT_MODES.NONE;
      const prevMode = state.flightMode;
      state.flightMode = reqFlightMode;
      if (wasGround && state.y < FLIGHT.TAKEOFF_ALTITUDE) {
        state.y = FLIGHT.TAKEOFF_ALTITUDE;
        state.vy = 0;
      }
      if (reqFlightMode === FLIGHT_MODES.MOMENTUM) {
        const horizNow = Math.hypot(state.vx || 0, state.vz || 0);
        state.airSpeed = Math.max(
          FLIGHT.MOMENTUM_BASE_SPEED,
          prevMode === FLIGHT_MODES.TRADITIONAL ? horizNow : FLIGHT.MOMENTUM_BASE_SPEED,
        );
        state.flightPitch = wasGround ? 0.14 : Math.max(-0.5, Math.min(0.5, state.flightPitch));
      } else {
        state.flightPitch = 0;
        state.airSpeed = 0;
      }
    }
  }

  // ---------- Yaw Facing (always allowed unless stunned/dead — INCLUDING mid-air!) ----------
  // While stunned/dead (`!canMove` and `!options.canTurn`), lock facing; when rooted on ground,
  // players can still pivot to look and cast (`options.canTurn !== false` defaults to `canMove`).
  const canTurn = options.canTurn !== undefined ? Boolean(options.canTurn) : canMove;
  if (canTurn) {
    if (steer) {
      state.yaw = wrapAngle(cameraYaw);
    } else if (Math.abs(turn) > 1e-4) {
      // Classic slower keyboard turning (+1 left CCW, -1 right CW)
      state.yaw = wrapAngle(state.yaw + turn * PLAYER.KEY_TURN_RATE * dt);
    }
  }
  // Visual smoothing for character turning handled in render layer via exponential smoothing 1 - Math.exp(-speed * dt)

  const fwdX = -Math.sin(state.yaw);
  const fwdZ = -Math.cos(state.yaw);
  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);

  // ---------- MODE 1: TRADITIONAL (HOVER) FLIGHT ----------
  if (state.flightMode === FLIGHT_MODES.TRADITIONAL) {
    const hoverSpeed = FLIGHT.TRADITIONAL_SPEED * Math.max(0.25, speedMultiplier);
    const vertSpeed = FLIGHT.TRADITIONAL_VERT_SPEED * Math.max(0.25, speedMultiplier);
    const mag = Math.hypot(forward, right);
    const normF = mag > 1e-4 ? forward / Math.max(1, mag) : 0;
    const normR = mag > 1e-4 ? right / Math.max(1, mag) : 0;

    // Look elevation angle (> 0 up toward sky, < 0 down toward ground)
    const lookPitch = Math.max(-FLIGHT.MAX_PITCH, Math.min(FLIGHT.MAX_PITCH, -cameraPitch));
    const backMult = normF < 0 ? FLIGHT.TRADITIONAL_BACK_MULT : 1.0;

    // When mouse-steering forward/back, fly smoothly along 3D camera pitch; otherwise stay level
    let horizF = normF;
    let pitchVy = 0;
    if (steer && Math.abs(normF) > 1e-4) {
      horizF = normF * Math.cos(lookPitch);
      pitchVy = normF * Math.sin(lookPitch) * hoverSpeed * backMult;
    }

    let keyVy = 0;
    if (jump) keyVy += vertSpeed;
    if (descend) keyVy -= vertSpeed;

    state.vx = (fwdX * horizF + rightX * normR) * hoverSpeed * backMult || 0;
    state.vz = (fwdZ * horizF + rightZ * normR) * hoverSpeed * backMult || 0;
    state.vy = keyVy + pitchVy || 0;

    state.x += state.vx * dt;
    state.z += state.vz * dt;
    state.y += state.vy * dt;

    // Subtle visual nose tilt when ascending/descending
    const targetVisualPitch =
      Math.abs(state.vx) + Math.abs(state.vz) > 0.5 && steer
        ? lookPitch * Math.sign(normF || 1) * 0.45
        : keyVy > 0
          ? 0.22
          : keyVy < 0
            ? -0.22
            : 0;
    state.flightPitch += (targetVisualPitch - state.flightPitch) * Math.min(1, 8 * dt);
    state.airSpeed = Math.hypot(state.vx, state.vy, state.vz);

    if (state.y >= FLIGHT.MAX_ALTITUDE) {
      state.y = FLIGHT.MAX_ALTITUDE;
      if (state.vy > 0) state.vy = 0;
    } else if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
      // Gently exit hover flight on intentional touchdown
      if (descend || pitchVy < -0.5) {
        clearFlightState(state);
      }
    }

    return resolveWorldCollisions(state, PLAYER.RADIUS, worldOrColliders, prevX, prevZ);
  }

  // ---------- MODE 2: MOMENTUM (GLIDE) FLIGHT ----------
  if (state.flightMode === FLIGHT_MODES.MOMENTUM) {
    const lookPitch = Math.max(-FLIGHT.MAX_PITCH, Math.min(FLIGHT.MAX_PITCH, -cameraPitch));

    // Allow banking gently with Q/E strafe keys while gliding (if not RMB-turning)
    if (!steer && Math.abs(right) > 1e-4) {
      state.yaw = wrapAngle(state.yaw - right * (PLAYER.KEY_TURN_RATE * 0.9) * dt);
    }

    // Pitch control: RMB steering smoothly matches camera elevation; W dives, S pulls up
    if (steer) {
      state.flightPitch +=
        (lookPitch - state.flightPitch) * (1 - Math.exp(-FLIGHT.MOMENTUM_MOUSE_PITCH_RATE * dt));
    } else if (Math.abs(forward) > 1e-4) {
      // W = nose down (dive for speed), S = nose up (pull up to climb)
      state.flightPitch -= forward * FLIGHT.MOMENTUM_PITCH_RATE * dt;
    } else if (descend) {
      state.flightPitch -= FLIGHT.MOMENTUM_PITCH_RATE * 0.85 * dt;
    }

    // Wingbeat boost (Space): upward lift + speed surge on brisk 2.5s cooldown
    let boostLift = 0;
    if (jump && state.boostCd <= 0) {
      state.boostCd = FLIGHT.MOMENTUM_BOOST_COOLDOWN;
      state.airSpeed = Math.min(
        FLIGHT.MOMENTUM_MAX_SPEED,
        Math.max(state.airSpeed, FLIGHT.MOMENTUM_BASE_SPEED) + FLIGHT.MOMENTUM_BOOST_SPEED,
      );
      state.flightPitch = Math.min(FLIGHT.MAX_PITCH, Math.max(state.flightPitch + 0.24, 0.28));
      boostLift = FLIGHT.MOMENTUM_BOOST_LIFT;
    }

    state.flightPitch = Math.max(-FLIGHT.MAX_PITCH, Math.min(FLIGHT.MAX_PITCH, state.flightPitch));

    // Dynamic energy exchange: diving converts altitude -> airspeed; climbing trades airspeed -> height
    const sinP = Math.sin(state.flightPitch);
    const cosP = Math.cos(state.flightPitch);
    state.airSpeed += -sinP * FLIGHT.MOMENTUM_GRAVITY_ACCEL * dt;

    // Gentle aerodynamic drag above cruise; slight bleed when flying totally flat
    if (state.airSpeed > FLIGHT.MOMENTUM_CRUISE_SPEED) {
      state.airSpeed -= (state.airSpeed - FLIGHT.MOMENTUM_CRUISE_SPEED) * FLIGHT.MOMENTUM_DRAG * dt;
    } else if (Math.abs(sinP) < 0.08 && state.airSpeed > FLIGHT.MOMENTUM_STALL_SPEED) {
      state.airSpeed -= 0.45 * dt;
    }

    state.airSpeed = Math.max(
      FLIGHT.MOMENTUM_MIN_SPEED,
      Math.min(FLIGHT.MOMENTUM_MAX_SPEED, state.airSpeed),
    );

    // Stall physics: if player pulls nose up too long and loses speed, nose dips naturally
    let stallSink = 0;
    if (state.airSpeed < FLIGHT.MOMENTUM_STALL_SPEED) {
      const stallFrac =
        (FLIGHT.MOMENTUM_STALL_SPEED - state.airSpeed) /
        Math.max(0.1, FLIGHT.MOMENTUM_STALL_SPEED - FLIGHT.MOMENTUM_MIN_SPEED);
      if (state.flightPitch > -0.35) {
        state.flightPitch -= (0.65 + stallFrac * 1.1) * dt;
      }
      stallSink = 2.6 + stallFrac * 5.2;
    }

    const glideFwdX = -Math.sin(state.yaw);
    const glideFwdZ = -Math.cos(state.yaw);
    const effSpeed = state.airSpeed * Math.max(0.35, speedMultiplier);

    state.vx = glideFwdX * cosP * effSpeed;
    state.vz = glideFwdZ * cosP * effSpeed;
    state.vy = sinP * effSpeed - stallSink + boostLift;

    state.x += state.vx * dt;
    state.z += state.vz * dt;
    state.y += state.vy * dt;

    if (state.y >= FLIGHT.MAX_ALTITUDE) {
      state.y = FLIGHT.MAX_ALTITUDE;
      if (state.vy > 0) state.vy = 0;
      if (state.flightPitch > 0) state.flightPitch = 0;
    } else if (state.y <= 0) {
      // Touch down cleanly back to ground movement
      state.y = 0;
      state.vy = 0;
      state.vx = 0;
      state.vz = 0;
      clearFlightState(state);
    }

    return resolveWorldCollisions(state, PLAYER.RADIUS, worldOrColliders, prevX, prevZ);
  }

  // ---------- WATER / SWIMMING (shallow lakes — wade + swim) ----------
  let inWater = false;
  let waterY = null;
  try {
    const lake = getLakeAt(state.x, state.z);
    if (lake) {
      waterY = getWaterLevel(state.x, state.z);
      if (waterY !== null) {
        const terrainY = getTerrainHeight(state.x, state.z);
        const worldFeet = terrainY + (state.y || 0);
        if (worldFeet < waterY - 0.10) inWater = true;
        else if (lake && worldFeet < waterY + 0.35) inWater = true;
      }
    }
  } catch(e){}
  // Flag for client to render swimming overlay
  state._inWater = inWater;
  state._waterY = waterY;

  // While swimming: buoyancy + drag
  if (inWater && waterY !== null) {
    let terrainY2 = 0;
    try { terrainY2 = getTerrainHeight(state.x, state.z); } catch(_){}
    const worldFeet2 = terrainY2 + (state.y || 0);
    if (worldFeet2 <= waterY + 0.45) {
      const targetWorldY = waterY - 0.42;
      const targetJumpY = targetWorldY - terrainY2;
      if ((state.y||0) < targetJumpY) state.vy += 7.0 * dt;
      else state.vy -= 3.0 * dt;
      state.vy *= Math.max(0, 1 - dt * 2.5);
      let swimMult = 0.52;
      const depthBelow = waterY - worldFeet2;
      if (depthBelow < 0.65) swimMult = 0.72;
      if (canMove && speedMultiplier > 0) {
        const mag = Math.hypot(forward, right);
        const normF = mag > 1e-4 ? forward / Math.max(1, mag) : 0;
        const normR = mag > 1e-4 ? right / Math.max(1, mag) : 0;
        const dirX = fwdX * normF + rightX * normR;
        const dirZ = fwdZ * normF + rightZ * normR;
        const dirMult = getGroundDirectionalSpeedMult(forward, right);
        state.vx = dirX * PLAYER.SPEED * swimMult * dirMult * Math.max(0.2, speedMultiplier) || 0;
        state.vz = dirZ * PLAYER.SPEED * swimMult * dirMult * Math.max(0.2, speedMultiplier) || 0;
      } else {
        state.vx *= 0.86; state.vz *= 0.86;
      }
      state.x += state.vx * dt;
      state.z += state.vz * dt;
      state.y += state.vy * dt;
      if (state.y > waterY + 0.12) { state.y = waterY + 0.12; state.vy = Math.min(0, state.vy); }
      if (state.y < -8) state.y = -8;
      return resolveWorldCollisions(state, PLAYER.RADIUS, worldOrColliders, prevX, prevZ);
    }
  }

  // ---------- GROUND MOVEMENT & FIXED JUMP ARCS ----------
  const grounded = state.y <= 0.0001 && state.vy <= 0;

  if (grounded) {
    if (canMove && speedMultiplier > 0) {
      const mag = Math.hypot(forward, right);
      const normF = mag > 1e-4 ? forward / Math.max(1, mag) : 0;
      const normR = mag > 1e-4 ? right / Math.max(1, mag) : 0;

      const dirX = fwdX * normF + rightX * normR;
      const dirZ = fwdZ * normF + rightZ * normR;
      const dirMult = getGroundDirectionalSpeedMult(forward, right);
      const speed = PLAYER.SPEED * speedMultiplier * dirMult;

      // Instant zero-inertia start, stop, and direction changes
      state.vx = dirX * speed || 0;
      state.vz = dirZ * speed || 0;
    } else {
      state.vx = 0;
      state.vz = 0;
    }

    // Trigger jump after setting takeoff horizontal velocity so the arc locks cleanly
    if (canMove && jump) {
      state.vy = PLAYER.JUMP_SPEED;
    }
  } else if (!canMove) {
    // Hard CC (stun/root/death) halts horizontal drift mid-air while gravity finishes descent
    state.vx = 0;
    state.vz = 0;
  }
  // NOTE: While airborne (`!grounded && canMove`), `state.vx` and `state.vz` stay LOCKED
  // to the takeoff vector — jump trajectory cannot be steered mid-air, even while spinning `state.yaw`!

  state.x += state.vx * dt;
  state.z += state.vz * dt;

  if (state.y > 0 || state.vy > 0) {
    state.vy -= PLAYER.GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
    }
  }

  return resolveWorldCollisions(state, PLAYER.RADIUS, worldOrColliders, prevX, prevZ);
}

/**
 * True when an attacker at (ax, az) stands inside a target's rear arc
 * centered directly behind `targetYaw`.
 * Since yaw = 0 faces -Z (forward = (-sin(yaw), -cos(yaw))),
 * backward unit vector = (+sin(yaw), +cos(yaw)).
 * Default `rearCos = 0.5` is a 120-degree cone (±60 deg behind target).
 */
export function isBehindTarget(ax, az, tx, tz, targetYaw, rearCos = 0.5) {
  const dx = ax - tx;
  const dz = az - tz;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.15 || !Number.isFinite(targetYaw)) return false;
  const backX = Math.sin(targetYaw);
  const backZ = Math.cos(targetYaw);
  const dot = (dx * backX + dz * backZ) / dist;
  return dot >= rearCos;
}
