/**
 * Unobstructed Center 3D Viewport Stage with Hybrid AI Cutaway layer,
 * unified Thai subtitle styles, and thin 1px broadcast Safe-Zone crosshairs.
 */

import type { StudioStore } from '../state/studio-store.js';
import type { SubtitleStyle } from '../types/project.js';
import { applySubtitleStyleClass, setThaiSubtitleText } from './subtitle-renderer.js';

export interface StageViewportHandles {
  element: HTMLElement;
  canvasMount: HTMLElement;
  setSubtitle: (text: string, style?: SubtitleStyle) => void;
  setCutaway: (url: string | null, progress: number) => void;
}

export function createStageViewport(store: StudioStore): StageViewportHandles {
  const stage = document.createElement('main');
  stage.className = 'ma-stage';

  const frame = document.createElement('div');
  frame.className = 'ma-stage-frame';

  const canvasMount = document.createElement('div');
  canvasMount.className = 'ma-canvas-mount';

  const cutawayImg = document.createElement('img');
  cutawayImg.className = 'ma-cutaway-overlay';
  cutawayImg.alt = '';
  cutawayImg.style.display = 'none';

  const guides = document.createElement('div');
  guides.className = 'ma-guides';
  guides.innerHTML = `
    <div class="ma-guide-box"><span class="ma-guide-label">SAFE ZONE</span></div>
    <div class="ma-guide-cross"></div>
    <div class="ma-guide-icons" aria-hidden="true"><span>♥</span><span>○</span><span>↗</span></div>
  `;

  const subtitle = document.createElement('div');
  subtitle.className = 'ma-stage-subtitle is-cinema-bar';

  frame.append(canvasMount, cutawayImg, guides, subtitle);
  stage.appendChild(frame);

  let lastCutawaySrc = '';

  function sync(): void {
    const s = store.getState();
    const style = s.project.audio?.subtitleStyle ?? 'cinema-bar';
    frame.classList.toggle('is-landscape', s.project.aspectRatio === '16:9');
    guides.style.display = s.safeZoneVisible ? 'block' : 'none';
    applySubtitleStyleClass(subtitle, style);
    if (s.mode === 'actor-lab') {
      setThaiSubtitleText(subtitle, store.getSelectedShot().subtitleTh);
    }
    subtitle.style.display = subtitle.textContent ? 'block' : 'none';
  }

  sync();
  store.subscribe(sync);

  return {
    element: stage,
    canvasMount,
    setSubtitle: (text: string, style?: SubtitleStyle) => {
      if (style) applySubtitleStyleClass(subtitle, style);
      setThaiSubtitleText(subtitle, text);
      subtitle.style.display = text ? 'block' : 'none';
    },
    setCutaway: (url: string | null, progress: number) => {
      if (!url) {
        cutawayImg.style.display = 'none';
        lastCutawaySrc = '';
        return;
      }
      if (lastCutawaySrc !== url) {
        cutawayImg.src = url;
        lastCutawaySrc = url;
      }
      const scale = 1.0 + 0.08 * Math.max(0, Math.min(1, progress));
      cutawayImg.style.transform = `scale(${scale.toFixed(4)})`;
      cutawayImg.style.display = 'block';
    },
  };
}
