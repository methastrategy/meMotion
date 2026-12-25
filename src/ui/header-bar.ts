/**
 * Unified 40px Frameless Studio Header Bar (`decorations: false`).
 * Combines app branding, mode switch, quick actions, bridge dot, and native window controls.
 */

import type { StudioMode, StudioStore } from '../state/studio-store.js';

export interface HeaderActions {
  onModeChange: (mode: StudioMode) => void;
  onToggleAspect: () => void;
  onToggleSafeZone: () => void;
  onOpenQuickStart: () => void;
  onConnectBridge: () => void;
  onExportMp4: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function createHeaderBar(store: StudioStore, actions: HeaderActions): HTMLElement {
  const header = document.createElement('header');
  header.className = 'ma-header';
  header.setAttribute('data-tauri-drag-region', 'true');

  const isTauri =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ || (window as unknown as Record<string, unknown>).__TAURI__);

  const left = document.createElement('div');
  left.className = 'ma-header-left';
  left.setAttribute('data-tauri-drag-region', 'true');
  left.innerHTML = `
    <span class="ma-brand"><span class="ma-brand-mark">A</span><span>meAnima</span></span>
    <span class="ma-sep-v"></span>
    <span class="ma-proj-title" data-role="title"></span>
    <span class="ma-dirty-dot" data-role="dirty" title="Unsaved changes" style="display:none"></span>
  `;

  const center = document.createElement('div');
  center.className = 'ma-header-center';
  const btnActor = makeHeaderBtn('Actor Lab', 'ma-btn ma-btn-sm ma-btn-ghost', () => actions.onModeChange('actor-lab'));
  const btnCut = makeHeaderBtn('Cutscene', 'ma-btn ma-btn-sm ma-btn-ghost', () => actions.onModeChange('cutscene'));
  center.append(btnActor, btnCut);

  const right = document.createElement('div');
  right.className = 'ma-header-right';

  const btnUndo = makeHeaderBtn('↶', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onUndo);
  btnUndo.title = 'Undo (Ctrl+Z)';
  const btnRedo = makeHeaderBtn('↷', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onRedo);
  btnRedo.title = 'Redo (Ctrl+Shift+Z)';

  const btnAspect = makeHeaderBtn('9:16', 'ma-btn ma-btn-sm', actions.onToggleAspect);
  btnAspect.title = 'Switch aspect ratio (9:16 / 16:9)';

  const btnGuide = makeHeaderBtn('Guides', 'ma-btn ma-btn-sm', actions.onToggleSafeZone);
  btnGuide.title = 'Toggle Safe-Zone guides (G)';

  const bridgePill = document.createElement('button');
  bridgePill.type = 'button';
  bridgePill.className = 'ma-status-pill';
  bridgePill.title = 'Click to connect local meGen bridge (127.0.0.1:4173)';
  bridgePill.innerHTML = `<span class="ma-dot" data-role="bdot"></span><span data-role="btxt">Standalone</span>`;
  bridgePill.addEventListener('click', actions.onConnectBridge);

  const btnHelp = makeHeaderBtn('?', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onOpenQuickStart);
  btnHelp.title = 'Quick-Start & Shortcuts';

  const btnExport = makeHeaderBtn('Export MP4', 'ma-btn ma-btn-sm ma-btn-primary', actions.onExportMp4);

  right.append(btnUndo, btnRedo, btnAspect, btnGuide, bridgePill, btnHelp, btnExport);

  if (isTauri) {
    const winCtrls = document.createElement('div');
    winCtrls.className = 'ma-win-controls';
    const bMin = makeWinBtn('─', 'Minimize', '', () => {
      void import('@tauri-apps/api/window').then(({ getCurrentWindow }) => getCurrentWindow().minimize()).catch(() => {});
    });
    const bMax = makeWinBtn('□', 'Maximize', '', () => {
      void import('@tauri-apps/api/window').then(({ getCurrentWindow }) => getCurrentWindow().toggleMaximize()).catch(() => {});
    });
    const bClose = makeWinBtn('✕', 'Close', 'is-close', () => {
      void import('@tauri-apps/api/window').then(({ getCurrentWindow }) => getCurrentWindow().close()).catch(() => {});
    });
    winCtrls.append(bMin, bMax, bClose);
    right.appendChild(winCtrls);
  }

  header.append(left, center, right);

  const titleEl = left.querySelector('[data-role="title"]') as HTMLElement;
  const dirtyEl = left.querySelector('[data-role="dirty"]') as HTMLElement;
  const bDot = bridgePill.querySelector('[data-role="bdot"]') as HTMLElement;
  const bTxt = bridgePill.querySelector('[data-role="btxt"]') as HTMLElement;

  function sync(): void {
    const s = store.getState();
    titleEl.textContent = s.project.title;
    dirtyEl.style.display = s.dirty ? 'inline-block' : 'none';
    btnActor.classList.toggle('is-active', s.mode === 'actor-lab');
    btnCut.classList.toggle('is-active', s.mode === 'cutscene');
    btnAspect.textContent = s.project.aspectRatio;
    btnGuide.classList.toggle('is-active', s.safeZoneVisible);
    btnUndo.disabled = !s.canUndo;
    btnRedo.disabled = !s.canRedo;
    btnExport.disabled = s.bridgeStatus !== 'online' || s.renderJob.status === 'running';
    btnExport.textContent = s.renderJob.status === 'running' ? 'Rendering...' : 'Export MP4';

    bDot.className = 'ma-dot';
    if (s.bridgeStatus === 'online') {
      bDot.classList.add('is-online');
      bTxt.textContent = 'Bridge Live';
    } else if (s.bridgeStatus === 'connecting') {
      bDot.classList.add('is-busy');
      bTxt.textContent = 'Connecting...';
    } else if (s.bridgeStatus === 'error') {
      bTxt.textContent = 'Bridge Error';
    } else {
      bTxt.textContent = 'Standalone';
    }
  }

  sync();
  store.subscribe(sync);
  return header;
}

function makeHeaderBtn(label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function makeWinBtn(label: string, title: string, extra: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `ma-win-btn ${extra}`.trim();
  b.textContent = label;
  b.title = title;
  b.setAttribute('aria-label', title);
  b.addEventListener('click', onClick);
  return b;
}
