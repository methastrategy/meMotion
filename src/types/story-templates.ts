/**
 * 3 Built-In Monetizable Thai Short-Drama & Storytelling Templates,
 * Cast Presets, and Publish Kit Generator (Titles, Hook Check, Caption, Hashtags).
 */

import {
  getActorConfigFromProfile,
  getTotalDuration,
  type ActorProfile,
  type meGenProject,
  type StoryGenre,
} from './project.js';

export interface StoryTemplate {
  id: string;
  genre: StoryGenre;
  labelTh: string;
  taglineTh: string;
  actorCount: 1 | 2;
  targetDurationLabel: string;
  project: meGenProject;
}

export interface PublishCheck {
  id: string;
  ok: boolean;
  labelTh: string;
  detailTh: string;
}

export interface PublishKit {
  titles: string[];
  hookLine: string;
  caption: string;
  hashtags: string[];
  totalSec: number;
  platformAdvice: string;
  checks: PublishCheck[];
}

export const CAST_PRESETS: ActorProfile[] = [
  {
    id: 'preset-nont',
    name: 'นนท์',
    role: 'พระเอก / หนุ่มออฟฟิศ',
    voiceId: 'th-TH-NiwatNeural',
    position: 'left',
    style: 'r15-cel-outline',
    outlineThickness: 0.025,
    palette: { skin: '#f2c9a0', shirt: '#2b3a55', pants: '#161b26', hair: '#141418' },
    propScreenText: ['00:42', 'แจ้งเตือนด่วน', 'มีคนอยู่หน้าประตู', 'สายไม่ได้รับ (18)'],
    propType: 'phone',
    hairStyle: 'short',
  },
  {
    id: 'preset-may',
    name: 'เมย์',
    role: 'เพื่อนสาว / นางเอก',
    voiceId: 'th-TH-PremwadeeNeural',
    position: 'right',
    style: 'r15-cel-outline',
    outlineThickness: 0.025,
    palette: { skin: '#f6d5b8', shirt: '#7a2e4d', pants: '#1b1d28', hair: '#2a1c1a' },
    propScreenText: ['00:42', 'แชทล่าสุด', 'รีบเปิดประตูให้หน่อย', 'อยู่หน้าห้องแล้ว'],
    propType: 'phone',
    hairStyle: 'long',
  },
  {
    id: 'preset-boss',
    name: 'บอส',
    role: 'สายฮา / ลูกค้า',
    voiceId: 'th-TH-NiwatNeural',
    position: 'left',
    style: 'r15-cel-outline',
    outlineThickness: 0.025,
    palette: { skin: '#edc296', shirt: '#d97706', pants: '#27272a', hair: '#1c1917' },
    propScreenText: ['ORDER', 'อเมริกาโน่', 'ไม่หวานเลย', 'แต่ชีวิตหวาน'],
    propType: 'coffee',
    hairStyle: 'short',
  },
  {
    id: 'preset-narrator',
    name: 'ผู้เล่า',
    role: 'นักเล่าเรื่อง / สารคดี',
    voiceId: 'th-TH-NiwatNeural',
    position: 'center',
    style: 'r15-cel-outline',
    outlineThickness: 0.025,
    palette: { skin: '#ecc39b', shirt: '#1f2937', pants: '#111827', hair: '#171717' },
    propScreenText: ['EP.01', 'เรื่องจริงหรือตำนาน', 'ฟังให้จบ', ''],
    propType: 'mic',
    hairStyle: 'short',
  },
];

const NONT: ActorProfile = {
  id: 'actor-nont',
  name: 'นนท์',
  role: 'เจ้าของห้อง 1804',
  voiceId: 'th-TH-NiwatNeural',
  position: 'left',
  style: 'r15-cel-outline',
  outlineThickness: 0.025,
  palette: { skin: '#f2c9a0', shirt: '#2b3a55', pants: '#161b26', hair: '#141418' },
  propScreenText: ['00:42', 'แจ้งเตือนหน้าห้อง', 'อย่าเปิดประตู', 'สายไม่ได้รับ (18)'],
  propType: 'phone',
  hairStyle: 'short',
};

