import { describe, expect, it } from 'vitest';
import { DEFAULT_BRIDGE_URL, sanitizeBridgeUrl } from './render-view.js';

describe('sanitizeBridgeUrl (SSRF guard)', () => {
  it('allows strictly loopback http://127.0.0.1 and http://localhost origins', () => {
    expect(sanitizeBridgeUrl('http://127.0.0.1:4173')).toBe('http://127.0.0.1:4173');
    expect(sanitizeBridgeUrl('http://localhost:4173/')).toBe('http://localhost:4173');
    expect(sanitizeBridgeUrl('http://127.0.0.1:4999/extra?x=1')).toBe('http://127.0.0.1:4999');
  });

  it('rejects external origins, non-http schemes, and metadata IPs', () => {
    expect(sanitizeBridgeUrl('https://evil.example')).toBe(DEFAULT_BRIDGE_URL);
    expect(sanitizeBridgeUrl('http://169.254.169.254/latest/meta-data')).toBe(DEFAULT_BRIDGE_URL);
    expect(sanitizeBridgeUrl('javascript:alert(1)')).toBe(DEFAULT_BRIDGE_URL);
    expect(sanitizeBridgeUrl('https://127.0.0.1:4173')).toBe(DEFAULT_BRIDGE_URL);
    expect(sanitizeBridgeUrl('')).toBe(DEFAULT_BRIDGE_URL);
    expect(sanitizeBridgeUrl(null)).toBe(DEFAULT_BRIDGE_URL);
  });
});
