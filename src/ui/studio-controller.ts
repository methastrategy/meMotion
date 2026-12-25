/**
 * GenFlow Dual-Mode 3-Pane Studio Controller mounted inside `@mecraft/studio-shell`.
 */

import type { StudioShell } from '@mecraft/studio-shell';
import { LocalBridgeClient } from '../bridge/local-bridge.js';
import { SceneEngine, type StudioMode } from '../engine/cutscene-scene.js';
import {
  buildThreeStepPrompts,
  buildTimeline,
  DEFAULT_DEMO_PROJECT,
  getTotalDuration,
  validateProjectJson,
  type ActorExpression,
  type ActorPose,
  type GenFlowProject,
  type RenderJobState,
  type ShotConfig,
  type TtsProvider,
} from '../types/project.js';

export class StudioController {
  private shell: StudioShell;
  private project: GenFlowProject = structuredClone(DEFAULT_DEMO_PROJECT);
  private mode: StudioMode = 'actor-lab';
  private selectedShotId: string;
  private safeZoneVisible = true;
  private blinkEnabled = true;
  private freeOrbit = true;
  private playing = false;
  private showWelcome = true;
  private bridge: LocalBridgeClient;
  private engine: SceneEngine | null = null;
  private renderJob: RenderJobState = { status: 'idle', progress: '', output: null, error: null };
  private busyTts = false;
  private fileInput: HTMLInputElement | null = null;

  // DOM refs
  private leftEl: HTMLElement | null = null;
  private centerEl: HTMLElement | null = null;
  private rightEl: HTMLElement | null = null;
  private canvasFrameEl: HTMLElement | null = null;
  private canvasMountEl: HTMLElement | null = null;
  private subtitleEl: HTMLElement | null = null;
  private safeZoneEl: HTMLElement | null = null;
  private hudDotEl: HTMLElement | null = null;
  private hudTextEl: HTMLElement | null = null;
  private timecodeEl: HTMLElement | null = null;
  private scrubberEl: HTMLInputElement | null = null;
  private playBtnEl: HTMLButtonElement | null = null;
  private welcomeEl: HTMLElement | null = null;

  constructor(shell: StudioShell) {
    this.shell = shell;
    this.selectedShotId = this.project.shots[0].id;
    this.bridge = new LocalBridgeClient('http://127.0.0.1:4173', {
      onProjectChanged: () => { void this.reloadFromBridge(); },
      onRenderStatus: (job) => {
        this.renderJob = job;
        this.renderRightPane();
        if (job.status === 'done') {
          this.toast(`MP4 Render Complete: ${job.output}`, 'success');
        } else if (job.status === 'error') {
          this.toast(`Render Failed: ${job.error}`, 'error');
        }
      },
      onConnectionChange: (online) => {
        this.updateBridgeIndicator(online);
        this.renderRightPane();
      },
    });
  }

  public mount(): void {
    this.leftEl = this.shell.getLeftPane();
    this.centerEl = this.shell.getCenterStage();
    this.rightEl = this.shell.getRightPane();

    this.mountCenterStage();
    this.renderLeftPane();
    this.renderRightPane();
    this.bindHiddenFileInput();

    if (this.canvasMountEl) {
      this.engine = new SceneEngine(this.canvasMountEl, this.project, {
        onFrame: (info) => {
          this.updateTransportHud(info.tSec, info.totalSec, info.subtitleTh);
        },
        onWebglUnavailable: (reason) => {
          if (this.canvasMountEl) {
            this.canvasMountEl.innerHTML = `<div class="gm-webgl-fallback"><strong>WebGL2 Preview Unavailable</strong><span>${escapeHtml(reason)}</span><span>All JSON, Safe-Zone, Prompt Builder, and Bridge controls remain active.</span></div>`;
          }
        },
      });
    }

    // Non-blocking loopback probe (auto-enables bridge mode if running locally)
    void this.tryConnectBridge(true);
  }

