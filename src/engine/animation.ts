import {
  AnimationTrack,
  BoneName,
  BonePose,
  CharacterState,
  FacialControls,
  MotionPreset,
  RetargetMapping,
  SkeletonPose,
  StudioProject,
  TimelineKeyframe,
  Vec3,
} from '../types/studio';
import { EXPRESSION_PRESETS, MOTION_PRESETS, NEUTRAL_FACE } from './presets';
import { sampleVisemeFaceDelta } from './lipsync';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) };
}

export function zeroBone(): BonePose {
  return { x: 0, y: 0, z: 0 };
}

export const ALL_BONES: BoneName[] = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'leftShoulder',
  'leftElbow',
  'leftHand',
  'leftFingers',
  'rightShoulder',
  'rightElbow',
  'rightHand',
  'rightFingers',
  'leftHip',
  'leftKnee',
  'leftFoot',
  'rightHip',
  'rightKnee',
  'rightFoot',
];

const MOTION_BY_ID = new Map<string, MotionPreset>(MOTION_PRESETS.map((m) => [m.id, m]));
const EXPR_BY_ID = new Map(EXPRESSION_PRESETS.map((e) => [e.id, e]));

export function getMotionPreset(id: string | null | undefined): MotionPreset | undefined {
  return id ? MOTION_BY_ID.get(id) : undefined;
}

export function getExpressionPreset(id: string | null | undefined) {
  return id ? EXPR_BY_ID.get(id) : undefined;
}

/**
 * Evaluates a real procedural skeletal pose for any of the 216 built-in motion presets
 * at normalized time phase `phase` (in seconds / cycle radians).
 */
