import {
  AnimationTrack,
  CharacterState,
  CityLocation,
  GraphicsProfile,
  GraphicsSettings,
  LightingPreset,
  LightingSettings,
  SceneObject,
  StudioProject,
} from '../types/studio';
import { DEFAULT_POSE_PRESETS, NEUTRAL_FACE } from './presets';
import { generateVisemesFromText } from './lipsync';

export const GRAPHICS_PROFILES: Record<Exclude<GraphicsProfile, 'custom'>, GraphicsSettings> = {
  ultra_low: {
    profile: 'ultra_low',
    resolutionScale: 0.6,
    textureQuality: 'low',
    shadowQuality: 'off',
    antiAliasing: false,
    drawDistance: 90,
    ambientEffects: false,
    lightingQuality: 'baked',
    reflectionQuality: 'off',
    particleDensity: 0,
    previewFps: 15,
    batterySaver: true,
    environmentQuality: 'compact',
    thermalGuard: true,
    memoryGuard: true,
  },
  low: {
    profile: 'low',
    resolutionScale: 0.75,
    textureQuality: 'low',
    shadowQuality: 'low',
    antiAliasing: false,
    drawDistance: 120,
    ambientEffects: false,
    lightingQuality: 'baked',
    reflectionQuality: 'low',
    particleDensity: 0.25,
    previewFps: 24,
    batterySaver: true,
    environmentQuality: 'compact',
    thermalGuard: true,
    memoryGuard: true,
  },
  balanced: {
    profile: 'balanced',
    resolutionScale: 1.0,
    textureQuality: 'medium',
    shadowQuality: 'medium',
    antiAliasing: true,
    drawDistance: 165,
    ambientEffects: true,
    lightingQuality: 'standard',
    reflectionQuality: 'low',
    particleDensity: 0.6,
    previewFps: 30,
    batterySaver: false,
    environmentQuality: 'standard',
    thermalGuard: true,
    memoryGuard: true,
  },
  high: {
    profile: 'high',
    resolutionScale: 1.25,
    textureQuality: 'high',
    shadowQuality: 'high',
    antiAliasing: true,
    drawDistance: 240,
    ambientEffects: true,
    lightingQuality: 'enhanced',
    reflectionQuality: 'high',
    particleDensity: 1.0,
    previewFps: 60,
    batterySaver: false,
    environmentQuality: 'detailed',
    thermalGuard: true,
    memoryGuard: true,
  },
};

export interface DeviceCapabilityReport {
  memoryGb: number;
  cpuCores: number;
  gpuLabel: string;
  webgl2: boolean;
  isSoftwareGl: boolean;
  recommendedProfile: Exclude<GraphicsProfile, 'custom'>;
  estimatedStorageMb: number;
}

export function detectDeviceCapabilities(): DeviceCapabilityReport {
  if (typeof window === 'undefined') {
    return {
      memoryGb: 4,
      cpuCores: 4,
      gpuLabel: 'Headless',
      webgl2: true,
      isSoftwareGl: true,
      recommendedProfile: 'balanced',
      estimatedStorageMb: 4096,
    };
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const memoryGb = nav.deviceMemory ?? 6;
  const cpuCores = navigator.hardwareConcurrency ?? 4;
  let gpuLabel = 'Mobile GPU';
  let webgl2 = false;
  let isSoftwareGl = false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    webgl2 = Boolean(gl);
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      gpuLabel = String(gl.getParameter(param)).slice(0, 48);
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuLabel);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    gpuLabel = 'Standard WebGL';
  }

  let recommendedProfile: Exclude<GraphicsProfile, 'custom'> = 'balanced';
  if (isSoftwareGl || memoryGb <= 2 || cpuCores <= 2) {
    recommendedProfile = 'low';
  } else if (memoryGb >= 8 && cpuCores >= 8) {
    recommendedProfile = 'high';
  } else if (memoryGb <= 4) {
    recommendedProfile = 'balanced';
  }

  return {
    memoryGb,
    cpuCores,
    gpuLabel,
    webgl2,
    isSoftwareGl,
    recommendedProfile,
    estimatedStorageMb: 2048,
  };
}

export const LIGHTING_PRESETS: Record<
  LightingPreset,
  {
    label: string;
    skyTop: string;
    horizon: string;
    fog: string;
    keyColor: string;
    keyIntensity: number;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    timeOfDay: number;
  }
