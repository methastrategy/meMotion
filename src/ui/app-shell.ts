/**
 * Thin 4-Zone meAnima Studio Orchestrator (`MeAnimaApp`).
 * Wires StudioStore <-> SceneEngine <-> HTMLAudioElement <-> LocalBridgeClient <->
 * BrowserRecorder <-> 4-Step Plain-Thai UI panes (preserving virtual 1920x1080 desktop stage).
 */

import { LocalBridgeClient } from '../bridge/local-bridge.js';
import { recordProjectInBrowser } from '../engine/browser-recorder.js';
import { SceneEngine } from '../engine/cutscene-scene.js';
import { StudioStore, type CreatorStep, type MobileSheet, type StudioMode } from '../state/studio-store.js';
import {
  buildTimeline,
  getActorConfigFromProfile,
  getProjectActors,
  validateProjectJson,
  type ActorProfile,
  type CameraPreset,
  type ShotConfig,
  type TtsProvider,
} from '../types/project.js';
import { CAST_PRESETS } from '../types/story-templates.js';
import {
  applyDesktopStageScale,
  createDesktopTaskbar,
  isTauriEnv,
  type TaskbarHandle,
} from './desktop-stage.js';
import { createHeaderBar } from './header-bar.js';
import { createInspectorPanel, type InspectorHandle } from './inspector-panel.js';
import { applyCameraPresetToShot, createLeftDock } from './left-dock.js';
import { openPromptBuilderModal, openQuickStartModal, showToast } from './modals.js';
import { createStageViewport } from './stage-viewport.js';
import { createTimelineDock } from './timeline-dock.js';
import {
  createDesktopShortcutLayer,
  createResizeHandles,
  WindowChromeController,
} from './window-chrome.js';

export class MeAnimaApp {
  private store: StudioStore;
  private bridge: LocalBridgeClient;
  private windowChrome: WindowChromeController;
  private taskbar: TaskbarHandle | null = null;
  private desktopViewport: HTMLElement | null = null;
  private desktopStage: HTMLElement | null = null;
  private stageResizeObserver: ResizeObserver | null = null;
  private engine: SceneEngine | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioSyncTimer: number | null = null;
  private fileInput: HTMLInputElement | null = null;
  private keyHandler: ((ev: KeyboardEvent) => void) | null = null;
  private unloadHandler: ((ev: BeforeUnloadEvent) => void) | null = null;
  private resizeHandler: (() => void) | null = null;
  private inspector: InspectorHandle | null = null;
  private recordAbort: AbortController | null = null;
  private persistTimer: number | null = null;
  private suppressReloadUntil = 0;
  private didInitialBridgeLoad = false;
  private root: HTMLElement;