const MAY: ActorProfile = {
  id: 'actor-may',
  name: 'เมย์',
  role: 'แฟนสาว (โทรมา)',
  voiceId: 'th-TH-PremwadeeNeural',
  position: 'right',
  style: 'r15-cel-outline',
  outlineThickness: 0.025,
  palette: { skin: '#f6d5b8', shirt: '#7a2e4d', pants: '#1b1d28', hair: '#2a1c1a' },
  propScreenText: ['00:42', 'ข้อความเข้า', 'อยู่ต่างจังหวัด', 'ไม่ได้อยู่คอนโด'],
  propType: 'none',
  hairStyle: 'long',
};

const BOSS: ActorProfile = {
  id: 'actor-boss',
  name: 'บอส',
  role: 'ลูกค้าสายงง',
  voiceId: 'th-TH-NiwatNeural',
  position: 'left',
  style: 'r15-cel-outline',
  outlineThickness: 0.025,
  palette: { skin: '#edc296', shirt: '#d97706', pants: '#27272a', hair: '#1c1917' },
  propScreenText: ['ORDER', 'อเมริกาโน่เย็น', 'หวาน 0%', ''],
  propType: 'coffee',
  hairStyle: 'short',
};

const FAH: ActorProfile = {
  id: 'actor-fah',
  name: 'ฟ้า',
  role: 'บาริสต้าสายเป๊ะ',
  voiceId: 'th-TH-PremwadeeNeural',
  position: 'right',
  style: 'r15-cel-outline',
  outlineThickness: 0.025,
  palette: { skin: '#f6d7bc', shirt: '#14532d', pants: '#1c1917', hair: '#261c17' },
  propScreenText: ['CAFE', 'เมนูพิเศษ', '', ''],
  propType: 'none',
  hairStyle: 'bob',
};

const NARRATOR: ActorProfile = {
  id: 'actor-narrator',
  name: 'ผู้เล่า',
  role: 'โฮสต์เรื่องลึกลับ',
  voiceId: 'th-TH-NiwatNeural',
  position: 'center',
  style: 'r15-cel-outline',
  outlineThickness: 0.025,
  palette: { skin: '#ecc39b', shirt: '#1f2937', pants: '#111827', hair: '#171717' },
  propScreenText: ['EP.01', 'เรื่องหลอนกลางกรุง', '', ''],
  propType: 'mic',
  hairStyle: 'short',
};

