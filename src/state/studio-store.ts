/**
 * Single reactive state store for meAnima Studio (pub/sub + 30-step Undo/Redo + Shot CRUD + localStorage draft).
 */

import {
  DEFAULT_DEMO_PROJECT,
  getTotalDuration,
  validateProjectJson,
  type EnvelopeData,
  type meGenProject,
  type RenderJobState,
  type ShotConfig,
} from '../types/project.js';

export type StudioMode = 'actor-lab' | 'cutscene';
export type LeftDockTab = 'shots' | 'actor' | 'prompts';
export type MobileSheet = 'none' | 'shots' | 'actor' | 'inspector' | 'prompts';
export type BridgeStatus = 'standalone' | 'connecting' | 'online' | 'error';

export const DRAFT_STORAGE_KEY = 'meanima:draft:v1';

export interface StudioState {
  project: meGenProject;
  mode: StudioMode;
  leftTab: LeftDockTab;
  leftOpen: boolean;
  mobileSheet: MobileSheet;
  timelineOpen: boolean;
  selectedShotId: string;
  currentTime: number;
  playing: boolean;
  muted: boolean;
  freeOrbit: boolean;
  safeZoneVisible: boolean;
  blinkEnabled: boolean;
  timelineZoom: number;
  dirty: boolean;
  bridgeStatus: BridgeStatus;
  bridgeUrl: string;
  busyTts: boolean;
  renderJob: RenderJobState;
  envelopes: Record<string, EnvelopeData>;
  audioVersion: number;
  canUndo: boolean;
  canRedo: boolean;
}

type Listener = (state: StudioState, topic: string) => void;

const MAX_HISTORY = 30;

export function loadDraftFromStorage(): meGenProject | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const res = validateProjectJson(JSON.parse(raw));
    return res.ok ? res.project : null;
  } catch {
    return null;
  }
}

export function saveDraftToStorage(project: meGenProject): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(project));
  } catch {
    // ignore quota / private-mode errors
  }
}

