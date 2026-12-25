/**
 * Single reactive state store for meAnima Studio
 * (pub/sub + 30-step Undo/Redo + Shot CRUD + 4-Step Creator UX + Episode Library + localStorage draft).
 */

import {
  DEFAULT_DEMO_PROJECT,
  getActorConfigFromProfile,
  getTotalDuration,
  validateProjectJson,
  type EnvelopeData,
  type meGenProject,
  type RenderJobState,
  type ShotConfig,
  type StoryGenre,
} from '../types/project.js';
import { createProjectFromTemplate } from '../types/story-templates.js';

export type StudioMode = 'actor-lab' | 'cutscene';
export type CreatorStep = 1 | 2 | 3 | 4;
export type LeftDockTab = 'shots' | 'actor' | 'prompts';
export type MobileSheet = 'none' | 'shots' | 'actor' | 'inspector' | 'prompts';
export type BridgeStatus = 'standalone' | 'connecting' | 'online' | 'error';

export const DRAFT_STORAGE_KEY = 'meanima:draft:v1';
export const LIBRARY_STORAGE_KEY = 'meanima:library:v1';

export interface LibraryEpisode {
  id: string;
  title: string;
  genre: StoryGenre;
  updatedAt: number;
  project: meGenProject;
}

export interface StudioState {
  project: meGenProject;
  mode: StudioMode;
  creatorStep: CreatorStep;
  proMode: boolean;
  activeActorSlot: 0 | 1;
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
  renderResolution: '1080p' | '720p';
  renderJob: RenderJobState;
  envelopes: Record<string, EnvelopeData>;
  audioVersion: number;
  library: LibraryEpisode[];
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

function loadLibraryFromStorage(fallbackProject: meGenProject): LibraryEpisode[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          const valid: LibraryEpisode[] = [];
          for (const item of parsed) {
            if (!item || typeof item !== 'object') continue;
            const ep = item as Record<string, unknown>;
            const validated = validateProjectJson(ep.project);
            if (!validated.ok) continue;
            const g = validated.project.publishMeta?.genre ?? 'horror';
            valid.push({
              id: typeof ep.id === 'string' && ep.id.trim() ? ep.id : validated.project.projectId,
              title: validated.project.title,
              genre: g,
              updatedAt: typeof ep.updatedAt === 'number' ? ep.updatedAt : Date.now(),
              project: validated.project,
            });
          }
          if (valid.length > 0) return valid;
        }
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return [
    {
      id: fallbackProject.projectId,
      title: fallbackProject.title,
      genre: fallbackProject.publishMeta?.genre ?? 'horror',
      updatedAt: Date.now(),
      project: structuredClone(fallbackProject),
    },
  ];
}

function saveLibraryToStorage(library: LibraryEpisode[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(library));
  } catch {
    // ignore quota / private-mode errors
  }
}

export class StudioStore {
  private state: StudioState;
  private undoStack: meGenProject[] = [];
  private redoStack: meGenProject[] = [];
  private listeners = new Set<Listener>();
  private draftTimer: number | null = null;
  private storageEnabled: boolean;

