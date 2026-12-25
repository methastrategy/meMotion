/**
 * @file meMotion (memotion) — Branded as meAnima Studio
 * Dual-Mode 3D Cel-Shaded Actor, Thai Voiceover & Cutscene Studio
 * Part of meApps Creative & Document Suite
 */

import './styles/tokens.css';
import './styles/layout.css';
import './styles/controls.css';
import './styles/desktop-stage.css';
import { MeAnimaApp } from './ui/app-shell.js';

export const APP_METADATA = {
  id: 'memotion',
  name: 'meAnima',
  title: 'meAnima Studio — 3D Actor & Cutscene Studio',
  tagline: 'Warm Cinema Darkroom 3D Cel-Shaded Actor & Audio-First Cutscene Studio',
  category: 'VIDEO_MOTION',
  version: '2.1.0',
  status: 'production',
  inspiredBy: 'megen-skill 3D / DaVinci Cut / Blender',
  supportedExtensions: ['.project.json', '.motion', '.lottie.json'],
  privacyInvariant: '100% In-Device Local Privacy (Optional 127.0.0.1 megen-skill Bridge)',
} as const;

export function getAppInfo() {
  return APP_METADATA;
}

export function createStudioApp(target: HTMLElement | string): MeAnimaApp {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!el) throw new Error(`[meAnima] Target element '${String(target)}' not found.`);
  return new MeAnimaApp(el);
}