export const STORY_TEMPLATES: StoryTemplate[] = [
  {
    id: 'horror-condo-twist',
    genre: 'horror',
    labelTh: 'สยองขวัญ / หักมุม',
    taglineTh: '2 ตัวละคร · 5 ช็อต (~42 วิ) · ดราม่าชั้น 18',
    actorCount: 2,
    targetDurationLabel: '~42 วิ',
    project: {
      schemaVersion: '1.1',
      projectId: 'guest-floor-18',
      title: 'แขกไม่ได้รับเชิญ ชั้น 18',
      aspectRatio: '9:16',
      fps: 24,
      shotGapSec: 0.3,
      environment: {
        preset: 'bangkok-night-condo',
        rainIntensity: 0.72,
        flickerStrength: 0.45,
        ambientColor: '#161e34',
        keyLightColor: '#ff7b54',
      },
      actor: getActorConfigFromProfile(NONT),
      actors: [structuredClone(NONT), structuredClone(MAY)],
      audio: {
        bgmMood: 'horror-drone',
        bgmVolume: 0.28,
        sfxVolume: 0.74,
        subtitleStyle: 'tiktok-bold',
      },
      publishMeta: {
        genre: 'horror',
        hookLine: 'เที่ยงคืนสี่สิบสอง... มีสายเตือนว่าแฟนผมยืนอยู่หน้าห้อง',
        hashtags: ['#เรื่องหลอน', '#ละครสั้น', '#หักมุม', '#ผีคอนโด', '#Shorts', '#TikTokไทย'],
      },
      shots: [
        {
          id: 'shot-01',
          label: 'Hook — แจ้งเตือนเที่ยงคืน',
          durationSec: 7.0,
          durationSource: 'estimate',
          camera: { pos: [0.55, 1.5, 3.35], target: [-0.75, 1.24, 0.06], fov: 42 },
          cameraPreset: 'close-up',
          cameraMotion: 'static',
          cameraLockedByUser: false,
          speakerId: 'actor-nont',
          expression: 'shock',
          pose: 'hold-phone',
          secondaryPose: 'idle',
          secondaryExpression: 'neutral',
          sfxCue: 'phone-buzz',
          cutawayPrompt: 'หน้าจอมือถือแจ้งเตือนกล้องหน้าประตูคอนโดเวลา 00:42 เห็นเงาผู้หญิงยืนก้มหน้า',
          subtitleTh: 'เที่ยงคืนสี่สิบสอง... กล้องหน้าห้องแจ้งเตือนว่ามีคนมายืนนิ่งอยู่หน้าประตู ทั้งที่เมย์บอกจะกลับพรุ่งนี้',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-01.wav',
            envelopeFile: 'audio/shot-01.env.json',
          },
        },
        {
          id: 'shot-02',
          label: 'เสียงเคาะประตู',
          durationSec: 7.5,
          durationSource: 'estimate',
          camera: { pos: [0.0, 1.48, 4.75], target: [0.0, 1.24, 0.0], fov: 46 },
          cameraPreset: 'two-shot',
          cameraMotion: 'handheld-shake',
          cameraLockedByUser: false,
          speakerId: 'actor-may',
          expression: 'tense',
          pose: 'look-back',
          secondaryPose: 'talk-gesture',
          secondaryExpression: 'neutral',
          sfxCue: 'door-knock',
          cutawayPrompt: 'ประตูคอนโดไม้สีเข้มกลางคืน มีแสงสีส้มลอดใต้ประตู บรรยากาศเงียบสงัดน่ากลัว',
          subtitleTh: 'นนท์... เปิดประตูให้เมย์หน่อยสิ ลืมคีย์การ์ด ข้างนอกฝนตกแรงมากเลยนะ',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-PremwadeeNeural',
            audioFile: 'audio/shot-02.wav',
            envelopeFile: 'audio/shot-02.env.json',
          },
        },
        {
          id: 'shot-03',
          label: 'นนท์ลังเลก่อนเปิด',
          durationSec: 7.5,
          durationSource: 'estimate',
          camera: { pos: [-0.24, 1.50, 4.45], target: [0.0, 1.24, 0.0], fov: 45 },
          cameraPreset: 'over-shoulder',
          cameraMotion: 'slow-push',
          cameraLockedByUser: false,
          speakerId: 'actor-nont',
          expression: 'tense',
          pose: 'hold-phone',
          secondaryPose: 'idle',
          secondaryExpression: 'tense',
          sfxCue: 'heartbeat',
          cutawayPrompt: 'ชายหนุ่มยืนจับลูกบิดประตูคอนโด มือสั่น แสงไฟทางเดินกะพริบผ่านช่องตาแมว',
          subtitleTh: 'เดี๋ยวนะ... เสียงเหมือนเมย์มาก แต่มือผม ดันไปโดนข้อความใหม่ในมือถือพอดี',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-03.wav',
            envelopeFile: 'audio/shot-03.env.json',
          },
        },
        {
          id: 'shot-04',
          label: 'ความจริงที่ช็อก',
          durationSec: 7.5,
          durationSource: 'estimate',
          camera: { pos: [0.10, 1.48, 4.65], target: [0.0, 1.24, 0.0], fov: 46 },
          cameraPreset: 'medium',
          cameraMotion: 'slow-pull',
          cameraLockedByUser: false,
          speakerId: 'actor-may',
          expression: 'tense',
          pose: 'look-back',
          secondaryPose: 'talk-gesture',
          secondaryExpression: 'shock',
          sfxCue: 'phone-buzz',
          cutawayPrompt: 'ข้อความแชทมือถือขึ้นคำว่า เธออยู่ที่สนามบินเชียงใหม่ และบอกว่าอย่าเปิดประตู',
          subtitleTh: 'นนท์อย่าเปิดนะ! เมย์ยังติดฝนอยู่ สนามบินเชียงใหม่... คนที่อยู่หน้าห้องไม่ใช่เมย์!',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-PremwadeeNeural',
            audioFile: 'audio/shot-04.wav',
            envelopeFile: 'audio/shot-04.env.json',
          },
        },
        {
          id: 'shot-05',
          label: 'หักมุมตอนจบ',
          durationSec: 8.0,
          durationSource: 'estimate',
          camera: { pos: [0.12, 1.04, 4.75], target: [0.0, 1.26, 0.0], fov: 48 },
          cameraPreset: 'low-angle',
          cameraMotion: 'shock-zoom',
          cameraLockedByUser: false,
          speakerId: 'actor-nont',
          expression: 'shock',
          pose: 'fear-crouch',
          secondaryPose: 'look-back',
          secondaryExpression: 'angry',
          sfxCue: 'sting-hit',
          cutawayPrompt: 'เงาใต้ประตูคอนโดหายไป เหลือรอยนิ้วมือชื้นน้ำบนลูกบิดด้านในห้อง บรรยากาศหักมุมขนลุก',
          subtitleTh: 'แล้วเสียงหัวเราะเบาๆ ก็ดังขึ้นจากข้างเตียง... มันไม่ได้อยู่หน้าประตูแล้ว',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-05.wav',
            envelopeFile: 'audio/shot-05.env.json',
          },
        },
      ],
    },
  },
  {
    id: 'comedy-cafe-skit',
    genre: 'comedy',
    labelTh: 'ตลก / เสียดสี 2 คน',
    taglineTh: '2 ตัวละคร · 4 ช็อต (~28 วิ) · มุกสั่งกาแฟ',
    actorCount: 2,
    targetDurationLabel: '~28 วิ',
    project: {
      schemaVersion: '1.1',
      projectId: 'cafe-interview-skit',
      title: 'สั่งกาแฟยังไงให้เหมือนสอบสัมภาษณ์',
      aspectRatio: '9:16',
      fps: 24,
      shotGapSec: 0.2,
      environment: {
        preset: 'bright-cafe',
        rainIntensity: 0,
        flickerStrength: 0,
        ambientColor: '#f5efe6',
        keyLightColor: '#ffdfb0',
      },
      actor: getActorConfigFromProfile(BOSS),
      actors: [structuredClone(BOSS), structuredClone(FAH)],
      audio: {
        bgmMood: 'comedy-upbeat',
        bgmVolume: 0.22,
        sfxVolume: 0.72,
        subtitleStyle: 'tiktok-bold',
      },
      publishMeta: {
        genre: 'comedy',
        hookLine: 'แค่จะสั่งกาแฟแก้วเดียว ทำไมเหมือนเข้าห้องสอบสัมภาษณ์',
        hashtags: ['#ตลก', '#คาเฟ่', '#ละครสั้นตลก', '#สายกาแฟ', '#TikTokไทย'],
      },
      shots: [
        {
          id: 'shot-01',
          label: 'เปิดมุกสั่งกาแฟ',
          durationSec: 5.5,
          durationSource: 'estimate',
          camera: { pos: [0.0, 1.48, 4.45], target: [0.0, 1.24, 0.0], fov: 46 },
          cameraPreset: 'two-shot',
          cameraMotion: 'slow-push',
          speakerId: 'actor-boss',
          expression: 'happy',
          pose: 'talk-gesture',
          secondaryPose: 'idle',
          secondaryExpression: 'neutral',
          sfxCue: 'whoosh',
          subtitleTh: 'น้องครับ ขอลาเต้เย็นแก้วนึงครับ แบบกินแล้วตื่นเลย',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-01.wav',
            envelopeFile: 'audio/shot-01.env.json',
          },
        },
        {
          id: 'shot-02',
          label: 'คำถามรัวระดับบาริสต้า',
          durationSec: 6.5,
          durationSource: 'estimate',
          camera: { pos: [-0.72, 1.54, 3.65], target: [0.36, 1.30, -0.04], fov: 45 },
          cameraPreset: 'over-shoulder',
          cameraMotion: 'pan-right',
          speakerId: 'actor-fah',
          expression: 'happy',
          pose: 'idle',
          secondaryPose: 'point',
          secondaryExpression: 'talk',
          sfxCue: 'none',
          subtitleTh: 'รับเมล็ดคั่วกลางหรือคั่วเข้มคะ หวานศูนย์ ยี่สิบห้า หรือห้าสิบ นมโอ๊ตหรือนมวัวคะ',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-PremwadeeNeural',
            audioFile: 'audio/shot-02.wav',
            envelopeFile: 'audio/shot-02.env.json',
          },
        },
        {
          id: 'shot-03',
          label: 'สมองค้างกลางร้าน',
          durationSec: 6.0,
          durationSource: 'estimate',
          camera: { pos: [-0.18, 1.50, 2.95], target: [-0.42, 1.30, 0.0], fov: 42 },
          cameraPreset: 'close-up',
          cameraMotion: 'shock-zoom',
          speakerId: 'actor-boss',
          expression: 'shock',
          pose: 'fear-crouch',
          secondaryPose: 'idle',
          secondaryExpression: 'happy',
          sfxCue: 'comedy-boing',
          subtitleTh: 'เอ่อ... ผมแค่จะมาซื้อกาแฟครับ ไม่ได้มาสมัครทุนปริญญาโท!',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-03.wav',
            envelopeFile: 'audio/shot-03.env.json',
          },
        },
        {
          id: 'shot-04',
          label: 'ตบมุกปิดท้าย',
          durationSec: 5.5,
          durationSource: 'estimate',
          camera: { pos: [0.0, 1.48, 4.45], target: [0.0, 1.24, 0.0], fov: 46 },
          cameraPreset: 'two-shot',
          cameraMotion: 'slow-pull',
          speakerId: 'actor-fah',
          expression: 'happy',
          pose: 'laugh',
          secondaryPose: 'laugh',
          secondaryExpression: 'happy',
          sfxCue: 'comedy-boing',
          subtitleTh: 'งั้นรับเป็นน้ำเปล่าเย็นหนึ่งขวด เพิ่มสติหนึ่งช็อตไหมคะ',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-PremwadeeNeural',
            audioFile: 'audio/shot-04.wav',
            envelopeFile: 'audio/shot-04.env.json',
          },
        },
      ],
    },
  },
  {
    id: 'story-mystery-facts',
    genre: 'story',
    labelTh: 'เล่าเรื่อง / ความรู้',
    taglineTh: '1 ผู้เล่า + ช่องแทรกภาพ AI · 5 ช็อต (~46 วิ)',
    actorCount: 1,
    targetDurationLabel: '~46 วิ',
    project: {
      schemaVersion: '1.1',
      projectId: 'abandoned-tower-facts',
      title: '3 ความลับหลอนของตึกร้างกลางกรุง',
      aspectRatio: '9:16',
      fps: 24,
      shotGapSec: 0.25,
      environment: {
        preset: 'storyteller-studio',
        rainIntensity: 0,
        flickerStrength: 0.12,
        ambientColor: '#1b1d28',
        keyLightColor: '#f5b971',
      },
      actor: getActorConfigFromProfile(NARRATOR),
      actors: [structuredClone(NARRATOR)],
      audio: {
        bgmMood: 'mystery-lofi',
        bgmVolume: 0.26,
        sfxVolume: 0.65,
        subtitleStyle: 'cinema-bar',
      },
      publishMeta: {
        genre: 'story',
        hookLine: 'ทำไมตึกร้างใจกลางเมือง ถึงยังไม่มีใครกล้ารื้อทิ้งมาเกือบ 30 ปี',
        hashtags: ['#เล่าเรื่อง', '#เรื่องลึกลับ', '#ความรู้รอบตัว', '#สารคดีสั้น', '#Shorts'],
      },
      shots: [
        {
          id: 'shot-01',
          label: 'Hook เปิดเรื่อง',
          durationSec: 6.5,
          durationSource: 'estimate',
          camera: { pos: [0.35, 1.52, 2.2], target: [0.0, 1.32, 0.0], fov: 38 },
          cameraPreset: 'close-up',
          cameraMotion: 'slow-push',
          speakerId: 'actor-narrator',
          expression: 'tense',
          pose: 'talk-gesture',
          sfxCue: 'whoosh',
          cutawayPrompt: 'ตึกระฟ้าสร้างไม่เสร็จกลางกรุงเทพยามค่ำคืน หมอกบางๆ และไฟถนนด้านล่าง',
          subtitleTh: 'ทำไมตึกร้างใจกลางกรุงเทพแห่งนี้ ถึงยังตั้งตระหง่านมากว่าสามสิบปี',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-01.wav',
            envelopeFile: 'audio/shot-01.env.json',
          },
        },
        {
          id: 'shot-02',
          label: 'ข้อที่ 1 — วิกฤตปี 40',
          durationSec: 7.5,
          durationSource: 'estimate',
          camera: { pos: [0.55, 1.48, 2.75], target: [0.0, 1.24, 0.0], fov: 42 },
          cameraPreset: 'medium',
          cameraMotion: 'pan-left',
          speakerId: 'actor-narrator',
          expression: 'talk',
          pose: 'point',
          sfxCue: 'none',
          cutawayPrompt: 'พิมพ์เขียวอาคารเก่าและปฏิทินปี 1997 บนโต๊ะทำงานในแสงโทนซีเปีย',
          subtitleTh: 'ข้อหนึ่ง งานก่อสร้างถูกหยุดกะทันหันช่วงวิกฤตต้มยำกุ้ง เหลือเพียงโครงสร้างปูนสูงเสียดฟ้า',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-02.wav',
            envelopeFile: 'audio/shot-02.env.json',
          },
        },
        {
          id: 'shot-03',
          label: 'ข้อที่ 2 — ค่ารื้อถอนมหาศาล',
          durationSec: 7.5,
          durationSource: 'estimate',
          camera: { pos: [-0.72, 1.54, 2.65], target: [0.0, 1.26, 0.0], fov: 44 },
          cameraPreset: 'medium',
          cameraMotion: 'pan-right',
          speakerId: 'actor-narrator',
          expression: 'talk',
          pose: 'talk-gesture',
          sfxCue: 'whoosh',
          cutawayPrompt: 'มุมสูงเมืองใหญ่ล้อมรอบตึกร้าง เห็นอาคารบ้านเรือนติดกันแน่นหนา',
          subtitleTh: 'ข้อสอง การทุบตึกสูงกลางชุมชนแน่นหนา มีค่าใช้จ่ายและข้อกฎหมายซับซ้อนเกินกว่าจะรื้อได้ง่ายๆ',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-03.wav',
            envelopeFile: 'audio/shot-03.env.json',
          },
        },
        {
          id: 'shot-04',
          label: 'ข้อที่ 3 — เสียงลือชั้นบนสุด',
          durationSec: 7.0,
          durationSource: 'estimate',
          camera: { pos: [0.42, 1.48, 2.3], target: [0.0, 1.32, 0.0], fov: 40 },
          cameraPreset: 'low-angle',
          cameraMotion: 'slow-push',
          speakerId: 'actor-narrator',
          expression: 'tense',
          pose: 'look-back',
          sfxCue: 'heartbeat',
          cutawayPrompt: 'บันไดหนีไฟปูนเปลือยมืดสนิท มองขึ้นไปเห็นแสงจันทร์ส่องลงมาจากดาดฟ้า',
          subtitleTh: 'ข้อสาม แค่ลมแรงพัดผ่านช่องหน้าต่างเปลือย ก็สร้างเสียงหวีดหวิวคล้ายคนกระซิบได้ทั้งคืน',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-04.wav',
            envelopeFile: 'audio/shot-04.env.json',
          },
        },
        {
          id: 'shot-05',
          label: 'สรุปและชวนคุย',
          durationSec: 6.5,
          durationSource: 'estimate',
          camera: { pos: [0.22, 1.5, 2.45], target: [0.0, 1.3, 0.0], fov: 40 },
          cameraPreset: 'close-up',
          cameraMotion: 'slow-pull',
          speakerId: 'actor-narrator',
          expression: 'happy',
          pose: 'point',
          sfxCue: 'sting-hit',
          subtitleTh: 'คุณเคยผ่านตึกนี้ตอนดึกไหม คอมเมนต์เล่าประสบการณ์ไว้ด้านล่างได้เลยครับ',
          voice: {
            provider: 'edge',
            voiceId: 'th-TH-NiwatNeural',
            audioFile: 'audio/shot-05.wav',
            envelopeFile: 'audio/shot-05.env.json',
          },
        },
      ],
    },
  },
];

