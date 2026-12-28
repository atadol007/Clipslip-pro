import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Command,
  Download,
  FileText,
  Moon,
  Palette,
  Redo2,
  Scissors,
  Sun,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { CanvasPreview } from './components/CanvasPreview';
import { ClipsList } from './components/ClipsList';
import {
  BrandKitView,
  CommandPaletteModal,
  HelpView,
  HistoryView,
  HomeView,
  SettingsView,
  TemplatesView,
} from './components/SecondaryViews';
import { Step1Upload } from './components/Step1Upload';
import { Step2Split } from './components/Step2Split';
import { Step3Design } from './components/Step3Design';
import { Step4Captions } from './components/Step4Captions';
import { Step5Metadata } from './components/Step5Metadata';
import { Step6Export } from './components/Step6Export';
import { Timeline } from './components/Timeline';
import { getStrings } from './core/i18n';
import type { AppView, EditorStep } from './core/types';
import { OfflineIndicator, PWAInstallButton } from './lib/pwa';
import { useActiveProject, useAppStore } from './store/useAppStore';

export default function App() {
  const activeView = useAppStore((s) => s.activeView);
  const activeStep = useAppStore((s) => s.activeStep);
  const theme = useAppStore((s) => s.theme);
  const savedStatus = useAppStore((s) => s.savedStatus);
  const undoStackLen = useAppStore((s) => s.undoStack.length);
  const redoStackLen = useAppStore((s) => s.redoStack.length);
  const toasts = useAppStore((s) => s.toasts);
  const isPlaying = useAppStore((s) => s.isPlaying);
  const selectedClipIndex = useAppStore((s) => s.selectedClipIndex);
  const mobilePreviewExpanded = useAppStore((s) => s.mobilePreviewExpanded);

  const setView = useAppStore((s) => s.setView);
  const setStep = useAppStore((s) => s.setStep);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const undo = useAppStore((s) => s.undo);
  const redo = useAppStore((s) => s.redo);
  const renameProject = useAppStore((s) => s.renameProject);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const setIsPlaying = useAppStore((s) => s.setIsPlaying);
  const setSelectedClipIndex = useAppStore((s) => s.setSelectedClipIndex);
  const setShowCommandPalette = useAppStore((s) => s.setShowCommandPalette);
  const setMobilePreviewExpanded = useAppStore((s) => s.setMobilePreviewExpanded);

  const project = useActiveProject();
  const s = getStrings('en');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette(true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (inInput) return;
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setStep(6);
        return;
      }
      if (inInput) return;
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying(!isPlaying);
      } else if (e.key === '[') {
        setSelectedClipIndex(Math.max(1, selectedClipIndex - 1));
      } else if (e.key === ']') {
        setSelectedClipIndex(Math.min(project.clips.length, selectedClipIndex + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPlaying, selectedClipIndex, project.clips.length, setIsPlaying, setSelectedClipIndex, setShowCommandPalette, undo, redo, setStep]);

  const STEPS: Array<{ id: EditorStep; label: string; shortLabel: string; icon: typeof Upload; done: boolean }> = [
    { id: 1, label: s.step1, shortLabel: 'Upload', icon: Upload, done: project.source.durationSec > 0 },
    { id: 2, label: s.step2, shortLabel: 'Split', icon: Scissors, done: project.clips.length > 0 },
    { id: 3, label: s.step3, shortLabel: 'Design', icon: Palette, done: Boolean(project.design.canvas.ratio) },
    { id: 4, label: s.step4, shortLabel: 'Caps', icon: Type, done: project.allCaptions.length > 0 },
    { id: 5, label: s.step5, shortLabel: 'Titles', icon: FileText, done: project.clips.some((c) => Boolean(c.metadata.selectedTitle)) },
    { id: 6, label: s.step6, shortLabel: 'Export', icon: Download, done: project.clips.some((c) => c.status === 'done') },
  ];

  const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
    { id: 'editor', label: s.editor },
    { id: 'home', label: s.home },
    { id: 'brand-kit', label: s.brandKit },
    { id: 'templates', label: s.templates },
    { id: 'settings', label: s.settings },
  ];

  return (
    <div className={`min-h-screen flex flex-col bg-[#F4F6FB] text-[#0F172A] dark:bg-[#0B0F1A] dark:text-[#E8ECF8] ${activeView === 'editor' ? 'lg:h-screen lg:overflow-hidden' : ''}`}>
      {/* Strict 3-Zone Top Bar — Spacious & Touch Friendly */}
      <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 dark:border-[#262E48] bg-white/95 dark:bg-[#121829]/95 backdrop-blur-md px-4 lg:px-6">
        <button
          type="button"
          onClick={() => setView('editor')}
          className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-[#E8ECF8] whitespace-nowrap shrink-0 py-2"
        >
          ClipSplit Pro
        </button>

        <nav className="hidden md:flex items-center gap-2 lg:gap-3 text-[15px] font-medium text-slate-600 dark:text-[#8B94B3]">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`rounded-xl px-3.5 py-2 whitespace-nowrap shrink-0 hover:bg-slate-100 dark:hover:bg-[#1A2138] hover:text-slate-900 dark:hover:text-[#E8ECF8] ${
                activeView === item.id
                  ? 'bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#C4B5FD] font-semibold'
                  : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setStep(6)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] px-5 py-2 text-sm font-semibold text-white shadow-md hover:opacity-95 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          {s.export}
        </button>
      </header>

      {/* Secondary Views */}
      {activeView !== 'editor' ? (
        <main key={activeView} className="flex-1 pb-24 lg:pb-10 smooth-panel">
          {activeView === 'home' && <HomeView />}
          {activeView === 'brand-kit' && <BrandKitView />}
          {activeView === 'templates' && <TemplatesView />}
          {activeView === 'history' && <HistoryView />}
          {activeView === 'settings' && <SettingsView />}
          {activeView === 'help' && <HelpView />}
        </main>
      ) : (
        <main className="flex flex-1 flex-col min-h-0">
          {/* Editor Workspace Sub-toolbar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#262E48] bg-slate-50/90 dark:bg-[#0E1424] px-3 sm:px-4 py-2 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <input
                type="text"
                aria-label="Project name"
                value={project.name}
                onChange={(e) => renameProject(e.target.value)}
                className="h-10 w-44 sm:w-56 truncate rounded-xl border border-transparent bg-transparent px-2.5 text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-[#E8ECF8] hover:border-slate-300 dark:hover:border-[#262E48] focus:border-[#7C5CFF] focus:bg-white dark:focus:bg-[#121829] outline-none"
              />
              <span className="hidden sm:inline text-slate-400 dark:text-[#8B94B3]">·</span>
              <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-[#8B94B3] whitespace-nowrap">
                {savedStatus === 'saving' ? 'Saving...' : s.saved}
              </span>
              <span className="hidden sm:inline text-slate-400 dark:text-[#8B94B3]">·</span>
              <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-[#8B94B3] whitespace-nowrap">
                {project.mode === 'local' ? s.localMode : s.cloudMode}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={s.undo}
                disabled={undoStackLen === 0}
                onClick={undo}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] disabled:opacity-35 hover:border-[#7C5CFF]"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={s.redo}
                disabled={redoStackLen === 0}
                onClick={redo}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] disabled:opacity-35 hover:border-[#7C5CFF]"
              >
                <Redo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Command palette"
                onClick={() => setShowCommandPalette(true)}
                className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 text-sm font-medium text-slate-600 dark:text-[#8B94B3] hover:border-[#7C5CFF]"
              >
                <Command className="h-4 w-4" /> K
              </button>
              <button
                type="button"
                aria-label="Toggle theme"
                onClick={toggleTheme}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] hover:border-[#7C5CFF]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <PWAInstallButton />
            </div>
          </div>

          {/* Main 3-Column Desktop Editor Shell / Single-Column Mobile */}
          <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[228px_1fr_396px] min-h-0 overflow-hidden">
            {/* Desktop Left Step Rail */}
            <aside className="hidden lg:flex flex-col border-r border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-3.5 overflow-y-auto smooth-scroll">
              <div className="space-y-1.5">
                {STEPS.map((step) => {
                  const Icon = step.icon;
                  const active = activeStep === step.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setStep(step.id)}
                      className={`flex w-full min-h-[48px] items-center justify-between gap-2.5 rounded-xl px-4 py-3 text-left text-sm font-semibold ${
                        active
                          ? 'bg-gradient-to-r from-[#7C5CFF]/22 to-[#3B82F6]/15 text-[#7C5CFF] dark:text-[#C4B5FD] shadow-sm'
                          : 'text-slate-600 dark:text-[#8B94B3] hover:bg-slate-100 dark:hover:bg-[#1A2138] hover:text-slate-900 dark:hover:text-[#E8ECF8]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="h-5 w-5 shrink-0" />
                        <span className="truncate">
                          {step.id}. {step.label}
                        </span>
                      </span>
                      {step.done && !active && (
                        <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-auto space-y-1.5 border-t border-slate-200 dark:border-[#262E48] pt-3.5 text-sm font-medium text-slate-600 dark:text-[#8B94B3]">
                <button
                  type="button"
                  onClick={() => setView('history')}
                  className="flex min-h-[44px] w-full items-center rounded-xl px-3.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-[#1A2138] hover:text-slate-900 dark:hover:text-[#E8ECF8]"
                >
                  {s.history}
                </button>
                <button
                  type="button"
                  onClick={() => setView('help')}
                  className="flex min-h-[44px] w-full items-center rounded-xl px-3.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-[#1A2138] hover:text-slate-900 dark:hover:text-[#E8ECF8]"
                >
                  {s.help}
                </button>
              </div>
            </aside>

            {/* Center Stage: Live Preview + Timeline */}
            <section className="flex flex-col items-center justify-between gap-3.5 p-3.5 sm:p-4 overflow-y-auto min-h-0 smooth-scroll">
              <div className="flex w-full items-center justify-between lg:hidden">
                <span className="text-sm font-bold text-slate-800 dark:text-[#E8ECF8]">
                  Live Preview
                </span>
                <button
                  type="button"
                  onClick={() => setMobilePreviewExpanded(!mobilePreviewExpanded)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3.5 py-2 text-sm font-semibold"
                >
                  {mobilePreviewExpanded ? 'Hide' : 'Show'}
                  {mobilePreviewExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>

              <div className={`w-full transition-all duration-200 ${mobilePreviewExpanded ? 'block' : 'hidden lg:block'}`}>
                <CanvasPreview />
              </div>

              <div className="w-full max-w-[820px]">
                <Timeline />
              </div>
            </section>

            {/* Right Inspector + Clips List */}
            <aside className="flex flex-col border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-4 sm:p-5 pb-28 lg:pb-5 overflow-y-auto gap-6 smooth-scroll">
              <div key={activeStep} className="flex-1 smooth-panel">
                {activeStep === 1 && <Step1Upload onFileSelected={(f) => setUploadedFile(f)} />}
                {activeStep === 2 && <Step2Split />}
                {activeStep === 3 && <Step3Design />}
                {activeStep === 4 && <Step4Captions uploadedFile={uploadedFile} />}
                {activeStep === 5 && <Step5Metadata />}
                {activeStep === 6 && <Step6Export />}
              </div>

              <div className="border-t border-slate-200 dark:border-[#262E48] pt-5">
                <ClipsList />
              </div>
            </aside>
          </div>
        </main>
      )}

      {/* Mobile Sticky 6-Step Bottom Tab Bar — Big Clear Labels & Icons */}
      <nav
        aria-label="Editor steps"
        className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-6 border-t border-slate-200 dark:border-[#262E48] bg-white/95 dark:bg-[#121829]/95 backdrop-blur-md lg:hidden"
      >
        {STEPS.map((step) => {
          const Icon = step.icon;
          const active = activeView === 'editor' && activeStep === step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setStep(step.id)}
              className={`flex h-[68px] flex-col items-center justify-center gap-1 px-0.5 text-[11px] font-semibold ${
                active
                  ? 'text-[#7C5CFF] dark:text-[#C4B5FD] bg-[#7C5CFF]/10'
                  : 'text-slate-500 dark:text-[#8B94B3]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full">{step.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Toasts */}
      <div className="fixed bottom-20 right-4 lg:bottom-5 z-50 flex flex-col gap-2.5">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`smooth-toast flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold shadow-xl ${
              t.type === 'error'
                ? 'border-red-500/40 bg-red-950/95 text-red-100'
                : t.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/95 text-emerald-100'
                : 'border-[#262E48] bg-[#1A2138] text-[#E8ECF8]'
            }`}
          >
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 hover:bg-white/10"
            >
              <X className="h-4 w-4 opacity-80" />
            </button>
          </div>
        ))}
      </div>

      <OfflineIndicator />
      <CommandPaletteModal />
    </div>
  );
}
