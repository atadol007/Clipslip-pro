import { useRef, useState } from 'react';
import { FlipHorizontal2, RotateCw, Upload } from 'lucide-react';
import {
  BUILTIN_BACKGROUNDS,
  COLOR_SWATCHES,
  GRADIENT_PRESETS,
  LAYOUT_TEMPLATES,
  OFL_FONTS,
} from '../core/presets';
import type { CanvasRatio, FrameFit, FrameShape } from '../core/types';
import { useActiveBrandProfile, useActiveProject, useAppStore } from '../store/useAppStore';

type DesignSubTab = 'canvas' | 'frame' | 'background' | 'profile' | 'overlays' | 'layout' | 'enhance';

const RATIOS: Array<{ id: CanvasRatio; label: string; sub: string }> = [
  { id: '9:16', label: '9:16', sub: 'Reels / Shorts' },
  { id: '1:1', label: '1:1', sub: 'Square' },
  { id: '4:5', label: '4:5', sub: 'IG Portrait' },
  { id: '16:9', label: '16:9', sub: 'YouTube' },
  { id: '4:3', label: '4:3', sub: 'Classic' },
  { id: '3:4', label: '3:4', sub: 'Portrait' },
  { id: '21:9', label: '21:9', sub: 'Cinema' },
];

const FRAME_SHAPES: FrameShape[] = ['full', 'source', '16:9', '1:1', '4:5', '4:3', '3:4', '9:16', '21:9'];

