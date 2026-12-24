export type FpsOption = 12 | 24 | 25 | 30 | 48 | 50 | 60;
export type PreviewFpsOption = 15 | 24 | 30 | 45 | 60;
export type GraphicsProfile = 'ultra_low' | 'low' | 'balanced' | 'high' | 'custom';
export type EnvironmentQuality = 'compact' | 'standard' | 'detailed';
export type CameraMode = 'free' | 'follow' | 'tracking' | 'orbit' | 'static';
export type LightingPreset = 'day' | 'golden' | 'sunset' | 'night' | 'studio';
export type RigMode = 'fk' | 'ik';
export type AgentMode = 'suggestion' | 'approval' | 'semi_autonomous' | 'full_automation';
export type HairStyle = 'short' | 'bob' | 'spiky' | 'bun' | 'ponytail' | 'afro' | 'cap' | 'bald';
export type OutfitStyle = 'casual' | 'jacket' | 'suit' | 'hoodie' | 'sport' | 'dress';
export type AccessoryStyle = 'none' | 'glasses' | 'headphones' | 'backpack' | 'hat';
export type CharacterLod = 'low' | 'medium' | 'high';
export type PropType = 'building_tower' | 'shop' | 'cafe' | 'house' | 'tree' | 'streetlight' | 'bench' | 'car' | 'fountain' | 'box' | 'cat';
export type TrackKind =
  | 'position'
  | 'rotation'
  | 'scale'
  | 'body'
  | 'arms'
  | 'hands'
  | 'fingers'
  | 'legs'
  | 'head'
  | 'eyes'
  | 'expression'
  | 'lipsync'
  | 'camera'
  | 'object'
  | 'audio'
  | 'fx';

export type BoneName =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'leftElbow'
  | 'leftHand'
  | 'leftFingers'
  | 'rightShoulder'
  | 'rightElbow'
  | 'rightHand'
  | 'rightFingers'
  | 'leftHip'
  | 'leftKnee'
  | 'leftFoot'
  | 'rightHip'
  | 'rightKnee'
  | 'rightFoot';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BonePose {
  x: number;
  y: number;
  z: number;
}

export type SkeletonPose = Partial<Record<BoneName, BonePose>>;

export interface FacialControls {
  browLeft: number; // -1 to 1
  browRight: number; // -1 to 1
  eyeX: number; // -1 to 1
  eyeY: number; // -1 to 1
  blink: number; // 0 to 1
  eyelid: number; // -1 to 1 (wide to drooping)
  pupilDir: number; // -1 to 1
  jawOpen: number; // 0 to 1
  mouthWidth: number; // -1 to 1
  upperLip: number; // -1 to 1
  lowerLip: number; // -1 to 1
  smile: number; // 0 to 1
  frown: number; // 0 to 1
  cheek: number; // 0 to 1
}

export interface CharacterAppearance {
  skinColor: string;
  hairColor: string;
  hairStyle: HairStyle;
  shirtColor: string;
  pantsColor: string;
  shoesColor: string;
  eyeColor: string;
  outfitStyle: OutfitStyle;
  accessory: AccessoryStyle;
  heightScale: number;
  buildScale: number;
  headScale: number;
  lod: CharacterLod;
}

export interface CharacterState {
  id: string;
  name: string;
  rigType: 'humanoid_std' | 'stylized_compact' | 'hero_tall';
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  appearance: CharacterAppearance;
  pose: SkeletonPose;
  face: FacialControls;
  ikTargets: {
    leftHand: Vec3;
    rightHand: Vec3;
    leftFoot: Vec3;
    rightFoot: Vec3;
  };
  ikEnabled: boolean;
  activeMotionId: string | null;
  activeExpressionId: string | null;
  visible: boolean;
}

export interface SceneObject {
  id: string;
  name: string;
  type: PropType;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  color: string;
  accentColor: string;
  visible: boolean;
  locationTag?: string;
}

export interface CityLocation {
  id: string;
  name: string;
  position: Vec3;
  cameraPos: Vec3;
  cameraTarget: Vec3;
}

export interface CameraKeyframe {
  frame: number;
  position: Vec3;
  target: Vec3;
  fov: number;
  focalLength: number;
  shake: number;
  dof: number;
  transition: 'linear' | 'smooth' | 'cut';
}

export interface KeyframeValue {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  pose?: SkeletonPose;
  face?: Partial<FacialControls>;
  camera?: { position: Vec3; target: Vec3; fov: number; focalLength: number; shake: number; dof: number };
  motionId?: string;
  expressionId?: string;
  note?: string;
}

export interface TimelineKeyframe {
  id: string;
  frame: number;
  interpolation: 'linear' | 'smooth' | 'step';
  value: KeyframeValue;
}

export interface MotionClip {
  id: string;
  presetId: string;
  label: string;
  startFrame: number;
  durationFrames: number;
  speed: number;
  intensity: number;
  loop: boolean;
  blendIn: number;
  blendOut: number;
  weight: number;
}

export interface AnimationTrack {
  id: string;
  targetId: string; // character id, object id, 'camera', 'audio', 'fx'
  targetName: string;
  kind: TrackKind;
  label: string;
  muted: boolean;
  locked: boolean;
  keyframes: TimelineKeyframe[];
  clips: MotionClip[];
}

export interface VisemeEvent {
  frame: number;
  viseme: 'REST' | 'AA' | 'EE' | 'OO' | 'FV' | 'MBP' | 'LS';
  intensity: number;
}

export interface AudioClip {
  id: string;
  name: string;
  category: 'dialogue' | 'music' | 'sfx';
  startFrame: number;
  durationFrames: number;
  volume: number;
  trimStart: number;
  characterId?: string;
  transcript?: string;
  visemes: VisemeEvent[];
  audioDataUrl?: string;
  toneFreq?: number;
}

