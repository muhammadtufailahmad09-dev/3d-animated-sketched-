import { AIActionCommand, AnimationTrack, StudioProject } from '../types/studio';
import { findMatchingExpressionPreset, findMatchingMotionPreset } from './animation';
import { LIGHTING_PRESETS } from './graphics';
import { generateVisemesFromText } from './lipsync';
import { NEUTRAL_FACE } from './presets';

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function ensureCharacterTrack(
  tracks: AnimationTrack[],
  characterId: string,
  characterName: string,
  kind: 'body' | 'expression'
): AnimationTrack[] {
  const existing = tracks.find((t) => t.targetId === characterId && t.kind === kind);
  if (existing) return tracks;
  return [
    ...tracks,
    {
      id: makeId('trk'),
      targetId: characterId,
      targetName: characterName,
      kind,
      label: `${characterName} · ${kind === 'body' ? 'Body' : 'Face'}`,
      muted: false,
      locked: false,
      keyframes: [],
      clips: [],
    },
  ];
}

function resolveCharacter(project: StudioProject, ref: string | undefined) {
  if (!ref) return project.characters[0];
  const low = ref.toLowerCase();
  return (
    project.characters.find((c) => c.id === ref || c.name.toLowerCase() === low) ??
    project.characters.find((c) => c.name.toLowerCase().includes(low)) ??
    (low.includes('a') ? project.characters[0] : low.includes('b') ? project.characters[1] : project.characters[0])
  );
}

/**
 * Deterministically executes structured AI Director / Agent commands against
 * the real StudioProject state. Never uses fake UI animations.
 */