export function evaluateMotionPose(preset: MotionPreset, localTimeSec: number): { pose: SkeletonPose; hipYOffset: number } {
  const rate = preset.speedBias * (preset.defaultSpeed || 1);
  const t = localTimeSec * Math.PI * 2 * rate;
  const s = Math.sin(t);
  const c = Math.cos(t);
  const s2 = Math.sin(t * 2);
  const ab = preset.armBias;
  const lb = preset.legBias;
  const tb = preset.torsoBias;
  const hb = preset.headBias;
  const v = preset.variantIndex;

  const p: SkeletonPose = {};
  let hipYOffset = 0;

  const set = (bone: BoneName, x: number, y: number, z: number) => {
    p[bone] = { x, y, z };
  };

  switch (preset.archetype) {
    case 'walk': {
      const amp = 0.48 + v * 0.04;
      set('leftHip', s * amp, 0, 0.03);
      set('rightHip', -s * amp, 0, -0.03);
      set('leftKnee', Math.max(0, -c) * 0.58 + 0.08, 0, 0);
      set('rightKnee', Math.max(0, c) * 0.58 + 0.08, 0, 0);
      set('leftFoot', -s * 0.22, 0, 0);
      set('rightFoot', s * 0.22, 0, 0);
      set('leftShoulder', -s * (0.42 + Math.abs(ab) * 0.25), 0, 0.14);
      set('rightShoulder', s * (0.42 + Math.abs(ab) * 0.25), 0, -0.14);
      set('leftElbow', -0.25 - Math.max(0, -s) * 0.35, 0, 0);
      set('rightElbow', -0.25 - Math.max(0, s) * 0.35, 0, 0);
      set('hips', 0.04 + tb * 0.08, -s * 0.12, c * 0.04);
      set('spine', 0.06 + tb * 0.12, s * 0.14, -c * 0.03);
      set('head', hb * 0.15, -s * 0.06, 0);
      hipYOffset = Math.abs(s) * 0.045;
      break;
    }
    case 'run': {
      const amp = 0.85 + v * 0.03;
      set('leftHip', s * amp, 0, 0.02);
      set('rightHip', -s * amp, 0, -0.02);
      set('leftKnee', Math.max(0, -c) * 1.15 + 0.2, 0, 0);
      set('rightKnee', Math.max(0, c) * 1.15 + 0.2, 0, 0);
      set('leftShoulder', -s * 0.95, 0, 0.16);
      set('rightShoulder', s * 0.95, 0, -0.16);
      set('leftElbow', -1.25 - Math.max(0, -s) * 0.3, 0, 0);
      set('rightElbow', -1.25 - Math.max(0, s) * 0.3, 0, 0);
      set('hips', 0.22 + tb * 0.1, -s * 0.18, c * 0.06);
      set('spine', 0.2, s * 0.22, 0);
      set('head', -0.14 + hb * 0.12, 0, 0);
      hipYOffset = Math.abs(s) * 0.12;
      break;
    }
    case 'jump': {
      const phase = clamp((localTimeSec * 0.8) % 1, 0, 1);
      const air = Math.sin(phase * Math.PI);
      hipYOffset = air * (0.48 + v * 0.05);
      const crouch = phase < 0.2 ? 1 - phase / 0.2 : phase > 0.8 ? (phase - 0.8) / 0.2 : 0;
      set('hips', 0.18 * crouch, 0, 0);
      set('leftHip', -0.55 * crouch - 0.35 * air, 0, 0.12 * air);
      set('rightHip', -0.55 * crouch - 0.2 * air, 0, -0.12 * air);
      set('leftKnee', 0.95 * crouch + 0.65 * air, 0, 0);
      set('rightKnee', 0.95 * crouch + 0.45 * air, 0, 0);
      set('leftShoulder', -2.2 * air + 0.35 * crouch, 0, 0.35 + ab * 0.4);
      set('rightShoulder', -2.2 * air + 0.35 * crouch, 0, -0.35 - ab * 0.4);
      set('leftElbow', -0.45, 0, 0);
      set('rightElbow', -0.45, 0, 0);
      set('head', -0.2 * air + 0.15 * crouch, 0, 0);
      break;
    }
    case 'dance': {
      hipYOffset = Math.abs(s2) * 0.07;
      set('hips', 0.08 * s2, s * 0.32, c * 0.14);
      set('spine', -0.06 * s2, -s * 0.24, -c * 0.12);
      set('chest', 0.08 * c, s * 0.18, 0);
      set('head', hb * 0.15 + s2 * 0.1, c * 0.22, s * 0.12);
      set('leftShoulder', -0.9 + s * 0.85, 0, 0.55 + Math.abs(c) * 0.85);
      set('rightShoulder', -0.9 - s * 0.85, 0, -0.55 - Math.abs(s) * 0.85);
      set('leftElbow', -0.75 + c * 0.55, 0, -0.35 * s);
      set('rightElbow', -0.75 - c * 0.55, 0, 0.35 * s);
      set('leftHip', -0.18 * Math.abs(s) + lb * 0.15, 0, 0.12 + c * 0.1);
      set('rightHip', -0.18 * Math.abs(c) - lb * 0.15, 0, -0.12 + c * 0.1);
      set('leftKnee', 0.32 * Math.abs(s2), 0, 0);
      set('rightKnee', 0.32 * Math.abs(c), 0, 0);
      break;
    }
    case 'sit': {
      hipYOffset = -0.36;
      set('hips', -0.05, tb * 0.15, 0);
      set('spine', 0.12 + s * 0.04, 0, 0);
      set('leftHip', -1.48, 0, 0.12);
      set('rightHip', -1.48, 0, -0.12);
      set('leftKnee', 1.48, 0, 0);
      set('rightKnee', 1.48, 0, 0);
      set('leftShoulder', -0.55 + s * 0.1, 0, 0.18 + ab * 0.2);
      set('rightShoulder', -0.62 - s * 0.1, 0, -0.18 - ab * 0.2);
      set('leftElbow', -0.85, 0, 0);
      set('rightElbow', -0.92 + Math.max(0, s) * 0.25, 0, 0);
      set('head', 0.06 + hb * 0.2, Math.sin(t * 0.5) * 0.18, 0);
      break;
    }
    case 'fall': {
      const k = clamp((localTimeSec * 0.7) % 1, 0, 1);
      const dir = v % 2 === 0 ? 1 : -1;
      hipYOffset = -0.58 * k * k;
      set('hips', dir * k * 1.15, s * 0.2, k * 0.25);
      set('spine', -dir * k * 0.25, 0, 0);
      set('leftShoulder', -1.8 * k, 0, 0.9 * k);
      set('rightShoulder', -1.5 * k, 0, -0.9 * k);
      set('leftElbow', -0.6, 0, 0);
      set('rightElbow', -0.6, 0, 0);
      set('leftHip', -0.6 * k, 0, 0.2);
      set('rightHip', 0.25 * k, 0, -0.2);
      set('leftKnee', 0.85 * k, 0, 0);
      set('rightKnee', 0.45 * k, 0, 0);
      break;
    }
    case 'turn': {
      const k = Math.sin(t * 0.5);
      set('hips', 0, (v % 2 === 0 ? 1 : -1) * k * (0.9 + v * 0.12), 0);
      set('spine', 0, k * 0.28, 0);
      set('head', hb * 0.12, k * 0.45, 0);
      set('leftShoulder', 0.08 * k, 0, 0.2);
      set('rightShoulder', -0.08 * k, 0, -0.2);
      set('leftHip', 0.22 * s, 0, 0.08);
      set('rightHip', -0.22 * s, 0, -0.08);
      break;
    }
    case 'stretch': {
      const k = (s + 1) * 0.5;
      set('spine', -0.28 * k + tb * 0.18, s * 0.16, 0);
      set('chest', -0.2 * k, 0, 0);
      set('head', -0.26 * k, hb * 0.2, c * 0.12);
      set('leftShoulder', -2.65 * k, 0, 0.42);
      set('rightShoulder', -2.65 * k, 0, -0.42);
      set('leftElbow', -0.18, 0, 0);
      set('rightElbow', -0.18, 0, 0);
      hipYOffset = k * 0.03;
      break;
    }
    case 'wave': {
      set('spine', 0, 0.08, -0.07);
      set('head', -0.05, 0.12 + s * 0.08, 0.08);
      set('rightShoulder', -0.35 + ab * 0.25, 0, -2.55 - s * 0.1);
      set('rightElbow', -0.2, 0, -0.42 - s * 0.48);
      set('rightHand', 0, 0, s * 0.45);
      set('rightFingers', -0.1, 0, 0.25 * c);
      if (v === 2) {
        set('leftShoulder', -0.35, 0, 2.55 + s * 0.1);
        set('leftElbow', -0.2, 0, 0.42 + s * 0.48);
      } else {
        set('leftShoulder', 0.05, 0, 0.2 + s * 0.05);
        set('leftElbow', -0.25, 0, 0);
      }
      break;
    }
    case 'point': {
      const k = smoothstep((s + 1) * 0.65);
      set('spine', 0.08 * k, -0.22 * k, 0);
      set('head', hb * 0.15, -0.25 * k, 0);
      set('rightShoulder', -1.55 * k + ab * 0.35, -0.2 * k, -0.22 - (v === 4 ? 0.5 : 0));
      set('rightElbow', -0.12, 0, 0);
      set('rightFingers', -0.2, 0, 0);
      set('leftShoulder', 0.1, 0, 0.22);
      set('leftElbow', -0.35, 0, 0);
      break;
    }
    case 'clap': {
      const k = Math.abs(Math.sin(t * 1.4));
      set('spine', 0.06, 0, 0);
      set('leftShoulder', -1.12 - (v === 3 ? 1.1 : 0), 0.32, 0.26 + k * 0.18);
      set('rightShoulder', -1.12 - (v === 3 ? 1.1 : 0), -0.32, -0.26 - k * 0.18);
      set('leftElbow', -0.95, 0, -0.25 + k * 0.35);
      set('rightElbow', -0.95, 0, 0.25 - k * 0.35);
      set('head', 0.06 * k, 0, s * 0.05);
      hipYOffset = 0.02 * k;
      break;
    }
    case 'handshake': {
      const k = smoothstep((s + 1) * 0.5);
      set('spine', 0.12 * k, -0.18 * k, 0);
      set('rightShoulder', -1.18 * k, 0.05, -0.15);
      set('rightElbow', -0.58 * k + s2 * 0.12, 0, 0);
      set('leftShoulder', v === 2 ? -0.95 * k : 0.08, 0, 0.18);
      set('leftElbow', -0.45 * k, 0, 0);
      set('head', 0.08 * k, -0.1, 0);
      break;
    }
    case 'hug': {
      const k = smoothstep((s + 1) * 0.55);
      set('spine', 0.18 * k, 0, s * 0.05);
      set('leftShoulder', -1.25 * k, 0.65 * k, 0.32);
      set('rightShoulder', -1.25 * k, -0.65 * k, -0.32);
      set('leftElbow', -1.15 * k, 0, -0.4);
      set('rightElbow', -1.15 * k, 0, 0.4);
      set('head', 0.15 * k, 0.18 * k, 0.14 * k);
      break;
    }
    case 'fight': {
      const strike = Math.max(0, s);
      set('hips', 0.08, -0.32 + strike * 0.55, 0);
      set('spine', 0.14, 0.25 - strike * 0.65, 0);
      set('leftHip', -0.32, 0, 0.14);
      set('rightHip', 0.28 - (v === 4 ? strike * 1.4 : 0), 0, -0.14);
      set('leftKnee', 0.48, 0, 0);
      set('rightKnee', 0.42 + (v === 4 ? (1 - strike) * 0.3 : 0), 0, 0);
      set('leftShoulder', -1.15, 0.2, 0.35);
      set('leftElbow', -1.55, 0, 0);
      set('rightShoulder', -1.0 - strike * 0.65, -0.1, -0.25);
      set('rightElbow', -1.55 + strike * 1.42, 0, 0);
      break;
    }
    case 'play': {
      hipYOffset = Math.abs(s2) * 0.09;
      set('hips', 0.1, s * 0.22, c * 0.08);
      set('spine', 0.12, -s * 0.16, 0);
      set('leftHip', -0.2 + s * 0.45, 0, 0.12);
      set('rightHip', -0.2 - s * 0.45, 0, -0.12);
      set('leftKnee', 0.4 + Math.abs(s) * 0.35, 0, 0);
      set('rightKnee', 0.4 + Math.abs(c) * 0.35, 0, 0);
      set('leftShoulder', -0.9 + s * 0.4, 0, 0.35 + ab * 0.25);
      set('rightShoulder', -1.1 - c * 0.55, 0, -0.35 - ab * 0.25);
      set('leftElbow', -0.85, 0, 0);
      set('rightElbow', -0.95 + s * 0.4, 0, 0);
      break;
    }
    case 'talk': {
      set('spine', 0.04 + Math.sin(t * 0.5) * 0.05, s * 0.08, c * 0.04);
      set('head', Math.sin(t * 1.5) * 0.08 + hb * 0.1, Math.cos(t * 0.7) * 0.16, Math.sin(t * 0.5) * 0.07);
      set('leftShoulder', -0.45 - Math.abs(s) * 0.32, 0.16, 0.26);
      set('leftElbow', -0.82 - s * 0.32, 0, 0);
      set('rightShoulder', -0.58 - Math.abs(c) * 0.35, -0.18, -0.26);
      set('rightElbow', -0.92 - c * 0.35, 0, 0);
      set('rightHand', s * 0.25, c * 0.22, 0);
      set('leftHand', c * 0.22, -s * 0.18, 0);
      break;
    }
    case 'laugh': {
      hipYOffset = -0.04 * Math.abs(s2);
      set('spine', -0.18 + s2 * 0.12, 0, s * 0.05);
      set('chest', -0.15 + s2 * 0.1, 0, 0);
      set('head', -0.28 + s2 * 0.16, s * 0.12, 0);
      set('leftShoulder', -0.45, 0, 0.32);
      set('rightShoulder', -0.45, 0, -0.32);
      set('leftElbow', -1.2 + s2 * 0.15, 0, -0.3);
      set('rightElbow', -1.2 + s2 * 0.15, 0, 0.3);
      break;
    }
    case 'cry': {
      set('spine', 0.28 + s * 0.05, 0, c * 0.06);
      set('head', 0.38 + s2 * 0.06, s * 0.08, 0);
      set('leftShoulder', -1.35, 0.35, 0.22);
      set('rightShoulder', -1.35, -0.35, -0.22);
      set('leftElbow', -1.72, 0, -0.35);
      set('rightElbow', -1.72, 0, 0.35);
      hipYOffset = -0.05;
      break;
    }
    case 'greet': {
      const k = smoothstep((s + 1) * 0.5);
      set('spine', (v === 0 ? 0.55 : 0.12) * k, 0, 0);
      set('head', (v === 1 ? 0.32 : 0.18) * k, 0, 0);
      set('rightShoulder', v === 5 ? -1.95 * k : -0.85 * k, -0.2, -0.38);
      set('rightElbow', v === 5 ? -1.6 * k : -0.95 * k, 0, 0);
      set('leftShoulder', v === 2 ? -0.85 * k : 0.08, 0.2, 0.28);
      set('leftElbow', v === 2 ? -0.95 * k : -0.2, 0, 0);
      break;
    }
    case 'pickup': {
      const k = smoothstep((s + 1) * 0.5);
      hipYOffset = -0.24 * k;
      set('spine', 0.65 * k, 0, 0);
      set('leftHip', -0.65 * k, 0, 0.1);
      set('rightHip', -0.65 * k, 0, -0.1);
      set('leftKnee', 0.85 * k, 0, 0);
      set('rightKnee', 0.85 * k, 0, 0);
      set('rightShoulder', -1.25 * k, 0, -0.12);
      set('rightElbow', -0.22 * k, 0, 0);
      set('leftShoulder', v === 4 ? -1.25 * k : 0.12, 0, 0.16);
      set('head', -0.25 * k, 0, 0);
      break;
    }
    case 'throw': {
      const k = s;
      set('hips', 0.06, -0.35 * k, 0);
      set('spine', 0.1, -0.35 * k, 0);
      set('rightShoulder', -1.65 - k * 1.15, 0, -0.35);
      set('rightElbow', -1.15 + Math.max(0, k) * 1.05, 0, 0);
      set('leftShoulder', -0.45 + k * 0.35, 0, 0.35);
      set('leftHip', -0.25 * Math.max(0, k), 0, 0.1);
      set('rightHip', 0.25 * Math.max(0, k), 0, -0.1);
      break;
    }
    case 'door_open':
    case 'door_close': {
      const dir = preset.archetype === 'door_open' ? 1 : -1;
      const k = smoothstep((s + 1) * 0.5);
      set('spine', 0.08 * k, -dir * 0.28 * k, 0);
      set('rightShoulder', -1.18 * k, dir * 0.25 * k, -0.18);
      set('rightElbow', -0.48 * k + (dir > 0 ? 0.25 * k : -0.25 * k), 0, 0);
      set('leftHip', -0.16 * k, 0, 0.06);
      set('rightHip', 0.16 * k, 0, -0.06);
      break;
    }
    case 'stairs': {
      hipYOffset = Math.abs(s) * 0.11;
      set('leftHip', -0.35 + s * 0.72, 0, 0.05);
      set('rightHip', -0.35 - s * 0.72, 0, -0.05);
      set('leftKnee', Math.max(0.1, -c) * 0.95 + 0.25, 0, 0);
      set('rightKnee', Math.max(0.1, c) * 0.95 + 0.25, 0, 0);
      set('spine', 0.18, s * 0.12, 0);
      set('leftShoulder', -s * 0.48, 0, 0.16);
      set('rightShoulder', s * 0.48, 0, -0.16);
      set('leftElbow', -0.65, 0, 0);
      set('rightElbow', -0.65, 0, 0);
      break;
    }
    case 'vehicle': {
      hipYOffset = -0.28;
      set('leftHip', -1.32, 0, 0.12);
      set('rightHip', -1.32, 0, -0.12);
      set('leftKnee', 1.28, 0, 0);
      set('rightKnee', 1.28, 0, 0);
      set('leftShoulder', -1.05, 0, 0.22);
      set('rightShoulder', -1.05, 0, -0.22);
      set('leftElbow', -0.72, 0, -0.18 + s * 0.12);
      set('rightElbow', -0.72, 0, 0.18 - s * 0.12);
      set('head', 0, s * 0.22, 0);
      break;
    }
    case 'social': {
      set('spine', 0.05, s * 0.08, 0);
      set('head', 0.14 + hb * 0.18, c * 0.18, s * 0.08);
      if (v === 0) {
        // Selfie pose
        set('rightShoulder', -1.75, -0.25, -0.25);
        set('rightElbow', -0.25, 0, 0);
        set('leftShoulder', -0.45, 0.15, 0.55);
      } else if (v === 4) {
        // Facepalm
        set('rightShoulder', -1.55, -0.2, -0.15);
        set('rightElbow', -1.9, 0, 0.1);
        set('head', 0.28, 0, 0);
      } else {
        set('leftShoulder', -0.75, 0.25, 0.25);
        set('leftElbow', -1.25, 0, 0);
        set('rightShoulder', -0.75, -0.25, -0.25);
        set('rightElbow', -1.25 + s * 0.25, 0, 0);
      }
      break;
    }
    case 'idle':
    default: {
      hipYOffset = Math.sin(t * 0.5) * 0.015;
      set('spine', 0.03 + s * 0.025, tb * 0.08, 0);
      set('chest', s * 0.025, 0, 0);
      set('head', hb * 0.08 + Math.sin(t * 0.35) * 0.04, Math.sin(t * 0.25) * 0.1, 0);
      set('leftShoulder', 0.04 + s * 0.03, 0, 0.16 + Math.abs(ab) * 0.18);
      set('rightShoulder', 0.04 - s * 0.03, 0, -0.16 - Math.abs(ab) * 0.18);
      set('leftElbow', -0.18 - (v === 3 ? 1.15 : 0), 0, v === 3 ? -0.4 : 0);
      set('rightElbow', -0.18 - (v === 3 ? 1.15 : 0), 0, v === 3 ? 0.4 : 0);
      set('leftHip', 0, 0, 0.05);
      set('rightHip', 0, 0, -0.05);
      break;
    }
  }

  return { pose: p, hipYOffset };
}

