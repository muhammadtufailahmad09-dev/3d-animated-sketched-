import {
  AssetPack,
  ExpressionPreset,
  FacialControls,
  MotionPreset,
  PosePreset,
} from '../types/studio';

export const NEUTRAL_FACE: FacialControls = {
  browLeft: 0,
  browRight: 0,
  eyeX: 0,
  eyeY: 0,
  blink: 0,
  eyelid: 0,
  pupilDir: 0,
  jawOpen: 0,
  mouthWidth: 0,
  upperLip: 0,
  lowerLip: 0,
  smile: 0.08,
  frown: 0,
  cheek: 0,
};

export const ASSET_PACKS: AssetPack[] = [
  {
    id: 'core_city',
    name: 'Starter Plaza City',
    category: 'city',
    sizeMb: 6.4,
    itemCount: 18,
    installed: true,
    builtIn: true,
    description: 'Compact modular city plaza with cafe, shops, park, trees, streetlights, fountain, and moving vehicles.',
  },
  {
    id: 'core_cast',
    name: 'Starter Character Kit',
    category: 'characters',
    sizeMb: 3.2,
    itemCount: 4,
    installed: true,
    builtIn: true,
    description: 'Humanoid rigged starter cast with LOD meshes, morphable faces, hairstyles, outfits, and accessories.',
  },
  {
    id: 'core_motion',
    name: 'Essential Motion Pack',
    category: 'animations',
    sizeMb: 2.1,
    itemCount: 120,
    installed: true,
    builtIn: true,
    description: 'Compressed procedural locomotion, idle, gestures, talking, and everyday action sequences.',
  },
  {
    id: 'pack_action_social',
    name: 'Action & Social Pack',
    category: 'animations',
    sizeMb: 1.8,
    itemCount: 96,
    installed: true,
    builtIn: false,
    description: 'Dance styles, combat choreography, hugging, handshakes, vehicle interactions, and stairs.',
  },
  {
    id: 'pack_expressions',
    name: 'Cinema Expression Pack',
    category: 'expressions',
    sizeMb: 0.9,
    itemCount: 112,
    installed: true,
    builtIn: true,
    description: '112 facial expression blends spanning 16 emotional categories with full morph-channel curves.',
  },
  {
    id: 'pack_harbor_ext',
    name: 'Harbor & Rooftop Set',
    category: 'city',
    sizeMb: 12.6,
    itemCount: 24,
    installed: false,
    builtIn: false,
    description: 'Optional waterfront piers, rooftop helipad props, food carts, and neon signage blocks.',
  },
  {
    id: 'pack_sfx_studio',
    name: 'Ambient City Audio',
    category: 'audio',
    sizeMb: 4.5,
    itemCount: 16,
    installed: false,
    builtIn: false,
    description: 'Lightweight synthesized cafe chatter, street ambiance, footsteps, and transition stings.',
  },
];

interface MotionCategorySeed {
  category: string;
  archetype: MotionPreset['archetype'];
  packId: string;
  loop: boolean;
  durationFrames: number;
  variants: string[];
}

