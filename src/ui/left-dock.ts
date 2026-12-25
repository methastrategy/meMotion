/**
 * Left Icon Rail + Collapsible Flat Dock:
 *   - Shots Filmstrip (with Rename, Move Up/Down, Duplicate, Delete)
 *   - Actor & Look-Dev (Name, Pose, Expression, Blink, Palette Colors, Outline, Backdrop)
 *   - meGen Prompts & JSON
 */

import type { LeftDockTab, StudioStore } from '../state/studio-store.js';
import {
  buildTimeline,
  getTotalDuration,
  type ActorExpression,
  type ActorPalette,
  type ActorPose,
  type ShotConfig,
} from '../types/project.js';

export interface LeftDockActions {
  onSelectShot: (shotId: string) => void;
  onAddShot: () => void;
  onDuplicateShot: (shotId: string) => void;
  onDeleteShot: (shotId: string) => void;
  onMoveShot: (shotId: string, delta: -1 | 1) => void;
  onRenameShot: (shotId: string, newLabel: string) => void;
  onSetPose: (pose: ActorPose) => void;
  onSetExpression: (expr: ActorExpression) => void;
  onToggleBlink: () => void;
  onSetEnvPreset: (preset: 'bangkok-night-condo' | 'studio-neutral') => void;
  onUpdateActor: () => void;
  onOpenPrompts: () => void;
  onImportJson: () => void;
  onExportJson: () => void;
}

const POSE_LABELS: Array<{ id: ActorPose; label: string }> = [
  { id: 'idle', label: 'Idle · ยืนพัก' },
  { id: 'hold-phone', label: 'Phone · ถือมือถือ' },
  { id: 'look-back', label: 'Look · หันหลัง' },
  { id: 'fear-crouch', label: 'Crouch · ก้มกลัว' },
];

const EXPR_LABELS: Array<{ id: ActorExpression; label: string }> = [
  { id: 'neutral', label: 'Neutral · ปกติ' },
  { id: 'shock', label: 'Shock · ตกใจ' },
  { id: 'tense', label: 'Tense · ตึงเครียด' },
  { id: 'talk', label: 'Talk · พูด' },
];