/**
 * Simple two-bone analytical IK solver for an arm or leg in character local space.
 * Returns shoulder/hip pitch+roll and elbow/knee bend angles.
 */
export function solveTwoBoneIK(
  target: Vec3,
  upperLen = 0.34,
  lowerLen = 0.32,
  isLeg = false
): { upper: BonePose; lower: BonePose } {
  const dx = target.x;
  const dy = target.y;
  const dz = target.z;
  const dist = clamp(Math.sqrt(dx * dx + dy * dy + dz * dz), 0.08, upperLen + lowerLen - 0.01);

  const cosElbow = clamp(
    (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen),
    -1,
    1
  );
  const elbowAngle = Math.PI - Math.acos(cosElbow);

  const cosAlpha = clamp(
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist),
    -1,
    1
  );
  const alpha = Math.acos(cosAlpha);

  const pitchBase = Math.atan2(dz, -dy);
  const rollBase = Math.atan2(dx, Math.sqrt(dy * dy + dz * dz));

  if (isLeg) {
    return {
      upper: { x: clamp(-pitchBase - alpha, -2.1, 1.4), y: 0, z: clamp(rollBase, -0.9, 0.9) },
      lower: { x: clamp(elbowAngle, 0, 2.45), y: 0, z: 0 },
    };
  }
  return {
    upper: { x: clamp(-pitchBase - alpha, -2.8, 1.2), y: 0, z: clamp(rollBase, -2.4, 2.4) },
    lower: { x: clamp(-elbowAngle, -2.4, 0), y: 0, z: 0 },
  };
}

