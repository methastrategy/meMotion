/**
 * Unobstructed Center 3D Viewport Stage with thin 1px broadcast Safe-Zone crosshairs.
 */

import type { StudioStore } from '../state/studio-store.js';

export interface StageViewportHandles {
  element: HTMLElement;
  canvasMount: HTMLElement;
  setSubtitle: (text: string) => void;
}

export function createStageViewport(store: StudioStore): StageViewportHandles {
  const stage = document.createElement('main');
  stage.className = 'ma-stage';

  const frame = document.createElement('div');
  frame.className = 'ma-stage-frame';

  const canvasMount = document.createElement('div');
  canvasMount.className = 'ma-canvas-mount';

  const guides = document.createElement('div');
  guides.className = 'ma-guides';
  guides.innerHTML = `
    <div class="ma-guide-box"><span class="ma-guide-label">SAFE ZONE</span></div>
    <div class="ma-guide-cross"></div>
    <div class="ma-guide-icons" aria-hidden="true"><span>♥</span><span>○</span><span>↗</span></div>
  `;

  const subtitle = document.createElement('div');
  subtitle.className = 'ma-stage-subtitle';

  frame.append(canvasMount, guides, subtitle);
  stage.appendChild(frame);

  function sync(): void {
    const s = store.getState();
    frame.classList.toggle('is-landscape', s.project.aspectRatio === '16:9');
    guides.style.display = s.safeZoneVisible ? 'block' : 'none';
    if (s.mode === 'actor-lab') {
      subtitle.textContent = store.getSelectedShot().subtitleTh;
    }
    subtitle.style.display = subtitle.textContent ? 'block' : 'none';
  }

  sync();
  store.subscribe(sync);

  return {
    element: stage,
    canvasMount,
    setSubtitle: (text: string) => {
      subtitle.textContent = text;
      subtitle.style.display = text ? 'block' : 'none';
    },
  };
}