  public handleToolAction(toolId: string): void {
    if (toolId === 'mode-actor') {
      this.setMode('actor-lab');
    } else if (toolId === 'mode-cutscene') {
      this.setMode('cutscene');
    } else if (toolId === 'toggle-aspect') {
      this.project.aspectRatio = this.project.aspectRatio === '9:16' ? '16:9' : '9:16';
      this.syncFrameAspect();
      this.renderRightPane();
      void this.persistIfConnected();
    } else if (toolId === 'toggle-safezone') {
      this.safeZoneVisible = !this.safeZoneVisible;
      if (this.safeZoneEl) this.safeZoneEl.style.display = this.safeZoneVisible ? 'block' : 'none';
      this.shell.setToolActive('toggle-safezone', this.safeZoneVisible);
    } else if (toolId === 'prompt-builder') {
      this.openPromptBuilderModal();
    } else if (toolId === 'export-project') {
      this.downloadProjectJson();
    } else if (toolId === 'import-project') {
      this.fileInput?.click();
    } else if (toolId === 'render-mp4') {
      void this.handleExportMp4();
    }
  }

  public dispose(): void {
    this.bridge.disconnect();
    this.engine?.dispose();
    this.fileInput?.remove();
  }

  private getSelectedShot(): ShotConfig {
    return this.project.shots.find((s) => s.id === this.selectedShotId) ?? this.project.shots[0];
  }

  private setMode(mode: StudioMode): void {
    this.mode = mode;
    this.engine?.setMode(mode);
    if (mode === 'cutscene') {
      this.engine?.jumpToShot(this.selectedShotId);
    }
    this.shell.setToolActive('mode-actor', mode === 'actor-lab');
    this.shell.setToolActive('mode-cutscene', mode === 'cutscene');
    this.renderLeftPane();
    this.renderRightPane();
  }

