import { describe, expect, it } from 'vitest';
import { computeMouthOpen } from './r15-actor.js';

describe('R15 lip-sync vs expression mouth computation', () => {
  it('suppresses gaping fallback mouth on non-speaking actors', () => {
    expect(
      computeMouthOpen({ expression: 'shock', tSec: 18.0, mouthOpen: 0.75, isSpeaking: false, hasEnvelope: true })
    ).toBeLessThanOrEqual(0.24);
    expect(
      computeMouthOpen({ expression: 'tense', tSec: 18.0, mouthOpen: 0, isSpeaking: false })
    ).toBe(0.08);
    expect(
      computeMouthOpen({ expression: 'angry', tSec: 24.0, mouthOpen: 0, isSpeaking: false })
    ).toBe(0.08);
    expect(
      computeMouthOpen({ expression: 'talk', tSec: 5.0, mouthOpen: 0, isSpeaking: false })
    ).toBe(0.08);
    expect(
      computeMouthOpen({ expression: 'happy', tSec: 5.0, mouthOpen: 0, isSpeaking: false })
    ).toBe(0.16);
  });

  it('keeps active speaker shock expression readable and monotonic during low-amplitude pauses', () => {
    // Mirrors shot-04 envelope dip at t=18.0s (values[23] = 0.0261)
    const silentShock = computeMouthOpen({ expression: 'shock', tSec: 18.0, mouthOpen: 0.004, isSpeaking: true, hasEnvelope: true });
    const quietShock = computeMouthOpen({ expression: 'shock', tSec: 18.0, mouthOpen: 0.0261, isSpeaking: true, hasEnvelope: true });
    const loudShock = computeMouthOpen({ expression: 'shock', tSec: 18.2, mouthOpen: 0.85, isSpeaking: true, hasEnvelope: true });
    expect(silentShock).toBe(0.2);
    expect(quietShock).toBeGreaterThanOrEqual(silentShock);
    expect(loudShock).toBe(0.85);
    expect(loudShock).toBeGreaterThan(quietShock);
  });

  it('closes active speaker mouth naturally on silent envelope frames for non-shock expressions', () => {
    expect(
      computeMouthOpen({ expression: 'talk', tSec: 10.0, mouthOpen: 0.0, isSpeaking: true, hasEnvelope: true })
    ).toBe(0.08);
    expect(
      computeMouthOpen({ expression: 'tense', tSec: 10.0, mouthOpen: 0.0, isSpeaking: true, hasEnvelope: true })
    ).toBe(0.08);
  });

  it('keeps expression preview fallback when isSpeaking is undefined (Actor Lab)', () => {
    expect(
      computeMouthOpen({ expression: 'shock', tSec: 1.0, mouthOpen: 0 })
    ).toBe(0.72);
    expect(
      computeMouthOpen({ expression: 'happy', tSec: 1.0, mouthOpen: 0 })
    ).toBe(0.54);
    expect(
      computeMouthOpen({ expression: 'angry', tSec: 1.0, mouthOpen: 0 })
    ).toBe(0.34);
  });

  it('clamps extreme mouthOpen values safely to [0, 1]', () => {
    expect(
      computeMouthOpen({ expression: 'neutral', tSec: 1.0, mouthOpen: 2.5, isSpeaking: true, hasEnvelope: true })
    ).toBe(1);
    expect(
      computeMouthOpen({ expression: 'talk', tSec: 1.0, mouthOpen: -0.5, isSpeaking: true, hasEnvelope: false })
    ).toBeGreaterThanOrEqual(0);
  });
});