export function applyAICommandsToProject(
  project: StudioProject,
  commands: AIActionCommand[]
): StudioProject {
  let next: StudioProject = structuredClone(project);
  next.updatedAt = new Date().toISOString();

  for (const cmd of commands) {
    const frame = Math.max(0, Math.min(next.totalFrames, Math.round(cmd.frame ?? next.currentFrame)));

    switch (cmd.tool) {
      case 'set_frame': {
        next.currentFrame = frame;
        break;
      }
      case 'set_fps': {
        if (cmd.fps) next.fps = cmd.fps;
        break;
      }
      case 'set_scene_title': {
        if (cmd.name) next.sceneName = cmd.name;
        break;
      }
      case 'add_character': {
        const name = cmd.name || `Actor ${next.characters.length + 1}`;
        const id = `char_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString().slice(-3)}`;
        next.characters.push({
          id,
          name,
          rigType: 'humanoid_std',
          position: cmd.position ?? { x: (next.characters.length % 2 === 0 ? -2 : 2) * 0.9, y: 0, z: 0.5 },
          rotation: cmd.rotation ?? { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          appearance: {
            skinColor: '#c99371',
            hairColor: '#292226',
            hairStyle: 'short',
            shirtColor: cmd.color ?? '#4b7a9e',
            pantsColor: '#222831',
            shoesColor: '#e2e5ea',
            eyeColor: '#2f4858',
            outfitStyle: 'casual',
            accessory: 'none',
            heightScale: 1,
            buildScale: 1,
            headScale: 1,
            lod: 'high',
          },
          pose: {},
          face: { ...NEUTRAL_FACE },
          ikTargets: {
            leftHand: { x: -0.45, y: 1.05, z: 0.25 },
            rightHand: { x: 0.45, y: 1.05, z: 0.25 },
            leftFoot: { x: -0.14, y: 0, z: 0 },
            rightFoot: { x: 0.14, y: 0, z: 0 },
          },
          ikEnabled: false,
          activeMotionId: 'idle_idle_breath',
          activeExpressionId: null,
          visible: true,
        });
        next.tracks = ensureCharacterTrack(next.tracks, id, name, 'body');
        break;
      }
      case 'move_character': {
        const ch = resolveCharacter(next, cmd.characterId);
        if (ch && cmd.position) {
          ch.position = { ...cmd.position };
          next.tracks = ensureCharacterTrack(next.tracks, ch.id, ch.name, 'body');
          const trk = next.tracks.find((t) => t.targetId === ch.id && t.kind === 'body')!;
          trk.keyframes.push({
            id: makeId('kf'),
            frame,
            interpolation: 'smooth',
            value: { position: { ...cmd.position } },
          });
          trk.keyframes.sort((a, b) => a.frame - b.frame);
        }
        break;
      }
      case 'rotate_character': {
        const ch = resolveCharacter(next, cmd.characterId);
        if (ch && cmd.rotation) {
          ch.rotation = { ...cmd.rotation };
          next.tracks = ensureCharacterTrack(next.tracks, ch.id, ch.name, 'body');
          const trk = next.tracks.find((t) => t.targetId === ch.id && t.kind === 'body')!;
          trk.keyframes.push({
            id: makeId('kf'),
            frame,
            interpolation: 'smooth',
            value: { rotation: { ...cmd.rotation } },
          });
          trk.keyframes.sort((a, b) => a.frame - b.frame);
        }
        break;
      }
      case 'apply_motion': {
        const ch = resolveCharacter(next, cmd.characterId);
        const preset = findMatchingMotionPreset(cmd.presetId || cmd.motionQuery);
        if (ch && preset) {
          ch.activeMotionId = preset.id;
          next.tracks = ensureCharacterTrack(next.tracks, ch.id, ch.name, 'body');
          const trk = next.tracks.find((t) => t.targetId === ch.id && t.kind === 'body')!;
          trk.clips.push({
            id: makeId('clip'),
            presetId: preset.id,
            label: preset.name,
            startFrame: frame,
            durationFrames: cmd.durationFrames ?? Math.max(48, preset.durationFrames * 2),
            speed: preset.defaultSpeed,
            intensity: preset.defaultIntensity,
            loop: preset.loop,
            blendIn: 6,
            blendOut: 6,
            weight: 1,
          });
        }
        break;
      }
      case 'apply_expression': {
        const ch = resolveCharacter(next, cmd.characterId);
        const expr = findMatchingExpressionPreset(cmd.presetId || cmd.expressionQuery);
        if (ch && expr) {
          ch.activeExpressionId = expr.id;
          ch.face = { ...expr.face };
          next.tracks = ensureCharacterTrack(next.tracks, ch.id, ch.name, 'expression');
          const trk = next.tracks.find((t) => t.targetId === ch.id && t.kind === 'expression')!;
          trk.keyframes.push({
            id: makeId('kf'),
            frame,
            interpolation: 'smooth',
            value: { expressionId: expr.id, face: { ...expr.face } },
          });
          trk.keyframes.sort((a, b) => a.frame - b.frame);
        }
        break;
      }
      case 'set_facial': {
        const ch = resolveCharacter(next, cmd.characterId);
        if (ch && cmd.face) {
          ch.face = { ...ch.face, ...cmd.face };
          next.tracks = ensureCharacterTrack(next.tracks, ch.id, ch.name, 'expression');
          const trk = next.tracks.find((t) => t.targetId === ch.id && t.kind === 'expression')!;
          trk.keyframes.push({
            id: makeId('kf'),
            frame,
            interpolation: 'smooth',
            value: { face: { ...ch.face } },
          });
          trk.keyframes.sort((a, b) => a.frame - b.frame);
        }
        break;
      }
      case 'set_bone': {
        const ch = resolveCharacter(next, cmd.characterId);
        if (ch && cmd.bone && cmd.boneAngles) {
          ch.pose = { ...ch.pose, [cmd.bone]: { ...cmd.boneAngles } };
          next.tracks = ensureCharacterTrack(next.tracks, ch.id, ch.name, 'body');
          const trk = next.tracks.find((t) => t.targetId === ch.id && t.kind === 'body')!;
          trk.keyframes.push({
            id: makeId('kf'),
            frame,
            interpolation: 'smooth',
            value: { pose: { [cmd.bone]: { ...cmd.boneAngles } } },
          });
          trk.keyframes.sort((a, b) => a.frame - b.frame);
        }
        break;
      }
      case 'set_ik': {
        const ch = resolveCharacter(next, cmd.characterId);
        if (ch && cmd.position) {
          ch.ikEnabled = true;
          ch.ikTargets.rightHand = { ...cmd.position };
        }
        break;
      }
      case 'add_keyframe': {
        const ch = resolveCharacter(next, cmd.characterId);
        if (ch) {
          next.tracks = ensureCharacterTrack(next.tracks, ch.id, ch.name, 'body');
          const trk = next.tracks.find((t) => t.targetId === ch.id && t.kind === 'body')!;
          trk.keyframes.push({
            id: makeId('kf'),
            frame,
            interpolation: 'smooth',
            value: {
              position: cmd.position ? { ...cmd.position } : { ...ch.position },
              rotation: cmd.rotation ? { ...cmd.rotation } : { ...ch.rotation },
              pose: { ...ch.pose },
            },
          });
          trk.keyframes.sort((a, b) => a.frame - b.frame);
        }
        break;
      }
      case 'set_camera': {
        const pos = cmd.position ?? next.camera.position;
        const tgt = cmd.target ?? next.camera.target;
        const fov = cmd.fov ?? next.camera.fov;
        next.camera.position = { ...pos };
        next.camera.target = { ...tgt };
        next.camera.fov = fov;
        let camTrack = next.tracks.find((t) => t.kind === 'camera');
        if (!camTrack) {
          camTrack = {
            id: makeId('trk_cam'),
            targetId: 'camera',
            targetName: 'Main Camera',
            kind: 'camera',
            label: 'Camera · Shots',
            muted: false,
            locked: false,
            keyframes: [],
            clips: [],
          };
          next.tracks.push(camTrack);
        }
        camTrack.keyframes.push({
          id: makeId('kf_cam'),
          frame,
          interpolation: 'smooth',
          value: {
            camera: {
              position: { ...pos },
              target: { ...tgt },
              fov,
              focalLength: next.camera.focalLength,
              shake: next.camera.shake,
              dof: next.camera.dof,
            },
          },
        });
        camTrack.keyframes.sort((a, b) => a.frame - b.frame);
        break;
      }
      case 'set_lighting': {
        if (cmd.lightingPreset && LIGHTING_PRESETS[cmd.lightingPreset]) {
          const p = LIGHTING_PRESETS[cmd.lightingPreset];
          next.lighting.preset = cmd.lightingPreset;
          next.lighting.timeOfDay = cmd.timeOfDay ?? p.timeOfDay;
          next.lighting.directionalIntensity = p.keyIntensity;
          next.lighting.ambientIntensity = p.hemiIntensity;
        } else if (typeof cmd.timeOfDay === 'number') {
          next.lighting.timeOfDay = cmd.timeOfDay;
        }
        break;
      }
      case 'add_object': {
        if (cmd.objectType) {
          next.objects.push({
            id: makeId('obj'),
            name: cmd.name || cmd.objectType.replace(/_/g, ' '),
            type: cmd.objectType,
            position: cmd.position ?? { x: 0, y: 0, z: 3.5 },
            rotation: cmd.rotation ?? { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            color: cmd.color ?? '#c8cfd6',
            accentColor: '#e59a47',
            visible: true,
          });
        }
        break;
      }
      case 'add_dialogue_lipsync': {
        const ch = resolveCharacter(next, cmd.characterId);
        const text = (cmd.transcript || 'Hello everyone, welcome to the plaza.').trim();
        const dur = cmd.durationFrames ?? Math.max(36, Math.min(120, Math.round(text.length * 2.2)));
        next.audioClips.push({
          id: makeId('aud'),
          name: `${ch?.name ?? 'Actor'} Line`,
          category: 'dialogue',
          startFrame: frame,
          durationFrames: dur,
          volume: 0.9,
          trimStart: 0,
          characterId: ch?.id,
          transcript: text,
          visemes: generateVisemesFromText(text, frame, dur),
          toneFreq: ch?.id === 'char_maya' ? 270 : 175,
        });
        break;
      }
    }
  }

  return next;
}