const MOTION_CATEGORY_SEEDS: MotionCategorySeed[] = [
  {
    category: 'Walking',
    archetype: 'walk',
    packId: 'core_motion',
    loop: true,
    durationFrames: 32,
    variants: ['Casual Walk', 'Brisk Stride', 'Stroll', 'Confident Walk', 'Sneak Walk', 'Heavy Walk', 'Backward Walk', 'Side Step'],
  },
  {
    category: 'Running',
    archetype: 'run',
    packId: 'core_motion',
    loop: true,
    durationFrames: 20,
    variants: ['Jog', 'Sprint', 'Fast Dash', 'Marathon Pace', 'Panic Run', 'Zigzag Run', 'Hurdle Run', 'Start Run'],
  },
  {
    category: 'Jumping',
    archetype: 'jump',
    packId: 'core_motion',
    loop: false,
    durationFrames: 28,
    variants: ['Hop', 'High Jump', 'Long Jump', 'Double Jump', 'Star Jump', 'Joy Leap', 'Backward Jump', 'Landing Roll'],
  },
  {
    category: 'Dancing',
    archetype: 'dance',
    packId: 'pack_action_social',
    loop: true,
    durationFrames: 48,
    variants: ['Pop Groove', 'Hip Hop Bounce', 'Salsa Step', 'Disco Point', 'Robot Dance', 'Sway Rhythm', 'Victory Shuffle', 'Spin Groove'],
  },
  {
    category: 'Sitting',
    archetype: 'sit',
    packId: 'core_motion',
    loop: true,
    durationFrames: 60,
    variants: ['Sit Relaxed', 'Sit Forward', 'Sit Cross-Leg', 'Sit Typing', 'Sit Cafe Sip', 'Sit Thinking', 'Sit Down', 'Stand From Sit'],
  },
  {
    category: 'Standing',
    archetype: 'idle',
    packId: 'core_motion',
    loop: true,
    durationFrames: 72,
    variants: ['Idle Breath', 'Alert Guard', 'Relaxed Shift', 'Arms Crossed', 'Hands on Hips', 'Hands Behind', 'Look Around', 'Hero Stance'],
  },
  {
    category: 'Falling',
    archetype: 'fall',
    packId: 'pack_action_social',
    loop: false,
    durationFrames: 36,
    variants: ['Trip Forward', 'Slip Back', 'Stumble Left', 'Stumble Right', 'Knockback', 'Dizzy Drop', 'Collapse Slow', 'Catch Balance'],
  },
  {
    category: 'Turning',
    archetype: 'turn',
    packId: 'core_motion',
    loop: false,
    durationFrames: 24,
    variants: ['Turn Left 90', 'Turn Right 90', 'Turn Back 180', 'Quick Pivot', 'Head Glances', 'Dramatic Turn', 'Spin 360', 'Peek Corner'],
  },
  {
    category: 'Stretching',
    archetype: 'stretch',
    packId: 'core_motion',
    loop: false,
    durationFrames: 54,
    variants: ['Morning Reach', 'Shoulder Roll', 'Neck Stretch', 'Back Arch', 'Torso Twist', 'Touch Toes', 'Arm Shake', 'Yawn Stretch'],
  },
  {
    category: 'Waving',
    archetype: 'wave',
    packId: 'core_motion',
    loop: true,
    durationFrames: 36,
    variants: ['Friendly Wave', 'Big Wave', 'Two-Hand Wave', 'Shy Wave', 'Dismissive Wave', 'High Wave', 'Royal Wave', 'Goodbye Wave'],
  },
  {
    category: 'Pointing',
    archetype: 'point',
    packId: 'core_motion',
    loop: false,
    durationFrames: 30,
    variants: ['Point Forward', 'Point Skyward', 'Point Ground', 'Point Left', 'Point Right', 'Accuse Point', 'Guide Gesture', 'Double Point'],
  },
  {
    category: 'Clapping',
    archetype: 'clap',
    packId: 'core_motion',
    loop: true,
    durationFrames: 24,
    variants: ['Polite Clap', 'Fast Applause', 'Slow Clap', 'Overhead Clap', 'Cheer Clap', 'Beat Clap', 'Single Clap', 'Excited Clap'],
  },
  {
    category: 'Handshaking',
    archetype: 'handshake',
    packId: 'pack_action_social',
    loop: false,
    durationFrames: 42,
    variants: ['Firm Shake', 'Warm Shake', 'Two-Hand Shake', 'High Five', 'Fist Bump', 'Salute Meet', 'Quick Shake', 'Business Shake'],
  },
  {
    category: 'Hugging',
    archetype: 'hug',
    packId: 'pack_action_social',
    loop: false,
    durationFrames: 52,
    variants: ['Warm Hug', 'Quick Hug', 'Group Reach', 'Comfort Hold', 'Self Hug', 'Victory Hug', 'Side Hug', 'Reunion Hug'],
  },
  {
    category: 'Fighting',
    archetype: 'fight',
    packId: 'pack_action_social',
    loop: false,
    durationFrames: 28,
    variants: ['Jab Punch', 'Cross Hook', 'Uppercut', 'High Block', 'Front Kick', 'Round Kick', 'Dodge Duck', 'Guard Stance'],
  },
  {
    category: 'Playing',
    archetype: 'play',
    packId: 'pack_action_social',
    loop: true,
    durationFrames: 40,
    variants: ['Soccer Kick', 'Basketball Dribble', 'Air Guitar', 'Skate Balance', 'Jump Rope', 'Juggle Mime', 'Catch Ready', 'Victory Pump'],
  },
  {
    category: 'Talking',
    archetype: 'talk',
    packId: 'core_motion',
    loop: true,
    durationFrames: 64,
    variants: ['Casual Chat', 'Explain Idea', 'Urgent Talk', 'Calm Story', 'Debate Hands', 'Phone Call', 'Whisper Lean', 'Stage Speech'],
  },
  {
    category: 'Laughing',
    archetype: 'laugh',
    packId: 'core_motion',
    loop: true,
    durationFrames: 40,
    variants: ['Chuckle', 'Hearty Laugh', 'Belly Laugh', 'Nervous Giggle', 'Point Laugh', 'Lean Back Laugh', 'Silent Laugh', 'Clap Laugh'],
  },
  {
    category: 'Crying',
    archetype: 'cry',
    packId: 'core_motion',
    loop: true,
    durationFrames: 56,
    variants: ['Sniffle', 'Wipe Tears', 'Cover Face', 'Sob Shake', 'Head Down Cry', 'Dramatic Weep', 'Comfort Needed', 'Quiet Sigh'],
  },
  {
    category: 'Greeting',
    archetype: 'greet',
    packId: 'core_motion',
    loop: false,
    durationFrames: 38,
    variants: ['Polite Bow', 'Head Nod', 'Namaste', 'Tip Hat', 'Open Arms', 'Military Salute', 'Wave Hello', 'Warm Welcome'],
  },
  {
    category: 'Picking Up',
    archetype: 'pickup',
    packId: 'core_motion',
    loop: false,
    durationFrames: 40,
    variants: ['Bend Pickup', 'Squat Lift', 'Table Grab', 'Reach High', 'Two-Hand Lift', 'Gentle Pick', 'Quick Snatch', 'Inspect Item'],
  },
  {
    category: 'Throwing',
    archetype: 'throw',
    packId: 'core_motion',
    loop: false,
    durationFrames: 30,
    variants: ['Overhand Throw', 'Underhand Toss', 'Two-Hand Push', 'Side Sling', 'Paper Toss', 'Sky Lob', 'Quick Pass', 'Power Throw'],
  },
  {
    category: 'Opening Doors',
    archetype: 'door_open',
    packId: 'pack_action_social',
    loop: false,
    durationFrames: 38,
    variants: ['Push Door', 'Pull Door', 'Slide Open', 'Double Open', 'Kick Open', 'Peek Open', 'Hold Open', 'Unlock Turn'],
  },
  {
    category: 'Closing Doors',
    archetype: 'door_close',
    packId: 'pack_action_social',
    loop: false,
    durationFrames: 36,
    variants: ['Gentle Close', 'Slam Close', 'Back Push Close', 'Slide Shut', 'Lock Click', 'Two-Hand Shut', 'Quick Close', 'Latch Check'],
  },
  {
    category: 'Climbing Stairs',
    archetype: 'stairs',
    packId: 'pack_action_social',
    loop: true,
    durationFrames: 34,
    variants: ['Climb Steady', 'Run Up Stairs', 'Slow Step Up', 'Step Down', 'Double Step', 'Rail Hold Climb', 'Tired Climb', 'Hop Down'],
  },
  {
    category: 'Vehicle',
    archetype: 'vehicle',
    packId: 'pack_action_social',
    loop: true,
    durationFrames: 48,
    variants: ['Steer Drive', 'Check Mirror', 'Enter Car', 'Exit Car', 'Shift Gear', 'Wave From Car', 'Bike Pedal', 'Brake Brace'],
  },
  {
    category: 'Social',
    archetype: 'social',
    packId: 'pack_action_social',
    loop: true,
    durationFrames: 52,
    variants: ['Take Selfie', 'Check Watch', 'Text Phone', 'Shrug Doubt', 'Facepalm', 'Thumbs Up', 'Cross Finger', 'Listen Nod'],
  },
];

