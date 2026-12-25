/**
 * Step-Aware Plain-Thai Left Dock & Icon Rail:
 *   Step 1 (เรื่อง & บท):     3 Story Templates + Episode Library + Shot Sequence
 *   Step 2 (ตัวละคร & ฉาก):   Actor 1/2 Switcher + Cast Presets + Outfit/Hair/Prop + Pose/Expression
 *   Step 3 (กล้อง & เสียง):   1-Click Camera Framing + Motion Presets + Orbit/Lock
 *   Step 4 (ส่งออก & โพสต์):  Export Summary + Retention/Hook Checklist
 */

import type { CreatorStep, StudioStore } from '../state/studio-store.js';
import {
  buildTimeline,
  getActorConfigFromProfile,
  getCameraPresetConfig,
  getProjectActors,
  getTotalDuration,
  type ActorExpression,
  type ActorPalette,
  type ActorPose,
  type ActorProfile,
  type ActorPropType,
  type CameraMotion,
  type CameraPreset,
  type HairStyle,
  type ShotConfig,
} from '../types/project.js';
import { CAST_PRESETS, generatePublishKit, STORY_TEMPLATES } from '../types/story-templates.js';

export interface LeftDockActions {
  onSelectShot: (shotId: string) => void;
  onAddShot: () => void;
  onDuplicateShot: (shotId: string) => void;
  onDeleteShot: (shotId: string) => void;
  onMoveShot: (shotId: string, delta: -1 | 1) => void;
  onRenameShot: (shotId: string, newLabel: string) => void;
  onLoadTemplate: (templateId: string) => void;
  onOpenEpisode: (episodeId: string) => void;
  onDuplicateEpisode: (episodeId: string) => void;
  onDeleteEpisode: (episodeId: string) => void;
  onSetPose: (pose: ActorPose, slot: 0 | 1) => void;
  onSetExpression: (expr: ActorExpression, slot: 0 | 1) => void;
  onToggleBlink: () => void;
  onUpdateActor: () => void;
  onToggleSecondActor: (enabled: boolean) => void;
  onApplyCameraPreset: (preset: CameraPreset) => void;
  onSetCameraMotion: (motion: CameraMotion) => void;
  onSaveCamera: () => void;
  onToggleOrbit: () => void;
  onCopyCritiqueFrame: () => void;
  onStepChange: (step: CreatorStep) => void;
}

const POSE_LABELS: Array<{ id: ActorPose; label: string }> = [
  { id: 'idle', label: 'ยืนพัก' },
  { id: 'hold-phone', label: 'ถือมือถือ' },
  { id: 'look-back', label: 'หันเหลียว' },
  { id: 'fear-crouch', label: 'ก้มหลบกลัว' },
  { id: 'talk-gesture', label: 'ออกท่าพูด' },
  { id: 'laugh', label: 'หัวเราะ' },
  { id: 'point', label: 'ชี้เน้น' },
];

const EXPR_LABELS: Array<{ id: ActorExpression; label: string }> = [
  { id: 'neutral', label: 'ปกติ' },
  { id: 'shock', label: 'ตกใจสุดขีด' },
  { id: 'tense', label: 'ตึงเครียด' },
  { id: 'talk', label: 'กำลังพูด' },
  { id: 'happy', label: 'ยิ้มสนุก' },
  { id: 'angry', label: 'จริงจัง/ดุ' },
];

const PROP_LABELS: Array<{ id: ActorPropType; label: string }> = [
  { id: 'none', label: 'ไม่ถือ' },
  { id: 'phone', label: 'มือถือ' },
  { id: 'coffee', label: 'แก้วกาแฟ' },
  { id: 'mic', label: 'ไมค์' },
];

const HAIR_LABELS: Array<{ id: HairStyle; label: string }> = [
  { id: 'short', label: 'ผมสั้น' },
  { id: 'bob', label: 'ผมบ๊อบ' },
  { id: 'long', label: 'ผมยาว' },
];

const CAM_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'close-up', label: 'โคลสอัพหน้า' },
  { id: 'medium', label: 'ครึ่งตัว' },
  { id: 'wide', label: 'มุมกว้าง' },
  { id: 'two-shot', label: 'คุย 2 คน' },
  { id: 'over-shoulder', label: 'ข้ามไหล่' },
  { id: 'low-angle', label: 'มุมเสยลุ้น' },
];

