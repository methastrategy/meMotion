/**
 * Unified Window Chrome Controller (matching meIDE's native + simulated web window behavior).
 * Supports minimize, maximize/restore, close, drag-to-move, double-click header, and 8-edge resize.
 */

import { getCurrentWindow } from '@tauri-apps/api/window';
import { getDesktopWorkSize, getStageScale, isTauriEnv } from './desktop-stage.js';

export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WebWindowState {
  maximized: boolean;
  minimized: boolean;
  closed: boolean;
  rect: WindowRect;
}

const DEFAULT_WIN_WIDTH = 1340;
const DEFAULT_WIN_HEIGHT = 840;
const MIN_WIN_WIDTH = 900;
const MIN_WIN_HEIGHT = 600;
const RESIZE_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const;
type ResizeDir = (typeof RESIZE_DIRS)[number];

export const ICON_WIN_MIN =
  '<svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2 6h8"/></svg>';
export const ICON_WIN_MAX =
  '<svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2.2" y="2.2" width="7.6" height="7.6" rx="0.6"/></svg>';
export const ICON_WIN_RESTORE =
  '<svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.15"><rect x="2" y="3.8" width="6.2" height="6.2" rx="0.5"/><path d="M3.8 3.8V2.5a.5.5 0 0 1 .5-.5h5.2a.5.5 0 0 1 .5.5v5.2a.5.5 0 0 1-.5.5H8.2"/></svg>';
export const ICON_WIN_CLOSE =
  '<svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.25"><path d="m2.5 2.5 7 7m0-7-7 7"/></svg>';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeDefaultWindowRect(): WindowRect {
  const { width: vw, height: vh } = getDesktopWorkSize();
  const width = Math.max(Math.min(MIN_WIN_WIDTH, vw), Math.min(DEFAULT_WIN_WIDTH, Math.round(vw * 0.88)));
  const height = Math.max(Math.min(MIN_WIN_HEIGHT, vh), Math.min(DEFAULT_WIN_HEIGHT, Math.round(vh * 0.88)));
  return {
    x: Math.max(12, Math.round((vw - width) / 2)),
    y: Math.max(12, Math.round((vh - height) / 2)),
    width,
    height,
  };
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('button, a, input, select, textarea, .ma-win-controls'));
}

export function createResizeHandles(): HTMLElement[] {
  if (isTauriEnv()) return [];
  return RESIZE_DIRS.map((dir) => {
    const handle = document.createElement('div');
    handle.className = `ma-win-resize-handle dir-${dir}`;
    handle.setAttribute('data-win-resize', dir);
    handle.setAttribute('aria-hidden', 'true');
    return handle;
  });
}

export function createDesktopShortcutLayer(onRelaunch: () => void): HTMLElement {
  const layer = document.createElement('div');
  layer.className = 'ma-desktop-shortcut-layer';
  layer.setAttribute('aria-label', 'Desktop icons');
  layer.style.display = 'none';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ma-desktop-shortcut';
  btn.title = 'Launch meAnima Studio';
  btn.innerHTML = `<img src="./branding/memotion.png" alt="" /><span>meAnima</span>`;
  btn.addEventListener('click', onRelaunch);

  layer.appendChild(btn);
  return layer;
}

export class WindowChromeController {
  public state: WebWindowState = {
    maximized: true,
    minimized: false,
    closed: false,
    rect: computeDefaultWindowRect(),
  };

  private nativeMaximized = true;
  private resizeUnlisten?: () => void;
  private onStateChange: (() => void) | null = null;

  public isMaximized(): boolean {
    return isTauriEnv() ? this.nativeMaximized : this.state.maximized;
  }

