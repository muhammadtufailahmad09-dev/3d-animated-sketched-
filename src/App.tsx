import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bone,
  Camera,
  Film,
  Layers,
  Mic,
  PersonStanding,
  Save,
  Settings2,
  Smile,
  Sparkles,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  AgentMode,
  AIActionCommand,
  AIExecutionLog,
  AnimationTrack,
  AudioClip,
  BoneName,
  CharacterState,
  ExportHistoryItem,
  ExpressionPreset,
  FacialControls,
  FpsOption,
  LightingPreset,
  MotionPreset,
  PanelTab,
  ProjectVersion,
  PropType,
  RetargetMapping,
  RigMode,
  StudioProject,
  TimelineKeyframe,
} from './types/studio';
import {
  createDefaultProject,
  detectDeviceCapabilities,
  LIGHTING_PRESETS,
} from './engine/graphics';
import { ASSET_PACKS, NEUTRAL_FACE } from './engine/presets';
import { applyAICommandsToProject } from './engine/aiCommands';
import { retargetPose } from './engine/animation';
import { StudioViewport, StudioViewportHandle } from './scene/StudioViewport';
import { TimelinePanel } from './components/TimelinePanel';
import {
  CastPanel,
  FacePanel,
  MotionPanel,
  RigIKPanel,
  ScenePanel,
} from './components/InspectorPanels';
import {
  AIDirectorPanel,
  AudioPanel,
  CameraLightingPanel,
  ExportPanel,
  SettingsStoragePanel,
} from './components/StudioToolPanels';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const STORAGE_KEY = 'animatrix_3d_project_v1';
const VERSIONS_KEY = 'animatrix_3d_versions_v1';

const NAV_TABS: Array<{ id: PanelTab; label: string; icon: typeof Layers }> = [
  { id: 'scene', label: 'Scene', icon: Layers },
  { id: 'cast', label: 'Cast', icon: Users },
  { id: 'motion', label: 'Motion', icon: PersonStanding },
  { id: 'face', label: 'Face', icon: Smile },
  { id: 'rig', label: 'Rig/IK', icon: Bone },
  { id: 'audio', label: 'Audio', icon: Mic },
  { id: 'camera', label: 'Cam', icon: Camera },
  { id: 'ai', label: 'AI Dir', icon: Sparkles },
  { id: 'export', label: 'Export', icon: Video },
  { id: 'settings', label: 'Perf', icon: Settings2 },
];

const MOBILE_PRIMARY_TABS: PanelTab[] = ['scene', 'motion', 'face', 'ai', 'export'];

function loadInitialProject(): StudioProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioProject;
      if (parsed && Array.isArray(parsed.characters) && parsed.characters.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean starter city project
  }
  return createDefaultProject();
}

