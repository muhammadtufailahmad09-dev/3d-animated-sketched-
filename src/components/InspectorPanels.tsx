import { useMemo, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  AccessoryStyle,
  BoneName,
  CharacterLod,
  CharacterState,
  ExpressionPreset,
  FacialControls,
  HairStyle,
  MotionPreset,
  OutfitStyle,
  PropType,
  RetargetMapping,
  RigMode,
  StudioProject,
} from '../types/studio';
import {
  EXPRESSION_CATEGORIES,
  EXPRESSION_PRESETS,
  MOTION_CATEGORIES,
  MOTION_PRESETS,
  NEUTRAL_FACE,
} from '../engine/presets';
import { ALL_BONES, retargetPose } from '../engine/animation';

/* ─── SCENE & CITY PANEL ──────────────────────────────────────────── */
interface ScenePanelProps {
  project: StudioProject;
  selectedId: string | null;
  onSelect: (type: 'character' | 'object', id: string) => void;
  onJumpLocation: (locId: string) => void;
  onAddObject: (type: PropType) => void;
  onDeleteObject: (id: string) => void;
  onToggleObjectVisible: (id: string) => void;
  onUpdateObject: (id: string, patch: { name?: string; color?: string; position?: { x: number; y: number; z: number }; rotationY?: number; scale?: number }) => void;
}

const PROP_CHOICES: Array<{ type: PropType; label: string }> = [
  { type: 'building_tower', label: 'Tower' },
  { type: 'shop', label: 'Shop' },
  { type: 'cafe', label: 'Cafe' },
  { type: 'house', label: 'House' },
  { type: 'tree', label: 'Tree' },
  { type: 'streetlight', label: 'Lamp' },
  { type: 'bench', label: 'Bench' },
  { type: 'car', label: 'Car' },
  { type: 'fountain', label: 'Fountain' },
  { type: 'cat', label: 'Cat' },
  { type: 'box', label: 'Crate' },
];

