/**
 * Multi-Lane Cutscene Timeline Dock (Ruler, Shots, Thai Subtitles, RMS Voice Envelope, Amber Playhead).
 */

import type { StudioStore } from '../state/studio-store.js';
import { buildTimeline, getTotalDuration } from '../types/project.js';

export interface TimelineActions {
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onSeek: (tSec: number) => void;
  onJumpShot: (shotId: string) => void;
  onPrevShot: () => void;
  onNextShot: () => void;
}

export function createTimelineDock(
  store: StudioStore,
  actions: TimelineActions
): { element: HTMLElement; updatePlayhead: (tSec: number, totalSec: number) => void } {
  const dock = document.createElement('section');
  dock.className = 'ma-timeline';
  dock.setAttribute('aria-label', 'Cutscene timeline');

  const toolbar = document.createElement('div');
  toolbar.className = 'ma-tl-toolbar';

  const leftGrp = document.createElement('div');
  leftGrp.className = 'ma-tl-group';
  const bPrev = makeBtn('⏮', 'Prev Shot', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onPrevShot);
  const bPlay = makeBtn('▶ Play', 'Play / Pause (Space)', 'ma-btn ma-btn-sm ma-btn-primary', actions.onTogglePlay);
  const bNext = makeBtn('⏭', 'Next Shot', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onNextShot);
  const bMute = makeBtn('🔊', 'Mute / Unmute Voiceover', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onToggleMute);
  const tc = document.createElement('span');
  tc.className = 'ma-tl-tc';
  tc.textContent = '00:00.0 / 00:13.5';
  leftGrp.append(bPrev, bPlay, bNext, bMute, tc);

  const rightGrp = document.createElement('div');
  rightGrp.className = 'ma-tl-group';
  const zOut = makeBtn('−', 'Zoom Out', 'ma-btn ma-btn-sm ma-btn-ghost', () => {
    store.patch({ timelineZoom: Math.max(1, store.getState().timelineZoom - 0.5) }, 'timeline');
  });
  const zIn = makeBtn('+', 'Zoom In', 'ma-btn ma-btn-sm ma-btn-ghost', () => {
    store.patch({ timelineZoom: Math.min(3, store.getState().timelineZoom + 0.5) }, 'timeline');
  });
  const bCollapse = makeBtn('▾', 'Toggle Timeline', 'ma-btn ma-btn-sm ma-btn-ghost', () => {
    store.patch({ timelineOpen: !store.getState().timelineOpen }, 'timeline');
  });
  rightGrp.append(zOut, zIn, bCollapse);
  toolbar.append(leftGrp, rightGrp);

  const body = document.createElement('div');
  body.className = 'ma-tl-body';

  const labels = document.createElement('div');
  labels.className = 'ma-tl-labels';
  labels.innerHTML = `
    <div class="ma-tl-label-ruler"></div>
    <div class="ma-tl-label">Shots</div>
    <div class="ma-tl-label">Subtitles</div>
    <div class="ma-tl-label">Voice RMS</div>
  `;

  const wrap = document.createElement('div');
  wrap.className = 'ma-tl-lanes-wrap';

  const canvas = document.createElement('div');
  canvas.className = 'ma-tl-canvas';

  const ruler = document.createElement('div');
  ruler.className = 'ma-tl-ruler';
  const laneShots = document.createElement('div');
  laneShots.className = 'ma-tl-lane';
  const laneSubs = document.createElement('div');
  laneSubs.className = 'ma-tl-lane';
  const laneAudio = document.createElement('div');
  laneAudio.className = 'ma-tl-lane';

  const playhead = document.createElement('div');
  playhead.className = 'ma-tl-playhead';
  playhead.style.left = '0%';

  canvas.append(ruler, laneShots, laneSubs, laneAudio, playhead);
  wrap.appendChild(canvas);
  body.append(labels, wrap);
  dock.append(toolbar, body);

  let dragging = false;
  function seekFromPointer(ev: PointerEvent): void {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
    const st = store.getState();
    const total = getTotalDuration(st.project.shots, st.project.shotGapSec);
    actions.onSeek(ratio * total);
  }
  canvas.addEventListener('pointerdown', (ev) => {
    dragging = true;
    canvas.setPointerCapture(ev.pointerId);
    seekFromPointer(ev);
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (dragging) seekFromPointer(ev);
  });
  canvas.addEventListener('pointerup', (ev) => {
    dragging = false;
    try { canvas.releasePointerCapture(ev.pointerId); } catch { /* ignore */ }
  });

  function renderLanes(): void {
    const s = store.getState();
    dock.classList.toggle('is-collapsed', !s.timelineOpen);
    body.style.display = s.timelineOpen ? 'flex' : 'none';
    bCollapse.textContent = s.timelineOpen ? '▾' : '▴';
    bPlay.textContent = s.playing ? '❚❚ Pause' : '▶ Play';
    bMute.textContent = s.muted ? '🔇' : '🔊';
    bMute.classList.toggle('is-active', s.muted);

    const total = Math.max(0.5, getTotalDuration(s.project.shots, s.project.shotGapSec));
    canvas.style.width = `${Math.round(s.timelineZoom * 100)}%`;

    ruler.innerHTML = '';
    const tickStep = total > 24 ? 5 : total > 10 ? 2 : 1;
    for (let t = 0; t <= total; t += tickStep) {
      const tick = document.createElement('div');
      tick.className = 'ma-tl-tick';
      tick.style.left = `${(t / total) * 100}%`;
      tick.textContent = `${t}s`;
      ruler.appendChild(tick);
    }

    laneShots.innerHTML = '';
    laneSubs.innerHTML = '';
    laneAudio.innerHTML = '';

    const segs = buildTimeline(s.project.shots, s.project.shotGapSec);
    for (const seg of segs) {
      const leftPct = (seg.startSec / total) * 100;
      const widthPct = Math.max(2, (seg.durationSec / total) * 100);

      const clip = document.createElement('div');
      clip.className = `ma-tl-clip ${seg.shot.id === s.selectedShotId ? 'is-active' : ''}`;
      clip.style.left = `${leftPct}%`;
      clip.style.width = `calc(${widthPct}% - 2px)`;
      clip.innerHTML = `<span>${String(seg.index + 1).padStart(2, '0')} ${escapeHtml(seg.shot.label)}</span>`;
      clip.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        actions.onJumpShot(seg.shot.id);
      });
      laneShots.appendChild(clip);

      const sub = document.createElement('div');
      sub.className = 'ma-tl-clip ma-tl-clip-sub';
      sub.style.left = `${leftPct}%`;
      sub.style.width = `calc(${widthPct}% - 2px)`;
      sub.textContent = seg.shot.subtitleTh || '—';
      laneSubs.appendChild(sub);

      const aud = document.createElement('div');
      aud.className = 'ma-tl-clip ma-tl-clip-sub';
      aud.style.left = `${leftPct}%`;
      aud.style.width = `calc(${widthPct}% - 2px)`;
      const env = s.envelopes[seg.shot.id];
      const bars = document.createElement('div');
      bars.className = 'ma-tl-env-wrap';
      const barCount = Math.min(36, Math.max(10, Math.round(seg.durationSec * 6)));
      for (let i = 0; i < barCount; i++) {
        const bar = document.createElement('div');
        bar.className = 'ma-tl-env-bar';
        const val = env && env.values.length > 0
          ? env.values[Math.floor((i / barCount) * env.values.length)]
          : 0.14 + 0.08 * Math.sin(i * 1.3);
        bar.style.height = `${Math.max(10, Math.round(val * 100))}%`;
        bar.style.opacity = env ? '0.85' : '0.28';
        bars.appendChild(bar);
      }
      aud.appendChild(bars);
      laneAudio.appendChild(aud);
    }
    updatePlayhead(s.currentTime, total);
  }

  function updatePlayhead(tSec: number, totalSec: number): void {
    const safeTotal = Math.max(0.1, totalSec);
    playhead.style.left = `${Math.max(0, Math.min(100, (tSec / safeTotal) * 100))}%`;
    tc.textContent = `${fmtTc(tSec)} / ${fmtTc(safeTotal)}`;
  }

  renderLanes();
  store.subscribe((_s, topic) => {
    if (topic === 'transport') {
      const s = store.getState();
      bPlay.textContent = s.playing ? '❚❚ Pause' : '▶ Play';
      bMute.textContent = s.muted ? '🔇' : '🔊';
      bMute.classList.toggle('is-active', s.muted);
      updatePlayhead(s.currentTime, getTotalDuration(s.project.shots, s.project.shotGapSec));
    } else {
      renderLanes();
    }
  });

  return { element: dock, updatePlayhead };
}

function makeBtn(label: string, title: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = label;
  b.title = title;
  b.addEventListener('click', onClick);
  return b;
}

function fmtTc(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
