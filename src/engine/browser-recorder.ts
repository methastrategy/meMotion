/**
 * Standalone Browser Canvas + Burned-In Subtitle MediaRecorder Exporter
 * + Shared Thai Subtitle Canvas Compositor (used by Cover Thumbnail PNG too).
 */

import {
  buildTimeline,
  getActiveSegmentAt,
  getTotalDuration,
  type AspectRatio,
  type meGenProject,
  type SubtitleStyle,
} from '../types/project.js';
import type { SceneEngine } from './cutscene-scene.js';
import { segmentThaiTokens } from '../ui/subtitle-renderer.js';

export function wrapThaiLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const rawParagraphs = clean.split(/\n+/);
  const lines: string[] = [];

  for (const para of rawParagraphs) {
    // Prefer Intl.Segmenter word boundaries + Thai compound merging for clean wrapping
    const tokens = segmentThaiTokens(para);

    let current = '';
    for (const tok of tokens) {
      const trial = current + tok;
      if (ctx.measureText(trial).width > maxWidth && current.trim().length > 0) {
        lines.push(current.trim());
        current = tok.trimStart();
      } else {
        current = trial;
      }
    }
    if (current.trim()) lines.push(current.trim());
  }
  return lines.slice(0, 4);
}

export function drawSubtitleOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
  style: SubtitleStyle,
  aspectRatio: AspectRatio
): void {
  const clean = text.trim();
  if (!clean) return;

  const isLand = aspectRatio === '16:9';
  const fontSize = Math.round(isLand ? h * 0.044 : w * 0.045);
  const lineH = Math.round(fontSize * 1.42);
  const maxTextW = Math.round(isLand ? w * 0.78 : w * 0.78);
  const centerX = isLand ? w * 0.5 : w * 0.46;
  const bottomY = Math.round(h * (isLand ? 0.90 : 0.80));

  ctx.save();
  ctx.font = `${style === 'tiktok-bold' ? 800 : 700} ${fontSize}px "IBM Plex Sans Thai", "Leelawadee UI", "Tahoma", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = wrapThaiLines(ctx, clean, maxTextW);
  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  const blockH = lines.length * lineH;
  const startY = bottomY - blockH + lineH * 0.5;
  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));

  if (style === 'cinema-bar') {
    const padX = Math.round(fontSize * 0.6);
    const padY = Math.round(fontSize * 0.35);
    ctx.fillStyle = 'rgba(14, 14, 16, 0.78)';
    roundRect(ctx, centerX - maxLineW * 0.5 - padX, bottomY - blockH - padY, maxLineW + padX * 2, blockH + padY * 2, 12);
    ctx.fill();
    ctx.fillStyle = '#f8f7f4';
    lines.forEach((line, idx) => ctx.fillText(line, centerX, startY + idx * lineH));
  } else if (style === 'tiktok-bold') {
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.22));
    ctx.strokeStyle = 'rgba(9, 9, 12, 0.96)';
    lines.forEach((line, idx) => {
      const y = startY + idx * lineH;
      ctx.strokeText(line, centerX, y);
      ctx.fillStyle = idx === 0 ? '#fde047' : '#ffffff';
      ctx.fillText(line, centerX, y);
    });
  } else {
    // minimal-clean
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#f8f7f4';
    lines.forEach((line, idx) => ctx.fillText(line, centerX, startY + idx * lineH));
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pickSupportedMime(): { mimeType: string; ext: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  // Video-only codec candidates (captureStream produces no audio track).
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.64002A', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return null;
}

export interface BrowserRecordResult {
  blob: Blob;
  mimeType: string;
  ext: 'mp4' | 'webm';
  filename: string;
}

export async function recordProjectInBrowser(
  engine: SceneEngine,
  project: meGenProject,
  opts?: {
    resolution?: '1080p' | '720p';
    resolveAssetUrl?: (path: string) => string;
    onProgress?: (pct: number, currentSec: number, totalSec: number) => void;
    signal?: AbortSignal;
  }
): Promise<BrowserRecordResult> {
  const support = pickSupportedMime();
  if (!support) {
    throw new Error('เบราว์เซอร์นี้ไม่รองรับการบันทึกวิดีโอ MediaRecorder');
  }

  const isLand = project.aspectRatio === '16:9';
  const isDraft = opts?.resolution === '720p';
  const width = isLand ? (isDraft ? 1280 : 1920) : isDraft ? 720 : 1080;
  const height = isLand ? (isDraft ? 720 : 1080) : isDraft ? 1280 : 1920;
  const fps = Math.max(12, Math.min(30, project.fps || 24));
  const totalSec = Math.max(1, getTotalDuration(project.shots, project.shotGapSec ?? 0.25));
  const segs = buildTimeline(project.shots, project.shotGapSec ?? 0.25);
  const resolveUrl = opts?.resolveAssetUrl ?? ((p: string) => p);

  // Preload fullscreen cutaway images AND warm backdrop textures so zero blank frames occur
  const imgCache = new Map<string, HTMLImageElement>();
  for (const shot of project.shots) {
    if (!shot.cutawayImage || shot.cutawayMode === 'backdrop') continue;
    const url = resolveUrl(shot.cutawayImage);
    if (imgCache.has(url)) continue;
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      imgCache.set(url, img);
    } catch {
      // skip broken cutaway image
    }
  }

  const prevMode = engine.getMode();
  const prevFreeOrbit = engine.isFreeOrbit();
  const prevPlaying = engine.isPlaying();

  const composite = document.createElement('canvas');
  composite.width = width;
  composite.height = height;
  composite.style.position = 'fixed';
  composite.style.left = '-99999px';
  composite.style.top = '0';
  composite.style.width = `${width}px`;
  composite.style.height = `${height}px`;
  composite.style.pointerEvents = 'none';
  composite.style.opacity = '0';
  document.body.appendChild(composite);
  const ctx = composite.getContext('2d');
  if (!ctx) {
    composite.remove();
    throw new Error('ไม่สามารถสร้าง Canvas 2D สำหรับบันทึกวิดีโอได้');
  }

  // Use manual requestFrame() pacing when supported so Chromium MP4 MediaRecorder always emits frames.
  const canManualFrame = typeof CanvasCaptureMediaStreamTrack !== 'undefined';
  const stream = composite.captureStream(canManualFrame ? 0 : fps);
  const videoTrack = stream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
  const recorder = new MediaRecorder(stream, {
    mimeType: support.mimeType,
    videoBitsPerSecond: isDraft ? 4_500_000 : 8_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  engine.setMode('cutscene');
  engine.setFreeOrbit(false);
  engine.setPlaying(false);

  // Trigger backdrop texture loads for any backdrop shots before starting recorder
  for (const seg of segs) {
    if (seg.shot.cutawayImage && seg.shot.cutawayMode === 'backdrop') {
      engine.renderFrame(seg.startSec + 0.01);
    }
  }
  await engine.waitForPendingAssets();
  engine.renderFrame(0);

  const subStyle = project.audio?.subtitleStyle ?? 'cinema-bar';

  return new Promise<BrowserRecordResult>((resolve, reject) => {
    let rafId = 0;
    let finished = false;
    let stopping = false;
    const startMs = performance.now();

    const stopAll = () => {
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((tr) => tr.stop());
      composite.remove();
      engine.setMode(prevMode);
      engine.setFreeOrbit(prevFreeOrbit);
      engine.setPlaying(prevPlaying);
    };

    opts?.signal?.addEventListener('abort', () => {
      if (finished || stopping) return;
      stopping = true;
      if (recorder.state !== 'inactive') recorder.stop();
      stopAll();
      finished = true;
      reject(new Error('ยกเลิกการบันทึกวิดีโอแล้ว'));
    });

    recorder.onstop = () => {
      stopAll();
      if (finished) return;
      finished = true;
      const blob = new Blob(chunks, { type: support.mimeType });
      if (blob.size === 0) {
        reject(new Error('เบราว์เซอร์ส่งคืนไฟล์วิดีโอว่าง (0 bytes) — ลองใช้ Local 1080p MP4 หรือเบราว์เซอร์อื่น'));
        return;
      }
      resolve({
        blob,
        mimeType: support.mimeType,
        ext: support.ext,
        filename: `${project.projectId}.${support.ext}`,
      });
    };
    recorder.onerror = (ev) => {
      stopAll();
      if (finished) return;
      finished = true;
      reject(new Error(String((ev as Event & { error?: Error }).error?.message || 'MediaRecorder error')));
    };

    const drawLoop = () => {
      if (finished || stopping) return;
      const tSec = Math.min(totalSec, (performance.now() - startMs) / 1000);
      engine.renderFrame(tSec);

      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, width, height);

      const active = getActiveSegmentAt(segs, tSec);
      const shot = active?.segment.shot ?? null;
      const inGap = active?.inGap ?? false;
      const prog = shot ? Math.max(0, Math.min(1, (active?.localT ?? 0) / Math.max(0.4, shot.durationSec))) : 0;

      const cutawayUrl = shot?.cutawayImage && shot.cutawayMode !== 'backdrop' ? resolveUrl(shot.cutawayImage) : null;
      const cutawayImg = cutawayUrl ? imgCache.get(cutawayUrl) : null;

      if (cutawayImg) {
        const scale = 1.0 + 0.08 * prog;
        const sw = cutawayImg.naturalWidth || width;
        const sh = cutawayImg.naturalHeight || height;
        const r = Math.max(width / sw, height / sh) * scale;
        ctx.drawImage(cutawayImg, (width - sw * r) * 0.5, (height - sh * r) * 0.5, sw * r, sh * r);
      } else {
        const glCanvas = engine.getCanvasElement();
        if (glCanvas) {
          const sw = glCanvas.width || width;
          const sh = glCanvas.height || height;
          const r = Math.max(width / sw, height / sh);
          ctx.drawImage(glCanvas, (width - sw * r) * 0.5, (height - sh * r) * 0.5, sw * r, sh * r);
        }
      }

      if (!inGap && shot?.subtitleTh) {
        drawSubtitleOnCanvas(ctx, width, height, shot.subtitleTh, subStyle, project.aspectRatio);
      }

      videoTrack?.requestFrame?.();
      opts?.onProgress?.(Math.min(100, (tSec / totalSec) * 100), tSec, totalSec);

      if (tSec >= totalSec) {
        stopping = true;
        window.setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, 80);
        return;
      }
      rafId = requestAnimationFrame(drawLoop);
    };

    recorder.start(250);
    drawLoop();
  });
}
