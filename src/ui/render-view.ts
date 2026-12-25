/**
 * Zero-chrome headless 3D render view (`?render=1&bridge=http://127.0.0.1:4173`).
 * Renders the EXACT same Three.js SceneEngine, Hybrid AI Cutaway Ken Burns layer,
 * and unified Thai subtitle styles inside `#renderRoot` for deterministic 1080p MP4 capture.
 */

import { SceneEngine } from '../engine/cutscene-scene.js';
import {
  DEFAULT_DEMO_PROJECT,
  validateProjectJson,
  type EnvelopeData,
  type meGenProject,
} from '../types/project.js';
import { applySubtitleStyleClass, setThaiSubtitleText } from './subtitle-renderer.js';

export const DEFAULT_BRIDGE_URL = 'http://127.0.0.1:4173';

export function sanitizeBridgeUrl(raw: string | null | undefined): string {
  const candidate = (raw || '').trim();
  if (!candidate) return DEFAULT_BRIDGE_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:') return DEFAULT_BRIDGE_URL;
    const host = parsed.hostname.toLowerCase();
    if (host !== '127.0.0.1' && host !== 'localhost') return DEFAULT_BRIDGE_URL;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return DEFAULT_BRIDGE_URL;
  }
}

export async function mountRenderView(container: HTMLElement): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const bridgeBase = sanitizeBridgeUrl(params.get('bridge'));

  const resolveAssetUrl = (relPath: string): string => {
    if (/^(data:|blob:|https?:\/\/)/i.test(relPath)) return relPath;
    return `${bridgeBase}/api/assets/${encodeURI(relPath.replace(/^\/+/, ''))}`;
  };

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

  const cutawayImg = document.createElement('img');
  cutawayImg.className = 'ma-cutaway-overlay';
  cutawayImg.crossOrigin = 'anonymous';
  cutawayImg.alt = '';
  cutawayImg.style.display = 'none';

  const subtitle = document.createElement('div');
  subtitle.className = 'ma-render-subtitle is-cinema-bar';
  subtitle.style.display = 'none';

  root.append(canvasMount, cutawayImg, subtitle);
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
          const er = await fetch(resolveAssetUrl(shot.voice.envelopeFile));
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

  root.classList.toggle('is-landscape', project.aspectRatio === '16:9');
  let lastCutawayUrl = '';
  let pendingImgPromise: Promise<void> = Promise.resolve();

  const engine = new SceneEngine(canvasMount, project, {
    resolveAssetUrl,
    onFrame: (info) => {
      applySubtitleStyleClass(subtitle, info.subtitleStyle);
      setThaiSubtitleText(subtitle, info.subtitleTh);
      subtitle.style.display = info.subtitleTh ? 'block' : 'none';

      if (!info.cutawayUrl) {
        cutawayImg.style.display = 'none';
        lastCutawayUrl = '';
        return;
      }
      if (lastCutawayUrl !== info.cutawayUrl) {
        lastCutawayUrl = info.cutawayUrl;
        pendingImgPromise = new Promise<void>((resolve) => {
          cutawayImg.onload = () => resolve();
          cutawayImg.onerror = () => resolve();
          cutawayImg.src = info.cutawayUrl!;
          if (cutawayImg.complete) resolve();
        });
      }
      const scale = 1.0 + 0.08 * Math.max(0, Math.min(1, info.cutawayProgress));
      cutawayImg.style.transform = `scale(${scale.toFixed(4)})`;
      cutawayImg.style.display = 'block';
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
  await engine.waitForPendingAssets();
  await pendingImgPromise;
  engine.updateProject(project);
  engine.renderFrame(0);

  const win = window as unknown as {
    renderReady?: boolean;
    renderFrame?: (t: number) => void;
    renderProject?: meGenProject;
    __waitCutawayReady?: () => Promise<void>;
  };
  win.renderProject = project;
  win.renderFrame = (t: number) => engine.renderFrame(t);
  win.__waitCutawayReady = async () => {
    await engine.waitForPendingAssets();
    await pendingImgPromise;
  };
  win.renderReady = true;
}
