/**
 * Locked 1920x1080 virtual desktop monitor & OS taskbar for browser preview (matching meIDE).
 * Native Tauri runs unsimulated at 100% x 100% with zero wrapper overhead.
 */

import { isTauri } from '@tauri-apps/api/core';

export const DESKTOP_WIDTH = 1920;
export const DESKTOP_HEIGHT = 1080;
export const TASKBAR_HEIGHT = 48;
export const WORK_HEIGHT = DESKTOP_HEIGHT - TASKBAR_HEIGHT;

const ICON_START =
  '<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="1" width="6.2" height="6.2" rx="1"/><rect x="8.8" y="1" width="6.2" height="6.2" rx="1"/><rect x="1" y="8.8" width="6.2" height="6.2" rx="1"/><rect x="8.8" y="8.8" width="6.2" height="6.2" rx="1"/></svg>';
const ICON_SEARCH =
  '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/></svg>';
const ICON_WIFI =
  '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"><path d="M2 6a9 9 0 0 1 12 0"/><path d="M4.5 8.8a5.5 5.5 0 0 1 7 0"/><path d="M7 11.4a2 2 0 0 1 2 0"/><circle cx="8" cy="13.2" r="0.6" fill="currentColor"/></svg>';
const ICON_SOUND =
  '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M3 6.2h2.4L8.6 3.5v9L5.4 9.8H3z"/><path d="M11 6a3 3 0 0 1 0 4"/></svg>';
const ICON_BATTERY =
  '<svg aria-hidden="true" viewBox="0 0 18 12" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="1" y="2" width="13.5" height="8" rx="1.6"/><rect x="2.8" y="3.8" width="9.8" height="4.4" rx="0.6" fill="currentColor" stroke="none"/><path d="M16.2 4.6v2.8"/></svg>';

export function isTauriEnv(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (isTauri()) return true;
  } catch {
    // Fallback for non-Tauri / jsdom environments
  }
  const win = window as unknown as Record<string, unknown>;
  return Boolean(win.__TAURI_INTERNALS__ || win.__TAURI__);
}

export function getDesktopWorkSize(): { width: number; height: number } {
  if (isTauriEnv()) {
    return {
      width: typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1340,
      height: typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 840,
    };
  }
  return { width: DESKTOP_WIDTH, height: WORK_HEIGHT };
}

export function getStageScale(el: HTMLElement | null): number {
  const stage = el?.closest?.('.ma-desktop-stage') as HTMLElement | null;
  if (!stage) return 1;
  const parsed = Number(stage.getAttribute('data-stage-scale') ?? stage.dataset?.stageScale);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function formatTaskbarClock(date = new Date()): { time: string; date: string } {
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const dateStr = `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
  return { time, date: dateStr };
}

export interface TaskbarHandle {
  element: HTMLElement;
  updateState: (opts: { minimized: boolean; closed: boolean }) => void;
  updateClock: () => void;
  dispose: () => void;
}

export function createDesktopTaskbar(onAppToggle: () => void): TaskbarHandle {
  const bar = document.createElement('footer');
  bar.className = 'ma-os-taskbar';
  bar.setAttribute('aria-label', 'Desktop taskbar');

  const clock = formatTaskbarClock();
  bar.innerHTML = `
    <div class="ma-os-taskbar-spacer" aria-hidden="true"></div>
    <div class="ma-os-taskbar-center">
      <span class="ma-os-static-icon ma-os-start" aria-hidden="true">${ICON_START}</span>
      <span class="ma-os-static-pill" aria-hidden="true">${ICON_SEARCH}<span>Search</span></span>
      <button type="button" class="ma-os-app-btn is-active" data-role="app-toggle" title="Minimize meAnima Studio" aria-label="Minimize meAnima Studio" aria-pressed="true">
        <img src="./branding/memotion.png" alt="meAnima" />
        <span class="ma-os-app-dot" aria-hidden="true"></span>
      </button>
    </div>
    <div class="ma-os-taskbar-tray" aria-hidden="true">
      <span class="ma-os-tray-lang">ENG</span>
      <span class="ma-os-tray-icons">${ICON_WIFI}${ICON_SOUND}${ICON_BATTERY}</span>
      <span class="ma-os-tray-clock">
        <strong data-role="clock-time">${clock.time}</strong>
        <small data-role="clock-date">${clock.date}</small>
      </span>
    </div>
  `;

  const toggleBtn = bar.querySelector('[data-role="app-toggle"]') as HTMLButtonElement;
  const timeEl = bar.querySelector('[data-role="clock-time"]') as HTMLElement;
  const dateEl = bar.querySelector('[data-role="clock-date"]') as HTMLElement;
  toggleBtn.addEventListener('click', onAppToggle);

  function updateState({ minimized, closed }: { minimized: boolean; closed: boolean }): void {
    toggleBtn.classList.toggle('is-active', !minimized && !closed);
    toggleBtn.classList.toggle('is-minimized', minimized && !closed);
    toggleBtn.classList.toggle('is-closed', closed);
    toggleBtn.setAttribute('aria-pressed', String(!minimized && !closed));
    const label = closed
      ? 'Launch meAnima Studio'
      : minimized
        ? 'Restore meAnima Studio'
        : 'Minimize meAnima Studio';
    toggleBtn.title = label;
    toggleBtn.setAttribute('aria-label', label);
  }

  function updateClock(): void {
    const next = formatTaskbarClock();
    timeEl.textContent = next.time;
    dateEl.textContent = next.date;
  }

  const timer = window.setInterval(updateClock, 30_000);

  return {
    element: bar,
    updateState,
    updateClock,
    dispose: () => window.clearInterval(timer),
  };
}

export function applyDesktopStageScale(viewport: HTMLElement, stage: HTMLElement): number {
  if (isTauriEnv()) {
    stage.classList.remove('is-simulated');
    stage.setAttribute('data-stage-scale', '1');
    stage.style.width = '100%';
    stage.style.height = '100%';
    stage.style.transform = '';
    return 1;
  }

  const rect = viewport.getBoundingClientRect();
  const availW = Math.max(240, rect.width || window.innerWidth || DESKTOP_WIDTH);
  const availH = Math.max(180, rect.height || window.innerHeight || DESKTOP_HEIGHT);
  const scale = Math.max(0.15, Math.min(availW / DESKTOP_WIDTH, availH / DESKTOP_HEIGHT, 1));

  stage.classList.add('is-simulated');
  stage.setAttribute('data-stage-scale', String(scale));
  stage.setAttribute('data-stage-width', String(DESKTOP_WIDTH));
  stage.setAttribute('data-stage-height', String(DESKTOP_HEIGHT));
  stage.style.width = `${DESKTOP_WIDTH}px`;
  stage.style.height = `${DESKTOP_HEIGHT}px`;
  stage.style.transform = `scale(${scale})`;
  return scale;
}