// Build 216 real, distinct parameterized motion presets (27 categories x 8 variants)
export const MOTION_PRESETS: MotionPreset[] = MOTION_CATEGORY_SEEDS.flatMap((seed) =>
  seed.variants.map((name, idx) => {
    const slug = `${seed.archetype}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    const spread = (idx - 3.5) / 3.5; // -1..1
    return {
      id: slug,
      name,
      category: seed.category,
      durationFrames: Math.max(16, Math.round(seed.durationFrames * (0.85 + (idx % 4) * 0.12))),
      defaultSpeed: Number((0.9 + (idx % 3) * 0.1).toFixed(2)),
      defaultIntensity: Number((0.85 + (idx % 4) * 0.1).toFixed(2)),
      loop: seed.loop,
      packId: seed.packId,
      archetype: seed.archetype,
      variantIndex: idx,
      armBias: Number((spread * 0.55).toFixed(2)),
      legBias: Number((((idx % 5) - 2) * 0.25).toFixed(2)),
      torsoBias: Number((((idx % 3) - 1) * 0.28).toFixed(2)),
      headBias: Number((Math.sin(idx * 1.3) * 0.35).toFixed(2)),
      speedBias: Number((0.8 + (idx % 4) * 0.18).toFixed(2)),
    };
  })
);

export const MOTION_CATEGORIES = ['All', ...MOTION_CATEGORY_SEEDS.map((s) => s.category)];

interface ExpressionSeed {
  category: string;
  base: Partial<FacialControls>;
  names: string[];
}

const EXPRESSION_SEEDS: ExpressionSeed[] = [
  {
    category: 'Happy',
    base: { smile: 0.78, cheek: 0.6, browLeft: 0.22, browRight: 0.22, mouthWidth: 0.35 },
    names: ['Warm Smile', 'Bright Joy', 'Beaming Grin', 'Soft Content', 'Excited Smile', 'Proud Smile', 'Sweet Smirk'],
  },
  {
    category: 'Sad',
    base: { frown: 0.75, browLeft: -0.45, browRight: -0.45, eyelid: 0.32, mouthWidth: -0.25, smile: 0 },
    names: ['Gentle Sad', 'Heartbroken', 'Melancholy', 'Disappointed', 'Lonely Sigh', 'Downturned', 'Blue Mood'],
  },
  {
    category: 'Angry',
    base: { browLeft: -0.85, browRight: -0.85, frown: 0.72, eyelid: -0.2, jawOpen: 0.18, upperLip: 0.35, smile: 0 },
    names: ['Stern Glare', 'Furious Shout', 'Annoyed Scowl', 'Cold Rage', 'Frustrated', 'Gritted Teeth', 'Bitter Frown'],
  },
  {
    category: 'Surprised',
    base: { browLeft: 0.9, browRight: 0.9, eyelid: -0.7, jawOpen: 0.58, mouthWidth: -0.22, smile: 0 },
    names: ['Wide Shock', 'Gasped Awe', 'Sudden Startle', 'Speechless', 'Pleasant Surprise', 'Jaw Drop', 'Double Take'],
  },
  {
    category: 'Confused',
    base: { browLeft: 0.65, browRight: -0.48, eyeX: 0.25, frown: 0.28, jawOpen: 0.12, mouthWidth: -0.18, smile: 0 },
    names: ['Puzzled Brow', 'Tilted Doubt', 'Lost Thought', 'Wait What', 'Mixed Signal', 'Squint Doubt', 'Huh Look'],
  },
  {
    category: 'Curious',
    base: { browLeft: 0.45, browRight: 0.15, eyeX: 0.3, eyeY: 0.15, eyelid: -0.22, smile: 0.28, mouthWidth: 0.08 },
    names: ['Intrigued', 'Lean Curious', 'Wonder Gaze', 'Investigate', 'Spark Interest', 'Side Glance', 'Keen Focus'],
  },
  {
    category: 'Fearful',
    base: { browLeft: 0.72, browRight: 0.72, eyelid: -0.75, jawOpen: 0.45, frown: 0.55, mouthWidth: 0.28, smile: 0 },
    names: ['Scared Wide', 'Terrified', 'Anxious Stare', 'Tremble Fear', 'Recoil Dread', 'Panic Gasp', 'Spooked'],
  },
  {
    category: 'Nervous',
    base: { browLeft: 0.42, browRight: 0.25, eyeX: -0.4, mouthWidth: -0.3, frown: 0.32, lowerLip: 0.25, smile: 0.1 },
    names: ['Awkward Grin', 'Jittery Look', 'Shy Glance', 'Sweat Worry', 'Hesitant Lip', 'Tense Wait', 'Uneasy Smile'],
  },
  {
    category: 'Embarrassed',
    base: { cheek: 0.85, eyeY: -0.35, browLeft: 0.28, browRight: -0.15, smile: 0.42, mouthWidth: -0.2, blink: 0.22 },
    names: ['Shy Blush', 'Caught Out', 'Sheepish', 'Bashful Hide', 'Flustered', 'Oops Smile', 'Modest Grin'],
  },
  {
    category: 'Sleepy',
    base: { eyelid: 0.68, blink: 0.45, jawOpen: 0.15, browLeft: -0.15, browRight: -0.15, smile: 0.05 },
    names: ['Drowsy Blink', 'Half Asleep', 'Big Yawn', 'Heavy Lids', 'Tired Nod', 'Daydream', 'Doze Off'],
  },
  {
    category: 'Bored',
    base: { eyelid: 0.48, eyeY: -0.18, frown: 0.22, browLeft: -0.2, browRight: -0.2, mouthWidth: -0.12, smile: 0 },
    names: ['Unimpressed', 'Flat Stare', 'Eye Roll', 'Blank Wait', 'Sigh Bore', 'Restless', 'Deadpan'],
  },
  {
    category: 'Confident',
    base: { smile: 0.55, browLeft: 0.12, browRight: -0.18, eyelid: -0.12, cheek: 0.32, mouthWidth: 0.22 },
    names: ['Bold Smirk', 'Calm Leader', 'Determined', 'Heroic Gaze', 'Ready Pose', 'Sharp Focus', 'Assured'],
  },
  {
    category: 'Laughing',
    base: { smile: 1.0, cheek: 0.92, jawOpen: 0.68, blink: 0.52, browLeft: 0.35, browRight: 0.35, mouthWidth: 0.65 },
    names: ['Full Laugh', 'Crack Up', 'Joyful Roar', 'Giggle Fit', 'Wink Laugh', 'Chuckle Open', 'Tears of Joy'],
  },
  {
    category: 'Crying',
    base: { frown: 0.92, browLeft: -0.62, browRight: -0.62, blink: 0.62, jawOpen: 0.42, cheek: 0.35, smile: 0 },
    names: ['Open Sob', 'Tight Weep', 'Bitter Cry', 'Sniff Tear', 'Quiet Tears', 'Wail', 'Pleading Cry'],
  },
  {
    category: 'Thinking',
    base: { browLeft: -0.28, browRight: 0.38, eyeX: 0.42, eyeY: 0.38, mouthWidth: -0.25, upperLip: 0.12, smile: 0.05 },
    names: ['Deep Ponder', 'Chin Thought', 'Solve Puzzle', 'Daylight Plan', 'Recall Memory', 'Idea Spark', 'Analyze'],
  },
  {
    category: 'Suspicious',
    base: { eyelid: 0.36, eyeX: -0.55, browLeft: -0.5, browRight: 0.22, frown: 0.3, mouthWidth: -0.22, smile: 0 },
    names: ['Side Eye', 'Narrowed Gaze', 'Doubt Squint', 'Skeptical', 'Caught Lying', 'Sneaky Peek', 'Hmph'],
  },
];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Build 112 real facial expression presets (16 categories x 7 nuanced presets)
export const EXPRESSION_PRESETS: ExpressionPreset[] = EXPRESSION_SEEDS.flatMap((seed) =>
  seed.names.map((name, idx) => {
    const k = 0.62 + idx * 0.095;
    const asym = ((idx % 3) - 1) * 0.14;
    const merged: FacialControls = {
      browLeft: clamp((seed.base.browLeft ?? 0) * k + asym, -1, 1),
      browRight: clamp((seed.base.browRight ?? 0) * k - asym * 0.6, -1, 1),
      eyeX: clamp((seed.base.eyeX ?? 0) + (idx % 2 === 0 ? 0.06 : -0.06), -1, 1),
      eyeY: clamp((seed.base.eyeY ?? 0) + (idx - 3) * 0.04, -1, 1),
      blink: clamp((seed.base.blink ?? 0) * (0.7 + idx * 0.08), 0, 1),
      eyelid: clamp((seed.base.eyelid ?? 0) * k, -1, 1),
      pupilDir: clamp((seed.base.pupilDir ?? 0) + asym * 0.8, -1, 1),
      jawOpen: clamp((seed.base.jawOpen ?? 0) * (0.55 + idx * 0.11), 0, 1),
      mouthWidth: clamp((seed.base.mouthWidth ?? 0) * k, -1, 1),
      upperLip: clamp((seed.base.upperLip ?? 0) * k, -1, 1),
      lowerLip: clamp((seed.base.lowerLip ?? 0) * k, -1, 1),
      smile: clamp((seed.base.smile ?? 0) * k, 0, 1),
      frown: clamp((seed.base.frown ?? 0) * k, 0, 1),
      cheek: clamp((seed.base.cheek ?? 0) * k, 0, 1),
    };
    return {
      id: `expr_${seed.category.toLowerCase()}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      name,
      category: seed.category,
      packId: 'pack_expressions',
      face: merged,
    };
  })
);