> = {
  day: {
    label: 'Daylight',
    skyTop: '#4a7ab5',
    horizon: '#c2d8ee',
    fog: '#b8cfe6',
    keyColor: '#fff2d6',
    keyIntensity: 1.45,
    hemiSky: '#8cb7e3',
    hemiGround: '#4a4338',
    hemiIntensity: 0.55,
    timeOfDay: 11.5,
  },
  golden: {
    label: 'Golden Hour',
    skyTop: '#2e4e82',
    horizon: '#e6a870',
    fog: '#d9a473',
    keyColor: '#ffbf70',
    keyIntensity: 1.65,
    hemiSky: '#8f92bf',
    hemiGround: '#4a3527',
    hemiIntensity: 0.48,
    timeOfDay: 17.2,
  },
  sunset: {
    label: 'Sunset',
    skyTop: '#1d2247',
    horizon: '#c96953',
    fog: '#9c5c55',
    keyColor: '#ff7c4d',
    keyIntensity: 1.5,
    hemiSky: '#5d5991',
    hemiGround: '#322224',
    hemiIntensity: 0.42,
    timeOfDay: 19.2,
  },
  night: {
    label: 'Night City',
    skyTop: '#080d1a',
    horizon: '#18243d',
    fog: '#141f36',
    keyColor: '#8fb8ff',
    keyIntensity: 0.85,
    hemiSky: '#293b5e',
    hemiGround: '#141821',
    hemiIntensity: 0.45,
    timeOfDay: 22.0,
  },
  studio: {
    label: 'Clean Studio',
    skyTop: '#1c212b',
    horizon: '#2d3440',
    fog: '#262d38',
    keyColor: '#fff4e4',
    keyIntensity: 1.6,
    hemiSky: '#8fa4bf',
    hemiGround: '#2f343c',
    hemiIntensity: 0.52,
    timeOfDay: 13.0,
  },
};

