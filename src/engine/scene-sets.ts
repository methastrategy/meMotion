/**
 * Procedural 3D Scene Set Registry for meAnima Studio.
 * Hosts 5 distinct environments:
 *   - bangkok-night-condo (moody night room, city skyline, rain window, door amber spill)
 *   - bright-cafe         (warm sunlit daytime cafe counter, pendant lights, greenery)
 *   - night-street        (wet asphalt alley, warm streetlamp glow, abstract neon bars)
 *   - storyteller-studio  (dark acoustic-slat podcast room, creator desk, warm amber rim)
 *   - studio-neutral      (look-dev floor grid)
 */

import * as THREE from 'three';
import type { EnvironmentPreset } from '../types/project.js';
import { buildCondoSet, type CondoSetHandles } from './condo-set.js';

function createAcousticWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#121319';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 24) {
      ctx.fillStyle = '#1f222d';
      ctx.fillRect(x, 0, 14, 512);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.fillRect(x + 1, 0, 3, 512);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTileFloorTexture(base: string, line: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 128, 128);
    ctx.strokeRect(128, 0, 128, 128);
    ctx.strokeRect(0, 128, 128, 128);
    ctx.strokeRect(128, 128, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface SceneSetManager {
  root: THREE.Group;
  applyPreset: (
    preset: EnvironmentPreset,
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemi: THREE.HemisphereLight,
    ceilingLight: THREE.PointLight
  ) => void;
  updateFrame: (preset: EnvironmentPreset, tSec: number, rainIntensity: number, flickerStrength: number) => void;
  dispose: () => void;
}

export function buildSceneSetManager(): SceneSetManager {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = 'SceneSetsRoot';

  const condo: CondoSetHandles = buildCondoSet();
  root.add(condo.roomGroup, condo.studioGrid);

  // 2. Bright Cafe Set
  const cafeGroup = new THREE.Group();
  cafeGroup.name = 'BrightCafeSet';
  const cafeFloorTex = createTileFloorTexture('#e8dccb', '#d1bfa8');
  const cafeFloorMat = new THREE.MeshToonMaterial({ map: cafeFloorTex });
  const cafeFloor = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), cafeFloorMat);
  cafeFloor.rotation.x = -Math.PI / 2;
  cafeFloor.receiveShadow = true;
  const cafeWall = new THREE.Mesh(
    new THREE.BoxGeometry(9, 4.4, 0.2),
    new THREE.MeshToonMaterial({ color: '#f3e9db' })
  );
  cafeWall.position.set(0, 2.2, -2.35);
  // Large sunlit cafe window
  const skyPane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 2.1),
    new THREE.MeshBasicMaterial({ color: '#bae6fd' })
  );
  skyPane.position.set(-0.2, 2.15, -2.23);
  const sunGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 24),
    new THREE.MeshBasicMaterial({ color: '#fef08a' })
  );
  sunGlow.position.set(0.85, 2.65, -2.22);
  const winFrameMat = new THREE.MeshToonMaterial({ color: '#6b4226' });
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.12, 0.1), winFrameMat);
  mullionV.position.set(-0.2, 2.15, -2.20);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(4.08, 0.08, 0.12), winFrameMat);
  mullionH.position.set(-0.2, 1.1, -2.18);
  // Wooden espresso counter behind actors
  const counterBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.88, 0.65),
    new THREE.MeshToonMaterial({ color: '#8c5a3c' })
  );
  counterBase.position.set(0, 0.44, -1.55);
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 0.08, 0.8),
    new THREE.MeshToonMaterial({ color: '#efe6da' })
  );
  counterTop.position.set(0, 0.9, -1.55);
  // Pendant lights
  const pendMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
  const cordMat = new THREE.MeshBasicMaterial({ color: '#3b2b20' });
  for (const px of [-1.05, 0.0, 1.05]) {
    const cord = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.9, 0.025), cordMat);
    cord.position.set(px, 3.0, -1.2);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), pendMat);
    bulb.position.set(px, 2.52, -1.2);
    cafeGroup.add(cord, bulb);
  }
  // Cafe planter silhouettes
  const potMat = new THREE.MeshToonMaterial({ color: '#c27a52' });
  const leafMat = new THREE.MeshToonMaterial({ color: '#2f6f44' });
  for (const px of [-2.25, 2.15]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 10), potMat);
    pot.position.set(px, 0.21, -1.55);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), leafMat);
    bush.position.set(px, 0.66, -1.55);
    cafeGroup.add(pot, bush);
  }
  cafeGroup.add(cafeFloor, cafeWall, skyPane, sunGlow, mullionV, mullionH, counterBase, counterTop);
  cafeGroup.visible = false;
  root.add(cafeGroup);
  disposables.push(cafeFloorTex, cafeFloorMat, winFrameMat, pendMat, cordMat, potMat, leafMat);

  // 3. Night Street Set
  const streetGroup = new THREE.Group();
  streetGroup.name = 'NightStreetSet';
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.MeshToonMaterial({ color: '#14171f' })
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#eab308', transparent: true, opacity: 0.6 });
  for (let z = -3; z <= 2; z += 1.2) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.55), stripeMat);
    st.rotation.x = -Math.PI / 2;
    st.position.set(0, 0.005, z);
    streetGroup.add(st);
  }
  const alleyWall = new THREE.Mesh(
    new THREE.BoxGeometry(10, 4.8, 0.3),
    new THREE.MeshToonMaterial({ color: '#191c26' })
  );
  alleyWall.position.set(0, 2.4, -2.6);
  // Streetlamp pole + warm glow orb
  const poleMat = new THREE.MeshToonMaterial({ color: '#272a36' });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 8), poleMat);
  pole.position.set(-1.65, 1.8, -1.75);
  const lampOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 14, 10),
    new THREE.MeshBasicMaterial({ color: '#ffd28a' })
  );
  lampOrb.position.set(-1.35, 3.45, -1.65);
  // Abstract neon glow bars (zero brand logos)
  const neon1 = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.45), new THREE.MeshBasicMaterial({ color: '#ff5d73' }));
  neon1.position.set(1.65, 2.15, -2.42);
  const neon2 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.14), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  neon2.position.set(-0.25, 2.65, -2.42);
  const neon3 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.12), new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
  neon3.position.set(0.95, 1.75, -2.42);
  // Street rain points
  const sRainCount = 360;
  const sRainPos = new Float32Array(sRainCount * 3);
  for (let i = 0; i < sRainCount; i++) {
    sRainPos[i * 3] = -3.2 + ((i * 0.91) % 6.4);
    sRainPos[i * 3 + 1] = (i * 0.53) % 4.0;
    sRainPos[i * 3 + 2] = -2.2 + ((i * 0.37) % 3.6);
  }
  const sRainGeom = new THREE.BufferGeometry();
  sRainGeom.setAttribute('position', new THREE.BufferAttribute(sRainPos, 3));
  const sRainMat = new THREE.PointsMaterial({ color: '#cbd5e1', size: 0.032, transparent: true, opacity: 0.45 });
  const streetRain = new THREE.Points(sRainGeom, sRainMat);
  streetGroup.add(asphalt, alleyWall, pole, lampOrb, neon1, neon2, neon3, streetRain);
  streetGroup.visible = false;
  root.add(streetGroup);
  disposables.push(stripeMat, poleMat, sRainGeom, sRainMat);

  // 4. Storyteller Studio Set (podcast/explainer darkroom)
  const storyGroup = new THREE.Group();
  storyGroup.name = 'StorytellerStudioSet';
  const slatTex = createAcousticWallTexture();
  const slatMat = new THREE.MeshToonMaterial({ map: slatTex });
  const stWall = new THREE.Mesh(new THREE.BoxGeometry(9, 4.4, 0.2), slatMat);
  stWall.position.set(0, 2.2, -2.25);
  const stFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 11),
    new THREE.MeshToonMaterial({ color: '#14151a' })
  );
  stFloor.rotation.x = -Math.PI / 2;
  stFloor.receiveShadow = true;
  // Warm amber + subtle teal rim light strips
  const stripAmber = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 2.6),
    new THREE.MeshBasicMaterial({ color: '#e5a23e' })
  );
  stripAmber.position.set(-1.35, 1.75, -2.12);
  const stripTeal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 2.6),
    new THREE.MeshBasicMaterial({ color: '#2dd4bf' })
  );
  stripTeal.position.set(1.35, 1.75, -2.12);
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.1, 0.72),
    new THREE.MeshToonMaterial({ color: '#3b2b20' })
  );
  desk.position.set(0, 0.76, -1.25);
  const deskLegL = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.76, 0.62),
    new THREE.MeshToonMaterial({ color: '#18181c' })
  );
  deskLegL.position.set(-1.15, 0.38, -1.25);
  const deskLegR = deskLegL.clone();
  deskLegR.position.x = 1.15;
  storyGroup.add(stWall, stFloor, stripAmber, stripTeal, desk, deskLegL, deskLegR);
  storyGroup.visible = false;
  root.add(storyGroup);
  disposables.push(slatTex, slatMat);

  function applyPreset(
    preset: EnvironmentPreset,
    scene: THREE.Scene,
    keyLight: THREE.DirectionalLight,
    hemi: THREE.HemisphereLight,
    ceilingLight: THREE.PointLight
  ): void {
    condo.roomGroup.visible = preset === 'bangkok-night-condo';
    condo.studioGrid.visible = preset === 'studio-neutral';
    cafeGroup.visible = preset === 'bright-cafe';
    streetGroup.visible = preset === 'night-street';
    storyGroup.visible = preset === 'storyteller-studio';

    if (preset === 'bright-cafe') {
      scene.background = new THREE.Color('#f0e5d3');
      scene.fog = new THREE.FogExp2('#f0e5d3', 0.045);
      hemi.color.set('#fff9ec');
      hemi.groundColor.set('#9c7b5c');
      hemi.intensity = 1.35;
      keyLight.color.set('#fff2d6');
      keyLight.intensity = 2.0;
      ceilingLight.color.set('#fff4dc');
      ceilingLight.intensity = 1.4;
    } else if (preset === 'night-street') {
      scene.background = new THREE.Color('#090d16');
      scene.fog = new THREE.FogExp2('#090d16', 0.12);
      hemi.color.set('#7aa2d4');
      hemi.groundColor.set('#14131c');
      hemi.intensity = 0.9;
      keyLight.color.set('#ffbe85');
      keyLight.intensity = 1.75;
      ceilingLight.color.set('#93c5fd');
      ceilingLight.intensity = 1.9;
    } else if (preset === 'storyteller-studio') {
      scene.background = new THREE.Color('#101116');
      scene.fog = new THREE.FogExp2('#101116', 0.08);
      hemi.color.set('#a8b4c8');
      hemi.groundColor.set('#161412');
      hemi.intensity = 0.95;
      keyLight.color.set('#f5c38b');
      keyLight.intensity = 1.95;
      ceilingLight.color.set('#f7ead6');
      ceilingLight.intensity = 1.85;
    } else if (preset === 'studio-neutral') {
      scene.background = new THREE.Color('#18181c');
      scene.fog = new THREE.FogExp2('#18181c', 0.04);
      hemi.color.set('#d4d8e0');
      hemi.groundColor.set('#222228');
      hemi.intensity = 1.25;
      keyLight.color.set('#ffffff');
      keyLight.intensity = 1.8;
      ceilingLight.color.set('#f4f4f5');
      ceilingLight.intensity = 1.6;
    } else {
      scene.background = new THREE.Color('#0e1017');
      scene.fog = new THREE.FogExp2('#0e1017', 0.105);
      hemi.color.set('#9fb4d4');
      hemi.groundColor.set('#141316');
      hemi.intensity = 1.05;
      keyLight.color.set('#f4c28f');
      keyLight.intensity = 1.85;
      ceilingLight.color.set('#eef2ff');
      ceilingLight.intensity = 2.2;
    }
  }

  function updateFrame(preset: EnvironmentPreset, tSec: number, rainIntensity: number, flickerStrength: number): void {
    if (preset === 'bangkok-night-condo') {
      condo.rainPoints.visible = rainIntensity > 0.02;
      (condo.rainPoints.material as THREE.PointsMaterial).opacity = 0.14 + rainIntensity * 0.62;
      const posAttr = condo.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const baseY = 0.85 + ((i * 0.41) % 2.0);
        const speed = 1.6 + (i % 5) * 0.35;
        const y = 2.85 - (((2.85 - baseY) + tSec * speed) % 2.0);
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      const spillMat = condo.hallSpill.material as THREE.MeshBasicMaterial;
      const flick = Math.sin(tSec * 19.0) > 0.72 && flickerStrength > 0.05 ? 0.12 : 0.25;
      spillMat.opacity = flick;
    }
    if (preset === 'night-street') {
      streetRain.visible = rainIntensity > 0.02;
      sRainMat.opacity = 0.12 + rainIntensity * 0.58;
      const attr = sRainGeom.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        const baseY = (i * 0.53) % 4.0;
        const speed = 2.2 + (i % 4) * 0.45;
        const y = 4.0 - (((4.0 - baseY) + tSec * speed) % 4.0);
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  }

  function dispose(): void {
    condo.dispose();
    for (const d of disposables) d.dispose();
  }

  return { root, applyPreset, updateFrame, dispose };
}
