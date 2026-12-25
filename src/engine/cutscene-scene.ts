/**
 * Deterministic Three.js Cutscene & Actor Lab Engine (`SceneEngine`).
 * Exposes `window.renderFrame(tSec)` so Playwright `render_engine.py` captures
 * exact frame-by-frame output matching interactive UI scrubbing.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { StudioMode } from '../state/studio-store.js';
import {
  buildTimeline,
  getActiveSegmentAt,
  getTotalDuration,
  type ActorExpression,
  type ActorPose,
  type CameraConfig,
  type EnvelopeData,
  type meGenProject,
  type ShotConfig,
} from '../types/project.js';
import { buildCondoSet, type CondoSetHandles } from './condo-set.js';
import { buildR15Actor, type R15ActorRig } from './r15-actor.js';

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
  private project: meGenProject;
  private mode: StudioMode = 'actor-lab';
  private playing = false;
  private freeOrbit = true;
  private blinkEnabled = true;
  private currentTime = 0;
  private previewPose: ActorPose = 'hold-phone';
  private previewExpression: ActorExpression = 'shock';
  private envelopes: Record<string, EnvelopeData> = {};

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private actor: R15ActorRig | null = null;
  private condoSet: CondoSetHandles | null = null;
  private ceilingLight: THREE.PointLight | null = null;
  private phoneRimLight: THREE.PointLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;
  private rafId = 0;
  private lastPerfMs = 0;
  private resizeObserver: ResizeObserver | null = null;
  private callbacks: SceneEngineCallbacks;
  private disposed = false;

  constructor(container: HTMLElement, project: meGenProject, callbacks: SceneEngineCallbacks = {}) {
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
    scene.background = new THREE.Color('#0e1017');
    scene.fog = new THREE.FogExp2('#0e1017', 0.11);

    const width = Math.max(1, this.container.clientWidth || 720);
    const height = Math.max(1, this.container.clientHeight || 1280);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(1.05, 1.52, 2.75);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.15, 0);
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.minDistance = 0.85;
    controls.maxDistance = 8.0;
    controls.update();

    // Cinema darkroom lighting: cool window fill + warm key + subtle phone rim
    const hemi = new THREE.HemisphereLight('#9fb4d4', '#141316', 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#f4c28f', 1.85);
    keyLight.position.set(2.2, 3.6, 3.2);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimCool = new THREE.DirectionalLight('#7bb3e0', 0.9);
    rimCool.position.set(-2.5, 2.2, -1.8);
    scene.add(rimCool);

    const ceilingLight = new THREE.PointLight('#eef2ff', 2.2, 10);
    ceilingLight.position.set(0, 2.75, 0.45);
    scene.add(ceilingLight);

    const phoneRimLight = new THREE.PointLight('#ff5a52', 1.35, 2.8);
    phoneRimLight.position.set(0.28, 1.24, 0.65);
    scene.add(phoneRimLight);

    const condoSet = buildCondoSet();
    scene.add(condoSet.roomGroup, condoSet.studioGrid);

    const actor = buildR15Actor(this.project.actor);
    scene.add(actor.root);

    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.controls = controls;
    this.actor = actor;
    this.condoSet = condoSet;
    this.ceilingLight = ceilingLight;
    this.phoneRimLight = phoneRimLight;
    this.keyLight = keyLight;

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

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          if (!this.disposed && this.actor) {
            this.actor.updateConfig(this.project.actor);
            this.renderFrame(this.currentTime);
          }
        })
        .catch(() => {});
    }

    this.applyEnvironmentVisibility();
    this.renderFrame(0);
    this.startLoop();
  }

  private applyEnvironmentVisibility(): void {
    if (!this.condoSet) return;
    const showRoom = this.project.environment.preset === 'bangkok-night-condo';
    this.condoSet.roomGroup.visible = showRoom;
    this.condoSet.studioGrid.visible = !showRoom;
  }

  public setMode(mode: StudioMode): void {
    this.mode = mode;
    this.applyEnvironmentVisibility();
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

  public setEnvelopes(envelopes: Record<string, EnvelopeData>): void {
    this.envelopes = envelopes;
  }

  public updateProject(project: meGenProject): void {
    this.project = structuredClone(project);
    this.actor?.updateConfig(this.project.actor);
    this.keyLight?.color.set(this.project.environment.keyLightColor || '#f4c28f');
    this.applyEnvironmentVisibility();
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
    const segs = buildTimeline(this.project.shots, this.project.shotGapSec);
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
    const gap = this.project.shotGapSec ?? 0.25;
    const totalSec = getTotalDuration(this.project.shots, gap);
    this.currentTime = totalSec > 0 ? Math.max(0, Math.min(totalSec, tSec)) : 0;

    if (!this.renderer || !this.scene || !this.camera || !this.actor) return;

    const segs = buildTimeline(this.project.shots, gap);
    const active = getActiveSegmentAt(segs, this.currentTime);
    const shot = active?.segment.shot ?? null;
    const localT = active?.localT ?? 0;
    const inGap = active?.inGap ?? false;

    // Deterministic window rain fall
    if (this.condoSet) {
      const intensity = this.project.environment.rainIntensity;
      this.condoSet.rainPoints.visible = intensity > 0.02;
      (this.condoSet.rainPoints.material as THREE.PointsMaterial).opacity = 0.14 + intensity * 0.62;
      const posAttr = this.condoSet.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const baseY = 0.85 + ((i * 0.41) % 2.0);
        const speed = 1.6 + (i % 5) * 0.35;
        const y = 2.85 - (((2.85 - baseY) + this.currentTime * speed) % 2.0);
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      const spillMat = this.condoSet.hallSpill.material as THREE.MeshBasicMaterial;
      const flick = Math.sin(this.currentTime * 19.0) > 0.72 ? 0.12 : 0.25;
      spillMat.opacity = flick;
    }

    if (this.ceilingLight) {
      const strength = this.project.environment.flickerStrength;
      const pulse = Math.sin(this.currentTime * 27.0) * Math.sin(this.currentTime * 7.3);
      const drop = pulse > 0.68 ? 1.0 - strength * 0.82 : 1.0;
      this.ceilingLight.intensity = 2.2 * drop;
    }

    let mouthOpen = 0;
    if (this.mode === 'cutscene' && shot && !inGap) {
      const env = this.envelopes[shot.id];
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
      const activePose = this.mode === 'actor-lab' ? this.previewPose : shot?.pose;
      this.phoneRimLight.intensity = activePose === 'hold-phone' ? 0.72 : 0.25;
    }

    if (this.controls && this.freeOrbit) {
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);
    this.callbacks.onFrame?.({
      tSec: this.currentTime,
      totalSec,
      activeShot: shot,
      subtitleTh: inGap ? '' : (shot?.subtitleTh ?? ''),
    });
  }

  private startLoop(): void {
    const tick = (nowMs: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      if (this.playing) {
        const dt = Math.min(0.1, Math.max(0, (nowMs - this.lastPerfMs) / 1000));
        this.lastPerfMs = nowMs;
        const total = getTotalDuration(this.project.shots, this.project.shotGapSec ?? 0.25);
        const nextT = this.currentTime + dt;
        this.currentTime = total > 0 ? (nextT >= total ? 0 : nextT) : nextT;
        this.renderFrame(this.currentTime);
      } else {
        this.lastPerfMs = nowMs;
        if (this.controls && this.freeOrbit) this.controls.update();
        if (this.renderer && this.scene && this.camera) this.renderer.render(this.scene, this.camera);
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
    this.condoSet?.dispose();
    this.renderer?.dispose();
  }
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
