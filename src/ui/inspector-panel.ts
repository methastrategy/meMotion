/**
 * Flat Hairline Right Inspector with live flush, Thai voice selector (Niwat / Premwadee),
 * per-shot TTS generation, and shotGapSec sync control.
 */

import type { StudioStore } from '../state/studio-store.js';
import type { TtsProvider } from '../types/project.js';

export interface InspectorActions {
  onSaveCamera: () => void;
  onCopyCritiqueFrame: () => void;
  onToggleOrbit: () => void;
  onGenerateTts: (provider: TtsProvider, voiceId: string, shotId?: string) => void;
  onExportMp4: () => void;
  onProjectMutated: () => void;
}

const VOICE_OPTIONS: Array<{ provider: TtsProvider; voiceId: string; label: string }> = [
  { provider: 'edge', voiceId: 'th-TH-NiwatNeural', label: 'Niwat · ชาย (edge-tts)' },
  { provider: 'edge', voiceId: 'th-TH-PremwadeeNeural', label: 'Premwadee · หญิง (edge-tts)' },
  { provider: 'gemini', voiceId: 'Kore', label: 'Kore (gemini-api)' },
  { provider: 'gemini', voiceId: 'Puck', label: 'Puck (gemini-api)' },
  { provider: 'wav', voiceId: 'local', label: 'Local audio/*.wav (Offline)' },
];