  public applyToShell(shell: HTMLElement, shortcutLayer?: HTMLElement | null): void {
    if (isTauriEnv()) return;
    shell.classList.add('ma-web-window');
    shell.classList.toggle('is-maximized', this.state.maximized);
    shell.classList.toggle('is-minimized', this.state.minimized);
    shell.classList.toggle('is-closed', this.state.closed);
    if (shortcutLayer) {
      shortcutLayer.style.display = this.state.closed ? 'flex' : 'none';
    }

    if (this.state.maximized) {
      shell.style.removeProperty('left');
      shell.style.removeProperty('top');
      shell.style.removeProperty('width');
      shell.style.removeProperty('height');
      return;
    }

    const { width: vw, height: vh } = getDesktopWorkSize();
    const width = clamp(this.state.rect.width, Math.min(MIN_WIN_WIDTH, vw), vw);
    const height = clamp(this.state.rect.height, Math.min(MIN_WIN_HEIGHT, vh), vh);
    const x = clamp(this.state.rect.x, 0, Math.max(0, vw - width));
    const y = clamp(this.state.rect.y, 0, Math.max(0, vh - height));
    this.state.rect = { x, y, width, height };
    shell.style.left = `${x}px`;
    shell.style.top = `${y}px`;
    shell.style.width = `${width}px`;
    shell.style.height = `${height}px`;
  }

  public minimize(): void {
    if (isTauriEnv()) {
      void getCurrentWindow().minimize().catch(() => {});
      return;
    }
    this.state.minimized = true;
    this.onStateChange?.();
  }

  public async toggleMaximize(): Promise<void> {
    if (isTauriEnv()) {
      try {
        const win = getCurrentWindow();
        await win.toggleMaximize();
        this.nativeMaximized = await win.isMaximized();
        this.onStateChange?.();
      } catch {
        /* ignore capability or headless errors */
      }
      return;
    }
    this.state.maximized = !this.state.maximized;
    if (!this.state.maximized) {
      this.state.rect = computeDefaultWindowRect();
    }
    this.onStateChange?.();
  }

  public close(): void {
    if (isTauriEnv()) {
      void getCurrentWindow().close().catch(() => {});
      return;
    }
    this.state.closed = true;
    this.state.minimized = false;
    this.onStateChange?.();
  }

  public toggleFromTaskbar(): void {
    if (this.state.closed) {
      this.state.closed = false;
      this.state.minimized = false;
      this.state.maximized = true;
    } else {
      this.state.minimized = !this.state.minimized;
    }
    this.onStateChange?.();
  }

  public relaunch(): void {
    this.state.closed = false;
    this.state.minimized = false;
    this.state.maximized = true;
    this.onStateChange?.();
  }

  public async syncNativeState(onChange: () => void): Promise<void> {
    if (!isTauriEnv()) return;
    try {
      const win = getCurrentWindow();
      this.nativeMaximized = await win.isMaximized();
      if (!this.resizeUnlisten) {
        this.resizeUnlisten = await win.onResized(async () => {
          const next = await win.isMaximized();
          if (next !== this.nativeMaximized) {
            this.nativeMaximized = next;
            onChange();
          }
        });
      }
    } catch {
      /* ignore capability or headless errors */
    }
  }

  public bind(opts: {
    shell: HTMLElement;
    header: HTMLElement;
    shortcutLayer?: HTMLElement | null;
    onStateChange: () => void;
    onAfterResize?: () => void;
  }): void {
    const { shell, header, shortcutLayer, onStateChange, onAfterResize } = opts;
    this.onStateChange = onStateChange;
    this.applyToShell(shell, shortcutLayer);

    header.addEventListener('dblclick', (ev) => {
      if (isInteractiveTarget(ev.target)) return;
      void this.toggleMaximize();
    });

    header.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || isInteractiveTarget(ev.target)) return;
      if (isTauriEnv()) {
        void getCurrentWindow().startDragging().catch(() => {});
        return;
      }
      ev.preventDefault();
      const startX = ev.clientX;
      const startY = ev.clientY;
      let origRect = { ...this.state.rect };
      let restoredFromMax = false;
      const pointerId = ev.pointerId;
      header.setPointerCapture?.(pointerId);