export const EXPRESSION_CATEGORIES = ['All', ...EXPRESSION_SEEDS.map((s) => s.category)];

export const DEFAULT_POSE_PRESETS: PosePreset[] = [
  {
    id: 'pose_neutral',
    name: 'Neutral A-Pose',
    pose: {
      leftShoulder: { x: 0, y: 0, z: 0.16 },
      rightShoulder: { x: 0, y: 0, z: -0.16 },
      leftElbow: { x: -0.08, y: 0, z: 0 },
      rightElbow: { x: -0.08, y: 0, z: 0 },
    },
  },
  {
    id: 'pose_hero',
    name: 'Heroic Hands on Hips',
    pose: {
      chest: { x: -0.08, y: 0, z: 0 },
      head: { x: -0.06, y: 0.12, z: 0 },
      leftShoulder: { x: 0.12, y: 0, z: 0.65 },
      rightShoulder: { x: 0.12, y: 0, z: -0.65 },
      leftElbow: { x: -0.35, y: 0, z: -1.1 },
      rightElbow: { x: -0.35, y: 0, z: 1.1 },
      leftHip: { x: 0, y: 0, z: 0.1 },
      rightHip: { x: 0, y: 0, z: -0.1 },
    },
  },
  {
    id: 'pose_wave_hi',
    name: 'Friendly Wave',
    pose: {
      spine: { x: 0, y: 0, z: -0.06 },
      head: { x: -0.05, y: 0.12, z: 0.08 },
      rightShoulder: { x: -0.3, y: 0, z: -2.45 },
      rightElbow: { x: -0.15, y: 0, z: -0.5 },
      leftShoulder: { x: 0.05, y: 0, z: 0.22 },
    },
  },
  {
    id: 'pose_thinker',
    name: 'Deep Thinker',
    pose: {
      spine: { x: 0.18, y: 0, z: 0 },
      head: { x: 0.22, y: -0.12, z: 0.08 },
      rightShoulder: { x: -1.1, y: 0.3, z: -0.2 },
      rightElbow: { x: -1.65, y: 0, z: 0.35 },
      leftShoulder: { x: -0.4, y: -0.3, z: 0.25 },
      leftElbow: { x: -1.15, y: 0, z: -0.2 },
    },
  },
  {
    id: 'pose_action_ready',
    name: 'Action Ready',
    pose: {
      hips: { x: 0.12, y: -0.25, z: 0 },
      spine: { x: 0.15, y: 0.2, z: 0 },
      leftShoulder: { x: -0.95, y: 0, z: 0.35 },
      leftElbow: { x: -1.45, y: 0, z: 0 },
      rightShoulder: { x: -0.75, y: 0, z: -0.35 },
      rightElbow: { x: -1.55, y: 0, z: 0 },
      leftHip: { x: -0.35, y: 0, z: 0.12 },
      leftKnee: { x: 0.55, y: 0, z: 0 },
      rightHip: { x: 0.25, y: 0, z: -0.12 },
      rightKnee: { x: 0.45, y: 0, z: 0 },
    },
  },
];
