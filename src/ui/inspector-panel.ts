/**
 * Step-Aware Plain-Thai Right Inspector Panel:
 *   Step 1: Story Title, Hook Line, Shot Dialogue, Pacing Pill, AI Cutaway Prompt Copy
 *   Step 2: 3D Set Picker (5 sets), Atmosphere, Hybrid AI Cutaway Image Upload/Mode, Phone Screen
 *   Step 3: Speaker/Voice, Shot SFX, Copyright-Safe BGM Mood & Volume, Subtitle Style, TTS Gen
 *   Step 4: Dual-Engine Export (1080p MP4 Bridge + Browser Recorder) + Cover PNG + Publish Kit
 * Technical controls (JSON, 3-Step Prompt Builder, Bridge URL, Inter-Shot Gap, Gemini/WAV) show in Pro Mode.
 */

import type { CreatorStep, StudioStore } from '../state/studio-store.js';
import {
  buildCutawayImagePrompt,
  getActorConfigFromProfile,
  getProjectActors,
  type BgmMood,
  type EnvironmentPreset,
  type SfxCue,
  type SubtitleStyle,
  type TtsProvider,
} from '../types/project.js';
import { generatePublishKit } from '../types/story-templates.js';

export interface InspectorActions {
  onSaveCamera: () => void;
  onGenerateTts: (provider: TtsProvider | 'auto', voiceId?: string, shotId?: string) => void;
  onExportMp4: () => void;
  onBrowserRecord: () => void;
  onCancelBrowserRecord: () => void;
  onDownloadCover: () => void;
  onUploadCutaway: (file: File) => void;
  onClearCutaway: () => void;
  onUploadAudio: (file: File) => void;
  onOpenPrompts: () => void;
  onImportJson: () => void;
  onExportJson: () => void;
  onConnectBridgeUrl: (url: string) => void;
  onProjectMutated: () => void;
  resolveAssetUrl: (path: string) => string;
  onCopyText: (label: string, text: string) => void;
}

const SET_OPTIONS: Array<{ id: EnvironmentPreset; label: string }> = [
  { id: 'bangkok-night-condo', label: 'คอนโดกลางคืน' },
  { id: 'bright-cafe', label: 'คาเฟ่สว่าง' },
  { id: 'night-street', label: 'ถนนกลางคืน' },
  { id: 'storyteller-studio', label: 'สตูดิโอเล่าเรื่อง' },
  { id: 'studio-neutral', label: 'กริดเช็กตัวละคร' },
];

const SFX_OPTIONS: Array<{ id: SfxCue; label: string }> = [
  { id: 'none', label: 'ไม่ใส่เสียง' },
  { id: 'door-knock', label: 'เคาะประตู' },
  { id: 'phone-buzz', label: 'มือถือสั่น' },
  { id: 'sting-hit', label: 'เสียงตกใจ/หักมุม' },
  { id: 'heartbeat', label: 'หัวใจเต้น' },
  { id: 'whoosh', label: 'ฟึ่บเปลี่ยนฉาก' },
  { id: 'comedy-boing', label: 'ตบมุกตลก' },
];

const BGM_OPTIONS: Array<{ id: BgmMood; label: string }> = [
  { id: 'none', label: 'ไม่ใส่เพลงพื้นหลัง' },
  { id: 'horror-drone', label: 'สยองขวัญ (Drone)' },
  { id: 'comedy-upbeat', label: 'ตลกสดใส (Upbeat)' },
  { id: 'mystery-lofi', label: 'ลึกลับเล่าเรื่อง (Lo-Fi)' },
];

const SUB_STYLES: Array<{ id: SubtitleStyle; label: string }> = [
  { id: 'tiktok-bold', label: 'ตัวโต TikTok' },
  { id: 'cinema-bar', label: 'แถบโรงหนัง' },
  { id: 'minimal-clean', label: 'มินิมอล' },
];

const VOICE_BASIC: Array<{ provider: TtsProvider; voiceId: string; label: string }> = [
  { provider: 'edge', voiceId: 'th-TH-NiwatNeural', label: 'นิวัฒน์ · ชาย (ฟรี)' },
  { provider: 'edge', voiceId: 'th-TH-PremwadeeNeural', label: 'เปรมวดี · หญิง (ฟรี)' },
];

