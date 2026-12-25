/**
 * Upgraded Stylized R15 Cel-Shaded Actor Rig (Three.js)
 * - RoundedBoxGeometry bevels for clean anime/stylized silhouette
 * - 3-band stepped toon shading + inverted-hull black ink outlines
 * - Expressive eyes (pupils + catchlight dots + animated blink lids)
 * - Readable Thai emergency-alert smartphone angled toward viewer in hold-phone shot
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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
    98, 98, 108, 255,
    180, 180, 186, 255,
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

    // Crisp cel-shaded jacket / shirt fold shadows
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.moveTo(22, 48);
    ctx.quadraticCurveTo(78, 110, 104, 224);
    ctx.lineTo(84, 228);
    ctx.quadraticCurveTo(56, 116, 10, 58);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(222, 60);
    ctx.quadraticCurveTo(176, 134, 156, 232);
    ctx.lineTo(174, 236);
    ctx.quadraticCurveTo(194, 138, 238, 70);
    ctx.closePath();
    ctx.fill();

    // Subtle jacket zipper / placket highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(124, 0, 8, 256);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(118, 0, 4, 256);

    // Collar V shadow
    ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
    ctx.beginPath();
    ctx.moveTo(86, 0);
    ctx.lineTo(128, 36);
    ctx.lineTo(170, 0);
    ctx.closePath();
    ctx.fill();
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
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#2a1220');
    grad.addColorStop(1, '#0c0b10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 16px ${THAI_FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillText('AIS · 5G', 18, 30);
    ctx.textAlign = 'right';
    ctx.fillText('18%', 238, 30);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 66px ${THAI_FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText(lines[0] || '07:14', 128, 114);

    // Emergency Alert Card
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(14, 152, 228, 164);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 152, 228, 164);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 22px ${THAI_FONT_STACK}`;
    ctx.fillText(lines[1] || 'แจ้งเตือนฉุกเฉินสูงสุด', 128, 212);
    ctx.font = `600 19px ${THAI_FONT_STACK}`;
    ctx.fillText(lines[2] || 'ล็อกประตูทันที', 128, 258);

    // Missed calls banner
    ctx.fillStyle = 'rgba(24, 24, 32, 0.94)';
    ctx.fillRect(14, 338, 228, 82);
    ctx.fillStyle = '#fca5a5';
    ctx.font = `700 20px ${THAI_FONT_STACK}`;
    ctx.fillText(lines[3] || 'สายไม่ได้รับ (42)', 128, 386);

    // Hairline glass crack
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 466);
    ctx.lineTo(122, 266);
    ctx.lineTo(226, 160);
    ctx.moveTo(122, 266);
    ctx.lineTo(192, 434);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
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
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x09090c, side: THREE.BackSide });
  disposables.push(gradient, outlineMat);

  let clothTex = createClothFoldTexture(initialConfig.palette.shirt);
  let phoneTex = createPhoneScreenTexture(initialConfig.propScreenText);

  const skinMat = new THREE.MeshToonMaterial({ color: initialConfig.palette.skin, gradientMap: gradient });
  const shirtMat = new THREE.MeshToonMaterial({ map: clothTex, gradientMap: gradient });
  const pantsMat = new THREE.MeshToonMaterial({ color: initialConfig.palette.pants, gradientMap: gradient });
  const hairMat = new THREE.MeshToonMaterial({ color: initialConfig.palette.hair, gradientMap: gradient });
  const shoeMat = new THREE.MeshToonMaterial({ color: '#1b1d24', gradientMap: gradient });
  const phoneBodyMat = new THREE.MeshToonMaterial({ color: '#171921', gradientMap: gradient });
  const phoneScreenMat = new THREE.MeshBasicMaterial({ map: phoneTex });
  disposables.push(skinMat, shirtMat, pantsMat, hairMat, shoeMat, phoneBodyMat, phoneScreenMat);

  const outlineMeshes: THREE.Mesh[] = [];
  let outlineThickness = Math.max(0.012, Math.min(0.055, initialConfig.outlineThickness));

  function makeRoundedPart(w: number, h: number, d: number, r: number, mat: THREE.Material): THREE.Mesh {
    const geom = new RoundedBoxGeometry(w, h, d, 3, r);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const outline = new THREE.Mesh(geom, outlineMat);
    outline.userData.baseSize = [w, h, d];
    outlineMeshes.push(outline);
    mesh.add(outline);
    return mesh;
  }

  // Contact shadow decal glued directly to y = 0.004
  const shadowTex = createContactShadowTexture();
  const shadowGeom = new THREE.PlaneGeometry(1.18, 0.88);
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
  torso.position.y = 0.06;
  pelvis.add(torso);
  const torsoMesh = makeRoundedPart(0.56, 0.64, 0.30, 0.045, shirtMat);
  torsoMesh.position.y = 0.32;
  torso.add(torsoMesh);

  // Neck connector
  const neckMesh = makeRoundedPart(0.14, 0.12, 0.14, 0.03, skinMat);
  neckMesh.position.y = 0.66;
  torso.add(neckMesh);

  // Head + sculpted hair silhouette
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.70;
  torso.add(headPivot);
  const headMesh = makeRoundedPart(0.42, 0.41, 0.38, 0.075, skinMat);
  headMesh.position.y = 0.21;
  headPivot.add(headMesh);

  const hairTop = makeRoundedPart(0.455, 0.15, 0.415, 0.055, hairMat);
  hairTop.position.set(0, 0.385, -0.01);
  const hairBack = makeRoundedPart(0.445, 0.27, 0.14, 0.045, hairMat);
  hairBack.position.set(0, 0.24, -0.16);
  const bangL = makeRoundedPart(0.17, 0.10, 0.08, 0.02, hairMat);
  bangL.position.set(-0.12, 0.34, 0.175);
  bangL.rotation.z = 0.18;
  const bangR = makeRoundedPart(0.16, 0.09, 0.08, 0.02, hairMat);
  bangR.position.set(0.11, 0.345, 0.175);
  bangR.rotation.z = -0.14;
  headPivot.add(hairTop, hairBack, bangL, bangR);

  // Expressive eyes (sclera + pupil + catchlight + eyelid blink)
  const scleraGeom = new THREE.PlaneGeometry(0.082, 0.082);
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8f7f4 });
  const pupilGeom = new THREE.PlaneGeometry(0.048, 0.056);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0d12 });
  const glintGeom = new THREE.PlaneGeometry(0.018, 0.018);
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  disposables.push(scleraGeom, scleraMat, pupilGeom, pupilMat, glintGeom, glintMat);

  function buildEye(x: number): THREE.Group {
    const eg = new THREE.Group();
    eg.position.set(x, 0.215, 0.193);
    const s = new THREE.Mesh(scleraGeom, scleraMat);
    const p = new THREE.Mesh(pupilGeom, pupilMat);
    p.position.set(0, -0.004, 0.002);
    const gl = new THREE.Mesh(glintGeom, glintMat);
    gl.position.set(0.014, 0.016, 0.004);
    eg.add(s, p, gl);
    return eg;
  }
  const eyeL = buildEye(-0.095);
  const eyeR = buildEye(0.095);
  headPivot.add(eyeL, eyeR);

  // Brows & mouth plate
  const browGeom = new THREE.PlaneGeometry(0.105, 0.024);
  const browMat = new THREE.MeshBasicMaterial({ color: 0x111216 });
  const browL = new THREE.Mesh(browGeom, browMat);
  const browR = new THREE.Mesh(browGeom, browMat);
  browL.position.set(-0.095, 0.295, 0.196);
  browR.position.set(0.095, 0.295, 0.196);
  headPivot.add(browL, browR);

  const mouthGeom = new THREE.PlaneGeometry(0.11, 0.048);
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x2a1014 });
  const mouth = new THREE.Mesh(mouthGeom, mouthMat);
  mouth.position.set(0, 0.105, 0.196);
  headPivot.add(mouth);
  disposables.push(browGeom, browMat, mouthGeom, mouthMat);

  // Arms (left + right)
  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.39, 0.56, 0);
  torso.add(armLPivot);
  const upperArmL = makeRoundedPart(0.185, 0.30, 0.185, 0.038, shirtMat);
  upperArmL.position.y = -0.14;
  armLPivot.add(upperArmL);
  const forearmLPivot = new THREE.Group();
  forearmLPivot.position.y = -0.29;
  armLPivot.add(forearmLPivot);
  const lowerArmL = makeRoundedPart(0.165, 0.29, 0.165, 0.038, skinMat);
  lowerArmL.position.y = -0.13;
  forearmLPivot.add(lowerArmL);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.39, 0.56, 0);
  torso.add(armRPivot);
  const upperArmR = makeRoundedPart(0.185, 0.30, 0.185, 0.038, shirtMat);
  upperArmR.position.y = -0.14;
  armRPivot.add(upperArmR);
  const forearmRPivot = new THREE.Group();
  forearmRPivot.position.y = -0.29;
  armRPivot.add(forearmRPivot);
  const lowerArmR = makeRoundedPart(0.165, 0.29, 0.165, 0.038, skinMat);
  lowerArmR.position.y = -0.13;
  forearmRPivot.add(lowerArmR);

  // Smartphone prop mounted angled cleanly so screen is legible in hold-phone shot
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(-0.04, -0.28, 0.14);
  phoneGroup.rotation.set(-0.35, 0.38, -0.08);
  const phoneBody = makeRoundedPart(0.16, 0.30, 0.022, 0.008, phoneBodyMat);
  phoneGroup.add(phoneBody);
  const screenGeom = new THREE.PlaneGeometry(0.142, 0.275);
  const screenMesh = new THREE.Mesh(screenGeom, phoneScreenMat);
  screenMesh.position.z = 0.013;
  phoneGroup.add(screenMesh);
  disposables.push(screenGeom);
  forearmRPivot.add(phoneGroup);

  // Legs + shoes
  const legLPivot = new THREE.Group();
  legLPivot.position.set(-0.15, 0, 0);
  pelvis.add(legLPivot);
  const upperLegL = makeRoundedPart(0.215, 0.39, 0.215, 0.035, pantsMat);
  upperLegL.position.y = -0.195;
  legLPivot.add(upperLegL);
  const shinLPivot = new THREE.Group();
  shinLPivot.position.y = -0.39;
  legLPivot.add(shinLPivot);
  const lowerLegL = makeRoundedPart(0.195, 0.36, 0.20, 0.032, pantsMat);
  lowerLegL.position.y = -0.18;
  const shoeL = makeRoundedPart(0.21, 0.10, 0.29, 0.025, shoeMat);
  shoeL.position.set(0, -0.38, 0.04);
  shinLPivot.add(lowerLegL, shoeL);

  const legRPivot = new THREE.Group();
  legRPivot.position.set(0.15, 0, 0);
  pelvis.add(legRPivot);
  const upperLegR = makeRoundedPart(0.215, 0.39, 0.215, 0.035, pantsMat);
  upperLegR.position.y = -0.195;
  legRPivot.add(upperLegR);
  const shinRPivot = new THREE.Group();
  shinRPivot.position.y = -0.39;
  legRPivot.add(shinRPivot);
  const lowerLegR = makeRoundedPart(0.195, 0.36, 0.20, 0.032, pantsMat);
  lowerLegR.position.y = -0.18;
  const shoeR = makeRoundedPart(0.21, 0.10, 0.29, 0.025, shoeMat);
  shoeR.position.set(0, -0.38, 0.04);
  shinRPivot.add(lowerLegR, shoeR);

  function refreshOutlineScale(): void {
    const pad = Math.max(0.01, outlineThickness * 0.85);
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
    const breath = Math.sin(tSec * 2.1) * 0.012;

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
    phoneGroup.position.set(-0.04, -0.28, 0.14);

    if (pose === 'hold-phone') {
      armRPivot.rotation.set(-0.98, -0.26, -0.22);
      forearmRPivot.rotation.set(-0.72, 0.14, 0.10);
      phoneGroup.position.set(0.06, -0.24, 0.17);
      phoneGroup.rotation.set(0.75, 0.18, 0.08);
      armLPivot.rotation.set(-0.22, 0.12, 0.14);
      headPivot.rotation.set(0.18, -0.10, 0);
      torso.rotation.set(0.04, -0.06, 0);
    } else if (pose === 'look-back') {
      torso.rotation.set(0.04, 0.34, 0);
      headPivot.rotation.set(0.04, 0.68 + Math.sin(tSec * 1.4) * 0.06, 0);
      armRPivot.rotation.set(-0.68, -0.10, -0.16);
      forearmRPivot.rotation.set(-0.58, 0, 0);
      phoneGroup.rotation.set(-0.35, 0.38, -0.08);
      armLPivot.rotation.set(-0.16, 0, 0.22);
    } else if (pose === 'fear-crouch') {
      pelvis.position.set(0, 0.65 + breath * 0.5, -0.06);
      torso.rotation.set(0.28, 0, 0);
      headPivot.rotation.set(-0.14, Math.sin(tSec * 3.6) * 0.05, 0);
      legLPivot.rotation.set(-0.58, 0.08, 0);
      shinLPivot.rotation.set(0.88, 0, 0);
      legRPivot.rotation.set(-0.58, -0.08, 0);
      shinRPivot.rotation.set(0.88, 0, 0);
      armLPivot.rotation.set(-1.05, 0.35, 0.26);
      forearmLPivot.rotation.set(-0.9, 0, 0);
      armRPivot.rotation.set(-1.0, -0.32, -0.20);
      forearmRPivot.rotation.set(-0.85, 0, 0);
    } else {
      torso.rotation.set(0, Math.sin(tSec * 0.85) * 0.04, 0);
      headPivot.rotation.set(Math.sin(tSec * 1.05) * 0.025, Math.sin(tSec * 0.6) * 0.06, 0);
      armRPivot.rotation.set(-0.22, 0, -0.1);
      forearmRPivot.rotation.set(-0.32, 0, 0);
    }

    const blinkPhase = tSec % 3.6;
    const isBlinking = blinkEnabled && blinkPhase > 3.46;
    const eyeScaleY = isBlinking ? 0.1 : expression === 'shock' ? 1.24 : expression === 'tense' ? 0.72 : 1.0;
    eyeL.scale.set(1, eyeScaleY, 1);
    eyeR.scale.set(1, eyeScaleY, 1);

    if (expression === 'shock') {
      browL.position.y = 0.325;
      browR.position.y = 0.325;
      browL.rotation.z = -0.26;
      browR.rotation.z = 0.26;
    } else if (expression === 'tense') {
      browL.position.y = 0.285;
      browR.position.y = 0.285;
      browL.rotation.z = 0.26;
      browR.rotation.z = -0.26;
    } else {
      browL.position.y = 0.295;
      browR.position.y = 0.295;
      browL.rotation.z = 0;
      browR.rotation.z = 0;
    }

    const activeMouth = Math.max(
      0,
      Math.min(
        1,
        mouthOpen > 0.02
          ? mouthOpen
          : expression === 'shock'
            ? 0.72
            : expression === 'talk'
              ? 0.28 + 0.48 * Math.abs(Math.sin(tSec * 12))
              : 0.1
      )
    );
    mouth.scale.set(expression === 'shock' ? 0.78 : 0.96, 0.22 + activeMouth * 1.45, 1);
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

    outlineThickness = Math.max(0.012, Math.min(0.055, config.outlineThickness));
    refreshOutlineScale();
  }

  function dispose(): void {
    for (const d of disposables) d.dispose();
    clothTex.dispose();
    phoneTex.dispose();
  }

  return { root, applyState, updateConfig, dispose };
}