export function blendPoses(base: SkeletonPose, overlay: SkeletonPose, weight: number): SkeletonPose {
  const w = clamp(weight, 0, 1);
  if (w <= 0.001) return { ...base };
  const out: SkeletonPose = { ...base };
  for (const bone of ALL_BONES) {
    const a = base[bone] ?? zeroBone();
    const b = overlay[bone];
    if (!b) continue;
    out[bone] = {
      x: lerp(a.x, b.x, w),
      y: lerp(a.y, b.y, w),
      z: lerp(a.z, b.z, w),
    };
  }
  return out;
}

export function blendFaces(base: FacialControls, overlay: Partial<FacialControls>, weight: number): FacialControls {
  const w = clamp(weight, 0, 1);
  const out = { ...base };
  (Object.keys(overlay) as Array<keyof FacialControls>).forEach((k) => {
    const v = overlay[k];
    if (typeof v === 'number') {
      out[k] = lerp(base[k], v, w);
    }
  });
  return out;
}

export function retargetPose(pose: SkeletonPose, mapping: RetargetMapping): SkeletonPose {
  const out: SkeletonPose = {};
  const scale = clamp(mapping.proportionScale, 0.4, 1.8);
  for (const [srcBone, raw] of Object.entries(pose)) {
    if (!raw) continue;
    const dst = (mapping.boneMap[srcBone] ?? srcBone) as BoneName;
    if (ALL_BONES.includes(dst)) {
      out[dst] = {
        x: raw.x * (dst === 'hips' ? mapping.rootMotionScale : scale),
        y: raw.y * scale,
        z: raw.z * scale,
      };
    }
  }
  return out;
}

