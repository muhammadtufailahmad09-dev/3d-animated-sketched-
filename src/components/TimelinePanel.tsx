import { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Diamond,
  Eye,
  EyeOff,
  Lock,
  Pause,
  Play,
  Plus,
  Redo2,
  Repeat,
  SkipBack,
  Square,
  Trash2,
  Undo2,
  Unlock,
  ZoomIn,
  ZoomOut,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { FpsOption, StudioProject, TimelineKeyframe } from '../types/studio';

const FPS_OPTIONS: FpsOption[] = [12, 24, 25, 30, 48, 50, 60];

interface TimelinePanelProps {
  project: StudioProject;
  isPlaying: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  selectedTrackId: string | null;
  selectedKeyframeId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onSelectTrack: (trackId: string) => void;
  onSelectKeyframe: (trackId: string, kfId: string | null) => void;
  onFrameChange: (frame: number) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleLoop: () => void;
  onFpsChange: (fps: FpsOption) => void;
  onSpeedChange: (speed: number) => void;
  onAddKeyframe: () => void;
  onDuplicateKeyframe: () => void;
  onDeleteKeyframe: () => void;
  onToggleTrackMute: (trackId: string) => void;
  onToggleTrackLock: (trackId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  copiedKeyframe: TimelineKeyframe | null;
  onCopyKeyframe: () => void;
  onPasteKeyframe: () => void;
}

export function TimelinePanel({
  project,
  isPlaying,
  expanded,
  onToggleExpanded,
  selectedTrackId,
  selectedKeyframeId,
  canUndo,
  canRedo,
  onSelectTrack,
  onSelectKeyframe,
  onFrameChange,
  onTogglePlay,
  onStop,
  onToggleLoop,
  onFpsChange,
  onSpeedChange,
  onAddKeyframe,
  onDuplicateKeyframe,
  onDeleteKeyframe,
  onToggleTrackMute,
  onToggleTrackLock,
  onUndo,
  onRedo,
  copiedKeyframe,
  onCopyKeyframe,
  onPasteKeyframe,
}: TimelinePanelProps) {
  const [zoom, setZoom] = useState(5); // px per frame
  const scrubRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const timelineWidth = Math.max(600, project.totalFrames * zoom + 48);
  const sec = (project.currentFrame / Math.max(1, project.fps)).toFixed(2);

  const frameFromClientX = (clientX: number) => {
    const el = scrubRef.current;
    if (!el) return project.currentFrame;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    return Math.max(0, Math.min(project.totalFrames, Math.round(x / zoom)));
  };

  const handleRulerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    onFrameChange(frameFromClientX(e.clientX));
  };

  const handleRulerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    onFrameChange(frameFromClientX(e.clientX));
  };

  const handleRulerUp = () => {
    draggingRef.current = false;
  };

  const stepTicks: number[] = [];
  const tickStep = zoom >= 8 ? 6 : zoom >= 4 ? 12 : 24;
  for (let f = 0; f <= project.totalFrames; f += tickStep) {
    stepTicks.push(f);
  }

  return (
    <section
      className="bg-[#12161d] border-t border-white/10 flex flex-col shrink-0"
      aria-label="Animation timeline"
      data-testid="timeline-panel"
    >
      {/* Transport Bar */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 border-b border-white/8">
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={onStop}
            className="hidden sm:flex h-8 w-8 rounded-md items-center justify-center text-[#b7c0cf] hover:bg-white/8 hover:text-white transition-colors"
            aria-label="Restart timeline"
            title="Restart"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onFrameChange(Math.max(0, project.currentFrame - 1))}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-md flex items-center justify-center text-[#b7c0cf] hover:bg-white/8 hover:text-white transition-colors"
            aria-label="Previous frame"
            title="Previous frame"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className={`h-7 sm:h-8 px-2.5 sm:px-3 rounded-md flex items-center gap-1 sm:gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isPlaying
                ? 'bg-[#f59e0b] text-[#0d1015]'
                : 'bg-[#f59e0b]/90 hover:bg-[#f59e0b] text-[#0d1015]'
            }`}
            aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={onStop}
            className="hidden sm:flex h-8 w-8 rounded-md items-center justify-center text-[#b7c0cf] hover:bg-white/8 hover:text-white transition-colors"
            aria-label="Stop animation"
            title="Stop"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onFrameChange(Math.min(project.totalFrames, project.currentFrame + 1))}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-md flex items-center justify-center text-[#b7c0cf] hover:bg-white/8 hover:text-white transition-colors"
            aria-label="Next frame"
            title="Next frame"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            className={`hidden sm:flex h-8 w-8 rounded-md items-center justify-center transition-colors ${
              project.loop ? 'text-[#f59e0b] bg-[#f59e0b]/15' : 'text-[#8b95a7] hover:bg-white/8'
            }`}
            aria-label="Toggle loop playback"
            title="Loop"
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 font-mono-num text-[11px] shrink-0">
          <div className="px-1.5 sm:px-2 py-1 rounded bg-[#0d1015] border border-white/10 text-[#eef1f6] whitespace-nowrap" data-testid="frame-counter">
            <span className="text-[#f59e0b] font-semibold">F {project.currentFrame}</span>
            <span className="text-white/35"> / {project.totalFrames}</span>
            <span className="hidden sm:inline text-[#8b95a7] ml-2">{sec}s</span>
          </div>

          <label className="hidden md:flex items-center gap-1.5 text-[#8b95a7]">
            <span>FPS</span>
            <select
              aria-label="Timeline FPS"
              value={project.fps}
              onChange={(e) => onFpsChange(Number(e.target.value) as FpsOption)}
              className="bg-[#0d1015] border border-white/10 rounded px-1.5 py-1 text-[#eef1f6] text-[11px]"
            >
              {FPS_OPTIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>

          <label className="hidden lg:flex items-center gap-1.5 text-[#8b95a7]">
            <span>Spd</span>
            <select
              aria-label="Playback speed"
              value={project.playbackSpeed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              className="bg-[#0d1015] border border-white/10 rounded px-1.5 py-1 text-[#eef1f6] text-[11px]"
            >
              {[0.25, 0.5, 1, 1.5, 2].map((s) => (
                <option key={s} value={s}>{s}x</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={onAddKeyframe}
            className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-[#eef1f6] text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
            aria-label="Add keyframe at current frame"
          >
            <Plus className="w-3.5 h-3.5 text-[#f59e0b]" />
            <span className="hidden sm:inline">Key</span>
          </button>
          <button
            type="button"
            onClick={onDuplicateKeyframe}
            disabled={!selectedKeyframeId}
            className="hidden sm:flex h-8 w-8 rounded-md items-center justify-center text-[#b7c0cf] hover:bg-white/8 disabled:opacity-30"
            aria-label="Duplicate selected keyframe"
            title="Duplicate keyframe"
          >
            <Diamond className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCopyKeyframe}
            disabled={!selectedKeyframeId}
            className="hidden md:flex h-8 w-8 rounded-md items-center justify-center text-[#b7c0cf] hover:bg-white/8 disabled:opacity-30"
            aria-label="Copy keyframe"
            title="Copy keyframe"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          {copiedKeyframe && (
            <button
              type="button"
              onClick={onPasteKeyframe}
              className="hidden md:flex h-8 px-2 rounded-md bg-[#f59e0b]/20 text-[#f59e0b] text-[11px] font-medium items-center whitespace-nowrap"
              aria-label="Paste keyframe"
            >
              Paste
            </button>
          )}
          <button
            type="button"
            onClick={onDeleteKeyframe}
            disabled={!selectedKeyframeId}
            className="hidden sm:flex h-8 w-8 rounded-md items-center justify-center text-[#b7c0cf] hover:bg-red-500/20 hover:text-red-300 disabled:opacity-30"
            aria-label="Delete selected keyframe"
            title="Delete keyframe"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <div className="hidden sm:block w-px h-5 bg-white/10 mx-1" />

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-md flex items-center justify-center text-[#b7c0cf] hover:bg-white/8 disabled:opacity-30"
            aria-label="Undo"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-md flex items-center justify-center text-[#b7c0cf] hover:bg-white/8 disabled:opacity-30"
            aria-label="Redo"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(2, z - 1))}
            className="hidden lg:flex h-8 w-7 rounded-md items-center justify-center text-[#8b95a7] hover:bg-white/8"
            aria-label="Zoom out timeline"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(12, z + 1))}
            className="hidden lg:flex h-8 w-7 rounded-md items-center justify-center text-[#8b95a7] hover:bg-white/8"
            aria-label="Zoom in timeline"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleExpanded}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-md flex items-center justify-center text-[#8b95a7] hover:bg-white/8 hover:text-white"
            aria-label={expanded ? 'Collapse timeline tracks' : 'Expand timeline tracks'}
            title={expanded ? 'Collapse tracks' : 'Expand tracks'}
          >
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Multi-Track Lanes */}
      {expanded && (
        <div className="flex max-h-[188px] sm:max-h-48 overflow-hidden">
          {/* Track Headers */}
          <div className="w-36 sm:w-44 shrink-0 border-r border-white/10 bg-[#10141b] flex flex-col overflow-y-auto">
            <div className="h-6 border-b border-white/8 px-2.5 flex items-center text-[10px] font-medium text-[#8b95a7]">
              Tracks ({project.tracks.length + (project.audioClips.length > 0 ? 1 : 0)})
            </div>
            {project.tracks.map((track) => {
              const active = track.id === selectedTrackId;
              return (
                <div
                  key={track.id}
                  className={`h-8 px-2 flex items-center justify-between gap-1 border-b border-white/6 text-[11px] ${
                    active ? 'bg-[#f59e0b]/12 text-[#eef1f6]' : 'text-[#b7c0cf] hover:bg-white/4'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrack(track.id)}
                    className="truncate text-left flex-1 font-medium"
                  >
                    {track.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTrackMute(track.id)}
                    className={`p-1 rounded hover:bg-white/10 ${track.muted ? 'text-red-400' : 'text-[#738096]'}`}
                    aria-label={track.muted ? `Unmute ${track.label}` : `Mute ${track.label}`}
                  >
                    {track.muted ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTrackLock(track.id)}
                    className={`p-1 rounded hover:bg-white/10 ${track.locked ? 'text-[#f59e0b]' : 'text-[#738096]'}`}
                    aria-label={track.locked ? `Unlock ${track.label}` : `Lock ${track.label}`}
                  >
                    {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                </div>
              );
            })}
            {project.audioClips.length > 0 && (
              <div className="h-8 px-2.5 flex items-center text-[11px] text-[#7cc2b2] border-b border-white/6 truncate">
                Audio · Lip-Sync
              </div>
            )}
          </div>

          {/* Scrollable Ruler & Lanes */}
          <div className="flex-1 overflow-x-auto overflow-y-auto relative bg-[#0f131a]">
            <div style={{ width: timelineWidth }} className="relative">
              {/* Frame Ruler */}
              <div
                ref={scrubRef}
                onPointerDown={handleRulerDown}
                onPointerMove={handleRulerMove}
                onPointerUp={handleRulerUp}
                className="h-6 border-b border-white/10 relative cursor-ew-resize bg-[#141922] sticky top-0 z-10 touch-none"
                role="slider"
                aria-label="Timeline playhead scrubber"
                aria-valuemin={0}
                aria-valuemax={project.totalFrames}
                aria-valuenow={project.currentFrame}
              >
                {stepTicks.map((f) => (
                  <div
                    key={f}
                    style={{ left: f * zoom }}
                    className="absolute top-0 bottom-0 border-l border-white/15 pl-1 text-[10px] font-mono-num text-[#8b95a7] flex items-center"
                  >
                    {f}
                  </div>
                ))}
              </div>

              {/* Track Rows */}
              {project.tracks.map((track) => (
                <div
                  key={track.id}
                  onClick={() => onSelectTrack(track.id)}
                  className={`h-8 border-b border-white/6 relative ${
                    track.muted ? 'opacity-40' : ''
                  }`}
                >
                  {/* Layered Motion Clips */}
                  {track.clips.map((clip) => (
                    <div
                      key={clip.id}
                      style={{
                        left: clip.startFrame * zoom,
                        width: Math.max(18, clip.durationFrames * zoom),
                      }}
                      className="absolute top-1 bottom-1 rounded bg-[#2c5364] border border-[#568ca3]/60 px-1.5 flex items-center text-[10px] text-[#e8f3f7] overflow-hidden whitespace-nowrap"
                      title={`${clip.label} (${clip.startFrame}–${clip.startFrame + clip.durationFrames})`}
                    >
                      <span className="truncate">{clip.label}</span>
                    </div>
                  ))}
                  {/* Keyframe Diamonds */}
                  {track.keyframes.map((kf) => {
                    const isSel = kf.id === selectedKeyframeId;
                    return (
                      <button
                        key={kf.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectKeyframe(track.id, kf.id);
                          onFrameChange(kf.frame);
                        }}
                        style={{ left: kf.frame * zoom - 6 }}
                        className={`absolute top-1/2 -translate-y-1/2 w-3 h-3 rotate-45 border transition-transform ${
                          isSel
                            ? 'bg-[#f59e0b] border-white scale-125 z-10'
                            : 'bg-[#e8b44c] border-[#0d1015] hover:scale-110'
                        }`}
                        aria-label={`${track.label} keyframe at frame ${kf.frame}`}
                        title={`Frame ${kf.frame}`}
                      />
                    );
                  })}
                </div>
              ))}

              {/* Audio & Lip-Sync Track */}
              {project.audioClips.length > 0 && (
                <div className="h-8 border-b border-white/6 relative">
                  {project.audioClips.map((aud) => (
                    <div
                      key={aud.id}
                      style={{
                        left: aud.startFrame * zoom,
                        width: Math.max(24, aud.durationFrames * zoom),
                      }}
                      className={`absolute rounded px-1.5 flex items-center text-[10px] overflow-hidden whitespace-nowrap ${
                        aud.category === 'dialogue'
                          ? 'top-0.5 h-[14px] bg-[#2f6f63] border border-[#61c2ae]/80 text-[#eefbf7] z-10'
                          : 'bottom-0.5 h-[12px] bg-[#1e3745] border border-[#45728c]/60 text-[#b7d6e6] z-0'
                      }`}
                    >
                      <span className="truncate">
                        {aud.name}
                        {aud.visemes.length > 0 ? ` (${aud.visemes.length}v)` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Playhead Line */}
              <div
                style={{ left: project.currentFrame * zoom }}
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#f59e0b] z-20"
              >
                <div className="w-2.5 h-2.5 bg-[#f59e0b] -ml-[4px] rotate-45 -mt-0.5" />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