const CAM_MOTIONS: Array<{ id: CameraMotion; label: string }> = [
  { id: 'static', label: 'กล้องนิ่ง' },
  { id: 'slow-push', label: 'ซูมเข้าช้าๆ' },
  { id: 'slow-pull', label: 'ถอยออกช้าๆ' },
  { id: 'handheld-shake', label: 'กล้องสั่นระทึก' },
  { id: 'shock-zoom', label: 'ซูมกระแทกตกใจ' },
  { id: 'pan-left', label: 'แพนซ้าย' },
  { id: 'pan-right', label: 'แพนขวา' },
];

export function createLeftDock(
  store: StudioStore,
  actions: LeftDockActions
): { rail: HTMLElement; dock: HTMLElement } {
  const rail = document.createElement('nav');
  rail.className = 'ma-rail';
  rail.setAttribute('aria-label', 'ขั้นตอนการทำงาน');

  const dock = document.createElement('aside');
  dock.className = 'ma-left-dock';

  const railSteps: Array<{ step: CreatorStep; icon: string; title: string }> = [
    { step: 1, icon: '1', title: '1. เรื่อง & บท' },
    { step: 2, icon: '2', title: '2. ตัวละคร & ฉาก' },
    { step: 3, icon: '3', title: '3. กล้อง เสียง & ซับ' },
    { step: 4, icon: '4', title: '4. ส่งออก & โพสต์' },
  ];

  const railButtons = new Map<CreatorStep, HTMLButtonElement>();
  for (const t of railSteps) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ma-rail-btn ma-rail-step';
    b.textContent = t.icon;
    b.title = t.title;
    b.setAttribute('aria-label', t.title);
    b.addEventListener('click', () => {
      const s = store.getState();
      if (s.leftOpen && s.creatorStep === t.step) {
        store.patch({ leftOpen: false }, 'dock');
      } else {
        actions.onStepChange(t.step);
      }
    });
    railButtons.set(t.step, b);
    rail.appendChild(b);
  }

  let editingShotId: string | null = null;
  let step1SubView: 'shots' | 'templates' | 'library' = 'shots';

  function renderDock(): void {
    const s = store.getState();
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    const effectiveStep: CreatorStep =
      isMobile && s.mobileSheet === 'actor'
        ? 2
        : isMobile && s.mobileSheet === 'prompts'
          ? 4
          : isMobile && s.mobileSheet === 'shots'
            ? 1
            : s.creatorStep;

    dock.classList.toggle('is-collapsed', !isMobile && !s.leftOpen);
    for (const [st, btn] of railButtons) {
      btn.classList.toggle('is-active', s.leftOpen && s.creatorStep === st);
    }
    if (!isMobile && !s.leftOpen) return;

    dock.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'ma-dock-head';
    const scroll = document.createElement('div');
    scroll.className = 'ma-dock-scroll';

    if (effectiveStep === 1) {
      const total = getTotalDuration(s.project.shots, s.project.shotGapSec);
      head.innerHTML = `<span>1. เรื่อง & บท</span><span class="ma-mono-val">${total.toFixed(1)} วิ</span>`;

      const subTabs = document.createElement('div');
      subTabs.className = 'ma-subtabs';
      const mkTab = (id: 'shots' | 'templates' | 'library', lbl: string) => {
        const b = makeBtn(lbl, `ma-btn ma-btn-sm ${step1SubView === id ? 'is-active' : 'ma-btn-ghost'}`, () => {
          step1SubView = id;
          renderDock();
        });
        return b;
      };
      subTabs.append(mkTab('shots', `ช็อต (${s.project.shots.length})`), mkTab('templates', 'เทมเพลต'), mkTab('library', 'คลังตอน'));
      scroll.appendChild(subTabs);

      if (step1SubView === 'templates') {
        const wrap = document.createElement('div');
        wrap.className = 'ma-insp-body';
        wrap.style.paddingTop = '10px';
        for (const tpl of STORY_TEMPLATES) {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'ma-tpl-card';
          card.innerHTML = `
            <div class="ma-tpl-top"><strong>${escapeHtml(tpl.labelTh)}</strong><span class="ma-mono-val">${tpl.targetDurationLabel}</span></div>
            <div class="ma-tpl-title">${escapeHtml(tpl.project.title)}</div>
            <div class="ma-tpl-sub">${escapeHtml(tpl.taglineTh)}</div>
          `;
          card.addEventListener('click', () => {
            actions.onLoadTemplate(tpl.id);
            step1SubView = 'shots';
          });
          wrap.appendChild(card);
        }
        scroll.appendChild(wrap);
      } else if (step1SubView === 'library') {
        const wrap = document.createElement('div');
        wrap.className = 'ma-insp-body';
        wrap.style.paddingTop = '10px';
        for (const ep of s.library) {
          const item = document.createElement('div');
          item.className = `ma-lib-item ${ep.id === s.project.projectId ? 'is-active' : ''}`;
          const top = document.createElement('div');
          top.className = 'ma-shot-row-top';
          const nameBtn = document.createElement('button');
          nameBtn.type = 'button';
          nameBtn.className = 'ma-lib-name';
          nameBtn.textContent = ep.title;
          nameBtn.addEventListener('click', () => {
            actions.onOpenEpisode(ep.id);
            step1SubView = 'shots';
          });
          top.appendChild(nameBtn);
          const acts = document.createElement('div');
          acts.className = 'ma-shot-actions';
          acts.append(
            makeMini('เปิด', 'เปิดตอนนี้', '', false, () => {
              actions.onOpenEpisode(ep.id);
              step1SubView = 'shots';
            }),
            makeMini('ทำซ้ำ', 'คัดลอกตอนใหม่', '', false, () => actions.onDuplicateEpisode(ep.id)),
            makeMini('ลบ', 'ลบตอนนี้', 'is-danger', s.library.length <= 1, () => actions.onDeleteEpisode(ep.id))
          );
          item.append(top, acts);
          wrap.appendChild(item);
        }
        scroll.appendChild(wrap);
      } else {
        const segs = buildTimeline(s.project.shots, s.project.shotGapSec);
        for (const seg of segs) {
          const shot: ShotConfig = seg.shot;
          const row = document.createElement('div');
          row.className = `ma-shot-row ${shot.id === s.selectedShotId ? 'is-active' : ''}`;
          row.setAttribute('role', 'button');
          row.tabIndex = 0;

          if (editingShotId === shot.id) {
            const inp = document.createElement('input');
            inp.className = 'ma-input';
            inp.value = shot.label;
            inp.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') {
                editingShotId = null;
                actions.onRenameShot(shot.id, inp.value);
              } else if (e.key === 'Escape') {
                editingShotId = null;
                renderDock();
              }
            });
            inp.addEventListener('blur', () => {
              const val = inp.value;
              editingShotId = null;
              actions.onRenameShot(shot.id, val);
            });
            row.appendChild(inp);
            window.setTimeout(() => inp.focus(), 0);
          } else {
            const top = document.createElement('div');
            top.className = 'ma-shot-row-top';
            top.innerHTML = `<span><span class="ma-shot-idx">${String(seg.index + 1).padStart(2, '0')}</span>${escapeHtml(shot.label)}</span><span class="ma-mono-val">${seg.durationSec.toFixed(1)}s</span>`;

            const sub = document.createElement('div');
            sub.className = 'ma-shot-row-sub';
            sub.textContent = shot.subtitleTh || '—';

            const acts = document.createElement('div');
            acts.className = 'ma-shot-actions';
            acts.append(
              makeMini('↑', 'เลื่อนขึ้น', '', seg.index === 0, () => actions.onMoveShot(shot.id, -1)),
              makeMini('↓', 'เลื่อนลง', '', seg.index === segs.length - 1, () => actions.onMoveShot(shot.id, 1)),
              makeMini('✎', 'เปลี่ยนชื่อช็อต', '', false, () => { editingShotId = shot.id; renderDock(); }),
              makeMini('⧉', 'ทำซ้ำช็อต', '', false, () => actions.onDuplicateShot(shot.id)),
              makeMini('×', 'ลบช็อต', 'is-danger', segs.length <= 1, () => actions.onDeleteShot(shot.id))
            );

            row.append(top, sub);
            if (shot.cutawayImage) {
              const tag = document.createElement('span');
              tag.className = 'ma-shot-lock';
              tag.textContent = 'มีภาพ AI แทรก';
              row.appendChild(tag);
            }
            row.appendChild(acts);
            row.addEventListener('click', () => actions.onSelectShot(shot.id));
            row.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') actions.onSelectShot(shot.id);
            });
          }
          scroll.appendChild(row);
        }

        const addWrap = document.createElement('div');
        addWrap.style.padding = '10px 12px';
        addWrap.appendChild(makeBtn('+ เพิ่มช็อตใหม่', 'ma-btn ma-btn-block', actions.onAddShot));
        scroll.appendChild(addWrap);
      }
    } else if (effectiveStep === 2) {
      const actors = getProjectActors(s.project);
      const slot: 0 | 1 = s.activeActorSlot === 1 && actors.length > 1 ? 1 : 0;
      const activeActor: ActorProfile = actors[slot];
      const shot = store.getSelectedShot();

      head.innerHTML = `<span>2. ตัวละคร</span><span class="ma-mono-val">${actors.length} คน</span>`;
      const body = document.createElement('div');
      body.className = 'ma-insp-body';
      body.style.paddingTop = '10px';

      // Actor slot switcher + toggle 2nd actor
      const slotRow = document.createElement('div');
      slotRow.className = 'ma-grid-2';
      slotRow.append(
        makeBtn(`1: ${actors[0].name}`, `ma-btn ${slot === 0 ? 'is-active' : ''}`, () => {
          store.patch({ activeActorSlot: 0 }, 'actor');
        }),
        actors.length > 1
          ? makeBtn(`2: ${actors[1].name}`, `ma-btn ${slot === 1 ? 'is-active' : ''}`, () => {
              store.patch({ activeActorSlot: 1 }, 'actor');
            })
          : makeBtn('+ เพิ่มตัวละคร 2', 'ma-btn', () => actions.onToggleSecondActor(true))
      );
      body.appendChild(slotRow);

      if (actors.length > 1) {
        body.appendChild(
          makeBtn('ซ่อนตัวละครที่ 2 (กลับเป็น 1 คน)', 'ma-btn ma-btn-sm ma-btn-ghost ma-btn-block', () => actions.onToggleSecondActor(false))
        );
      }

      // Cast Presets
      body.appendChild(sectionLabel('ตัวละครสำเร็จรูป'));
      const presetGrid = document.createElement('div');
      presetGrid.className = 'ma-grid-2';
      for (const preset of CAST_PRESETS) {
        presetGrid.appendChild(
          makeBtn(preset.name, 'ma-btn ma-btn-sm', () => {
            store.updateProject((d) => {
              const cur = getProjectActors(d);
              const updated: ActorProfile = {
                ...structuredClone(preset),
                id: cur[slot]?.id || `actor-${slot + 1}`,
                position: cur.length > 1 ? (slot === 0 ? 'left' : 'right') : 'center',
              };
              cur[slot] = updated;
              d.actors = cur;
              d.actor = getActorConfigFromProfile(cur[0]);
            });
            actions.onUpdateActor();
          })
        );
      }
      body.appendChild(presetGrid);

      // Name
      body.appendChild(sectionLabel('ชื่อตัวละคร'));
      const nameInp = document.createElement('input');
      nameInp.className = 'ma-input';
      nameInp.value = activeActor.name;
      nameInp.addEventListener('change', () => {
        store.updateProject((d) => {
          const cur = getProjectActors(d);
          cur[slot].name = nameInp.value.trim() || `ตัวละคร ${slot + 1}`;
          d.actors = cur;
          d.actor = getActorConfigFromProfile(cur[0]);
        });
        actions.onUpdateActor();
      });
      body.appendChild(nameInp);

      // Hair style selector
      body.appendChild(sectionLabel('ทรงผม'));
      const hairGrid = document.createElement('div');
      hairGrid.className = 'ma-grid-3';
      for (const h of HAIR_LABELS) {
        hairGrid.appendChild(
          makeBtn(h.label, `ma-btn ma-btn-sm ${(activeActor.hairStyle ?? 'short') === h.id ? 'is-active' : ''}`, () => {
            store.updateProject((d) => {
              const cur = getProjectActors(d);
              cur[slot].hairStyle = h.id;
              d.actors = cur;
              d.actor = getActorConfigFromProfile(cur[0]);
            });
            actions.onUpdateActor();
          })
        );
      }
      body.appendChild(hairGrid);

      // Prop selector
      body.appendChild(sectionLabel('พร็อพในมือ'));
      const propGrid = document.createElement('div');
      propGrid.className = 'ma-grid-2';
      for (const pr of PROP_LABELS) {
        propGrid.appendChild(
          makeBtn(pr.label, `ma-btn ma-btn-sm ${activeActor.propType === pr.id ? 'is-active' : ''}`, () => {
            store.updateProject((d) => {
              const cur = getProjectActors(d);
              cur[slot].propType = pr.id;
              d.actors = cur;
              d.actor = getActorConfigFromProfile(cur[0]);
            });
            actions.onUpdateActor();
          })
        );
      }
      body.appendChild(propGrid);

      // Pose for active actor in current shot
      const activePose = slot === 0 ? shot.pose : shot.secondaryPose ?? 'idle';
      const activeExpr = slot === 0 ? shot.expression : shot.secondaryExpression ?? 'neutral';

      body.appendChild(sectionLabel(`ท่าทางในช็อตนี้ (${activeActor.name})`));
      const poseGrid = document.createElement('div');
      poseGrid.className = 'ma-grid-2';
      for (const p of POSE_LABELS) {
        poseGrid.appendChild(
          makeBtn(p.label, `ma-btn ma-btn-sm ${activePose === p.id ? 'is-active' : ''}`, () => actions.onSetPose(p.id, slot))
        );
      }
      body.appendChild(poseGrid);

      body.appendChild(sectionLabel(`สีหน้าในช็อตนี้ (${activeActor.name})`));
      const exprGrid = document.createElement('div');
      exprGrid.className = 'ma-grid-2';
      for (const e of EXPR_LABELS) {
        exprGrid.appendChild(
          makeBtn(e.label, `ma-btn ma-btn-sm ${activeExpr === e.id ? 'is-active' : ''}`, () => actions.onSetExpression(e.id, slot))
        );
      }
      body.appendChild(exprGrid);

      // Palette color pickers
      body.appendChild(sectionLabel('สีผิว / เสื้อ / กางเกง / ผม'));
      const palGrid = document.createElement('div');
      palGrid.className = 'ma-color-grid';
      const palKeys: Array<{ key: keyof ActorPalette; label: string }> = [
        { key: 'skin', label: 'ผิว' },
        { key: 'shirt', label: 'เสื้อ' },
        { key: 'pants', label: 'กางเกง' },
        { key: 'hair', label: 'ผม' },
      ];
      for (const pk of palKeys) {
        const chip = document.createElement('label');
        chip.className = 'ma-color-chip';
        chip.textContent = pk.label;
        const c = document.createElement('input');
        c.type = 'color';
        c.value = activeActor.palette[pk.key];
        c.addEventListener('input', () => {
          store.updateProject((d) => {
            const cur = getProjectActors(d);
            cur[slot].palette[pk.key] = c.value;
            d.actors = cur;
            d.actor = getActorConfigFromProfile(cur[0]);
          }, false);
          actions.onUpdateActor();
        });
        chip.appendChild(c);
        palGrid.appendChild(chip);
      }
      body.appendChild(palGrid);

      if (s.proMode) {
        body.appendChild(
          makeBtn(
            s.blinkEnabled ? 'Auto-Blink: เปิด' : 'Auto-Blink: ปิด',
            `ma-btn ma-btn-sm ma-btn-block ${s.blinkEnabled ? 'is-active' : ''}`,
            actions.onToggleBlink
          )
        );
        const outVal = document.createElement('span');
        outVal.className = 'ma-mono-val';
        outVal.textContent = activeActor.outlineThickness.toFixed(3);
        const outLbl = document.createElement('div');
        outLbl.className = 'ma-label';
        const outTxt = document.createElement('span');
        outTxt.textContent = 'ความหนาเส้นขอบ (Pro)';
        outLbl.append(outTxt, outVal);
        const outRange = document.createElement('input');
        outRange.type = 'range';
        outRange.className = 'ma-range';
        outRange.min = '0.012';
        outRange.max = '0.055';
        outRange.step = '0.002';
        outRange.value = String(activeActor.outlineThickness);
        outRange.addEventListener('input', () => {
          const v = Number(outRange.value);
          outVal.textContent = v.toFixed(3);
          store.updateProject((d) => {
            const cur = getProjectActors(d);
            cur[slot].outlineThickness = v;
            d.actors = cur;
            d.actor = getActorConfigFromProfile(cur[0]);
          }, false);
          actions.onUpdateActor();
        });
        body.append(outLbl, outRange);
      }

      scroll.appendChild(body);
    } else if (effectiveStep === 3) {
      const shot = store.getSelectedShot();
      head.innerHTML = `<span>3. มุมกล้อง</span><span class="ma-mono-val">${escapeHtml(shot.id)}</span>`;
      const body = document.createElement('div');
      body.className = 'ma-insp-body';
      body.style.paddingTop = '10px';

      body.appendChild(sectionLabel('มุมกล้องสำเร็จรูป (1 คลิก)'));
      const presetGrid = document.createElement('div');
      presetGrid.className = 'ma-grid-2';
      for (const cp of CAM_PRESETS) {
        presetGrid.appendChild(
          makeBtn(cp.label, `ma-btn ma-btn-sm ${shot.cameraPreset === cp.id ? 'is-active' : ''}`, () => actions.onApplyCameraPreset(cp.id))
        );
      }
      body.appendChild(presetGrid);

      body.appendChild(sectionLabel('การเคลื่อนกล้อง'));
      const motGrid = document.createElement('div');
      motGrid.className = 'ma-grid-2';
      for (const cm of CAM_MOTIONS) {
        motGrid.appendChild(
          makeBtn(cm.label, `ma-btn ma-btn-sm ${(shot.cameraMotion || 'static') === cm.id ? 'is-active' : ''}`, () => actions.onSetCameraMotion(cm.id))
        );
      }
      body.appendChild(motGrid);

      body.append(
        makeBtn(
          s.freeOrbit ? 'หมุนกล้องด้วยเมาส์: อิสระ' : 'หมุนกล้อง: เล่นตามช็อต',
          `ma-btn ma-btn-block ${s.freeOrbit ? 'is-active' : ''}`,
          actions.onToggleOrbit
        ),
        makeBtn('บันทึกมุมกล้องที่หมุนอยู่ใส่ช็อตนี้', 'ma-btn ma-btn-primary ma-btn-block', actions.onSaveCamera)
      );

      if (s.proMode) {
        const camInfo = document.createElement('div');
        camInfo.className = 'ma-label';
        camInfo.innerHTML = `<span>FOV ${shot.camera.fov}°</span><span class="ma-mono-val">${shot.camera.pos.map((v) => v.toFixed(1)).join(', ')}</span>`;
        body.append(camInfo, makeBtn('คัดลอกภาพเฟรมไว้ตรวจ (Pro)', 'ma-btn ma-btn-block', actions.onCopyCritiqueFrame));
      }

      scroll.appendChild(body);
    } else {
      const kit = generatePublishKit(s.project);
      head.innerHTML = `<span>เช็กก่อนโพสต์</span><span class="ma-mono-val">${kit.totalSec.toFixed(1)} วิ</span>`;
      const body = document.createElement('div');
      body.className = 'ma-insp-body';
      body.style.paddingTop = '10px';

      for (const ch of kit.checks) {
        const row = document.createElement('div');
        row.className = `ma-check-row ${ch.ok ? 'is-ok' : 'is-warn'}`;
        row.innerHTML = `
          <span class="ma-check-icon">${ch.ok ? '✓' : '!'}</span>
          <div>
            <div class="ma-check-title">${escapeHtml(ch.labelTh)}</div>
            <div class="ma-check-detail">${escapeHtml(ch.detailTh)}</div>
          </div>
        `;
        body.appendChild(row);
      }

      const tip = document.createElement('div');
      tip.className = 'ma-tip-box';
      tip.textContent = kit.platformAdvice;
      body.appendChild(tip);

      scroll.appendChild(body);
    }

    dock.append(head, scroll);
  }

  renderDock();
  store.subscribe((_s, topic) => {
    if (topic !== 'transport' && topic !== 'timeline') renderDock();
  });
  return { rail, dock };
}

export function applyCameraPresetToShot(shot: ShotConfig, preset: CameraPreset, hasTwoActors: boolean): void {
  const nextCam = getCameraPresetConfig(preset, hasTwoActors);
  shot.camera = nextCam;
  shot.cameraPreset = preset;
  shot.cameraLockedByUser = true;
}

function sectionLabel(text: string): HTMLElement {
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

function makeMini(txt: string, title: string, cls: string, disabled: boolean, fn: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `ma-mini-btn ${cls}`.trim();
  b.textContent = txt;
  b.title = title;
  b.disabled = disabled;
  b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  return b;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