export function createInspectorPanel(
  store: StudioStore,
  actions: InspectorActions
): { element: HTMLElement; flushInputs: () => void } {
  const panel = document.createElement('aside');
  panel.className = 'ma-inspector';
  panel.setAttribute('aria-label', 'Director inspector');

  let lastSignature = '';
  let activeSubArea: HTMLTextAreaElement | null = null;
  let activePropArea: HTMLTextAreaElement | null = null;
  let activeShotIdForFlush = '';

  function flushInputs(): void {
    let changed = false;
    if (activeSubArea && activeShotIdForFlush) {
      const target = store.getState().project.shots.find((s) => s.id === activeShotIdForFlush);
      if (target && target.subtitleTh !== activeSubArea.value) {
        const val = activeSubArea.value;
        store.updateProject((d) => {
          const t = d.shots.find((x) => x.id === activeShotIdForFlush);
          if (t) t.subtitleTh = val;
        });
        changed = true;
      }
    }
    if (activePropArea) {
      const nextLines = activePropArea.value.split('\n').map((l) => l.trim()).filter(Boolean);
      const curLines = store.getState().project.actor.propScreenText;
      if (JSON.stringify(nextLines) !== JSON.stringify(curLines)) {
        store.updateProject((d) => { d.actor.propScreenText = nextLines; });
        changed = true;
      }
    }
    if (changed) actions.onProjectMutated();
  }

  function render(force = false): void {
    const s = store.getState();
    const shot = store.getSelectedShot();
    const sig = `${shot.id}|${s.freeOrbit}|${s.bridgeStatus}|${s.busyTts}|${s.renderJob.status}|${s.project.aspectRatio}|${shot.cameraLockedByUser}|${s.project.shotGapSec}|${shot.voice?.voiceId}`;
    if (!force && sig === lastSignature) return;
    lastSignature = sig;
    activeShotIdForFlush = shot.id;

    panel.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'ma-dock-head';
    head.innerHTML = `<span>Inspector</span><span class="ma-mono-val">${escapeHtml(shot.id)}</span>`;
    panel.appendChild(head);

    // 1. Camera Section
    const camBody = document.createElement('div');
    camBody.className = 'ma-insp-body';
    const orbitBtn = makeBtn(
      s.freeOrbit ? 'Orbit: Free' : 'Orbit: Locked Cam',
      `ma-btn ma-btn-block ${s.freeOrbit ? 'is-active' : ''}`,
      actions.onToggleOrbit
    );
    const saveCamBtn = makeBtn(
      shot.cameraLockedByUser ? 'Update Locked Camera' : 'Save Camera to Shot',
      'ma-btn ma-btn-primary ma-btn-block',
      actions.onSaveCamera
    );
    const critiqueBtn = makeBtn('Copy Frame for AI Critique', 'ma-btn ma-btn-block', actions.onCopyCritiqueFrame);
    const camCoords = document.createElement('div');
    camCoords.className = 'ma-label';
    camCoords.innerHTML = `<span>FOV ${shot.camera.fov}°</span><span class="ma-mono-val">${shot.camera.pos.map((v) => v.toFixed(1)).join(', ')}</span>`;
    camBody.append(saveCamBtn, orbitBtn, critiqueBtn, camCoords);
    panel.appendChild(makeSection('Camera & Framing', camBody, true));

    // 2. Subtitle, Duration & Shot Gap Section
    const subBody = document.createElement('div');
    subBody.className = 'ma-insp-body';
    const subArea = document.createElement('textarea');
    subArea.className = 'ma-textarea';
    subArea.value = shot.subtitleTh;
    subArea.placeholder = 'บทพูด/ซับไตเติ้ลภาษาไทย...';
    activeSubArea = subArea;
    subArea.addEventListener('input', () => {
      store.updateProject((d) => {
        const target = d.shots.find((x) => x.id === shot.id);
        if (target) target.subtitleTh = subArea.value;
      }, false);
      actions.onProjectMutated();
    });

    const durVal = document.createElement('span');
    durVal.className = 'ma-mono-val';
    durVal.textContent = `${shot.durationSec.toFixed(1)}s`;
    const durLbl = document.createElement('div');
    durLbl.className = 'ma-label';
    durLbl.append(textSpan('Shot Duration'), durVal);
    const durRange = document.createElement('input');
    durRange.type = 'range';
    durRange.className = 'ma-range';
    durRange.min = '1';
    durRange.max = '15';
    durRange.step = '0.2';
    durRange.value = String(shot.durationSec);
    durRange.addEventListener('input', () => { durVal.textContent = `${Number(durRange.value).toFixed(1)}s`; });
    durRange.addEventListener('change', () => {
      store.updateProject((d) => {
        const target = d.shots.find((x) => x.id === shot.id);
        if (target) {
          target.durationSec = Number(durRange.value);
          target.durationSource = 'manual';
        }
      });
      actions.onProjectMutated();
    });

    const gapVal = document.createElement('span');
    gapVal.className = 'ma-mono-val';
    gapVal.textContent = `${(s.project.shotGapSec ?? 0.25).toFixed(2)}s`;
    const gapLbl = document.createElement('div');
    gapLbl.className = 'ma-label';
    gapLbl.append(textSpan('Inter-Shot Gap'), gapVal);
    const gapRange = document.createElement('input');
    gapRange.type = 'range';
    gapRange.className = 'ma-range';
    gapRange.min = '0';
    gapRange.max = '1.5';
    gapRange.step = '0.05';
    gapRange.value = String(s.project.shotGapSec ?? 0.25);
    gapRange.addEventListener('input', () => { gapVal.textContent = `${Number(gapRange.value).toFixed(2)}s`; });
    gapRange.addEventListener('change', () => {
      store.updateProject((d) => { d.shotGapSec = Number(gapRange.value); });
      actions.onProjectMutated();
    });

    subBody.append(subArea, durLbl, durRange, gapLbl, gapRange);
    panel.appendChild(makeSection('Subtitle & Timing', subBody, true));

    // 3. Atmosphere Section (collapsed by default to keep Export above the fold)
    const envBody = document.createElement('div');
    envBody.className = 'ma-insp-body';
    envBody.append(
      makeSlider('Rain Intensity', s.project.environment.rainIntensity, (v) => {
        store.updateProject((d) => { d.environment.rainIntensity = v; }, false);
        actions.onProjectMutated();
      }),
      makeSlider('Light Flicker', s.project.environment.flickerStrength, (v) => {
        store.updateProject((d) => { d.environment.flickerStrength = v; }, false);
        actions.onProjectMutated();
      })
    );
    panel.appendChild(makeSection('Atmosphere', envBody, false));

    // 4. Phone Prop Screen Text
    const propBody = document.createElement('div');
    propBody.className = 'ma-insp-body';
    const propArea = document.createElement('textarea');
    propArea.className = 'ma-textarea';
    propArea.value = s.project.actor.propScreenText.join('\n');
    activePropArea = propArea;
    propArea.addEventListener('input', () => {
      store.updateProject((d) => {
        d.actor.propScreenText = propArea.value.split('\n').map((l) => l.trim()).filter(Boolean);
      }, false);
      actions.onProjectMutated();
    });
    propBody.append(propArea);
    panel.appendChild(makeSection('Phone Prop Screen', propBody, false));

    // 5. Thai Voiceover & Real 3D MP4 Render
    const outBody = document.createElement('div');
    outBody.className = 'ma-insp-body';
    const online = s.bridgeStatus === 'online';
    const voiceSel = document.createElement('select');
    voiceSel.className = 'ma-select';
    for (const opt of VOICE_OPTIONS) {
      const o = document.createElement('option');
      o.value = `${opt.provider}|${opt.voiceId}`;
      o.textContent = opt.label;
      voiceSel.appendChild(o);
    }
    const currentVoiceKey = `${shot.voice?.provider || 'edge'}|${shot.voice?.voiceId || 'th-TH-NiwatNeural'}`;
    voiceSel.value = VOICE_OPTIONS.some((v) => `${v.provider}|${v.voiceId}` === currentVoiceKey)
      ? currentVoiceKey
      : 'edge|th-TH-NiwatNeural';
    voiceSel.addEventListener('change', () => {
      const [prov, vid] = voiceSel.value.split('|') as [TtsProvider, string];
      store.updateProject((d) => {
        const t = d.shots.find((x) => x.id === shot.id);
        if (t) {
          t.voice = {
            provider: prov,
            voiceId: vid,
            audioFile: t.voice?.audioFile || `audio/${t.id}.wav`,
            envelopeFile: t.voice?.envelopeFile || `audio/${t.id}.env.json`,
          };
        }
      });
      actions.onProjectMutated();
    });

    const ttsRow = document.createElement('div');
    ttsRow.className = 'ma-grid-2';
    const ttsOneBtn = makeBtn(s.busyTts ? '...' : 'TTS This Shot', 'ma-btn', () => {
      flushInputs();
      const [prov, vid] = voiceSel.value.split('|') as [TtsProvider, string];
      actions.onGenerateTts(prov, vid, shot.id);
    });
    const ttsAllBtn = makeBtn(s.busyTts ? '...' : 'TTS All Shots', 'ma-btn', () => {
      flushInputs();
      const [prov, vid] = voiceSel.value.split('|') as [TtsProvider, string];
      actions.onGenerateTts(prov, vid, undefined);
    });
    ttsOneBtn.disabled = !online || s.busyTts;
    ttsAllBtn.disabled = !online || s.busyTts;
    ttsRow.append(ttsOneBtn, ttsAllBtn);

    const mp4Btn = makeBtn(
      s.renderJob.status === 'running' ? 'Rendering 3D MP4...' : 'Render Final 3D MP4',
      'ma-btn ma-btn-primary ma-btn-block',
      () => { flushInputs(); actions.onExportMp4(); }
    );
    mp4Btn.disabled = !online || s.renderJob.status === 'running';
    outBody.append(voiceSel, ttsRow, mp4Btn);
    if (!online) {
      const hint = document.createElement('div');
      hint.className = 'ma-empty-note';
      hint.style.padding = '0';
      hint.textContent = 'Connect local meGen bridge (127.0.0.1:4173) to synthesize Thai TTS and export real 3D MP4.';
      outBody.appendChild(hint);
    } else if (s.renderJob.status !== 'idle') {
      const st = document.createElement('div');
      st.className = 'ma-mono-val';
      st.textContent = `[${s.renderJob.status}] ${s.renderJob.output || s.renderJob.error || s.renderJob.progress}`;
      outBody.appendChild(st);
    }
    panel.appendChild(makeSection('Voiceover & Export', outBody, true));
  }

  render(true);
  store.subscribe((_s, topic) => {
    if (topic !== 'transport' && topic !== 'timeline') render(false);
  });
  return { element: panel, flushInputs };
}

function makeSection(title: string, body: HTMLElement, open: boolean): HTMLDetailsElement {
  const d = document.createElement('details');
  d.className = 'ma-insp-section';
  d.open = open;
  const s = document.createElement('summary');
  s.className = 'ma-insp-summary';
  s.innerHTML = `<span>${escapeHtml(title)}</span><span>▾</span>`;
  d.append(s, body);
  return d;
}

function makeSlider(label: string, initial: number, onChange: (val: number) => void): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'ma-field';
  const valEl = document.createElement('span');
  valEl.className = 'ma-mono-val';
  valEl.textContent = `${Math.round(initial * 100)}%`;
  const lbl = document.createElement('div');
  lbl.className = 'ma-label';
  lbl.append(textSpan(label), valEl);
  const input = document.createElement('input');
  input.type = 'range';
  input.className = 'ma-range';
  input.min = '0';
  input.max = '1';
  input.step = '0.05';
  input.value = String(initial);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    valEl.textContent = `${Math.round(v * 100)}%`;
    onChange(v);
  });
  wrap.append(lbl, input);
  return wrap;
}

function makeBtn(label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function textSpan(t: string): HTMLSpanElement {
  const s = document.createElement('span');
  s.textContent = t;
  return s;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
