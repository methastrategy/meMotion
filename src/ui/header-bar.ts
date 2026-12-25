/**
 * Unified 40px Frameless Studio Header Bar (`decorations: false`).
 * Displays plain-Thai 4-Step Creator Stepper, Undo/Redo, Aspect, Safe-Zone,
 * Pro Mode toggle, Bridge status, and native window caption controls.
 */

import type { CreatorStep, StudioStore } from '../state/studio-store.js';
import {
  ICON_WIN_CLOSE,
  ICON_WIN_MAX,
  ICON_WIN_MIN,
  ICON_WIN_RESTORE,
} from './window-chrome.js';

export interface HeaderActions {
  onStepChange: (step: CreatorStep) => void;
  onToggleProMode: () => void;
  onToggleAspect: () => void;
  onToggleSafeZone: () => void;
  onOpenQuickStart: () => void;
  onConnectBridge: () => void;
  onExportMp4: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
}

export interface HeaderBarHandle {
  element: HTMLElement;
  setMaximized: (maximized: boolean) => void;
}

const CREATOR_STEPS: Array<{ step: CreatorStep; label: string }> = [
  { step: 1, label: '1. เรื่อง & บท' },
  { step: 2, label: '2. ตัวละคร & ฉาก' },
  { step: 3, label: '3. กล้อง เสียง & ซับ' },
  { step: 4, label: '4. ส่งออก & โพสต์' },
];

