/**
 * Procedural Low-Poly Monster Meshes & Floating Health Plates
 *
 * Keyed by `tpl.shape` in `shared/constants.js` so themed mirrored variants
 * (e.g. Meadow Slime <-> Cinder Slime, Thorn Beetle <-> Slag Beetle) share
 * crisp flat-shaded Three.js primitive geometry with distinct palettes.
 *
 * Shapes:
 * - slime    : bouncy faceted blob with eyes
 * - beetle   : armored carapace crawler with front horn
 * - crawler  : wide multi-legged spiked forest/ash crab-insectoid
 * - wisp     : floating glowing octahedron with orbiting crystal shards
 * - wolf     : agile four-legged low-poly hound
 * - bear     : towering chunky broad-shouldered forest bear (elite)
 * - skeleton : bony ribcage & skull warrior with blade & round shield
 * - golem    : faceted boulder brute with glowing amber core (elite)
 */

import * as THREE from 'three';
import { WORLD } from '../shared/constants.js';
import { getGroundHeight } from '../shared/world.js';
import { MONSTER_TYPES, createRandomAppearance, getRacesForTeam, OUTFIT_COLORS } from '../shared/constants.js';
import { createCharacterMesh, animateCharacterMesh } from './character.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.88,
    metalness: opts.metalness ?? 0.04,
    ...opts,
  });
}

const EYE_RED = new THREE.MeshBasicMaterial({ color: '#ff4d4d' });
const EYE_AMBER = new THREE.MeshBasicMaterial({ color: '#ffd166' });
const EYE_DARK = new THREE.MeshBasicMaterial({ color: '#171d22' });
const STEEL_MAT = flatMat('#8f99a6', { roughness: 0.45, metalness: 0.55 });
const HITBOX_MAT = new THREE.MeshBasicMaterial({ visible: false });
const SHADOW_GEO = new THREE.CircleGeometry(0.78, 14);