export function createStarterCharacters(): CharacterState[] {
  return [
    {
      id: 'char_maya',
      name: 'Maya',
      rigType: 'humanoid_std',
      position: { x: -1.6, y: 0, z: 1.2 },
      rotation: { x: 0, y: 0.35, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      appearance: {
        skinColor: '#d9a482',
        hairColor: '#2a1f1d',
        hairStyle: 'ponytail',
        shirtColor: '#d96b38',
        pantsColor: '#263449',
        shoesColor: '#e9ecef',
        eyeColor: '#2b5876',
        outfitStyle: 'jacket',
        accessory: 'headphones',
        heightScale: 1.0,
        buildScale: 0.96,
        headScale: 1.02,
        lod: 'high',
      },
      pose: {},
      face: { ...NEUTRAL_FACE, smile: 0.35, browLeft: 0.1, browRight: 0.1 },
      ikTargets: {
        leftHand: { x: -0.45, y: 1.05, z: 0.25 },
        rightHand: { x: 0.45, y: 1.05, z: 0.25 },
        leftFoot: { x: -0.14, y: 0, z: 0 },
        rightFoot: { x: 0.14, y: 0, z: 0 },
      },
      ikEnabled: false,
      activeMotionId: 'talk_casual_chat',
      activeExpressionId: 'expr_happy_warm_smile',
      visible: true,
    },
    {
      id: 'char_leo',
      name: 'Leo',
      rigType: 'hero_tall',
      position: { x: 1.65, y: 0, z: 0.85 },
      rotation: { x: 0, y: -0.45, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      appearance: {
        skinColor: '#b97e5d',
        hairColor: '#1d1c22',
        hairStyle: 'spiky',
        shirtColor: '#367588',
        pantsColor: '#1f232c',
        shoesColor: '#c95e3a',
        eyeColor: '#3b4a2f',
        outfitStyle: 'hoodie',
        accessory: 'glasses',
        heightScale: 1.05,
        buildScale: 1.04,
        headScale: 0.98,
        lod: 'high',
      },
      pose: {},
      face: { ...NEUTRAL_FACE, smile: 0.22, browLeft: 0.15, browRight: -0.05 },
      ikTargets: {
        leftHand: { x: -0.48, y: 1.08, z: 0.2 },
        rightHand: { x: 0.48, y: 1.08, z: 0.2 },
        leftFoot: { x: -0.15, y: 0, z: 0 },
        rightFoot: { x: 0.15, y: 0, z: 0 },
      },
      ikEnabled: false,
      activeMotionId: 'wave_friendly_wave',
      activeExpressionId: 'expr_curious_intrigued',
      visible: true,
    },
  ];
}

export function createStarterLocations(): CityLocation[] {
  return [
    {
      id: 'loc_plaza',
      name: 'Central Plaza',
      position: { x: 0, y: 0, z: 1 },
      cameraPos: { x: 0.4, y: 2.9, z: 8.6 },
      cameraTarget: { x: 0, y: 1.35, z: 0.6 },
    },
    {
      id: 'loc_cafe',
      name: 'Amber Cafe',
      position: { x: -9.5, y: 0, z: -6 },
      cameraPos: { x: -2.2, y: 2.7, z: 3.4 },
      cameraTarget: { x: -7.8, y: 1.5, z: -5.2 },
    },
    {
      id: 'loc_park',
      name: 'Fountain Park',
      position: { x: 8, y: 0, z: -5 },
      cameraPos: { x: 1.5, y: 3.8, z: 6.2 },
      cameraTarget: { x: 7.2, y: 1.1, z: -5.2 },
    },
    {
      id: 'loc_avenue',
      name: 'Market Avenue',
      position: { x: 0, y: 0, z: 10 },
      cameraPos: { x: -12, y: 4.5, z: 15.5 },
      cameraTarget: { x: 0, y: 1.6, z: 6 },
    },
    {
      id: 'loc_skyline',
      name: 'Skyline Establishing',
      position: { x: 0, y: 0, z: 0 },
      cameraPos: { x: 16.5, y: 12.5, z: 22.0 },
      cameraTarget: { x: 0, y: 2.2, z: -4 },
    },
  ];
}

export function createStarterObjects(): SceneObject[] {
  return [
    {
      id: 'obj_fountain',
      name: 'Plaza Fountain',
      type: 'fountain',
      position: { x: 0, y: 0, z: -3.2 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#798490',
      accentColor: '#257c96',
      visible: true,
      locationTag: 'Central Plaza',
    },
    {
      id: 'obj_cafe',
      name: 'Corner Cafe',
      type: 'cafe',
      position: { x: -10.5, y: 0, z: -8.2 },
      rotation: { x: 0, y: 0.2, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#e6d8c5',
      accentColor: '#c95c38',
      visible: true,
      locationTag: 'Amber Cafe',
    },
    {
      id: 'obj_shop_east',
      name: 'Bistro & Books',
      type: 'shop',
      position: { x: 11.2, y: 0, z: -8.5 },
      rotation: { x: 0, y: -0.15, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#d8cfc4',
      accentColor: '#3f7673',
      visible: true,
      locationTag: 'Fountain Park',
    },
    {
      id: 'obj_tower_mid',
      name: 'Meridian Tower',
      type: 'building_tower',
      position: { x: -2.5, y: 0, z: -18.5 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1.15, y: 1.25, z: 1.1 },
      color: '#c8cfd6',
      accentColor: '#e59a47',
      visible: true,
    },
    {
      id: 'obj_tower_right',
      name: 'Northgate Residence',
      type: 'building_tower',
      position: { x: 9.8, y: 0, z: -19.2 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1.0, y: 0.95, z: 1.0 },
      color: '#d7cab9',
      accentColor: '#4c7596',
      visible: true,
    },
    {
      id: 'obj_house_west',
      name: 'Terrace House',
      type: 'house',
      position: { x: -16.5, y: 0, z: -13.5 },
      rotation: { x: 0, y: 0.4, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#e5dacd',
      accentColor: '#b35942',
      visible: true,
    },
    {
      id: 'obj_bench_l',
      name: 'Plaza Bench West',
      type: 'bench',
      position: { x: -4.2, y: 0, z: -1.4 },
      rotation: { x: 0, y: 0.45, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#8a5d3b',
      accentColor: '#363b42',
      visible: true,
    },
    {
      id: 'obj_bench_r',
      name: 'Plaza Bench East',
      type: 'bench',
      position: { x: 4.3, y: 0, z: -1.6 },
      rotation: { x: 0, y: -0.45, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#8a5d3b',
      accentColor: '#363b42',
      visible: true,
    },
    {
      id: 'obj_cat',
      name: 'Plaza Cat',
      type: 'cat',
      position: { x: 0.2, y: 0, z: 2.3 },
      rotation: { x: 0, y: -0.6, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#d98c4a',
      accentColor: '#f5efe6',
      visible: true,
    },
    {
      id: 'obj_tree_1',
      name: 'Oak Tree West',
      type: 'tree',
      position: { x: -6.2, y: 0, z: -2.4 },
      rotation: { x: 0, y: 0.6, z: 0 },
      scale: { x: 1.05, y: 1.08, z: 1.05 },
      color: '#4e7e46',
      accentColor: '#6d4c33',
      visible: true,
    },
    {
      id: 'obj_tree_2',
      name: 'Oak Tree East',
      type: 'tree',
      position: { x: 6.4, y: 0, z: -2.1 },
      rotation: { x: 0, y: 1.9, z: 0 },
      scale: { x: 0.96, y: 1.0, z: 0.96 },
      color: '#5a8a4b',
      accentColor: '#6b4a31',
      visible: true,
    },
    {
      id: 'obj_lamp_1',
      name: 'Streetlamp West',
      type: 'streetlight',
      position: { x: -5.2, y: 0, z: 4.5 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#2e343d',
      accentColor: '#ffda91',
      visible: true,
    },
    {
      id: 'obj_lamp_2',
      name: 'Streetlamp East',
      type: 'streetlight',
      position: { x: 5.2, y: 0, z: 4.5 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#2e343d',
      accentColor: '#ffda91',
      visible: true,
    },
    {
      id: 'obj_car_1',
      name: 'City Sedan',
      type: 'car',
      position: { x: -9.0, y: 0, z: 8.6 },
      rotation: { x: 0, y: Math.PI / 2, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#c8523d',
      accentColor: '#eef2f6',
      visible: true,
    },
    {
      id: 'obj_car_2',
      name: 'Compact Hatch',
      type: 'car',
      position: { x: 8.5, y: 0, z: 11.6 },
      rotation: { x: 0, y: -Math.PI / 2, z: 0 },
      scale: { x: 0.94, y: 0.95, z: 0.94 },
      color: '#467494',
      accentColor: '#eef2f6',
      visible: true,
    },
  ];
}

export function createStarterTracks(): AnimationTrack[] {
  return [
    {
      id: 'trk_maya_body',
      targetId: 'char_maya',
      targetName: 'Maya',
      kind: 'body',
      label: 'Maya · Body',
      muted: false,
      locked: false,
      keyframes: [
        {
          id: 'kf_m_0',
          frame: 0,
          interpolation: 'smooth',
          value: { position: { x: -1.6, y: 0, z: 1.2 }, rotation: { x: 0, y: 0.35, z: 0 } },
        },
        {
          id: 'kf_m_120',
          frame: 120,
          interpolation: 'smooth',
          value: { position: { x: -0.7, y: 0, z: 0.6 }, rotation: { x: 0, y: 0.6, z: 0 } },
        },
        {
          id: 'kf_m_240',
          frame: 240,
          interpolation: 'smooth',
          value: { position: { x: -1.6, y: 0, z: 1.2 }, rotation: { x: 0, y: 0.35, z: 0 } },
        },
      ],
      clips: [
        {
          id: 'clip_m_walk',
          presetId: 'walk_casual_walk',
          label: 'Casual Walk',
          startFrame: 0,
          durationFrames: 90,
          speed: 1,
          intensity: 0.9,
          loop: true,
          blendIn: 6,
          blendOut: 8,
          weight: 1,
        },
        {
          id: 'clip_m_talk',
          presetId: 'talk_casual_chat',
          label: 'Casual Chat',
          startFrame: 84,
          durationFrames: 156,
          speed: 1,
          intensity: 0.95,
          loop: true,
          blendIn: 10,
          blendOut: 8,
          weight: 1,
        },
      ],
    },
    {
      id: 'trk_maya_face',
      targetId: 'char_maya',
      targetName: 'Maya',
      kind: 'expression',
      label: 'Maya · Face',
      muted: false,
      locked: false,
      keyframes: [
        {
          id: 'kf_mf_0',
          frame: 0,
          interpolation: 'smooth',
          value: { expressionId: 'expr_happy_warm_smile', face: { smile: 0.45, browLeft: 0.14, browRight: 0.14 } },
        },
        {
          id: 'kf_mf_96',
          frame: 96,
          interpolation: 'smooth',
          value: { expressionId: 'expr_surprised_pleasant_surprise', face: { smile: 0.3, browLeft: 0.65, browRight: 0.65, jawOpen: 0.28 } },
        },
        {
          id: 'kf_mf_168',
          frame: 168,
          interpolation: 'smooth',
          value: { expressionId: 'expr_happy_bright_joy', face: { smile: 0.85, cheek: 0.65, browLeft: 0.24, browRight: 0.24 } },
        },
      ],
      clips: [],
    },
    {
      id: 'trk_leo_body',
      targetId: 'char_leo',
      targetName: 'Leo',
      kind: 'body',
      label: 'Leo · Body',
      muted: false,
      locked: false,
      keyframes: [
        {
          id: 'kf_l_0',
          frame: 0,
          interpolation: 'smooth',
          value: { position: { x: 1.65, y: 0, z: 0.85 }, rotation: { x: 0, y: -0.45, z: 0 } },
        },
        {
          id: 'kf_l_120',
          frame: 120,
          interpolation: 'smooth',
          value: { position: { x: 1.15, y: 0, z: 0.7 }, rotation: { x: 0, y: -0.65, z: 0 } },
        },
      ],
      clips: [
        {
          id: 'clip_l_wave',
          presetId: 'wave_friendly_wave',
          label: 'Friendly Wave',
          startFrame: 0,
          durationFrames: 96,
          speed: 1,
          intensity: 1,
          loop: true,
          blendIn: 6,
          blendOut: 10,
          weight: 1,
        },
        {
          id: 'clip_l_talk',
          presetId: 'talk_explain_idea',
          label: 'Explain Idea',
          startFrame: 92,
          durationFrames: 148,
          speed: 1,
          intensity: 0.9,
          loop: true,
          blendIn: 10,
          blendOut: 8,
          weight: 1,
        },
      ],
    },
    {
      id: 'trk_cam',
      targetId: 'camera',
      targetName: 'Main Camera',
      kind: 'camera',
      label: 'Camera · Shots',
      muted: false,
      locked: false,
      keyframes: [
        {
          id: 'kf_c_0',
          frame: 0,
          interpolation: 'smooth',
          value: {
            camera: { position: { x: 0.4, y: 2.9, z: 8.6 }, target: { x: 0, y: 1.35, z: 0.6 }, fov: 45, focalLength: 35, shake: 0, dof: 0.15 },
          },
        },
        {
          id: 'kf_c_150',
          frame: 150,
          interpolation: 'smooth',
          value: {
            camera: { position: { x: -2.4, y: 2.4, z: 6.4 }, target: { x: 0.1, y: 1.4, z: 0.8 }, fov: 40, focalLength: 42, shake: 0, dof: 0.25 },
          },
        },
      ],
      clips: [],
    },
  ];
}

export function createDefaultProject(): StudioProject {
  const defaultLighting: LightingSettings = {
    preset: 'golden',
    timeOfDay: 17.5,
    directionalIntensity: 2.55,
    ambientIntensity: 0.9,
    pointLightEnabled: true,
    spotLightEnabled: false,
    bakedMode: true,
    shadowEnabled: true,
  };

  const sampleDialogue = 'Hey Leo! Look at the plaza lights turning golden!';
  return {
    id: 'proj_starter_plaza',
    version: '1.0',
    name: 'Golden Plaza Dialogue',
    sceneName: 'Scene 01 · Central Plaza',
    updatedAt: new Date().toISOString(),
    fps: 24,
    totalFrames: 240,
    currentFrame: 0,
    loop: true,
    playbackSpeed: 1,
    characters: createStarterCharacters(),
    objects: createStarterObjects(),
    locations: createStarterLocations(),
    tracks: createStarterTracks(),
    audioClips: [
      {
        id: 'aud_maya_1',
        name: 'Maya Greeting',
        category: 'dialogue',
        startFrame: 90,
        durationFrames: 96,
        volume: 0.85,
        trimStart: 0,
        characterId: 'char_maya',
        transcript: sampleDialogue,
        visemes: generateVisemesFromText(sampleDialogue, 90, 96),
        toneFreq: 260,
      },
      {
        id: 'aud_plaza_bed',
        name: 'Plaza Atmosphere',
        category: 'music',
        startFrame: 0,
        durationFrames: 240,
        volume: 0.3,
        trimStart: 0,
        visemes: [],
        toneFreq: 196,
      },
    ],
    camera: {
      mode: 'orbit',
      activeShotId: 'loc_plaza',
      position: { x: 0.4, y: 2.9, z: 8.6 },
      target: { x: 0, y: 1.35, z: 0.6 },
      fov: 45,
      focalLength: 35,
      dof: 0.15,
      shake: 0,
      followTargetId: 'char_maya',
    },
    lighting: defaultLighting,
    graphics: { ...GRAPHICS_PROFILES.balanced },
    posePresets: [...DEFAULT_POSE_PRESETS],
    exportHistory: [],
  };
}
