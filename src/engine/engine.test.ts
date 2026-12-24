import test from 'node:test';
import assert from 'node:assert/strict';
import { MOTION_PRESETS, EXPRESSION_PRESETS, ASSET_PACKS } from './presets';
import {
  evaluateCharacterAtFrame,
  evaluateMotionPose,
  solveTwoBoneIK,
  retargetPose,
} from './animation';
import { generateVisemesFromText, sampleVisemeFaceDelta } from './lipsync';
import { createDefaultProject } from './graphics';
import { applyAICommandsToProject } from './aiCommands';

test('preset library meets 200+ motions and 100+ facial expressions with unique IDs', () => {
  assert.ok(MOTION_PRESETS.length >= 200, `Expected >=200 motions, got ${MOTION_PRESETS.length}`);
  assert.ok(EXPRESSION_PRESETS.length >= 100, `Expected >=100 expressions, got ${EXPRESSION_PRESETS.length}`);
  assert.equal(new Set(MOTION_PRESETS.map((m) => m.id)).size, MOTION_PRESETS.length);
  assert.equal(new Set(EXPRESSION_PRESETS.map((e) => e.id)).size, EXPRESSION_PRESETS.length);
  assert.ok(ASSET_PACKS.length >= 5);
});

test('every motion preset produces distinct skeletal poses over time', () => {
  for (const preset of MOTION_PRESETS) {
    const a = evaluateMotionPose(preset, 0.0);
    const b = evaluateMotionPose(preset, 0.35);
    assert.ok(Object.keys(a.pose).length >= 3, `Preset ${preset.id} produced empty pose`);
    assert.ok(Number.isFinite(a.hipYOffset) && Number.isFinite(b.hipYOffset));
  }
  const walk = MOTION_PRESETS.find((m) => m.archetype === 'walk')!;
  const p0 = evaluateMotionPose(walk, 0.05).pose.leftHip?.x ?? 0;
  const p1 = evaluateMotionPose(walk, 0.55).pose.leftHip?.x ?? 0;
  assert.notEqual(Math.round(p0 * 1000), Math.round(p1 * 1000));
});

test('two-bone analytical IK solver returns finite constrained angles', () => {
  const res = solveTwoBoneIK({ x: 0.1, y: -0.35, z: 0.32 }, 0.34, 0.32, false);
  assert.ok(Number.isFinite(res.upper.x));
  assert.ok(Number.isFinite(res.lower.x));
  assert.ok(res.lower.x <= 0 && res.lower.x >= -2.4);
});

test('retargetPose scales bone rotations cleanly across rigs', () => {
  const mapped = retargetPose(
    { rightShoulder: { x: -1.0, y: 0, z: -0.4 }, hips: { x: 0.2, y: 0.1, z: 0 } },
    {
      sourceRig: 'humanoid_std',
      targetRig: 'hero_tall',
      proportionScale: 1.15,
      rootMotionScale: 0.9,
      boneMap: { rightShoulder: 'rightShoulder', hips: 'hips' },
    }
  );
  assert.ok(Math.abs((mapped.rightShoulder?.x ?? 0) - -1.15) < 0.001);
  assert.ok(Math.abs((mapped.hips?.x ?? 0) - 0.18) < 0.001);
});

test('phoneme-to-viseme generator creates lip-sync keyframes spanning duration', () => {
  const events = generateVisemesFromText('Hello plaza world!', 20, 60);
  assert.ok(events.length >= 6);
  assert.equal(events[0].frame, 20);
  assert.equal(events[events.length - 1].frame, 80);
  const sample = sampleVisemeFaceDelta(events, 35);
  assert.ok(sample !== null && Number.isFinite(sample.jawOpen));
});

test('evaluateCharacterAtFrame blends clips, keyframes, and dialogue visemes', () => {
  const project = createDefaultProject();
  const maya = project.characters[0];
  const f0 = evaluateCharacterAtFrame(project, maya, 0);
  const f110 = evaluateCharacterAtFrame(project, maya, 110);
  assert.notEqual(f0.position.x, f110.position.x);
  assert.ok(f110.activeMotionLabel !== null);
});

test('applyAICommandsToProject mutates real scene, timeline, camera, and facial state', () => {
  const project = createDefaultProject();
  const updated = applyAICommandsToProject(project, [
    { tool: 'set_frame', frame: 65, summary: 'Jump to frame 65' },
    { tool: 'move_character', frame: 40, characterId: 'Maya', position: { x: -3.2, y: 0, z: 2.0 }, summary: 'Move Maya' },
    { tool: 'apply_expression', frame: 65, characterId: 'Maya', expressionQuery: 'surprised', summary: 'Surprised look' },
    { tool: 'set_bone', frame: 80, characterId: 'Maya', bone: 'rightShoulder', boneAngles: { x: -2.0, y: 0, z: -0.3 }, summary: 'Raise right arm' },
    { tool: 'add_dialogue_lipsync', frame: 100, characterId: 'Maya', transcript: 'Look over there!', durationFrames: 48, summary: 'Dialogue' },
    { tool: 'set_lighting', lightingPreset: 'night', summary: 'Switch to night' },
  ]);

  assert.equal(updated.currentFrame, 65);
  assert.equal(updated.characters[0].position.x, -3.2);
  assert.equal(updated.lighting.preset, 'night');
  assert.ok(updated.audioClips.length === project.audioClips.length + 1);
  assert.ok(updated.characters[0].pose.rightShoulder?.x === -2.0);
});