export function createHeaderBar(store: StudioStore, actions: HeaderActions): HeaderBarHandle {
  const header = document.createElement('header');
  header.className = 'ma-header';
  header.setAttribute('data-tauri-drag-region', 'true');

  const left = document.createElement('div');
  left.className = 'ma-header-left';
  left.setAttribute('data-tauri-drag-region', 'true');
  left.innerHTML = `
    <span class="ma-brand"><span class="ma-brand-mark">A</span><span>meAnima</span></span>
    <span class="ma-sep-v"></span>
    <span class="ma-proj-title" data-role="title"></span>
    <span class="ma-dirty-dot" data-role="dirty" title="มีการเปลี่ยนแปลงที่ยังไม่บันทึก" style="display:none"></span>
  `;

  const center = document.createElement('nav');
  center.className = 'ma-header-center ma-stepper';
  center.setAttribute('aria-label', 'ขั้นตอนสร้างคลิป');
  const stepBtns = new Map<CreatorStep, HTMLButtonElement>();
  for (const s of CREATOR_STEPS) {
    const b = makeHeaderBtn(s.label, 'ma-btn ma-btn-sm ma-btn-ghost ma-step-btn', () => actions.onStepChange(s.step));
    stepBtns.set(s.step, b);
    center.appendChild(b);
  }

  const right = document.createElement('div');
  right.className = 'ma-header-right';

  const btnUndo = makeHeaderBtn('↶', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onUndo);
  btnUndo.title = 'ย้อนกลับ (Ctrl+Z)';
  const btnRedo = makeHeaderBtn('↷', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onRedo);
  btnRedo.title = 'ทำซ้ำ (Ctrl+Shift+Z)';

  const btnAspect = makeHeaderBtn('9:16', 'ma-btn ma-btn-sm', actions.onToggleAspect);
  btnAspect.title = 'สลับสัดส่วนแนวตั้ง 9:16 / แนวนอน 16:9';

  const btnGuide = makeHeaderBtn('กรอบซับ', 'ma-btn ma-btn-sm', actions.onToggleSafeZone);
  btnGuide.title = 'เปิด/ปิดเส้นขอบกันปุ่ม TikTok บัง (G)';

  const btnPro = makeHeaderBtn('ขั้นสูง', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onToggleProMode);
  btnPro.title = 'เปิด/ปิดเครื่องมือขั้นสูง (Pro: FOV, JSON, เส้นขอบ, Bridge URL)';

  const bridgePill = document.createElement('button');
  bridgePill.type = 'button';
  bridgePill.className = 'ma-status-pill';
  bridgePill.title = 'คลิกเพื่อเชื่อมเครื่องมือเสียง/เรนเดอร์ 1080p ในเครื่อง';
  bridgePill.innerHTML = `<span class="ma-dot" data-role="bdot"></span><span data-role="btxt">เว็บโหมด</span>`;
  bridgePill.addEventListener('click', actions.onConnectBridge);

  const btnHelp = makeHeaderBtn('?', 'ma-btn ma-btn-sm ma-btn-ghost', actions.onOpenQuickStart);
  btnHelp.title = 'คู่มือเริ่มต้น & คีย์ลัด';

  const btnExport = makeHeaderBtn('ส่งออก', 'ma-btn ma-btn-sm ma-btn-primary', actions.onExportMp4);

  right.append(btnUndo, btnRedo, btnAspect, btnGuide, btnPro, bridgePill, btnHelp, btnExport);

  const winCtrls = document.createElement('div');
  winCtrls.className = 'ma-win-controls';
  winCtrls.setAttribute('role', 'group');
  winCtrls.setAttribute('aria-label', 'Window controls');
  const bMin = makeWinBtn(ICON_WIN_MIN, 'Minimize', '', actions.onMinimize);
  const bMax = makeWinBtn(ICON_WIN_RESTORE, 'Restore window', '', actions.onToggleMaximize);
  bMax.setAttribute('aria-pressed', 'true');
  const bClose = makeWinBtn(ICON_WIN_CLOSE, 'Close', 'is-close', actions.onClose);
  winCtrls.append(bMin, bMax, bClose);
  right.appendChild(winCtrls);

  header.append(left, center, right);

  const titleEl = left.querySelector('[data-role="title"]') as HTMLElement;
  const dirtyEl = left.querySelector('[data-role="dirty"]') as HTMLElement;
  const bDot = bridgePill.querySelector('[data-role="bdot"]') as HTMLElement;
  const bTxt = bridgePill.querySelector('[data-role="btxt"]') as HTMLElement;

  function sync(): void {
    const s = store.getState();
    titleEl.textContent = s.project.title;
    dirtyEl.style.display = s.dirty ? 'inline-block' : 'none';
    for (const [step, btn] of stepBtns) {
      btn.classList.toggle('is-active', s.creatorStep === step);
    }
    btnAspect.textContent = s.project.aspectRatio;
    btnGuide.classList.toggle('is-active', s.safeZoneVisible);
    btnPro.classList.toggle('is-active', s.proMode);
    btnUndo.disabled = !s.canUndo;
    btnRedo.disabled = !s.canRedo;
    btnExport.disabled = s.renderJob.status === 'running';
    btnExport.textContent = s.renderJob.status === 'running' ? 'กำลังสร้าง...' : 'ส่งออก';

    bDot.className = 'ma-dot';
    if (s.bridgeStatus === 'online') {
      bDot.classList.add('is-online');
      bTxt.textContent = '1080p พร้อม';
    } else if (s.bridgeStatus === 'connecting') {
      bDot.classList.add('is-busy');
      bTxt.textContent = 'กำลังเชื่อม...';
    } else if (s.bridgeStatus === 'error') {
      bTxt.textContent = 'เชื่อมไม่ได้';
    } else {
      bTxt.textContent = 'เว็บโหมด';
    }
  }

  function setMaximized(maximized: boolean): void {
    bMax.innerHTML = maximized ? ICON_WIN_RESTORE : ICON_WIN_MAX;
    const label = maximized ? 'Restore window' : 'Maximize window';
    bMax.title = label;
    bMax.setAttribute('aria-label', label);
    bMax.setAttribute('aria-pressed', String(maximized));
  }

  sync();
  store.subscribe(sync);
  return { element: header, setMaximized };
}

function makeHeaderBtn(label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function makeWinBtn(iconSvg: string, title: string, extra: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `ma-win-btn ${extra}`.trim();
  b.innerHTML = iconSvg;
  b.title = title;
  b.setAttribute('aria-label', title);
  b.addEventListener('click', onClick);
  return b;
}
