/**
 * Thin 4-Zone meAnima Studio Orchestrator (`MeAnimaApp`).
 * Wires StudioStore <-> SceneEngine <-> HTMLAudioElement <-> LocalBridgeClient <-> modular UI panes.
 */

import { LocalBridgeClient } from '../bridge/local-bridge.js';
import { SceneEngine } from '../engine/cutscene-scene.js';
import { StudioStore, type MobileSheet, type StudioMode } from '../state/studio-store.js';
import {
  buildTimeline,
  validateProjectJson,
  type ShotConfig,
  type TtsProvider,
} from '../types/project.js';
import { createHeaderBar } from './header-bar.js';
import { createInspectorPanel } from './inspector-panel.js';
import { createLeftDock } from './left-dock.js';
import { openPromptBuilderModal, openQuickStartModal, showToast } from './modals.js';
import { createStageViewport } from './stage-viewport.js';
import { createTimelineDock } from './timeline-dock.js';

export class MeAnimaApp {
  private store: StudioStore;
  private bridge: LocalBridgeClient;
  private engine: SceneEngine | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioSyncTimer: number | null = null;
  private fileInput: HTMLInputElement | null = null;
  private keyHandler: ((ev: KeyboardEvent) => void) | null = null;
  private unloadHandler: ((ev: BeforeUnloadEvent) => void) | null = null;
  private resizeHandler: (() => void) | null = null;
  private inspectorFlush: () => void = () => {};
  private root: HTMLElement;