function loadInitialVersions(): ProjectVersion[] {
  try {
    const raw = localStorage.getItem(VERSIONS_KEY);
    if (raw) return JSON.parse(raw) as ProjectVersion[];
  } catch {
    // ignore
  }
  return [];
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const viewportRef = useRef<StudioViewportHandle | null>(null);
  const deviceReport = useMemo(() => detectDeviceCapabilities(), []);

  const [project, setProject] = useState<StudioProject>(loadInitialProject);
  const [undoStack, setUndoStack] = useState<StudioProject[]>([]);
  const [redoStack, setRedoStack] = useState<StudioProject[]>([]);
  const [aiUndoSnapshot, setAiUndoSnapshot] = useState<StudioProject | null>(null);

  const [activeTab, setActiveTab] = useState<PanelTab>('motion');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [timelineExpanded, setTimelineExpanded] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  const [selectedType, setSelectedType] = useState<'character' | 'object' | null>('character');
  const [selectedId, setSelectedId] = useState<string | null>(() => loadInitialProject().characters[0]?.id ?? null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>('trk_maya_body');
  const [selectedKeyframeId, setSelectedKeyframeId] = useState<string | null>(null);
  const [copiedKeyframe, setCopiedKeyframe] = useState<TimelineKeyframe | null>(null);

  const [showRig, setShowRig] = useState(false);
  const [rigMode, setRigMode] = useState<RigMode>('fk');
  const [assetPacks, setAssetPacks] = useState(ASSET_PACKS);
  const [cacheSizeMb, setCacheSizeMb] = useState(4.2);
  const [versions, setVersions] = useState<ProjectVersion[]>(loadInitialVersions);
  const [aiLogs, setAiLogs] = useState<AIExecutionLog[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // Debounced offline autosave to localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      } catch {
        // Storage quota reached
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [project]);

  const commit = useCallback((updater: (prev: StudioProject) => StudioProject, pushUndo = true) => {
    setProject((prev) => {
      if (pushUndo) {
        setUndoStack((st) => [...st.slice(-24), prev]);
        setRedoStack([]);
      }
      const next = updater(prev);
      next.updatedAt = new Date().toISOString();
      return next;
    });
  }, []);

  const selectedChar: CharacterState | undefined = useMemo(() => {
    if (selectedType === 'character' && selectedId) {
      return project.characters.find((c) => c.id === selectedId) ?? project.characters[0];
    }
    return project.characters[0];
  }, [project.characters, selectedId, selectedType]);

  const installedPackIds = useMemo(
    () => assetPacks.filter((p) => p.installed).map((p) => p.id),
    [assetPacks]
  );

  // Undo / Redo
  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, project]);
    setProject(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nxt = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, project]);
    setProject(nxt);
  };

  // Timeline keyframe CRUD
  const ensureTrack = (tracks: AnimationTrack[], targetId: string, label: string, kind: AnimationTrack['kind']): AnimationTrack[] => {
    if (tracks.some((t) => t.targetId === targetId && t.kind === kind)) return tracks;
    return [
      ...tracks,
      { id: makeId('trk'), targetId, targetName: label, kind, label: `${label} · ${kind}`, muted: false, locked: false, keyframes: [], clips: [] },
    ];
  };

  const handleAddKeyframe = () => {
    if (!selectedChar) return;
    commit((prev) => {
      const tracks = ensureTrack(prev.tracks, selectedChar.id, selectedChar.name, 'body');
      const trkIdx = tracks.findIndex((t) => t.id === selectedTrackId || (t.targetId === selectedChar.id && t.kind === 'body'));
      const idx = trkIdx >= 0 ? trkIdx : 0;
      const target = tracks[idx];
      const newKf: TimelineKeyframe = {
        id: makeId('kf'),
        frame: prev.currentFrame,
        interpolation: 'smooth',
        value:
          target.kind === 'expression'
            ? { face: { ...selectedChar.face }, expressionId: selectedChar.activeExpressionId ?? undefined }
            : target.kind === 'camera'
            ? { camera: { position: { ...prev.camera.position }, target: { ...prev.camera.target }, fov: prev.camera.fov, focalLength: prev.camera.focalLength, shake: prev.camera.shake, dof: prev.camera.dof } }
            : { position: { ...selectedChar.position }, rotation: { ...selectedChar.rotation }, pose: { ...selectedChar.pose } },
      };
      const nextTracks = tracks.map((t, i) =>
        i === idx
          ? { ...t, keyframes: [...t.keyframes.filter((k) => k.frame !== prev.currentFrame), newKf].sort((a, b) => a.frame - b.frame) }
          : t
      );
      setSelectedKeyframeId(newKf.id);
      setSelectedTrackId(target.id);
      return { ...prev, tracks: nextTracks };
    });
    notify(`Keyframe added at frame ${project.currentFrame}`);
  };

  const handleDeleteKeyframe = () => {
    if (!selectedKeyframeId) return;
    commit((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => ({
        ...t,
        keyframes: t.keyframes.filter((k) => k.id !== selectedKeyframeId),
      })),
    }));
    setSelectedKeyframeId(null);
  };

  const handleDuplicateKeyframe = () => {
    if (!selectedKeyframeId || !selectedTrackId) return;
    commit((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => {
        if (t.id !== selectedTrackId) return t;
        const src = t.keyframes.find((k) => k.id === selectedKeyframeId);
        if (!src) return t;
        const dup: TimelineKeyframe = {
          ...structuredClone(src),
          id: makeId('kf'),
          frame: Math.min(prev.totalFrames, src.frame + 12),
        };
        return { ...t, keyframes: [...t.keyframes, dup].sort((a, b) => a.frame - b.frame) };
      }),
    }));
    notify('Keyframe duplicated (+12f)');
  };

  const handleCopyKeyframe = () => {
    const trk = project.tracks.find((t) => t.id === selectedTrackId);
    const kf = trk?.keyframes.find((k) => k.id === selectedKeyframeId);
    if (kf) {
      setCopiedKeyframe(structuredClone(kf));
      notify('Keyframe copied');
    }
  };

  const handlePasteKeyframe = () => {
    if (!copiedKeyframe || !selectedTrackId) return;
    commit((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => {
        if (t.id !== selectedTrackId) return t;
        const pasted: TimelineKeyframe = { ...structuredClone(copiedKeyframe), id: makeId('kf'), frame: prev.currentFrame };
        return { ...t, keyframes: [...t.keyframes, pasted].sort((a, b) => a.frame - b.frame) };
      }),
    }));
    notify(`Keyframe pasted at F${project.currentFrame}`);
  };

  // Apply motion preset to character + timeline clip
  const handleApplyMotion = (
    preset: MotionPreset,
    opts: { speed: number; intensity: number; loop: boolean; durationFrames: number }
  ) => {
    if (!selectedChar) return;
    commit((prev) => {
      const tracks = ensureTrack(prev.tracks, selectedChar.id, selectedChar.name, 'body');
      return {
        ...prev,
        characters: prev.characters.map((c) =>
          c.id === selectedChar.id ? { ...c, activeMotionId: preset.id } : c
        ),
        tracks: tracks.map((t) => {
          if (t.targetId !== selectedChar.id || t.kind !== 'body') return t;
          return {
            ...t,
            clips: [
              ...t.clips,
              {
                id: makeId('clip'),
                presetId: preset.id,
                label: preset.name,
                startFrame: prev.currentFrame,
                durationFrames: opts.durationFrames,
                speed: opts.speed,
                intensity: opts.intensity,
                loop: opts.loop,
                blendIn: 6,
                blendOut: 6,
                weight: 1,
              },
            ],
          };
        }),
      };
    });
    notify(`Applied "${preset.name}" to ${selectedChar.name}`);
  };

  const handleApplyExpression = (expr: ExpressionPreset) => {
    if (!selectedChar) return;
    commit((prev) => {
      const tracks = ensureTrack(prev.tracks, selectedChar.id, selectedChar.name, 'expression');
      return {
        ...prev,
        characters: prev.characters.map((c) =>
          c.id === selectedChar.id
            ? { ...c, activeExpressionId: expr.id, face: { ...expr.face } }
            : c
        ),
        tracks: tracks.map((t) =>
          t.targetId === selectedChar.id && t.kind === 'expression'
            ? {
                ...t,
                keyframes: [
                  ...t.keyframes.filter((k) => k.frame !== prev.currentFrame),
                  {
                    id: makeId('kf'),
                    frame: prev.currentFrame,
                    interpolation: 'smooth' as const,
                    value: { expressionId: expr.id, face: { ...expr.face } },
                  },
                ].sort((a, b) => a.frame - b.frame),
              }
            : t
        ),
      };
    });
    notify(`Expression: ${expr.name}`);
  };

  // Run Server-Side Gemini AI Director
  const handleRunDirector = async (prompt: string, mode: AgentMode, model: string) => {
    const sceneSummary = {
      sceneName: project.sceneName,
      fps: project.fps,
      totalFrames: project.totalFrames,
      currentFrame: project.currentFrame,
      lighting: project.lighting.preset,
      characters: project.characters.map((c) => ({
        id: c.id,
        name: c.name,
        position: c.position,
        activeMotion: c.activeMotionId,
      })),
      objects: project.objects.map((o) => ({
        id: o.id,
        name: o.name,
        type: o.type,
        position: o.position,
      })),
    };

    const res = await fetch('/api/ai/director', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, model, sceneSummary }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'AI Director request failed.');
    }

    const commands: AIActionCommand[] = Array.isArray(data.commands) ? data.commands : [];
    const logId = makeId('ai');
    const shouldAutoApply = mode === 'semi_autonomous' || mode === 'full_automation';

    if (shouldAutoApply && commands.length > 0) {
      setAiUndoSnapshot(project);
      setProject((prev) => applyAICommandsToProject(prev, commands));
      notify(`AI Director applied ${commands.length} edits`);
    }

    setAiLogs((prev) => [
      {
        id: logId,
        timestamp: new Date().toLocaleTimeString(),
        mode,
        prompt,
        status: shouldAutoApply ? 'applied' : 'pending_approval',
        summary: data.summary || `Planned ${commands.length} edits`,
        plan: { scenes: data.scenes ?? [], shots: data.shots ?? [] },
        commands,
      },
      ...prev,
    ]);
  };

  const handleSaveProject = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      const snap: ProjectVersion = {
        id: makeId('ver'),
        timestamp: new Date().toLocaleTimeString(),
        label: `${project.name} · F${project.currentFrame}`,
        snapshot: JSON.stringify(project),
      };
      const nextVersions = [snap, ...versions].slice(0, 8);
      setVersions(nextVersions);
      localStorage.setItem(VERSIONS_KEY, JSON.stringify(nextVersions));
      notify('Project saved offline');
    } catch {
      notify('Unable to save (storage full)');
    }
  };

  const renderActivePanel = () => {
    switch (activeTab) {
      case 'scene':
        return (
          <ScenePanel
            project={project}
            selectedId={selectedId}
            onSelect={(t, id) => { setSelectedType(t); setSelectedId(id); }}
            onJumpLocation={(locId) => {
              const loc = project.locations.find((l) => l.id === locId);
              if (!loc) return;
              viewportRef.current?.jumpCamera(loc.cameraPos, loc.cameraTarget);
              commit((p) => ({
                ...p,
                sceneName: loc.name,
                camera: { ...p.camera, activeShotId: loc.id, position: loc.cameraPos, target: loc.cameraTarget },
              }), false);
            }}
            onAddObject={(type: PropType) => {
              const objId = makeId('obj');
              commit((p) => ({
                ...p,
                objects: [
                  ...p.objects,
                  {
                    id: objId,
                    name: `${type.replace(/_/g, ' ')} ${p.objects.length + 1}`,
                    type,
                    position: { x: ((p.objects.length % 5) - 2) * 2.2, y: 0, z: 2.5 },
                    rotation: { x: 0, y: 0, z: 0 },
                    scale: { x: 1, y: 1, z: 1 },
                    color: type === 'tree' ? '#528047' : type === 'car' ? '#c2513e' : '#cfc9be',
                    accentColor: '#d98a3c',
                    visible: true,
                  },
                ],
              }));
              setSelectedType('object');
              setSelectedId(objId);
              notify(`Added ${type.replace(/_/g, ' ')}`);
            }}
            onDeleteObject={(id) => {
              commit((p) => ({ ...p, objects: p.objects.filter((o) => o.id !== id) }));
              if (selectedId === id) setSelectedId(null);
            }}
            onToggleObjectVisible={(id) =>
              commit((p) => ({
                ...p,
                objects: p.objects.map((o) => (o.id === id ? { ...o, visible: !o.visible } : o)),
              }), false)
            }
            onUpdateObject={(id, patch) =>
              commit((p) => ({
                ...p,
                objects: p.objects.map((o) => {
                  if (o.id !== id) return o;
                  return {
                    ...o,
                    name: patch.name ?? o.name,
                    color: patch.color ?? o.color,
                    position: patch.position ?? o.position,
                    rotation: patch.rotationY !== undefined ? { ...o.rotation, y: patch.rotationY } : o.rotation,
                    scale: patch.scale !== undefined ? { x: patch.scale, y: patch.scale, z: patch.scale } : o.scale,
                  };
                }),
              }), false)
            }
          />
        );
      case 'cast':
        return (
          <CastPanel
            project={project}
            selectedChar={selectedChar}
            onSelectChar={(id) => { setSelectedType('character'); setSelectedId(id); }}
            onAddChar={() => {
              const id = makeId('char');
              const name = `Actor ${project.characters.length + 1}`;
              commit((p) => ({
                ...p,
                characters: [
                  ...p.characters,
                  {
                    id,
                    name,
                    rigType: 'humanoid_std',
                    position: { x: (p.characters.length % 2 === 0 ? -1 : 1) * 2.5, y: 0, z: 0.2 },
                    rotation: { x: 0, y: 0, z: 0 },
                    scale: { x: 1, y: 1, z: 1 },
                    appearance: {
                      skinColor: '#c99776',
                      hairColor: '#261e1c',
                      hairStyle: 'bob',
                      shirtColor: '#487696',
                      pantsColor: '#222831',
                      shoesColor: '#e5e7eb',
                      eyeColor: '#2d4b5e',
                      outfitStyle: 'casual',
                      accessory: 'none',
                      heightScale: 1,
                      buildScale: 1,
                      headScale: 1,
                      lod: 'medium',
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
                  },
                ],
                tracks: ensureTrack(p.tracks, id, name, 'body'),
              }));
              setSelectedType('character');
              setSelectedId(id);
              notify(`Added ${name}`);
            }}
            onDuplicateChar={(id) => {
              const src = project.characters.find((c) => c.id === id);
              if (!src) return;
              const newId = makeId('char');
              commit((p) => ({
                ...p,
                characters: [
                  ...p.characters,
                  { ...structuredClone(src), id: newId, name: `${src.name} Copy`, position: { ...src.position, x: src.position.x + 1.2 } },
                ],
              }));
              setSelectedId(newId);
            }}
            onDeleteChar={(id) => {
              commit((p) => ({
                ...p,
                characters: p.characters.filter((c) => c.id !== id),
                tracks: p.tracks.filter((t) => t.targetId !== id),
              }));
            }}
            onUpdateChar={(id, patch) =>
              commit((p) => ({
                ...p,
                characters: p.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
              }), false)
            }
            onUpdateAppearance={(id, patch) =>
              commit((p) => ({
                ...p,
                characters: p.characters.map((c) =>
                  c.id === id ? { ...c, appearance: { ...c.appearance, ...patch } } : c
                ),
              }), false)
            }
          />
        );
      case 'motion':
        return (
          <MotionPanel
            selectedChar={selectedChar}
            installedPackIds={installedPackIds}
            onApplyMotion={handleApplyMotion}
          />
        );
      case 'face':
        return (
          <FacePanel
            selectedChar={selectedChar}
            onApplyExpression={handleApplyExpression}
            onUpdateFace={(patch: Partial<FacialControls>) => {
              if (!selectedChar) return;
              commit((p) => ({
                ...p,
                characters: p.characters.map((c) =>
                  c.id === selectedChar.id ? { ...c, face: { ...c.face, ...patch } } : c
                ),
              }), false);
            }}
            onSaveFaceKeyframe={() => {
              if (!selectedChar) return;
              commit((prev) => {
                const tracks = ensureTrack(prev.tracks, selectedChar.id, selectedChar.name, 'expression');
                return {
                  ...prev,
                  tracks: tracks.map((t) =>
                    t.targetId === selectedChar.id && t.kind === 'expression'
                      ? {
                          ...t,
                          keyframes: [
                            ...t.keyframes.filter((k) => k.frame !== prev.currentFrame),
                            {
                              id: makeId('kf'),
                              frame: prev.currentFrame,
                              interpolation: 'smooth' as const,
                              value: { face: { ...selectedChar.face } },
                            },
                          ].sort((a, b) => a.frame - b.frame),
                        }
                      : t
                  ),
                };
              });
              notify(`Facial keyframe set at F${project.currentFrame}`);
            }}
          />
        );
      case 'rig':
        return (
          <RigIKPanel
            project={project}
            selectedChar={selectedChar}
            showRig={showRig}
            rigMode={rigMode}
            onToggleRig={() => setShowRig((v) => !v)}
            onChangeRigMode={setRigMode}
            onUpdateBone={(bone: BoneName, angles) => {
              if (!selectedChar) return;
              commit((p) => ({
                ...p,
                characters: p.characters.map((c) =>
                  c.id === selectedChar.id ? { ...c, pose: { ...c.pose, [bone]: angles } } : c
                ),
              }), false);
            }}
            onToggleIK={(enabled) => {
              if (!selectedChar) return;
              commit((p) => ({
                ...p,
                characters: p.characters.map((c) =>
                  c.id === selectedChar.id ? { ...c, ikEnabled: enabled } : c
                ),
              }), false);
            }}
            onUpdateIKTarget={(limb, target) => {
              if (!selectedChar) return;
              commit((p) => ({
                ...p,
                characters: p.characters.map((c) =>
                  c.id === selectedChar.id
                    ? { ...c, ikTargets: { ...c.ikTargets, [limb]: target } }
                    : c
                ),
              }), false);
            }}
            onApplyPose={(poseId) => {
              const preset = project.posePresets.find((pp) => pp.id === poseId);
              if (!preset || !selectedChar) return;
              commit((p) => ({
                ...p,
                characters: p.characters.map((c) =>
                  c.id === selectedChar.id ? { ...c, pose: structuredClone(preset.pose), activeMotionId: null } : c
                ),
              }));
              notify(`Pose applied: ${preset.name}`);
            }}
            onSavePose={(name) => {
              if (!selectedChar) return;
              commit((p) => ({
                ...p,
                posePresets: [...p.posePresets, { id: makeId('pose'), name, pose: structuredClone(selectedChar.pose) }],
              }));
              notify(`Saved pose "${name}"`);
            }}
            onRetargetPose={(targetCharId: string, mapping: RetargetMapping) => {
              if (!selectedChar) return;
              const mapped = retargetPose(selectedChar.pose, mapping);
              commit((p) => ({
                ...p,
                characters: p.characters.map((c) =>
                  c.id === targetCharId ? { ...c, pose: mapped, activeMotionId: null } : c
                ),
              }));
              notify('Pose retargeted to actor');
            }}
          />
        );
      case 'audio':
        return (
          <AudioPanel
            project={project}
            onAddAudioClip={(clip: AudioClip) => {
              commit((p) => ({ ...p, audioClips: [...p.audioClips, clip] }));
              notify(`Added ${clip.name}`);
            }}
            onUpdateAudioClip={(id, patch) =>
              commit((p) => ({
                ...p,
                audioClips: p.audioClips.map((a) => (a.id === id ? { ...a, ...patch } : a)),
              }), false)
            }
            onDeleteAudioClip={(id) =>
              commit((p) => ({ ...p, audioClips: p.audioClips.filter((a) => a.id !== id) }))
            }
          />
        );
      case 'camera':
        return (
          <CameraLightingPanel
            project={project}
            onUpdateCamera={(patch) =>
              commit((p) => ({ ...p, camera: { ...p.camera, ...patch } }), false)
            }
            onAddCameraKeyframe={() => {
              commit((prev) => {
                const tracks = ensureTrack(prev.tracks, 'camera', 'Main Camera', 'camera');
                return {
                  ...prev,
                  tracks: tracks.map((t) =>
                    t.kind === 'camera'
                      ? {
                          ...t,
                          keyframes: [
                            ...t.keyframes.filter((k) => k.frame !== prev.currentFrame),
                            {
                              id: makeId('kf'),
                              frame: prev.currentFrame,
                              interpolation: 'smooth' as const,
                              value: {
                                camera: {
                                  position: { ...prev.camera.position },
                                  target: { ...prev.camera.target },
                                  fov: prev.camera.fov,
                                  focalLength: prev.camera.focalLength,
                                  shake: prev.camera.shake,
                                  dof: prev.camera.dof,
                                },
                              },
                            },
                          ].sort((a, b) => a.frame - b.frame),
                        }
                      : t
                  ),
                };
              });
              notify(`Camera shot keyed at F${project.currentFrame}`);
            }}
            onUpdateLighting={(patch) =>
              commit((p) => ({ ...p, lighting: { ...p.lighting, ...patch } }), false)
            }
            onApplyLightingPreset={(preset: LightingPreset) => {
              const cfg = LIGHTING_PRESETS[preset];
              commit((p) => ({
                ...p,
                lighting: {
                  ...p.lighting,
                  preset,
                  timeOfDay: cfg.timeOfDay,
                  directionalIntensity: cfg.keyIntensity,
                  ambientIntensity: cfg.hemiIntensity,
                },
              }));
            }}
          />
        );
      case 'ai':
        return (
          <AIDirectorPanel
            project={project}
            logs={aiLogs}
            onRunDirector={handleRunDirector}
            onApplyPendingLog={(logId) => {
              const log = aiLogs.find((l) => l.id === logId);
              if (!log) return;
              setAiUndoSnapshot(project);
              setProject((prev) => applyAICommandsToProject(prev, log.commands));
              setAiLogs((list) => list.map((l) => (l.id === logId ? { ...l, status: 'applied' } : l)));
              notify(`Applied ${log.commands.length} AI edits`);
            }}
            onRejectPendingLog={(logId) =>
              setAiLogs((list) => list.map((l) => (l.id === logId ? { ...l, status: 'undone' } : l)))
            }
            onUndoLastAI={() => {
              if (!aiUndoSnapshot) return;
              setProject(aiUndoSnapshot);
              setAiUndoSnapshot(null);
              notify('Undid last AI director edit');
            }}
            canUndoAI={Boolean(aiUndoSnapshot)}
          />
        );
      case 'export':
        return (
          <ExportPanel
            project={project}
            onRenderFrame={(frame, w, h) => viewportRef.current?.renderFrameToCanvas(frame, w, h) ?? null}
            onAddHistory={(item: ExportHistoryItem) =>
              commit((p) => ({ ...p, exportHistory: [item, ...p.exportHistory].slice(0, 10) }), false)
            }
          />
        );
      case 'settings':
        return (
          <SettingsStoragePanel
            project={project}
            deviceReport={deviceReport}
            assetPacks={assetPacks}
            cacheSizeMb={cacheSizeMb}
            versions={versions}
            onUpdateGraphics={(patch) =>
              commit((p) => ({ ...p, graphics: { ...p.graphics, ...patch } }), false)
            }
            onToggleAssetPack={(id) => {
              setAssetPacks((packs) => packs.map((p) => (p.id === id ? { ...p, installed: !p.installed } : p)));
              notify('Asset library updated');
            }}
            onClearCache={() => {
              setCacheSizeMb(0.4);
              notify('Shader & thumbnail cache cleared');
            }}
            onNewProject={() => {
              const fresh = createDefaultProject();
              setProject(fresh);
              setSelectedId(fresh.characters[0]?.id ?? null);
              setUndoStack([]);
              setRedoStack([]);
              notify('Created new starter plaza project');
            }}
            onSaveProject={handleSaveProject}
            onExportJson={() => {
              const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.animatrix.json`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 4000);
              notify('Exported compact project JSON');
            }}
            onImportJson={(raw) => {
              try {
                const parsed = JSON.parse(raw) as StudioProject;
                if (!parsed || !Array.isArray(parsed.characters)) {
                  throw new Error('Invalid project file');
                }
                setProject(parsed);
                notify('Imported project backup');
              } catch {
                notify('Invalid JSON backup file');
              }
            }}
            onRestoreVersion={(v) => {
              try {
                const parsed = JSON.parse(v.snapshot) as StudioProject;
                setProject(parsed);
                notify(`Restored "${v.label}"`);
              } catch {
                notify('Failed to restore version');
              }
            }}
          />
        );
    }
  };

  return (
    <div className="h-full w-full flex flex-col bg-[#0d1015] text-[#eef1f6] overflow-hidden">
      {/* Compact Top Studio Toolbar (single-line, 3 clean zones) */}
      <header className="h-12 shrink-0 px-3 sm:px-4 border-b border-white/10 bg-[#11151d] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <Film className="w-4 h-4 text-[#f59e0b] shrink-0" />
          <span className="font-display text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            ANIMATRIX 3D
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs text-[#9aa6b8] truncate">
          <span className="truncate">{project.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num shrink-0">{project.fps} FPS</span>
          <span aria-hidden="true">·</span>
          <span className="capitalize shrink-0">{project.graphics.profile.replace('_', ' ')}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={handleSaveProject}
            className="h-8 px-2.5 rounded-md bg-white/7 hover:bg-white/14 text-xs font-medium text-[#eef1f6] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            aria-label="Save project"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('export');
              setMobileSheetOpen(true);
            }}
            className="h-8 px-3 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d1015] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Export
          </button>
        </div>
      </header>

      {/* Main Studio Body (Landscape/Desktop 3-Zone | Mobile Portrait Full Viewport + Drawer) */}
      <main className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Desktop Left Slim Vertical Rail */}
        <nav
          aria-label="Studio tools"
          className="hidden md:flex w-16 shrink-0 border-r border-white/10 bg-[#10141b] flex-col items-center py-2 gap-1 overflow-y-auto"
        >
          {NAV_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-13 py-2 rounded-lg flex flex-col items-center gap-1 text-[10px] font-medium transition-colors ${
                  active
                    ? 'bg-[#f59e0b]/16 text-[#f59e0b]'
                    : 'text-[#8b95a7] hover:bg-white/6 hover:text-[#eef1f6]'
                }`}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Center 3D Viewport */}
        <div className="flex-1 min-w-0 h-full relative">
          <StudioViewport
            ref={viewportRef}
            project={project}
            isPlaying={isPlaying}
            selectedId={selectedId}
            selectedType={selectedType}
            showRig={showRig}
            onSelect={(t, id) => {
              setSelectedType(t);
              setSelectedId(id);
            }}
            onAdvanceFrame={(frame) => {
              setProject((p) => (p.currentFrame === frame ? p : { ...p, currentFrame: frame }));
            }}
          />

          {/* Quiet toast feedback */}
          {toast && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#0d1015]/92 border border-white/14 text-[#eef1f6] text-xs px-3 py-1.5 rounded-md whitespace-nowrap z-30">
              {toast}
            </div>
          )}
        </div>

        {/* Desktop Right Contextual Inspector */}
        <aside
          aria-label="Inspector panel"
          className="hidden md:flex w-80 lg:w-[340px] shrink-0 border-l border-white/10 bg-[#12161e] flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto p-3.5">{renderActivePanel()}</div>
        </aside>

        {/* Mobile Slide-Up Bottom Sheet for active tool */}
        {mobileSheetOpen && (
          <div className="md:hidden fixed inset-x-0 bottom-14 top-20 z-40 flex flex-col justify-end pointer-events-none">
            <div className="pointer-events-auto bg-[#131822] border-t border-white/14 rounded-t-2xl max-h-[65vh] flex flex-col shadow-2xl">
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between shrink-0">
                <div className="flex gap-1.5 overflow-x-auto pr-2">
                  {NAV_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`px-2 py-1 rounded text-[11px] whitespace-nowrap ${
                        activeTab === t.id ? 'bg-[#f59e0b] text-[#0d1015] font-semibold' : 'text-[#9aa6b8]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="p-2 rounded-md text-[#9aa6b8] hover:text-white shrink-0"
                  aria-label="Close tool drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto">{renderActivePanel()}</div>
            </div>
          </div>
        )}
      </main>

      {/* Expandable Multi-Track Timeline */}
      <TimelinePanel
        project={project}
        isPlaying={isPlaying}
        expanded={timelineExpanded}
        onToggleExpanded={() => setTimelineExpanded((e) => !e)}
        selectedTrackId={selectedTrackId}
        selectedKeyframeId={selectedKeyframeId}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onSelectTrack={(id) => setSelectedTrackId(id)}
        onSelectKeyframe={(trkId, kfId) => {
          setSelectedTrackId(trkId);
          setSelectedKeyframeId(kfId);
        }}
        onFrameChange={(frame) => setProject((p) => ({ ...p, currentFrame: frame }))}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onStop={() => {
          setIsPlaying(false);
          setProject((p) => ({ ...p, currentFrame: 0 }));
        }}
        onToggleLoop={() => commit((p) => ({ ...p, loop: !p.loop }), false)}
        onFpsChange={(fps: FpsOption) => commit((p) => ({ ...p, fps }), false)}
        onSpeedChange={(playbackSpeed) => commit((p) => ({ ...p, playbackSpeed }), false)}
        onAddKeyframe={handleAddKeyframe}
        onDuplicateKeyframe={handleDuplicateKeyframe}
        onDeleteKeyframe={handleDeleteKeyframe}
        onToggleTrackMute={(id) =>
          commit((p) => ({
            ...p,
            tracks: p.tracks.map((t) => (t.id === id ? { ...t, muted: !t.muted } : t)),
          }), false)
        }
        onToggleTrackLock={(id) =>
          commit((p) => ({
            ...p,
            tracks: p.tracks.map((t) => (t.id === id ? { ...t, locked: !t.locked } : t)),
          }), false)
        }
        onUndo={handleUndo}
        onRedo={handleRedo}
        copiedKeyframe={copiedKeyframe}
        onCopyKeyframe={handleCopyKeyframe}
        onPasteKeyframe={handlePasteKeyframe}
      />

      {/* Mobile Portrait Bottom Thumb Navigation Bar */}
      <nav
        aria-label="Mobile studio navigation"
        className="md:hidden h-14 shrink-0 border-t border-white/10 bg-[#10141b] grid grid-cols-5 safe-pb"
      >
        {MOBILE_PRIMARY_TABS.map((tabId) => {
          const item = NAV_TABS.find((t) => t.id === tabId)!;
          const Icon = item.icon;
          const active = mobileSheetOpen && activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => {
                if (activeTab === tabId && mobileSheetOpen) {
                  setMobileSheetOpen(false);
                } else {
                  setActiveTab(tabId);
                  setMobileSheetOpen(true);
                }
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-[#f59e0b]' : 'text-[#8b95a7]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <OfflineIndicator />
    </div>
  );
}