      const onMove = (moveEv: PointerEvent) => {
        const scale = getStageScale(shell);
        const dx = (moveEv.clientX - startX) / scale;
        const dy = (moveEv.clientY - startY) / scale;
        if (this.state.maximized) {
          if (Math.hypot(dx, dy) < 6) return;
          const { width: vw } = getDesktopWorkSize();
          const stage = shell.closest('.ma-desktop-stage') as HTMLElement | null;
          const stageLeft = stage ? stage.getBoundingClientRect().left : 0;
          const stageTop = stage ? stage.getBoundingClientRect().top : 0;
          const pointerX = (moveEv.clientX - stageLeft) / scale;
          const pointerY = (moveEv.clientY - stageTop) / scale;
          const startStageX = (startX - stageLeft) / scale;
          const nextRect = computeDefaultWindowRect();
          const ratio = clamp(startStageX / Math.max(1, vw), 0.1, 0.9);
          nextRect.x = Math.round(pointerX - nextRect.width * ratio);
          nextRect.y = Math.max(0, Math.round(pointerY - 20));
          this.state.maximized = false;
          this.state.rect = nextRect;
          origRect = { ...nextRect };
          restoredFromMax = true;
          this.onStateChange?.();
          onAfterResize?.();
          return;
        }
        this.state.rect.x = origRect.x + (restoredFromMax ? 0 : dx);
        this.state.rect.y = origRect.y + (restoredFromMax ? 0 : dy);
        if (restoredFromMax) {
          origRect = { ...this.state.rect };
          restoredFromMax = false;
        }
        this.applyToShell(shell, shortcutLayer);
      };

      const onUp = () => {
        try { header.releasePointerCapture?.(pointerId); } catch { /* ignore */ }
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    if (isTauriEnv()) return;

    shell.querySelectorAll<HTMLElement>('[data-win-resize]').forEach((handle) => {
      handle.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0 || this.state.maximized) return;
        const dir = handle.dataset.winResize as ResizeDir;
        ev.preventDefault();
        const startX = ev.clientX;
        const startY = ev.clientY;
        const startRect = { ...this.state.rect };
        const pointerId = ev.pointerId;
        handle.setPointerCapture?.(pointerId);
        shell.classList.add('is-resizing');

        const onMove = (moveEv: PointerEvent) => {
          const scale = getStageScale(shell);
          const dx = (moveEv.clientX - startX) / scale;
          const dy = (moveEv.clientY - startY) / scale;
          const { width: vw, height: vh } = getDesktopWorkSize();
          let { x, y, width, height } = startRect;
          if (dir.includes('e')) width = clamp(startRect.width + dx, Math.min(MIN_WIN_WIDTH, vw), vw - x);
          if (dir.includes('s')) height = clamp(startRect.height + dy, Math.min(MIN_WIN_HEIGHT, vh), vh - y);
          if (dir.includes('w')) {
            const nextW = clamp(startRect.width - dx, Math.min(MIN_WIN_WIDTH, vw), startRect.x + startRect.width);
            x = startRect.x + (startRect.width - nextW);
            width = nextW;
          }
          if (dir.includes('n')) {
            const nextH = clamp(startRect.height - dy, Math.min(MIN_WIN_HEIGHT, vh), startRect.y + startRect.height);
            y = startRect.y + (startRect.height - nextH);
            height = nextH;
          }
          this.state.rect = { x, y, width, height };
          this.applyToShell(shell, shortcutLayer);
          onAfterResize?.();
        };

        const onUp = () => {
          try { handle.releasePointerCapture?.(pointerId); } catch { /* ignore */ }
          shell.classList.remove('is-resizing');
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
    });
  }

  public dispose(): void {
    this.resizeUnlisten?.();
    this.resizeUnlisten = undefined;
  }
}