export function clearDraftFromStorage(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export class StudioStore {
  private state: StudioState;
  private undoStack: meGenProject[] = [];
  private redoStack: meGenProject[] = [];
  private listeners = new Set<Listener>();
  private draftTimer: number | null = null;

  constructor(initialProject?: meGenProject, enableStorage = true) {
    const project = structuredClone(
      initialProject ?? (enableStorage ? loadDraftFromStorage() : null) ?? DEFAULT_DEMO_PROJECT
    );
    this.state = {
      project,
      mode: 'actor-lab',
      leftTab: 'shots',
      leftOpen: true,
      mobileSheet: 'none',
      timelineOpen: true,
      selectedShotId: project.shots[0]?.id ?? 'shot-01',
      currentTime: 0,
      playing: false,
      muted: false,
      freeOrbit: true,
      safeZoneVisible: true,
      blinkEnabled: true,
      timelineZoom: 1,
      dirty: false,
      bridgeStatus: 'standalone',
      bridgeUrl: 'http://127.0.0.1:4173',
      busyTts: false,
      renderJob: { status: 'idle', progress: '', output: null, error: null },
      envelopes: {},
      audioVersion: 0,
      canUndo: false,
      canRedo: false,
    };
  }

  public getState(): StudioState {
    return this.state;
  }

  public getSelectedShot(): ShotConfig {
    return (
      this.state.project.shots.find((s) => s.id === this.state.selectedShotId) ??
      this.state.project.shots[0]
    );
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private scheduleDraftSave(): void {
    if (typeof window === 'undefined') return;
    if (this.draftTimer !== null) window.clearTimeout(this.draftTimer);
    this.draftTimer = window.setTimeout(() => {
      saveDraftToStorage(this.state.project);
      this.draftTimer = null;
    }, 300);
  }

  public flushDraft(): void {
    if (typeof window !== 'undefined' && this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    saveDraftToStorage(this.state.project);
  }

  private emit(topic: string): void {
    this.state.canUndo = this.undoStack.length > 0;
    this.state.canRedo = this.redoStack.length > 0;
    for (const l of this.listeners) {
      l(this.state, topic);
    }
  }

  public patch(partial: Partial<StudioState>, topic = 'ui'): void {
    Object.assign(this.state, partial);
    this.emit(topic);
  }

  public updateProject(mutator: (draft: meGenProject) => void, recordHistory = true): void {
    if (recordHistory) {
      this.undoStack.push(structuredClone(this.state.project));
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
      this.redoStack = [];
    }
    const draft = structuredClone(this.state.project);
    mutator(draft);
    this.state.project = draft;
    if (!draft.shots.some((s) => s.id === this.state.selectedShotId) && draft.shots.length > 0) {
      this.state.selectedShotId = draft.shots[0].id;
    }
    const maxDur = getTotalDuration(draft.shots, draft.shotGapSec);
    if (this.state.currentTime > maxDur) {
      this.state.currentTime = maxDur;
    }
    this.state.dirty = true;
    this.scheduleDraftSave();
    this.emit('project');
  }

  public duplicateShot(shotId: string): string | null {
    const idx = this.state.project.shots.findIndex((s) => s.id === shotId);
    if (idx < 0) return null;
    const base = this.state.project.shots[idx];
    const newId = this.nextUniqueShotId();
    this.updateProject((d) => {
      const copy: ShotConfig = {
        ...structuredClone(base),
        id: newId,
        label: `${base.label} (Copy)`,
        cameraLockedByUser: false,
        voice: {
          provider: base.voice?.provider ?? 'edge',
          voiceId: base.voice?.voiceId ?? 'th-TH-NiwatNeural',
          audioFile: `audio/${newId}.wav`,
          envelopeFile: `audio/${newId}.env.json`,
        },
      };
      d.shots.splice(idx + 1, 0, copy);
    });
    this.patch({ selectedShotId: newId }, 'shot');
    return newId;
  }

  public deleteShot(shotId: string): boolean {
    if (this.state.project.shots.length <= 1) return false;
    const idx = this.state.project.shots.findIndex((s) => s.id === shotId);
    if (idx < 0) return false;
    this.updateProject((d) => {
      d.shots.splice(idx, 1);
    });
    return true;
  }

  public moveShot(shotId: string, delta: -1 | 1): boolean {
    const idx = this.state.project.shots.findIndex((s) => s.id === shotId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= this.state.project.shots.length) return false;
    this.updateProject((d) => {
      const [item] = d.shots.splice(idx, 1);
      d.shots.splice(nextIdx, 0, item);
    });
    return true;
  }

  public renameShot(shotId: string, label: string): boolean {
    const trimmed = label.trim();
    if (!trimmed) return false;
    this.updateProject((d) => {
      const target = d.shots.find((s) => s.id === shotId);
      if (target) target.label = trimmed;
    });
    return true;
  }

  public resetToDemo(): void {
    clearDraftFromStorage();
    this.undoStack = [];
    this.redoStack = [];
    this.state.project = structuredClone(DEFAULT_DEMO_PROJECT);
    this.state.selectedShotId = this.state.project.shots[0].id;
    this.state.currentTime = 0;
    this.state.dirty = false;
    this.state.envelopes = {};
    this.emit('project');
  }

  private nextUniqueShotId(): string {
    const ids = new Set(this.state.project.shots.map((s) => s.id));
    let n = this.state.project.shots.length + 1;
    while (ids.has(`shot-${String(n).padStart(2, '0')}`)) n++;
    return `shot-${String(n).padStart(2, '0')}`;
  }

  public replaceProject(project: meGenProject, dirty = false): void {
    this.state.project = structuredClone(project);
    if (!project.shots.some((s) => s.id === this.state.selectedShotId) && project.shots.length > 0) {
      this.state.selectedShotId = project.shots[0].id;
    }
    this.state.dirty = dirty;
    if (!dirty) saveDraftToStorage(this.state.project);
    this.emit('project');
  }

  public undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.redoStack.push(structuredClone(this.state.project));
    this.state.project = prev;
    this.state.dirty = true;
    this.scheduleDraftSave();
    this.emit('project');
    return true;
  }

  public redo(): boolean {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push(structuredClone(this.state.project));
    this.state.project = next;
    this.state.dirty = true;
    this.scheduleDraftSave();
    this.emit('project');
    return true;
  }

  public setEnvelope(shotId: string, env: EnvelopeData): void {
    this.state.envelopes = { ...this.state.envelopes, [shotId]: env };
    this.emit('timeline');
  }

  public markSaved(): void {
    this.state.dirty = false;
    saveDraftToStorage(this.state.project);
    this.emit('ui');
  }
}
