/**
 * Deterministic Three.js Cutscene & Actor Lab Engine (`SceneEngine`).
 * Exposes `window.renderFrame(tSec)` so Playwright `render_engine.py` captures
 * exact frame-by-frame output matching interactive UI scrubbing.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  buildTimeline,
  getActiveSegmentAt,
  getTotalDuration,
  type ActorExpression,
  type ActorPose,
  type CameraConfig,
  type EnvelopeData,
  type GenFlowProject,
  type ShotConfig,
} from '../types/project.js';
import { buildR15Actor, type R15ActorRig } from './r15-actor.js';

export type StudioMode = 'actor-lab' | 'cutscene';

export interface FrameTelemetry {
  tSec: number;
  totalSec: number;
  activeShot: ShotConfig | null;
  subtitleTh: string;
}

export interface SceneEngineCallbacks {
  onFrame?: (info: FrameTelemetry) => void;
  onWebglUnavailable?: (reason: string) => void;
}

export class SceneEngine {
  private container: HTMLElement;
  private project: GenFlowProject;
  private mode: StudioMode = 'actor-lab';
  private playing = false;
  private freeOrbit = true;
  private blinkEnabled = true;
  private currentTime = 0;
  private previewPose: ActorPose = 'hold-phone';
  private previewExpression: ActorExpression = 'shock';
  private previewMouthOverride = -1;
  private envelopes = new Map<string, EnvelopeData>();

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private actor: R15ActorRig | null = null;
  private rainPoints: THREE.Points | null = null;
  private ceilingLight: THREE.PointLight | null = null;
  private roomGroup: THREE.Group | null = null;
  private phoneRimLight: THREE.PointLight | null = null;
  private ambientLight: THREE.HemisphereLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;
  private rafId = 0;
  private lastPerfMs = 0;
  private resizeObserver: ResizeObserver | null = null;
  private callbacks: SceneEngineCallbacks;
  private disposed = false;

  constructor(container: HTMLElement, project: GenFlowProject, callbacks: SceneEngineCallbacks = {}) {
    this.container = container;
    this.project = structuredClone(project);
    this.callbacks = callbacks;
    this.initScene();
  }

  private initScene(): void {
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL2 unavailable in this environment.';
      this.callbacks.onWebglUnavailable?.(msg);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.domElement.id = 'masterCanvas';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    this.container.innerHTML = '';
    this.container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    scene.fog = new THREE.FogExp2('#0b1020', 0.14);

    const width = Math.max(1, this.container.clientWidth || 720);
    const height = Math.max(1, this.container.clientHeight || 1280);
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(1.15, 1.55, 2.75);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.15, 0);
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.minDistance = 0.85;
    controls.maxDistance = 8.0;
    controls.update();

    // Lighting
    const ambientLight = new THREE.HemisphereLight('#94a3b8', '#0f172a', 0.95);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(this.project.environment.keyLightColor || '#ff7b54', 2.0);
    keyLight.position.set(2.4, 3.6, 3.0);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const ceilingLight = new THREE.PointLight('#dbeafe', 2.6, 10);
    ceilingLight.position.set(0, 2.75, 0.4);
    scene.add(ceilingLight);

    const phoneRimLight = new THREE.PointLight('#ff4d4d', 1.4, 3.2);
    phoneRimLight.position.set(0.32, 1.25, 0.65);
    scene.add(phoneRimLight);

    // Bangkok Night Condo backdrop group
    const roomGroup = this.buildCondoRoom();
    scene.add(roomGroup);

    // Window rain particle field
    const rainPoints = this.buildRainField();
    scene.add(rainPoints);

    // Procedural R15 Cel-Shaded Actor
    const actor = buildR15Actor(this.project.actor);
    scene.add(actor.root);

    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.controls = controls;
    this.actor = actor;
    this.rainPoints = rainPoints;
    this.ceilingLight = ceilingLight;
    this.roomGroup = roomGroup;
    this.phoneRimLight = phoneRimLight;
    this.ambientLight = ambientLight;
    this.keyLight = keyLight;

    // Expose deterministic frame hook for headless Playwright capture
    const win = window as unknown as {
      renderFrame?: (t: number) => void;
      imagesReady?: boolean;
    };
    win.renderFrame = (t: number) => this.renderFrame(t);
    win.imagesReady = true;

    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }

    // Re-paint canvas textures cleanly once Thai fonts finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!this.disposed && this.actor) {
          this.actor.updateConfig(this.project.actor);
          this.renderFrame(this.currentTime);
        }
      }).catch(() => {});
    }

    this.renderFrame(0);
    this.startLoop();
  }

  private buildCondoRoom(): THREE.Group {
    const g = new THREE.Group();
    const floorMat = new THREE.MeshToonMaterial({ color: '#1a2030' });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);

    // Back wall with night window skyline glow
    const wallMat = new THREE.MeshToonMaterial({ color: '#141a2b' });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(8, 4.2, 0.2), wallMat);
    backWall.position.set(0, 2.1, -2.2);
    g.add(backWall);

    // Condo window frame + glowing city backdrop
    const winFrameMat = new THREE.MeshBasicMaterial({ color: '#07090f' });
    const winGlowMat = new THREE.MeshBasicMaterial({ color: '#1e3a5f' });
    const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.9), winGlowMat);
    winGlass.position.set(-0.9, 1.75, -2.08);
    g.add(winGlass);

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.08, 0.12), winFrameMat);
    frameTop.position.set(-0.9, 2.72, -2.05);
    const frameBot = frameTop.clone();
    frameBot.position.y = 0.78;
    const frameBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.94, 0.12), winFrameMat);
    frameBar.position.set(-0.9, 1.75, -2.05);
    g.add(frameTop, frameBot, frameBar);

    // Subtle city lights silhouettes visible outside window
    const lightColors = ['#f59e0b', '#38bdf8', '#f43f5e', '#fde68a'];
    for (let i = 0; i < 14; i++) {
      const dot = new THREE.Mesh(
        new THREE.PlaneGeometry(0.08 + (i % 3) * 0.04, 0.06),
        new THREE.MeshBasicMaterial({ color: lightColors[i % lightColors.length] })
      );
      dot.position.set(-2.05 + (i * 0.19) % 2.3, 1.0 + ((i * 0.37) % 1.3), -2.06);
      g.add(dot);
    }

    // Condo apartment door on the right wall edge
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.3, 0.08),
      new THREE.MeshToonMaterial({ color: '#272c3a' })
    );
    door.position.set(1.65, 1.15, -2.06);
    g.add(door);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#cbd5e1' })
    );
    knob.position.set(1.28, 1.02, -1.99);
    g.add(knob);

    return g;
  }

  private buildRainField(): THREE.Points {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -2.4 + Math.random() * 3.1;
      positions[i * 3 + 1] = 0.2 + Math.random() * 3.0;
      positions[i * 3 + 2] = -2.0 + Math.random() * 0.35;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#bae6fd',
      size: 0.035,
      transparent: true,
      opacity: 0.55,
    });
    return new THREE.Points(geom, mat);
  }

  public isWebglActive(): boolean {
    return this.renderer !== null;
  }

  public setMode(mode: StudioMode): void {
    this.mode = mode;
    if (this.roomGroup) {
      this.roomGroup.visible = this.project.environment.preset === 'bangkok-night-condo' || mode === 'cutscene';
    }
    if (mode === 'actor-lab') {
      this.playing = false;
      this.freeOrbit = true;
    }
    this.renderFrame(this.currentTime);
  }

  public setPlaying(playing: boolean): void {
    this.playing = playing;
    this.lastPerfMs = performance.now();
  }

  public setFreeOrbit(free: boolean): void {
    this.freeOrbit = free;
    if (this.controls) this.controls.enabled = free;
  }

  public setBlinkEnabled(enabled: boolean): void {
    this.blinkEnabled = enabled;
    this.renderFrame(this.currentTime);
  }

  public setPreviewPose(pose: ActorPose): void {
    this.previewPose = pose;
    this.renderFrame(this.currentTime);
  }

  public setPreviewExpression(expression: ActorExpression): void {
    this.previewExpression = expression;
    this.renderFrame(this.currentTime);
  }

  public setPreviewMouth(open: number): void {
    this.previewMouthOverride = open;
    this.renderFrame(this.currentTime);
  }

  public setEnvelope(shotId: string, env: EnvelopeData): void {
    this.envelopes.set(shotId, env);
  }

  public updateProject(project: GenFlowProject): void {
    this.project = structuredClone(project);
    if (this.actor) this.actor.updateConfig(this.project.actor);
    if (this.keyLight) this.keyLight.color.set(this.project.environment.keyLightColor || '#ff7b54');
    if (this.ambientLight) this.ambientLight.groundColor.set(this.project.environment.ambientColor || '#1b2238');
    if (this.roomGroup) {
      this.roomGroup.visible = this.project.environment.preset === 'bangkok-night-condo' || this.mode === 'cutscene';
    }
    this.renderFrame(this.currentTime);
  }

  public captureCurrentCamera(): CameraConfig | null {
    if (!this.camera || !this.controls) return null;
    return {
      pos: [
        round3(this.camera.position.x),
        round3(this.camera.position.y),
        round3(this.camera.position.z),
      ],
      target: [
        round3(this.controls.target.x),
        round3(this.controls.target.y),
        round3(this.controls.target.z),
      ],
      fov: Math.round(this.camera.fov),
    };
  }

  public jumpToShot(shotId: string): void {
    const segs = buildTimeline(this.project.shots);
    const hit = segs.find((s) => s.shot.id === shotId);
    if (!hit) return;
    this.currentTime = hit.startSec + 0.01;
    if (this.camera && this.controls) {
      this.camera.position.set(...hit.shot.camera.pos);
      this.controls.target.set(...hit.shot.camera.target);
      this.camera.fov = hit.shot.camera.fov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
    }
    this.renderFrame(this.currentTime);
  }

  public captureCleanFramePng(): string | null {
    if (!this.renderer) return null;
    this.renderFrame(this.currentTime);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public resize(): void {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  public renderFrame(tSec: number): void {
    const totalSec = getTotalDuration(this.project.shots);
    this.currentTime = totalSec > 0 ? Math.max(0, Math.min(totalSec, tSec)) : 0;

    if (!this.renderer || !this.scene || !this.camera || !this.actor) return;

    const segs = buildTimeline(this.project.shots);
    const active = getActiveSegmentAt(segs, this.currentTime);
    const shot = active?.segment.shot ?? null;
    const localT = active?.localT ?? 0;

    // Rain deterministic fall
    if (this.rainPoints) {
      const intensity = this.project.environment.rainIntensity;
      this.rainPoints.visible = intensity > 0.02;
      (this.rainPoints.material as THREE.PointsMaterial).opacity = 0.15 + intensity * 0.65;
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const baseY = ((i * 0.43) % 3.0) + 0.2;
        const speed = 1.6 + (i % 5) * 0.35;
        const y = 3.2 - (((3.2 - baseY) + this.currentTime * speed) % 3.0);
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    // Flickering overhead fluorescent light
    if (this.ceilingLight) {
      const strength = this.project.environment.flickerStrength;
      const pulse = Math.sin(this.currentTime * 27.0) * Math.sin(this.currentTime * 7.3);
      const drop = pulse > 0.68 ? 1.0 - strength * 0.85 : 1.0;
      this.ceilingLight.intensity = 2.6 * drop;
    }

    // Lip-sync mouth value from envelope JSON or preview override
    let mouthOpen = 0;
    if (this.previewMouthOverride >= 0) {
      mouthOpen = this.previewMouthOverride;
    } else if (this.mode === 'cutscene' && shot) {
      const env = this.envelopes.get(shot.id);
      if (env && env.values.length > 0) {
        const idx = Math.min(env.values.length - 1, Math.floor(localT * env.fps));
        mouthOpen = env.values[idx] ?? 0;
      }
    }

    if (this.mode === 'actor-lab') {
      this.actor.applyState({
        pose: this.previewPose,
        expression: this.previewExpression,
        tSec: this.currentTime,
        mouthOpen,
        blinkEnabled: this.blinkEnabled,
      });
    } else if (shot) {
      this.actor.applyState({
        pose: shot.pose,
        expression: shot.expression,
        tSec: this.currentTime,
        mouthOpen,
        blinkEnabled: this.blinkEnabled,
      });
      if (!this.freeOrbit && this.controls) {
        this.camera.position.set(...shot.camera.pos);
        this.controls.target.set(...shot.camera.target);
        this.camera.fov = shot.camera.fov;
        this.camera.updateProjectionMatrix();
        this.controls.update();
      }
    }

    if (this.phoneRimLight) {
      this.phoneRimLight.intensity = (shot?.pose === 'hold-phone' || this.previewPose === 'hold-phone') ? 1.65 : 0.45;
    }

    if (this.controls && this.freeOrbit) {
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);
    this.callbacks.onFrame?.({
      tSec: this.currentTime,
      totalSec,
      activeShot: shot,
      subtitleTh: shot?.subtitleTh ?? '',
    });
  }

  private startLoop(): void {
    const tick = (nowMs: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      if (this.playing) {
        const dt = Math.min(0.1, Math.max(0, (nowMs - this.lastPerfMs) / 1000));
        this.lastPerfMs = nowMs;
        const total = getTotalDuration(this.project.shots);
        const nextT = this.currentTime + dt;
        this.currentTime = total > 0 ? (nextT >= total ? 0 : nextT) : nextT;
        this.renderFrame(this.currentTime);
      } else {
        this.lastPerfMs = nowMs;
        if (this.controls && this.freeOrbit) {
          this.controls.update();
        }
        if (this.renderer && this.scene && this.camera) {
          this.renderer.render(this.scene, this.camera);
        }
      }
    };
    this.lastPerfMs = performance.now();
    this.rafId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.controls?.dispose();
    this.actor?.dispose();
    this.renderer?.dispose();
  }
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
