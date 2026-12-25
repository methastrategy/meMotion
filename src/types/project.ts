/**
 * Shared SSOT contract (`project.json` v1.0 / v1.1) between megen-skill scripts and meAnima Studio UI.
 * 100% backward-compatible with legacy v1.0 single-actor files.
 */

export type AspectRatio = '9:16' | '16:9';
export type ActorExpression = 'neutral' | 'shock' | 'tense' | 'talk' | 'happy' | 'angry';
export type ActorPose =
  | 'idle'
  | 'hold-phone'
  | 'look-back'
  | 'fear-crouch'
  | 'talk-gesture'
  | 'laugh'
  | 'point';
export type TtsProvider = 'edge' | 'gemini' | 'wav';

export type EnvironmentPreset =
  | 'bangkok-night-condo'
  | 'bright-cafe'
  | 'night-street'
  | 'storyteller-studio'
  | 'studio-neutral';

export type CameraPreset =
  | 'close-up'
  | 'medium'
  | 'wide'
  | 'two-shot'
  | 'over-shoulder'
  | 'low-angle';

export type CameraMotion =
  | 'static'
  | 'slow-push'
  | 'slow-pull'
  | 'handheld-shake'
  | 'shock-zoom'
  | 'pan-left'
  | 'pan-right';

export type SfxCue =
  | 'none'
  | 'door-knock'
  | 'phone-buzz'
  | 'sting-hit'
  | 'heartbeat'
  | 'whoosh'
  | 'comedy-boing';

export type BgmMood = 'none' | 'horror-drone' | 'comedy-upbeat' | 'mystery-lofi';
export type SubtitleStyle = 'cinema-bar' | 'tiktok-bold' | 'minimal-clean';
export type ActorPropType = 'none' | 'phone' | 'coffee' | 'mic';
export type HairStyle = 'short' | 'long' | 'bob';
export type ActorSlotPosition = 'left' | 'center' | 'right';
export type CutawayMode = 'fullscreen' | 'backdrop';
export type StoryGenre = 'horror' | 'comedy' | 'story';

