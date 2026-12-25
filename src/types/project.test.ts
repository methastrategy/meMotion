import { describe, expect, it } from 'vitest';
import {
  buildThreeStepPrompts,
  buildTimeline,
  DEFAULT_DEMO_PROJECT,
  getActiveSegmentAt,
  getTotalDuration,
  validateProjectJson,
} from './project.js';

describe('GenFlow project schema & timeline helpers', () => {
  it('validates the built-in Bangkok Night Condo demo project', () => {
    const res = validateProjectJson(DEFAULT_DEMO_PROJECT);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.project.aspectRatio).toBe('9:16');
      expect(res.project.shots).toHaveLength(3);
    }
  });

  it('rejects malformed project JSON missing shots or cameras', () => {
    expect(validateProjectJson(null).ok).toBe(false);
    expect(validateProjectJson({ shots: [] }).ok).toBe(false);
    expect(
      validateProjectJson({
        shots: [{ id: 's1', durationSec: 2, camera: { pos: [0, 1] } }],
      }).ok
    ).toBe(false);
  });

  it('computes deterministic audio-first timeline segments', () => {
    const segs = buildTimeline(DEFAULT_DEMO_PROJECT.shots, 0.25);
    expect(segs).toHaveLength(3);
    expect(segs[0].startSec).toBe(0);
    expect(segs[0].endSec).toBeCloseTo(4.2, 4);
    expect(segs[1].startSec).toBeCloseTo(4.45, 4);
    expect(getTotalDuration(DEFAULT_DEMO_PROJECT.shots, 0.25)).toBeCloseTo(13.5, 4);

    const active = getActiveSegmentAt(segs, 5.0);
    expect(active?.segment.shot.id).toBe('shot-02');
    expect(active?.localT).toBeCloseTo(0.55, 4);
  });

  it('builds 3-step prompts referencing actor, aspect ratio, and shots', () => {
    const prompts = buildThreeStepPrompts(DEFAULT_DEMO_PROJECT);
    expect(prompts.step1).toContain('Nont');
    expect(prompts.step2).toContain('9:16');
    expect(prompts.step3).toContain('render_engine.py');
  });
});