const VOICE_PRO: Array<{ provider: TtsProvider; voiceId: string; label: string }> = [
  ...VOICE_BASIC,
  { provider: 'gemini', voiceId: 'Kore', label: 'Kore (Gemini Pro)' },
  { provider: 'gemini', voiceId: 'Puck', label: 'Puck (Gemini Pro)' },
  { provider: 'wav', voiceId: 'local', label: 'ไฟล์ .wav ในเครื่อง' },
];

export interface InspectorHandle {
  element: HTMLElement;
  flushInputs: () => void;
  setBrowserRecordState: (state: { active: boolean; pct: number; text: string }) => void;
}

export function createInspectorPanel(store: StudioStore, actions: InspectorActions): InspectorHandle {
  const panel = document.createElement('aside');
  panel.className = 'ma-inspector';
  panel.setAttribute('aria-label', 'ตั้งค่ารายละเอียด');

  let lastSignature = '';
  let activeSubArea: HTMLTextAreaElement | null = null;
  let activePropArea: HTMLTextAreaElement | null = null;
  let activeShotIdForFlush = '';
  let recordState = { active: false, pct: 0, text: '' };
  let recordProgBar: HTMLElement | null = null;
  let recordStatusText: HTMLElement | null = null;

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
      const slot = Math.min(store.getState().activeActorSlot, Math.max(0, getProjectActors(store.getState().project).length - 1));
      const nextLines = activePropArea.value.split('\n').map((l) => l.trim()).filter(Boolean);
      const curLines = getProjectActors(store.getState().project)[slot]?.propScreenText ?? [];
      if (JSON.stringify(nextLines) !== JSON.stringify(curLines)) {
        store.updateProject((d) => {
          const cur = getProjectActors(d);
          if (cur[slot]) cur[slot].propScreenText = nextLines;
          d.actors = cur;
          d.actor = getActorConfigFromProfile(cur[0]);
        });
        changed = true;
      }
    }
    if (changed) actions.onProjectMutated();
  }

  function render(force = false): void {
    const s = store.getState();
    const shot = store.getSelectedShot();
    const step: CreatorStep =
      typeof window !== 'undefined' && window.innerWidth <= 768 && s.mobileSheet === 'inspector'
        ? 3
        : s.creatorStep;
    const actors = getProjectActors(s.project);
    const activeSlot: 0 | 1 = s.activeActorSlot === 1 && actors.length > 1 ? 1 : 0;
    const sig = [
      step,
      s.proMode,
      shot.id,
      shot.cutawayImage || '',
      shot.cutawayMode || '',
      shot.sfxCue || '',
      shot.speakerId || '',
      shot.voice?.voiceId || '',
      s.project.environment.preset,
      s.project.audio?.bgmMood || '',
      s.project.audio?.subtitleStyle || '',
      s.project.aspectRatio,
      s.bridgeStatus,
      s.busyTts,
      s.renderJob.status,
      s.renderResolution,
      activeSlot,
      actors.length,
      recordState.active,
    ].join('|');

    if (!force && sig === lastSignature) return;
    lastSignature = sig;
    activeShotIdForFlush = shot.id;
    activeSubArea = null;
    activePropArea = null;
    recordProgBar = null;
    recordStatusText = null;

    panel.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'ma-dock-head';
    const stepNames: Record<CreatorStep, string> = {
      1: 'บท & พรอมต์ภาพ',
      2: 'ฉาก & ภาพ AI',
      3: 'เสียง & ซับ',
      4: 'ส่งออก & โพสต์',
    };
    head.innerHTML = `<span>${stepNames[step]}</span><span class="ma-mono-val">${escapeHtml(shot.id)}</span>`;
    panel.appendChild(head);

    if (step === 1) {
      const body = document.createElement('div');
      body.className = 'ma-insp-body';
      body.style.paddingTop = '10px';

      body.appendChild(labelEl('ชื่อเรื่อง / คลิป'));
      const titleInp = document.createElement('input');
      titleInp.className = 'ma-input';
      titleInp.value = s.project.title;
      titleInp.addEventListener('change', () => {
        store.updateProject((d) => { d.title = titleInp.value.trim() || 'ตอนใหม่'; });
        actions.onProjectMutated();
      });
      body.appendChild(titleInp);

      body.appendChild(labelEl('ประโยคเปิดหยุดนิ้ว (Hook 3 วินาทีแรก)'));
      const hookInp = document.createElement('input');
      hookInp.className = 'ma-input';
      hookInp.value = s.project.publishMeta?.hookLine || s.project.shots[0]?.subtitleTh || '';
      hookInp.placeholder = 'ประโยคชวนดูจนจบ...';
      hookInp.addEventListener('change', () => {
        store.updateProject((d) => {
          d.publishMeta = {
            genre: d.publishMeta?.genre ?? 'horror',
            hookLine: hookInp.value.trim(),
            hashtags: d.publishMeta?.hashtags ?? ['#ละครสั้น', '#Shorts'],
          };
        });
        actions.onProjectMutated();
      });
      body.appendChild(hookInp);

      body.appendChild(labelEl(`บทพูด / ซับไตเติ้ล (${shot.label})`));
      const subArea = document.createElement('textarea');
      subArea.className = 'ma-textarea';
      subArea.style.minHeight = '82px';
      subArea.value = shot.subtitleTh;
      subArea.placeholder = 'พิมพ์บทพูดภาษาไทยของช็อตนี้...';
      activeSubArea = subArea;
      subArea.addEventListener('input', () => {
        store.updateProject((d) => {
          const target = d.shots.find((x) => x.id === shot.id);
          if (target) target.subtitleTh = subArea.value;
        }, false);
        actions.onProjectMutated();
      });
      body.appendChild(subArea);

      // Duration + pacing pill
      const durVal = document.createElement('span');
      durVal.className = 'ma-mono-val';
      durVal.textContent = `${shot.durationSec.toFixed(1)} วิ`;
      const durLbl = document.createElement('div');
      durLbl.className = 'ma-label';
      durLbl.append(textSpan('ความยาวช็อตนี้'), durVal);
      const durRange = document.createElement('input');
      durRange.type = 'range';
      durRange.className = 'ma-range';
      durRange.min = '1.5';
      durRange.max = '15';
      durRange.step = '0.5';
      durRange.value = String(shot.durationSec);
      const pacing = document.createElement('div');
      pacing.className = `ma-pacing-pill ${shot.durationSec > 8 ? 'is-warn' : ''}`;
      pacing.textContent = shot.durationSec > 8 ? 'ช็อตนี้ยาวไปนิด แนะนำตัดเหลือ 3–7 วิ' : 'แนะนำ 3–7 วิ/ช็อต คนดูไม่เบื่อ';
      durRange.addEventListener('input', () => {
        const v = Number(durRange.value);
        durVal.textContent = `${v.toFixed(1)} วิ`;
        pacing.textContent = v > 8 ? 'ช็อตนี้ยาวไปนิด แนะนำตัดเหลือ 3–7 วิ' : 'แนะนำ 3–7 วิ/ช็อต คนดูไม่เบื่อ';
        pacing.className = `ma-pacing-pill ${v > 8 ? 'is-warn' : ''}`;
      });
      durRange.addEventListener('change', () => {
        store.updateProject((d) => {
          const target = d.shots.find((x) => x.id === shot.id);
          if (target) { target.durationSec = Number(durRange.value); target.durationSource = 'manual'; }
        });
        actions.onProjectMutated();
      });
      body.append(durLbl, durRange, pacing);
      panel.appendChild(makeSection('เขียนบท & จังหวะ', body, true));

      // AI Cutaway Image Prompt Box
      const promptBody = document.createElement('div');
      promptBody.className = 'ma-insp-body';
      const promptText = buildCutawayImagePrompt(shot, s.project);
      const pre = document.createElement('pre');
      pre.className = 'ma-pre';
      pre.textContent = promptText;
      promptBody.append(
        pre,
        makeBtn('คัดลอกคำสั่งสร้างภาพ AI', 'ma-btn ma-btn-block', () => actions.onCopyText('คำสั่งภาพ AI', promptText))
      );
      panel.appendChild(makeSection('คำสั่งสร้างภาพแทรก AI', promptBody, true));
    } else if (step === 2) {
      const envBody = document.createElement('div');
      envBody.className = 'ma-insp-body';
      envBody.style.paddingTop = '10px';
      envBody.appendChild(labelEl('เลือกฉาก 3D'));
      const setGrid = document.createElement('div');
      setGrid.className = 'ma-grid-2';
      for (const st of SET_OPTIONS) {
        setGrid.appendChild(
          makeBtn(st.label, `ma-btn ma-btn-sm ${s.project.environment.preset === st.id ? 'is-active' : ''}`, () => {
            store.updateProject((d) => { d.environment.preset = st.id; });
            actions.onProjectMutated();
          })
        );
      }
      envBody.appendChild(setGrid);
      envBody.append(
        makeSlider('ฝนตก', s.project.environment.rainIntensity, (v) => {
          store.updateProject((d) => { d.environment.rainIntensity = v; }, false);
          actions.onProjectMutated();
        }),
        makeSlider('ไฟกะพริบ', s.project.environment.flickerStrength, (v) => {
          store.updateProject((d) => { d.environment.flickerStrength = v; }, false);
          actions.onProjectMutated();
        })
      );
      panel.appendChild(makeSection('ฉาก & บรรยากาศ', envBody, true));

      // Hybrid AI Cutaway / Backdrop Image
      const cutBody = document.createElement('div');
      cutBody.className = 'ma-insp-body';
      if (shot.cutawayImage) {
        const preview = document.createElement('img');
        preview.className = 'ma-cutaway-thumb';
        preview.src = actions.resolveAssetUrl(shot.cutawayImage);
        preview.alt = 'ภาพแทรกช็อตนี้';
        cutBody.appendChild(preview);

        const modeRow = document.createElement('div');
        modeRow.className = 'ma-grid-2';
        modeRow.append(
          makeBtn('เต็มจอ (ขยับช้า)', `ma-btn ma-btn-sm ${shot.cutawayMode !== 'backdrop' ? 'is-active' : ''}`, () => {
            store.updateProject((d) => {
              const t = d.shots.find((x) => x.id === shot.id);
              if (t) t.cutawayMode = 'fullscreen';
            });
            actions.onProjectMutated();
          }),
          makeBtn('ใช้เป็นฉากหลัง', `ma-btn ma-btn-sm ${shot.cutawayMode === 'backdrop' ? 'is-active' : ''}`, () => {
            store.updateProject((d) => {
              const t = d.shots.find((x) => x.id === shot.id);
              if (t) t.cutawayMode = 'backdrop';
            });
            actions.onProjectMutated();
          })
        );
        cutBody.append(modeRow, makeBtn('ลบภาพแทรกออก', 'ma-btn ma-btn-sm ma-btn-block', actions.onClearCutaway));
      } else {
        const hint = document.createElement('div');
        hint.className = 'ma-empty-note';
        hint.style.padding = '0';
        hint.textContent = 'นำเข้าภาพที่สร้างจาก AI (.png / .jpg / .webp) เพื่อใช้สลับช็อตหรือเป็นฉากหลังให้ตัวละคร 3D';
        cutBody.appendChild(hint);
      }

      const fileBtn = makeBtn(shot.cutawayImage ? 'เปลี่ยนภาพ AI ช็อตนี้' : '+ เลือกภาพ AI แทรกช็อตนี้', 'ma-btn ma-btn-primary ma-btn-block', () => {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/png,image/jpeg,image/webp';
        inp.addEventListener('change', () => {
          const f = inp.files?.[0];
          if (f) actions.onUploadCutaway(f);
        });
        inp.click();
      });
      cutBody.appendChild(fileBtn);
      panel.appendChild(makeSection('ภาพแทรก AI (Hybrid)', cutBody, true));

      if (actors[activeSlot].propType === 'phone') {
        const propBody = document.createElement('div');
        propBody.className = 'ma-insp-body';
        const propArea = document.createElement('textarea');
        propArea.className = 'ma-textarea';
        propArea.value = actors[activeSlot].propScreenText.join('\n');
        activePropArea = propArea;
        propArea.addEventListener('input', () => {
          store.updateProject((d) => {
            const cur = getProjectActors(d);
            if (cur[activeSlot]) {
              cur[activeSlot].propScreenText = propArea.value.split('\n').map((l) => l.trim()).filter(Boolean);
            }
            d.actors = cur;
            d.actor = getActorConfigFromProfile(cur[0]);
          }, false);
          actions.onProjectMutated();
        });
        propBody.appendChild(propArea);
        panel.appendChild(makeSection(`ข้อความบนจอมือถือ (${actors[activeSlot].name})`, propBody, false));
      }
    } else if (step === 3) {
      const voiceBody = document.createElement('div');
      voiceBody.className = 'ma-insp-body';
      voiceBody.style.paddingTop = '10px';

      if (actors.length > 1) {
        voiceBody.appendChild(labelEl('ตัวละครที่พูดในช็อตนี้'));
        const spkRow = document.createElement('div');
        spkRow.className = 'ma-grid-2';
        for (const a of actors) {
          const isActive = (shot.speakerId || actors[0].id) === a.id;
          spkRow.appendChild(
            makeBtn(a.name, `ma-btn ma-btn-sm ${isActive ? 'is-active' : ''}`, () => {
              store.updateProject((d) => {
                const t = d.shots.find((x) => x.id === shot.id);
                if (t) {
                  t.speakerId = a.id;
                  t.voice = {
                    provider: t.voice?.provider ?? 'edge',
                    voiceId: a.voiceId,
                    audioFile: t.voice?.audioFile || `audio/${t.id}.wav`,
                    envelopeFile: t.voice?.envelopeFile || `audio/${t.id}.env.json`,
                  };
                }
              });
              actions.onProjectMutated();
            })
          );
        }
        voiceBody.appendChild(spkRow);
      }

      voiceBody.appendChild(labelEl('เสียงพากย์ไทยของช็อตนี้'));
      const voiceOpts = s.proMode ? VOICE_PRO : VOICE_BASIC;
      const voiceSel = document.createElement('select');
      voiceSel.className = 'ma-select';
      for (const opt of voiceOpts) {
        const o = document.createElement('option');
        o.value = `${opt.provider}|${opt.voiceId}`;
        o.textContent = opt.label;
        voiceSel.appendChild(o);
      }
      const curKey = `${shot.voice?.provider || 'edge'}|${shot.voice?.voiceId || 'th-TH-NiwatNeural'}`;
      voiceSel.value = voiceOpts.some((v) => `${v.provider}|${v.voiceId}` === curKey) ? curKey : 'edge|th-TH-NiwatNeural';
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
      voiceBody.appendChild(voiceSel);

      const online = s.bridgeStatus === 'online';
      const ttsRow = document.createElement('div');
      ttsRow.className = 'ma-grid-2';
      const bOne = makeBtn(s.busyTts ? '...' : 'พากย์ช็อตนี้', 'ma-btn ma-btn-sm', () => {
        flushInputs();
        const [prov, vid] = voiceSel.value.split('|') as [TtsProvider, string];
        actions.onGenerateTts(prov, vid, shot.id);
      });
      const bAll = makeBtn(s.busyTts ? '...' : 'พากย์ทุกช็อต', 'ma-btn ma-btn-sm ma-btn-primary', () => {
        flushInputs();
        // Omit voiceId so multi-voice projects preserve each actor's voice automatically!
        actions.onGenerateTts('auto', undefined, undefined);
      });
      bOne.disabled = !online || s.busyTts;
      bAll.disabled = !online || s.busyTts;
      ttsRow.append(bOne, bAll);
      voiceBody.appendChild(ttsRow);

      const audioUploadBtn = makeBtn('อัปโหลดไฟล์เสียงเอง (.wav/.mp3)', 'ma-btn ma-btn-sm ma-btn-block', () => {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.wav,.mp3,audio/wav,audio/mpeg';
        inp.addEventListener('change', () => {
          const f = inp.files?.[0];
          if (f) actions.onUploadAudio(f);
        });
        inp.click();
      });
      audioUploadBtn.disabled = !online || s.busyTts;
      voiceBody.appendChild(audioUploadBtn);

      if (!online) {
        const note = document.createElement('div');
        note.className = 'ma-empty-note';
        note.style.padding = '0';
        note.textContent = 'รัน npm run studio:live เพื่อสร้างเสียงพากย์ไทยฟรีหรืออัปโหลด .wav/.mp3 เอง';
        voiceBody.appendChild(note);
      }
      panel.appendChild(makeSection('เสียงพากย์ไทย', voiceBody, true));

      // SFX + BGM
      const audBody = document.createElement('div');
      audBody.className = 'ma-insp-body';
      audBody.appendChild(labelEl('เสียงประกอบช็อตนี้ (SFX)'));
      const sfxSel = document.createElement('select');
      sfxSel.className = 'ma-select';
      for (const sf of SFX_OPTIONS) {
        const o = document.createElement('option');
        o.value = sf.id;
        o.textContent = sf.label;
        sfxSel.appendChild(o);
      }
      sfxSel.value = shot.sfxCue || 'none';
      sfxSel.addEventListener('change', () => {
        store.updateProject((d) => {
          const t = d.shots.find((x) => x.id === shot.id);
          if (t) t.sfxCue = sfxSel.value as SfxCue;
        });
        actions.onProjectMutated();
      });
      audBody.appendChild(sfxSel);

      audBody.appendChild(labelEl('เพลงพื้นหลัง (ปลอดภัยลิขสิทธิ์ 100%)'));
      const bgmSel = document.createElement('select');
      bgmSel.className = 'ma-select';
      for (const bg of BGM_OPTIONS) {
        const o = document.createElement('option');
        o.value = bg.id;
        o.textContent = bg.label;
        bgmSel.appendChild(o);
      }
      bgmSel.value = s.project.audio?.bgmMood || 'none';
      bgmSel.addEventListener('change', () => {
        store.updateProject((d) => {
          d.audio = {
            bgmMood: bgmSel.value as BgmMood,
            bgmVolume: d.audio?.bgmVolume ?? 0.28,
            sfxVolume: d.audio?.sfxVolume ?? 0.72,
            subtitleStyle: d.audio?.subtitleStyle ?? 'tiktok-bold',
          };
        });
        actions.onProjectMutated();
      });
      audBody.appendChild(bgmSel);

      audBody.append(
        makeSlider('ความดังเพลง', s.project.audio?.bgmVolume ?? 0.28, (v) => {
          store.updateProject((d) => {
            d.audio = {
              bgmMood: d.audio?.bgmMood ?? 'none',
              bgmVolume: v,
              sfxVolume: d.audio?.sfxVolume ?? 0.72,
              subtitleStyle: d.audio?.subtitleStyle ?? 'tiktok-bold',
            };
          }, false);
          actions.onProjectMutated();
        }),
        makeSlider('ความดัง SFX', s.project.audio?.sfxVolume ?? 0.72, (v) => {
          store.updateProject((d) => {
            d.audio = {
              bgmMood: d.audio?.bgmMood ?? 'none',
              bgmVolume: d.audio?.bgmVolume ?? 0.28,
              sfxVolume: v,
              subtitleStyle: d.audio?.subtitleStyle ?? 'tiktok-bold',
            };
          }, false);
          actions.onProjectMutated();
        })
      );
      panel.appendChild(makeSection('เพลง & เสียงประกอบ', audBody, true));

      // Subtitle style
      const subBody = document.createElement('div');
      subBody.className = 'ma-insp-body';
      const curStyle = s.project.audio?.subtitleStyle ?? 'cinema-bar';
      const styleRow = document.createElement('div');
      styleRow.className = 'ma-grid-3';
      for (const st of SUB_STYLES) {
        styleRow.appendChild(
          makeBtn(st.label, `ma-btn ma-btn-sm ${curStyle === st.id ? 'is-active' : ''}`, () => {
            store.updateProject((d) => {
              d.audio = {
                bgmMood: d.audio?.bgmMood ?? 'none',
                bgmVolume: d.audio?.bgmVolume ?? 0.28,
                sfxVolume: d.audio?.sfxVolume ?? 0.72,
                subtitleStyle: st.id,
              };
            });
            actions.onProjectMutated();
          })
        );
      }
      subBody.appendChild(styleRow);
      panel.appendChild(makeSection('สไตล์ซับไตเติ้ล', subBody, true));

      if (s.proMode) {
        const proBody = document.createElement('div');
        proBody.className = 'ma-insp-body';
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
        proBody.append(gapLbl, gapRange);
        panel.appendChild(makeSection('ตั้งค่าขั้นสูง (Pro)', proBody, true));
      }
    } else {
      // Step 4: Dual-Engine Export & Publish Kit
      const online = s.bridgeStatus === 'online';
      const localBody = document.createElement('div');
      localBody.className = 'ma-insp-body';
      localBody.style.paddingTop = '10px';

      const dims = s.project.aspectRatio === '9:16'
        ? (s.renderResolution === '720p' ? '720×1280' : '1080×1920')
        : (s.renderResolution === '720p' ? '1280×720' : '1920×1080');

      const resRow = document.createElement('div');
      resRow.className = 'ma-grid-2';
      resRow.append(
        makeBtn('Full HD 1080p', `ma-btn ma-btn-sm ${s.renderResolution === '1080p' ? 'is-active' : ''}`, () => store.patch({ renderResolution: '1080p' }, 'ui')),
        makeBtn('ร่างเร็ว 720p', `ma-btn ma-btn-sm ${s.renderResolution === '720p' ? 'is-active' : ''}`, () => store.patch({ renderResolution: '720p' }, 'ui'))
      );
      localBody.appendChild(resRow);

      const mp4Btn = makeBtn(
        s.renderJob.status === 'running' ? 'กำลังเรนเดอร์ MP4...' : `สร้างเสียง + เรนเดอร์ MP4 (${dims})`,
        'ma-btn ma-btn-primary ma-btn-block',
        () => { flushInputs(); actions.onExportMp4(); }
      );
      mp4Btn.disabled = !online || s.renderJob.status === 'running';
      localBody.appendChild(mp4Btn);

      if (!online) {
        const hint = document.createElement('div');
        hint.className = 'ma-empty-note';
        hint.style.padding = '0';
        hint.textContent = 'ต้องการเสียงพากย์ + เพลง + 1080p MP4 เต็มรูปแบบ? รันคำสั่งนี้ในเครื่อง:';
        const pre = document.createElement('pre');
        pre.className = 'ma-pre';
        pre.textContent = 'npm run studio:live';
        localBody.append(hint, pre, makeBtn('คัดลอกคำสั่งเปิด Engine', 'ma-btn ma-btn-sm ma-btn-block', () => actions.onCopyText('คำสั่ง', 'npm run studio:live')));
      } else if (s.renderJob.status !== 'idle') {
        const st = document.createElement('div');
        st.className = 'ma-mono-val';
        st.textContent = `[${s.renderJob.status}] ${s.renderJob.output || s.renderJob.error || s.renderJob.progress}`;
        localBody.appendChild(st);
      }
      panel.appendChild(makeSection('ส่งออก Full HD MP4 (ในเครื่อง)', localBody, true));

      // Card B: Standalone Browser Video Recorder
      const webBody = document.createElement('div');
      webBody.className = 'ma-insp-body';
      const recNote = document.createElement('div');
      recNote.className = 'ma-empty-note';
      recNote.style.padding = '0';
      recNote.textContent = 'ใช้งานได้ทันทีบนเว็บโดยไม่ต้องเปิดเครื่องมือเสริม (บันทึกภาพ 3D + ภาพ AI + ซับไตเติ้ลไทยเป็นไฟล์วิดีโอ)';
      const recBtn = makeBtn(
        recordState.active ? 'หยุด / ยกเลิกการบันทึก' : 'อัดวิดีโอในเบราว์เซอร์ทันที',
        `ma-btn ma-btn-block ${recordState.active ? '' : 'is-active'}`,
        () => (recordState.active ? actions.onCancelBrowserRecord() : actions.onBrowserRecord())
      );
      const progWrap = document.createElement('div');
      progWrap.className = 'ma-progress';
      progWrap.style.display = recordState.active ? 'block' : 'none';
      const progBar = document.createElement('div');
      progBar.className = 'ma-progress-bar';
      progBar.style.width = `${recordState.pct}%`;
      progWrap.appendChild(progBar);
      const progTxt = document.createElement('div');
      progTxt.className = 'ma-mono-val';
      progTxt.textContent = recordState.text;
      recordProgBar = progBar;
      recordStatusText = progTxt;
      webBody.append(recNote, recBtn, progWrap, progTxt);
      panel.appendChild(makeSection('อัดวิดีโอบนเว็บ (Standalone)', webBody, true));

      // Card C: Publish Kit + Cover Thumbnail
      const kit = generatePublishKit(s.project);
      const kitBody = document.createElement('div');
      kitBody.className = 'ma-insp-body';
      kitBody.appendChild(makeBtn('ดาวน์โหลดรูปปกคลิป (.png)', 'ma-btn ma-btn-block', actions.onDownloadCover));

      kitBody.appendChild(labelEl('ตัวอย่างชื่อคลิปน่าคลิก'));
      for (const title of kit.titles) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'ma-copy-chip';
        row.textContent = title;
        row.title = 'คลิกเพื่อคัดลอก';
        row.addEventListener('click', () => actions.onCopyText('ชื่อคลิป', title));
        kitBody.appendChild(row);
      }

      kitBody.appendChild(labelEl('แคปชัน & แฮชแท็ก'));
      const capPre = document.createElement('pre');
      capPre.className = 'ma-pre';
      capPre.textContent = kit.caption;
      kitBody.append(capPre, makeBtn('คัดลอกแคปชัน + แฮชแท็ก', 'ma-btn ma-btn-sm ma-btn-block', () => actions.onCopyText('แคปชัน', kit.caption)));
      panel.appendChild(makeSection('ชุดโพสต์ & รูปปก (Publish Kit)', kitBody, true));

      if (s.proMode) {
        const proBody = document.createElement('div');
        proBody.className = 'ma-insp-body';
        const urlInp = document.createElement('input');
        urlInp.className = 'ma-input';
        urlInp.value = s.bridgeUrl;
        proBody.append(
          labelEl('Bridge URL (Pro)'),
          urlInp,
          makeBtn('เชื่อมต่อ Bridge URL นี้', 'ma-btn ma-btn-sm ma-btn-block', () => actions.onConnectBridgeUrl(urlInp.value)),
          makeBtn('เปิด Prompt Builder', 'ma-btn ma-btn-sm ma-btn-block', actions.onOpenPrompts),
          makeBtn('นำเข้า project.json', 'ma-btn ma-btn-sm ma-btn-block', actions.onImportJson),
          makeBtn('ส่งออก project.json', 'ma-btn ma-btn-sm ma-btn-block', actions.onExportJson)
        );
        panel.appendChild(makeSection('นักพัฒนา / JSON (Pro)', proBody, false));
      }
    }
  }

  render(true);
  store.subscribe((_s, topic) => {
    if (topic !== 'transport' && topic !== 'timeline') render(false);
  });

  return {
    element: panel,
    flushInputs,
    setBrowserRecordState: (next) => {
      const activeChanged = next.active !== recordState.active;
      recordState = next;
      if (activeChanged) {
        render(true);
      } else {
        if (recordProgBar) recordProgBar.style.width = `${Math.max(0, Math.min(100, next.pct))}%`;
        if (recordStatusText) recordStatusText.textContent = next.text;
      }
    },
  };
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

function labelEl(text: string): HTMLElement {
  const d = document.createElement('div');
  d.className = 'ma-label ma-label-head';
  d.textContent = text;
  return d;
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