  constructor(container: HTMLElement) {
    this.store = new StudioStore();
    if (typeof Audio !== 'undefined') {
      this.audioEl = new Audio();
      this.audioEl.preload = 'metadata';
    }

    this.bridge = new LocalBridgeClient(this.store.getState().bridgeUrl, {
      onProjectChanged: () => { void this.reloadFromBridge(); },
      onRenderStatus: (job) => {
        this.store.patch({ renderJob: job }, 'render');
        if (job.status === 'done') showToast(`3D MP4 complete: ${job.output}`, 'success');
        if (job.status === 'error') showToast(`Render error: ${job.error}`, 'error');
      },
      onConnectionChange: (online) => {
        this.store.patch({ bridgeStatus: online ? 'online' : 'standalone' }, 'bridge');
      },
    });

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
      onModeChange: (m) => this.setMode(m),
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
            showToast('Reset to default Bangkok Night Condo demo.', 'info');
          }
        );
      },
      onConnectBridge: () => { void this.connectBridge(false); },
      onExportMp4: () => {
        this.inspectorFlush();
        void this.handleExportMp4();
      },
      onUndo: () => {
        if (this.store.undo()) this.syncEngineProject();
      },
      onRedo: () => {
        if (this.store.redo()) this.syncEngineProject();
      },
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
          showToast(`Deleted ${id}`, 'info');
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
      onSetPose: (pose) => {
        const sid = this.store.getState().selectedShotId;
        this.store.updateProject((d) => {
          const target = d.shots.find((x) => x.id === sid);
          if (target) target.pose = pose;
        });
        this.engine?.setPreviewPose(pose);
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      onSetExpression: (expr) => {
        const sid = this.store.getState().selectedShotId;
        this.store.updateProject((d) => {
          const target = d.shots.find((x) => x.id === sid);
          if (target) target.expression = expr;
        });
        this.engine?.setPreviewExpression(expr);
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      onToggleBlink: () => {
        const next = !this.store.getState().blinkEnabled;
        this.store.patch({ blinkEnabled: next }, 'actor');
        this.engine?.setBlinkEnabled(next);
      },
      onSetEnvPreset: (preset) => {
        this.store.updateProject((d) => { d.environment.preset = preset; });
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      onUpdateActor: () => {
        this.syncEngineProject();
        void this.persistIfConnected();
      },
      onOpenPrompts: () => openPromptBuilderModal(this.store.getState().project),
      onImportJson: () => this.fileInput?.click(),
      onExportJson: () => this.downloadJson(),
    });

    const inspector = createInspectorPanel(this.store, {
      onSaveCamera: () => this.saveCamera(),
      onCopyCritiqueFrame: () => { void this.copyCritiqueFrame(); },
      onToggleOrbit: () => {
        const next = !this.store.getState().freeOrbit;
        this.store.patch({ freeOrbit: next }, 'camera');
        this.engine?.setFreeOrbit(next);
      },
      onGenerateTts: (p, v, sid) => { void this.handleGenerateTts(p, v, sid); },
      onExportMp4: () => { void this.handleExportMp4(); },
      onProjectMutated: () => {
        this.syncEngineProject();
        void this.persistIfConnected();
      },
    });
    this.inspectorFlush = inspector.flushInputs;

    // Mobile bottom navigation bar (shown strictly at <= 768px)
    const mobileNav = document.createElement('nav');
    mobileNav.className = 'ma-mobile-nav';
    mobileNav.setAttribute('aria-label', 'Mobile panels');
    const sheetItems: Array<{ id: MobileSheet; label: string }> = [
      { id: 'shots', label: 'Shots' },
      { id: 'actor', label: 'Actor' },
      { id: 'inspector', label: 'Edit' },
      { id: 'prompts', label: 'Prompts' },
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
    workspace.append(rail, dock, stage.element, inspector.element);

    app.append(header, workspace, timeline.element, mobileNav);
    container.innerHTML = '';
    container.appendChild(app);
    this.root = app;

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
      onFrame: (info) => {
        this.store.getState().currentTime = info.tSec;
        timeline.updatePlayhead(info.tSec, info.totalSec);
        if (this.store.getState().mode === 'cutscene') {
          stage.setSubtitle(info.subtitleTh);
        }
      },
      onWebglUnavailable: (reason) => {
        const msg = reason.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        stage.canvasMount.innerHTML = `<div class="ma-webgl-fallback"><strong>WebGL2 Preview Unavailable</strong><span>${msg}</span></div>`;
      },
    });

    this.engine.setPreviewPose(this.store.getSelectedShot().pose);
    this.engine.setPreviewExpression(this.store.getSelectedShot().expression);

    // Only auto-probe local bridge on localhost / Tauri (avoids red console error on public HTTPS)
    const { protocol, hostname } = window.location;
    if (protocol === 'tauri:' || hostname === 'tauri.localhost' || hostname === 'localhost' || hostname === '127.0.0.1') {
      void this.connectBridge(true);
    }
  }

  public getRootElement(): HTMLElement {
    return this.root;
  }

  public dispose(): void {
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    if (this.unloadHandler) window.removeEventListener('beforeunload', this.unloadHandler);
    if (this.resizeHandler) window.removeEventListener('resize', this.resizeHandler);
    this.stopAudioClock();
    this.audioEl?.pause();
    this.bridge.disconnect();
    this.engine?.dispose();
    this.fileInput?.remove();
  }

  private setMode(mode: StudioMode): void {
    this.store.patch({ mode }, 'mode');
    this.engine?.setMode(mode);
    if (mode === 'cutscene') {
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
        this.setMode('cutscene');
      }
      this.store.patch({ playing: true }, 'transport');
      this.startAudioIfAvailable();
      this.engine?.setPlaying(true);
    }
  }

  private pausePlayback(): void {
    this.store.patch({ playing: false }, 'transport');
    this.stopAudioClock();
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
      // Autoplay blocked or missing audio — fall back to visual clock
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
    this.engine?.setPreviewPose(shot.pose);
    this.engine?.setPreviewExpression(shot.expression);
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
    const shot: ShotConfig = {
      id,
      label: `Shot ${idx}`,
      durationSec: 3.6,
      durationSource: 'estimate',
      camera: this.engine?.captureCurrentCamera() ?? { pos: [0.8, 1.45, 2.3], target: [0, 1.15, 0], fov: 40 },
      cameraLockedByUser: false,
      expression: 'neutral',
      pose: 'idle',
      subtitleTh: 'บทพูดภาษาไทยช็อตใหม่',
      voice: {
        provider: 'edge',
        voiceId: 'th-TH-NiwatNeural',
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
    if (!cam) { showToast('WebGL camera unavailable.', 'warn'); return; }
    const sid = this.store.getState().selectedShotId;
    this.store.updateProject((d) => {
      const target = d.shots.find((s) => s.id === sid);
      if (target) { target.camera = cam; target.cameraLockedByUser = true; }
    });
    void this.persistIfConnected();
    showToast(`Locked camera on ${sid}`, 'success');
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
      if (!silent) showToast('Connected to meGen bridge (127.0.0.1:4173)', 'success');
    } else if (!silent) {
      this.store.patch({ bridgeStatus: 'standalone' }, 'bridge');
      showToast('Bridge offline — start studio_server.py on 127.0.0.1:4173', 'warn');
    }
  }

  private async reloadFromBridge(): Promise<void> {
    if (!this.bridge.isConnected()) return;
    try {
      const raw = await this.bridge.fetchProject();
      const validated = validateProjectJson(raw);
      if (!validated.ok) return;
      this.store.replaceProject(validated.project, false);
      this.store.patch({ audioVersion: Date.now() }, 'ui');
      this.syncEngineProject();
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

  private async persistIfConnected(): Promise<void> {
    if (!this.bridge.isConnected()) return;
    try {
      await this.bridge.saveProject(this.store.getState().project);
      this.store.markSaved();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  }

  private async handleGenerateTts(provider: TtsProvider, voiceId: string, shotId?: string): Promise<void> {
    if (!this.bridge.isConnected()) return;
    this.store.patch({ busyTts: true }, 'tts');
    try {
      await this.bridge.saveProject(this.store.getState().project);
      await this.bridge.generateTts({ provider, voiceId, shotId });
      await this.reloadFromBridge();
      showToast(shotId ? `Generated TTS for ${shotId} (${voiceId})` : `Generated TTS for all shots (${voiceId})`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'TTS failed', 'error');
    } finally {
      this.store.patch({ busyTts: false }, 'tts');
    }
  }

  private async handleExportMp4(): Promise<void> {
    if (!this.bridge.isConnected()) {
      showToast('Connect local meGen bridge (127.0.0.1:4173) to export real 3D MP4.', 'warn');
      return;
    }
    try {
      await this.bridge.saveProject(this.store.getState().project);
      const job = await this.bridge.startRenderMp4();
      this.store.patch({ renderJob: job }, 'render');
      showToast('Started real 3D MP4 render (?render=1 -> render_engine.py)', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Render failed', 'error');
    }
  }

  private async copyCritiqueFrame(): Promise<void> {
    const dataUrl = this.engine?.captureCleanFramePng();
    if (!dataUrl) { showToast('No WebGL frame available.', 'warn'); return; }
    try {
      const blob = await (await fetch(dataUrl)).blob();
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast('Frame copied — paste into AI chat for critique!', 'success');
        return;
      }
    } catch { /* fallback download */ }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${this.store.getState().project.projectId}-${this.store.getState().selectedShotId}.png`;
    a.click();
    showToast('Downloaded frame PNG for AI critique.', 'info');
  }

  private downloadJson(): void {
    this.inspectorFlush();
    this.store.flushDraft();
    const proj = this.store.getState().project;
    const url = URL.createObjectURL(new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${proj.projectId}.project.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.store.markSaved();
    showToast(`Saved ${proj.projectId}.project.json`, 'success');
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
        showToast(`Imported ${file.name}`, 'success');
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
      if (window.innerWidth <= 960 && window.innerWidth > 768 && this.store.getState().leftOpen) {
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
        this.inspectorFlush();
        if (this.bridge.isConnected()) {
          void this.persistIfConnected().then(() => showToast('Saved project.json to bridge.', 'success'));
        } else {
          this.downloadJson();
        }
      } else if (ev.code === 'Space') {
        ev.preventDefault();
        this.togglePlay();
      } else if (ev.key === '1') {
        this.setMode('actor-lab');
      } else if (ev.key === '2') {
        this.setMode('cutscene');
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
