/**
 * Zero-chrome headless 3D render view (`?render=1&bridge=http://127.0.0.1:4173`).
 * Renders the EXACT same Three.js SceneEngine as the interactive studio inside
 * `#renderRoot` alongside burned-in Thai subtitles for deterministic MP4 capture.
 */

import { SceneEngine } from '../engine/cutscene-scene.js';
import {
  DEFAULT_DEMO_PROJECT,
  validateProjectJson,
  type EnvelopeData,
  type meGenProject,
} from '../types/project.js';

export async function mountRenderView(container: HTMLElement): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const bridgeParam = params.get('bridge') || 'http://127.0.0.1:4173';
  const bridgeBase = bridgeParam.replace(/\/+$/, '');

  container.innerHTML = '';
  const root = document.createElement('div');
  root.id = 'renderRoot';
  root.style.position = 'relative';
  root.style.width = '100vw';
  root.style.height = '100vh';
  root.style.overflow = 'hidden';
  root.style.background = '#09090b';

  const canvasMount = document.createElement('div');
  canvasMount.style.width = '100%';
  canvasMount.style.height = '100%';

  const subtitle = document.createElement('div');
  subtitle.className = 'ma-render-subtitle';
  subtitle.style.display = 'none';

  root.append(canvasMount, subtitle);
  container.appendChild(root);

  let project: meGenProject = structuredClone(DEFAULT_DEMO_PROJECT);
  const envelopes: Record<string, EnvelopeData> = {};

  try {
    const res = await fetch(`${bridgeBase}/api/project`);
    if (res.ok) {
      const body = (await res.json()) as { ok: boolean; project: unknown };
      const validated = validateProjectJson(body.project);
      if (validated.ok) {
        project = validated.project;
      }
    }
    for (const shot of project.shots) {
      if (shot.voice?.envelopeFile) {
        try {
          const er = await fetch(
            `${bridgeBase}/api/assets/${encodeURI(shot.voice.envelopeFile.replace(/^\/+/, ''))}`
          );
          if (er.ok) {
            envelopes[shot.id] = (await er.json()) as EnvelopeData;
          }
        } catch {
          // ignore missing envelope for silent shot
        }
      }
    }
  } catch {
    // Fallback to DEFAULT_DEMO_PROJECT when previewing ?render=1 offline
  }

  const engine = new SceneEngine(canvasMount, project, {
    onFrame: (info) => {
      subtitle.textContent = info.subtitleTh;
      subtitle.style.display = info.subtitleTh ? 'block' : 'none';
    },
  });
  engine.setEnvelopes(envelopes);
  engine.setMode('cutscene');
  engine.setFreeOrbit(false);
  engine.setPlaying(false);
  engine.renderFrame(0);

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed with system Thai font fallback
    }
  }
  engine.updateProject(project);
  engine.renderFrame(0);

  const win = window as unknown as {
    renderReady?: boolean;
    renderFrame?: (t: number) => void;
    renderProject?: meGenProject;
  };
  win.renderProject = project;
  win.renderFrame = (t: number) => engine.renderFrame(t);
  win.renderReady = true;
}
