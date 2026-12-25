/**
 * Shared Subtitle Style Class & XSS-Safe Thai Phrase/Word Wrapping Helper
 * so interactive preview and headless ?render=1 MP4 match cleanly with zero mid-word breaks.
 */

import type { SubtitleStyle } from '../types/project.js';

const THAI_COMPOUND_WORDS = new Set([
  'สนามบิน',
  'คีย์การ์ด',
  'แจ้งเตือน',
  'ข้างเตียง',
  'ข้างนอก',
  'เชียงใหม่',
  'กรุงเทพมหานคร',
  'กรุงเทพฯ',
  'กรุงเทพ',
  'ห้องน้ำ',
  'หน้าประตู',
  'หน้าห้อง',
  'เหมือน',
  'มือถือ',
  'พรุ่งนี้',
  'เที่ยงคืน',
  'หัวเราะ',
]);

const MAX_COMPOUND_LEN = Math.max(...Array.from(THAI_COMPOUND_WORDS, (w) => w.length));

export function mergeThaiCompounds(tokens: string[]): string[] {
  const merged: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    let matchedEnd = i;
    let buf = tokens[i];
    for (let j = i + 2; j <= tokens.length; j++) {
      buf += tokens[j - 1];
      if (buf.length > MAX_COMPOUND_LEN) break;
      if (THAI_COMPOUND_WORDS.has(buf)) {
        matchedEnd = j;
      }
    }
    if (matchedEnd > i) {
      merged.push(tokens.slice(i, matchedEnd).join(''));
      i = matchedEnd;
    } else {
      merged.push(tokens[i]);
      i += 1;
    }
  }
  return merged;
}

export function segmentThaiTokens(text: string): string[] {
  const IntlAny = Intl as unknown as {
    Segmenter?: new (loc: string, opts: { granularity: string }) => {
      segment: (s: string) => Iterable<{ segment: string }>;
    };
  };
  if (typeof Intl === 'undefined' || !IntlAny.Segmenter) {
    return text.split(/(\s+)/).filter(Boolean);
  }
  const segmenter = new IntlAny.Segmenter('th', { granularity: 'word' });
  return mergeThaiCompounds(Array.from(segmenter.segment(text), (x) => x.segment));
}

export function applySubtitleStyleClass(el: HTMLElement, style: SubtitleStyle): void {
  el.classList.remove('is-cinema-bar', 'is-tiktok-bold', 'is-minimal-clean');
  el.classList.add(`is-${style}`);
}

export function setThaiSubtitleText(el: HTMLElement, text: string): void {
  const clean = text.trim();
  if (!clean) {
    el.textContent = '';
    return;
  }

  const frag = document.createDocumentFragment();
  const hasSegmenter = typeof Intl !== 'undefined' && typeof (Intl as unknown as { Segmenter?: unknown }).Segmenter === 'function';

  const lines = clean.split(/\n+/);
  lines.forEach((line, lineIdx) => {
    if (lineIdx > 0) frag.appendChild(document.createElement('br'));
    const chunks = line.split(/(\s+)/);
    for (const chunk of chunks) {
      if (!chunk) continue;
      if (/^\s+$/.test(chunk)) {
        frag.appendChild(document.createTextNode(chunk));
        continue;
      }
      // Keep short Thai phrases (e.g. "ลืมคีย์การ์ด", "สนามบินเชียงใหม่...") unbroken on one line.
      if (chunk.length <= 20 || !hasSegmenter) {
        const span = document.createElement('span');
        span.className = 'ma-sub-chunk';
        span.textContent = chunk;
        frag.appendChild(span);
        continue;
      }
      // Only allow word-boundary wrapping inside very long spaceless Thai clauses, keeping compounds intact.
      const tokens = segmentThaiTokens(chunk);
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        const nextTok = tokens[i + 1] ?? '';
        const span = document.createElement('span');
        span.className = 'ma-sub-chunk';
        span.textContent = tok;
        frag.appendChild(span);
        const keepWithNext = /^[.!?,…]+$/.test(tok) || /^[.!?,…]+$/.test(nextTok);
        if (i < tokens.length - 1 && !keepWithNext) {
          frag.appendChild(document.createElement('wbr'));
        }
      }
    }
  });

  el.replaceChildren(frag);
}
