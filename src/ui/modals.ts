/**
 * Accessible darkroom modals (Quick-Start Onboarding & 3-Step /megen Prompt Builder).
 */

import { buildThreeStepPrompts, type meGenProject } from '../types/project.js';

export function showToast(message: string, kind: 'info' | 'success' | 'warn' | 'error' = 'info'): void {
  let host = document.querySelector('.ma-toast-host') as HTMLElement | null;
  if (!host) {
    host = document.createElement('div');
    host.className = 'ma-toast-host';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `ma-toast is-${kind}`;
  el.textContent = message;
  host.appendChild(el);
  window.setTimeout(() => el.remove(), 3400);
}

function openModal(title: string, body: HTMLElement): () => void {
  const backdrop = document.createElement('div');
  backdrop.className = 'ma-modal-backdrop';
  const dialog = document.createElement('div');
  dialog.className = 'ma-modal';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');

  const head = document.createElement('div');
  head.className = 'ma-modal-head';
  const tSpan = document.createElement('span');
  tSpan.textContent = title;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ma-btn ma-btn-sm ma-btn-ghost';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Close modal');
  head.append(tSpan, closeBtn);

  const bodyWrap = document.createElement('div');
  bodyWrap.className = 'ma-modal-body';
  bodyWrap.appendChild(body);
  dialog.append(head, bodyWrap);
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);

  const close = () => {
    window.removeEventListener('keydown', onKey);
    backdrop.remove();
  };
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') close();
  };
  window.addEventListener('keydown', onKey);
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) close();
  });
  return close;
}

export function openPromptBuilderModal(project: meGenProject): void {
  const prompts = buildThreeStepPrompts(project);
  const body = document.createElement('div');
  body.style.display = 'flex';
  body.style.flexDirection = 'column';
  body.style.gap = '12px';

  const items: Array<[string, string]> = [
    ['Step 1 — 3D R15 Actor Look-Dev', prompts.step1],
    ['Step 2 — Cutscene Stage & Thai Subtitles', prompts.step2],
    ['Step 3 — Thai Voiceover & MP4 Render', prompts.step3],
  ];
  for (const [label, text] of items) {
    const field = document.createElement('div');
    field.className = 'ma-field';
    const top = document.createElement('div');
    top.className = 'ma-label';
    const strong = document.createElement('strong');
    strong.textContent = label;
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'ma-btn ma-btn-sm';
    copy.textContent = 'Copy';
    copy.addEventListener('click', () => {
      navigator.clipboard?.writeText(text).then(() => showToast(`Copied ${label}`, 'success')).catch(() => {});
    });
    top.append(strong, copy);
    const pre = document.createElement('pre');
    pre.className = 'ma-pre';
    pre.textContent = text;
    field.append(top, pre);
    body.appendChild(field);
  }
  openModal('3-Step /megen Prompt Builder', body);
}

export function openQuickStartModal(
  onConnectBridge: () => void,
  onOpenPrompts: () => void,
  onResetDemo?: () => void
): void {
  const body = document.createElement('div');
  body.style.display = 'flex';
  body.style.flexDirection = 'column';
  body.style.gap = '12px';
  body.innerHTML = `
    <div style="font-size:12px;color:var(--ink-secondary);line-height:1.55">
      <strong>meAnima Studio</strong> auto-saves drafts locally in your browser. Connect the local <code>/megen</code> bridge (<code>127.0.0.1:4173</code>) when you want Thai TTS voiceover, live preview audio, SSE hot-reload, and deterministic 3D MP4 export.
    </div>
    <div style="font-family:var(--font-mono);font-size:11px;color:var(--ink-secondary);line-height:1.8">
      <div><strong>Space</strong> — Play / Pause timeline</div>
      <div><strong>← / →</strong> — Step backward / forward 0.25s</div>
      <div><strong>1 / 2</strong> — Switch Actor Lab / Cutscene mode</div>
      <div><strong>G</strong> — Toggle thin Safe-Zone guides</div>
      <div><strong>S</strong> — Lock &amp; save camera to active shot</div>
      <div><strong>Ctrl+Z / Ctrl+Shift+Z</strong> — Undo / Redo project edits</div>
      <div><strong>Ctrl+S</strong> — Save to bridge or export project.json</div>
    </div>
  `;
  const row = document.createElement('div');
  row.className = 'ma-grid-2';
  const b1 = document.createElement('button');
  b1.type = 'button';
  b1.className = 'ma-btn ma-btn-primary';
  b1.textContent = 'Connect Bridge (127.0.0.1:4173)';
  const b2 = document.createElement('button');
  b2.type = 'button';
  b2.className = 'ma-btn';
  b2.textContent = '3-Step Prompt Builder';
  row.append(b1, b2);
  body.appendChild(row);
  let bReset: HTMLButtonElement | null = null;
  if (onResetDemo) {
    bReset = document.createElement('button');
    bReset.type = 'button';
    bReset.className = 'ma-btn ma-btn-block';
    bReset.textContent = 'Reset Local Draft to Default Demo';
    body.appendChild(bReset);
  }
  const close = openModal('Quick-Start & Shortcuts', body);
  b1.addEventListener('click', () => { close(); onConnectBridge(); });
  b2.addEventListener('click', () => { close(); onOpenPrompts(); });
  bReset?.addEventListener('click', () => { close(); onResetDemo?.(); });
}