export function createLeftDock(
  store: StudioStore,
  actions: LeftDockActions
): { rail: HTMLElement; dock: HTMLElement } {
  const rail = document.createElement('nav');
  rail.className = 'ma-rail';
  rail.setAttribute('aria-label', 'Workspace tools');

  const dock = document.createElement('aside');
  dock.className = 'ma-left-dock';

  const tabs: Array<{ id: LeftDockTab; icon: string; title: string }> = [
    { id: 'shots', icon: '▤', title: 'Shots & Filmstrip' },
    { id: 'actor', icon: '◉', title: 'Actor & Look-Dev' },
    { id: 'prompts', icon: '⌘', title: 'meGen Prompts & JSON' },
  ];

  const railButtons = new Map<LeftDockTab, HTMLButtonElement>();
  for (const t of tabs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ma-rail-btn';
    b.textContent = t.icon;
    b.title = t.title;
    b.setAttribute('aria-label', t.title);
    b.addEventListener('click', () => {
      const s = store.getState();
      if (s.leftOpen && s.leftTab === t.id) {
        store.patch({ leftOpen: false }, 'dock');
      } else {
        store.patch({ leftOpen: true, leftTab: t.id }, 'dock');
      }
    });
    railButtons.set(t.id, b);
    rail.appendChild(b);
  }

  let editingShotId: string | null = null;

  function renderDock(): void {
    const s = store.getState();
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    const sheetTab =
      s.mobileSheet === 'shots' || s.mobileSheet === 'actor' || s.mobileSheet === 'prompts'
        ? s.mobileSheet
        : null;
    const activeTab: LeftDockTab = isMobile && sheetTab ? sheetTab : s.leftTab;
    dock.classList.toggle('is-collapsed', !isMobile && !s.leftOpen);
    for (const [id, btn] of railButtons) {
      btn.classList.toggle('is-active', s.leftOpen && s.leftTab === id);
    }
    if (!isMobile && !s.leftOpen) return;

    dock.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'ma-dock-head';
    const scroll = document.createElement('div');
    scroll.className = 'ma-dock-scroll';

    if (activeTab === 'shots') {
      const total = getTotalDuration(s.project.shots, s.project.shotGapSec);
      head.innerHTML = `<span>Shots (${s.project.shots.length})</span><span class="ma-mono-val">${total.toFixed(1)}s</span>`;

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
          const mk = (txt: string, title: string, cls: string, disabled: boolean, fn: () => void) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `ma-mini-btn ${cls}`.trim();
            b.textContent = txt;
            b.title = title;
            b.disabled = disabled;
            b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
            return b;
          };
          acts.append(
            mk('↑', 'Move Up', '', seg.index === 0, () => actions.onMoveShot(shot.id, -1)),
            mk('↓', 'Move Down', '', seg.index === segs.length - 1, () => actions.onMoveShot(shot.id, 1)),
            mk('✎', 'Rename Shot', '', false, () => { editingShotId = shot.id; renderDock(); }),
            mk('⧉', 'Duplicate Shot', '', false, () => actions.onDuplicateShot(shot.id)),
            mk('×', 'Delete Shot', 'is-danger', segs.length <= 1, () => actions.onDeleteShot(shot.id))
          );

          row.append(top, sub);
          if (shot.cameraLockedByUser) {
            const lk = document.createElement('span');
            lk.className = 'ma-shot-lock';
            lk.textContent = 'CAM LOCKED';
            row.appendChild(lk);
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
      addWrap.appendChild(makeBtn('+ Add Shot', 'ma-btn ma-btn-block', actions.onAddShot));
      scroll.appendChild(addWrap);
    } else if (activeTab === 'actor') {
      const shot = store.getSelectedShot();
      head.innerHTML = `<span>Actor · ${escapeHtml(s.project.actor.name)}</span>`;

      const body = document.createElement('div');
      body.className = 'ma-insp-body';
      body.style.paddingTop = '10px';

      // Actor Name
      const nameLbl = document.createElement('div');
      nameLbl.className = 'ma-label';
      nameLbl.textContent = 'Actor Name';
      const nameInp = document.createElement('input');
      nameInp.className = 'ma-input';
      nameInp.value = s.project.actor.name;
      nameInp.addEventListener('change', () => {
        store.updateProject((d) => { d.actor.name = nameInp.value.trim() || 'Actor'; });
        actions.onUpdateActor();
      });
      body.append(nameLbl, nameInp);

      // Pose
      const poseLbl = document.createElement('div');
      poseLbl.className = 'ma-label';
      poseLbl.textContent = 'Pose / ท่าทาง';
      const poseGrid = document.createElement('div');
      poseGrid.className = 'ma-grid-2';
      for (const p of POSE_LABELS) {
        poseGrid.appendChild(makeBtn(p.label, `ma-btn ${shot.pose === p.id ? 'is-active' : ''}`, () => actions.onSetPose(p.id)));
      }
      body.append(poseLbl, poseGrid);

      // Expression
      const exprLbl = document.createElement('div');
      exprLbl.className = 'ma-label';
      exprLbl.textContent = 'Expression / สีหน้า';
      const exprGrid = document.createElement('div');
      exprGrid.className = 'ma-grid-2';
      for (const e of EXPR_LABELS) {
        exprGrid.appendChild(makeBtn(e.label, `ma-btn ${shot.expression === e.id ? 'is-active' : ''}`, () => actions.onSetExpression(e.id)));
      }
      body.append(exprLbl, exprGrid);

      const blinkBtn = makeBtn(
        s.blinkEnabled ? 'Auto-Blink: ON' : 'Auto-Blink: OFF',
        `ma-btn ma-btn-block ${s.blinkEnabled ? 'is-active' : ''}`,
        actions.onToggleBlink
      );
      body.appendChild(blinkBtn);

      // Palette color pickers
      const palLbl = document.createElement('div');
      palLbl.className = 'ma-label';
      palLbl.textContent = 'Outfit & Palette / สีชุด';
      const palGrid = document.createElement('div');
      palGrid.className = 'ma-color-grid';
      const palKeys: Array<{ key: keyof ActorPalette; label: string }> = [
        { key: 'skin', label: 'Skin' },
        { key: 'shirt', label: 'Shirt' },
        { key: 'pants', label: 'Pants' },
        { key: 'hair', label: 'Hair' },
      ];
      for (const pk of palKeys) {
        const chip = document.createElement('label');
        chip.className = 'ma-color-chip';
        chip.textContent = pk.label;
        const c = document.createElement('input');
        c.type = 'color';
        c.value = s.project.actor.palette[pk.key];
        c.addEventListener('input', () => {
          store.updateProject((d) => { d.actor.palette[pk.key] = c.value; }, false);
          actions.onUpdateActor();
        });
        chip.appendChild(c);
        palGrid.appendChild(chip);
      }
      body.append(palLbl, palGrid);

      // Outline thickness slider
      const outVal = document.createElement('span');
      outVal.className = 'ma-mono-val';
      outVal.textContent = s.project.actor.outlineThickness.toFixed(3);
      const outLbl = document.createElement('div');
      outLbl.className = 'ma-label';
      const outTxt = document.createElement('span');
      outTxt.textContent = 'Ink Outline';
      outLbl.append(outTxt, outVal);
      const outRange = document.createElement('input');
      outRange.type = 'range';
      outRange.className = 'ma-range';
      outRange.min = '0.012';
      outRange.max = '0.055';
      outRange.step = '0.002';
      outRange.value = String(s.project.actor.outlineThickness);
      outRange.addEventListener('input', () => {
        const v = Number(outRange.value);
        outVal.textContent = v.toFixed(3);
        store.updateProject((d) => { d.actor.outlineThickness = v; }, false);
        actions.onUpdateActor();
      });
      body.append(outLbl, outRange);

      // Backdrop toggle
      const setLbl = document.createElement('div');
      setLbl.className = 'ma-label';
      setLbl.textContent = 'Backdrop / ฉากหลัง';
      const setGrid = document.createElement('div');
      setGrid.className = 'ma-grid-2';
      setGrid.append(
        makeBtn('Condo Night', `ma-btn ${s.project.environment.preset === 'bangkok-night-condo' ? 'is-active' : ''}`, () => actions.onSetEnvPreset('bangkok-night-condo')),
        makeBtn('Look-Dev Grid', `ma-btn ${s.project.environment.preset === 'studio-neutral' ? 'is-active' : ''}`, () => actions.onSetEnvPreset('studio-neutral'))
      );
      body.append(setLbl, setGrid);
      scroll.appendChild(body);
    } else {
      head.innerHTML = `<span>/megen Project</span>`;
      const body = document.createElement('div');
      body.className = 'ma-insp-body';
      body.style.paddingTop = '10px';
      body.innerHTML = `<div class="ma-empty-note" style="padding:0">Export or import <code>project.json</code> to collaborate directly with <code>/megen</code>, or copy ready-made 3-step prompts.</div>`;
      body.append(
        makeBtn('3-Step Prompt Builder', 'ma-btn ma-btn-primary ma-btn-block', actions.onOpenPrompts),
        makeBtn('Import project.json', 'ma-btn ma-btn-block', actions.onImportJson),
        makeBtn('Export project.json', 'ma-btn ma-btn-block', actions.onExportJson)
      );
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

function makeBtn(label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