function sampleKeyframes<T>(
  keyframes: TimelineKeyframe[],
  frame: number,
  getter: (kf: TimelineKeyframe) => T | undefined,
  interpolator: (a: T, b: T, t: number) => T
): T | null {
  const valid = keyframes
    .map((kf) => ({ kf, val: getter(kf) }))
    .filter((x): x is { kf: TimelineKeyframe; val: T } => x.val !== undefined)
    .sort((a, b) => a.kf.frame - b.kf.frame);

  if (valid.length === 0) return null;
  if (frame <= valid[0].kf.frame) return valid[0].val;
  if (frame >= valid[valid.length - 1].kf.frame) return valid[valid.length - 1].val;

  for (let i = 0; i < valid.length - 1; i++) {
    const a = valid[i];
    const b = valid[i + 1];
    if (frame >= a.kf.frame && frame <= b.kf.frame) {
      if (a.kf.interpolation === 'step') return a.val;
      const span = Math.max(1, b.kf.frame - a.kf.frame);
      const rawT = (frame - a.kf.frame) / span;
      const t = a.kf.interpolation === 'smooth' ? smoothstep(rawT) : rawT;
      return interpolator(a.val, b.val, t);
    }
  }
  return valid[0].val;
}

export interface EvaluatedCharacter {
  id: string;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  pose: SkeletonPose;
  hipYOffset: number;
  face: FacialControls;
  activeMotionLabel: string | null;
}