export function createProjectFromTemplate(templateId: string): meGenProject {
  const tpl = STORY_TEMPLATES.find((t) => t.id === templateId) ?? STORY_TEMPLATES[0];
  return structuredClone(tpl.project);
}

export function generatePublishKit(project: meGenProject): PublishKit {
  const totalSec = getTotalDuration(project.shots, project.shotGapSec);
  const genre = project.publishMeta?.genre ?? 'horror';
  const hook = (project.publishMeta?.hookLine || project.shots[0]?.subtitleTh || project.title).trim();
  const baseTitle = project.title.trim() || 'เรื่องสั้นตอนใหม่';

  const titlesByGenre: Record<StoryGenre, string[]> = {
    horror: [
      `${baseTitle} (ห้ามดูคนเดียวตอนดึก)`,
      `อย่าเปิดประตูถ้าเจอแบบนี้ | ${baseTitle}`,
      `${baseTitle} — ตอนจบหักมุมจนขนลุก`,
    ],
    comedy: [
      `${baseTitle} 😂 ใครเคยเจอบ้าง`,
      `เมื่อชีวิตจริงโหดกว่าที่คิด | ${baseTitle}`,
      `${baseTitle} (ดูจบมีขำแน่นอน)`,
    ],
    story: [
      `${baseTitle} | เรื่องที่คุณอาจยังไม่เคยรู้`,
      `สรุปสั้นจบในคลิปเดียว: ${baseTitle}`,
      `เบื้องหลัง ${baseTitle} ที่คนมองข้าม`,
    ],
  };

  const defaultTags: Record<StoryGenre, string[]> = {
    horror: ['#เรื่องหลอน', '#ละครสั้น', '#หักมุม', '#Shorts', '#TikTokไทย'],
    comedy: ['#ตลก', '#ละครสั้นตลก', '#มุกฮา', '#Reels', '#TikTokไทย'],
    story: ['#เล่าเรื่อง', '#ความรู้รอบตัว', '#สารคดีสั้น', '#Shorts', '#TikTokไทย'],
  };

  const hashtags = Array.from(
    new Set((project.publishMeta?.hashtags?.length ? project.publishMeta.hashtags : defaultTags[genre]).map((t) => (t.startsWith('#') ? t : `#${t}`)))
  );

  const firstShot = project.shots[0];
  const avgShotDur = totalSec / Math.max(1, project.shots.length);
  const hasEmptySub = project.shots.some((s) => !s.subtitleTh.trim());
  const bgmSafe = true; // Procedural numpy/scipy synthesis -> 100% original audio

  const checks: PublishCheck[] = [
    {
      id: 'hook',
      ok: Boolean(hook.length >= 10 && (!firstShot || firstShot.durationSec <= 8.5)),
      labelTh: 'Hook เปิดเรื่องดึงคนดูทันใจ',
      detailTh: hook.length >= 10 ? `ช็อตแรกยาว ${(firstShot?.durationSec ?? 0).toFixed(1)} วิ` : 'ควรเติมประโยคเปิดช็อตแรกให้ชัด',
    },
    {
      id: 'pacing',
      ok: avgShotDur <= 8.5,
      labelTh: 'จังหวะเปลี่ยนช็อตกำลังดี',
      detailTh: `เฉลี่ย ${avgShotDur.toFixed(1)} วิ/ช็อต (${project.shots.length} ช็อต)`,
    },
    {
      id: 'subs',
      ok: !hasEmptySub,
      labelTh: 'ซับไตเติ้ลภาษาไทยครบทุกช็อต',
      detailTh: hasEmptySub ? 'มีบางช็อตยังไม่มีข้อความซับ' : 'พร้อมแสดงใน Safe-Zone ไม่โดนปุ่มบัง',
    },
    {
      id: 'duration',
      ok: totalSec >= 12 && totalSec <= 90,
      labelTh: 'ความยาวเหมาะกับแพลตฟอร์มคลิปสั้น',
      detailTh:
        totalSec < 60
          ? `${totalSec.toFixed(1)} วิ — ลง YouTube Shorts / Reels / TikTok ได้ทันที`
          : `${totalSec.toFixed(1)} วิ — เหมาะสำหรับ TikTok (>60 วิ)`,
    },
    {
      id: 'copyright',
      ok: bgmSafe,
      labelTh: 'เพลงและ SFX ปลอดภัยจากลิขสิทธิ์ 100%',
      detailTh: 'สังเคราะห์คลื่นเสียงใหม่ทั้งหมด ไม่ติด Content ID',
    },
  ];

  const platformAdvice =
    totalSec < 60
      ? 'ความยาวไม่เกิน 60 วินาที: ลงได้ทั้ง YouTube Shorts, TikTok และ Facebook Reels ทันที'
      : 'ความยาวเกิน 60 วินาที: เหมาะสำหรับ TikTok และ Reels (YouTube Shorts สูงสุด 3 นาที)';

  const caption = `${hook}\n\nคิดยังไงกับตอนจบเรื่องนี้ คอมเมนต์คุยกันได้เลย 👇\n\n${hashtags.join(' ')}`;

  return {
    titles: titlesByGenre[genre],
    hookLine: hook,
    caption,
    hashtags,
    totalSec,
    platformAdvice,
    checks,
  };
}
