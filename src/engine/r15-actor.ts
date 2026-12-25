/**
 * Procedural R15 Cel-Shaded Actor Rig (Three.js)
 * - 3-band stepped toon shading (MeshToonMaterial + DataTexture gradient)
 * - Inverted-hull black ink outlines (`BackSide` scaled clone)
 * - Procedural CanvasTexture cloth folds + Thai emergency-alert smartphone screen
 * - Deterministic poses, expressions, blink cycle, and RMS-driven mouth opening
 */

import * as THREE from 'three';
import type { ActorConfig, ActorExpression, ActorPose } from '../types/project.js';

export interface R15ActorRig {
  root: THREE.Group;
  applyState: (opts: {
    pose: ActorPose;
    expression: ActorExpression;
    tSec: number;
    mouthOpen: number;
    blinkEnabled: boolean;
  }) => void;
  updateConfig: (config: ActorConfig) => void;
  dispose: () => void;
}

const THAI_FONT_STACK = '"IBM Plex Sans Thai", "Leelawadee UI", "Tahoma", sans-serif';

function createToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    88, 88, 88, 255,
    172, 172, 172, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createClothFoldTexture(baseColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle crisp cel-shaded fabric fold creases
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.moveTo(26, 40);
    ctx.quadraticCurveTo(80, 95, 118, 210);
    ctx.lineTo(96, 214);
    ctx.quadraticCurveTo(64, 110, 14, 52);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(212, 54);
    ctx.quadraticCurveTo(168, 128, 148, 224);
    ctx.lineTo(166, 228);
    ctx.quadraticCurveTo(188, 134, 228, 66);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();

    // Seam collar accent
    ctx.strokeStyle = 'rgba(10, 14, 24, 0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 248);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPhoneScreenTexture(lines: string[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  paintPhoneScreen(canvas, lines);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function paintPhoneScreen(canvas: HTMLCanvasElement, lines: string[]): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#1e1328');
  grad.addColorStop(1, '#090b12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Status bar
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 14px ${THAI_FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.fillText('5G', 18, 28);
  ctx.textAlign = 'right';
  ctx.fillText('18%', 238, 28);

  // Clock
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 62px ${THAI_FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText(lines[0] || '07:14', 128, 108);

  // Emergency Alert Card
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(16, 146, 224, 152);
  ctx.strokeStyle = '#fca5a5';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 146, 224, 152);

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${THAI_FONT_STACK}`;
  ctx.fillText(lines[1] || 'แจ้งเตือนฉุกเฉิน', 128, 198);
  ctx.font = `600 18px ${THAI_FONT_STACK}`;
  ctx.fillText(lines[2] || 'ล็อกประตูทันที', 128, 240);

  // Missed calls card
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.fillRect(16, 326, 224, 78);
  ctx.fillStyle = '#f87171';
  ctx.font = `700 19px ${THAI_FONT_STACK}`;
  ctx.fillText(lines[3] || 'สายไม่ได้รับ (42)', 128, 372);

  // Cracked glass lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 460);
  ctx.lineTo(118, 260);
  ctx.lineTo(222, 165);
  ctx.moveTo(118, 260);
  ctx.lineTo(188, 430);
  ctx.stroke();
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function buildR15Actor(initialConfig: ActorConfig): R15ActorRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = `R15Actor_${initialConfig.name}`;

  const gradient = createToonGradient();
  disposables.push(gradient);

  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x07090f, side: THREE.BackSide });
  disposables.push(outlineMat);

  let clothTex = createClothFoldTexture(initialConfig.palette.shirt);
  let phoneTex = createPhoneScreenTexture(initialConfig.propScreenText);
  disposables.push(clothTex, phoneTex);

  const skinMat = new THREE.MeshToonMaterial({ color: initialConfig.palette.skin, gradientMap: gradient });
  const shirtMat = new THREE.MeshToonMaterial({ map: clothTex, gradientMap: gradient });
  const pantsMat = new THREE.MeshToonMaterial({ color: initialConfig.palette.pants, gradientMap: gradient });
  const hairMat = new THREE.MeshToonMaterial({ color: initialConfig.palette.hair, gradientMap: gradient });
  const phoneBodyMat = new THREE.MeshToonMaterial({ color: 0x161925, gradientMap: gradient });
  const phoneScreenMat = new THREE.MeshBasicMaterial({ map: phoneTex });
  disposables.push(skinMat, shirtMat, pantsMat, hairMat, phoneBodyMat, phoneScreenMat);

  const outlineMeshes: THREE.Mesh[] = [];
  let outlineFactor = 1 + Math.max(0.015, Math.min(0.07, initialConfig.outlineThickness * 1.4));

  function makeOutlinedBox(w: number, h: number, d: number, mat: THREE.Material): THREE.Mesh {
    const geom = new THREE.BoxGeometry(w, h, d);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const outline = new THREE.Mesh(geom, outlineMat);
    outline.scale.set(
      (w + 0.025) / w,
      (h + 0.025) / h,
      (d + 0.025) / d
    );
    outline.userData.baseSize = [w, h, d];
    outlineMeshes.push(outline);
    mesh.add(outline);
    return mesh;
  }

  // Contact shadow decal glued directly to y = 0.004
  const shadowTex = createContactShadowTexture();
  const shadowGeom = new THREE.PlaneGeometry(1.15, 0.85);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  const shadowPlane = new THREE.Mesh(shadowGeom, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.004;
  root.add(shadowPlane);
  disposables.push(shadowTex, shadowGeom, shadowMat);

  // Articulated R15 hierarchy
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.82;
  root.add(pelvis);

  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);
  const torsoMesh = makeOutlinedBox(0.56, 0.62, 0.30, shirtMat);
  torsoMesh.position.y = 0.31;
  torso.add(torsoMesh);

  // Head + face group
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.66;
  torso.add(headPivot);
  const headMesh = makeOutlinedBox(0.42, 0.40, 0.38, skinMat);
  headMesh.position.y = 0.21;
  headPivot.add(headMesh);

  // Stylized hair cap + side tufts
  const hairTop = makeOutlinedBox(0.45, 0.14, 0.41, hairMat);
  hairTop.position.set(0, 0.38, -0.01);
  headPivot.add(hairTop);
  const hairBack = makeOutlinedBox(0.44, 0.26, 0.14, hairMat);
  hairBack.position.set(0, 0.24, -0.17);
  headPivot.add(hairBack);

  // Eyes, brows & mouth plate on +Z face
  const eyeGeom = new THREE.PlaneGeometry(0.068, 0.072);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0b0e16 });
  const eyeL = new THREE.Mesh(eyeGeom, eyeMat);
  const eyeR = new THREE.Mesh(eyeGeom, eyeMat);
  eyeL.position.set(-0.095, 0.22, 0.194);
  eyeR.position.set(0.095, 0.22, 0.194);
  headPivot.add(eyeL, eyeR);

  const browGeom = new THREE.PlaneGeometry(0.10, 0.022);
  const browMat = new THREE.MeshBasicMaterial({ color: 0x0b0e16 });
  const browL = new THREE.Mesh(browGeom, browMat);
  const browR = new THREE.Mesh(browGeom, browMat);
  browL.position.set(-0.095, 0.295, 0.195);
  browR.position.set(0.095, 0.295, 0.195);
  headPivot.add(browL, browR);

  const mouthGeom = new THREE.PlaneGeometry(0.12, 0.055);
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x1a0b0e });
  const mouth = new THREE.Mesh(mouthGeom, mouthMat);
  mouth.position.set(0, 0.105, 0.195);
  headPivot.add(mouth);
  disposables.push(eyeGeom, eyeMat, browGeom, browMat, mouthGeom, mouthMat);

  // Arms (left + right with shoulder & elbow pivots)
  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.39, 0.56, 0);
  torso.add(armLPivot);
  const upperArmL = makeOutlinedBox(0.19, 0.30, 0.19, shirtMat);
  upperArmL.position.y = -0.14;
  armLPivot.add(upperArmL);
  const forearmLPivot = new THREE.Group();
  forearmLPivot.position.y = -0.29;
  armLPivot.add(forearmLPivot);
  const lowerArmL = makeOutlinedBox(0.17, 0.29, 0.17, skinMat);
  lowerArmL.position.y = -0.13;
  forearmLPivot.add(lowerArmL);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.39, 0.56, 0);
  torso.add(armRPivot);
  const upperArmR = makeOutlinedBox(0.19, 0.30, 0.19, shirtMat);
  upperArmR.position.y = -0.14;
  armRPivot.add(upperArmR);
  const forearmRPivot = new THREE.Group();
  forearmRPivot.position.y = -0.29;
  armRPivot.add(forearmRPivot);
  const lowerArmR = makeOutlinedBox(0.17, 0.29, 0.17, skinMat);
  lowerArmR.position.y = -0.13;
  forearmRPivot.add(lowerArmR);

  // Smartphone prop mounted to right hand
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(0, -0.30, 0.11);
  phoneGroup.rotation.x = -0.55;
  const phoneBody = makeOutlinedBox(0.15, 0.29, 0.022, phoneBodyMat);
  phoneGroup.add(phoneBody);
  const screenGeom = new THREE.PlaneGeometry(0.132, 0.265);
  const screenMesh = new THREE.Mesh(screenGeom, phoneScreenMat);
  screenMesh.position.z = 0.013;
  phoneGroup.add(screenMesh);
  disposables.push(screenGeom);
  forearmRPivot.add(phoneGroup);

  // Legs (left + right with hip & knee pivots)
  const legLPivot = new THREE.Group();
  legLPivot.position.set(-0.15, 0.0, 0);
  pelvis.add(legLPivot);
  const upperLegL = makeOutlinedBox(0.22, 0.40, 0.22, pantsMat);
  upperLegL.position.y = -0.20;
  legLPivot.add(upperLegL);
  const shinLPivot = new THREE.Group();
  shinLPivot.position.y = -0.40;
  legLPivot.add(shinLPivot);
  const lowerLegL = makeOutlinedBox(0.20, 0.42, 0.22, pantsMat);
  lowerLegL.position.y = -0.21;
  shinLPivot.add(lowerLegL);

  const legRPivot = new THREE.Group();
  legRPivot.position.set(0.15, 0.0, 0);
  pelvis.add(legRPivot);
  const upperLegR = makeOutlinedBox(0.22, 0.40, 0.22, pantsMat);
  upperLegR.position.y = -0.20;
  legRPivot.add(upperLegR);
  const shinRPivot = new THREE.Group();
  shinRPivot.position.y = -0.40;
  legRPivot.add(shinRPivot);
  const lowerLegR = makeOutlinedBox(0.20, 0.42, 0.22, pantsMat);
  lowerLegR.position.y = -0.21;
  shinRPivot.add(lowerLegR);

  function refreshOutlineScale(): void {
    const pad = Math.max(0.008, (outlineFactor - 1) * 0.42);
    for (const o of outlineMeshes) {
      const [w, h, d] = o.userData.baseSize as [number, number, number];
      o.scale.set((w + pad) / w, (h + pad) / h, (d + pad) / d);
    }
  }
  refreshOutlineScale();

  function applyState(opts: {
    pose: ActorPose;
    expression: ActorExpression;
    tSec: number;
    mouthOpen: number;
    blinkEnabled: boolean;
  }): void {
    const { pose, expression, tSec, mouthOpen, blinkEnabled } = opts;
    const breath = Math.sin(tSec * 2.2) * 0.015;

    // Reset baseline transforms
    pelvis.position.set(0, 0.82 + breath, 0);
    pelvis.rotation.set(0, 0, 0);
    torso.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    armLPivot.rotation.set(0, 0, 0.08);
    forearmLPivot.rotation.set(-0.12, 0, 0);
    armRPivot.rotation.set(0, 0, -0.08);
    forearmRPivot.rotation.set(-0.12, 0, 0);
    legLPivot.rotation.set(0, 0, 0);
    shinLPivot.rotation.set(0, 0, 0);
    legRPivot.rotation.set(0, 0, 0);
    shinRPivot.rotation.set(0, 0, 0);
    phoneGroup.visible = true;

    if (pose === 'hold-phone') {
      armRPivot.rotation.set(-1.15, -0.25, -0.15);
      forearmRPivot.rotation.set(-0.85, 0.15, 0.12);
      armLPivot.rotation.set(-0.25, 0.12, 0.14);
      headPivot.rotation.set(0.22, -0.14, 0);
      torso.rotation.set(0.06, -0.05, 0);
    } else if (pose === 'look-back') {
      torso.rotation.set(0.04, 0.35, 0);
      headPivot.rotation.set(0.05, 0.72 + Math.sin(tSec * 1.4) * 0.08, 0);
      armRPivot.rotation.set(-0.75, -0.1, -0.18);
      forearmRPivot.rotation.set(-0.65, 0, 0);
      armLPivot.rotation.set(-0.18, 0, 0.25);
    } else if (pose === 'fear-crouch') {
      pelvis.position.set(0, 0.64 + breath * 0.6, -0.08);
      torso.rotation.set(0.32, 0, 0);
      headPivot.rotation.set(-0.16, Math.sin(tSec * 3.8) * 0.06, 0);
      legLPivot.rotation.set(-0.62, 0.08, 0);
      shinLPivot.rotation.set(0.92, 0, 0);
      legRPivot.rotation.set(-0.62, -0.08, 0);
      shinRPivot.rotation.set(0.92, 0, 0);
      armLPivot.rotation.set(-1.1, 0.38, 0.28);
      forearmLPivot.rotation.set(-0.95, 0, 0);
      armRPivot.rotation.set(-1.05, -0.35, -0.22);
      forearmRPivot.rotation.set(-0.88, 0, 0);
    } else {
      // Idle gentle sway
      torso.rotation.set(0, Math.sin(tSec * 0.9) * 0.05, 0);
      headPivot.rotation.set(Math.sin(tSec * 1.1) * 0.03, Math.sin(tSec * 0.6) * 0.08, 0);
      armRPivot.rotation.set(-0.22, 0, -0.1);
      forearmRPivot.rotation.set(-0.35, 0, 0);
    }

    // Deterministic blink cycle (~every 3.7s)
    const blinkPhase = tSec % 3.7;
    const isBlinking = blinkEnabled && blinkPhase > 3.55;
    const eyeScaleY = isBlinking ? 0.12 : expression === 'shock' ? 1.32 : expression === 'tense' ? 0.72 : 1.0;
    eyeL.scale.set(1, eyeScaleY, 1);
    eyeR.scale.set(1, eyeScaleY, 1);

    if (expression === 'shock') {
      browL.position.y = 0.325;
      browR.position.y = 0.325;
      browL.rotation.z = -0.28;
      browR.rotation.z = 0.28;
    } else if (expression === 'tense') {
      browL.position.y = 0.285;
      browR.position.y = 0.285;
      browL.rotation.z = 0.28;
      browR.rotation.z = -0.28;
    } else {
      browL.position.y = 0.295;
      browR.position.y = 0.295;
      browL.rotation.z = 0;
      browR.rotation.z = 0;
    }

    // Mouth scale driven by audio RMS envelope (or talk expression fallback)
    const activeMouth = Math.max(
      0,
      Math.min(1, mouthOpen > 0.02 ? mouthOpen : expression === 'shock' ? 0.78 : expression === 'talk' ? 0.3 + 0.5 * Math.abs(Math.sin(tSec * 12)) : 0.12)
    );
    mouth.scale.set(expression === 'shock' ? 0.85 : 1.0, 0.2 + activeMouth * 1.65, 1);
  }

  function updateConfig(config: ActorConfig): void {
    skinMat.color.set(config.palette.skin);
    pantsMat.color.set(config.palette.pants);
    hairMat.color.set(config.palette.hair);

    const newCloth = createClothFoldTexture(config.palette.shirt);
    shirtMat.map = newCloth;
    shirtMat.needsUpdate = true;
    clothTex.dispose();
    clothTex = newCloth;

    const newPhone = createPhoneScreenTexture(config.propScreenText);
    phoneScreenMat.map = newPhone;
    phoneScreenMat.needsUpdate = true;
    phoneTex.dispose();
    phoneTex = newPhone;

    outlineFactor = 1 + Math.max(0.015, Math.min(0.07, config.outlineThickness * 1.4));
    refreshOutlineScale();
  }

  function dispose(): void {
    for (const d of disposables) d.dispose();
    clothTex.dispose();
    phoneTex.dispose();
  }

  return { root, applyState, updateConfig, dispose };
}