export function evaluateCharacterAtFrame(
  project: StudioProject,
  character: CharacterState,
  frame: number,
  liveScrub = false
): EvaluatedCharacter {
  const fps = Math.max(1, project.fps);
  const charTracks: AnimationTrack[] = project.tracks.filter(
    (t) => t.targetId === character.id && !t.muted
  );

  let position = { ...character.position };
  let rotation = { ...character.rotation };
  let scale = { ...character.scale };
  let pose: SkeletonPose = { ...character.pose };
  let hipYOffset = 0;
  let face: FacialControls = { ...NEUTRAL_FACE, ...character.face };
  let activeMotionLabel: string | null = null;

  for (const track of charTracks) {
    const kPos = sampleKeyframes(track.keyframes, frame, (k) => k.value.position, lerpVec3);
    if (kPos) position = kPos;

    const kRot = sampleKeyframes(track.keyframes, frame, (k) => k.value.rotation, lerpVec3);
    if (kRot) rotation = kRot;

    const kScale = sampleKeyframes(track.keyframes, frame, (k) => k.value.scale, lerpVec3);
    if (kScale) scale = kScale;

    const kPose = sampleKeyframes(
      track.keyframes,
      frame,
      (k) => k.value.pose,
      (a, b, t) => blendPoses(a, b, t)
    );
    if (kPose) pose = blendPoses(pose, kPose, 1);

    const kFace = sampleKeyframes(
      track.keyframes,
      frame,
      (k) => k.value.face,
      (a, b, t) => blendFaces({ ...NEUTRAL_FACE, ...a }, b, t)
    );
    if (kFace) face = blendFaces(face, kFace, 1);

    // Apply layered motion clips
    for (const clip of track.clips) {
      if (frame < clip.startFrame || frame > clip.startFrame + clip.durationFrames) continue;
      const preset = getMotionPreset(clip.presetId);
      if (!preset) continue;
      const elapsedFrames = frame - clip.startFrame;
      const cycleFrames = Math.max(8, preset.durationFrames / Math.max(0.2, clip.speed));
      const localFrames = clip.loop ? elapsedFrames % cycleFrames : Math.min(elapsedFrames, cycleFrames);
      const localTimeSec = localFrames / fps;

      let weight = clip.weight * clip.intensity;
      if (clip.blendIn > 0 && elapsedFrames < clip.blendIn) {
        weight *= smoothstep(elapsedFrames / clip.blendIn);
      }
      const rem = clip.startFrame + clip.durationFrames - frame;
      if (clip.blendOut > 0 && rem < clip.blendOut) {
        weight *= smoothstep(rem / clip.blendOut);
      }

      const evaluated = evaluateMotionPose(preset, localTimeSec);
      pose = blendPoses(pose, evaluated.pose, clamp(weight, 0, 1));
      hipYOffset = lerp(hipYOffset, evaluated.hipYOffset, clamp(weight, 0, 1));
      activeMotionLabel = preset.name;
    }
  }

  // Fallback to character's active preset if no clip was active at this frame
  if (!activeMotionLabel && character.activeMotionId) {
    const preset = getMotionPreset(character.activeMotionId);
    if (preset) {
      const localTimeSec = (frame % Math.max(12, preset.durationFrames)) / fps;
      const evaluated = evaluateMotionPose(preset, localTimeSec);
      pose = blendPoses(evaluated.pose, character.pose, Object.keys(character.pose).length > 0 ? 0.65 : 0);
      hipYOffset = evaluated.hipYOffset;
      activeMotionLabel = preset.name;
    }
  }

  // Apply IK overrides when enabled
  if (character.ikEnabled) {
    const lh = solveTwoBoneIK(
      {
        x: character.ikTargets.leftHand.x + 0.24,
        y: character.ikTargets.leftHand.y - 1.32,
        z: character.ikTargets.leftHand.z,
      },
      0.34,
      0.32,
      false
    );
    const rh = solveTwoBoneIK(
      {
        x: character.ikTargets.rightHand.x - 0.24,
        y: character.ikTargets.rightHand.y - 1.32,
        z: character.ikTargets.rightHand.z,
      },
      0.34,
      0.32,
      false
    );
    pose.leftShoulder = lh.upper;
    pose.leftElbow = lh.lower;
    pose.rightShoulder = rh.upper;
    pose.rightElbow = rh.lower;
  }

  // Natural subtle eye blink cycle if not explicitly closed
  if (liveScrub || frame >= 0) {
    const blinkCycle = (frame + (character.id.charCodeAt(character.id.length - 1) * 19)) % 96;
    if (blinkCycle >= 91 && blinkCycle <= 94) {
      face.blink = Math.max(face.blink, blinkCycle === 92 || blinkCycle === 93 ? 1 : 0.45);
    }
  }

  // Layer automatic lip-sync visemes from dialogue audio clips
  for (const clip of project.audioClips) {
    if (clip.category !== 'dialogue') continue;
    if (clip.characterId && clip.characterId !== character.id) continue;
    const visDelta = sampleVisemeFaceDelta(clip.visemes, frame);
    if (visDelta) {
      face = {
        ...face,
        jawOpen: Math.max(face.jawOpen, visDelta.jawOpen ?? 0),
        mouthWidth: clamp(face.mouthWidth + (visDelta.mouthWidth ?? 0) * 0.65, -1, 1),
        upperLip: clamp(face.upperLip + (visDelta.upperLip ?? 0) * 0.7, -1, 1),
        lowerLip: clamp(face.lowerLip + (visDelta.lowerLip ?? 0) * 0.7, -1, 1),
      };
    }
  }

  return {
    id: character.id,
    position,
    rotation,
    scale,
    pose,
    hipYOffset,
    face,
    activeMotionLabel,
  };
}