  constructor(initialProject?: meGenProject, enableStorage = true) {
    this.storageEnabled = enableStorage;
    const project = structuredClone(
      initialProject ?? (enableStorage ? loadDraftFromStorage() : null) ?? DEFAULT_DEMO_PROJECT
    );
    const library = enableStorage
      ? loadLibraryFromStorage(project)
      : [
          {
            id: project.projectId,
            title: project.title,
            genre: project.publishMeta?.genre ?? 'horror',
            updatedAt: Date.now(),
            project: structuredClone(project),
          },
        ];
    this.state = {
      project,
      mode: 'actor-lab',
      creatorStep: 1,
      proMode: false,
      activeActorSlot: 0,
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
      renderResolution: '1080p',
      renderJob: { status: 'idle', progress: '', output: null, error: null },
      envelopes: {},
      audioVersion: 0,
      library,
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
    if (!this.storageEnabled || typeof window === 'undefined') return;
    if (this.draftTimer !== null) window.clearTimeout(this.draftTimer);
    this.draftTimer = window.setTimeout(() => {
      saveDraftToStorage(this.state.project);
      this.upsertCurrentLibraryEntry();
      this.draftTimer = null;
    }, 300);
  }

  public flushDraft(): void {
    if (!this.storageEnabled) return;
    if (typeof window !== 'undefined' && this.draftTimer !== null) {
      window.clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    saveDraftToStorage(this.state.project);
    this.upsertCurrentLibraryEntry();
  }

  private upsertCurrentLibraryEntry(): void {
    const p = this.state.project;
    const next: LibraryEpisode = {
      id: p.projectId,
      title: p.title,
      genre: p.publishMeta?.genre ?? 'horror',
      updatedAt: Date.now(),
      project: structuredClone(p),
    };
    const idx = this.state.library.findIndex((e) => e.id === p.projectId);
    if (idx >= 0) {
      this.state.library[idx] = next;
    } else {
      this.state.library = [next, ...this.state.library];
    }
    if (this.storageEnabled) saveLibraryToStorage(this.state.library);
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

  public setCreatorStep(step: CreatorStep): void {
    this.state.creatorStep = step;
    if (step === 1) this.state.leftTab = 'shots';
    if (step === 2) this.state.leftTab = 'actor';
    if (step === 3) this.state.leftTab = 'shots';
    if (step === 4) this.state.leftTab = 'prompts';
    if (step >= 3 && this.state.mode === 'actor-lab') {
      this.state.mode = 'cutscene';
    }
    this.state.leftOpen = true;
    this.emit('step');
  }

  public setProMode(enabled: boolean): void {
    this.state.proMode = enabled;
    this.emit('ui');
  }

  public updateProject(mutator: (draft: meGenProject) => void, recordHistory = true): void {
    if (recordHistory) {
      this.undoStack.push(structuredClone(this.state.project));
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
      this.redoStack = [];
    }
    const draft = structuredClone(this.state.project);
    mutator(draft);
    if (Array.isArray(draft.actors) && draft.actors.length > 0) {
      draft.actor = getActorConfigFromProfile(draft.actors[0]);
    }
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

  public loadTemplate(templateId: string): meGenProject {
    const base = createProjectFromTemplate(templateId);
    const existingIds = new Set(this.state.library.map((e) => e.id));
    if (existingIds.has(base.projectId)) {
      let n = 2;
      while (existingIds.has(`${base.projectId}-${n}`)) n++;
      base.projectId = `${base.projectId}-${n}`;
    }
    this.undoStack.push(structuredClone(this.state.project));
    if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    this.redoStack = [];
    this.state.project = base;
    this.state.selectedShotId = base.shots[0]?.id ?? 'shot-01';
    this.state.currentTime = 0;
    this.state.activeActorSlot = 0;
    this.state.envelopes = {};
    this.state.dirty = true;
    this.upsertCurrentLibraryEntry();
    if (this.storageEnabled) saveDraftToStorage(base);
    this.emit('project');
    return base;
  }

  public openEpisode(episodeId: string): boolean {
    const hit = this.state.library.find((e) => e.id === episodeId);
    if (!hit) return false;
    this.upsertCurrentLibraryEntry();
    this.state.project = structuredClone(hit.project);
    this.state.selectedShotId = hit.project.shots[0]?.id ?? 'shot-01';
    this.state.currentTime = 0;
    this.state.activeActorSlot = 0;
    this.state.envelopes = {};
    this.state.dirty = false;
    this.undoStack = [];
    this.redoStack = [];
    if (this.storageEnabled) saveDraftToStorage(this.state.project);
    this.emit('project');
    return true;
  }

  public duplicateEpisode(episodeId: string): LibraryEpisode | null {
    const hit = this.state.library.find((e) => e.id === episodeId);
    if (!hit) return null;
    const copyProj = structuredClone(hit.project);
    const ids = new Set(this.state.library.map((e) => e.id));
    let n = 2;
    while (ids.has(`${hit.project.projectId}-copy-${n}`)) n++;
    copyProj.projectId = `${hit.project.projectId}-copy-${n}`;
    copyProj.title = `${hit.project.title} (สำเนา)`;
    const ep: LibraryEpisode = {
      id: copyProj.projectId,
      title: copyProj.title,
      genre: copyProj.publishMeta?.genre ?? 'horror',
      updatedAt: Date.now(),
      project: copyProj,
    };
    this.state.library = [ep, ...this.state.library];
    if (this.storageEnabled) saveLibraryToStorage(this.state.library);
    this.emit('library');
    return ep;
  }

  public deleteEpisode(episodeId: string): boolean {
    if (this.state.library.length <= 1) return false;
    const idx = this.state.library.findIndex((e) => e.id === episodeId);
    if (idx < 0) return false;
    const nextLib = this.state.library.filter((e) => e.id !== episodeId);
    this.state.library = nextLib;
    if (this.storageEnabled) saveLibraryToStorage(nextLib);
    if (this.state.project.projectId === episodeId) {
      const next = nextLib[0];
      this.state.project = structuredClone(next.project);
      this.state.selectedShotId = next.project.shots[0]?.id ?? 'shot-01';
      this.state.currentTime = 0;
      this.state.dirty = false;
    }
    this.emit('project');
    return true;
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
    if (this.storageEnabled) clearDraftFromStorage();
    this.undoStack = [];
    this.redoStack = [];
    this.state.project = structuredClone(DEFAULT_DEMO_PROJECT);
    this.state.selectedShotId = this.state.project.shots[0].id;
    this.state.currentTime = 0;
    this.state.dirty = false;
    this.state.envelopes = {};
    this.upsertCurrentLibraryEntry();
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
    this.upsertCurrentLibraryEntry();
    if (!dirty && this.storageEnabled) saveDraftToStorage(this.state.project);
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
    this.upsertCurrentLibraryEntry();
    if (this.storageEnabled) saveDraftToStorage(this.state.project);
    this.emit('ui');
  }
}