export function Step3Design() {
  const project = useActiveProject();
  const profile = useActiveBrandProfile();
  const brandProfiles = useAppStore((s) => s.brandProfiles);
  const customTemplates = useAppStore((s) => s.customTemplates);

  const updateDesign = useAppStore((s) => s.updateDesign);
  const setCanvasRatio = useAppStore((s) => s.setCanvasRatio);
  const updateBrandProfile = useAppStore((s) => s.updateBrandProfile);
  const setActiveBrandProfile = useAppStore((s) => s.setActiveBrandProfile);
  const applyTemplate = useAppStore((s) => s.applyTemplate);
  const saveCurrentAsTemplate = useAppStore((s) => s.saveCurrentAsTemplate);

  const [tab, setTab] = useState<DesignSubTab>('canvas');
  const [tplName, setTplName] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const bgImgInputRef = useRef<HTMLInputElement | null>(null);

  const d = project.design;

  const handlePhotoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      updateBrandProfile(profile.id, (b) => {
        b.photoUrl = url;
      });
    };
    reader.readAsDataURL(file);
  };

  const handleBgImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      updateDesign((des) => {
        des.background.type = 'image';
        des.background.imageUrl = url;
      });
    };
    reader.readAsDataURL(file);
  };

  const SUB_TABS: Array<{ id: DesignSubTab; label: string }> = [
    { id: 'canvas', label: 'Canvas' },
    { id: 'frame', label: 'Frame' },
    { id: 'background', label: 'BG' },
    { id: 'profile', label: 'Profile' },
    { id: 'overlays', label: 'Overlays' },
    { id: 'layout', label: 'Layout' },
    { id: 'enhance', label: 'Enhance' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-[#E8ECF8]">
          Design Studio
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
          Live preview equals export pixel-for-pixel.
        </p>
      </div>

      {/* Sub-tab bar */}
      <div className="flex gap-1.5 overflow-x-auto rounded-xl bg-slate-100 dark:bg-[#0B0F1A] p-1.5 smooth-scroll">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[42px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-[#1A2138] text-slate-900 dark:text-[#E8ECF8] shadow-sm'
                : 'text-slate-600 dark:text-[#8B94B3] hover:text-slate-900 dark:hover:text-[#E8ECF8]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. CANVAS */}
      {tab === 'canvas' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {RATIOS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setCanvasRatio(r.id)}
                className={`min-h-[60px] rounded-xl border px-3.5 py-3 text-left ${
                  d.canvas.ratio === r.id
                    ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-slate-900 dark:text-[#E8ECF8]'
                    : 'border-slate-200 dark:border-[#262E48] text-slate-700 dark:text-[#E8ECF8] hover:border-[#7C5CFF]/60'
                }`}
              >
                <div className="font-mono text-sm font-bold">{r.label}</div>
                <div className="text-xs text-slate-500 dark:text-[#8B94B3]">{r.sub}</div>
              </button>
            ))}
          </div>

          <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 dark:border-[#262E48] px-4 py-3 text-sm font-medium">
            <span>Show social safe zones</span>
            <input
              type="checkbox"
              checked={d.safeZones}
              onChange={(e) => updateDesign((des) => { des.safeZones = e.target.checked; })}
              className="h-5 w-5 accent-[#7C5CFF]"
            />
          </label>
        </div>
      )}

      {/* 2. VIDEO FRAME */}
      {tab === 'frame' && (
        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Window shape</label>
            <div className="flex flex-wrap gap-1.5">
              {FRAME_SHAPES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => updateDesign((des) => { des.frame.shape = s; })}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold capitalize ${
                    d.frame.shape === s
                      ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#C4B5FD]'
                      : 'border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3]'
                  }`}
                >
                  {s === 'full' ? 'Full canvas' : s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold">Content fit</label>
            <div className="grid grid-cols-3 gap-2">
              {(['cover', 'contain', 'stretch'] as FrameFit[]).map((fit) => (
                <button
                  key={fit}
                  type="button"
                  onClick={() => updateDesign((des) => { des.frame.fit = fit; })}
                  className={`min-h-[44px] rounded-xl border py-2 text-sm font-semibold capitalize ${
                    d.frame.fit === fit
                      ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#C4B5FD]'
                      : 'border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3]'
                  }`}
                >
                  {fit === 'cover' ? 'Fill' : fit === 'contain' ? 'Fit' : 'Stretch'}
                </button>
              ))}
            </div>
          </div>

          {d.frame.shape !== 'full' && (
            <>
              <label className="block text-xs">
                <span className="flex justify-between mb-1">
                  <span>Frame width</span>
                  <span className="font-mono text-slate-500">{d.frame.widthPct}%</span>
                </span>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={d.frame.widthPct}
                  onChange={(e) => updateDesign((des) => { des.frame.widthPct = Number(e.target.value); })}
                  className="w-full"
                />
              </label>

              <label className="block text-xs">
                <span className="flex justify-between mb-1">
                  <span>Vertical anchor</span>
                  <span className="font-mono text-slate-500">{Math.round(d.frame.anchorY * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.01}
                  value={d.frame.anchorY}
                  onChange={(e) => updateDesign((des) => { des.frame.anchorY = Number(e.target.value); })}
                  className="w-full"
                />
              </label>

              <label className="block text-xs">
                <span className="flex justify-between mb-1">
                  <span>Corner radius</span>
                  <span className="font-mono text-slate-500">{d.frame.radius}px</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={d.frame.radius}
                  onChange={(e) => updateDesign((des) => { des.frame.radius = Number(e.target.value); })}
                  className="w-full"
                />
              </label>
            </>
          )}

          <label className="block text-xs">
            <span className="flex justify-between mb-1">
              <span>Zoom</span>
              <span className="font-mono text-slate-500">{Math.round(d.frame.zoom * 100)}%</span>
            </span>
            <input
              type="range"
              min={1}
              max={2.5}
              step={0.05}
              value={d.frame.zoom}
              onChange={(e) => updateDesign((des) => { des.frame.zoom = Number(e.target.value); })}
              className="w-full"
            />
          </label>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => updateDesign((des) => { des.frame.flipH = !des.frame.flipH; })}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#262E48] py-2.5 text-sm font-semibold hover:border-[#7C5CFF]"
            >
              <FlipHorizontal2 className="h-4 w-4" /> Flip
            </button>
            <button
              type="button"
              onClick={() => updateDesign((des) => { des.frame.rotate90 = (des.frame.rotate90 + 90) % 360; })}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#262E48] py-2.5 text-sm font-semibold hover:border-[#7C5CFF]"
            >
              <RotateCw className="h-4 w-4" /> Rotate 90°
            </button>
          </div>
          <div className="flex gap-5 text-sm font-medium">
            <label className="flex min-h-[44px] items-center gap-2.5">
              <input
                type="checkbox"
                checked={d.frame.shadow}
                onChange={(e) => updateDesign((des) => { des.frame.shadow = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
              Shadow
            </label>
            <label className="flex min-h-[44px] items-center gap-2.5">
              <input
                type="checkbox"
                checked={d.frame.glow}
                onChange={(e) => updateDesign((des) => { des.frame.glow = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
              Soft glow
            </label>
          </div>
        </div>
      )}

      {/* 3. BACKGROUND */}
      {tab === 'background' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {([
              ['blur', 'Blurred Video'],
              ['solid', 'Solid Color'],
              ['gradient', 'Gradient'],
              ['image', 'Image'],
              ['pattern', 'Pattern'],
              ['auto_profile', 'Auto Profile'],
            ] as const).map(([type, label]) => (
              <button
                key={type}
                type="button"
                onClick={() => updateDesign((des) => { des.background.type = type; })}
                className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                  d.background.type === type
                    ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#C4B5FD]'
                    : 'border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {d.background.type === 'blur' && (
            <div className="space-y-2.5 text-xs">
              <label className="block">
                <span className="flex justify-between mb-1">
                  <span>Blur strength</span>
                  <span className="font-mono text-slate-500">{d.background.blurAmount}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={d.background.blurAmount}
                  onChange={(e) => updateDesign((des) => { des.background.blurAmount = Number(e.target.value); })}
                  className="w-full"
                />
              </label>
              <label className="block">
                <span className="flex justify-between mb-1">
                  <span>Dim / Brighten</span>
                  <span className="font-mono text-slate-500">{d.background.blurDim}%</span>
                </span>
                <input
                  type="range"
                  min={-50}
                  max={30}
                  value={d.background.blurDim}
                  onChange={(e) => updateDesign((des) => { des.background.blurDim = Number(e.target.value); })}
                  className="w-full"
                />
              </label>
            </div>
          )}

          {d.background.type === 'solid' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  aria-label="Pick solid background color"
                  value={d.background.solidColor}
                  onChange={(e) => updateDesign((des) => { des.background.solidColor = e.target.value; })}
                  className="h-11 w-14 cursor-pointer rounded-xl border border-slate-200 dark:border-[#262E48]"
                />
                <input
                  type="text"
                  value={d.background.solidColor}
                  onChange={(e) => updateDesign((des) => { des.background.solidColor = e.target.value; })}
                  className="h-11 flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3.5 font-mono text-sm"
                />
              </div>
              <div className="grid grid-cols-8 gap-2">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    onClick={() => updateDesign((des) => { des.background.solidColor = hex; })}
                    style={{ backgroundColor: hex }}
                    className={`h-8 w-full rounded-lg border ${
                      d.background.solidColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-white ring-2 ring-[#7C5CFF]'
                        : 'border-slate-400/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {d.background.type === 'gradient' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1 smooth-scroll">
                {GRADIENT_PRESETS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      updateDesign((des) => {
                        des.background.gradientAngle = g.angle;
                        des.background.gradientStops = [...g.stops];
                      })
                    }
                    className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 dark:border-[#262E48] p-2 text-left hover:border-[#7C5CFF]"
                  >
                    <div
                      className="h-7 w-7 shrink-0 rounded-md"
                      style={{ background: `linear-gradient(${g.angle}deg, ${g.stops.join(', ')})` }}
                    />
                    <span className="truncate text-xs font-medium">{g.name}</span>
                  </button>
                ))}
              </div>
              <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={d.background.gradientAnimated}
                  onChange={(e) => updateDesign((des) => { des.background.gradientAnimated = e.target.checked; })}
                  className="h-5 w-5 accent-[#7C5CFF]"
                />
                Slow animated gradient
              </label>
            </div>
          )}

          {d.background.type === 'image' && (
            <div className="space-y-3">
              <input
                ref={bgImgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleBgImageUpload(f);
                }}
              />
              <button
                type="button"
                onClick={() => bgImgInputRef.current?.click()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-[#262E48] py-3 text-sm font-semibold hover:border-[#7C5CFF]"
              >
                <Upload className="h-4 w-4" /> Upload background image
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                {BUILTIN_BACKGROUNDS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      updateDesign((des) => {
                        if ('url' in b && b.url) {
                          des.background.type = 'image';
                          des.background.imageUrl = b.url;
                        } else {
                          des.background.type = 'gradient';
                        }
                      })
                    }
                    className="overflow-hidden rounded-xl border border-slate-200 dark:border-[#262E48] text-left hover:border-[#7C5CFF]"
                  >
                    <div
                      className="h-14 w-full bg-cover bg-center"
                      style={
                        'url' in b && b.url
                          ? { backgroundImage: `url(${b.url})` }
                          : { background: (b as { gradient?: string }).gradient }
                      }
                    />
                    <div className="px-2.5 py-1.5 text-xs font-medium truncate">{b.name}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {d.background.type === 'pattern' && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-2">
                {(['dots', 'grid', 'grain'] as const).map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => updateDesign((des) => { des.background.patternType = pt; })}
                    className={`min-h-[44px] rounded-xl border py-2 font-semibold capitalize ${
                      d.background.patternType === pt
                        ? 'border-[#7C5CFF] bg-[#7C5CFF]/15'
                        : 'border-slate-200 dark:border-[#262E48]'
                    }`}
                  >
                    {pt}
                  </button>
                ))}
              </div>
              <label className="block">
                <span className="flex justify-between mb-1">
                  <span>Opacity</span>
                  <span className="font-mono text-slate-500">{Math.round(d.background.patternOpacity * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0.05}
                  max={0.6}
                  step={0.05}
                  value={d.background.patternOpacity}
                  onChange={(e) => updateDesign((des) => { des.background.patternOpacity = Number(e.target.value); })}
                  className="w-full"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* 4. BRAND PROFILE (Set once, applied to every clip!) */}
      {tab === 'profile' && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2.5">
            <select
              aria-label="Select brand profile"
              value={profile.id}
              onChange={(e) => setActiveBrandProfile(e.target.value)}
              className="h-11 flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
            >
              {brandProfiles.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium whitespace-nowrap">
              <input
                type="checkbox"
                checked={profile.enabled}
                onChange={(e) => updateBrandProfile(profile.id, (b) => { b.enabled = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
              Show
            </label>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60 p-3.5">
            <img
              src={profile.photoUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-full object-cover ring-2 ring-[#7C5CFF]"
            />
            <div className="flex-1 min-w-0">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePhotoUpload(f);
                }}
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="min-h-[40px] rounded-xl border border-slate-300 dark:border-[#262E48] px-3.5 py-2 text-sm font-semibold hover:border-[#7C5CFF]"
              >
                Upload photo
              </button>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#8B94B3]">
                Saved once & applied to every part.
              </p>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <input
              type="text"
              placeholder="Display name or @username"
              value={profile.displayName}
              onChange={(e) => updateBrandProfile(profile.id, (b) => { b.displayName = e.target.value; })}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3.5"
            />
            <input
              type="text"
              placeholder="Optional tagline (e.g. Daily Podcast)"
              value={profile.tagline}
              onChange={(e) => updateBrandProfile(profile.id, (b) => { b.tagline = e.target.value; })}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3.5"
            />

            <div className="grid grid-cols-2 gap-2">
              {([
                ['above', 'Pic above name'],
                ['left', 'Pic left of name'],
                ['pictureOnly', 'Picture only'],
                ['nameOnly', 'Name only'],
              ] as const).map(([lay, lbl]) => (
                <button
                  key={lay}
                  type="button"
                  onClick={() => updateBrandProfile(profile.id, (b) => { b.layout = lay; })}
                  className={`min-h-[44px] rounded-xl border py-2 text-xs font-semibold ${
                    profile.layout === lay
                      ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#C4B5FD]'
                      : 'border-slate-200 dark:border-[#262E48]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <label className="block">
              <span className="flex justify-between mb-1.5 text-sm">
                <span>Circle diameter</span>
                <span className="font-mono text-slate-500">{profile.picture.diameter}px</span>
              </span>
              <input
                type="range"
                min={64}
                max={300}
                value={profile.picture.diameter}
                onChange={(e) => updateBrandProfile(profile.id, (b) => { b.picture.diameter = Number(e.target.value); })}
                className="w-full"
              />
            </label>

            <select
              aria-label="Profile name font"
              value={profile.text.font}
              onChange={(e) => updateBrandProfile(profile.id, (b) => { b.text.font = e.target.value; })}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
            >
              {OFL_FONTS.map((f) => (
                <option key={f.id} value={f.family}>{f.label}</option>
              ))}
            </select>

            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm font-medium">
              <label className="flex min-h-[40px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={profile.verifiedIcon}
                  onChange={(e) => updateBrandProfile(profile.id, (b) => { b.verifiedIcon = e.target.checked; })}
                  className="h-5 w-5 accent-[#7C5CFF]"
                />
                Check badge
              </label>
              <label className="flex min-h-[40px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={profile.showPartLine}
                  onChange={(e) => updateBrandProfile(profile.id, (b) => { b.showPartLine = e.target.checked; })}
                  className="h-5 w-5 accent-[#7C5CFF]"
                />
                Part line
              </label>
              <label className="flex min-h-[40px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={profile.text.pillEnabled}
                  onChange={(e) => updateBrandProfile(profile.id, (b) => { b.text.pillEnabled = e.target.checked; })}
                  className="h-5 w-5 accent-[#7C5CFF]"
                />
                Name pill
              </label>
            </div>
          </div>
        </div>
      )}

      {/* 5. OVERLAYS */}
      {tab === 'overlays' && (
        <div className="space-y-3 text-sm">
          <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 dark:border-[#262E48] px-4 py-3">
            <span>Part badge (e.g. Part 3/6)</span>
            <input
              type="checkbox"
              checked={d.overlays.partBadgeEnabled}
              onChange={(e) => updateDesign((des) => { des.overlays.partBadgeEnabled = e.target.checked; })}
              className="h-5 w-5 accent-[#7C5CFF]"
            />
          </label>
          {d.overlays.partBadgeEnabled && (
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={d.overlays.partBadgeStyle}
                onChange={(e) => updateDesign((des) => { des.overlays.partBadgeStyle = e.target.value as typeof d.overlays.partBadgeStyle; })}
                className="h-11 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
              >
                <option value="pill">Pill</option>
                <option value="ribbon">Ribbon</option>
                <option value="minimal">Minimal</option>
                <option value="sticker">Sticker</option>
              </select>
              <select
                value={d.overlays.partBadgePosition}
                onChange={(e) => updateDesign((des) => { des.overlays.partBadgePosition = e.target.value as typeof d.overlays.partBadgePosition; })}
                className="h-11 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
              >
                <option value="top-left">Top left</option>
                <option value="top-right">Top right</option>
                <option value="bottom-left">Bottom left</option>
                <option value="bottom-right">Bottom right</option>
              </select>
            </div>
          )}

          <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 dark:border-[#262E48] px-4 py-3">
            <span>Progress bar</span>
            <input
              type="checkbox"
              checked={d.overlays.progressBarEnabled}
              onChange={(e) => updateDesign((des) => { des.overlays.progressBarEnabled = e.target.checked; })}
              className="h-5 w-5 accent-[#7C5CFF]"
            />
          </label>

          <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 dark:border-[#262E48] px-4 py-3">
            <span>Hook title overlay (first {d.overlays.hookDurationSec}s)</span>
            <input
              type="checkbox"
              checked={d.overlays.hookOverlayEnabled}
              onChange={(e) => updateDesign((des) => { des.overlays.hookOverlayEnabled = e.target.checked; })}
              className="h-5 w-5 accent-[#7C5CFF]"
            />
          </label>

          <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 dark:border-[#262E48] px-4 py-3">
            <span>Text watermark</span>
            <input
              type="checkbox"
              checked={d.overlays.watermarkEnabled}
              onChange={(e) => updateDesign((des) => { des.overlays.watermarkEnabled = e.target.checked; })}
              className="h-5 w-5 accent-[#7C5CFF]"
            />
          </label>
          {d.overlays.watermarkEnabled && (
            <input
              type="text"
              value={d.overlays.watermarkText}
              onChange={(e) => updateDesign((des) => { des.overlays.watermarkText = e.target.value; })}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3.5 text-sm"
            />
          )}

          <div className="pt-2.5 border-t border-slate-200 dark:border-[#262E48] space-y-2.5">
            <p className="text-xs text-slate-500 dark:text-[#8B94B3]">
              Extra cards are added around source footage — sequential cuts stay untouched.
            </p>
            <label className="flex min-h-[40px] items-center justify-between">
              <span>Intro card (+{d.overlays.introDurationSec}s)</span>
              <input
                type="checkbox"
                checked={d.overlays.introEnabled}
                onChange={(e) => updateDesign((des) => { des.overlays.introEnabled = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
            </label>
            <label className="flex min-h-[40px] items-center justify-between">
              <span>Recap card (+{d.overlays.recapDurationSec}s)</span>
              <input
                type="checkbox"
                checked={d.overlays.recapCardEnabled}
                onChange={(e) => updateDesign((des) => { des.overlays.recapCardEnabled = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
            </label>
            <label className="flex min-h-[40px] items-center justify-between">
              <span>End card (+{d.overlays.endCardDurationSec}s)</span>
              <input
                type="checkbox"
                checked={d.overlays.endCardEnabled}
                onChange={(e) => updateDesign((des) => { des.overlays.endCardEnabled = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
            </label>
          </div>
        </div>
      )}

      {/* 6. LAYOUT TEMPLATES */}
      {tab === 'layout' && (
        <div className="space-y-3.5">
          <div className="space-y-2.5">
            {[...LAYOUT_TEMPLATES, ...customTemplates].map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={`w-full rounded-xl border p-3.5 text-left ${
                  d.templateId === tpl.id
                    ? 'border-[#7C5CFF] bg-[#7C5CFF]/12'
                    : 'border-slate-200 dark:border-[#262E48] hover:border-[#7C5CFF]/60'
                }`}
              >
                <div className="text-sm font-bold text-slate-900 dark:text-[#E8ECF8]">
                  {tpl.name}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-[#8B94B3]">
                  {tpl.description}
                </div>
              </button>
            ))}
          </div>

          <div className="flex gap-2 pt-3 border-t border-slate-200 dark:border-[#262E48]">
            <input
              type="text"
              placeholder="Save current as..."
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              className="h-11 flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3.5 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                saveCurrentAsTemplate(tplName, 'Saved from Design Studio');
                setTplName('');
              }}
              className="min-h-[44px] rounded-xl bg-[#7C5CFF] px-4 text-sm font-semibold text-white"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* 7. ENHANCE */}
      {tab === 'enhance' && (
        <div className="space-y-3.5 text-sm">
          <div className="grid grid-cols-3 gap-2">
            {(['natural', 'vivid', 'cinematic', 'bw', 'warm', 'cool'] as const).map((look) => (
              <button
                key={look}
                type="button"
                onClick={() => updateDesign((des) => { des.enhance.look = look; })}
                className={`min-h-[44px] rounded-xl border py-2 font-semibold capitalize ${
                  d.enhance.look === look
                    ? 'border-[#7C5CFF] bg-[#7C5CFF]/15'
                    : 'border-slate-200 dark:border-[#262E48]'
                }`}
              >
                {look === 'bw' ? 'B&W' : look}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="flex justify-between mb-1.5">
              <span>Brightness</span>
              <span className="font-mono text-slate-500">{d.enhance.brightness}%</span>
            </span>
            <input
              type="range"
              min={60}
              max={150}
              value={d.enhance.brightness}
              onChange={(e) => updateDesign((des) => { des.enhance.brightness = Number(e.target.value); })}
              className="w-full"
            />
          </label>
          <label className="block">
            <span className="flex justify-between mb-1.5">
              <span>Contrast</span>
              <span className="font-mono text-slate-500">{d.enhance.contrast}%</span>
            </span>
            <input
              type="range"
              min={60}
              max={160}
              value={d.enhance.contrast}
              onChange={(e) => updateDesign((des) => { des.enhance.contrast = Number(e.target.value); })}
              className="w-full"
            />
          </label>
          <label className="block">
            <span className="flex justify-between mb-1.5">
              <span>Saturation</span>
              <span className="font-mono text-slate-500">{d.enhance.saturation}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={200}
              value={d.enhance.saturation}
              onChange={(e) => updateDesign((des) => { des.enhance.saturation = Number(e.target.value); })}
              className="w-full"
            />
          </label>
          <div className="space-y-2.5 pt-2.5 border-t border-slate-200 dark:border-[#262E48]">
            <label className="flex min-h-[40px] items-center justify-between">
              <span>Loudness normalize ({d.enhance.audioLufs} LUFS)</span>
              <input
                type="checkbox"
                checked={d.enhance.audioNormalize}
                onChange={(e) => updateDesign((des) => { des.enhance.audioNormalize = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
            </label>
            <label className="flex min-h-[40px] items-center justify-between">
              <span>Voice clarity preset</span>
              <input
                type="checkbox"
                checked={d.enhance.voiceClarity}
                onChange={(e) => updateDesign((des) => { des.enhance.voiceClarity = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