  private mountCenterStage(): void {
    if (!this.centerEl) return;
    this.centerEl.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'gm-stage-wrap';

    const viewportShell = document.createElement('div');
    viewportShell.className = 'gm-viewport-shell';

    const frame = document.createElement('div');
    frame.className = `gm-canvas-frame ${this.project.aspectRatio === '16:9' ? 'is-landscape' : ''}`;

    const mount = document.createElement('div');
    mount.className = 'gm-canvas-mount';
    frame.appendChild(mount);

    const hudPill = document.createElement('div');
    hudPill.className = 'gm-hud-pill';
    const dot = document.createElement('span');
    dot.className = 'gm-dot';
    const hudText = document.createElement('span');
    hudText.textContent = 'Standalone Demo';
    hudPill.append(dot, hudText);
    frame.appendChild(hudPill);

    const safeZone = document.createElement('div');
    safeZone.className = 'gm-safezone';
    safeZone.style.display = this.safeZoneVisible ? 'block' : 'none';
    safeZone.innerHTML = `
      <div class="gm-safezone-right"><span>♥</span><span>💬</span><span>↗</span><span>🎵</span></div>
      <div class="gm-safezone-bottom">TIKTOK SAFE ZONE · KEEP SUBTITLES ABOVE</div>
    `;
    frame.appendChild(safeZone);

    const subtitle = document.createElement('div');
    subtitle.className = 'gm-subtitle-overlay';
    subtitle.textContent = this.getSelectedShot().subtitleTh;
    frame.appendChild(subtitle);

    viewportShell.appendChild(frame);

    // Dismissible Welcome Quick-Start Card (Studio-First UX)
    const welcome = document.createElement('div');
    welcome.className = 'gm-welcome-card';
    welcome.innerHTML = `
      <div class="gm-welcome-title">
        <span>GenFlow 3D Studio</span>
        <button class="gm-close-x" type="button" data-action="dismiss-welcome" aria-label="Close welcome card">×</button>
      </div>
      <p class="gm-welcome-desc">หมุนดูตัวละคร R15 Cel-Shaded เดโมได้ทันทีทางซ้าย — เชื่อมต่อ Local Bridge (<code>127.0.0.1:4173</code>) เมื่อต้องการสร้างเสียงพากย์ไทยและเรนเดอร์ MP4</p>
      <div class="gm-grid-2">
        <button class="gm-btn gm-btn-primary" type="button" data-action="start-cutscene">Play Cutscene</button>
        <button class="gm-btn" type="button" data-action="connect-bridge">Connect Bridge</button>
        <button class="gm-btn" type="button" data-action="open-prompts">3-Step Prompts</button>
        <button class="gm-btn" type="button" data-action="import-json">Import JSON</button>
      </div>
    `;
    welcome.querySelector('[data-action="dismiss-welcome"]')?.addEventListener('click', () => {
      this.showWelcome = false;
      welcome.style.display = 'none';
    });
    welcome.querySelector('[data-action="start-cutscene"]')?.addEventListener('click', () => {
      this.showWelcome = false;
      welcome.style.display = 'none';
      this.setMode('cutscene');
      this.togglePlay(true);
    });
    welcome.querySelector('[data-action="connect-bridge"]')?.addEventListener('click', () => {
      void this.tryConnectBridge(false);
    });
    welcome.querySelector('[data-action="open-prompts"]')?.addEventListener('click', () => {
      this.openPromptBuilderModal();
    });
    welcome.querySelector('[data-action="import-json"]')?.addEventListener('click', () => {
      this.fileInput?.click();
    });
    viewportShell.appendChild(welcome);

    // Bottom Transport Scrubber
    const transport = document.createElement('div');
    transport.className = 'gm-transport';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'gm-btn gm-btn-primary';
    playBtn.textContent = '▶ Play';
    playBtn.addEventListener('click', () => this.togglePlay(!this.playing));

    const orbitBtn = document.createElement('button');
    orbitBtn.type = 'button';
    orbitBtn.className = 'gm-btn gm-btn-active';
    orbitBtn.textContent = 'Orbit: Free';
    orbitBtn.addEventListener('click', () => {
      this.freeOrbit = !this.freeOrbit;
      this.engine?.setFreeOrbit(this.freeOrbit);
      orbitBtn.textContent = this.freeOrbit ? 'Orbit: Free' : 'Orbit: Shot Cam';
      orbitBtn.classList.toggle('gm-btn-active', this.freeOrbit);
    });

    const totalSec = getTotalDuration(this.project.shots);
    const scrubber = document.createElement('input');
    scrubber.type = 'range';
    scrubber.className = 'gm-range';
    scrubber.min = '0';
    scrubber.max = String(Math.max(1, totalSec));
    scrubber.step = '0.04';
    scrubber.value = '0';
    scrubber.setAttribute('aria-label', 'Cutscene timeline scrubber');
    scrubber.addEventListener('input', () => {
      this.togglePlay(false);
      this.engine?.renderFrame(Number(scrubber.value));
    });

    const timecode = document.createElement('div');
    timecode.className = 'gm-timecode';
    timecode.textContent = `0.0s / ${totalSec.toFixed(1)}s`;

    transport.append(playBtn, orbitBtn, scrubber, timecode);
    wrap.append(viewportShell, transport);
    this.centerEl.appendChild(wrap);

    this.canvasFrameEl = frame;
    this.canvasMountEl = mount;
    this.subtitleEl = subtitle;
    this.safeZoneEl = safeZone;
    this.hudDotEl = dot;
    this.hudTextEl = hudText;
    this.scrubberEl = scrubber;
    this.timecodeEl = timecode;
    this.playBtnEl = playBtn;
    this.welcomeEl = welcome;
  }