export interface CameraConfig {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface VoiceConfig {
  provider: TtsProvider;
  voiceId: string;
  audioFile: string;
  envelopeFile: string;
}

export interface ShotConfig {
  id: string;
  label: string;
  durationSec: number;
  durationSource?: 'estimate' | 'audio' | 'manual';
  camera: CameraConfig;
  cameraLockedByUser?: boolean;
  expression: ActorExpression;
  pose: ActorPose;
  subtitleTh: string;
  voice?: VoiceConfig;
  speakerId?: string;
  secondaryPose?: ActorPose;
  secondaryExpression?: ActorExpression;
  cameraPreset?: CameraPreset;
  cameraMotion?: CameraMotion;
  sfxCue?: SfxCue;
  cutawayImage?: string;
  cutawayMode?: CutawayMode;
  cutawayPrompt?: string;
}

export interface EnvironmentConfig {
  preset: EnvironmentPreset;
  rainIntensity: number;
  flickerStrength: number;
  ambientColor: string;
  keyLightColor: string;
}

export interface ActorPalette {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
}

export interface ActorConfig {
  name: string;
  style: 'r15-cel-outline';
  outlineThickness: number;
  palette: ActorPalette;
  propScreenText: string[];
  propType?: ActorPropType;
  hairStyle?: HairStyle;
}

export interface ActorProfile extends ActorConfig {
  id: string;
  role: string;
  voiceId: string;
  position: ActorSlotPosition;
  propType: ActorPropType;
}

export interface ProjectAudioConfig {
  bgmMood: BgmMood;
  bgmVolume: number;
  sfxVolume: number;
  subtitleStyle: SubtitleStyle;
}

export interface PublishMeta {
  genre: StoryGenre;
  hookLine: string;
  hashtags: string[];
}

export interface meGenProject {
  schemaVersion: '1.0' | '1.1';
  projectId: string;
  title: string;
  aspectRatio: AspectRatio;
  fps: number;
  shotGapSec: number;
  environment: EnvironmentConfig;
  actor: ActorConfig;
  actors?: ActorProfile[];
  audio?: ProjectAudioConfig;
  publishMeta?: PublishMeta;
  shots: ShotConfig[];
  masterAudio?: string;
  totalDurationSec?: number;
}

export interface BridgeCapabilities {
  edgeTts: boolean;
  geminiCli: boolean;
  playwright: boolean;
  ffmpeg: boolean;
}

export interface RenderJobState {
  status: 'idle' | 'running' | 'done' | 'error';
  progress: string;
  output: string | null;
  error: string | null;
}

export interface BridgeHealth {
  ok: boolean;
  version: string;
  projectDir: string;
  servesUi?: boolean;
  capabilities: BridgeCapabilities;
  renderJob: RenderJobState;
}

export interface EnvelopeData {
  shotId: string;
  fps: number;
  durationSec: number;
  values: number[];
}

export interface TimelineSegment {
  shot: ShotConfig;
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export const DEFAULT_AUDIO_CONFIG: ProjectAudioConfig = {
  bgmMood: 'horror-drone',
  bgmVolume: 0.28,
  sfxVolume: 0.68,
  subtitleStyle: 'tiktok-bold',
};

export const DEFAULT_DEMO_PROJECT: meGenProject = {
  schemaVersion: '1.0',
  projectId: 'bangkok-condo-alert',
  title: 'แจ้งเตือนฉุกเฉิน ชั้น 18',
  aspectRatio: '9:16',
  fps: 24,
  shotGapSec: 0.25,
  environment: {
    preset: 'bangkok-night-condo',
    rainIntensity: 0.65,
    flickerStrength: 0.4,
    ambientColor: '#1b2238',
    keyLightColor: '#ff7b54',
  },
  actor: {
    name: 'Nont',
    style: 'r15-cel-outline',
    outlineThickness: 0.025,
    palette: {
      skin: '#f2c9a0',
      shirt: '#2b3a55',
      pants: '#161b26',
      hair: '#141418',
    },
    propScreenText: [
      '07:14',
      'แจ้งเตือนฉุกเฉินสูงสุด',
      'ล็อกประตูทันที',
      'สายไม่ได้รับ (42)',
    ],
    propType: 'phone',
  },
  audio: {
    bgmMood: 'horror-drone',
    bgmVolume: 0.26,
    sfxVolume: 0.72,
    subtitleStyle: 'cinema-bar',
  },
  publishMeta: {
    genre: 'horror',
    hookLine: 'ตีเจ็ดสิบสี่... สายไม่ได้รับสี่สิบสองสาย',
    hashtags: ['#ละครสั้น', '#เรื่องหลอน', '#หักมุม', '#Shorts', '#TikTokไทย'],
  },
  shots: [
    {
      id: 'shot-01',
      label: 'Phone Alert Close-Up',
      durationSec: 4.2,
      durationSource: 'estimate',
      camera: { pos: [0.55, 1.48, 2.75], target: [0.05, 1.22, 0.0], fov: 40 },
      cameraPreset: 'close-up',
      cameraMotion: 'slow-push',
      cameraLockedByUser: false,
      expression: 'shock',
      pose: 'hold-phone',
      sfxCue: 'phone-buzz',
      subtitleTh: 'ตีเจ็ดสิบสี่... สายไม่ได้รับสี่สิบสองสาย',
      voice: {
        provider: 'edge',
        voiceId: 'th-TH-NiwatNeural',
        audioFile: 'audio/shot-01.wav',
        envelopeFile: 'audio/shot-01.env.json',
      },
    },
    {
      id: 'shot-02',
      label: 'Hallway Lights Flicker',
      durationSec: 4.8,
      durationSource: 'estimate',
      camera: { pos: [-1.45, 1.55, 2.55], target: [0.0, 1.25, 0.0], fov: 46 },
      cameraPreset: 'medium',
      cameraMotion: 'handheld-shake',
      cameraLockedByUser: false,
      expression: 'tense',
      pose: 'look-back',
      sfxCue: 'door-knock',
      subtitleTh: 'ไฟทางเดินชั้นสิบแปดเริ่มกะพริบ แล้วมีเสียงเคาะประตู',
      voice: {
        provider: 'edge',
        voiceId: 'th-TH-NiwatNeural',
        audioFile: 'audio/shot-02.wav',
        envelopeFile: 'audio/shot-02.env.json',
      },
    },
    {
      id: 'shot-03',
      label: 'Door Lock Panic',
      durationSec: 4.0,
      durationSource: 'estimate',
      camera: { pos: [0.85, 1.22, 2.05], target: [0.0, 1.12, 0.0], fov: 42 },
      cameraPreset: 'low-angle',
      cameraMotion: 'shock-zoom',
      cameraLockedByUser: false,
      expression: 'shock',
      pose: 'fear-crouch',
      sfxCue: 'sting-hit',
      subtitleTh: 'ห้ามเปิดเด็ดขาด... มันไม่ใช่คนในคอนโดแล้ว',
      voice: {
        provider: 'edge',
        voiceId: 'th-TH-NiwatNeural',
        audioFile: 'audio/shot-03.wav',
        envelopeFile: 'audio/shot-03.env.json',
      },
    },
  ],
};

export function getActorConfigFromProfile(profile: ActorProfile): ActorConfig {
  return {
    name: profile.name,
    style: 'r15-cel-outline',
    outlineThickness: profile.outlineThickness,
    palette: { ...profile.palette },
    propScreenText: [...profile.propScreenText],
    propType: profile.propType,
    hairStyle: profile.hairStyle ?? 'short',
  };
}

export function getProjectActors(project: meGenProject): ActorProfile[] {
  if (Array.isArray(project.actors) && project.actors.length > 0) {
    return project.actors.slice(0, 2);
  }
  const primary = project.actor || DEFAULT_DEMO_PROJECT.actor;
  return [
    {
      id: 'actor-1',
      name: primary.name || 'Nont',
      role: 'ตัวละครหลัก',
      voiceId: project.shots[0]?.voice?.voiceId || 'th-TH-NiwatNeural',
      position: 'center',
      style: 'r15-cel-outline',
      outlineThickness: primary.outlineThickness ?? 0.025,
      palette: { ...primary.palette },
      propScreenText: [...(primary.propScreenText || [])],
      propType: primary.propType ?? 'phone',
      hairStyle: primary.hairStyle ?? 'short',
    },
  ];
}

export function getCameraPresetConfig(preset: CameraPreset, hasTwoActors = false): CameraConfig {
  if (hasTwoActors) {
    switch (preset) {
      case 'close-up':
        return { pos: [0.22, 1.50, 2.75], target: [-0.36, 1.32, 0.0], fov: 40 };
      case 'medium':
        return { pos: [0.0, 1.48, 4.35], target: [0.0, 1.24, 0.0], fov: 46 };
      case 'wide':
        return { pos: [0.0, 1.62, 5.25], target: [0.0, 1.15, 0.0], fov: 50 };
      case 'two-shot':
        return { pos: [0.0, 1.48, 4.45], target: [0.0, 1.24, 0.0], fov: 46 };
      case 'over-shoulder':
        return { pos: [-0.88, 1.54, 3.25], target: [0.36, 1.30, -0.04], fov: 43 };
      case 'low-angle':
        return { pos: [0.16, 1.02, 4.35], target: [0.0, 1.28, 0.0], fov: 48 };
    }
  }
  switch (preset) {
    case 'close-up':
      return { pos: [0.38, 1.54, 1.95], target: [0.0, 1.38, 0.0], fov: 36 };
    case 'medium':
      return { pos: [0.55, 1.48, 2.75], target: [0.0, 1.22, 0.0], fov: 42 };
    case 'wide':
      return { pos: [-0.85, 1.65, 3.85], target: [0.0, 1.12, 0.0], fov: 48 };
    case 'two-shot':
      return { pos: [0.0, 1.48, 3.15], target: [0.0, 1.22, 0.0], fov: 45 };
    case 'over-shoulder':
      return { pos: [-1.15, 1.58, 2.1], target: [0.15, 1.32, -0.35], fov: 42 };
    case 'low-angle':
      return { pos: [0.75, 0.98, 2.25], target: [0.0, 1.28, 0.0], fov: 44 };
  }
}

export function validateProjectJson(raw: unknown): { ok: true; project: meGenProject } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Project must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.shots) || obj.shots.length === 0) {
    return { ok: false, error: 'Project must include a non-empty "shots" array.' };
  }
  for (let i = 0; i < obj.shots.length; i++) {
    const s = obj.shots[i] as Record<string, unknown>;
    if (!s || typeof s.id !== 'string' || !s.id.trim()) {
      return { ok: false, error: `Shot[${i}] is missing a valid string "id".` };
    }
    const dur = Number(s.durationSec);
    if (!Number.isFinite(dur) || dur <= 0) {
      return { ok: false, error: `Shot "${s.id}" has invalid durationSec.` };
    }
    const cam = s.camera as Record<string, unknown> | undefined;
    if (!cam || !Array.isArray(cam.pos) || cam.pos.length !== 3 || !Array.isArray(cam.target) || cam.target.length !== 3) {
      return { ok: false, error: `Shot "${s.id}" requires camera.pos[3] and camera.target[3].` };
    }
  }
  const aspect: AspectRatio = obj.aspectRatio === '16:9' ? '16:9' : '9:16';
  const fps = Math.max(12, Math.min(60, Number(obj.fps) || 24));
  const actorObj = (obj.actor && typeof obj.actor === 'object' ? obj.actor : {}) as Partial<ActorConfig>;
  const envObj = (obj.environment && typeof obj.environment === 'object' ? obj.environment : {}) as Partial<EnvironmentConfig>;
  const audioObj = (obj.audio && typeof obj.audio === 'object' ? obj.audio : {}) as Partial<ProjectAudioConfig>;
  const metaObj = (obj.publishMeta && typeof obj.publishMeta === 'object' ? obj.publishMeta : {}) as Partial<PublishMeta>;

  const normalizedActor: ActorConfig = {
    name: typeof actorObj.name === 'string' && actorObj.name.trim() ? actorObj.name : 'Actor',
    style: 'r15-cel-outline',
    outlineThickness: Math.max(0.005, Math.min(0.08, Number(actorObj.outlineThickness) || 0.025)),
    palette: {
      skin: actorObj.palette?.skin || '#f2c9a0',
      shirt: actorObj.palette?.shirt || '#2b3a55',
      pants: actorObj.palette?.pants || '#161b26',
      hair: actorObj.palette?.hair || '#141418',
    },
    propScreenText:
      Array.isArray(actorObj.propScreenText) && actorObj.propScreenText.length > 0
        ? actorObj.propScreenText.map((v) => String(v))
        : DEFAULT_DEMO_PROJECT.actor.propScreenText,
    propType: isPropType(actorObj.propType) ? actorObj.propType : 'phone',
    hairStyle: isHairStyle(actorObj.hairStyle) ? actorObj.hairStyle : 'short',
  };

  let normalizedActors: ActorProfile[] | undefined;
  if (Array.isArray(obj.actors) && obj.actors.length > 0) {
    normalizedActors = obj.actors.slice(0, 2).map((item, idx) => {
      const a = (item && typeof item === 'object' ? item : {}) as Partial<ActorProfile>;
      return {
        id: typeof a.id === 'string' && a.id.trim() ? a.id.trim() : `actor-${idx + 1}`,
        name: typeof a.name === 'string' && a.name.trim() ? a.name.trim() : idx === 0 ? normalizedActor.name : 'Actor 2',
        role: typeof a.role === 'string' && a.role.trim() ? a.role.trim() : idx === 0 ? 'ตัวละครหลัก' : 'คู่สนทนา',
        voiceId: typeof a.voiceId === 'string' && a.voiceId.trim() ? a.voiceId.trim() : idx === 0 ? 'th-TH-NiwatNeural' : 'th-TH-PremwadeeNeural',
        position: isSlotPosition(a.position) ? a.position : obj.actors && (obj.actors as unknown[]).length > 1 ? (idx === 0 ? 'left' : 'right') : 'center',
        style: 'r15-cel-outline',
        outlineThickness: Math.max(0.005, Math.min(0.08, Number(a.outlineThickness) || normalizedActor.outlineThickness)),
        palette: {
          skin: a.palette?.skin || normalizedActor.palette.skin,
          shirt: a.palette?.shirt || (idx === 0 ? normalizedActor.palette.shirt : '#6b2d42'),
          pants: a.palette?.pants || normalizedActor.palette.pants,
          hair: a.palette?.hair || normalizedActor.palette.hair,
        },
        propScreenText:
          Array.isArray(a.propScreenText) && a.propScreenText.length > 0
            ? a.propScreenText.map((v) => String(v))
            : normalizedActor.propScreenText,
        propType: isPropType(a.propType) ? a.propType : idx === 0 ? normalizedActor.propType ?? 'phone' : 'none',
        hairStyle: isHairStyle(a.hairStyle) ? a.hairStyle : 'short',
      };
    });
  }

  const primaryActor = normalizedActors ? getActorConfigFromProfile(normalizedActors[0]) : normalizedActor;
  const schemaVersion: '1.0' | '1.1' = obj.schemaVersion === '1.1' ? '1.1' : '1.0';

  const project: meGenProject = {
    schemaVersion,
    projectId: typeof obj.projectId === 'string' && obj.projectId.trim() ? obj.projectId.trim() : 'custom-project',
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : 'Untitled megen-skill Cutscene',
    aspectRatio: aspect,
    fps,
    shotGapSec: Math.max(0, Math.min(3, Number.isFinite(Number(obj.shotGapSec)) ? Number(obj.shotGapSec) : 0.25)),
    environment: {
      preset: isEnvPreset(envObj.preset) ? envObj.preset : 'bangkok-night-condo',
      rainIntensity: clamp01(envObj.rainIntensity ?? 0.65),
      flickerStrength: clamp01(envObj.flickerStrength ?? 0.4),
      ambientColor: typeof envObj.ambientColor === 'string' ? envObj.ambientColor : '#1b2238',
      keyLightColor: typeof envObj.keyLightColor === 'string' ? envObj.keyLightColor : '#ff7b54',
    },
    actor: primaryActor,
    ...(normalizedActors ? { actors: normalizedActors } : {}),
    audio: {
      bgmMood: isBgmMood(audioObj.bgmMood) ? audioObj.bgmMood : 'none',
      bgmVolume: clamp01(audioObj.bgmVolume ?? 0.26),
      sfxVolume: clamp01(audioObj.sfxVolume ?? 0.68),
      subtitleStyle: isSubtitleStyle(audioObj.subtitleStyle) ? audioObj.subtitleStyle : 'cinema-bar',
    },
    publishMeta: {
      genre: isGenre(metaObj.genre) ? metaObj.genre : 'horror',
      hookLine: typeof metaObj.hookLine === 'string' ? metaObj.hookLine : '',
      hashtags: Array.isArray(metaObj.hashtags) ? metaObj.hashtags.map((h) => String(h)).filter(Boolean) : ['#ละครสั้น', '#Shorts', '#TikTokไทย'],
    },
    shots: (obj.shots as ShotConfig[]).map((s) => ({
      ...s,
      durationSec: Math.max(0.4, Number(s.durationSec)),
      camera: {
        pos: [Number(s.camera.pos[0]), Number(s.camera.pos[1]), Number(s.camera.pos[2])],
        target: [Number(s.camera.target[0]), Number(s.camera.target[1]), Number(s.camera.target[2])],
        fov: Math.max(20, Math.min(90, Number(s.camera.fov) || 40)),
      },
      expression: isExpression(s.expression) ? s.expression : 'neutral',
      pose: isPose(s.pose) ? s.pose : 'idle',
      secondaryPose: isPose(s.secondaryPose) ? s.secondaryPose : undefined,
      secondaryExpression: isExpression(s.secondaryExpression) ? s.secondaryExpression : undefined,
      cameraPreset: isCameraPreset(s.cameraPreset) ? s.cameraPreset : undefined,
      cameraMotion: isCameraMotion(s.cameraMotion) ? s.cameraMotion : 'static',
      sfxCue: isSfxCue(s.sfxCue) ? s.sfxCue : 'none',
      cutawayMode: s.cutawayMode === 'backdrop' ? 'backdrop' : 'fullscreen',
      cutawayImage: sanitizeCutawayImage(s.cutawayImage),
      cutawayPrompt: typeof s.cutawayPrompt === 'string' && s.cutawayPrompt.trim() ? s.cutawayPrompt.trim() : undefined,
      speakerId: typeof s.speakerId === 'string' && s.speakerId.trim() ? s.speakerId.trim() : undefined,
      subtitleTh: typeof s.subtitleTh === 'string' ? s.subtitleTh : '',
    })),
    masterAudio: typeof obj.masterAudio === 'string' ? obj.masterAudio : undefined,
    totalDurationSec: typeof obj.totalDurationSec === 'number' ? obj.totalDurationSec : undefined,
  };
  return { ok: true, project };
}