export interface MotionPreset {
  id: string;
  name: string;
  category: string;
  durationFrames: number;
  defaultSpeed: number;
  defaultIntensity: number;
  loop: boolean;
  packId: string;
  archetype:
    | 'idle'
    | 'walk'
    | 'run'
    | 'jump'
    | 'dance'
    | 'sit'
    | 'fall'
    | 'turn'
    | 'stretch'
    | 'wave'
    | 'point'
    | 'clap'
    | 'handshake'
    | 'hug'
    | 'fight'
    | 'play'
    | 'talk'
    | 'laugh'
    | 'cry'
    | 'greet'
    | 'pickup'
    | 'throw'
    | 'door_open'
    | 'door_close'
    | 'stairs'
    | 'vehicle'
    | 'social';
  variantIndex: number;
  armBias: number;
  legBias: number;
  torsoBias: number;
  headBias: number;
  speedBias: number;
}

export interface ExpressionPreset {
  id: string;
  name: string;
  category: string;
  packId: string;
  face: FacialControls;
}

export interface GraphicsSettings {
  profile: GraphicsProfile;
  resolutionScale: number; // 0.5 - 1.5
  textureQuality: 'low' | 'medium' | 'high';
  shadowQuality: 'off' | 'low' | 'medium' | 'high';
  antiAliasing: boolean;
  drawDistance: number;
  ambientEffects: boolean;
  lightingQuality: 'baked' | 'standard' | 'enhanced';
  reflectionQuality: 'off' | 'low' | 'high';
  particleDensity: number; // 0 - 1
  previewFps: PreviewFpsOption;
  batterySaver: boolean;
  environmentQuality: EnvironmentQuality;
  thermalGuard: boolean;
  memoryGuard: boolean;
}

export interface LightingSettings {
  preset: LightingPreset;
  timeOfDay: number; // 0 to 24
  directionalIntensity: number;
  ambientIntensity: number;
  pointLightEnabled: boolean;
  spotLightEnabled: boolean;
  bakedMode: boolean;
  shadowEnabled: boolean;
}

export interface CameraSettings {
  mode: CameraMode;
  activeShotId: string;
  position: Vec3;
  target: Vec3;
  fov: number;
  focalLength: number; // mm
  dof: number; // 0 - 1
  shake: number; // 0 - 1
  followTargetId: string | null;
}

export interface AssetPack {
  id: string;
  name: string;
  category: 'city' | 'characters' | 'animations' | 'expressions' | 'audio';
  sizeMb: number;
  itemCount: number;
  installed: boolean;
  builtIn: boolean;
  description: string;
}

export interface PosePreset {
  id: string;
  name: string;
  pose: SkeletonPose;
}

export interface RetargetMapping {
  sourceRig: string;
  targetRig: string;
  proportionScale: number;
  rootMotionScale: number;
  boneMap: Record<string, string>;
}

export interface AIActionCommand {
  tool:
    | 'set_frame'
    | 'add_character'
    | 'move_character'
    | 'rotate_character'
    | 'apply_motion'
    | 'apply_expression'
    | 'set_facial'
    | 'set_bone'
    | 'set_ik'
    | 'add_keyframe'
    | 'set_camera'
    | 'set_lighting'
    | 'add_object'
    | 'add_dialogue_lipsync'
    | 'set_fps'
    | 'set_scene_title';
  frame?: number;
  characterId?: string;
  name?: string;
  presetId?: string;
  motionQuery?: string;
  expressionQuery?: string;
  position?: Vec3;
  rotation?: Vec3;
  target?: Vec3;
  fov?: number;
  lightingPreset?: LightingPreset;
  timeOfDay?: number;
  bone?: BoneName;
  boneAngles?: BonePose;
  face?: Partial<FacialControls>;
  objectType?: PropType;
  color?: string;
  transcript?: string;
  durationFrames?: number;
  fps?: FpsOption;
  summary: string;
}

export interface AIExecutionLog {
  id: string;
  timestamp: string;
  mode: AgentMode;
  prompt: string;
  status: 'pending_approval' | 'applied' | 'undone' | 'error';
  summary: string;
  plan?: {
    scenes: string[];
    shots: string[];
  };
  commands: AIActionCommand[];
  error?: string;
}

export interface ExportHistoryItem {
  id: string;
  timestamp: string;
  filename: string;
  format: 'webm' | 'mp4' | 'png_seq' | 'jpeg_seq';
  resolution: string;
  fps: number;
  frames: number;
  sizeKb: number;
  backend: 'local' | 'cloud';
}

export interface ProjectVersion {
  id: string;
  timestamp: string;
  label: string;
  snapshot: string;
}

export interface StudioProject {
  id: string;
  version: string;
  name: string;
  sceneName: string;
  updatedAt: string;
  fps: FpsOption;
  totalFrames: number;
  currentFrame: number;
  loop: boolean;
  playbackSpeed: number;
  characters: CharacterState[];
  objects: SceneObject[];
  locations: CityLocation[];
  tracks: AnimationTrack[];
  audioClips: AudioClip[];
  camera: CameraSettings;
  lighting: LightingSettings;
  graphics: GraphicsSettings;
  posePresets: PosePreset[];
  exportHistory: ExportHistoryItem[];
  savedNote?: string;
}

export type PanelTab =
  | 'scene'
  | 'cast'
  | 'motion'
  | 'face'
  | 'rig'
  | 'audio'
  | 'camera'
  | 'ai'
  | 'export'
  | 'settings';