  private renderLeftPane(): void {
    if (!this.leftEl) return;
    const shot = this.getSelectedShot();
    const totalSec = Math.max(0.1, getTotalDuration(this.project.shots));
    const segments = buildTimeline(this.project.shots);

    this.leftEl.innerHTML = '';
    const pane = document.createElement('div');
    pane.className = 'gm-pane';

    // Stage Mode switcher
    const modeSec = document.createElement('div');
    modeSec.className = 'gm-section';
    modeSec.innerHTML = `<div class="gm-section-title">Workspace Mode</div>`;
    const seg = document.createElement('div');
    seg.className = 'gm-seg';
    const bActor = this.makeBtn('Actor Lab', this.mode === 'actor-lab' ? 'gm-btn-active' : '', () => this.setMode('actor-lab'));
    const bCut = this.makeBtn('Cutscene', this.mode === 'cutscene' ? 'gm-btn-active' : '', () => this.setMode('cutscene'));
    seg.append(bActor, bCut);
    modeSec.appendChild(seg);
    pane.appendChild(modeSec);

    // Pose & Expression Quick Controls
    const rigSec = document.createElement('div');
    rigSec.className = 'gm-section';
    rigSec.innerHTML = `<div class="gm-section-title"><span>Expression & Pose</span></div>`;
    const exprGrid = document.createElement('div');
    exprGrid.className = 'gm-grid-2';
    const expressions: ActorExpression[] = ['neutral', 'shock', 'tense', 'talk'];
    for (const ex of expressions) {
      const btn = this.makeBtn(ex, shot.expression === ex ? 'gm-btn-active' : '', () => {
        shot.expression = ex;
        this.engine?.setPreviewExpression(ex);
        this.engine?.updateProject(this.project);
        this.renderLeftPane();
        void this.persistIfConnected();
      });
      exprGrid.appendChild(btn);
    }
    const poseGrid = document.createElement('div');
    poseGrid.className = 'gm-grid-2';
    const poses: ActorPose[] = ['idle', 'hold-phone', 'look-back', 'fear-crouch'];
    for (const ps of poses) {
      const btn = this.makeBtn(ps, shot.pose === ps ? 'gm-btn-active' : '', () => {
        shot.pose = ps;
        this.engine?.setPreviewPose(ps);
        this.engine?.updateProject(this.project);
        this.renderLeftPane();
        void this.persistIfConnected();
      });
      poseGrid.appendChild(btn);
    }
    const blinkBtn = this.makeBtn(this.blinkEnabled ? 'Blink: ON' : 'Blink: OFF', this.blinkEnabled ? 'gm-btn-active' : '', () => {
      this.blinkEnabled = !this.blinkEnabled;
      this.engine?.setBlinkEnabled(this.blinkEnabled);
      this.renderLeftPane();
    });
    rigSec.append(exprGrid, poseGrid, blinkBtn);
    pane.appendChild(rigSec);

    // Ordered Shot List
    const shotSec = document.createElement('div');
    shotSec.className = 'gm-section';
    const shotHead = document.createElement('div');
    shotHead.className = 'gm-section-title';
    shotHead.innerHTML = `<span>Shots (${this.project.shots.length})</span><span>${totalSec.toFixed(1)}s</span>`;
    shotSec.appendChild(shotHead);

    const list = document.createElement('div');
    list.className = 'gm-shot-list';
    for (const s of segments) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `gm-shot-card ${s.shot.id === this.selectedShotId ? 'is-active' : ''}`;
      const pct = Math.min(100, (s.durationSec / totalSec) * 100);
      card.innerHTML = `
        <div class="gm-shot-head">
          <span>${escapeHtml(s.shot.label)}</span>
          ${s.shot.cameraLockedByUser ? '<span class="gm-badge-lock">CAM LOCKED</span>' : ''}
        </div>
        <div class="gm-shot-meta">
          <span>${escapeHtml(s.shot.id)}</span>
          <span>${s.durationSec.toFixed(1)}s · ${s.shot.durationSource || 'est'}</span>
        </div>
        <div class="gm-shot-bar"><div class="gm-shot-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
      `;
      card.addEventListener('click', () => {
        this.selectedShotId = s.shot.id;
        this.engine?.jumpToShot(s.shot.id);
        this.engine?.setPreviewPose(s.shot.pose);
        this.engine?.setPreviewExpression(s.shot.expression);
        this.renderLeftPane();
        this.renderRightPane();
      });
      list.appendChild(card);
    }