function createMonsterNameplate(name, level, isElite = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 124;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(isElite ? 2.45 : 1.98, isElite ? 0.84 : 0.7, 1);
  sprite.renderOrder = 9;

  let lastDrawKey = '';

  function redraw(hp, maxHp, activeCast = null) {
    const castRatio =
      activeCast && activeCast.dur > 0
        ? Math.max(0, Math.min(1, 1 - activeCast.rem / activeCast.dur))
        : -1;
    const key = `${Math.round(hp)}/${maxHp}|${activeCast ? `${activeCast.name}:${Math.round(castRatio * 40)}` : ''}`;
    if (key === lastDrawKey) return;
    lastDrawKey = key;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.font = `${isElite ? '800 26px' : '700 23px'} Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const title = isElite ? `★ Lv.${level} ${name}` : `Lv.${level} ${name}`;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.84)';
    ctx.fillText(title, canvas.width / 2 + 1.5, 25);
    ctx.fillStyle = isElite ? '#ffe07d' : '#ffe1c6';
    ctx.fillText(title, canvas.width / 2, 23);

    const bw = isElite ? 240 : 196;
    const bh = isElite ? 20 : 17;
    const bx = (canvas.width - bw) / 2;
    const by = 48;
    ctx.fillStyle = 'rgba(12, 18, 24, 0.88)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);

    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = isElite ? '#d97706' : ratio > 0.35 ? '#e04f4f' : '#ff7b2e';
    ctx.fillRect(bx, by, bw * ratio, bh);

    ctx.strokeStyle = isElite ? 'rgba(255, 215, 102, 0.85)' : 'rgba(255, 220, 180, 0.45)';
    ctx.lineWidth = isElite ? 3 : 2;
    ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);

    // Overhead telegraphed spellcast bar when monster is casting an interruptible spell
    if (activeCast && castRatio >= 0) {
      const cy = by + bh + 12;
      const ch = 18;
      ctx.fillStyle = 'rgba(14, 18, 28, 0.94)';
      ctx.fillRect(bx - 2, cy - 2, bw + 4, ch + 4);
      ctx.fillStyle = activeCast.color || '#f59e0b';
      ctx.fillRect(bx, cy, bw * castRatio, ch);
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx - 2, cy - 2, bw + 4, ch + 4);

      ctx.font = '800 13px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillStyle = '#081018';
      ctx.fillText(`⚡ ${activeCast.name}`, canvas.width / 2 + 0.8, cy + ch / 2 + 0.8);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`⚡ ${activeCast.name}`, canvas.width / 2, cy + ch / 2);
    }

    texture.needsUpdate = true;
  }

  return {
    sprite,
    redraw,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

function buildMonsterGeometry(tpl) {
  const shape = tpl.shape || 'slime';
  const body = new THREE.Group();
  const ownedMaterials = [];
  const mainMat = flatMat(tpl.primaryColor);
  const accentMat = flatMat(tpl.accentColor);
  ownedMaterials.push(mainMat, accentMat);

  const legs = [];
  let spinner = null;
  let tagHeight = tpl.height + 0.55;

  if (shape === 'dummy') {
    // Straw training dummy: wooden post, burlap sack body, straw hat
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.85, 6), flatMat('#6b4423'));
    post.position.y = 0.92;
    post.castShadow = true;
    body.add(post);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), flatMat('#7a5333'));
    cross.position.set(0, 1.35, 0);
    cross.castShadow = true;
    body.add(cross);
    const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.75, 8), mainMat);
    sack.position.set(0, 1.25, 0);
    sack.castShadow = true;
    body.add(sack);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), flatMat('#d8c9a8'));
    head.position.set(0, 1.72, 0);
    head.scale.set(1, 0.85, 0.85);
    body.add(head);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.04), flatMat('#3a2a15'));
    face.position.set(0, 1.7, -0.24);
    body.add(face);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.2, 8), flatMat('#8a7a5a'));
    base.position.y = 0.1;
    body.add(base);
    tagHeight = 2.35;
    return { body, shape, legs, spinner, tagHeight, uniformScale: 1, ownedMaterials };
  }

  if (shape === 'slime') {
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), mainMat);
    core.scale.set(1.12, 0.78, 1.08);
    core.position.y = 0.46;
    core.castShadow = true;
    core.receiveShadow = true;
    body.add(core);

    const topPuff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), accentMat);
    topPuff.position.set(0.14, 0.78, 0.08);
    body.add(topPuff);

    const eyeMat = tpl.id === 'cinder_slime' ? EYE_AMBER : EYE_DARK;
    for (const sign of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.06), eyeMat);
      eye.position.set(sign * 0.22, 0.54, -0.62);
      body.add(eye);
    }
    tagHeight = 1.65;
  } else if (shape === 'beetle') {
    const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), mainMat);
    shell.scale.set(1.05, 0.65, 1.32);
    shell.position.set(0, 0.54, 0.08);
    shell.castShadow = true;
    body.add(shell);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 1.18), accentMat);
    ridge.position.set(0, 0.96, 0.08);
    body.add(ridge);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.42), accentMat);
    head.position.set(0, 0.44, -0.82);
    head.castShadow = true;
    body.add(head);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.54, 4), accentMat);
    horn.position.set(0, 0.62, -1.16);
    horn.rotation.x = -0.95;
    horn.castShadow = true;
    body.add(horn);

    for (const sign of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), EYE_RED);
      eye.position.set(sign * 0.18, 0.48, -1.03);
      body.add(eye);
      for (const lz of [-0.36, 0.05, 0.44]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.1), accentMat);
        leg.position.set(sign * 0.78, 0.22, lz);
        leg.rotation.z = sign * -0.55;
        body.add(leg);
      }
    }
    tagHeight = 1.8;
  } else if (shape === 'crawler') {
    // Low spiked multi-legged forest/ash crawler with twin front pincers
    const thorax = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.42, 0.88), mainMat);
    thorax.position.set(0, 0.52, -0.08);
    thorax.castShadow = true;
    body.add(thorax);

    const abdomen = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), mainMat);
    abdomen.scale.set(0.95, 0.72, 1.18);
    abdomen.position.set(0, 0.56, 0.64);
    abdomen.castShadow = true;
    body.add(abdomen);

    for (const [sx, sz] of [
      [-0.22, -0.1],
      [0.22, -0.1],
      [0, 0.58],
    ]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 4), accentMat);
      spike.position.set(sx, 0.88, sz);
      body.add(spike);
    }

    for (const sign of [-1, 1]) {
      const pincer = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.58, 4), accentMat);
      pincer.position.set(sign * 0.36, 0.46, -0.78);
      pincer.rotation.x = -Math.PI / 2;
      pincer.rotation.z = sign * 0.3;
      body.add(pincer);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.05), EYE_AMBER);
      eye.position.set(sign * 0.2, 0.62, -0.53);
      body.add(eye);

      for (const lz of [-0.36, 0.02, 0.42]) {
        const pivot = new THREE.Group();
        pivot.position.set(sign * 0.5, 0.42, lz);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.11), accentMat);
        leg.position.set(sign * 0.24, -0.18, 0);
        leg.rotation.z = sign * -0.68;
        pivot.add(leg);
        body.add(pivot);
        legs.push(pivot);
      }
    }
    tagHeight = 1.9;
  } else if (shape === 'wolf') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 1.24), mainMat);
    torso.position.set(0, 0.68, 0);
    torso.castShadow = true;
    body.add(torso);

    const ruff = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.42), accentMat);
    ruff.position.set(0, 0.74, -0.46);
    ruff.castShadow = true;
    body.add(ruff);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.44), mainMat);
    head.position.set(0, 0.88, -0.82);
    head.castShadow = true;
    body.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.32), accentMat);
    snout.position.set(0, 0.81, -1.14);
    body.add(snout);

    for (const sign of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 4), accentMat);
      ear.position.set(sign * 0.16, 1.15, -0.74);
      body.add(ear);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.04), EYE_AMBER);
      eye.position.set(sign * 0.14, 0.93, -1.04);
      body.add(eye);
    }

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.54), accentMat);
    tail.position.set(0, 0.82, 0.82);
    tail.rotation.x = 0.45;
    body.add(tail);

    const legGeo = new THREE.BoxGeometry(0.15, 0.5, 0.15);
    for (const [lx, lz] of [
      [-0.22, -0.44],
      [0.22, -0.44],
      [-0.22, 0.44],
      [0.22, 0.44],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.5, lz);
      const leg = new THREE.Mesh(legGeo, accentMat);
      leg.position.y = -0.25;
      leg.castShadow = true;
      pivot.add(leg);
      body.add(pivot);
      legs.push(pivot);
    }
    tagHeight = 1.98;
  } else if (shape === 'bear') {
    // Broad-shouldered elite forest bear
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.05, 1.95), mainMat);
    torso.position.set(0, 1.18, 0.06);
    torso.castShadow = true;
    body.add(torso);

    const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), accentMat);
    hump.scale.set(1.12, 0.85, 0.95);
    hump.position.set(0, 1.56, -0.48);
    hump.castShadow = true;
    body.add(hump);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.78), mainMat);
    head.position.set(0, 1.48, -1.2);
    head.castShadow = true;
    body.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.44), accentMat);
    snout.position.set(0, 1.32, -1.72);
    body.add(snout);

    for (const sign of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.14), accentMat);
      ear.position.set(sign * 0.34, 1.88, -1.1);
      body.add(ear);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.05), EYE_AMBER);
      eye.position.set(sign * 0.22, 1.58, -1.6);
      body.add(eye);
    }

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.26), accentMat);
    tail.position.set(0, 1.24, 1.12);
    body.add(tail);

    const legGeo = new THREE.BoxGeometry(0.38, 0.86, 0.42);
    for (const [lx, lz] of [
      [-0.48, -0.62],
      [0.48, -0.62],
      [-0.48, 0.68],
      [0.48, 0.68],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.82, lz);
      const leg = new THREE.Mesh(legGeo, accentMat);
      leg.position.y = -0.41;
      leg.castShadow = true;
      pivot.add(leg);
      body.add(pivot);
      legs.push(pivot);
    }
    tagHeight = 2.85;
  } else if (shape === 'skeleton') {
    // Low-poly ruin skeleton warrior (skull, spine/ribs, rusted armor accent, blade & shield)
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.28), mainMat);
    pelvis.position.y = 0.88;
    body.add(pelvis);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.64, 0.14), mainMat);
    spine.position.y = 1.25;
    body.add(spine);

    for (const ry of [1.14, 1.3, 1.46]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.26), mainMat);
      rib.position.y = ry;
      rib.castShadow = true;
      body.add(rib);
    }

    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.28), accentMat);
    pauldronL.position.set(-0.36, 1.52, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.36;
    body.add(pauldronL, pauldronR);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), mainMat);
    skull.position.set(0, 1.82, -0.02);
    skull.castShadow = true;
    body.add(skull);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.26), mainMat);
    jaw.position.set(0, 1.58, -0.08);
    body.add(jaw);

    for (const sign of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.04), EYE_RED);
      eye.position.set(sign * 0.11, 1.84, -0.24);
      body.add(eye);

      const legPivot = new THREE.Group();
      legPivot.position.set(sign * 0.16, 0.82, 0);
      const bone = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 0.11), mainMat);
      bone.position.y = -0.41;
      bone.castShadow = true;
      legPivot.add(bone);
      body.add(legPivot);
      legs.push(legPivot);
    }

    // Sword in right hand, round buckler on left
    const rightArm = new THREE.Group();
    rightArm.position.set(0.38, 1.48, 0);
    const rBone = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.1), mainMat);
    rBone.position.y = -0.3;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.04), STEEL_MAT);
    blade.position.set(0, -0.56, -0.38);
    blade.rotation.x = -Math.PI / 2 + 0.15;
    rightArm.add(rBone, blade);
    body.add(rightArm);
    legs.push(rightArm);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.38, 1.48, 0);
    const lBone = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.1), mainMat);
    lBone.position.y = -0.3;
    const buckler = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 6), accentMat);
    buckler.position.set(-0.1, -0.38, -0.08);
    buckler.rotation.z = Math.PI / 2;
    leftArm.add(lBone, buckler);
    body.add(leftArm);
    legs.push(leftArm);

    tagHeight = 2.48;
  } else if (shape === 'golem') {
    const glowMat = new THREE.MeshStandardMaterial({
      color: tpl.accentColor,
      emissive: tpl.accentColor,
      emissiveIntensity: 0.85,
      flatShading: true,
    });
    ownedMaterials.push(glowMat);

    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 0), mainMat);
    chest.scale.set(1.18, 1.05, 0.85);
    chest.position.y = 1.48;
    chest.castShadow = true;
    body.add(chest);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), glowMat);
    core.position.set(0, 1.48, -0.68);
    body.add(core);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.54), mainMat);
    head.position.set(0, 2.24, -0.1);
    head.castShadow = true;
    body.add(head);

    for (const sign of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), EYE_AMBER);
      eye.position.set(sign * 0.14, 2.26, -0.38);
      body.add(eye);

      const armPivot = new THREE.Group();
      armPivot.position.set(sign * 1.08, 1.82, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.18, 0.44), mainMat);
      arm.position.y = -0.52;
      arm.castShadow = true;
      armPivot.add(arm);
      body.add(armPivot);
      legs.push(armPivot);

      const legPivot = new THREE.Group();
      legPivot.position.set(sign * 0.42, 0.72, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.72, 0.44), mainMat);
      leg.position.y = -0.36;
      leg.castShadow = true;
      legPivot.add(leg);
      body.add(legPivot);
      legs.push(legPivot);
    }
    tagHeight = 3.05;
  } else if (shape === 'hare') {
    const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), mainMat);
    bodyMesh.scale.set(1.05, 0.78, 1.12); bodyMesh.position.set(0, 0.42, 0); bodyMesh.castShadow=true; body.add(bodyMesh);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), mainMat); head.position.set(0, 0.62, -0.38); head.castShadow=true; body.add(head);
    for (const sign of [-1,1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.45, 4, 8), accentMat); ear.position.set(sign*0.11, 0.92, -0.42); ear.rotation.z=sign*0.18; ear.rotation.x=0.15; ear.castShadow=true; body.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05,0.05,0.03), EYE_DARK); eye.position.set(sign*0.11,0.64,-0.61); body.add(eye);
    }
    const tail=new THREE.Mesh(new THREE.SphereGeometry(0.11,6,4), accentMat); tail.position.set(0,0.45,0.38); body.add(tail);
    const legGeo=new THREE.CapsuleGeometry(0.06,0.18,4,6);
    for (const [lx,lz] of [[-0.14,-0.12],[0.14,-0.12],[-0.14,0.14],[0.14,0.14]]) { const pivot=new THREE.Group(); pivot.position.set(lx,0.18,lz); const leg=new THREE.Mesh(legGeo, accentMat); leg.position.y=-0.08; pivot.add(leg); body.add(pivot); legs.push(pivot); }
    tagHeight=1.35;
  } else if (shape === 'stag') {
    const torso=new THREE.Mesh(new THREE.BoxGeometry(0.48,0.42,0.92), mainMat); torso.position.set(0,0.68,0); torso.castShadow=true; body.add(torso);
    const neck=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.16,0.5,6), mainMat); neck.position.set(0,1.0,-0.42); neck.rotation.x=-0.55; neck.castShadow=true; body.add(neck);
    const head=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.2,0.28), mainMat); head.position.set(0,1.32,-0.68); head.castShadow=true; body.add(head);
    const snout=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.1,0.18), accentMat); snout.position.set(0,1.28,-0.86); body.add(snout);
    for (const sign of [-1,1]) {
      const antlerStem=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.035,0.45,5), accentMat); antlerStem.position.set(sign*0.09,1.58,-0.62); antlerStem.rotation.z=sign*0.35; antlerStem.rotation.x=-0.2; body.add(antlerStem);
      const antlerFork=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.025,0.28,4), accentMat); antlerFork.position.set(sign*0.16,1.78,-0.6); antlerFork.rotation.z=sign*0.8; body.add(antlerFork);
      const eye=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.05,0.03), EYE_DARK); eye.position.set(sign*0.11,1.34,-0.78); body.add(eye);
    }
    const tail=new THREE.Mesh(new THREE.SphereGeometry(0.08,6,4), accentMat); tail.position.set(0,0.72,0.52); body.add(tail);
    const legGeo=new THREE.CylinderGeometry(0.045,0.05,0.62,5);
    for (const [lx,lz] of [[-0.14,-0.32],[0.14,-0.32],[-0.14,0.32],[0.14,0.32]]) { const pivot=new THREE.Group(); pivot.position.set(lx,0.55,lz); const leg=new THREE.Mesh(legGeo, mainMat); leg.position.y=-0.28; leg.castShadow=true; pivot.add(leg); body.add(pivot); legs.push(pivot); }
    tagHeight=2.05;
  } else if (shape === 'scout' || shape === 'brigand') {
    // ── Humanoid NPCs now use full race models (same rig as players/NPC leaders) ──
    try {
      const isBrigand = shape === 'brigand';
      // Pick a race deterministically from monster id so each group looks consistent
      const allRaces = getRacesForTeam(isBrigand ? 'duskborn' : 'dawnsworn');
      // Brigands get a gruff mix, scouts get their counterpart team
      const raceIds = allRaces.map(r=>r.id);
      const hash = [...tpl.id].reduce((a,c)=>a + c.charCodeAt(0), 0) + (tpl.level||1)*13;
      const raceId = raceIds[hash % raceIds.length] || 'human';
      const teamForOutfit = isBrigand ? 'duskborn' : 'dawnsworn';
      const app = createRandomAppearance(teamForOutfit);
      app.race = raceId;
      app.gender = hash % 2 === 0 ? 'male' : 'female';
      // Outfit tint: brigands earthy/rough, scouts team-colored
      const outfitId = isBrigand ? (hash % 2 === 0 ? 'crimson' : 'earth') : (teamForOutfit === 'duskborn' ? 'crimson' : 'azure');
      const outfitIdx = OUTFIT_COLORS.findIndex(o=>o.id===outfitId);
      if (outfitIdx >= 0) app.outfit = outfitIdx;
      // Hair/outfit hue shifted slightly toward monster palette for visual link
      const raceMesh = createCharacterMesh(app, isBrigand ? 'warrior' : 'ranger', { showArmor: false });
      const rig = raceMesh.userData?.rig;
      const owned = rig?.ownedMaterials;
      if (owned) for (const m of owned) ownedMaterials.push(m);
      // Wrap so monster root has consistent .userData.raceMesh for animation
      body.add(raceMesh);
      // Keep tag height appropriate for humanoid scale (apply tpl.scale if present)
      const sc = Number.isFinite(tpl.scale) ? tpl.scale : 1.0;
      if (sc !== 1.0) raceMesh.scale.setScalar(sc);
      raceMesh.userData.isRaceNpc = true;
      body.userData.raceMesh = raceMesh;
      body.userData.raceRig = rig;
      // Provide legs array so existing walk anim still works — map to rig legs if available
      if (rig?.leftLeg) legs.push(rig.leftLeg);
      if (rig?.rightLeg) legs.push(rig.rightLeg);
      // Weapon already on rig; tint slightly toward accent if brigand
      tagHeight = (isBrigand ? 2.45 : 2.35) * sc;
      const uniformScale = sc;
      if (uniformScale !== 1.0) {
        body.scale.setScalar(uniformScale);
        tagHeight *= 1; // already scaled
      }
      // Early return with race mesh — skip generic scale block below by setting flag
      return { body, shape, legs, spinner, tagHeight, uniformScale, ownedMaterials, isRaceNpc: true };
    } catch (e) {
      console.warn('[monster] race mesh fallback for', tpl.id, e);
    }
    // fallback primitive if race mesh fails
    const isBrigand=shape==='brigand';
    const cloakMat=flatMat(isBrigand ? tpl.primaryColor : tpl.accentColor); const skinMat=flatMat(isBrigand ? '#8b7355' : '#c9a87a');
    ownedMaterials.push(cloakMat, skinMat);
    const torso=new THREE.Mesh(new THREE.BoxGeometry(0.44,0.62,0.26), cloakMat); torso.position.y=1.05; torso.castShadow=true; body.add(torso);
    const head=new THREE.Mesh(new THREE.BoxGeometry(0.28,0.28,0.28), skinMat); head.position.y=1.52; head.castShadow=true; body.add(head);
    const hood=new THREE.Mesh(new THREE.ConeGeometry(0.24,0.32,6), cloakMat); hood.position.y=1.7; hood.rotation.x=0.15; body.add(hood);
    const legGeo2=new THREE.BoxGeometry(0.12,0.62,0.12);
    for (const sign of [-1,1]) { const pivot=new THREE.Group(); pivot.position.set(sign*0.12,0.62,0); const leg=new THREE.Mesh(legGeo2, cloakMat); leg.position.y=-0.28; leg.castShadow=true; pivot.add(leg); body.add(pivot); legs.push(pivot); }
    const arm=new THREE.Group(); arm.position.set(0.28,1.08,0);
    const armMesh=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.45,0.09), skinMat); armMesh.position.y=-0.18; arm.add(armMesh);
    const blade=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.65,0.03), STEEL_MAT); blade.position.set(0,-0.55,-0.18); blade.rotation.x=-Math.PI/2+0.1; arm.add(blade);
    body.add(arm); legs.push(arm); tagHeight=2.35;
  } else {
    // wisp: floating glowing crystal construct with orbiting shards
    const coreMat = new THREE.MeshStandardMaterial({
      color: tpl.primaryColor,
      emissive: tpl.primaryColor,
      emissiveIntensity: 0.6,
      flatShading: true,
      roughness: 0.3,
    });
    const shardMat = new THREE.MeshStandardMaterial({
      color: tpl.accentColor,
      emissive: tpl.accentColor,
      emissiveIntensity: 0.8,
      flatShading: true,
      roughness: 0.25,
    });
    ownedMaterials.push(coreMat, shardMat);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), coreMat);
    core.scale.set(0.9, 1.35, 0.9);
    core.position.y = 1.25;
    core.castShadow = true;
    body.add(core);

    for (const sign of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.04), EYE_AMBER);
      eye.position.set(sign * 0.14, 1.32, -0.45);
      body.add(eye);
    }

    spinner = new THREE.Group();
    spinner.position.y = 1.25;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), shardMat);
      sh.position.set(Math.cos(a) * 0.85, Math.sin(a * 2) * 0.18, Math.sin(a) * 0.85);
      spinner.add(sh);
    }
    body.add(spinner);
    tagHeight = 2.65;
  }

  const uniformScale = Number.isFinite(tpl.scale) ? tpl.scale : 1.0;
  if (uniformScale !== 1.0) {
    body.scale.setScalar(uniformScale);
    tagHeight *= uniformScale;
  }

  return { body, shape, legs, spinner, tagHeight, uniformScale, ownedMaterials };
}

export function createMonsterEntity(meta) {
  const tpl = MONSTER_TYPES[meta.type] || MONSTER_TYPES.meadow_slime;
  const root = new THREE.Group();
  root.userData.monsterId = meta.id;

  const hitGeo = new THREE.CylinderGeometry(
    tpl.radius * 1.25,
    tpl.radius * 1.25,
    Math.max(1.5, tpl.height),
    8,
  );
  const hitbox = new THREE.Mesh(hitGeo, HITBOX_MAT);
  hitbox.position.y = Math.max(1.5, tpl.height) * 0.5;
  hitbox.userData.entityId = meta.id;
  hitbox.userData.entityKind = 'monster';
  root.add(hitbox);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#0e1b12',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(SHADOW_GEO, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.036;
  shadow.scale.setScalar(tpl.radius * 1.28);
  root.add(shadow);

  const { body, shape, legs, spinner, tagHeight, uniformScale, ownedMaterials } = buildMonsterGeometry(tpl);
  root.add(body);

  const plate = createMonsterNameplate(tpl.name, tpl.level, Boolean(tpl.isElite));
  plate.sprite.position.y = tagHeight;
  plate.redraw(meta.hp, meta.maxHp);
  root.add(plate.sprite);

  let phase = Math.random() * Math.PI * 2;
  let lungeTimer = 0;

  return {
    id: meta.id,
    kind: 'monster',
    type: tpl.id,
    name: tpl.name,
    level: tpl.level,
    isElite: Boolean(tpl.isElite),
    radius: tpl.radius,
    root,
    hitbox,
    hp: meta.hp,
    maxHp: meta.maxHp,
    dead: Boolean(meta.dead),
    effects: [],
    activeCast: null,
    renderX: meta.x,
    renderZ: meta.z,
    renderYaw: meta.yaw || 0,
    snapshots: [],

    triggerAttack() {
      lungeTimer = 0.26;
    },

    updateHealth(hp, maxHp, dead, activeCast = null) {
      this.hp = hp;
      this.maxHp = maxHp;
      this.dead = Boolean(dead);
      this.activeCast = this.dead ? null : activeCast;
      root.visible = !this.dead;
      if (!this.dead) {
        plate.redraw(hp, maxHp, this.activeCast);
      }
    },

    setTransform(x, z, yaw) {
      this.renderX = x;
      this.renderZ = z;
      this.renderYaw = yaw;
      const gH = WORLD.ELEVATION && WORLD.ELEVATION.enabled ? getGroundHeight(x, z) : 0;
      root.position.set(x, gH, z);
      body.rotation.y = yaw;
    },

    updateAnimation(dt, speed, timeSec) {
      if (this.dead) return;
      phase += dt * (4 + Math.min(8, speed * 1.4));

      // Race-model humanoids use character rig animation (like players)
      if (body.userData?.raceMesh) {
        try {
          const raceMesh = body.userData.raceMesh;
          animateCharacterMesh(raceMesh, dt, speed, 0, timeSec, false);
          if (lungeTimer > 0) {
            lungeTimer = Math.max(0, lungeTimer - dt);
            raceMesh.userData.rig.attackTimer = Math.max(raceMesh.userData.rig.attackTimer||0, lungeTimer);
          }
        } catch (_) {}
        // Still bob slightly while walking
        if (speed > 0.2) body.position.y = Math.abs(Math.sin(phase))*0.04;
        else body.position.y = Math.sin(timeSec*1.2)*0.02;
        return;
      }

      if (shape === 'slime') {
        const sq = Math.sin(phase) * (speed > 0.4 ? 0.16 : 0.07);
        body.scale.set(
          uniformScale * (1 + sq),
          uniformScale * (1 - sq),
          uniformScale * (1 + sq),
        );
        body.position.y = speed > 0.4 ? Math.abs(Math.sin(phase)) * 0.28 : 0;
      } else if (shape === 'wisp') {
        body.position.y = Math.sin(timeSec * 2.8 + phase * 0.1) * 0.18;
        if (spinner) spinner.rotation.y += dt * 2.2;
      } else if (shape === 'crawler' && legs.length > 0) {
        const factor = Math.min(1, speed / 4.5);
        legs.forEach((lg, i) => {
          lg.rotation.y = Math.sin(phase + i * 1.1) * 0.35 * factor;
        });
        body.position.y = Math.abs(Math.sin(phase)) * 0.04 * factor;
      } else if (legs.length > 0) {
        const factor = Math.min(1, speed / 5.0);
        legs.forEach((lg, i) => {
          lg.rotation.x = Math.sin(phase + (i % 2 === 0 ? 0 : Math.PI)) * 0.6 * factor;
        });
        body.position.y = Math.abs(Math.sin(phase)) * 0.06 * factor;
      } else {
        body.position.y = Math.abs(Math.sin(phase)) * (speed > 0.4 ? 0.05 : 0.01);
      }

      if (lungeTimer > 0) {
        lungeTimer = Math.max(0, lungeTimer - dt);
        const p = Math.sin((1 - lungeTimer / 0.26) * Math.PI);
        body.position.z = -Math.cos(this.renderYaw) * p * 0.38;
        body.position.x = -Math.sin(this.renderYaw) * p * 0.38;
      } else {
        body.position.x = 0;
        body.position.z = 0;
      }
    },

    dispose() {
      hitGeo.dispose();
      shadowMat.dispose();
      plate.dispose();
      for (const m of ownedMaterials) m.dispose();
    },
  };
}