  constructor(container: HTMLElement) {
    this.store = new StudioStore();
    this.windowChrome = new WindowChromeController();
    if (typeof Audio !== 'undefined') {
      this.audioEl = new Audio();
      this.audioEl.preload = 'metadata';
    }

    this.bridge = new LocalBridgeClient(this.store.getState().bridgeUrl, {
      onProjectChanged: () => { void this.reloadFromBridge(); },
      onRenderStatus: (job) => {
        this.store.patch({ renderJob: job }, 'render');
        if (job.status === 'done') showToast(`เรนเดอร์ MP4 สำเร็จ: ${job.output}`, 'success');
        if (job.status === 'error') showToast(`เรนเดอร์ไม่สำเร็จ: ${job.error}`, 'error');
      },
      onConnectionChange: (online) => {
        this.store.patch({ bridgeStatus: online ? 'online' : 'standalone' }, 'bridge');
      },
    });

    const resolveAssetUrl = (path: string) => this.bridge.getAssetUrl(path);

    const app = document.createElement('div');
    app.className = 'ma-app';
    app.setAttribute('data-mobile-sheet', 'none');

    const stage = createStageViewport(this.store);
    const timeline = createTimelineDock(this.store, {
      onTogglePlay: () => this.togglePlay(),
      onToggleMute: () => this.toggleMute(),
      onSeek: (t) => this.seekTo(t),
      onJumpShot: (id) => this.selectShot(id),
      onPrevShot: () => this.stepShot(-1),
      onNextShot: () => this.stepShot(1),
    });

    const header = createHeaderBar(this.store, {
      onStepChange: (step) => this.setCreatorStep(step),
      onToggleProMode: () => {
        const next = !this.store.getState().proMode;
        this.store.setProMode(next);
        showToast(next ? 'เปิดโหมดขั้นสูง (Pro)' : 'กลับสู่โหมดใช้งานง่าย', 'info');
      },
      onToggleAspect: () => {
        this.store.updateProject((d) => {
          d.aspectRatio = d.aspectRatio === '9:16' ? '16:9' : '9:16';
        });
        this.engine?.updateProject(this.store.getState().project);
        window.setTimeout(() => this.engine?.resize(), 30);
        void this.persistIfConnected();
      },
      onToggleSafeZone: () => {
        this.store.patch({ safeZoneVisible: !this.store.getState().safeZoneVisible }, 'guides');
      },
      onOpenQuickStart: () => {
        openQuickStartModal(
          () => { void this.connectBridge(false); },
          () => openPromptBuilderModal(this.store.getState().project),
          () => {
            this.store.resetToDemo();
            this.syncEngineProject();
            showToast('รีเซ็ตเป็นโปรเจกต์ตัวอย่างเรียบร้อยแล้ว', 'info');
          }
        );
      },
      onConnectBridge: () => { void this.connectBridge(false); },
      onExportMp4: () => {
        this.inspector?.flushInputs();
        this.setCreatorStep(4);
      },
      onUndo: () => {
        if (this.store.undo()) this.syncEngineProject();
      },
      onRedo: () => {
        if (this.store.redo()) this.syncEngineProject();
      },
      onMinimize: () => this.windowChrome.minimize(),
      onToggleMaximize: () => { void this.windowChrome.toggleMaximize(); },
      onClose: () => this.windowChrome.close(),
    });

    const { rail, dock } = createLeftDock(this.store, {
      onSelectShot: (id) => this.selectShot(id),
      onAddShot: () => this.addShot(),
      onDuplicateShot: (id) => {
        const dup = this.store.duplicateShot(id);
        if (dup) {
          this.selectShot(dup);
          void this.persistIfConnected();
        }
      },
      onDeleteShot: (id) => {
        if (this.store.deleteShot(id)) {
          this.syncEngineProject();
          void this.persistIfConnected();
          showToast(`ลบช็อต ${id} แล้ว`, 'info');
        }
      },
      onMoveShot: (id, delta) => {
        if (this.store.moveShot(id, delta)) {
          this.syncEngineProject();
          void this.persistIfConnected();
        }
      },
      onRenameShot: (id, label) => {
        if (this.store.renameShot(id, label)) {
          this.syncEngineProject();
          void this.persistIfConnected();
        }
      },
      onLoadTemplate: (templateId) => {
        const next = this.store.loadTemplate(templateId);
        if (this.audioEl) { this.audioEl.pause(); this.audioEl.removeAttribute('src'); }
        this.syncEngineProject();
        this.engine?.jumpToShot(next.shots[0].id);
        void this.persistNowIfConnected();
        showToast(`โหลดเทมเพลต "${next.title}" แล้ว`, 'success');
      },
      onOpenEpisode: (episodeId) => {
        if (this.store.openEpisode(episodeId)) {
          if (this.audioEl) { this.audioEl.pause(); this.audioEl.removeAttribute('src'); }
          this.syncEngineProject();
          this.engine?.jumpToShot(this.store.getSelectedShot().id);
          void this.persistNowIfConnected();
          showToast(`เปิดตอน "${this.store.getState().project.title}"`, 'info');
        }
      },
      onDuplicateEpisode: (episodeId) => {
        const dup = this.store.duplicateEpisode(episodeId);
        if (dup) showToast(`คัดลอกเป็น "${dup.title}"`, 'success');
      },
      onDeleteEpisode: (episodeId) => {
        if (this.store.deleteEpisode(episodeId)) {
          this.syncEngineProject();
          showToast('ลบตอนเรียบร้อยแล้ว', 'info');
        }
      },
      onSetPose: (pose, slot) => {
        const sid = this.store.getState().selectedShotId;
        this.store.updateProject((d) => {
          const target = d.shots.find((x) => x.id === sid);
          if (!target) return;
          if (slot === 1) target.secondaryPose = pose;
          else target.pose = pose;
        });
        this.engine?.setActiveActorSlot(slot);
        this.engine?.setPreviewPose(pose);
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      onSetExpression: (expr, slot) => {
        const sid = this.store.getState().selectedShotId;
        this.store.updateProject((d) => {
          const target = d.shots.find((x) => x.id === sid);
          if (!target) return;
          if (slot === 1) target.secondaryExpression = expr;
          else target.expression = expr;
        });
        this.engine?.setActiveActorSlot(slot);
        this.engine?.setPreviewExpression(expr);
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      onToggleBlink: () => {
        const next = !this.store.getState().blinkEnabled;
        this.store.patch({ blinkEnabled: next }, 'actor');
        this.engine?.setBlinkEnabled(next);
      },
      onUpdateActor: () => {
        this.engine?.setActiveActorSlot(this.store.getState().activeActorSlot);
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      onToggleSecondActor: (enabled) => {
        this.store.updateProject((d) => {
          const cur = getProjectActors(d);
          if (enabled && cur.length < 2) {
            cur[0].position = 'left';
            const second: ActorProfile = {
              ...structuredClone(CAST_PRESETS[1]),
              id: 'actor-2',
              position: 'right',
            };
            d.actors = [cur[0], second];
            d.actor = getActorConfigFromProfile(cur[0]);
          } else if (!enabled && cur.length > 1) {
            cur[0].position = 'center';
            d.actors = [cur[0]];
            d.actor = getActorConfigFromProfile(cur[0]);
            this.store.patch({ activeActorSlot: 0 }, 'actor');
          }
        });
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      onApplyCameraPreset: (preset: CameraPreset) => {
        const sid = this.store.getState().selectedShotId;
        const hasTwo = getProjectActors(this.store.getState().project).length > 1;
        this.store.updateProject((d) => {
          const t = d.shots.find((x) => x.id === sid);
          if (t) applyCameraPresetToShot(t, preset, hasTwo);
        });
        this.syncEngineProject();
        this.engine?.jumpToShot(sid);
        void this.persistIfConnected();
      },
      onSetCameraMotion: (motion) => {
        const sid = this.store.getState().selectedShotId;
        this.store.updateProject((d) => {
          const t = d.shots.find((x) => x.id === sid);
          if (t) t.cameraMotion = motion;
        });
        this.store.patch({ freeOrbit: false, mode: 'cutscene' }, 'camera');
        this.engine?.setMode('cutscene');
        this.engine?.setFreeOrbit(false);
        this.syncEngineProject();
        this.engine?.jumpToShot(sid);
        void this.persistIfConnected();
      },
      onSaveCamera: () => this.saveCamera(),
      onToggleOrbit: () => {
        const next = !this.store.getState().freeOrbit;
        this.store.patch({ freeOrbit: next }, 'camera');
        this.engine?.setFreeOrbit(next);
      },
      onCopyCritiqueFrame: () => { void this.copyCritiqueFrame(); },
      onStepChange: (step) => this.setCreatorStep(step),
    });

    this.inspector = createInspectorPanel(this.store, {
      onSaveCamera: () => this.saveCamera(),
      onGenerateTts: (p, v, sid) => { void this.handleGenerateTts(p, v, sid); },
      onExportMp4: () => { void this.handleExportMp4(); },
      onBrowserRecord: () => { void this.handleBrowserRecord(); },
      onCancelBrowserRecord: () => { this.recordAbort?.abort(); },
      onDownloadCover: () => { void this.handleDownloadCover(); },
      onUploadCutaway: (file) => { void this.handleUploadCutaway(file); },
      onUploadAudio: (file) => { void this.handleUploadAudio(file); },
      onClearCutaway: () => {
        const sid = this.store.getState().selectedShotId;
        this.store.updateProject((d) => {
          const t = d.shots.find((x) => x.id === sid);
          if (t) delete t.cutawayImage;
        });
        this.syncEngineProject();
        void this.persistIfConnected();
        showToast('ลบภาพแทรกช็อตนี้แล้ว', 'info');
      },
      onOpenPrompts: () => openPromptBuilderModal(this.store.getState().project),
      onImportJson: () => this.fileInput?.click(),
      onExportJson: () => this.downloadJson(),
      onConnectBridgeUrl: (url) => {
        const clean = url.trim() || 'http://127.0.0.1:4173';
        this.bridge.setBaseUrl(clean);
        this.store.patch({ bridgeUrl: clean }, 'bridge');
        void this.connectBridge(false);
      },
      onProjectMutated: () => {
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      resolveAssetUrl,
      onCopyText: (label, text) => {
        navigator.clipboard?.writeText(text)
          .then(() => showToast(`คัดลอก${label}เรียบร้อยแล้ว`, 'success'))
          .catch(() => showToast(`ไม่สามารถคัดลอก${label}ได้`, 'warn'));
      },
    });

    // Mobile bottom navigation bar (shown strictly at <= 768px)
    const mobileNav = document.createElement('nav');
    mobileNav.className = 'ma-mobile-nav';
    mobileNav.setAttribute('aria-label', 'เมนูมือถือ');
    const sheetItems: Array<{ id: MobileSheet; label: string }> = [
      { id: 'shots', label: '1. บท' },
      { id: 'actor', label: '2. ฉาก' },
      { id: 'inspector', label: '3. เสียง' },
      { id: 'prompts', label: '4. โพสต์' },
    ];
    const mBtns = new Map<MobileSheet, HTMLButtonElement>();
    for (const item of sheetItems) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ma-btn';
      b.textContent = item.label;
      b.addEventListener('click', () => {
        const cur = this.store.getState().mobileSheet;
        this.store.patch({ mobileSheet: cur === item.id ? 'none' : item.id }, 'dock');
      });
      mBtns.set(item.id, b);
      mobileNav.appendChild(b);
    }

    const workspace = document.createElement('div');
    workspace.className = 'ma-workspace';
    workspace.append(rail, dock, stage.element, this.inspector.element);

    app.append(header.element, workspace, timeline.element, mobileNav);
    for (const handle of createResizeHandles()) {
      app.appendChild(handle);
    }

    container.innerHTML = '';
    let shortcutLayer: HTMLElement | null = null;
    if (isTauriEnv()) {
      container.appendChild(app);
    } else {
      const desktopShell = document.createElement('div');
      desktopShell.className = 'ma-desktop-shell';
      const viewport = document.createElement('div');
      viewport.className = 'ma-desktop-viewport';
      const stageEl = document.createElement('div');
      stageEl.className = 'ma-desktop-stage is-simulated';
      const workarea = document.createElement('div');
      workarea.className = 'ma-desktop-workarea';

      shortcutLayer = createDesktopShortcutLayer(() => this.windowChrome.relaunch());
      workarea.append(shortcutLayer, app);

      this.taskbar = createDesktopTaskbar(() => this.windowChrome.toggleFromTaskbar());
      stageEl.append(workarea, this.taskbar.element);
      viewport.appendChild(stageEl);
      desktopShell.appendChild(viewport);
      container.appendChild(desktopShell);

      this.desktopViewport = viewport;
      this.desktopStage = stageEl;
      applyDesktopStageScale(viewport, stageEl);
      if (typeof ResizeObserver !== 'undefined') {
        this.stageResizeObserver = new ResizeObserver(() => {
          applyDesktopStageScale(viewport, stageEl);
          this.engine?.resize();
        });
        this.stageResizeObserver.observe(viewport);
      }
    }
    this.root = app;

    const syncWindowUi = (): void => {
      this.windowChrome.applyToShell(app, shortcutLayer);
      header.setMaximized(this.windowChrome.isMaximized());
      this.taskbar?.updateState({
        minimized: this.windowChrome.state.minimized,
        closed: this.windowChrome.state.closed,
      });
      if (this.desktopViewport && this.desktopStage) {
        applyDesktopStageScale(this.desktopViewport, this.desktopStage);
      }
      window.setTimeout(() => this.engine?.resize(), 30);
    };

    this.windowChrome.bind({
      shell: app,
      header: header.element,
      shortcutLayer,
      onStateChange: syncWindowUi,
      onAfterResize: () => this.engine?.resize(),
    });
    void this.windowChrome.syncNativeState(() => {
      header.setMaximized(this.windowChrome.isMaximized());
    });
    header.setMaximized(this.windowChrome.isMaximized());

    this.store.subscribe((s) => {
      app.setAttribute('data-mobile-sheet', s.mobileSheet);
      for (const [id, btn] of mBtns) {
        btn.classList.toggle('is-active', s.mobileSheet === id);
      }
    });

    this.bindHiddenFileInput();
    this.bindShortcuts();
    this.bindBeforeUnload();
    this.bindResponsiveAutoCollapse();

    this.engine = new SceneEngine(stage.canvasMount, this.store.getState().project, {
      resolveAssetUrl,
      onFrame: (info) => {
        this.store.getState().currentTime = info.tSec;
        timeline.updatePlayhead(info.tSec, info.totalSec);
        stage.setCutaway(info.cutawayUrl, info.cutawayProgress);
        if (this.store.getState().mode === 'cutscene') {
          stage.setSubtitle(info.subtitleTh, info.subtitleStyle);
        }
      },
      onWebglUnavailable: (reason) => {
        const msg = reason.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        stage.canvasMount.innerHTML = `<div class="ma-webgl-fallback"><strong>WebGL2 Preview Unavailable</strong><span>${msg}</span></div>`;
      },
    });

    this.engine.setPreviewPose(this.store.getSelectedShot().pose);
    this.engine.setPreviewExpression(this.store.getSelectedShot().expression);

    const { protocol, hostname } = window.location;
    if (protocol === 'tauri:' || hostname === 'tauri.localhost' || hostname === 'localhost' || hostname === '127.0.0.1') {
      void this.connectBridge(true);
    }
  }

  public getRootElement(): HTMLElement {
    return this.root;
  }

  public dispose(): void {
    this.recordAbort?.abort();
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    if (this.unloadHandler) window.removeEventListener('beforeunload', this.unloadHandler);
    if (this.resizeHandler) window.removeEventListener('resize', this.resizeHandler);
    this.stopAudioClock();
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.audioEl?.pause();
    this.stageResizeObserver?.disconnect();
    this.stageResizeObserver = null;
    this.taskbar?.dispose();
    this.taskbar = null;
    this.windowChrome.dispose();
    this.bridge.disconnect();
    this.engine?.dispose();
    this.fileInput?.remove();
  }

  private setCreatorStep(step: CreatorStep): void {
    this.inspector?.flushInputs();
    this.store.setCreatorStep(step);
    const desiredMode: StudioMode = step >= 3 ? 'cutscene' : 'actor-lab';
    this.engine?.setMode(desiredMode);
    if (desiredMode === 'cutscene') {
      this.engine?.jumpToShot(this.store.getState().selectedShotId);
    } else {
      this.pausePlayback();
    }
  }

  private togglePlay(): void {
    if (this.store.getState().playing) {
      this.pausePlayback();
    } else {
      if (this.store.getState().mode === 'actor-lab') {
        this.store.patch({ mode: 'cutscene', freeOrbit: false }, 'mode');
        this.engine?.setMode('cutscene');
        this.engine?.setFreeOrbit(false);
      }
      this.store.patch({ playing: true }, 'transport');
      this.startAudioIfAvailable();
      this.engine?.setPlaying(true);
    }
  }

  private pausePlayback(): void {
    this.store.patch({ playing: false }, 'transport');
    this.stopAudioClock();
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.audioEl?.pause();
    this.engine?.setPlaying(false);
  }

  private toggleMute(): void {
    const next = !this.store.getState().muted;
    this.store.patch({ muted: next }, 'transport');
    if (this.audioEl) this.audioEl.muted = next;
  }

  private seekTo(tSec: number): void {
    this.pausePlayback();
    this.store.patch({ currentTime: tSec }, 'transport');
    if (this.audioEl && this.audioEl.src) {
      try { this.audioEl.currentTime = tSec; } catch { /* metadata not loaded yet */ }
    }
    this.engine?.renderFrame(tSec);
  }

  private startAudioIfAvailable(): void {
    const s = this.store.getState();
    if (!this.audioEl || !this.bridge.isConnected() || !s.project.masterAudio) return;
    const targetSrc = `${this.bridge.getAssetUrl(s.project.masterAudio)}?v=${s.audioVersion}`;
    if (!this.audioEl.src.endsWith(targetSrc.slice(targetSrc.indexOf('/api/')))) {
      this.audioEl.src = targetSrc;
    }
    this.audioEl.muted = s.muted;
    try { this.audioEl.currentTime = s.currentTime; } catch { /* ignore */ }
    this.audioEl.play().then(() => {
      this.stopAudioClock();
      this.engine?.setPlaying(false);
      this.audioSyncTimer = window.setInterval(() => {
        if (!this.audioEl || this.audioEl.paused || this.audioEl.ended) {
          this.pausePlayback();
          return;
        }
        this.engine?.renderFrame(this.audioEl.currentTime);
      }, 33);
    }).catch(() => {
      this.engine?.setPlaying(true);
    });
  }

  private stopAudioClock(): void {
    if (this.audioSyncTimer !== null) {
      window.clearInterval(this.audioSyncTimer);
      this.audioSyncTimer = null;
    }
  }

  private selectShot(shotId: string): void {
    this.store.patch({ selectedShotId: shotId }, 'shot');
    const shot = this.store.getSelectedShot();
    const slot = this.store.getState().activeActorSlot;
    this.engine?.setActiveActorSlot(slot);
    this.engine?.setPreviewPose(slot === 1 ? shot.secondaryPose ?? 'idle' : shot.pose);
    this.engine?.setPreviewExpression(slot === 1 ? shot.secondaryExpression ?? 'neutral' : shot.expression);
    this.engine?.jumpToShot(shotId);
  }

  private stepShot(delta: number): void {
    const shots = this.store.getState().project.shots;
    if (shots.length === 0) return;
    const idx = shots.findIndex((s) => s.id === this.store.getState().selectedShotId);
    this.selectShot(shots[(idx + delta + shots.length) % shots.length].id);
  }

  private addShot(): void {
    const idx = this.store.getState().project.shots.length + 1;
    const id = `shot-${String(idx).padStart(2, '0')}`;
    const actors = getProjectActors(this.store.getState().project);
    const shot: ShotConfig = {
      id,
      label: `ช็อต ${idx}`,
      durationSec: 4.5,
      durationSource: 'estimate',
      camera: this.engine?.captureCurrentCamera() ?? { pos: [0.6, 1.48, 2.75], target: [0, 1.24, 0], fov: 42 },
      cameraPreset: 'medium',
      cameraMotion: 'slow-push',
      cameraLockedByUser: false,
      speakerId: actors[0].id,
      expression: 'neutral',
      pose: 'talk-gesture',
      sfxCue: 'none',
      subtitleTh: 'บทพูดภาษาไทยช็อตใหม่',
      voice: {
        provider: 'edge',
        voiceId: actors[0].voiceId || 'th-TH-NiwatNeural',
        audioFile: `audio/${id}.wav`,
        envelopeFile: `audio/${id}.env.json`,
      },
    };
    this.store.updateProject((d) => { d.shots.push(shot); });
    this.selectShot(id);
    void this.persistIfConnected();
  }

  private saveCamera(): void {
    const cam = this.engine?.captureCurrentCamera();
    if (!cam) { showToast('ยังไม่มีภาพ WebGL', 'warn'); return; }
    const sid = this.store.getState().selectedShotId;
    this.store.updateProject((d) => {
      const target = d.shots.find((s) => s.id === sid);
      if (target) { target.camera = cam; target.cameraLockedByUser = true; }
    });
    void this.persistIfConnected();
    showToast(`บันทึกมุมกล้องให้ ${sid} แล้ว`, 'success');
  }

  private syncEngineProject(): void {
    this.engine?.updateProject(this.store.getState().project);
    this.engine?.setEnvelopes(this.store.getState().envelopes);
  }

  private async connectBridge(silent: boolean): Promise<void> {
    if (!silent) this.store.patch({ bridgeStatus: 'connecting' }, 'bridge');
    const health = await this.bridge.probe(750);
    if (health) {
      await this.reloadFromBridge();
      if (!silent) showToast('เชื่อมต่อเครื่องมือเรนเดอร์ 1080p สำเร็จ!', 'success');
    } else if (!silent) {
      this.store.patch({ bridgeStatus: 'standalone' }, 'bridge');
      showToast('ยังไม่ได้เปิดเครื่องมือในเครื่อง — รัน npm run studio:live', 'warn');
    }
  }

  private async reloadFromBridge(): Promise<void> {
    if (!this.bridge.isConnected()) return;
    if (Date.now() < this.suppressReloadUntil) return;
    try {
      const raw = await this.bridge.fetchProject();
      const validated = validateProjectJson(raw);
      if (!validated.ok) return;
      this.store.replaceProject(validated.project, false);
      this.store.patch({ audioVersion: Date.now() }, 'ui');
      this.syncEngineProject();
      if (!this.didInitialBridgeLoad && validated.project.shots[0]) {
        this.didInitialBridgeLoad = true;
        this.engine?.jumpToShot(validated.project.shots[0].id);
      }
      for (const s of validated.project.shots) {
        if (s.voice?.envelopeFile) {
          const env = await this.bridge.fetchEnvelope(s.voice.envelopeFile);
          if (env) this.store.setEnvelope(s.id, env);
        }
      }
      this.engine?.setEnvelopes(this.store.getState().envelopes);
      if (this.audioEl && validated.project.masterAudio) {
        this.audioEl.src = `${this.bridge.getAssetUrl(validated.project.masterAudio)}?v=${this.store.getState().audioVersion}`;
      }
    } catch { /* keep local state */ }
  }

  private persistIfConnected(): void {
    if (!this.bridge.isConnected()) return;
    if (this.persistTimer !== null) window.clearTimeout(this.persistTimer);
    this.persistTimer = window.setTimeout(() => {
      this.persistTimer = null;
      void this.persistNowIfConnected();
    }, 300);
  }

  private async persistNowIfConnected(): Promise<void> {
    if (!this.bridge.isConnected()) return;
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.suppressReloadUntil = Date.now() + 1500;
    try {
      await this.bridge.saveProject(this.store.getState().project);
      this.suppressReloadUntil = Date.now() + 1500;
      this.store.markSaved();
    } catch (err) {
      this.suppressReloadUntil = 0;
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  }

  private async handleGenerateTts(provider: TtsProvider | 'auto', voiceId?: string, shotId?: string): Promise<void> {
    if (!this.bridge.isConnected()) return;
    this.store.patch({ busyTts: true }, 'tts');
    try {
      await this.bridge.saveProject(this.store.getState().project);
      const res = (await this.bridge.generateTts({ provider, voiceId, shotId })) as {
        processed?: Array<{ shotId?: string; voiceId?: string; actualVoice?: string }>;
      };
      await this.reloadFromBridge();
      const fallbacks = (res.processed || []).filter(
        (p) => p.actualVoice && p.voiceId && p.actualVoice !== p.voiceId
      );
      if (fallbacks.length > 0) {
        showToast(
          `สร้างเสียงสำเร็จ (ช็อต ${fallbacks.map((f) => f.shotId).join(', ')} ใช้เสียงสำรองชั่วคราว เนื่องจากต้นทางขัดข้อง — อัปโหลด .wav/.mp3 หรือเลือก gemini-api ได้)`,
          'warn'
        );
      } else {
        showToast(shotId ? `พากย์เสียงช็อต ${shotId} เรียบร้อย` : 'พากย์เสียง + ผสมเพลงไร้ลิขสิทธิ์เรียบร้อย!', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'TTS failed', 'error');
    } finally {
      this.store.patch({ busyTts: false }, 'tts');
    }
  }

  private async handleUploadAudio(file: File): Promise<void> {
    if (!this.bridge.isConnected()) {
      showToast('กรุณาเชื่อมต่อ local bridge (npm run studio:live) เพื่ออัปโหลดไฟล์เสียง', 'warn');
      return;
    }
    const sid = this.store.getState().selectedShotId;
    this.store.patch({ busyTts: true }, 'tts');
    try {
      const uploaded = await this.bridge.uploadAudio(file, sid);
      this.store.updateProject((d) => {
        const t = d.shots.find((x) => x.id === sid);
        if (t) {
          t.voice = {
            provider: 'wav',
            voiceId: 'local',
            audioFile: uploaded.path,
            envelopeFile: t.voice?.envelopeFile || `audio/${sid}.env.json`,
          };
        }
      });
      await this.bridge.saveProject(this.store.getState().project);
      await this.bridge.generateTts({ provider: 'wav', shotId: sid });
      await this.reloadFromBridge();
      showToast(`อัปโหลดเสียง "${file.name}" และซิงก์ปากช็อต ${sid} เรียบร้อย`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'อัปโหลดเสียงไม่สำเร็จ', 'error');
    } finally {
      this.store.patch({ busyTts: false }, 'tts');
    }
  }

  private async handleExportMp4(): Promise<void> {
    if (!this.bridge.isConnected()) {
      showToast('เปิด npm run studio:live เพื่อเรนเดอร์ 1080p MP4 หรือกดอัดวิดีโอบนเว็บได้เลย', 'warn');
      return;
    }
    try {
      const s = this.store.getState();
      await this.bridge.saveProject(s.project);
      const needsAudio = !s.project.masterAudio || s.project.shots.some((sh) => sh.durationSource !== 'audio');
      if (needsAudio) {
        this.store.patch({ busyTts: true }, 'tts');
        showToast('กำลังสร้างเสียงพากย์ไทย + ผสมเพลงและ SFX...', 'info');
        await this.bridge.generateTts({ provider: 'auto' });
        await this.reloadFromBridge();
        this.store.patch({ busyTts: false }, 'tts');
      }
      const job = await this.bridge.startRenderMp4({ resolution: s.renderResolution });
      this.store.patch({ renderJob: job }, 'render');
      showToast(`เริ่มเรนเดอร์ MP4 (${s.renderResolution}) แล้ว`, 'info');
    } catch (err) {
      this.store.patch({ busyTts: false }, 'tts');
      showToast(err instanceof Error ? err.message : 'Render failed', 'error');
    }
  }

  private async handleBrowserRecord(): Promise<void> {
    if (!this.engine) {
      showToast('ยังไม่พบภาพ 3D สำหรับบันทึก', 'warn');
      return;
    }
    this.inspector?.flushInputs();
    this.pausePlayback();
    this.recordAbort = new AbortController();
    const s = this.store.getState();
    this.inspector?.setBrowserRecordState({ active: true, pct: 0, text: 'กำลังเตรียมบันทึก...' });
    try {
      const res = await recordProjectInBrowser(this.engine, s.project, {
        resolution: s.renderResolution,
        resolveAssetUrl: (p) => this.bridge.getAssetUrl(p),
        signal: this.recordAbort.signal,
        onProgress: (pct, cur, total) => {
          this.inspector?.setBrowserRecordState({
            active: true,
            pct,
            text: `${pct.toFixed(0)}% (${cur.toFixed(1)} / ${total.toFixed(1)} วิ)`,
          });
        },
      });
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`ดาวน์โหลดวิดีโอ ${res.filename} สำเร็จ!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ', 'warn');
    } finally {
      this.recordAbort = null;
      this.inspector?.setBrowserRecordState({ active: false, pct: 0, text: '' });
    }
  }

  private async handleDownloadCover(): Promise<void> {
    if (!this.engine) return;
    const s = this.store.getState();
    const shot = this.store.getSelectedShot();
    const dataUrl = await this.engine.captureCoverThumbnailPng({
      titleText: s.project.title,
      subtitleText: shot.subtitleTh,
      subtitleStyle: s.project.audio?.subtitleStyle ?? 'tiktok-bold',
    });
    if (!dataUrl) {
      showToast('ไม่สามารถสร้างรูปปกได้', 'warn');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${s.project.projectId}-cover.png`;
    a.click();
    showToast('ดาวน์โหลดรูปปกคลิป (.png) เรียบร้อยแล้ว!', 'success');
  }

  private async handleUploadCutaway(file: File): Promise<void> {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      showToast('รองรับเฉพาะไฟล์ภาพ PNG, JPG, WEBP เท่านั้น', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('ขนาดภาพต้องไม่เกิน 8 MB', 'error');
      return;
    }
    const sid = this.store.getState().selectedShotId;
    try {
      let imageRef = '';
      if (this.bridge.isConnected()) {
        const up = await this.bridge.uploadAsset(file);
        imageRef = up.path;
      } else {
        if (file.size > 3 * 1024 * 1024) {
          showToast('เว็บโหมดแนะนำขนาดภาพไม่เกิน 3 MB (หรือเปิด npm run studio:live)', 'warn');
          return;
        }
        imageRef = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
          reader.readAsDataURL(file);
        });
      }
      this.store.updateProject((d) => {
        const t = d.shots.find((x) => x.id === sid);
        if (t) {
          t.cutawayImage = imageRef;
          t.cutawayMode = t.cutawayMode ?? 'fullscreen';
        }
      });
      this.syncEngineProject();
      void this.persistIfConnected();
      showToast('ใส่ภาพ AI แทรกช็อตนี้เรียบร้อยแล้ว!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'นำเข้าภาพไม่สำเร็จ', 'error');
    }
  }

  private async copyCritiqueFrame(): Promise<void> {
    const dataUrl = this.engine?.captureCleanFramePng();
    if (!dataUrl) { showToast('No WebGL frame available.', 'warn'); return; }
    try {
      const blob = await (await fetch(dataUrl)).blob();
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast('คัดลอกเฟรมภาพเรียบร้อยแล้ว!', 'success');
        return;
      }
    } catch { /* fallback download */ }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${this.store.getState().project.projectId}-${this.store.getState().selectedShotId}.png`;
    a.click();
    showToast('ดาวน์โหลดภาพเฟรม PNG เรียบร้อยแล้ว', 'info');
  }

  private downloadJson(): void {
    this.inspector?.flushInputs();
    this.store.flushDraft();
    const proj = this.store.getState().project;
    const url = URL.createObjectURL(new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${proj.projectId}.project.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.store.markSaved();
    showToast(`บันทึก ${proj.projectId}.project.json แล้ว`, 'success');
  }

  private bindHiddenFileInput(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const res = validateProjectJson(JSON.parse(await file.text()));
        if (!res.ok) { showToast(res.error, 'error'); return; }
        this.store.replaceProject(res.project, false);
        this.syncEngineProject();
        showToast(`นำเข้า ${file.name} แล้ว`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Invalid JSON', 'error');
      } finally {
        input.value = '';
      }
    });
    document.body.appendChild(input);
    this.fileInput = input;
  }

  private bindBeforeUnload(): void {
    this.unloadHandler = (ev: BeforeUnloadEvent) => {
      this.store.flushDraft();
      if (this.store.getState().dirty) {
        ev.preventDefault();
        ev.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', this.unloadHandler);
  }

  private bindResponsiveAutoCollapse(): void {
    const apply = () => {
      if (this.desktopViewport && this.desktopStage) {
        applyDesktopStageScale(this.desktopViewport, this.desktopStage);
      }
      if (isTauriEnv() && window.innerWidth <= 960 && window.innerWidth > 768 && this.store.getState().leftOpen) {
        this.store.patch({ leftOpen: false }, 'dock');
      }
      window.setTimeout(() => this.engine?.resize(), 30);
    };
    this.resizeHandler = apply;
    window.addEventListener('resize', apply);
    apply();
  }

  private bindShortcuts(): void {
    this.keyHandler = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        if (ev.shiftKey) {
          if (this.store.redo()) this.syncEngineProject();
        } else if (this.store.undo()) {
          this.syncEngineProject();
        }
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        this.inspector?.flushInputs();
        if (this.bridge.isConnected()) {
          void this.persistNowIfConnected().then(() => showToast('บันทึกโปรเจกต์ลงเครื่องแล้ว', 'success'));
        } else {
          this.downloadJson();
        }
      } else if (ev.code === 'Space') {
        ev.preventDefault();
        this.togglePlay();
      } else if (ev.key === '1' || ev.key === '2' || ev.key === '3' || ev.key === '4') {
        this.setCreatorStep(Number(ev.key) as CreatorStep);
      } else if (ev.key.toLowerCase() === 'g') {
        this.store.patch({ safeZoneVisible: !this.store.getState().safeZoneVisible }, 'guides');
      } else if (ev.key.toLowerCase() === 's') {
        this.saveCamera();
      } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        const segs = buildTimeline(this.store.getState().project.shots, this.store.getState().project.shotGapSec);
        if (segs.length === 0) return;
        const delta = ev.key === 'ArrowRight' ? 0.25 : -0.25;
        this.seekTo(this.store.getState().currentTime + delta);
      }
    };
    window.addEventListener('keydown', this.keyHandler);
  }
}
