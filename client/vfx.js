/**
 * Lightweight Primitive Ability Visual Effects & Floating 3D Combat Text
 *
 * Every visual is built from simple Three.js geometry (rings, boxes, cones,
 * octahedrons) and CanvasTexture text sprites — zero external assets.
 */

import * as THREE from 'three';
import { getGroundHeight, getGroundNormal } from '../shared/world.js';

function gh(x, z) {
  try {
    const h = getGroundHeight(x, z);
    return Number.isFinite(h) ? h : 0;
  } catch (_) { return 0; }
}
function gNormal(x, z) {
  try {
    const n = getGroundNormal(x, z);
    if (n && Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z)) {
      const len = Math.hypot(n.x, n.y, n.z) || 1;
      return { x: n.x/len, y: n.y/len, z: n.z/len };
    }
  } catch (_) {}
  return null;
}
const UP_Z = new THREE.Vector3(0, 0, 1);
function alignToGround(obj, x, z) {
  const n = gNormal(x, z);
  if (!n) { obj.rotation.x = -Math.PI / 2; return; }
  const target = new THREE.Vector3(n.x, n.y, n.z);
  // RingGeo normal is +Z (XY plane); rotate +Z -> terrain normal
  obj.quaternion.setFromUnitVectors(UP_Z, target);
}
function tiltGroundGroup(group, x, z) {
  const n = gNormal(x, z);
  if (!n) return;
  const target = new THREE.Vector3(n.x, n.y, n.z);
  group.quaternion.setFromUnitVectors(UP_Z, target);
}

const RING_GEO = new THREE.RingGeometry(0.75, 1.0, 24);
const ORB_GEO = new THREE.OctahedronGeometry(0.24, 0);
const ARROW_SHAFT_GEO = new THREE.CylinderGeometry(0.035, 0.035, 1.15, 5);
const ARROW_HEAD_GEO = new THREE.ConeGeometry(0.11, 0.28, 4);
const SPARK_GEO = new THREE.OctahedronGeometry(0.16, 0);
const SLASH_GEO = new THREE.RingGeometry(1.15, 2.35, 14, 1, -Math.PI * 0.42, Math.PI * 0.84);

