import { describe, expect, it } from 'vitest';
import {
  DESKTOP_HEIGHT,
  DESKTOP_WIDTH,
  formatTaskbarClock,
  TASKBAR_HEIGHT,
  WORK_HEIGHT,
} from './desktop-stage.js';
import { clamp, computeDefaultWindowRect, WindowChromeController } from './window-chrome.js';

describe('meAnima virtual desktop stage', () => {
  it('locks 1920x1080 virtual monitor with 48px OS taskbar', () => {
    expect(DESKTOP_WIDTH).toBe(1920);
    expect(DESKTOP_HEIGHT).toBe(1080);
    expect(TASKBAR_HEIGHT).toBe(48);
    expect(WORK_HEIGHT).toBe(1032);
  });

  it('formats taskbar clock cleanly with zero-padded time', () => {
    const sample = new Date(2026, 11, 25, 9, 5, 0);
    expect(formatTaskbarClock(sample)).toEqual({ time: '09:05', date: '25/12/2026' });
  });

  it('centers floating default window matching desktop dimensions (1340x840)', () => {
    const rect = computeDefaultWindowRect();
    expect(rect.width).toBe(1340);
    expect(rect.height).toBe(840);
    expect(rect.x).toBe(Math.round((1920 - 1340) / 2));
    expect(rect.y).toBe(Math.round((1032 - 840) / 2));
  });

  it('transitions window state across minimize, maximize/restore, close, and relaunch', async () => {
    const ctrl = new WindowChromeController();
    expect(ctrl.isMaximized()).toBe(true);

    await ctrl.toggleMaximize();
    expect(ctrl.isMaximized()).toBe(false);

    ctrl.minimize();
    expect(ctrl.state.minimized).toBe(true);

    ctrl.toggleFromTaskbar();
    expect(ctrl.state.minimized).toBe(false);

    ctrl.close();
    expect(ctrl.state.closed).toBe(true);

    ctrl.toggleFromTaskbar();
    expect(ctrl.state.closed).toBe(false);
    expect(ctrl.state.minimized).toBe(false);
    expect(ctrl.isMaximized()).toBe(true);

    ctrl.close();
    ctrl.relaunch();
    expect(ctrl.state.closed).toBe(false);
    expect(ctrl.isMaximized()).toBe(true);
  });

  it('clamps values strictly within bounds', () => {
    expect(clamp(-10, 0, 100)).toBe(0);
    expect(clamp(50, 0, 100)).toBe(50);
    expect(clamp(150, 0, 100)).toBe(100);
  });
});