export function ScenePanel({
  project,
  selectedId,
  onSelect,
  onJumpLocation,
  onAddObject,
  onDeleteObject,
  onToggleObjectVisible,
  onUpdateObject,
}: ScenePanelProps) {
  const selObj = project.objects.find((o) => o.id === selectedId);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-semibold text-[#eef1f6] mb-2">City Locations</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {project.locations.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => onJumpLocation(loc.id)}
              className="px-2.5 py-2 rounded-md bg-white/5 hover:bg-white/10 border border-white/8 text-[11px] text-[#dce2ec] text-left truncate"
            >
              {loc.name}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-white/8 pt-3">
        <h3 className="text-xs font-semibold text-[#eef1f6] mb-2">Add City Object</h3>
        <div className="flex flex-wrap gap-1.5">
          {PROP_CHOICES.map((p) => (
            <button
              key={p.type}
              type="button"
              onClick={() => onAddObject(p.type)}
              className="px-2 py-1.5 rounded bg-white/6 hover:bg-[#f59e0b]/20 hover:text-[#f59e0b] text-[11px] text-[#c7d0de] flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {selObj && (
        <div className="border-t border-white/8 pt-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#f59e0b]">{selObj.name}</h3>
            <button
              type="button"
              onClick={() => onDeleteObject(selObj.id)}
              className="p-1.5 rounded text-red-400 hover:bg-red-500/15"
              aria-label={`Delete ${selObj.name}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <label className="block text-[11px] text-[#8b95a7]">
            Primary Color
            <input
              type="color"
              value={selObj.color}
              onChange={(e) => onUpdateObject(selObj.id, { color: e.target.value })}
              className="mt-1 w-full h-8 rounded bg-[#0d1015] border border-white/10 cursor-pointer"
            />
          </label>
          <SliderRow
            label="Position X"
            min={-25}
            max={25}
            step={0.2}
            value={selObj.position.x}
            onChange={(x) => onUpdateObject(selObj.id, { position: { ...selObj.position, x } })}
          />
          <SliderRow
            label="Position Z"
            min={-25}
            max={20}
            step={0.2}
            value={selObj.position.z}
            onChange={(z) => onUpdateObject(selObj.id, { position: { ...selObj.position, z } })}
          />
          <SliderRow
            label="Rotation Y"
            min={-Math.PI}
            max={Math.PI}
            step={0.05}
            value={selObj.rotation.y}
            onChange={(rotationY) => onUpdateObject(selObj.id, { rotationY })}
          />
          <SliderRow
            label="Scale"
            min={0.4}
            max={2.2}
            step={0.05}
            value={selObj.scale.x}
            onChange={(scale) => onUpdateObject(selObj.id, { scale })}
          />
        </div>
      )}

      <div className="border-t border-white/8 pt-3">
        <h3 className="text-xs font-semibold text-[#eef1f6] mb-2">
          Scene Hierarchy ({project.characters.length + project.objects.length})
        </h3>
        <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
          {project.characters.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect('character', c.id)}
              className={`w-full px-2.5 py-2 rounded text-left text-xs flex items-center justify-between ${
                selectedId === c.id ? 'bg-[#f59e0b]/18 text-[#eef1f6]' : 'hover:bg-white/5 text-[#b7c0cf]'
              }`}
            >
              <span className="truncate font-medium">{c.name}</span>
              <span className="text-[10px] text-[#8b95a7]">Actor</span>
            </button>
          ))}
          {project.objects.map((o) => (
            <div
              key={o.id}
              className={`px-2 py-1.5 rounded text-xs flex items-center justify-between gap-1 ${
                selectedId === o.id ? 'bg-[#f59e0b]/18 text-[#eef1f6]' : 'hover:bg-white/5 text-[#b7c0cf]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect('object', o.id)}
                className="flex-1 text-left truncate"
              >
                {o.name}
              </button>
              <button
                type="button"
                onClick={() => onToggleObjectVisible(o.id)}
                className="p-1 text-[#8b95a7] hover:text-white"
                aria-label={o.visible ? `Hide ${o.name}` : `Show ${o.name}`}
              >
                {o.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── CHARACTER CREATION & CUSTOMIZATION PANEL ───────────────────── */
interface CastPanelProps {
  project: StudioProject;
  selectedChar: CharacterState | undefined;
  onSelectChar: (id: string) => void;
  onAddChar: () => void;
  onDuplicateChar: (id: string) => void;
  onDeleteChar: (id: string) => void;
  onUpdateChar: (id: string, patch: Partial<CharacterState>) => void;
  onUpdateAppearance: (id: string, patch: Partial<CharacterState['appearance']>) => void;
}

const HAIR_STYLES: HairStyle[] = ['short', 'bob', 'spiky', 'bun', 'ponytail', 'afro', 'cap', 'bald'];
const OUTFIT_STYLES: OutfitStyle[] = ['casual', 'jacket', 'suit', 'hoodie', 'sport', 'dress'];
const ACCESSORY_STYLES: AccessoryStyle[] = ['none', 'glasses', 'headphones', 'backpack', 'hat'];
const LOD_LEVELS: CharacterLod[] = ['low', 'medium', 'high'];

export function CastPanel({
  project,
  selectedChar,
  onSelectChar,
  onAddChar,
  onDuplicateChar,
  onDeleteChar,
  onUpdateChar,
  onUpdateAppearance,
}: CastPanelProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[#eef1f6]">Characters ({project.characters.length})</h3>
        <button
          type="button"
          onClick={onAddChar}
          className="px-2.5 py-1.5 rounded bg-[#f59e0b] text-[#0d1015] text-xs font-semibold flex items-center gap-1"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>

      <div className="space-y-1.5">
        {project.characters.map((c) => {
          const active = c.id === selectedChar?.id;
          return (
            <div
              key={c.id}
              className={`px-2.5 py-2 rounded-md border flex items-center justify-between gap-2 ${
                active
                  ? 'bg-[#f59e0b]/12 border-[#f59e0b]/50 text-[#eef1f6]'
                  : 'bg-white/3 border-white/8 text-[#b7c0cf]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectChar(c.id)}
                className="flex-1 text-left text-xs font-medium truncate"
              >
                {c.name}
                <span className="ml-1.5 text-[10px] text-[#8b95a7]">{c.appearance.lod.toUpperCase()}</span>
              </button>
              <button
                type="button"
                onClick={() => onDuplicateChar(c.id)}
                className="p-1 text-[#8b95a7] hover:text-white"
                aria-label={`Duplicate ${c.name}`}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {project.characters.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteChar(c.id)}
                  className="p-1 text-red-400 hover:bg-red-500/15 rounded"
                  aria-label={`Delete ${c.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {selectedChar && (
        <div className="border-t border-white/8 pt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-[#8b95a7]">
              Name
              <input
                type="text"
                value={selectedChar.name}
                onChange={(e) => onUpdateChar(selectedChar.id, { name: e.target.value })}
                className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
              />
            </label>
            <label className="text-[11px] text-[#8b95a7]">
              LOD Detail
              <select
                value={selectedChar.appearance.lod}
                onChange={(e) => onUpdateAppearance(selectedChar.id, { lod: e.target.value as CharacterLod })}
                className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
              >
                {LOD_LEVELS.map((l) => (
                  <option key={l} value={l}>{l.toUpperCase()}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-[#8b95a7]">
              Hairstyle
              <select
                value={selectedChar.appearance.hairStyle}
                onChange={(e) => onUpdateAppearance(selectedChar.id, { hairStyle: e.target.value as HairStyle })}
                className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-1.5 py-1.5 text-[11px] text-[#eef1f6]"
              >
                {HAIR_STYLES.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
            </label>
            <label className="text-[11px] text-[#8b95a7]">
              Outfit
              <select
                value={selectedChar.appearance.outfitStyle}
                onChange={(e) => onUpdateAppearance(selectedChar.id, { outfitStyle: e.target.value as OutfitStyle })}
                className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-1.5 py-1.5 text-[11px] text-[#eef1f6]"
              >
                {OUTFIT_STYLES.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="text-[11px] text-[#8b95a7]">
              Accessory
              <select
                value={selectedChar.appearance.accessory}
                onChange={(e) => onUpdateAppearance(selectedChar.id, { accessory: e.target.value as AccessoryStyle })}
                className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-1.5 py-1.5 text-[11px] text-[#eef1f6]"
              >
                {ACCESSORY_STYLES.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <ColorChip label="Skin" value={selectedChar.appearance.skinColor} onChange={(skinColor) => onUpdateAppearance(selectedChar.id, { skinColor })} />
            <ColorChip label="Hair" value={selectedChar.appearance.hairColor} onChange={(hairColor) => onUpdateAppearance(selectedChar.id, { hairColor })} />
            <ColorChip label="Top" value={selectedChar.appearance.shirtColor} onChange={(shirtColor) => onUpdateAppearance(selectedChar.id, { shirtColor })} />
            <ColorChip label="Pants" value={selectedChar.appearance.pantsColor} onChange={(pantsColor) => onUpdateAppearance(selectedChar.id, { pantsColor })} />
          </div>

          <div className="space-y-2 border-t border-white/8 pt-2.5">
            <SliderRow
              label="Height"
              min={0.75}
              max={1.3}
              step={0.02}
              value={selectedChar.appearance.heightScale}
              onChange={(heightScale) => onUpdateAppearance(selectedChar.id, { heightScale })}
            />
            <SliderRow
              label="Build"
              min={0.75}
              max={1.3}
              step={0.02}
              value={selectedChar.appearance.buildScale}
              onChange={(buildScale) => onUpdateAppearance(selectedChar.id, { buildScale })}
            />
            <SliderRow
              label="Head Scale"
              min={0.75}
              max={1.35}
              step={0.02}
              value={selectedChar.appearance.headScale}
              onChange={(headScale) => onUpdateAppearance(selectedChar.id, { headScale })}
            />
          </div>

          <div className="space-y-2 border-t border-white/8 pt-2.5">
            <h4 className="text-[11px] font-medium text-[#b7c0cf]">Transform</h4>
            <SliderRow
              label="Position X"
              min={-10}
              max={10}
              step={0.1}
              value={selectedChar.position.x}
              onChange={(x) => onUpdateChar(selectedChar.id, { position: { ...selectedChar.position, x } })}
            />
            <SliderRow
              label="Position Z"
              min={-10}
              max={10}
              step={0.1}
              value={selectedChar.position.z}
              onChange={(z) => onUpdateChar(selectedChar.id, { position: { ...selectedChar.position, z } })}
            />
            <SliderRow
              label="Rotate Y"
              min={-Math.PI}
              max={Math.PI}
              step={0.05}
              value={selectedChar.rotation.y}
              onChange={(y) => onUpdateChar(selectedChar.id, { rotation: { ...selectedChar.rotation, y } })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── MOTION LIBRARY PANEL (216 REAL PRESETS) ─────────────────────── */
interface MotionPanelProps {
  selectedChar: CharacterState | undefined;
  installedPackIds: string[];
  onApplyMotion: (preset: MotionPreset, options: { speed: number; intensity: number; loop: boolean; durationFrames: number }) => void;
}

export function MotionPanel({ selectedChar, installedPackIds, onApplyMotion }: MotionPanelProps) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [speed, setSpeed] = useState(1);
  const [intensity, setIntensity] = useState(1);
  const [loop, setLoop] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOTION_PRESETS.filter((m) => {
      if (category !== 'All' && m.category !== category) return false;
      if (!installedPackIds.includes(m.packId)) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, query, installedPackIds]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[#eef1f6]">Motion Library</h3>
        <span className="text-[11px] font-mono-num text-[#8b95a7]">{filtered.length} / {MOTION_PRESETS.length}</span>
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#8b95a7] absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search walks, dances, waves..."
          aria-label="Search motion presets"
          className="w-full bg-[#0d1015] border border-white/10 rounded-md pl-8 pr-2.5 py-2 text-xs text-[#eef1f6] placeholder:text-[#6c7689]"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {MOTION_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-2 py-1 rounded text-[11px] whitespace-nowrap shrink-0 ${
              category === cat
                ? 'bg-[#f59e0b] text-[#0d1015] font-semibold'
                : 'bg-white/6 text-[#b7c0cf] hover:bg-white/12'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 border-y border-white/8 py-2.5">
        <SliderRow label="Speed" min={0.3} max={2.2} step={0.1} value={speed} onChange={setSpeed} />
        <SliderRow label="Intensity" min={0.2} max={1.5} step={0.05} value={intensity} onChange={setIntensity} />
        <label className="col-span-2 flex items-center gap-2 text-[11px] text-[#b7c0cf]">
          <input
            type="checkbox"
            checked={loop}
            onChange={(e) => setLoop(e.target.checked)}
            className="accent-[#f59e0b]"
          />
          Loop clip on timeline
        </label>
      </div>

      <div className="grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1">
        {filtered.map((preset) => {
          const isActive = selectedChar?.activeMotionId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={!selectedChar}
              onClick={() =>
                onApplyMotion(preset, {
                  speed,
                  intensity,
                  loop,
                  durationFrames: Math.max(24, Math.round(preset.durationFrames * 2)),
                })
              }
              className={`px-2.5 py-2 rounded-md border text-left transition-colors ${
                isActive
                  ? 'bg-[#f59e0b]/16 border-[#f59e0b]/60 text-[#eef1f6]'
                  : 'bg-white/3 border-white/8 text-[#d0d7e3] hover:bg-white/8'
              }`}
            >
              <div className="text-[11px] font-medium truncate">{preset.name}</div>
              <div className="text-[10px] text-[#8b95a7] truncate">
                {preset.category} · {preset.durationFrames}f
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─── FACIAL EXPRESSION PANEL (112 PRESETS + 13 CONTROLS) ──────────── */
interface FacePanelProps {
  selectedChar: CharacterState | undefined;
  onApplyExpression: (expr: ExpressionPreset) => void;
  onUpdateFace: (patch: Partial<FacialControls>) => void;
  onSaveFaceKeyframe: () => void;
}

const FACE_CONTROLS: Array<{ key: keyof FacialControls; label: string; min: number; max: number }> = [
  { key: 'browLeft', label: 'Left Eyebrow', min: -1, max: 1 },
  { key: 'browRight', label: 'Right Eyebrow', min: -1, max: 1 },
  { key: 'eyeX', label: 'Eye Look X', min: -1, max: 1 },
  { key: 'eyeY', label: 'Eye Look Y', min: -1, max: 1 },
  { key: 'blink', label: 'Eye Blink', min: 0, max: 1 },
  { key: 'eyelid', label: 'Eyelid Position', min: -1, max: 1 },
  { key: 'pupilDir', label: 'Pupil Direction', min: -1, max: 1 },
  { key: 'jawOpen', label: 'Jaw Opening', min: 0, max: 1 },
  { key: 'mouthWidth', label: 'Mouth Width', min: -1, max: 1 },
  { key: 'upperLip', label: 'Upper Lip', min: -1, max: 1 },
  { key: 'lowerLip', label: 'Lower Lip', min: -1, max: 1 },
  { key: 'smile', label: 'Smile Intensity', min: 0, max: 1 },
  { key: 'frown', label: 'Frown Intensity', min: 0, max: 1 },
  { key: 'cheek', label: 'Cheek Lift', min: 0, max: 1 },
];

export function FacePanel({
  selectedChar,
  onApplyExpression,
  onUpdateFace,
  onSaveFaceKeyframe,
}: FacePanelProps) {
  const [cat, setCat] = useState('All');
  const [mode, setMode] = useState<'presets' | 'manual'>('presets');

  const filtered = useMemo(() => {
    if (cat === 'All') return EXPRESSION_PRESETS;
    return EXPRESSION_PRESETS.filter((e) => e.category === cat);
  }, [cat]);

  if (!selectedChar) {
    return <p className="text-xs text-[#8b95a7]">Select a character to edit facial animation.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex bg-[#0d1015] p-0.5 rounded-md border border-white/10">
          <button
            type="button"
            onClick={() => setMode('presets')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded ${mode === 'presets' ? 'bg-[#f59e0b] text-[#0d1015]' : 'text-[#8b95a7]'}`}
          >
            Presets ({EXPRESSION_PRESETS.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded ${mode === 'manual' ? 'bg-[#f59e0b] text-[#0d1015]' : 'text-[#8b95a7]'}`}
          >
            Manual (14)
          </button>
        </div>
        <button
          type="button"
          onClick={onSaveFaceKeyframe}
          className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 text-[11px] text-[#eef1f6]"
        >
          Key Face
        </button>
      </div>

      {mode === 'presets' ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {EXPRESSION_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`px-2 py-1 rounded text-[11px] whitespace-nowrap shrink-0 ${
                  cat === c ? 'bg-[#f59e0b] text-[#0d1015] font-semibold' : 'bg-white/6 text-[#b7c0cf]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5 max-h-80 overflow-y-auto pr-1">
            {filtered.map((expr) => (
              <button
                key={expr.id}
                type="button"
                onClick={() => onApplyExpression(expr)}
                className={`px-2.5 py-2 rounded-md border text-left ${
                  selectedChar.activeExpressionId === expr.id
                    ? 'bg-[#f59e0b]/16 border-[#f59e0b]/60 text-[#eef1f6]'
                    : 'bg-white/3 border-white/8 text-[#d0d7e3] hover:bg-white/8'
                }`}
              >
                <div className="text-[11px] font-medium truncate">{expr.name}</div>
                <div className="text-[10px] text-[#8b95a7]">{expr.category}</div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => onUpdateFace({ ...NEUTRAL_FACE })}
            className="w-full py-1.5 rounded bg-white/6 hover:bg-white/12 text-[11px] text-[#b7c0cf]"
          >
            Reset to Neutral Face
          </button>
          {FACE_CONTROLS.map((ctrl) => (
            <SliderRow
              key={ctrl.key}
              label={ctrl.label}
              min={ctrl.min}
              max={ctrl.max}
              step={0.02}
              value={selectedChar.face[ctrl.key]}
              onChange={(v) => onUpdateFace({ [ctrl.key]: v })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── RIG, IK & MOTION RETARGETING PANEL ─────────────────────────── */
interface RigIKPanelProps {
  project: StudioProject;
  selectedChar: CharacterState | undefined;
  showRig: boolean;
  rigMode: RigMode;
  onToggleRig: () => void;
  onChangeRigMode: (m: RigMode) => void;
  onUpdateBone: (bone: BoneName, angles: { x: number; y: number; z: number }) => void;
  onToggleIK: (enabled: boolean) => void;
  onUpdateIKTarget: (limb: 'leftHand' | 'rightHand', target: { x: number; y: number; z: number }) => void;
  onApplyPose: (poseId: string) => void;
  onSavePose: (name: string) => void;
  onRetargetPose: (targetCharId: string, mapping: RetargetMapping) => void;
}

export function RigIKPanel({
  project,
  selectedChar,
  showRig,
  rigMode,
  onToggleRig,
  onChangeRigMode,
  onUpdateBone,
  onToggleIK,
  onUpdateIKTarget,
  onApplyPose,
  onSavePose,
  onRetargetPose,
}: RigIKPanelProps) {
  const [bone, setBone] = useState<BoneName>('rightShoulder');
  const [poseName, setPoseName] = useState('');
  const [targetId, setTargetId] = useState(project.characters[1]?.id ?? project.characters[0]?.id ?? '');
  const [propScale, setPropScale] = useState(1.0);

  if (!selectedChar) {
    return <p className="text-xs text-[#8b95a7]">Select a character to edit rig & IK.</p>;
  }

  const angles = selectedChar.pose[bone] ?? { x: 0, y: 0, z: 0 };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex bg-[#0d1015] p-0.5 rounded-md border border-white/10">
          <button
            type="button"
            onClick={() => {
              onChangeRigMode('fk');
              onToggleIK(false);
            }}
            className={`px-3 py-1 text-[11px] font-medium rounded ${rigMode === 'fk' ? 'bg-[#f59e0b] text-[#0d1015]' : 'text-[#8b95a7]'}`}
          >
            FK Mode
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeRigMode('ik');
              onToggleIK(true);
            }}
            className={`px-3 py-1 text-[11px] font-medium rounded ${rigMode === 'ik' ? 'bg-[#f59e0b] text-[#0d1015]' : 'text-[#8b95a7]'}`}
          >
            IK Mode
          </button>
        </div>
        <button
          type="button"
          onClick={onToggleRig}
          className={`px-2.5 py-1 rounded text-[11px] border ${
            showRig ? 'border-[#f59e0b] text-[#f59e0b] bg-[#f59e0b]/12' : 'border-white/12 text-[#b7c0cf]'
          }`}
        >
          {showRig ? 'Hide Rig' : 'Show Rig'}
        </button>
      </div>

      {rigMode === 'fk' ? (
        <div className="space-y-2.5">
          <label className="block text-[11px] text-[#8b95a7]">
            Active Bone
            <select
              value={bone}
              onChange={(e) => setBone(e.target.value as BoneName)}
              className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
            >
              {ALL_BONES.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </label>
          <SliderRow
            label="Pitch (X)"
            min={-2.6}
            max={2.6}
            step={0.04}
            value={angles.x}
            onChange={(x) => onUpdateBone(bone, { ...angles, x })}
          />
          <SliderRow
            label="Yaw (Y)"
            min={-2.2}
            max={2.2}
            step={0.04}
            value={angles.y}
            onChange={(y) => onUpdateBone(bone, { ...angles, y })}
          />
          <SliderRow
            label="Roll (Z)"
            min={-2.6}
            max={2.6}
            step={0.04}
            value={angles.z}
            onChange={(z) => onUpdateBone(bone, { ...angles, z })}
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-[11px] text-[#8b95a7]">Analytical two-bone IK solver adjusts shoulder & elbow automatically.</p>
          <h4 className="text-[11px] font-medium text-[#eef1f6]">Right Hand Target</h4>
          <SliderRow
            label="Right X"
            min={-0.6}
            max={0.8}
            step={0.02}
            value={selectedChar.ikTargets.rightHand.x}
            onChange={(x) => onUpdateIKTarget('rightHand', { ...selectedChar.ikTargets.rightHand, x })}
          />
          <SliderRow
            label="Right Y"
            min={0.6}
            max={1.9}
            step={0.02}
            value={selectedChar.ikTargets.rightHand.y}
            onChange={(y) => onUpdateIKTarget('rightHand', { ...selectedChar.ikTargets.rightHand, y })}
          />
          <SliderRow
            label="Right Z"
            min={-0.3}
            max={0.75}
            step={0.02}
            value={selectedChar.ikTargets.rightHand.z}
            onChange={(z) => onUpdateIKTarget('rightHand', { ...selectedChar.ikTargets.rightHand, z })}
          />
          <h4 className="text-[11px] font-medium text-[#eef1f6] pt-1">Left Hand Target</h4>
          <SliderRow
            label="Left Y"
            min={0.6}
            max={1.9}
            step={0.02}
            value={selectedChar.ikTargets.leftHand.y}
            onChange={(y) => onUpdateIKTarget('leftHand', { ...selectedChar.ikTargets.leftHand, y })}
          />
        </div>
      )}

      <div className="border-t border-white/8 pt-3 space-y-2">
        <h4 className="text-xs font-semibold text-[#eef1f6]">Pose Presets</h4>
        <div className="flex flex-wrap gap-1.5">
          {project.posePresets.map((pp) => (
            <button
              key={pp.id}
              type="button"
              onClick={() => onApplyPose(pp.id)}
              className="px-2 py-1 rounded bg-white/6 hover:bg-white/14 text-[11px] text-[#d0d7e3]"
            >
              {pp.name}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 pt-1">
          <input
            type="text"
            value={poseName}
            onChange={(e) => setPoseName(e.target.value)}
            placeholder="Save current pose..."
            className="flex-1 bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
          />
          <button
            type="button"
            onClick={() => {
              if (!poseName.trim()) return;
              onSavePose(poseName.trim());
              setPoseName('');
            }}
            className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/18 text-xs text-[#eef1f6]"
          >
            Save
          </button>
        </div>
      </div>

      <div className="border-t border-white/8 pt-3 space-y-2">
        <h4 className="text-xs font-semibold text-[#eef1f6]">Motion Retargeting</h4>
        <label className="block text-[11px] text-[#8b95a7]">
          Target Character
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="mt-1 w-full bg-[#0d1015] border border-white/10 rounded px-2 py-1.5 text-xs text-[#eef1f6]"
          >
            {project.characters
              .filter((c) => c.id !== selectedChar.id)
              .map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.rigType})</option>
              ))}
          </select>
        </label>
        <SliderRow label="Proportion Scale" min={0.6} max={1.5} step={0.05} value={propScale} onChange={setPropScale} />
        <button
          type="button"
          disabled={!targetId || targetId === selectedChar.id}
          onClick={() => {
            const target = project.characters.find((c) => c.id === targetId);
            if (!target) return;
            const boneMap: Record<string, string> = {};
            ALL_BONES.forEach((b) => { boneMap[b] = b; });
            // Validate retargeting through pure solver
            retargetPose(selectedChar.pose, {
              sourceRig: selectedChar.rigType,
              targetRig: target.rigType,
              proportionScale: propScale,
              rootMotionScale: 1,
              boneMap,
            });
            onRetargetPose(target.id, {
              sourceRig: selectedChar.rigType,
              targetRig: target.rigType,
              proportionScale: propScale,
              rootMotionScale: 1,
              boneMap,
            });
          }}
          className="w-full py-2 rounded bg-white/8 hover:bg-[#f59e0b]/20 hover:text-[#f59e0b] text-xs font-medium text-[#dce2ec] disabled:opacity-35"
        >
          Retarget Pose to Target Actor
        </button>
      </div>
    </div>
  );
}

/* ─── SHARED COMPACT INPUTS ───────────────────────────────────────── */
export function SliderRow({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block space-y-0.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#a5b0c2]">{label}</span>
        <span className="font-mono-num text-[#eef1f6]">{Number(value).toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
      />
    </label>
  );
}

function ColorChip({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="flex flex-col items-center gap-1 text-[10px] text-[#8b95a7]">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-7 rounded border border-white/12 bg-transparent cursor-pointer"
      />
      <span>{label}</span>
    </label>
  );
}