function makeFloatingTextSprite(text, kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');

  const isStatus = kind === 'status' || kind === 'buff' || kind === 'proc' || kind === 'interrupt';
  const isBig = kind === 'crit' || kind === 'interrupt';
  const fontSize = isBig ? 34 : isStatus ? 26 : 36;
  ctx.font = `800 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let color = '#ffe58f';
  if (kind === 'damage') color = '#ff6b6b';
  else if (kind === 'crit') color = '#ffe066';
  else if (kind === 'heal') color = '#5ee68a';
  else if (kind === 'mana') color = '#6be4ff';
  else if (kind === 'buff') color = '#8ad6ff';
  else if (kind === 'proc') color = '#fff099';
  else if (kind === 'interrupt') color = '#67e8f9';
  else if (kind === 'status') color = '#ffd166';

  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(10, 14, 20, 0.9)';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(isBig ? 2.45 : isStatus ? 2.25 : 1.95, isBig ? 0.58 : isStatus ? 0.52 : 0.46, 1);
  sprite.renderOrder = isBig ? 27 : 25;

  return { sprite, texture, material };
}

export function createVfxManager(parentGroup) {
  const active = [];

  function pushEffect(node, duration, onUpdate, disposables = []) {
    parentGroup.add(node);
    active.push({ node, elapsed: 0, duration, onUpdate, disposables });
  }

  function spawnImpactBurst(x, y, z, color) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const shards = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const m = new THREE.Mesh(SPARK_GEO, mat);
      group.add(m);
      shards.push({
        mesh: m,
        vx: Math.cos(a) * 3.2,
        vy: 1.4 + (i % 2) * 1.1,
        vz: Math.sin(a) * 3.2,
      });
    }
    pushEffect(
      group,
      0.34,
      (t, dt) => {
        for (const s of shards) {
          s.mesh.position.x += s.vx * dt;
          s.mesh.position.y += s.vy * dt;
          s.mesh.position.z += s.vz * dt;
          s.vy -= 5.5 * dt;
          s.mesh.scale.setScalar(Math.max(0.01, 1 - t));
        }
        mat.opacity = 1 - t;
      },
      [mat],
    );
  }

  function spawnFloatingText(x, z, text, kind = 'damage', baseY = 2.2) {
    const jitterX = (Math.random() - 0.5) * 0.7;
    const jitterZ = (Math.random() - 0.5) * 0.7;
    // Anchor floating text to terrain height so it doesn't hover in valleys/hover on hills.
    const baseGh = gh(x, z);
    const absBaseY = baseGh + baseY;
    const { sprite, texture, material } = makeFloatingTextSprite(text, kind);
    sprite.position.set(x + jitterX, absBaseY, z + jitterZ);

    pushEffect(
      sprite,
      0.95,
      (t) => {
        sprite.position.y = absBaseY + t * 1.45;
        material.opacity = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      },
      [texture, material],
    );
  }

  function spawnAbilityEvent(evt) {
    const vfx = evt.vfx || {};
    const color = vfx.color || '#ffe082';
    const accentColor = vfx.accentColor || null;
    const kind = vfx.kind || 'melee_slash';

    if (kind === 'melee_slash') {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const disposables = [mat];
      const arc = new THREE.Mesh(SLASH_GEO, mat);
      arc.rotation.x = -Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.position.set(evt.fromX, gh(evt.fromX, evt.fromZ) + 1.15, evt.fromZ);
      pivot.rotation.y = evt.yaw || 0;
      arc.rotation.z = Math.PI / 2;
      pivot.add(arc);
      let accentMat = null;
      if (accentColor) {
        accentMat = new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        disposables.push(accentMat);
        const arc2 = new THREE.Mesh(SLASH_GEO, accentMat);
        arc2.rotation.x = -Math.PI / 2;
        arc2.rotation.z = Math.PI / 2;
        arc2.scale.setScalar(1.22);
        arc2.position.y = -0.06;
        pivot.add(arc2);
      }
      pushEffect(
        pivot,
        0.26,
        (t) => {
          const s = 0.78 + t * 0.62;
          pivot.scale.set(s, 1, s);
          arc.rotation.z = Math.PI / 2 - (t - 0.5) * 0.9;
          mat.opacity = (1 - t) * 0.92;
          if (accentMat) accentMat.opacity = (1 - t) * 0.72;
        },
        disposables,
      );
      spawnImpactBurst(evt.toX, gh(evt.toX, evt.toZ) + 1.15, evt.toZ, accentColor || color);
    } else if (kind === 'melee_sweep') {
      // Full 360° dual-tone expanding cleave ring + spinning slash flash (Halo Sweep / Ashen Sweep)
      const radius = vfx.radius || 4.8;
      const group = new THREE.Group();
      group.position.set(evt.fromX, gh(evt.fromX, evt.fromZ) + 0.06, evt.fromZ);
      tiltGroundGroup(group, evt.fromX, evt.fromZ);

      const outerMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: accentColor || color,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(RING_GEO, outerMat);
      outerRing.position.y = 0.16;
      group.add(outerRing);

      const innerRing = new THREE.Mesh(RING_GEO, innerMat);
      innerRing.position.y = 0.86;
      group.add(innerRing);

      const bladeArcA = new THREE.Mesh(SLASH_GEO, outerMat);
      bladeArcA.position.y = 1.02;
      const bladeArcB = new THREE.Mesh(SLASH_GEO, innerMat);
      bladeArcB.rotation.z = Math.PI;
      bladeArcB.position.y = 0.96;
      const spinPivot = new THREE.Group();
      spinPivot.add(bladeArcA, bladeArcB);
      group.add(spinPivot);

      pushEffect(
        group,
        0.38,
        (t) => {
          const ease = 1 - Math.pow(1 - t, 2);
          outerRing.scale.setScalar(0.9 + ease * (radius - 0.4));
          innerRing.scale.setScalar(0.6 + ease * (radius * 0.82));
          innerRing.position.y = 0.92 - t * 0.45;
          const arcScale = 0.55 + ease * (radius / 2.25);
          spinPivot.scale.set(arcScale, 1, arcScale);
          spinPivot.rotation.y = t * Math.PI * 1.9;
          outerMat.opacity = (1 - t) * 0.9;
          innerMat.opacity = (1 - t) * 0.78;
        },
        [outerMat, innerMat],
      );
      if (Array.isArray(evt.affected) && evt.affected.length > 0) {
        for (const a of evt.affected) {
          spawnImpactBurst(a.x, gh(a.x, a.z) + 1.15, a.z, accentColor || color);
        }
      } else {
        spawnImpactBurst(evt.fromX, gh(evt.fromX, evt.fromZ) + 1.1, evt.fromZ, accentColor || color);
      }
    } else if (kind === 'projectile') {
      const group = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color });
      const isArrow = vfx.shape === 'arrow' || vfx.shape === 'heavy_arrow';
      const isShard = vfx.shape === 'shard';
      if (isArrow) {
        const scale = vfx.shape === 'heavy_arrow' ? 1.45 : 1.0;
        const shaft = new THREE.Mesh(ARROW_SHAFT_GEO, mat);
        shaft.rotation.x = Math.PI / 2;
        const head = new THREE.Mesh(ARROW_HEAD_GEO, mat);
        head.rotation.x = -Math.PI / 2;
        head.position.z = -0.68;
        group.add(shaft, head);
        group.scale.setScalar(scale);
      } else if (isShard) {
        const core = new THREE.Mesh(ORB_GEO, mat);
        core.scale.set(0.62, 0.62, 2.35);
        group.add(core);
      } else {
        const orb = new THREE.Mesh(ORB_GEO, mat);
        group.add(orb);
      }

      const start = new THREE.Vector3(evt.fromX, gh(evt.fromX, evt.fromZ) + 1.35, evt.fromZ);
      const end = new THREE.Vector3(evt.toX, gh(evt.toX, evt.toZ) + 1.2, evt.toZ);
      const dist = start.distanceTo(end);
      const speed = vfx.speed || 42;
      const dur = Math.max(0.08, Math.min(0.65, dist / speed));
      group.position.copy(start);
      // initial aim
      group.lookAt(end);
      group.rotateY(Math.PI);

      let burstDone = false;
      const startXZ = { x: evt.fromX, z: evt.fromZ };
      const endXZ = { x: evt.toX, z: evt.toZ };
      pushEffect(
        group,
        dur,
        (t) => {
          // X/Z lerp, Y follows terrain + hover so projectile hugs incline instead of cutting through hill
          const cx = startXZ.x + (endXZ.x - startXZ.x) * t;
          const cz = startXZ.z + (endXZ.z - startXZ.z) * t;
          const hover = 1.35 + (1.2 - 1.35) * t;
          group.position.set(cx, gh(cx, cz) + hover, cz);
          // Re-aim each frame for incline-correct trajectory
          const nextT = Math.min(1, t + 0.04);
          const nx = startXZ.x + (endXZ.x - startXZ.x) * nextT;
          const nz = startXZ.z + (endXZ.z - startXZ.z) * nextT;
          const nextY = gh(nx, nz) + hover;
          const look = new THREE.Vector3(nx, nextY, nz);
          group.lookAt(look);
          group.rotateY(Math.PI);
          if (!isArrow) group.rotation.z += 0.25;
          if (t >= 0.96 && !burstDone) {
            burstDone = true;
            spawnImpactBurst(end.x, end.y, end.z, color);
            if (accentColor) {
              const rMat = new THREE.MeshBasicMaterial({
                color: accentColor,
                transparent: true,
                opacity: 0.82,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              const impactRing = new THREE.Mesh(RING_GEO, rMat);
              // Ground decal at impact point, tilted to slope
              impactRing.position.set(end.x, gh(end.x, end.z) + 0.08, end.z);
              alignToGround(impactRing, end.x, end.z);
              pushEffect(
                impactRing,
                0.38,
                (rt) => {
                  impactRing.scale.setScalar(0.5 + rt * 1.9);
                  rMat.opacity = (1 - rt) * 0.82;
                },
                [rMat],
              );
            }
          }
        },
        [mat],
      );
    } else if (kind === 'shout_ring') {
      const radius = vfx.radius || 9.0;
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(RING_GEO, mat);
      ring.position.set(evt.fromX, gh(evt.fromX, evt.fromZ) + 0.08, evt.fromZ);
      alignToGround(ring, evt.fromX, evt.fromZ);
      pushEffect(
        ring,
        0.52,
        (t) => {
          const ease = 1 - Math.pow(1 - t, 2);
          const s = 0.8 + ease * radius;
          ring.scale.setScalar(s);
          ring.position.y = 0.14 + t * 0.45;
          mat.opacity = (1 - t) * 0.78;
        },
        [mat],
      );
    } else if (kind === 'dash_trail') {
      const steps = 5;
      const sx = evt.fromX;
      const sz = evt.fromZ;
      const ex = evt.endCasterX ?? evt.toX;
      const ez = evt.endCasterZ ?? evt.toZ;
      const group = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      for (let i = 0; i < steps; i++) {
        const f = i / Math.max(1, steps - 1);
        const ix = sx + (ex - sx) * f;
        const iz = sz + (ez - sz) * f;
        const r = new THREE.Mesh(RING_GEO, mat);
        r.position.set(ix, gh(ix, iz) + 0.10 + f * 0.08, iz);
        alignToGround(r, ix, iz);
        r.scale.setScalar(0.55 + f * 0.5);
        group.add(r);
      }
      pushEffect(
        group,
        0.4,
        (t) => {
          mat.opacity = (1 - t) * 0.75;
        },
        [mat],
      );
      spawnImpactBurst(evt.toX, gh(evt.toX, evt.toZ) + 1.15, evt.toZ, vfx.burstColor || color);
    } else if (kind === 'self_buff' || kind === 'heal_burst') {
      const tx = evt.toX ?? evt.fromX;
      const tz = evt.toZ ?? evt.fromZ;
      const group = new THREE.Group();
      group.position.set(tx, gh(tx, tz) + 0.08, tz);
      tiltGroundGroup(group, tx, tz);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mat2 = accentColor
        ? new THREE.MeshBasicMaterial({
            color: accentColor,
            transparent: true,
            opacity: 0.82,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        : mat;
      const r1 = new THREE.Mesh(RING_GEO, mat);
      r1.scale.setScalar(1.1);
      const r2 = new THREE.Mesh(RING_GEO, mat2);
      r2.scale.setScalar(0.8);
      r2.position.y = 0.58;
      group.add(r1, r2);
      pushEffect(
        group,
        0.6,
        (t) => {
          r1.position.y = t * 2.1;
          r2.position.y = 0.4 + t * 2.3;
          const s = 1.0 + t * 0.45;
          r1.scale.setScalar(s);
          r2.scale.setScalar(s * 0.75);
          mat.opacity = (1 - t) * 0.85;
          if (mat2 !== mat) mat2.opacity = (1 - t) * 0.82;
        },
        mat2 !== mat ? [mat, mat2] : [mat],
      );
      if (kind === 'heal_burst' || accentColor) {
        spawnImpactBurst(tx, gh(tx, tz) + 1.35, tz, accentColor || color);
      }
    } else if (kind === 'arrow_rain') {
      const radius = vfx.radius || 6.0;
      const cx = evt.toX;
      const cz = evt.toZ;
      const group = new THREE.Group();
      group.position.set(cx, gh(cx, cz), cz);

      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(RING_GEO, ringMat);
      ring.position.y = 0.06;
      ring.scale.setScalar(radius);
      group.add(ring);
      tiltGroundGroup(group, cx, cz);

      const arrowMat = new THREE.MeshBasicMaterial({ color: '#e9fcc5', transparent: true, opacity: 0.95 });
      const darts = [];
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * (radius * 0.9);
        const startY = 8 + Math.random() * 5;
        const dart = new THREE.Mesh(ARROW_SHAFT_GEO, arrowMat);
        dart.position.set(Math.cos(a) * d, startY, Math.sin(a) * d);
        dart.scale.set(0.85, 1.3, 0.85);
        group.add(dart);
        darts.push({ mesh: dart, startY, speed: 22 + Math.random() * 10 });
      }

      pushEffect(
        group,
        0.65,
        (t, dt) => {
          for (const dr of darts) {
            dr.mesh.position.y = Math.max(0.35, dr.mesh.position.y - dr.speed * dt);
          }
          ringMat.opacity = (1 - t) * 0.65;
          arrowMat.opacity = t < 0.7 ? 0.95 : (1 - (t - 0.7) / 0.3) * 0.95;
        },
        [ringMat, arrowMat],
      );
    } else if (kind === 'spell_burst') {
      // Fast arcane/void orb flying to target, then detonating into an AoE shockwave ring + pillar
      const radius = vfx.radius || 5.5;
      const start = new THREE.Vector3(evt.fromX, gh(evt.fromX, evt.fromZ) + 1.4, evt.fromZ);
      const end = new THREE.Vector3(evt.toX, gh(evt.toX, evt.toZ) + 1.1, evt.toZ);
      const dist = start.distanceTo(end);
      const travelDur = Math.max(0.08, Math.min(0.42, dist / 52));
      const boltMat = new THREE.MeshBasicMaterial({ color });
      const bolt = new THREE.Mesh(ORB_GEO, boltMat);
      bolt.scale.setScalar(1.35);
      bolt.position.copy(start);

      let detonated = false;
      const sXZ = { x: evt.fromX, z: evt.fromZ };
      const eXZ = { x: evt.toX, z: evt.toZ };
      pushEffect(
        bolt,
        travelDur,
        (t) => {
          const cx = sXZ.x + (eXZ.x - sXZ.x) * t;
          const cz = sXZ.z + (eXZ.z - sXZ.z) * t;
          const hov = 1.4 + (1.1 - 1.4) * t;
          bolt.position.set(cx, gh(cx, cz) + hov, cz);
          bolt.rotation.y += 0.35;
          bolt.rotation.x += 0.22;
          if (t >= 0.95 && !detonated) {
            detonated = true;
            const burst = new THREE.Group();
            burst.position.set(end.x, gh(end.x, end.z), end.z);

            const ringMat = new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: 0.85,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
            const outerRing = new THREE.Mesh(RING_GEO, ringMat);
            outerRing.position.y = 0.08;
            burst.add(outerRing);
            tiltGroundGroup(burst, end.x, end.z);

            const innerMat = new THREE.MeshBasicMaterial({
              color: accentColor || '#ffffff',
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
            const pillar = new THREE.Mesh(ORB_GEO, innerMat);
            pillar.position.y = 1.25;
            burst.add(pillar);

            pushEffect(
              burst,
              0.46,
              (bt) => {
                const ease = 1 - Math.pow(1 - bt, 2);
                outerRing.scale.setScalar(0.8 + ease * radius);
                ringMat.opacity = (1 - bt) * 0.82;
                pillar.scale.set(0.6 + bt * 2.4, 2.2 * (1 - bt * 0.65), 0.6 + bt * 2.4);
                innerMat.opacity = (1 - bt) * 0.65;
              },
              [ringMat, innerMat],
            );
            spawnImpactBurst(end.x, gh(end.x, end.z) + 1.15, end.z, accentColor || color);
          }
        },
        [boltMat],
      );
    }

    if (Array.isArray(evt.floatingTexts)) {
      evt.floatingTexts.forEach((ft, idx) => {
        spawnFloatingText(ft.x, ft.z, ft.text, ft.kind, 2.15 + (idx % 3) * 0.28);
      });
    }
  }

  function update(dt) {
    for (let i = active.length - 1; i >= 0; i--) {
      const item = active[i];
      item.elapsed += dt;
      const t = Math.min(1, item.elapsed / item.duration);
      item.onUpdate(t, dt);
      if (item.elapsed >= item.duration) {
        parentGroup.remove(item.node);
        for (const d of item.disposables) d.dispose();
        active.splice(i, 1);
      }
    }
  }

  return {
    spawnAbilityEvent,
    spawnFloatingText,
    spawnImpactBurst,
    update,
  };
}
