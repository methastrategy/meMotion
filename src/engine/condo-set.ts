/**
 * Grounded Bangkok Night Condo 3D Set + Actor Lab Neutral Floor Grid.
 */

import * as THREE from 'three';

function createWoodPlankTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      const shade = 24 + ((y / 64) % 3) * 4;
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 7})`;
      ctx.fillRect(0, y, 512, 62);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(0, y + 62, 512, 2);
      const offset = ((y / 64) % 2) * 140;
      ctx.fillRect((180 + offset) % 512, y, 2, 64);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CondoSetHandles {
  roomGroup: THREE.Group;
  studioGrid: THREE.GridHelper;
  rainPoints: THREE.Points;
  hallSpill: THREE.Mesh;
  dispose: () => void;
}

export function buildCondoSet(): CondoSetHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const roomGroup = new THREE.Group();
  roomGroup.name = 'BangkokNightCondoSet';

  // Planked condo floor
  const floorTex = createWoodPlankTexture();
  const floorGeom = new THREE.PlaneGeometry(10, 10);
  const floorMat = new THREE.MeshToonMaterial({ map: floorTex });
  const floor = new THREE.Mesh(floorGeom, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  roomGroup.add(floor);
  disposables.push(floorTex, floorGeom, floorMat);

  // Back wall + subtle dark baseboard trim
  const wallGeom = new THREE.BoxGeometry(8.5, 4.2, 0.2);
  const wallMat = new THREE.MeshToonMaterial({ color: '#171c28' });
  const backWall = new THREE.Mesh(wallGeom, wallMat);
  backWall.position.set(0, 2.1, -2.25);
  roomGroup.add(backWall);

  const trimGeom = new THREE.BoxGeometry(8.5, 0.14, 0.08);
  const trimMat = new THREE.MeshToonMaterial({ color: '#0d1018' });
  const trim = new THREE.Mesh(trimGeom, trimMat);
  trim.position.set(0, 0.07, -2.12);
  roomGroup.add(trim);
  disposables.push(wallGeom, wallMat, trimGeom, trimMat);

  // Night city window recess + layered high-rise skyline silhouettes
  const winGlowGeom = new THREE.PlaneGeometry(2.9, 2.0);
  const winGlowMat = new THREE.MeshBasicMaterial({ color: '#162844' });
  const winGlow = new THREE.Mesh(winGlowGeom, winGlowMat);
  winGlow.position.set(-0.95, 1.85, -2.12);
  roomGroup.add(winGlow);
  disposables.push(winGlowGeom, winGlowMat);

  const towerMat = new THREE.MeshBasicMaterial({ color: '#0b1322' });
  const litPalette = ['#e5a23e', '#7dd3fc', '#fde68a', '#fb7185'];
  for (let i = 0; i < 6; i++) {
    const tw = 0.34 + (i % 2) * 0.12;
    const th = 0.75 + ((i * 0.41) % 0.95);
    const tg = new THREE.PlaneGeometry(tw, th);
    const tm = new THREE.Mesh(tg, towerMat);
    tm.position.set(-2.1 + i * 0.44, 0.88 + th / 2, -2.105);
    roomGroup.add(tm);
    disposables.push(tg);
    for (let w = 0; w < 3; w++) {
      const wg = new THREE.PlaneGeometry(0.06, 0.045);
      const wm = new THREE.MeshBasicMaterial({ color: litPalette[(i + w) % litPalette.length] });
      const lit = new THREE.Mesh(wg, wm);
      lit.position.set(tm.position.x - 0.08 + (w % 2) * 0.16, 1.05 + w * 0.24, -2.095);
      roomGroup.add(lit);
      disposables.push(wg, wm);
    }
  }
  disposables.push(towerMat);

  // Window mullions + sill ledge + parted curtains
  const frameMat = new THREE.MeshBasicMaterial({ color: '#0a0c12' });
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.09, 0.12), frameMat);
  barTop.position.set(-0.95, 2.86, -2.06);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.08, 0.28), trimMat);
  sill.position.set(-0.95, 0.83, -2.0);
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.02, 0.10), frameMat);
  mullion.position.set(-0.95, 1.85, -2.06);
  const curtainMat = new THREE.MeshToonMaterial({ color: '#1b202e' });
  const curtL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 0.10), curtainMat);
  curtL.position.set(-2.35, 1.84, -2.02);
  const curtR = curtL.clone();
  curtR.position.x = 0.45;
  roomGroup.add(barTop, sill, mullion, curtL, curtR);
  disposables.push(frameMat, curtainMat);

  // Apartment door with frame & warm amber hallway light spill underneath
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.38, 0.12), frameMat);
  doorFrame.position.set(1.75, 1.19, -2.10);
  const doorLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(1.10, 2.26, 0.08),
    new THREE.MeshToonMaterial({ color: '#272a33' })
  );
  doorLeaf.position.set(1.75, 1.14, -2.07);
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.035, 0.08),
    new THREE.MeshBasicMaterial({ color: '#d6d3cb' })
  );
  handle.position.set(1.36, 1.04, -2.00);
  const spillGeom = new THREE.PlaneGeometry(1.06, 0.65);
  const spillMat = new THREE.MeshBasicMaterial({
    color: '#e5a23e',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const hallSpill = new THREE.Mesh(spillGeom, spillMat);
  hallSpill.rotation.x = -Math.PI / 2;
  hallSpill.position.set(1.75, 0.008, -1.72);
  roomGroup.add(doorFrame, doorLeaf, handle, hallSpill);
  disposables.push(spillGeom, spillMat);

  // Rain streaks outside window
  const count = 420;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = -2.35 + ((i * 0.73) % 2.8);
    positions[i * 3 + 1] = 0.85 + ((i * 0.41) % 2.0);
    positions[i * 3 + 2] = -2.08 + ((i * 0.07) % 0.14);
  }
  const rainGeom = new THREE.BufferGeometry();
  rainGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: '#cbd5e1',
    size: 0.032,
    transparent: true,
    opacity: 0.5,
  });
  const rainPoints = new THREE.Points(rainGeom, rainMat);
  roomGroup.add(rainPoints);
  disposables.push(rainGeom, rainMat);

  // Neutral look-dev floor grid for Actor Lab inspection
  const studioGrid = new THREE.GridHelper(8, 16, '#383842', '#23232a');
  studioGrid.position.y = 0.002;
  studioGrid.visible = false;

  return {
    roomGroup,
    studioGrid,
    rainPoints,
    hallSpill,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
