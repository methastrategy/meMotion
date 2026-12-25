import { describe, expect, it } from 'vitest';
import { StudioStore } from '../state/studio-store.js';
import {
  buildCutawayImagePrompt,
  DEFAULT_DEMO_PROJECT,
  getCameraPresetConfig,
  getProjectActors,
  validateProjectJson,
} from './project.js';
import {
  createProjectFromTemplate,
  generatePublishKit,
  STORY_TEMPLATES,
} from './story-templates.js';

describe('Story templates, v1.0->v1.1 migration, Publish Kit & Episode Library', () => {
  it('validates all 3 built-in Thai creator templates', () => {
    expect(STORY_TEMPLATES).toHaveLength(3);
    for (const tpl of STORY_TEMPLATES) {
      const proj = createProjectFromTemplate(tpl.id);
      const res = validateProjectJson(proj);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.project.schemaVersion).toBe('1.1');
        expect(res.project.shots.length).toBeGreaterThanOrEqual(4);
        expect(getProjectActors(res.project).length).toBe(tpl.actorCount);
      }
    }
  });

  it('auto-migrates legacy v1.0 single-actor project JSON seamlessly', () => {
    const legacy = {
      schemaVersion: '1.0',
      projectId: 'legacy-clip',
      title: 'Legacy Clip',
      aspectRatio: '9:16',
      fps: 24,
      environment: { preset: 'bangkok-night-condo', rainIntensity: 0.5, flickerStrength: 0.3 },
      actor: {
        name: 'Somchai',
        style: 'r15-cel-outline',
        outlineThickness: 0.025,
        palette: { skin: '#f0c090', shirt: '#334455', pants: '#111111', hair: '#000000' },
        propScreenText: ['12:00'],
      },
      shots: [
        {
          id: 'shot-01',
          label: 'Intro',
          durationSec: 4.0,
          camera: { pos: [0.5, 1.5, 2.5], target: [0, 1.2, 0], fov: 40 },
          expression: 'neutral',
          pose: 'idle',
          subtitleTh: 'สวัสดีครับ',
        },
      ],
    };
    const res = validateProjectJson(legacy);
    expect(res.ok).toBe(true);
    if (res.ok) {
      const actors = getProjectActors(res.project);
      expect(actors).toHaveLength(1);
      expect(actors[0].name).toBe('Somchai');
      expect(actors[0].propType).toBe('phone');
      expect(res.project.audio?.bgmMood).toBe('none');
      expect(res.project.shots[0].cameraMotion).toBe('static');
      expect(res.project.shots[0].sfxCue).toBe('none');
    }
  });

  it('normalizes horror template with 2 distinct voices and produces valid Publish Kit', () => {
    const horror = createProjectFromTemplate('horror-condo-twist');
    expect(horror.title).toContain('แขกไม่ได้รับเชิญ');
    const voices = new Set(horror.shots.map((s) => s.voice?.voiceId));
    expect(voices.has('th-TH-NiwatNeural')).toBe(true);
    expect(voices.has('th-TH-PremwadeeNeural')).toBe(true);

    const kit = generatePublishKit(horror);
    expect(kit.titles).toHaveLength(3);
    expect(kit.hashtags.every((h) => h.startsWith('#'))).toBe(true);
    expect(kit.checks.length).toBe(5);
    expect(kit.checks.find((c) => c.id === 'copyright')?.ok).toBe(true);
    expect(kit.checks.find((c) => c.id === 'subs')?.ok).toBe(true);
  });

  it('builds plain-Thai cutaway prompts and camera presets cleanly', () => {
    const prompt = buildCutawayImagePrompt(DEFAULT_DEMO_PROJECT.shots[0], DEFAULT_DEMO_PROJECT);
    expect(prompt).toContain('แนวตั้ง 9:16');
    expect(prompt).not.toContain('Inverted-Hull');
    const twoShot = getCameraPresetConfig('two-shot', true);
    expect(twoShot.pos).toHaveLength(3);
    expect(twoShot.fov).toBeGreaterThan(25);
  });

  it('manages 4-step creator flow, proMode, templates, and Episode Library safely', () => {
    const store = new StudioStore(undefined, false);
    expect(store.getState().creatorStep).toBe(1);
    expect(store.getState().proMode).toBe(false);

    store.setCreatorStep(3);
    expect(store.getState().creatorStep).toBe(3);
    expect(store.getState().mode).toBe('cutscene');

    store.setProMode(true);
    expect(store.getState().proMode).toBe(true);

    const loaded = store.loadTemplate('comedy-cafe-skit');
    expect(loaded.environment.preset).toBe('bright-cafe');
    expect(store.getState().library.length).toBeGreaterThanOrEqual(2);

    const dup = store.duplicateEpisode(loaded.projectId);
    expect(dup).not.toBeNull();
    expect(store.openEpisode(dup!.id)).toBe(true);
    expect(store.getState().project.title).toContain('สำเนา');

    // Delete until only 1 remains, then refuse deleting last episode
    while (store.getState().library.length > 1) {
      expect(store.deleteEpisode(store.getState().library[0].id)).toBe(true);
    }
    expect(store.deleteEpisode(store.getState().library[0].id)).toBe(false);
    expect(store.getState().library).toHaveLength(1);
  });

  it('keeps legacy actor synchronized whenever actors[0] updates', () => {
    const store = new StudioStore(createProjectFromTemplate('horror-condo-twist'), false);
    store.updateProject((d) => {
      if (d.actors && d.actors[0]) {
        d.actors[0].name = 'นนท์-อัปเดต';
      }
    });
    expect(store.getState().project.actor.name).toBe('นนท์-อัปเดต');
  });

  it('sanitizes unsafe cutawayImage URLs while allowing safe relative and image data URLs', () => {
    const base = createProjectFromTemplate('horror-condo-twist');
    base.shots[0].cutawayImage = 'javascript:alert(1)';
    base.shots[1].cutawayImage = '../secret.png';
    base.shots[2].cutawayImage = 'assets/cut_1234.png';
    base.shots[3].cutawayImage = 'data:image/png;base64,iVBORw0KGgo=';
    const res = validateProjectJson(base);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.project.shots[0].cutawayImage).toBeUndefined();
      expect(res.project.shots[1].cutawayImage).toBeUndefined();
      expect(res.project.shots[2].cutawayImage).toBe('assets/cut_1234.png');
      expect(res.project.shots[3].cutawayImage).toBe('data:image/png;base64,iVBORw0KGgo=');
    }
  });

  it('differentiates hairStyle across templates and defaults legacy actors to short', () => {
    const horror = createProjectFromTemplate('horror-condo-twist');
    expect(horror.actors?.[0].hairStyle).toBe('short');
    expect(horror.actors?.[1].hairStyle).toBe('long');

    const comedy = createProjectFromTemplate('comedy-cafe-skit');
    expect(comedy.actors?.[0].hairStyle).toBe('short');
    expect(comedy.actors?.[1].hairStyle).toBe('bob');

    const legacy = structuredClone(DEFAULT_DEMO_PROJECT);
    delete (legacy.actor as { hairStyle?: string }).hairStyle;
    const res = validateProjectJson(legacy);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.project.actor.hairStyle).toBe('short');
      expect(getProjectActors(res.project)[0].hairStyle).toBe('short');
    }

    const badHair = createProjectFromTemplate('horror-condo-twist');
    if (badHair.actors?.[1]) {
      (badHair.actors[1] as { hairStyle?: string }).hairStyle = 'mohawk';
    }
    const resBad = validateProjectJson(badHair);
    expect(resBad.ok).toBe(true);
    if (resBad.ok) {
      expect(resBad.project.actors?.[1].hairStyle).toBe('short');
    }
  });
});