export function buildTimeline(shots: ShotConfig[], gapSec = 0): TimelineSegment[] {
  const segments: TimelineSegment[] = [];
  let cursor = 0;
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const dur = Math.max(0.4, Number(shot.durationSec) || 4.0);
    segments.push({
      shot,
      index: i,
      startSec: cursor,
      endSec: cursor + dur,
      durationSec: dur,
    });
    cursor += dur + (i < shots.length - 1 ? gapSec : 0);
  }
  return segments;
}

export function getTotalDuration(shots: ShotConfig[], gapSec = 0): number {
  const segs = buildTimeline(shots, gapSec);
  return segs.length > 0 ? segs[segs.length - 1].endSec : 0;
}

export function getActiveSegmentAt(
  segments: TimelineSegment[],
  tSec: number
): { segment: TimelineSegment; localT: number; inGap: boolean } | null {
  if (segments.length === 0) return null;
  const clamped = Math.max(0, tSec);
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (clamped < seg.endSec) {
      return { segment: seg, localT: Math.max(0, clamped - seg.startSec), inGap: false };
    }
    const next = segments[i + 1];
    if (next && clamped < next.startSec) {
      return { segment: seg, localT: seg.durationSec, inGap: true };
    }
  }
  const last = segments[segments.length - 1];
  return { segment: last, localT: last.durationSec, inGap: false };
}

