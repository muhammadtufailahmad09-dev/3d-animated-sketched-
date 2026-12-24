import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FolderOpen,
  HardDrive,
  Loader2,
  Mic,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import {
  AgentMode,
  AIActionCommand,
  AIExecutionLog,
  AssetPack,
  AudioClip,
  CameraMode,
  EnvironmentQuality,
  ExportHistoryItem,
  FpsOption,
  GraphicsProfile,
  LightingPreset,
  PreviewFpsOption,
  ProjectVersion,
  StudioProject,
} from '../types/studio';
import {
  DeviceCapabilityReport,
  GRAPHICS_PROFILES,
  LIGHTING_PRESETS,
} from '../engine/graphics';
import { generateVisemesFromText } from '../engine/lipsync';
import { SliderRow } from './InspectorPanels';

/* ─── AUDIO & LIP-SYNC PANEL ──────────────────────────────────────── */
export function AudioPanel({
  project,
  onAddAudioClip,
  onUpdateAudioClip,
  onDeleteAudioClip,
}: {
  project: StudioProject;
  onAddAudioClip: (clip: AudioClip) => void;
  onUpdateAudioClip: (id: string, patch: Partial<AudioClip>) => void;
  onDeleteAudioClip: (id: string) => void;
}) {
  const [speakerId, setSpeakerId] = useState(project.characters[0]?.id ?? '');
  const [transcript, setTranscript] = useState('Welcome to the animated plaza!');
  const [category, setCategory] = useState<'dialogue' | 'music' | 'sfx'>('dialogue');
  const [durationFrames, setDurationFrames] = useState(72);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const previewTone = (clip: AudioClip) => {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = clip.category === 'music' ? 'sine' : clip.category === 'sfx' ? 'triangle' : 'sawtooth';
      osc.frequency.value = clip.toneFreq ?? (clip.category === 'dialogue' ? 230 : 196);
      gain.gain.setValueAtTime(Math.max(0.01, clip.volume * 0.14), ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.68);
      if (clip.category === 'dialogue' && clip.transcript && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(clip.transcript);
        utt.volume = Math.min(1, clip.volume);
        window.speechSynthesis.speak(utt);
      }
    } catch {
      // Ignore audio policy errors on headless browsers
    }
  };

  const handleGenerate = () => {
    const start = project.currentFrame;
    const text = transcript.trim();
    const visemes =
      category === 'dialogue' && text ? generateVisemesFromText(text, start, durationFrames) : [];
    onAddAudioClip({
      id: `aud_${Date.now()}`,
      name: category === 'dialogue' ? `${project.characters.find((c) => c.id === speakerId)?.name ?? 'Actor'} Line` : category === 'music' ? 'Scene Score' : 'City SFX',
      category,
      startFrame: start,
      durationFrames,
      volume: 0.85,
      trimStart: 0,
      characterId: category === 'dialogue' ? speakerId : undefined,
      transcript: category === 'dialogue' ? text : undefined,
      visemes,
      toneFreq: category === 'dialogue' ? 250 : category === 'music' ? 196 : 360,
    });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onAddAudioClip({
      id: `aud_${Date.now()}`,
      name: file.name.slice(0, 24),
      category: 'dialogue',
      startFrame: project.currentFrame,
      durationFrames: 96,
      volume: 0.9,
      trimStart: 0,
      characterId: speakerId,
      transcript: 'Imported audio track',
      visemes: generateVisemesFromText('hello everyone welcome to the scene', project.currentFrame, 96),
      audioDataUrl: url,
    });
    e.target.value = '';
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[#eef1f6]">Audio & Auto Lip-Sync</h3>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 text-[11px] text-[#dce2ec] flex items-center gap-1"
        >
          <Upload className="w-3 h-3" />
          Import
        </button>
        <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={handleFileImport} />
      </div>

      <div className="space-y-2 border-b border-white/8 pb-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-[#8b95a7]">
            Track Type
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'dialogue' | 'music' | 'sfx')}
              className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
            >
              <option value="dialogue">Dialogue (Lip-Sync)</option>
              <option value="music">Music Bed</option>
              <option value="sfx">Sound Effect</option>
            </select>
          </label>
          <label className="text-[11px] text-[#8b95a7]">
            Character
            <select
              value={speakerId}
              onChange={(e) => setSpeakerId(e.target.value)}
              disabled={category !== 'dialogue'}
              className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6] disabled:opacity-40"
            >
              {project.characters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
        </div>

        {category === 'dialogue' && (
          <label className="block text-[11px] text-[#8b95a7]">
            Dialogue Transcript (auto-generates phoneme visemes)
            <textarea
              rows={2}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
            />
          </label>
        )}

        <SliderRow label="Duration (frames)" min={24} max={240} step={6} value={durationFrames} onChange={setDurationFrames} />

        <button
          type="button"
          onClick={handleGenerate}
          className="w-full py-2 rounded bg-[#f59e0b] text-[#0d1015] text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Mic className="w-3.5 h-3.5" />
          Add Clip & Sync Visemes at F{project.currentFrame}
        </button>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {project.audioClips.length === 0 ? (
          <p className="text-xs text-[#8b95a7]">No audio clips yet.</p>
        ) : (
          project.audioClips.map((clip) => (
            <div key={clip.id} className="p-2.5 rounded-md bg-white/4 border border-white/8 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#eef1f6] truncate">{clip.name}</div>
                  <div className="text-[10px] font-mono-num text-[#8b95a7]">
                    {clip.category} · F{clip.startFrame}–{clip.startFrame + clip.durationFrames} · {clip.visemes.length} visemes
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => previewTone(clip)}
                    className="p-1.5 rounded bg-white/8 hover:bg-white/16 text-[#f59e0b]"
                    aria-label={`Preview ${clip.name}`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAudioClip(clip.id)}
                    className="p-1.5 rounded text-red-400 hover:bg-red-500/15"
                    aria-label={`Delete ${clip.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <SliderRow
                label="Volume"
                min={0}
                max={1}
                step={0.05}
                value={clip.volume}
                onChange={(volume) => onUpdateAudioClip(clip.id, { volume })}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ─── CAMERA & LIGHTING PANEL ─────────────────────────────────────── */
const CAMERA_MODES: CameraMode[] = ['free', 'follow', 'tracking', 'orbit', 'static'];
const LIGHTING_KEYS: LightingPreset[] = ['day', 'golden', 'sunset', 'night', 'studio'];

export function CameraLightingPanel({
  project,
  onUpdateCamera,
  onAddCameraKeyframe,
  onUpdateLighting,
  onApplyLightingPreset,
}: {
  project: StudioProject;
  onUpdateCamera: (patch: Partial<StudioProject['camera']>) => void;
  onAddCameraKeyframe: () => void;
  onUpdateLighting: (patch: Partial<StudioProject['lighting']>) => void;
  onApplyLightingPreset: (preset: LightingPreset) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#eef1f6]">Cinematic Camera</h3>
          <button
            type="button"
            onClick={onAddCameraKeyframe}
            className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 text-[11px] text-[#f59e0b] flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            Key Shot
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1">
          {CAMERA_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onUpdateCamera({ mode: m })}
              className={`py-1.5 rounded text-[10px] capitalize ${
                project.camera.mode === m
                  ? 'bg-[#f59e0b] text-[#0d1015] font-semibold'
                  : 'bg-white/6 text-[#b7c0cf] hover:bg-white/12'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {project.camera.mode === 'follow' && (
          <label className="block text-[11px] text-[#8b95a7]">
            Follow Target
            <select
              value={project.camera.followTargetId ?? ''}
              onChange={(e) => onUpdateCamera({ followTargetId: e.target.value })}
              className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
            >
              {project.characters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
        )}

        <SliderRow
          label="Focal Length (mm)"
          min={18}
          max={85}
          step={1}
          value={project.camera.focalLength}
          onChange={(focalLength) =>
            onUpdateCamera({ focalLength, fov: Math.round(Math.max(24, Math.min(78, 1200 / focalLength + 12))) })
          }
        />
        <SliderRow
          label="Field of View (°)"
          min={25}
          max={78}
          step={1}
          value={project.camera.fov}
          onChange={(fov) => onUpdateCamera({ fov })}
        />
        <SliderRow
          label="Camera Shake"
          min={0}
          max={1}
          step={0.05}
          value={project.camera.shake}
          onChange={(shake) => onUpdateCamera({ shake })}
        />
        <SliderRow
          label="Depth of Field"
          min={0}
          max={1}
          step={0.05}
          value={project.camera.dof}
          onChange={(dof) => onUpdateCamera({ dof })}
        />
      </div>

      <div className="border-t border-white/8 pt-3.5 space-y-2.5">
        <h3 className="text-xs font-semibold text-[#eef1f6]">Lighting & Atmosphere</h3>
        <div className="grid grid-cols-3 gap-1.5">
          {LIGHTING_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onApplyLightingPreset(key)}
              className={`py-1.5 px-2 rounded text-[11px] border ${
                project.lighting.preset === key
                  ? 'bg-[#f59e0b]/18 border-[#f59e0b]/60 text-[#eef1f6]'
                  : 'bg-white/4 border-white/8 text-[#b7c0cf] hover:bg-white/10'
              }`}
            >
              {LIGHTING_PRESETS[key].label}
            </button>
          ))}
        </div>
        <SliderRow
          label="Time of Day (hr)"
          min={5}
          max={23}
          step={0.25}
          value={project.lighting.timeOfDay}
          onChange={(timeOfDay) => onUpdateLighting({ timeOfDay })}
        />
        <SliderRow
          label="Key Light Intensity"
          min={0.4}
          max={4.0}
          step={0.1}
          value={project.lighting.directionalIntensity}
          onChange={(directionalIntensity) => onUpdateLighting({ directionalIntensity })}
        />
        <SliderRow
          label="Ambient Fill"
          min={0.2}
          max={2.0}
          step={0.05}
          value={project.lighting.ambientIntensity}
          onChange={(ambientIntensity) => onUpdateLighting({ ambientIntensity })}
        />
        <div className="grid grid-cols-2 gap-2 text-[11px] text-[#c7d0de]">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={project.lighting.pointLightEnabled}
              onChange={(e) => onUpdateLighting({ pointLightEnabled: e.target.checked })}
              className="accent-[#f59e0b]"
            />
            Street Point Lights
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={project.lighting.spotLightEnabled}
              onChange={(e) => onUpdateLighting({ spotLightEnabled: e.target.checked })}
              className="accent-[#f59e0b]"
            />
            Stage Spotlight
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={project.lighting.shadowEnabled}
              onChange={(e) => onUpdateLighting({ shadowEnabled: e.target.checked })}
              className="accent-[#f59e0b]"
            />
            Dynamic Shadows
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={project.lighting.bakedMode}
              onChange={(e) => onUpdateLighting({ bakedMode: e.target.checked })}
              className="accent-[#f59e0b]"
            />
            Mobile Baked GI
          </label>
        </div>
      </div>
    </div>
  );
}

/* ─── AI CINEMATIC DIRECTOR & AUTONOMOUS AGENT PANEL ─────────────── */
const AGENT_MODES: Array<{ id: AgentMode; label: string }> = [
  { id: 'suggestion', label: 'Suggest' },
  { id: 'approval', label: 'Approve' },
  { id: 'semi_autonomous', label: 'Semi-Auto' },
  { id: 'full_automation', label: 'Full Auto' },
];

const QUICK_SCRIPTS = [
  'At frame 40 move Maya toward the center fountain, at frame 60 apply a surprised expression, at frame 80 make her wave and say "Oh look at that cat!" with sunset lighting.',
  'Switch to night city lighting, add a new actor named Ken in a blue coat, have Leo and Ken dance together, and sweep the camera closer.',
  'Direct a cheerful morning dialogue between Maya and Leo with a warm golden camera push-in and friendly greetings.',
];

export function AIDirectorPanel({
  project,
  logs,
  onRunDirector,
  onApplyPendingLog,
  onRejectPendingLog,
  onUndoLastAI,
  canUndoAI,
}: {
  project: StudioProject;
  logs: AIExecutionLog[];
  onRunDirector: (prompt: string, mode: AgentMode, model: string) => Promise<void>;
  onApplyPendingLog: (logId: string) => void;
  onRejectPendingLog: (logId: string) => void;
  onUndoLastAI: () => void;
  canUndoAI: boolean;
}) {
  const [prompt, setPrompt] = useState(QUICK_SCRIPTS[0]);
  const [mode, setMode] = useState<AgentMode>('approval');
  const [model, setModel] = useState('gemini-helium');
  const [busy, setBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; defaultModel: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => setAiStatus(d))
      .catch(() => setAiStatus({ configured: false, defaultModel: 'gemini-helium' }));
  }, []);

  const submit = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onRunDirector(prompt.trim(), mode, model);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[#eef1f6]">AI Cinematic Director</h3>
        <span className="text-[10px] font-mono-num text-[#8b95a7]">
          {aiStatus?.configured ? 'Gemini Ready' : 'Offline Mode'}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1 bg-[#0d1015] p-0.5 rounded-md border border-white/10">
        {AGENT_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`py-1 rounded text-[10px] font-medium ${
              mode === m.id ? 'bg-[#f59e0b] text-[#0d1015]' : 'text-[#8b95a7] hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <label className="block text-[11px] text-[#8b95a7]">
        Model (Server Proxy)
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
        >
          <option value="gemini-helium">gemini-helium (Director Reasoning)</option>
          <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast Frame Edits)</option>
        </select>
      </label>

      <label className="block text-[11px] text-[#8b95a7]">
        Screenplay or Frame Command
        <textarea
          rows={4}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe a scene, dialogue, or frame command..."
          className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded-md px-2.5 py-2 text-xs text-[#eef1f6] leading-relaxed"
        />
      </label>

      <div className="flex flex-wrap gap-1">
        {QUICK_SCRIPTS.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setPrompt(s)}
            className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[10px] text-[#a5b0c2]"
          >
            Sample {i + 1}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-2 rounded bg-red-500/12 border border-red-400/30 text-[11px] text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={busy || !prompt.trim()}
          className="flex-1 py-2 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d1015] text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          {busy ? 'Directing...' : 'Run Director'}
        </button>
        <button
          type="button"
          onClick={onUndoLastAI}
          disabled={!canUndoAI}
          className="px-2.5 py-2 rounded-md bg-white/8 hover:bg-white/14 text-xs text-[#eef1f6] disabled:opacity-30"
          title="Undo last AI edit"
          aria-label="Undo last AI edit"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[10px] text-[#7a8599]">
        Only compact scene metadata ({project.characters.length} actors, {project.objects.length} props, {project.fps}fps) is sent per request.
      </p>

      <div className="border-t border-white/8 pt-3 space-y-2 max-h-60 overflow-y-auto pr-1">
        <h4 className="text-[11px] font-semibold text-[#c7d0de]">Execution Log ({logs.length})</h4>
        {logs.length === 0 ? (
          <p className="text-[11px] text-[#738096]">Submit a screenplay or frame command to inspect structured edits.</p>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="p-2.5 rounded-md bg-white/4 border border-white/8 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-mono-num text-[#8b95a7]">{log.timestamp} · {log.mode}</span>
                <span
                  className={
                    log.status === 'applied'
                      ? 'text-emerald-300'
                      : log.status === 'pending_approval'
                      ? 'text-[#f59e0b]'
                      : 'text-[#8b95a7]'
                  }
                >
                  {log.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-[11px] text-[#eef1f6]">{log.summary}</p>
              {log.commands.length > 0 && (
                <ul className="space-y-0.5 text-[10px] font-mono-num text-[#a5b0c2]">
                  {log.commands.slice(0, 6).map((c: AIActionCommand, idx: number) => (
                    <li key={idx} className="truncate">
                      · {c.tool}{c.frame !== undefined ? ` @F${c.frame}` : ''}: {c.summary}
                    </li>
                  ))}
                  {log.commands.length > 6 && (
                    <li className="text-[#738096]">+ {log.commands.length - 6} more actions</li>
                  )}
                </ul>
              )}
              {log.status === 'pending_approval' && (
                <div className="flex gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onApplyPendingLog(log.id)}
                    className="flex-1 py-1 rounded bg-[#f59e0b] text-[#0d1015] text-[11px] font-semibold flex items-center justify-center gap-1"
                  >
                    <Check className="w-3 h-3" />
                    Apply
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectPendingLog(log.id)}
                    className="px-2.5 py-1 rounded bg-white/8 text-[#b7c0cf] text-[11px]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ─── REAL VIDEO EXPORT PANEL ─────────────────────────────────────── */
export function ExportPanel({
  project,
  onRenderFrame,
  onAddHistory,
}: {
  project: StudioProject;
  onRenderFrame: (frame: number, width: number, height: number) => HTMLCanvasElement | null;
  onAddHistory: (item: ExportHistoryItem) => void;
}) {
  const [format, setFormat] = useState<'webm' | 'mp4' | 'png_seq' | 'jpeg_seq'>('webm');
  const [resolution, setResolution] = useState<'480p' | '720p' | '1080p' | '1440p' | '4k'>('720p');
  const [aspect, setAspect] = useState<'16:9' | '9:16' | '1:1' | '4:3'>('16:9');
  const [exportFps, setExportFps] = useState<FpsOption>(project.fps);
  const [quality, setQuality] = useState<'draft' | 'standard' | 'high' | 'ultra'>('standard');
  const [backend, setBackend] = useState<'local' | 'cloud'>('local');
  const [frameCount, setFrameCount] = useState(Math.min(72, project.totalFrames));
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const dims = (() => {
    const hBase =
      resolution === '480p' ? 480 : resolution === '720p' ? 720 : resolution === '1080p' ? 1080 : resolution === '1440p' ? 1440 : 2160;
    if (aspect === '9:16') return { w: Math.round((hBase * 9) / 16), h: hBase };
    if (aspect === '1:1') return { w: hBase, h: hBase };
    if (aspect === '4:3') return { w: Math.round((hBase * 4) / 3), h: hBase };
    return { w: Math.round((hBase * 16) / 9), h: hBase };
  })();

  const startRender = async () => {
    if (rendering) return;
    cancelRef.current = false;
    setRendering(true);
    setProgress(0);
    setStatusNote(null);

    if (backend === 'cloud') {
      setStatusNote('Cloud render queue requires an external render worker URL. Switching to local canvas render.');
    }

    try {
      const total = Math.max(4, Math.min(project.totalFrames, frameCount));
      const extW = Math.min(1280, dims.w);
      const extH = Math.min(1280, dims.h);

      if (format === 'png_seq' || format === 'jpeg_seq') {
        const mime = format === 'png_seq' ? 'image/png' : 'image/jpeg';
        const step = Math.max(1, Math.floor(total / 6));
        let downloaded = 0;
        for (let f = 0; f < total; f += step) {
          if (cancelRef.current) break;
          const c = onRenderFrame(f, extW, extH);
          if (c) {
            const url = c.toDataURL(mime, quality === 'draft' ? 0.65 : 0.92);
            const a = document.createElement('a');
            a.href = url;
            a.download = `animatrix_f${String(f).padStart(3, '0')}.${format === 'png_seq' ? 'png' : 'jpg'}`;
            a.click();
            downloaded++;
          }
          setProgress(Math.round(((f + step) / total) * 100));
          await new Promise((r) => setTimeout(r, 40));
        }
        if (!cancelRef.current) {
          setStatusNote(`Exported ${downloaded} clean animation frames (no editor UI).`);
          onAddHistory({
            id: `exp_${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            filename: `${project.name.replace(/\s+/g, '_')}_frames`,
            format,
            resolution: `${dims.w}×${dims.h}`,
            fps: exportFps,
            frames: total,
            sizeKb: Math.round(downloaded * 140),
            backend: 'local',
          });
        }
      } else {
        // Real video capture via MediaRecorder on dedicated offscreen 2D canvas fed by 3D renderer
        const recordCanvas = document.createElement('canvas');
        recordCanvas.width = extW;
        recordCanvas.height = extH;
        const rctx = recordCanvas.getContext('2d')!;

        const wantMp4 = format === 'mp4';
        const candidates = wantMp4
          ? ['video/mp4', 'video/webm;codecs=vp9', 'video/webm']
          : ['video/webm;codecs=vp9', 'video/webm'];
        const chosenMime = candidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? 'video/webm';

        const stream = recordCanvas.captureStream(exportFps);
        const bitrate = quality === 'draft' ? 1_500_000 : quality === 'standard' ? 4_000_000 : quality === 'high' ? 8_000_000 : 14_000_000;
        const rec = new MediaRecorder(stream, { mimeType: chosenMime, videoBitsPerSecond: bitrate });
        const chunks: Blob[] = [];
        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        const donePromise = new Promise<Blob>((resolve) => {
          rec.onstop = () => resolve(new Blob(chunks, { type: chosenMime }));
        });
        rec.start();

        for (let f = 0; f < total; f++) {
          if (cancelRef.current) break;
          const snap = onRenderFrame(f, extW, extH);
          if (snap) {
            rctx.drawImage(snap, 0, 0, extW, extH);
          }
          setProgress(Math.round(((f + 1) / total) * 100));
          await new Promise((r) => setTimeout(r, Math.max(16, Math.round(1000 / Math.min(30, exportFps)))));
        }
        rec.stop();
        const blob = await donePromise;
        if (!cancelRef.current) {
          const ext = chosenMime.includes('mp4') ? 'mp4' : 'webm';
          const fname = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.${ext}`;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fname;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          setStatusNote(`Rendered ${fname} (${Math.max(1, Math.round(blob.size / 1024))} KB)`);
          onAddHistory({
            id: `exp_${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            filename: fname,
            format,
            resolution: `${extW}×${extH}`,
            fps: exportFps,
            frames: total,
            sizeKb: Math.max(1, Math.round(blob.size / 1024)),
            backend: 'local',
          });
        }
      }
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="space-y-3.5">
      <h3 className="text-xs font-semibold text-[#eef1f6]">Render & Video Export</h3>

      <div className="grid grid-cols-2 gap-2">
        <label className="text-[11px] text-[#8b95a7]">
          Format
          <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]">
            <option value="webm">WebM Video</option>
            <option value="mp4">MP4 Video</option>
            <option value="png_seq">PNG Sequence</option>
            <option value="jpeg_seq">JPEG Sequence</option>
          </select>
        </label>
        <label className="text-[11px] text-[#8b95a7]">
          Resolution
          <select value={resolution} onChange={(e) => setResolution(e.target.value as typeof resolution)} className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]">
            <option value="480p">480p</option>
            <option value="720p">720p HD</option>
            <option value="1080p">1080p Full HD</option>
            <option value="1440p">1440p QHD</option>
            <option value="4k">4K UHD</option>
          </select>
        </label>
        <label className="text-[11px] text-[#8b95a7]">
          Aspect Ratio
          <select value={aspect} onChange={(e) => setAspect(e.target.value as typeof aspect)} className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]">
            <option value="16:9">16:9 Cinema</option>
            <option value="9:16">9:16 Mobile Vertical</option>
            <option value="1:1">1:1 Square</option>
            <option value="4:3">4:3 Classic</option>
          </select>
        </label>
        <label className="text-[11px] text-[#8b95a7]">
          Export FPS
          <select value={exportFps} onChange={(e) => setExportFps(Number(e.target.value) as FpsOption)} className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]">
            {[12, 24, 25, 30, 48, 50, 60].map((f) => <option key={f} value={f}>{f} FPS</option>)}
          </select>
        </label>
        <label className="text-[11px] text-[#8b95a7]">
          Quality
          <select value={quality} onChange={(e) => setQuality(e.target.value as typeof quality)} className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]">
            <option value="draft">Draft</option>
            <option value="standard">Standard</option>
            <option value="high">High</option>
            <option value="ultra">Ultra</option>
          </select>
        </label>
        <label className="text-[11px] text-[#8b95a7]">
          Render Backend
          <select value={backend} onChange={(e) => setBackend(e.target.value as typeof backend)} className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]">
            <option value="local">Local GPU</option>
            <option value="cloud">Cloud Render</option>
          </select>
        </label>
      </div>

      <SliderRow label="Frames to Export" min={12} max={project.totalFrames} step={12} value={frameCount} onChange={setFrameCount} />

      <div className="text-[11px] font-mono-num text-[#8b95a7]">
        Output: {dims.w}×{dims.h} · {frameCount} frames ({(frameCount / exportFps).toFixed(1)}s)
      </div>

      {rendering ? (
        <div className="space-y-2">
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-[#f59e0b] transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono-num">
            <span className="text-[#eef1f6]">Rendering {progress}%</span>
            <button
              type="button"
              onClick={() => { cancelRef.current = true; }}
              className="text-red-300 hover:underline"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={startRender}
          className="w-full py-2.5 rounded-md bg-[#f59e0b] text-[#0d1015] text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Video className="w-3.5 h-3.5" />
          Render Animation File
        </button>
      )}

      {statusNote && (
        <p className="text-[11px] text-[#d0d7e3] bg-white/5 border border-white/8 rounded p-2">{statusNote}</p>
      )}

      {project.exportHistory.length > 0 && (
        <div className="border-t border-white/8 pt-3 space-y-1.5">
          <h4 className="text-[11px] font-semibold text-[#b7c0cf]">Export History</h4>
          {project.exportHistory.map((h) => (
            <div key={h.id} className="text-[10px] font-mono-num flex items-center justify-between text-[#9aa6b8]">
              <span className="truncate flex-1">{h.filename}</span>
              <span className="shrink-0 ml-2">{h.sizeKb}KB</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── MOBILE PERFORMANCE, STORAGE & PROJECT MANAGER PANEL ────────── */
export function SettingsStoragePanel({
  project,
  deviceReport,
  assetPacks,
  cacheSizeMb,
  versions,
  onUpdateGraphics,
  onToggleAssetPack,
  onClearCache,
  onNewProject,
  onSaveProject,
  onExportJson,
  onImportJson,
  onRestoreVersion,
}: {
  project: StudioProject;
  deviceReport: DeviceCapabilityReport;
  assetPacks: AssetPack[];
  cacheSizeMb: number;
  versions: ProjectVersion[];
  onUpdateGraphics: (patch: Partial<StudioProject['graphics']>) => void;
  onToggleAssetPack: (id: string) => void;
  onClearCache: () => void;
  onNewProject: () => void;
  onSaveProject: () => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onRestoreVersion: (v: ProjectVersion) => void;
}) {
  const importRef = useRef<HTMLInputElement | null>(null);
  const installedMb = assetPacks.filter((p) => p.installed).reduce((s, p) => s + p.sizeMb, 0);
  const projectKb = Math.round(JSON.stringify(project).length / 1024);

  const applyProfile = (profile: Exclude<GraphicsProfile, 'custom'>) => {
    onUpdateGraphics({ ...GRAPHICS_PROFILES[profile] });
  };

  return (
    <div className="space-y-4">
      {/* Adaptive Graphics */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#eef1f6]">Adaptive Graphics</h3>
          <span className="text-[10px] font-mono-num text-[#f59e0b]">
            Rec: {deviceReport.recommendedProfile.replace('_', ' ')}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(['ultra_low', 'low', 'balanced', 'high', 'custom'] as GraphicsProfile[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => (p === 'custom' ? onUpdateGraphics({ profile: 'custom' }) : applyProfile(p))}
              className={`py-1.5 rounded text-[10px] capitalize ${
                project.graphics.profile === p
                  ? 'bg-[#f59e0b] text-[#0d1015] font-semibold'
                  : 'bg-white/6 text-[#b7c0cf] hover:bg-white/12'
              }`}
            >
              {p.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-[#8b95a7]">
            Preview FPS
            <select
              value={project.graphics.previewFps}
              onChange={(e) => onUpdateGraphics({ previewFps: Number(e.target.value) as PreviewFpsOption, profile: 'custom' })}
              className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
            >
              {[15, 24, 30, 45, 60].map((f) => <option key={f} value={f}>{f} FPS</option>)}
            </select>
          </label>
          <label className="text-[11px] text-[#8b95a7]">
            City Quality
            <select
              value={project.graphics.environmentQuality}
              onChange={(e) => onUpdateGraphics({ environmentQuality: e.target.value as EnvironmentQuality, profile: 'custom' })}
              className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
            >
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="detailed">Detailed</option>
            </select>
          </label>
        </div>

        <SliderRow
          label="Viewport Resolution"
          min={0.5}
          max={1.5}
          step={0.05}
          value={project.graphics.resolutionScale}
          onChange={(resolutionScale) => onUpdateGraphics({ resolutionScale, profile: 'custom' })}
        />

        <div className="grid grid-cols-2 gap-2 text-[11px] text-[#c7d0de]">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={project.graphics.batterySaver}
              onChange={(e) => onUpdateGraphics({ batterySaver: e.target.checked })}
              className="accent-[#f59e0b]"
            />
            Battery Saver
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={project.graphics.thermalGuard}
              onChange={(e) => onUpdateGraphics({ thermalGuard: e.target.checked })}
              className="accent-[#f59e0b]"
            />
            Thermal Guard
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={project.graphics.memoryGuard}
              onChange={(e) => onUpdateGraphics({ memoryGuard: e.target.checked })}
              className="accent-[#f59e0b]"
            />
            RAM Guard
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={project.graphics.antiAliasing}
              onChange={(e) => onUpdateGraphics({ antiAliasing: e.target.checked, profile: 'custom' })}
              className="accent-[#f59e0b]"
            />
            Anti-Aliasing
          </label>
        </div>

        <div className="text-[10px] font-mono-num text-[#8b95a7] bg-white/4 rounded p-2 space-y-0.5">
          <div>Device: {deviceReport.memoryGb}GB RAM · {deviceReport.cpuCores} cores · {deviceReport.webgl2 ? 'WebGL2' : 'WebGL1'}</div>
          <div className="truncate">GPU: {deviceReport.gpuLabel}</div>
        </div>
      </div>

      {/* Storage & Modular Asset Library */}
      <div className="border-t border-white/8 pt-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#eef1f6] flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-[#f59e0b]" />
            Storage Manager
          </h3>
          <button
            type="button"
            onClick={onClearCache}
            className="text-[11px] text-[#f59e0b] hover:underline"
          >
            Clear Cache
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center font-mono-num">
          <div className="bg-white/4 rounded p-2">
            <div className="text-xs font-semibold text-[#eef1f6]">{installedMb.toFixed(1)} MB</div>
            <div className="text-[9px] text-[#8b95a7]">Assets</div>
          </div>
          <div className="bg-white/4 rounded p-2">
            <div className="text-xs font-semibold text-[#eef1f6]">{projectKb} KB</div>
            <div className="text-[9px] text-[#8b95a7]">Project</div>
          </div>
          <div className="bg-white/4 rounded p-2">
            <div className="text-xs font-semibold text-[#eef1f6]">{cacheSizeMb.toFixed(1)} MB</div>
            <div className="text-[9px] text-[#8b95a7]">Cache</div>
          </div>
        </div>

        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {assetPacks.map((pack) => (
            <div key={pack.id} className="p-2 rounded bg-white/3 border border-white/8 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#eef1f6] truncate">{pack.name}</div>
                <div className="text-[10px] font-mono-num text-[#8b95a7]">
                  {pack.sizeMb} MB · {pack.itemCount} items
                </div>
              </div>
              {pack.builtIn ? (
                <span className="text-[10px] text-[#738096] shrink-0">Core</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleAssetPack(pack.id)}
                  className={`px-2 py-1 rounded text-[10px] font-medium shrink-0 ${
                    pack.installed ? 'bg-white/8 text-[#dce2ec]' : 'bg-[#f59e0b]/20 text-[#f59e0b]'
                  }`}
                >
                  {pack.installed ? 'Remove' : 'Install'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Project Management */}
      <div className="border-t border-white/8 pt-3.5 space-y-2">
        <h3 className="text-xs font-semibold text-[#eef1f6]">Project & Recovery</h3>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onSaveProject}
            className="py-2 rounded bg-[#f59e0b] text-[#0d1015] text-xs font-semibold flex items-center justify-center gap-1"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
          <button
            type="button"
            onClick={onNewProject}
            className="py-2 rounded bg-white/8 hover:bg-white/14 text-xs text-[#eef1f6] flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="py-2 rounded bg-white/8 hover:bg-white/14 text-xs text-[#eef1f6] flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            Backup JSON
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="py-2 rounded bg-white/8 hover:bg-white/14 text-xs text-[#eef1f6] flex items-center justify-center gap-1"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              f.text().then(onImportJson);
              e.target.value = '';
            }}
          />
        </div>

        {versions.length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="text-[10px] text-[#8b95a7]">Saved Versions</div>
            {versions.slice(0, 4).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onRestoreVersion(v)}
                className="w-full px-2 py-1.5 rounded bg-white/4 hover:bg-white/10 text-left text-[10px] flex items-center justify-between text-[#c7d0de]"
              >
                <span className="truncate">{v.label}</span>
                <span className="font-mono-num text-[#8b95a7] ml-2">{v.timestamp}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