    const addBtn = this.makeBtn('+ Add Shot', '', () => {
      const idx = this.project.shots.length + 1;
      const newShot: ShotConfig = {
        id: `shot-${String(idx).padStart(2, '0')}`,
        label: `New Shot ${idx}`,
        durationSec: 3.5,
        durationSource: 'estimate',
        camera: this.engine?.captureCurrentCamera() ?? { pos: [0.6, 1.4, 2.2], target: [0, 1.15, 0], fov: 42 },
        cameraLockedByUser: false,
        expression: 'neutral',
        pose: 'idle',
        subtitleTh: 'บทพูดภาษาไทยช็อตใหม่',
        voice: {
          provider: 'edge',
          voiceId: 'th-TH-NiwatNeural',
          audioFile: `audio/shot-${String(idx).padStart(2, '0')}.wav`,
          envelopeFile: `audio/shot-${String(idx).padStart(2, '0')}.env.json`,
        },
      };
      this.project.shots.push(newShot);
      this.selectedShotId = newShot.id;
      this.syncTimelineBounds();
      this.renderLeftPane();
      this.renderRightPane();
      void this.persistIfConnected();
    });

    shotSec.append(list, addBtn);
    pane.appendChild(shotSec);
    this.leftEl.appendChild(pane);
  }

  private renderRightPane(): void {
    if (!this.rightEl) return;
    const shot = this.getSelectedShot();
    const online = this.bridge.isConnected();

    this.rightEl.innerHTML = '';
    const pane = document.createElement('div');
    pane.className = 'gm-pane';

    // Director Camera & Critique
    const camSec = document.createElement('div');
    camSec.className = 'gm-section';
    camSec.innerHTML = `<div class="gm-section-title"><span>Director Camera</span><span>${this.project.aspectRatio}</span></div>`;
    const saveCamBtn = this.makeBtn('Save Camera to Shot', 'gm-btn-primary', () => {
      const captured = this.engine?.captureCurrentCamera();
      if (!captured) {
        this.toast('WebGL camera unavailable.', 'warning');
        return;
      }
      shot.camera = captured;
      shot.cameraLockedByUser = true;
      this.renderLeftPane();
      this.renderRightPane();
      void this.persistIfConnected();
      this.toast(`Saved camera lock for ${shot.id}`, 'success');
    });
    const critiqueBtn = this.makeBtn('Copy Frame for AI Critique', '', () => {
      void this.copyFrameForCritique();
    });
    camSec.append(saveCamBtn, critiqueBtn);
    pane.appendChild(camSec);

    // Subtitle & Prop Screen Editor
    const subSec = document.createElement('div');
    subSec.className = 'gm-section';
    subSec.innerHTML = `<div class="gm-section-title"><span>Thai Subtitle & Prop</span><span>${escapeHtml(shot.id)}</span></div>`;

    const subArea = document.createElement('textarea');
    subArea.className = 'gm-textarea';
    subArea.value = shot.subtitleTh;
    subArea.placeholder = 'ซับไตเติ้ลภาษาไทย...';
    subArea.addEventListener('input', () => {
      shot.subtitleTh = subArea.value;
      if (this.subtitleEl) this.subtitleEl.textContent = shot.subtitleTh;
    });
    subArea.addEventListener('change', () => { void this.persistIfConnected(); });

    const durLabel = document.createElement('div');
    durLabel.className = 'gm-label';
    durLabel.innerHTML = `<span>Duration (sec)</span><span>${shot.durationSec.toFixed(1)}s</span>`;
    const durInput = document.createElement('input');
    durInput.type = 'range';
    durInput.className = 'gm-range';
    durInput.min = '1';
    durInput.max = '15';
    durInput.step = '0.2';
    durInput.value = String(shot.durationSec);
    durInput.addEventListener('input', () => {
      shot.durationSec = Number(durInput.value);
      shot.durationSource = 'manual';
      durLabel.innerHTML = `<span>Duration (sec)</span><span>${shot.durationSec.toFixed(1)}s</span>`;
      this.syncTimelineBounds();
    });
    durInput.addEventListener('change', () => {
      this.renderLeftPane();
      void this.persistIfConnected();
    });

    const screenLabel = document.createElement('div');
    screenLabel.className = 'gm-label';
    screenLabel.innerHTML = `<span>Phone Prop Screen Text (lines)</span>`;
    const screenInput = document.createElement('textarea');
    screenInput.className = 'gm-textarea';
    screenInput.value = this.project.actor.propScreenText.join('\n');
    screenInput.addEventListener('change', () => {
      this.project.actor.propScreenText = screenInput.value
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      this.engine?.updateProject(this.project);
      void this.persistIfConnected();
    });

    subSec.append(subArea, durLabel, durInput, screenLabel, screenInput);
    pane.appendChild(subSec);

    // Environment sliders
    const envSec = document.createElement('div');
    envSec.className = 'gm-section';
    envSec.innerHTML = `<div class="gm-section-title">Environment</div>`;

    const rainLabel = document.createElement('div');
    rainLabel.className = 'gm-label';
    rainLabel.innerHTML = `<span>Rain Intensity</span><span>${Math.round(this.project.environment.rainIntensity * 100)}%</span>`;
    const rainInput = document.createElement('input');
    rainInput.type = 'range';
    rainInput.className = 'gm-range';
    rainInput.min = '0';
    rainInput.max = '1';
    rainInput.step = '0.05';
    rainInput.value = String(this.project.environment.rainIntensity);
    rainInput.addEventListener('input', () => {
      this.project.environment.rainIntensity = Number(rainInput.value);
      rainLabel.innerHTML = `<span>Rain Intensity</span><span>${Math.round(this.project.environment.rainIntensity * 100)}%</span>`;
      this.engine?.updateProject(this.project);
    });

    const flickLabel = document.createElement('div');
    flickLabel.className = 'gm-label';
    flickLabel.innerHTML = `<span>Light Flicker</span><span>${Math.round(this.project.environment.flickerStrength * 100)}%</span>`;
    const flickInput = document.createElement('input');
    flickInput.type = 'range';
    flickInput.className = 'gm-range';
    flickInput.min = '0';
    flickInput.max = '1';
    flickInput.step = '0.05';
    flickInput.value = String(this.project.environment.flickerStrength);
    flickInput.addEventListener('input', () => {
      this.project.environment.flickerStrength = Number(flickInput.value);
      flickLabel.innerHTML = `<span>Light Flicker</span><span>${Math.round(this.project.environment.flickerStrength * 100)}%</span>`;
      this.engine?.updateProject(this.project);
    });

    envSec.append(rainLabel, rainInput, flickLabel, flickInput);
    pane.appendChild(envSec);

    // Bridge, Thai TTS & MP4 Export
    const brSec = document.createElement('div');
    brSec.className = 'gm-section';
    brSec.innerHTML = `<div class="gm-section-title"><span>Local Bridge & Export</span><span>${online ? 'ONLINE' : 'STANDALONE'}</span></div>`;

    const provSel = document.createElement('select');
    provSel.className = 'gm-select';
    provSel.innerHTML = `
      <option value="edge">edge-tts (Free Thai Neural)</option>
      <option value="gemini">gemini-api TTS (Expressive)</option>
      <option value="wav">Existing audio/*.wav (Offline)</option>
    `;
    provSel.value = shot.voice?.provider || 'edge';

    const ttsBtn = this.makeBtn(this.busyTts ? 'Generating TTS...' : 'Generate Thai Voiceover', '', () => {
      void this.handleGenerateTts(provSel.value as TtsProvider);
    });
    ttsBtn.disabled = !online || this.busyTts;

    const exportBtn = this.makeBtn(
      this.renderJob.status === 'running' ? 'Rendering MP4...' : 'Export MP4 (render_engine)',
      'gm-btn-primary',
      () => { void this.handleExportMp4(); }
    );
    exportBtn.disabled = !online || this.renderJob.status === 'running';

    const connectBtn = this.makeBtn(online ? 'Reconnect Bridge' : 'Connect 127.0.0.1:4173', '', () => {
      void this.tryConnectBridge(false);
    });

    const jsonRow = document.createElement('div');
    jsonRow.className = 'gm-grid-2';
    jsonRow.append(
      this.makeBtn('Import JSON', '', () => this.fileInput?.click()),
      this.makeBtn('Export JSON', '', () => this.downloadProjectJson())
    );

    brSec.append(provSel, ttsBtn, exportBtn, connectBtn, jsonRow);
    if (this.renderJob.status !== 'idle') {
      const st = document.createElement('div');
      st.className = 'gm-render-status';
      st.textContent = `[${this.renderJob.status}] ${this.renderJob.output || this.renderJob.error || this.renderJob.progress}`;
      brSec.appendChild(st);
    }
    pane.appendChild(brSec);
    this.rightEl.appendChild(pane);
  }

  private togglePlay(play: boolean): void {
    this.playing = play;
    this.engine?.setPlaying(play);
    if (this.playBtnEl) {
      this.playBtnEl.textContent = play ? '❚❚ Pause' : '▶ Play';
    }
  }

  private syncFrameAspect(): void {
    if (this.canvasFrameEl) {
      this.canvasFrameEl.classList.toggle('is-landscape', this.project.aspectRatio === '16:9');
    }
    window.setTimeout(() => this.engine?.resize(), 30);
  }

  private syncTimelineBounds(): void {
    const total = getTotalDuration(this.project.shots);
    if (this.scrubberEl) {
      this.scrubberEl.max = String(Math.max(1, total));
    }
    if (this.timecodeEl) {
      this.timecodeEl.textContent = `0.0s / ${total.toFixed(1)}s`;
    }
  }

  private updateTransportHud(tSec: number, totalSec: number, subtitleTh: string): void {
    if (this.scrubberEl && !this.scrubberEl.matches(':active')) {
      this.scrubberEl.value = String(tSec);
    }
    if (this.timecodeEl) {
      this.timecodeEl.textContent = `${tSec.toFixed(1)}s / ${totalSec.toFixed(1)}s`;
    }
    if (this.subtitleEl && this.mode === 'cutscene') {
      this.subtitleEl.textContent = subtitleTh;
    }
  }

  private updateBridgeIndicator(online: boolean): void {
    if (this.hudDotEl) this.hudDotEl.classList.toggle('is-online', online);
    if (this.hudTextEl) this.hudTextEl.textContent = online ? 'GenFlow Bridge: Live' : 'Standalone Demo';
    this.shell.updateStatus(
      'status-msg',
      online
        ? `meMotion · GenFlow Bridge Connected (${this.bridge.getBaseUrl()})`
        : 'meMotion · Standalone Browser Mode (Local Privacy)'
    );
  }

  private async tryConnectBridge(silent: boolean): Promise<void> {
    const health = await this.bridge.probe(900);
    if (health) {
      if (this.welcomeEl && this.showWelcome) {
        this.welcomeEl.style.display = 'none';
        this.showWelcome = false;
      }
      await this.reloadFromBridge();
      if (!silent) this.toast('Connected to GenFlow Bridge (127.0.0.1:4173)', 'success');
    } else if (!silent) {
      this.toast('Bridge offline — start studio_server.py on 127.0.0.1:4173', 'warning');
    }
  }

  private async reloadFromBridge(): Promise<void> {
    if (!this.bridge.isConnected()) return;
    try {
      const loaded = await this.bridge.fetchProject();
      const validated = validateProjectJson(loaded);
      if (validated.ok) {
        this.project = validated.project;
        this.engine?.updateProject(this.project);
        this.syncFrameAspect();
        this.syncTimelineBounds();
        this.renderLeftPane();
        this.renderRightPane();
        // Fetch any available lip-sync envelopes
        for (const shot of this.project.shots) {
          if (shot.voice?.envelopeFile) {
            const env = await this.bridge.fetchEnvelope(shot.voice.envelopeFile);
            if (env) this.engine?.setEnvelope(shot.id, env);
          }
        }
      }
    } catch {
      // Keep current demo state on transient error
    }
  }

  private async persistIfConnected(): Promise<void> {
    if (!this.bridge.isConnected()) return;
    try {
      await this.bridge.saveProject(this.project);
    } catch (err) {
      this.toast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  }

  private async handleGenerateTts(provider: TtsProvider): Promise<void> {
    if (!this.bridge.isConnected()) return;
    this.busyTts = true;
    this.renderRightPane();
    try {
      await this.bridge.saveProject(this.project);
      await this.bridge.generateTts({ provider });
      await this.reloadFromBridge();
      this.toast(`Thai TTS generated (${provider}) & timeline synced.`, 'success');
    } catch (err) {
      this.toast(err instanceof Error ? err.message : 'TTS failed', 'error');
    } finally {
      this.busyTts = false;
      this.renderRightPane();
    }
  }

  private async handleExportMp4(): Promise<void> {
    if (!this.bridge.isConnected()) {
      this.toast('Connect Local Bridge (127.0.0.1:4173) to export deterministic MP4.', 'warning');
      return;
    }
    try {
      await this.bridge.saveProject(this.project);
      this.renderJob = await this.bridge.startRenderMp4();
      this.renderRightPane();
      this.toast('Started deterministic MP4 render via render_engine.py', 'info');
    } catch (err) {
      this.toast(err instanceof Error ? err.message : 'Render failed', 'error');
    }
  }

  private async copyFrameForCritique(): Promise<void> {
    const dataUrl = this.engine?.captureCleanFramePng();
    if (!dataUrl) {
      this.toast('No WebGL frame available.', 'warning');
      return;
    }
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        this.toast('Clean frame copied to clipboard — paste into AI chat!', 'success');
        return;
      }
    } catch {
      // Fall through to PNG download
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${this.project.projectId}-${this.selectedShotId}.png`;
    a.click();
    this.toast('Downloaded keyframe PNG for AI critique.', 'info');
  }

  private downloadProjectJson(): void {
    const blob = new Blob([JSON.stringify(this.project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.project.projectId}.project.json`;
    a.click();
    URL.revokeObjectURL(url);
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
        const parsed = JSON.parse(await file.text());
        const res = validateProjectJson(parsed);
        if (!res.ok) {
          this.toast(res.error, 'error');
          return;
        }
        this.project = res.project;
        this.selectedShotId = this.project.shots[0].id;
        this.engine?.updateProject(this.project);
        this.syncFrameAspect();
        this.syncTimelineBounds();
        this.renderLeftPane();
        this.renderRightPane();
        this.toast(`Imported ${file.name}`, 'success');
      } catch (err) {
        this.toast(err instanceof Error ? err.message : 'Invalid JSON', 'error');
      } finally {
        input.value = '';
      }
    });
    document.body.appendChild(input);
    this.fileInput = input;
  }

  private openPromptBuilderModal(): void {
    const prompts = buildThreeStepPrompts(this.project);
    const body = document.createElement('div');
    body.style.display = 'flex';
    body.style.flexDirection = 'column';
    body.style.gap = '10px';

    const sections: Array<[string, string]> = [
      ['Step 1 — 3D R15 Actor Studio', prompts.step1],
      ['Step 2 — Cutscene Stage & Thai Subtitles', prompts.step2],
      ['Step 3 — Thai Voiceover & MP4 Render', prompts.step3],
    ];
    for (const [title, text] of sections) {
      const wrap = document.createElement('div');
      wrap.className = 'gm-field';
      const head = document.createElement('div');
      head.className = 'gm-label';
      head.innerHTML = `<strong>${escapeHtml(title)}</strong>`;
      const copyBtn = this.makeBtn('Copy', '', () => {
        navigator.clipboard?.writeText(text).then(() => this.toast(`Copied ${title}`, 'success')).catch(() => {});
      });
      copyBtn.style.padding = '3px 8px';
      head.appendChild(copyBtn);
      const pre = document.createElement('pre');
      pre.className = 'gm-prompt-pre';
      pre.textContent = text;
      wrap.append(head, pre);
      body.appendChild(wrap);
    }

    this.shell.getModalManager().open({
      title: '3-Step /genflow Prompt Builder',
      body,
      size: 'lg',
    });
  }

  private makeBtn(label: string, extraClass: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `gm-btn ${extraClass}`.trim();
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private toast(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info'): void {
    this.shell.getToastManager().show(escapeHtml(message), { type });
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
