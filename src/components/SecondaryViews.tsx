import { useState } from 'react';
import {
  Check,
  Download,
  FolderOpen,
  HelpCircle,
  Layers,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { formatFileSize, formatTime } from '../core/formatters';
import { PLATFORM_LIST, PLATFORMS_NOTICE } from '../core/platforms';
import { LAYOUT_TEMPLATES } from '../core/presets';
import { triggerDownloadBlob } from '../lib/renderEngine';
import { useActiveProject, useAppStore } from '../store/useAppStore';

export function HomeView() {
  const projects = useAppStore((s) => s.projects);
  const openProject = useAppStore((s) => s.openProject);
  const createProject = useAppStore((s) => s.createProject);
  const deleteProject = useAppStore((s) => s.deleteProject);
  const loadDemoProject = useAppStore((s) => s.loadDemoProject);
  const applyTemplate = useAppStore((s) => s.applyTemplate);
  const setView = useAppStore((s) => s.setView);

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6 lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-[#262E48] pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#E8ECF8]">
            ClipSplit Pro
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-[#8B94B3]">
            Split once. Post everywhere. Sequential clips with captions, brand badge, and AI metadata.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadDemoProject}
            className="min-h-[46px] rounded-xl border border-slate-300 dark:border-[#262E48] bg-white dark:bg-[#121829] px-5 py-2.5 text-sm font-semibold hover:border-[#7C5CFF]"
          >
            Load demo
          </button>
          <button
            type="button"
            onClick={() => createProject()}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> New project
          </button>
        </div>
      </div>

      {/* Projects Grid */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-[#E8ECF8]">
          Your projects ({projects.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-4"
            >
              <div>
                <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#E8ECF8]">
                  {p.name}
                </h3>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-[#8B94B3] tabular-nums">
                  <span>{p.clips.length} parts</span>
                  <span aria-hidden="true">·</span>
                  <span>{p.design.canvas.ratio}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTime(p.source.durationSec)}</span>
                </div>
                <p className="mt-2 truncate text-[11px] text-slate-500 dark:text-[#8B94B3]">
                  {p.source.fileName}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-[#262E48]">
                <button
                  type="button"
                  onClick={() => openProject(p.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#7C5CFF]/15 py-1.5 text-xs font-medium text-[#7C5CFF] dark:text-[#C4B5FD] hover:bg-[#7C5CFF]/25"
                >
                  <FolderOpen className="h-3.5 w-3.5" /> Open
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${p.name}`}
                  onClick={() => deleteProject(p.id)}
                  className="rounded-lg border border-slate-200 dark:border-[#262E48] p-1.5 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Starter Templates */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-[#E8ECF8]">
          Quick layout templates
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LAYOUT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                applyTemplate(tpl);
                setView('editor');
              }}
              className="rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-4 text-left hover:border-[#7C5CFF] transition-colors"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-[#E8ECF8]">{tpl.name}</div>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#8B94B3]">{tpl.description}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function BrandKitView() {
  const brandProfiles = useAppStore((s) => s.brandProfiles);
  const activeProject = useActiveProject();
  const createBrandProfile = useAppStore((s) => s.createBrandProfile);
  const updateBrandProfile = useAppStore((s) => s.updateBrandProfile);
  const setActiveBrandProfile = useAppStore((s) => s.setActiveBrandProfile);
  const deleteBrandProfile = useAppStore((s) => s.deleteBrandProfile);
  const importBrandProfileJson = useAppStore((s) => s.importBrandProfileJson);
  const addToast = useAppStore((s) => s.addToast);
  const [newName, setNewName] = useState('');

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-[#262E48] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#E8ECF8]">Brand Kit</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
            Set once, use everywhere. Your round profile photo and display name auto-apply to every clip.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="New profile name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              createBrandProfile(newName);
              setNewName('');
            }}
            className="rounded-lg bg-[#7C5CFF] px-3.5 py-2 text-xs font-semibold text-white"
          >
            Add profile
          </button>
          <label className="cursor-pointer rounded-lg border border-slate-300 dark:border-[#262E48] px-3 py-2 text-xs font-medium hover:border-[#7C5CFF]">
            Import JSON
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const ok = importBrandProfileJson(await f.text());
                if (!ok) addToast('Invalid brand profile JSON', 'error');
              }}
            />
          </label>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {brandProfiles.map((bp) => {
          const isActive = activeProject.brandProfileId === bp.id;
          return (
            <div
              key={bp.id}
              className={`rounded-xl border p-5 space-y-4 bg-white dark:bg-[#121829] ${
                isActive ? 'border-[#7C5CFF]' : 'border-slate-200 dark:border-[#262E48]'
              }`}
            >
              <div className="flex items-center gap-4">
                <img
                  src={bp.photoUrl}
                  alt={bp.displayName}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-full object-cover ring-2 ring-[#7C5CFF]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-semibold text-slate-900 dark:text-[#E8ECF8]">
                      {bp.name}
                    </h3>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#7C5CFF]">
                        <UserCheck className="h-3.5 w-3.5" /> Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#8B94B3]">
                    {bp.displayName} {bp.tagline ? `· ${bp.tagline}` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={bp.displayName}
                  onChange={(e) => updateBrandProfile(bp.id, (b) => { b.displayName = e.target.value; })}
                  className="h-8 rounded border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] px-2.5"
                />
                <input
                  type="text"
                  value={bp.tagline}
                  onChange={(e) => updateBrandProfile(bp.id, (b) => { b.tagline = e.target.value; })}
                  placeholder="Tagline"
                  className="h-8 rounded border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] px-2.5"
                />
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-[#262E48]">
                <button
                  type="button"
                  onClick={() => setActiveBrandProfile(bp.id)}
                  className="flex-1 rounded-lg bg-[#7C5CFF]/15 py-1.5 text-xs font-medium text-[#7C5CFF] dark:text-[#C4B5FD]"
                >
                  {isActive ? 'Applied to project' : 'Use in project'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownloadBlob(
                      new Blob([JSON.stringify(bp, null, 2)], { type: 'application/json' }),
                      `${bp.name.replace(/\W+/g, '_')}_brand.json`
                    )
                  }
                  className="rounded-lg border border-slate-200 dark:border-[#262E48] px-3 py-1.5 text-xs"
                >
                  Export
                </button>
                {brandProfiles.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Delete ${bp.name}`}
                    onClick={() => deleteBrandProfile(bp.id)}
                    className="rounded-lg border border-slate-200 dark:border-[#262E48] p-1.5 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TemplatesView() {
  const customTemplates = useAppStore((s) => s.customTemplates);
  const applyTemplate = useAppStore((s) => s.applyTemplate);
  const deleteCustomTemplate = useAppStore((s) => s.deleteCustomTemplate);
  const setView = useAppStore((s) => s.setView);
  const all = [...LAYOUT_TEMPLATES, ...customTemplates];

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6 lg:p-8">
      <div className="border-b border-slate-200 dark:border-[#262E48] pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#E8ECF8]">Templates Gallery</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
          One-click layout blueprints — fully editable inside the Design Studio.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {all.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-5"
          >
            <div>
              <div className="flex items-center justify-between">
                <Layers className="h-5 w-5 text-[#7C5CFF]" />
                <span className="text-[11px] text-slate-500 dark:text-[#8B94B3]">
                  {tpl.isBuiltIn ? 'Built-in' : 'Custom'}
                </span>
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-[#E8ECF8]">
                {tpl.name}
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#8B94B3]">{tpl.description}</p>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  applyTemplate(tpl);
                  setView('editor');
                }}
                className="flex-1 rounded-lg bg-[#7C5CFF] py-2 text-xs font-semibold text-white"
              >
                Apply template
              </button>
              {!tpl.isBuiltIn && (
                <button
                  type="button"
                  aria-label={`Delete ${tpl.name}`}
                  onClick={() => deleteCustomTemplate(tpl.id)}
                  className="rounded-lg border border-slate-200 dark:border-[#262E48] px-2.5 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HistoryView() {
  const downloadHistory = useAppStore((s) => s.downloadHistory);
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 lg:p-8">
      <div className="border-b border-slate-200 dark:border-[#262E48] pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#E8ECF8]">Downloads & History</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
          Record of exported clip packages from this browser.
        </p>
      </div>
      {downloadHistory.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-10 text-center">
          <Download className="mx-auto h-7 w-7 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700 dark:text-[#E8ECF8]">No exports yet</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#8B94B3]">
            Open Step 6 Export in the editor to render and download your sequential clips ZIP.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-[#262E48] rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829]">
          {downloadHistory.map((item) => (
            <div key={item.id} className="flex items-center justify-between px-4 py-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900 dark:text-[#E8ECF8]">
                  {item.projectName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#8B94B3] tabular-nums">
                  {item.clipCount} clips · {item.resolution} · {formatFileSize(item.totalSizeBytes)} ·{' '}
                  {new Date(item.timestamp).toLocaleString()}
                </div>
              </div>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5" /> Packaged
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsView() {
  const theme = useAppStore((s) => s.theme);
  const platformLimits = useAppStore((s) => s.platformLimits);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const updatePlatformLimit = useAppStore((s) => s.updatePlatformLimit);
  const resetAllData = useAppStore((s) => s.resetAllData);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-5 sm:p-6 lg:p-8">
      <div className="border-b border-slate-200 dark:border-[#262E48] pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#E8ECF8]">Settings</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
          Appearance, platform limits, and transparent privacy details.
        </p>
      </div>

      {/* Preferences */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-5 flex items-center justify-between gap-4">
        <div>
          <div className="text-base font-bold">Color Theme</div>
          <div className="text-sm text-slate-500 dark:text-[#8B94B3]">Dark studio or crisp light</div>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="min-h-[46px] rounded-xl border border-slate-300 dark:border-[#262E48] px-5 py-2.5 text-sm font-semibold capitalize hover:border-[#7C5CFF]"
        >
          {theme} mode
        </button>
      </div>

      {/* Privacy Panel (R8) */}
      <section className="rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-5 space-y-2.5">
        <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-[#E8ECF8]">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          What leaves your device (Honest Privacy)
        </div>
        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-[#8B94B3] list-disc pl-5">
          <li><strong>Local editing & video export:</strong> Nothing leaves your browser. Your source video stays on your device.</li>
          <li><strong>AI Transcription (when you click Transcribe):</strong> Only extracted mono 16 kHz audio bytes are sent to the server endpoint.</li>
          <li><strong>AI Titles & Hashtags (when you click Generate AI):</strong> Only clip transcript text, series summary, and your preferences are sent to generate metadata.</li>
          <li><strong>Basic offline mode:</strong> Runs 100% locally in your browser with zero network calls.</li>
        </ul>
      </section>

      {/* Editable Platform Limits */}
      <section className="rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Platform limits</h2>
          <span className="text-[11px] text-amber-600 dark:text-amber-400">{PLATFORMS_NOTICE}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="border-b border-slate-200 dark:border-[#262E48] text-slate-500 dark:text-[#8B94B3]">
              <tr>
                <th className="py-2 pr-3 font-medium">Platform</th>
                <th className="py-2 px-3 font-medium">Title max</th>
                <th className="py-2 px-3 font-medium">Max duration (s)</th>
                <th className="py-2 pl-3 font-medium">Rec tags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#262E48]">
              {PLATFORM_LIST.map((p) => {
                const cur = platformLimits[p.id];
                return (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-medium">{cur.name}</td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        value={cur.titleMaxChars}
                        onChange={(e) => updatePlatformLimit(p.id, { titleMaxChars: Number(e.target.value) || 80 })}
                        className="h-7 w-16 rounded border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] px-2 font-mono"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        value={cur.maxDurationSec}
                        onChange={(e) => updatePlatformLimit(p.id, { maxDurationSec: Number(e.target.value) || 60 })}
                        className="h-7 w-20 rounded border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] px-2 font-mono"
                      />
                    </td>
                    <td className="py-2 pl-3">
                      <input
                        type="number"
                        value={cur.hashtagsRecommended}
                        onChange={(e) => updatePlatformLimit(p.id, { hashtagsRecommended: Number(e.target.value) || 5 })}
                        className="h-7 w-14 rounded border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] px-2 font-mono"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={resetAllData}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 px-4 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset local data
        </button>
      </div>
    </div>
  );
}

export function HelpView() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6 lg:p-8">
      <div className="border-b border-slate-200 dark:border-[#262E48] pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#E8ECF8] flex items-center gap-2">
          <HelpCircle className="h-6 w-6 text-[#7C5CFF]" /> How ClipSplit Pro Works
        </h1>
      </div>
      <ol className="space-y-4 text-sm text-slate-700 dark:text-[#E8ECF8]">
        <li><strong>1. Upload one long video:</strong> Your video stays locally inside your browser.</li>
        <li><strong>2. Plan strict sequential parts:</strong> Part 2 always starts where Part 1 ended — no skipped sections, no reordering, no highlight guessing.</li>
        <li><strong>3. Design once:</strong> Pick your ratio (e.g. 9:16), video frame window (e.g. 16:9), blurred background, and circular brand profile photo + name.</li>
        <li><strong>4. Add captions:</strong> Transcribe audio, import SRT/VTT/TXT, or pick from 20 caption styles.</li>
        <li><strong>5. Generate titles & hashtags:</strong> AI-assisted or offline Basic mode, with automatic part numbering.</li>
        <li><strong>6. Export ZIP & posting plan:</strong> Render clips matching the preview pixel-for-pixel and download everything with CSV/ICS calendar schedule.</li>
      </ol>
    </div>
  );
}

export function CommandPaletteModal() {
  const open = useAppStore((s) => s.showCommandPalette);
  const setOpen = useAppStore((s) => s.setShowCommandPalette);
  const setStep = useAppStore((s) => s.setStep);
  const setView = useAppStore((s) => s.setView);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const [query, setQuery] = useState('');

  if (!open) return null;

  const actions = [
    { label: 'Step 1: Upload Video', run: () => setStep(1) },
    { label: 'Step 2: Split Planner', run: () => setStep(2) },
    { label: 'Step 3: Design Studio', run: () => setStep(3) },
    { label: 'Step 4: Captions & Styles', run: () => setStep(4) },
    { label: 'Step 5: Titles & Hashtags', run: () => setStep(5) },
    { label: 'Step 6: Export & ZIP', run: () => setStep(6) },
    { label: 'Open Brand Kit', run: () => setView('brand-kit') },
    { label: 'Open Templates Gallery', run: () => setView('templates') },
    { label: 'Open Settings & Privacy', run: () => setView('settings') },
    { label: 'Toggle Dark / Light Theme', run: () => toggleTheme() },
  ].filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-24 p-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#262E48] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            type="text"
            placeholder="Jump to step or action..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button type="button" onClick={() => setOpen(false)} aria-label="Close palette">
            <X className="h-4 w-4 text-slate-400" />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={() => {
                a.run();
                setOpen(false);
                setQuery('');
              }}
              className="flex w-full rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-[#7C5CFF]/15 hover:text-[#7C5CFF] dark:hover:text-[#C4B5FD]"
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
