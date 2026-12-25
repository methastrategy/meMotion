/**
 * @file meMotion (memotion)
 * meMotion Studio — GenFlow 3D Cel-Shaded Actor & Audio-First Cutscene Studio
 * Part of meApps Creative & Document Suite
 */

import { StudioShell } from '@mecraft/studio-shell';
import './ui/studio.css';
import { StudioController } from './ui/studio-controller.js';

export const APP_METADATA = {
  id: 'memotion',
  name: 'meMotion',
  title: 'meMotion Studio — GenFlow 3D Actor & Cutscene Studio',
  tagline: 'Dual-Mode 3D Cel-Shaded Actor, Thai Voiceover & Cutscene Studio',
  category: 'VIDEO_MOTION',
  version: '2.0.0',
  status: 'production',
  inspiredBy: 'GenFlow 3D / After Effects / Lottie',
  supportedExtensions: ['.project.json', '.motion', '.lottie.json'],
  privacyInvariant: '100% In-Device Local Privacy (Optional 127.0.0.1 GenFlow Bridge)',
} as const;

export function getAppInfo() {
  return APP_METADATA;
}

export function createStudioShell(target?: HTMLElement | string): StudioShell {
  let controller: StudioController | null = null;
  const act = (toolId: string) => () => controller?.handleToolAction(toolId);

  const shell = new StudioShell({
    appId: 'memotion',
    appName: 'meMotion',
    appTag: 'GenFlow 3D',
    version: '2.0.0',
    documentTitle: 'meMotion Studio — GenFlow 3D Actor & Cutscene Studio',
    theme: 'navy-black',
    menu: [
      {
        id: 'file',
        label: 'File',
        items: [
          { id: 'import-project', label: 'Import project.json', action: act('import-project') },
          { id: 'export-project', label: 'Export project.json', action: act('export-project') },
          { id: 'render-mp4', label: 'Export MP4 (Bridge)', action: act('render-mp4') },
        ],
      },
      {
        id: 'ai',
        label: 'GenFlow',
        items: [
          { id: 'prompt-builder', label: '3-Step Prompt Builder', action: act('prompt-builder') },
          { id: 'mode-actor', label: 'Actor Lab Mode', action: act('mode-actor') },
          { id: 'mode-cutscene', label: 'Cutscene Stage Mode', action: act('mode-cutscene') },
        ],
      },
    ],
    ribbon: [
      {
        id: 'mode',
        tools: [
          { id: 'mode-actor', label: 'Actor Lab', active: true, action: act('mode-actor') },
          { id: 'mode-cutscene', label: 'Cutscene', action: act('mode-cutscene') },
          { id: 'toggle-aspect', label: '9:16 / 16:9', action: act('toggle-aspect') },
          { id: 'toggle-safezone', label: 'Safe Zone', active: true, action: act('toggle-safezone') },
        ],
      },
      {
        id: 'genflow',
        tools: [
          { id: 'prompt-builder', label: 'Prompt Builder', action: act('prompt-builder') },
          { id: 'import-project', label: 'Import JSON', action: act('import-project') },
          { id: 'export-project', label: 'Export JSON', action: act('export-project') },
          { id: 'render-mp4', label: 'Export MP4', action: act('render-mp4') },
        ],
      },
    ],
    panes: {
      left: {
        title: 'Stage & Shots',
        initialWidth: 248,
        minWidth: 190,
        collapsible: true,
        content: '',
      },
      center: {
        content: '',
      },
      right: {
        title: 'Director Inspector',
        initialWidth: 280,
        minWidth: 220,
        collapsible: true,
        content: '',
      },
    },
    statusBar: {
      showPrivacyBadge: true,
      items: [
        {
          id: 'status-msg',
          content: 'meMotion · Standalone Browser Mode (Local Privacy)',
        },
      ],
    },
    update: {
      currentVersion: '2.0.0',
      latestVersion: '2.0.0',
      hasUpdate: false,
      releaseDate: '2026-12-25',
      changelog: [
        'Replaced preview placeholder with Three.js R15 Cel-Shaded Actor & Cutscene Studio',
        'Added Dual-Mode GenFlow Bridge (127.0.0.1:4173) with SSE hot-reload & camera lock protection',
        'Added 9:16 TikTok Safe-Zone overlay, Thai subtitle editor, and 3-Step Prompt Builder',
      ],
    },
  });

  if (target) {
    shell.mount(target);
    controller = new StudioController(shell);
    controller.mount();
  }

  return shell;
}
