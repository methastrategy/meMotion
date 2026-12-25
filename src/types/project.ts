/**
 * Shared SSOT contract (`project.json` v1) between meGen scripts and meAnima Studio UI.
 */

export type AspectRatio = '9:16' | '16:9';
export type ActorExpression = 'neutral' | 'shock' | 'tense' | 'talk';
export type ActorPose = 'idle' | 'hold-phone' | 'look-back' | 'fear-crouch';
export type TtsProvider = 'edge' | 'gemini' | 'wav';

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
}

export interface EnvironmentConfig {
  preset: 'bangkok-night-condo' | 'studio-neutral';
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
}

export interface meGenProject {
  schemaVersion: '1.0';
  projectId: string;
  title: string;
  aspectRatio: AspectRatio;
  fps: number;
  shotGapSec: number;
  environment: EnvironmentConfig;
  actor: ActorConfig;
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
  },
  shots: [
    {
      id: 'shot-01',
      label: 'Phone Alert Close-Up',
      durationSec: 4.2,
      durationSource: 'estimate',
      camera: { pos: [0.55, 1.48, 2.75], target: [0.05, 1.22, 0.0], fov: 40 },
      cameraLockedByUser: false,
      expression: 'shock',
      pose: 'hold-phone',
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
      cameraLockedByUser: false,
      expression: 'tense',
      pose: 'look-back',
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
      cameraLockedByUser: false,
      expression: 'shock',
      pose: 'fear-crouch',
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
  const project: meGenProject = {
    schemaVersion: '1.0',
    projectId: typeof obj.projectId === 'string' && obj.projectId.trim() ? obj.projectId.trim() : 'custom-project',
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : 'Untitled meGen Cutscene',
    aspectRatio: aspect,
    fps,
    shotGapSec: Math.max(0, Math.min(3, Number.isFinite(Number(obj.shotGapSec)) ? Number(obj.shotGapSec) : 0.25)),
    environment: {
      preset: envObj.preset === 'studio-neutral' ? 'studio-neutral' : 'bangkok-night-condo',
      rainIntensity: clamp01(envObj.rainIntensity ?? 0.65),
      flickerStrength: clamp01(envObj.flickerStrength ?? 0.4),
      ambientColor: typeof envObj.ambientColor === 'string' ? envObj.ambientColor : '#1b2238',
      keyLightColor: typeof envObj.keyLightColor === 'string' ? envObj.keyLightColor : '#ff7b54',
    },
    actor: {
      name: typeof actorObj.name === 'string' && actorObj.name.trim() ? actorObj.name : 'Actor',
      style: 'r15-cel-outline',
      outlineThickness: Math.max(0.005, Math.min(0.08, Number(actorObj.outlineThickness) || 0.025)),
      palette: {
        skin: actorObj.palette?.skin || '#f2c9a0',
        shirt: actorObj.palette?.shirt || '#2b3a55',
        pants: actorObj.palette?.pants || '#161b26',
        hair: actorObj.palette?.hair || '#141418',
      },
      propScreenText: Array.isArray(actorObj.propScreenText) && actorObj.propScreenText.length > 0
        ? actorObj.propScreenText.map((v) => String(v))
        : DEFAULT_DEMO_PROJECT.actor.propScreenText,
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

export function buildThreeStepPrompts(project: meGenProject): { step1: string; step2: string; step3: string } {
  const screenSummary = project.actor.propScreenText.slice(0, 3).join(' / ');
  const shotList = project.shots
    .map((s, i) => `  ${i + 1}. ${s.label} (${s.durationSec.toFixed(1)}s, ${s.pose}, ${s.expression}): "${s.subtitleTh}"`)
    .join('\n');
  return {
    step1: `/megen --mode code สร้างตัวละคร 3D ชื่อ "${project.actor.name}" สไตล์ R15 Cel-Shaded มีขอบหมึกดำ (Inverted-Hull) เงาใต้เท้าติดพื้น และ CanvasTexture ผ้าพับคมๆ + จอมือถือข้อความ "${screenSummary}" พร้อมปุ่มเปลี่ยนสีหน้า ท่าทาง มุมกล้อง และกะพริบตา/ขยับปาก`,
    step2: `นำตัวละคร "${project.actor.name}" ใส่ในฉาก ${project.environment.preset} (${project.aspectRatio}, ${project.fps}fps) มีฝน intensity=${project.environment.rainIntensity.toFixed(2)} ไฟกะพริบ=${project.environment.flickerStrength.toFixed(2)} แบ่งเป็น ${project.shots.length} ช็อตตามลำดับ:\n${shotList}\nเปิด TikTok Safe-Zone เพื่อไม่ให้ซับไตเติ้ลไทยทับปุ่มด้านขวา/ล่าง และ expose window.renderFrame(t)`,
    step3: `รัน tts_bridge.py สร้างเสียงพากย์ไทย (${project.shots[0]?.voice?.provider || 'edge'} / ${project.shots[0]?.voice?.voiceId || 'th-TH-NiwatNeural'}) เพื่อวัดความยาวจริงและ lip-sync envelope 24fps จากนั้นเรนเดอร์เป็น MP4 (${project.aspectRatio === '9:16' ? '720x1280' : '1280x720'}, ${project.fps}fps) ด้วย render_engine.py`,
  };
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function isExpression(v: unknown): v is ActorExpression {
  return v === 'neutral' || v === 'shock' || v === 'tense' || v === 'talk';
}

function isPose(v: unknown): v is ActorPose {
  return v === 'idle' || v === 'hold-phone' || v === 'look-back' || v === 'fear-crouch';
}
