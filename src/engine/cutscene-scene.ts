/**
 * Deterministic Three.js Cutscene & Actor Lab Engine (`SceneEngine`).
 * Supports:
 *   - 1 or 2 R15 cel-shaded actors (dialogue lip-sync routed to shot.speakerId)
 *   - 5 procedural 3D sets via scene-sets.ts
 *   - Deterministic Camera Motion (slow-push, slow-pull, handheld-shake, shock-zoom, pan-left, pan-right)
 *   - Hybrid AI Cutaway / Backdrop Image layer (synchronized in preview, ?render=1 MP4, and Browser Recorder)
 *   - Cover Thumbnail PNG compositor (`captureCoverThumbnailPng`)
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { StudioMode } from '../state/studio-store.js';
import {
  buildTimeline,
  getActorConfigFromProfile,
  getActiveSegmentAt,
  getProjectActors,
  getTotalDuration,
  type ActorExpression,
  type ActorPose,
  type ActorProfile,
  type CameraConfig,
  type CutawayMode,
  type EnvelopeData,
  type meGenProject,
  type ShotConfig,
  type SubtitleStyle,
} from '../types/project.js';
import { drawSubtitleOnCanvas } from './browser-recorder.js';
import { buildR15Actor, type R15ActorRig } from './r15-actor.js';
import { buildSceneSetManager, type SceneSetManager } from './scene-sets.js';

export interface FrameTelemetry {
  tSec: number;
  totalSec: number;
  activeShot: ShotConfig | null;
  subtitleTh: string;
  subtitleStyle: SubtitleStyle;
  cutawayUrl: string | null;
  cutawayMode: CutawayMode;
  cutawayProgress: number;
}

export interface SceneEngineCallbacks {
  onFrame?: (info: FrameTelemetry) => void;
  onWebglUnavailable?: (reason: string) => void;
  resolveAssetUrl?: (path: string) => string;
}

function defaultResolveAsset(path: string): string {
  return path;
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
  private activeActorSlot: 0 | 1 = 0;
  private envelopes: Record<string, EnvelopeData> = {};
  private resolveAssetUrl: (path: string) => string;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private actors: R15ActorRig[] = [];
  private actorProfiles: ActorProfile[] = [];
  private sets: SceneSetManager | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private ceilingLight: THREE.PointLight | null = null;
  private phoneRimLight: THREE.PointLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;
  private backdropPlane: THREE.Mesh | null = null;
  private backdropTexCache = new Map<string, THREE.Texture>();
  private backdropPending = new Map<string, Promise<void>>();
  private activeBackdropUrl: string | null = null;

  private rafId = 0;
  private lastPerfMs = 0;
  private resizeObserver: ResizeObserver | null = null;
  private callbacks: SceneEngineCallbacks;
  private disposed = false;

  constructor(container: HTMLElement, project: meGenProject, callbacks: SceneEngineCallbacks = {}) {
    this.container = container;
    this.project = structuredClone(project);
    this.callbacks = callbacks;
    this.resolveAssetUrl = callbacks.resolveAssetUrl ?? defaultResolveAsset;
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
    scene.fog = new THREE.FogExp2('#0e1017', 0.105);

    const width = Math.max(1, this.container.clientWidth || 720);
    const height = Math.max(1, this.container.clientHeight || 1280);
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 45);
    const hasTwoInit = getProjectActors(this.project).length >= 2;
    if (hasTwoInit) {
      camera.position.set(0.0, 1.50, 4.75);
    } else {
      camera.position.set(1.05, 1.52, 2.75);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, hasTwoInit ? 1.24 : 1.18, 0);
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.minDistance = 0.85;
    controls.maxDistance = 8.5;
    controls.update();

    const hemi = new THREE.HemisphereLight('#9fb4d4', '#141316', 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#f4c28f', 1.85);
    keyLight.position.set(2.2, 3.6, 3.2);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimCool = new THREE.DirectionalLight('#7bb3e0', 0.85);
    rimCool.position.set(-2.5, 2.2, -1.8);
    scene.add(rimCool);

    const ceilingLight = new THREE.PointLight('#eef2ff', 2.2, 12);
    ceilingLight.position.set(0, 2.75, 0.45);
    scene.add(ceilingLight);

    const phoneRimLight = new THREE.PointLight('#ff5a52', 1.1, 2.8);
    phoneRimLight.position.set(0.28, 1.24, 0.65);
    scene.add(phoneRimLight);

    const sets = buildSceneSetManager();
    scene.add(sets.root);

    // Hybrid AI Backdrop plane behind actors
    const bdGeom = new THREE.PlaneGeometry(5.6, 4.2);
    const bdMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.FrontSide });
    const backdropPlane = new THREE.Mesh(bdGeom, bdMat);
    backdropPlane.position.set(0, 1.85, -1.92);
    backdropPlane.visible = false;
    scene.add(backdropPlane);

    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.controls = controls;
    this.sets = sets;
    this.hemiLight = hemi;
    this.ceilingLight = ceilingLight;
    this.phoneRimLight = phoneRimLight;
    this.keyLight = keyLight;
    this.backdropPlane = backdropPlane;

    this.syncActorRigs();

    const win = window as unknown as {
      renderFrame?: (t: number) => void;
      imagesReady?: boolean;
      __waitCutawayReady?: () => Promise<void>;
    };
    win.renderFrame = (t: number) => this.renderFrame(t);
    win.imagesReady = true;
    win.__waitCutawayReady = () => this.waitForPendingAssets();

    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          if (!this.disposed) {
            this.syncActorRigs();
            this.renderFrame(this.currentTime);
          }
        })
        .catch(() => {});
    }

    this.applyEnvironmentPreset();
    this.renderFrame(0);
    this.startLoop();
  }

  private syncActorRigs(): void {
    if (!this.scene) return;
    const profiles = getProjectActors(this.project);
    const countChanged = profiles.length !== this.actors.length;

    if (countChanged) {
      for (const rig of this.actors) {
        this.scene.remove(rig.root);
        rig.dispose();
      }
      this.actors = [];
      for (const prof of profiles) {
        const rig = buildR15Actor(getActorConfigFromProfile(prof));
        this.scene.add(rig.root);
        this.actors.push(rig);
      }
    } else {
      for (let i = 0; i < profiles.length; i++) {
        this.actors[i].updateConfig(getActorConfigFromProfile(profiles[i]));
      }
    }

    this.actorProfiles = profiles;
    // Clean deterministic staging for 1 or 2 actors inside 9:16 & 16:9 frames
    if (this.actors.length === 1) {
      this.actors[0].root.position.set(0, 0, 0);
      this.actors[0].root.rotation.set(0, 0, 0);
    } else if (this.actors.length >= 2) {
      this.actors[0].root.position.set(-0.52, 0, 0.06);
      this.actors[0].root.rotation.set(0, 0.22, 0);
      this.actors[1].root.position.set(0.52, 0, -0.04);
      this.actors[1].root.rotation.set(0, -0.22, 0);
    }
  }

  private applyEnvironmentPreset(): void {
    if (!this.sets || !this.scene || !this.keyLight || !this.hemiLight || !this.ceilingLight) return;
    this.sets.applyPreset(this.project.environment.preset, this.scene, this.keyLight, this.hemiLight, this.ceilingLight);
  }

  private applyBackdropCover(tex: THREE.Texture): void {
    const img = tex.image as { width?: number; height?: number } | undefined;
    const iw = img?.width || 0;
    const ih = img?.height || 0;
    if (iw <= 0 || ih <= 0) return;
    const planeAspect = 5.6 / 4.2;
    const imgAspect = iw / ih;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (imgAspect > planeAspect) {
      const rx = planeAspect / imgAspect;
      tex.repeat.set(rx, 1);
      tex.offset.set((1 - rx) * 0.5, 0);
    } else {
      const ry = imgAspect / planeAspect;
      tex.repeat.set(1, ry);
      tex.offset.set(0, (1 - ry) * 0.5);
    }
    tex.needsUpdate = true;
  }

  private ensureBackdropTexture(url: string): THREE.Texture | null {
    const cached = this.backdropTexCache.get(url);
    if (cached) return cached;
    if (this.backdropPending.has(url)) return null;

    const p = new Promise<void>((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          this.applyBackdropCover(tex);
          this.backdropTexCache.set(url, tex);
          this.backdropPending.delete(url);
          if (!this.disposed) this.renderFrame(this.currentTime);
          resolve();
        },
        undefined,
        () => {
          this.backdropPending.delete(url);
          resolve();
        }
      );
    });
    this.backdropPending.set(url, p);
    return null;
  }

  public async waitForPendingAssets(): Promise<void> {
    if (this.backdropPending.size > 0) {
      await Promise.all(Array.from(this.backdropPending.values()));
    }
  }

  public getProject(): meGenProject {
    return this.project;
  }

  public getCanvasElement(): HTMLCanvasElement | null {
    return this.renderer?.domElement ?? null;
  }

  public setResolveAssetUrl(fn: (path: string) => string): void {
    this.resolveAssetUrl = fn;
  }

  public getMode(): StudioMode {
    return this.mode;
  }

  public isFreeOrbit(): boolean {
    return this.freeOrbit;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public setMode(mode: StudioMode): void {
    this.mode = mode;
    this.applyEnvironmentPreset();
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

  public setActiveActorSlot(slot: 0 | 1): void {
    this.activeActorSlot = slot;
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
    this.syncActorRigs();
    this.applyEnvironmentPreset();
    this.renderFrame(this.currentTime);
  }

  public captureCurrentCamera(): CameraConfig | null {
    if (!this.camera || !this.controls) return null;
    return {
      pos: [round3(this.camera.position.x), round3(this.camera.position.y), round3(this.camera.position.z)],
      target: [round3(this.controls.target.x), round3(this.controls.target.y), round3(this.controls.target.z)],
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

  public async captureCoverThumbnailPng(opts?: {
    titleText?: string;
    subtitleText?: string;
    subtitleStyle?: SubtitleStyle;
  }): Promise<string | null> {
    if (!this.renderer) return null;
    this.renderFrame(this.currentTime);
    await this.waitForPendingAssets();
    this.renderFrame(this.currentTime);
    const isLand = this.project.aspectRatio === '16:9';
    const w = isLand ? 1920 : 1080;
    const h = isLand ? 1080 : 1920;

    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);

    const activeShot = this.getActiveShotAt(this.currentTime);
    const cutawayRaw = activeShot?.cutawayImage;
    const resolvedCutaway = cutawayRaw ? this.resolveAssetUrl(cutawayRaw) : null;
    if (resolvedCutaway && activeShot?.cutawayMode !== 'backdrop') {
      try {
        const img = await loadImageElement(resolvedCutaway);
        drawImageCover(ctx, img, w, h, 1.04);
      } catch {
        ctx.drawImage(this.renderer.domElement, 0, 0, w, h);
      }
    } else {
      drawImageCover(ctx, this.renderer.domElement, w, h, 1.0);
    }

    // Subtle cinematic gradient for thumbnail legibility
    const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.28);
    topGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
    topGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, h * 0.28);

    const title = (opts?.titleText ?? this.project.title ?? '').trim();
    if (title) {
      ctx.save();
      ctx.font = `800 ${Math.round(w * 0.068)}px "IBM Plex Sans Thai", "Leelawadee UI", "Tahoma", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = Math.max(8, Math.round(w * 0.01));
      ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      ctx.fillStyle = '#facc15';
      const ty = Math.round(h * 0.08);
      ctx.strokeText(title, w / 2, ty, Math.round(w * 0.88));
      ctx.fillText(title, w / 2, ty, Math.round(w * 0.88));
      ctx.restore();
    }

    const sub = opts?.subtitleText ?? activeShot?.subtitleTh ?? '';
    if (sub) {
      drawSubtitleOnCanvas(ctx, w, h, sub, opts?.subtitleStyle ?? this.project.audio?.subtitleStyle ?? 'tiktok-bold', this.project.aspectRatio);
    }
    return out.toDataURL('image/png');
  }

  private getActiveShotAt(tSec: number): ShotConfig | null {
    const segs = buildTimeline(this.project.shots, this.project.shotGapSec ?? 0.25);
    return getActiveSegmentAt(segs, tSec)?.segment.shot ?? null;
  }

  public resize(): void {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private applyCameraMotion(shot: ShotConfig, localT: number): void {
    if (!this.camera || !this.controls) return;
    const dur = Math.max(0.4, shot.durationSec || 4.0);
    const p = Math.max(0, Math.min(1, localT / dur));
    const motion = shot.cameraMotion ?? 'static';

    const basePos = new THREE.Vector3(...shot.camera.pos);
    const baseTarget = new THREE.Vector3(...shot.camera.target);
    const dir = basePos.clone().sub(baseTarget);
    let fov = shot.camera.fov;

    if (motion === 'slow-push') {
      basePos.copy(baseTarget).add(dir.multiplyScalar(1.0 - 0.13 * easeInOut(p)));
    } else if (motion === 'slow-pull') {
      basePos.copy(baseTarget).add(dir.multiplyScalar(0.86 + 0.16 * easeInOut(p)));
    } else if (motion === 'handheld-shake') {
      basePos.x += Math.sin(this.currentTime * 6.3) * 0.026 + Math.sin(this.currentTime * 13.7) * 0.011;
      basePos.y += Math.cos(this.currentTime * 5.1) * 0.02 + Math.sin(this.currentTime * 11.2) * 0.008;
      baseTarget.x += Math.sin(this.currentTime * 4.7) * 0.012;
    } else if (motion === 'shock-zoom') {
      const punch = Math.min(1, localT / 0.42);
      const ease = 1 - Math.pow(1 - punch, 3);
      fov = Math.max(24, shot.camera.fov - 6.5 * ease);
      basePos.x += Math.sin(localT * 42) * 0.015 * (1 - ease);
    } else if (motion === 'pan-left') {
      const shift = 0.28 * (0.5 - easeInOut(p));
      basePos.x += shift;
      baseTarget.x += shift * 0.7;
    } else if (motion === 'pan-right') {
      const shift = -0.28 * (0.5 - easeInOut(p));
      basePos.x += shift;
      baseTarget.x += shift * 0.7;
    }

    this.camera.position.copy(basePos);
    this.controls.target.copy(baseTarget);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  public renderFrame(tSec: number): void {
    const gap = this.project.shotGapSec ?? 0.25;
    const totalSec = getTotalDuration(this.project.shots, gap);
    this.currentTime = totalSec > 0 ? Math.max(0, Math.min(totalSec, tSec)) : 0;

    if (!this.renderer || !this.scene || !this.camera || this.actors.length === 0) return;

    const segs = buildTimeline(this.project.shots, gap);
    const active = getActiveSegmentAt(segs, this.currentTime);
    const shot = active?.segment.shot ?? null;
    const localT = active?.localT ?? 0;
    const inGap = active?.inGap ?? false;
    const shotDur = Math.max(0.4, shot?.durationSec ?? 4.0);
    const cutawayProgress = Math.max(0, Math.min(1, localT / shotDur));

    this.sets?.updateFrame(
      this.project.environment.preset,
      this.currentTime,
      this.project.environment.rainIntensity,
      this.project.environment.flickerStrength
    );

    if (this.ceilingLight) {
      const strength = this.project.environment.flickerStrength;
      const baseIntensity = this.project.environment.preset === 'bright-cafe' ? 1.4 : 2.2;
      const pulse = Math.sin(this.currentTime * 27.0) * Math.sin(this.currentTime * 7.3);
      const drop = pulse > 0.68 && strength > 0.02 ? 1.0 - strength * 0.82 : 1.0;
      this.ceilingLight.intensity = baseIntensity * drop;
    }

    // Hybrid AI Backdrop plane sync
    const rawCutaway = shot?.cutawayImage?.trim() || '';
    const resolvedCutaway = rawCutaway ? this.resolveAssetUrl(rawCutaway) : null;
    const cutawayMode: CutawayMode = shot?.cutawayMode === 'backdrop' ? 'backdrop' : 'fullscreen';
    if (this.backdropPlane) {
      if (resolvedCutaway && cutawayMode === 'backdrop') {
        const tex = this.ensureBackdropTexture(resolvedCutaway);
        const mat = this.backdropPlane.material as THREE.MeshBasicMaterial;
        if (tex) {
          if (this.activeBackdropUrl !== resolvedCutaway) {
            mat.map = tex;
            mat.needsUpdate = true;
            this.activeBackdropUrl = resolvedCutaway;
          }
          this.backdropPlane.visible = true;
        } else {
          this.backdropPlane.visible = false;
        }
      } else {
        this.backdropPlane.visible = false;
        this.activeBackdropUrl = null;
      }
    }

    let mouthOpen = 0;
    let hasEnvelope = false;
    if (this.mode === 'cutscene' && shot && !inGap) {
      const env = this.envelopes[shot.id];
      if (env && env.values.length > 0) {
        hasEnvelope = true;
        const idx = Math.min(env.values.length - 1, Math.floor(localT * env.fps));
        mouthOpen = env.values[idx] ?? 0;
      }
    }

    if (this.mode === 'actor-lab') {
      for (let i = 0; i < this.actors.length; i++) {
        const isEditing = i === this.activeActorSlot;
        this.actors[i].applyState({
          pose: isEditing ? this.previewPose : i === 0 ? shot?.pose ?? 'idle' : shot?.secondaryPose ?? 'idle',
          expression: isEditing ? this.previewExpression : i === 0 ? shot?.expression ?? 'neutral' : shot?.secondaryExpression ?? 'neutral',
          tSec: this.currentTime + i * 0.45,
          mouthOpen: isEditing ? mouthOpen : 0,
          blinkEnabled: this.blinkEnabled,
          isSpeaking: isEditing ? undefined : false,
        });
      }
    } else if (shot) {
      const speakerId = shot.speakerId || this.actorProfiles[0]?.id;
      const speakerIdx = Math.max(0, this.actorProfiles.findIndex((a) => a.id === speakerId));
      for (let i = 0; i < this.actors.length; i++) {
        const pose = i === 0 ? shot.pose : shot.secondaryPose ?? 'idle';
        const expr = i === 0 ? shot.expression : shot.secondaryExpression ?? 'neutral';
        const isSpeaking = !inGap && i === speakerIdx;
        this.actors[i].applyState({
          pose,
          expression: expr,
          tSec: this.currentTime + i * 0.35,
          mouthOpen: isSpeaking ? mouthOpen : 0,
          blinkEnabled: this.blinkEnabled,
          isSpeaking,
          hasEnvelope: isSpeaking ? hasEnvelope : false,
        });
      }
      if (!this.freeOrbit && this.controls) {
        this.applyCameraMotion(shot, localT);
      }
    }

    if (this.phoneRimLight) {
      const activePose = this.mode === 'actor-lab' ? this.previewPose : shot?.pose;
      const phoneIdx = this.actorProfiles.findIndex((a) => a.propType === 'phone');
      if (phoneIdx >= 0 && this.actors[phoneIdx]) {
        const ax = this.actors[phoneIdx].root.position.x;
        const phonePose = phoneIdx === 0 ? activePose : shot?.secondaryPose ?? 'idle';
        this.phoneRimLight.position.set(ax + 0.28, 1.24, 0.65);
        this.phoneRimLight.intensity = phonePose === 'hold-phone' ? 0.72 : 0.16;
      } else {
        this.phoneRimLight.intensity = 0;
      }
    }

    if (this.controls && this.freeOrbit) {
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);
    this.callbacks.onFrame?.({
      tSec: this.currentTime,
      totalSec,
      activeShot: shot,
      subtitleTh: inGap ? '' : shot?.subtitleTh ?? '',
      subtitleStyle: this.project.audio?.subtitleStyle ?? 'cinema-bar',
      cutawayUrl: resolvedCutaway && cutawayMode === 'fullscreen' ? resolvedCutaway : null,
      cutawayMode,
      cutawayProgress,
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
    for (const rig of this.actors) rig.dispose();
    this.sets?.dispose();
    for (const tex of this.backdropTexCache.values()) tex.dispose();
    this.backdropTexCache.clear();
    this.backdropPlane?.geometry.dispose();
    (this.backdropPlane?.material as THREE.Material | undefined)?.dispose();
    this.renderer?.dispose();
  }
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  dstW: number,
  dstH: number,
  scale = 1
): void {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || dstW : source.width || dstW;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || dstH : source.height || dstH;
  const ratio = Math.max(dstW / sw, dstH / sh) * scale;
  const rw = sw * ratio;
  const rh = sh * ratio;
  const dx = (dstW - rw) * 0.5;
  const dy = (dstH - rh) * 0.5;
  ctx.drawImage(source, dx, dy, rw, rh);
}
