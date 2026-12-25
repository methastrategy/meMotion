/**
 * Dual-mode connector for the optional meGen Loopback Bridge (`127.0.0.1:4173`).
 * Falls back cleanly to Standalone Browser Mode when running on `meapps.vercel.app`
 * or when the Python bridge is not running.
 */

import type {
  BridgeHealth,
  EnvelopeData,
  meGenProject,
  RenderJobState,
  TtsProvider,
} from '../types/project.js';

export interface BridgeCallbacks {
  onProjectChanged?: () => void;
  onRenderStatus?: (job: RenderJobState) => void;
  onConnectionChange?: (connected: boolean, health?: BridgeHealth) => void;
}

export class LocalBridgeClient {
  private baseUrl: string;
  private connected = false;
  private health: BridgeHealth | null = null;
  private eventSource: EventSource | null = null;
  private callbacks: BridgeCallbacks;

  constructor(baseUrl = 'http://127.0.0.1:4173', callbacks: BridgeCallbacks = {}) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.callbacks = callbacks;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public setBaseUrl(url: string): void {
    this.baseUrl = url.replace(/\/+$/, '');
    this.disconnect();
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getHealth(): BridgeHealth | null {
    return this.health;
  }

  public async probe(timeoutMs = 800): Promise<BridgeHealth | null> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${this.baseUrl}/api/health`, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as BridgeHealth;
      if (!data.ok) throw new Error('Bridge unhealthy');
      this.connected = true;
      this.health = data;
      this.subscribeEvents();
      this.callbacks.onConnectionChange?.(true, data);
      return data;
    } catch {
      this.disconnect();
      this.callbacks.onConnectionChange?.(false);
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  private subscribeEvents(): void {
    if (typeof EventSource === 'undefined') return;
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    try {
      const es = new EventSource(`${this.baseUrl}/api/events`);
      es.addEventListener('project-changed', () => {
        this.callbacks.onProjectChanged?.();
      });
      es.addEventListener('render-status', (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as RenderJobState;
          this.callbacks.onRenderStatus?.(parsed);
        } catch {
          // ignore malformed event payload
        }
      });
      es.onerror = () => {
        // Keep silent in standalone fallback; reconnect happens on manual retry
      };
      this.eventSource = es;
    } catch {
      this.eventSource = null;
    }
  }

  public disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.connected = false;
    this.health = null;
  }

  public async fetchProject(): Promise<meGenProject> {
    const res = await fetch(`${this.baseUrl}/api/project`);
    if (!res.ok) throw new Error(`Failed to fetch project (HTTP ${res.status})`);
    const body = (await res.json()) as { ok: boolean; project: meGenProject };
    return body.project;
  }

  public async saveProject(project: meGenProject): Promise<meGenProject> {
    const res = await fetch(`${this.baseUrl}/api/project`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(project),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Save failed: ${err}`);
    }
    const body = (await res.json()) as { ok: boolean; project: meGenProject };
    return body.project;
  }

  public async generateTts(opts: { provider: TtsProvider; voiceId?: string; shotId?: string }): Promise<unknown> {
    const res = await fetch(`${this.baseUrl}/api/tts/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts),
    });
    const body = await res.json();
    if (!res.ok || !body.ok) {
      throw new Error(body.error || `TTS generation failed (HTTP ${res.status})`);
    }
    return body;
  }

  public async startRenderMp4(opts?: {
    outFile?: string;
    fps?: number;
    duration?: number;
    renderUrl?: string;
    selector?: string;
  }): Promise<RenderJobState> {
    const payload = { ...(opts || {}) };
    if (!payload.renderUrl && typeof window !== 'undefined') {
      const { protocol, hostname, origin } = window.location;
      if (protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
        payload.renderUrl = `${origin}/?render=1&bridge=${encodeURIComponent(this.baseUrl)}`;
        payload.selector = payload.selector || '#renderRoot';
      } else if (protocol === 'tauri:' || hostname === 'tauri.localhost') {
        payload.renderUrl = `http://localhost:5187/?render=1&bridge=${encodeURIComponent(this.baseUrl)}`;
        payload.selector = payload.selector || '#renderRoot';
      }
    }
    const res = await fetch(`${this.baseUrl}/api/render/mp4`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await res.json()) as { ok: boolean; job?: RenderJobState; error?: string };
    if (!res.ok || !body.ok || !body.job) {
      throw new Error(body.error || `Render trigger failed (HTTP ${res.status})`);
    }
    return body.job;
  }

  public getAssetUrl(relPath: string): string {
    return `${this.baseUrl}/api/assets/${encodeURI(relPath.replace(/^\/+/, ''))}`;
  }

  public async fetchEnvelope(relPath: string): Promise<EnvelopeData | null> {
    try {
      const res = await fetch(this.getAssetUrl(relPath));
      if (!res.ok) return null;
      return (await res.json()) as EnvelopeData;
    } catch {
      return null;
    }
  }
}