export function buildCutawayImagePrompt(shot: ShotConfig, project: meGenProject): string {
  const ratioText = project.aspectRatio === '9:16' ? 'แนวตั้ง 9:16' : 'แนวนอน 16:9';
  const moodMap: Record<StoryGenre, string> = {
    horror: 'บรรยากาศลึกลับ สยองขวัญ แสงสลัวโทนฟ้าเข้มตัดส้มอุ่น',
    comedy: 'บรรยากาศสดใส ขี้เล่น สีสันคมชัด แสงกลางวันอบอุ่น',
    story: 'บรรยากาศสารคดีเล่าเรื่อง น่าค้นหา มีมิติความลึกชัด',
  };
  const genre = project.publishMeta?.genre ?? 'horror';
  const sceneHint = shot.cutawayPrompt?.trim() || shot.subtitleTh || shot.label;
  return `ภาพประกอบฉาก ${ratioText} สไตล์อนิเมะกึ่งสมจริง ไม่มีตัวหนังสือบนภาพ ${moodMap[genre]} — เล่าเหตุการณ์: "${sceneHint}" (เก็บพื้นที่ด้านล่าง 20% ให้โล่งสำหรับซับไตเติ้ล)`;
}

export function buildThreeStepPrompts(project: meGenProject): { step1: string; step2: string; step3: string } {
  const actors = getProjectActors(project);
  const castText = actors.map((a) => `${a.name} (${a.role})`).join(' และ ');
  const screenSummary = project.actor.propScreenText.slice(0, 3).join(' / ');
  const shotList = project.shots
    .map((s, i) => `  ${i + 1}. ${s.label} (${s.durationSec.toFixed(1)}s): "${s.subtitleTh}"`)
    .join('\n');
  const dims = project.aspectRatio === '9:16' ? '1080x1920' : '1920x1080';
  return {
    step1: `สร้างตัวละครสำหรับเรื่อง "${project.title}" ได้แก่ ${castText} — ภาพสไตล์การ์ตูน 3D คมชัด เสื้อผ้าและหน้าตาเหมือนเดิมทุกช็อต หน้าจอมือถือขึ้นข้อความ "${screenSummary}"`,
    step2: `สร้างภาพประกอบฉากเสริม (${project.aspectRatio}, ${project.fps}fps) บรรยากาศ "${project.environment.preset}" แบ่งเป็น ${project.shots.length} ช็อตตามบท:\n${shotList}\nเว้นขอบขวาและด้านล่างให้โล่ง ไม่ให้ซับไตเติ้ลโดนปุ่มบัง`,
    step3: `รันเสียงพากย์ไทยหลายตัวละคร (tts_bridge.py) พร้อมผสมเสียงประกอบและเพลงไร้ลิขสิทธิ์ จากนั้นส่งออกวิดีโอคมชัดระดับ Full HD (${dims}, ${project.fps}fps) ด้วย render_engine.py`,
  };
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function isExpression(v: unknown): v is ActorExpression {
  return v === 'neutral' || v === 'shock' || v === 'tense' || v === 'talk' || v === 'happy' || v === 'angry';
}

function isPose(v: unknown): v is ActorPose {
  return (
    v === 'idle' ||
    v === 'hold-phone' ||
    v === 'look-back' ||
    v === 'fear-crouch' ||
    v === 'talk-gesture' ||
    v === 'laugh' ||
    v === 'point'
  );
}

function isEnvPreset(v: unknown): v is EnvironmentPreset {
  return (
    v === 'bangkok-night-condo' ||
    v === 'bright-cafe' ||
    v === 'night-street' ||
    v === 'storyteller-studio' ||
    v === 'studio-neutral'
  );
}

function isCameraPreset(v: unknown): v is CameraPreset {
  return (
    v === 'close-up' ||
    v === 'medium' ||
    v === 'wide' ||
    v === 'two-shot' ||
    v === 'over-shoulder' ||
    v === 'low-angle'
  );
}

function isCameraMotion(v: unknown): v is CameraMotion {
  return (
    v === 'static' ||
    v === 'slow-push' ||
    v === 'slow-pull' ||
    v === 'handheld-shake' ||
    v === 'shock-zoom' ||
    v === 'pan-left' ||
    v === 'pan-right'
  );
}

function isSfxCue(v: unknown): v is SfxCue {
  return (
    v === 'none' ||
    v === 'door-knock' ||
    v === 'phone-buzz' ||
    v === 'sting-hit' ||
    v === 'heartbeat' ||
    v === 'whoosh' ||
    v === 'comedy-boing'
  );
}

function isBgmMood(v: unknown): v is BgmMood {
  return v === 'none' || v === 'horror-drone' || v === 'comedy-upbeat' || v === 'mystery-lofi';
}

function isSubtitleStyle(v: unknown): v is SubtitleStyle {
  return v === 'cinema-bar' || v === 'tiktok-bold' || v === 'minimal-clean';
}

function isPropType(v: unknown): v is ActorPropType {
  return v === 'none' || v === 'phone' || v === 'coffee' || v === 'mic';
}

function isHairStyle(v: unknown): v is HairStyle {
  return v === 'short' || v === 'long' || v === 'bob';
}

function isSlotPosition(v: unknown): v is ActorSlotPosition {
  return v === 'left' || v === 'center' || v === 'right';
}

function isGenre(v: unknown): v is StoryGenre {
  return v === 'horror' || v === 'comedy' || v === 'story';
}

function sanitizeCutawayImage(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  if (!trimmed) return undefined;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) return trimmed;
  if (/^(blob:|https?:\/\/)/i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return undefined;
  if (trimmed.includes('..') || trimmed.startsWith('/') || trimmed.includes('\\')) return undefined;
  return trimmed;
}