export function evaluateCameraAtFrame(project: StudioProject, frame: number) {
  const camTrack = project.tracks.find((t) => t.kind === 'camera' && !t.muted);
  if (!camTrack || camTrack.keyframes.length === 0) return null;
  return sampleKeyframes(
    camTrack.keyframes,
    frame,
    (k) => k.value.camera,
    (a, b, t) => ({
      position: lerpVec3(a.position, b.position, t),
      target: lerpVec3(a.target, b.target, t),
      fov: lerp(a.fov, b.fov, t),
      focalLength: lerp(a.focalLength, b.focalLength, t),
      shake: lerp(a.shake, b.shake, t),
      dof: lerp(a.dof, b.dof, t),
    })
  );
}

export function findMatchingMotionPreset(query: string | undefined): MotionPreset | undefined {
  if (!query) return undefined;
  const q = query.toLowerCase().trim();
  return (
    MOTION_PRESETS.find((m) => m.id === q || m.name.toLowerCase() === q) ??
    MOTION_PRESETS.find((m) => m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
  );
}

export function findMatchingExpressionPreset(query: string | undefined) {
  if (!query) return undefined;
  const q = query.toLowerCase().trim();
  return (
    EXPRESSION_PRESETS.find((e) => e.id === q || e.name.toLowerCase() === q) ??
    EXPRESSION_PRESETS.find((e) => e.name.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
  );
}
