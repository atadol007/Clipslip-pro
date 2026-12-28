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
  Sparkles,
  Sun,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { CanvasPreview } from './components/CanvasPreview';
import { ClipsList } from './components/ClipsList';
import { FinishStudio } from './components/FinishStudio';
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
  const finishStudioOpen = useAppStore((s) => s.finishStudioOpen);
  const finishStudioAutoStart = useAppStore((s) => s.finishStudioAutoStart);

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
  const openFinishStudio = useAppStore((s) => s.openFinishStudio);
  const closeFinishStudio = useAppStore((s) => s.closeFinishStudio);

  const project = useActiveProject();
  const s = getStrings('en');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const onUnhandled = (event: PromiseRejectionEvent) => {
      event.preventDefault();
      console.warn('Recovered from async error:', event.reason);
    };
    window.addEventListener('unhandledrejection', onUnhandled);
    return () => window.removeEventListener('unhandledrejection', onUnhandled);
  }, []);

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
        openFinishStudio(true);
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
  }, [isPlaying, selectedClipIndex, project.clips.length, setIsPlaying, setSelectedClipIndex, setShowCommandPalette, undo, redo, openFinishStudio]);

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
    <div className={`min-h-screen flex flex-col glow-aurora-bg text-[#0F172A] dark:text-[#F1F5F9] ${activeView === 'editor' ? 'lg:h-screen lg:overflow-hidden' : ''}`}>
      {/* Strict 3-Zone Top Bar — Luminous Glassmorphism & Huge 3D Controls */}
      <header className="sticky top-0 z-40 glass-header flex h-[80px] shrink-0 items-center justify-between gap-4 px-4 lg:px-8">
        <button
          type="button"
          onClick={() => setView('editor')}
          className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 py-1.5"
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl btn-3d-primary">
            <Scissors className="h-5 w-5 text-white" />
          </span>
          <span className="text-xl sm:text-[26px] font-extrabold tracking-tight glow-brand-text">
            ClipSplit Pro
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-2.5 lg:gap-3 text-base font-bold">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`min-h-[50px] rounded-2xl px-5 py-2.5 whitespace-nowrap shrink-0 font-extrabold ${
                activeView === item.id
                  ? 'btn-3d-active'
                  : 'btn-3d-glass text-slate-700 dark:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          data-testid="finish-top-btn"
          onClick={() => openFinishStudio(true)}
          className="btn-3d-primary inline-flex min-h-[56px] items-center gap-2.5 rounded-2xl px-6 sm:px-8 py-3 text-[16px] sm:text-[17px] font-extrabold whitespace-nowrap shrink-0"
        >
          <Sparkles className="h-5 w-5" />
          Finish
        </button>
      </header>

      {/* Secondary Views */}
      {activeView !== 'editor' ? (
        <main key={activeView} className="flex-1 pb-28 lg:pb-12 smooth-panel">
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
          <div className="glass-panel flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3.5 sm:px-6 py-2.5 text-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <input
                type="text"
                aria-label="Project name"
                value={project.name}
                onChange={(e) => renameProject(e.target.value)}
                className="h-11 w-44 sm:w-64 truncate rounded-2xl border border-white/70 dark:border-sky-300/20 bg-white/55 dark:bg-slate-900/40 px-3 text-sm sm:text-base font-bold text-slate-900 dark:text-white hover:border-sky-400 focus:border-sky-500 focus:bg-white/90 dark:focus:bg-slate-900/80 outline-none shadow-sm"
              />
              <span className="hidden sm:inline text-sky-400">·</span>
              <span className="hidden sm:inline text-xs font-bold text-slate-600 dark:text-sky-200/80 whitespace-nowrap">
                {savedStatus === 'saving' ? 'Saving...' : s.saved}
              </span>
              <span className="hidden sm:inline text-sky-400">·</span>
              <span className="hidden sm:inline text-xs font-bold text-slate-600 dark:text-sky-200/80 whitespace-nowrap">
                {project.mode === 'local' ? s.localMode : s.cloudMode}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={s.undo}
                disabled={undoStackLen === 0}
                onClick={undo}
                className="btn-3d-glass inline-flex h-11 w-11 items-center justify-center rounded-2xl disabled:opacity-40"
              >
                <Undo2 className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label={s.redo}
                disabled={redoStackLen === 0}
                onClick={redo}
                className="btn-3d-glass inline-flex h-11 w-11 items-center justify-center rounded-2xl disabled:opacity-40"
              >
                <Redo2 className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Command palette"
                onClick={() => setShowCommandPalette(true)}
                className="btn-3d-glass hidden sm:inline-flex h-11 items-center gap-1.5 rounded-2xl px-4 text-sm font-bold"
              >
                <Command className="h-4 w-4 text-sky-600 dark:text-sky-300" /> K
              </button>
              <button
                type="button"
                aria-label="Toggle theme"
                onClick={toggleTheme}
                className="btn-3d-glass inline-flex h-11 w-11 items-center justify-center rounded-2xl"
              >
                {theme === 'dark' ? <Sun className="h-5 w-5 text-amber-300" /> : <Moon className="h-5 w-5 text-indigo-600" />}
              </button>
              <PWAInstallButton />
            </div>
          </div>

          {/* Main 3-Column Spacious Desktop Editor Shell / Single-Column Mobile */}
          <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[276px_1fr_452px] min-h-0 overflow-hidden">
            {/* Desktop Left Step Rail — Frosted Glass & 3D Step Buttons */}
            <aside className="hidden lg:flex flex-col glass-panel border-r p-4 overflow-y-auto smooth-scroll">
              <div className="space-y-3">
                {STEPS.map((step) => {
                  const Icon = step.icon;
                  const active = activeStep === step.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setStep(step.id)}
                      className={`flex w-full min-h-[60px] items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left text-[16px] font-extrabold ${
                        active
                          ? 'btn-3d-primary'
                          : 'btn-3d-glass text-slate-700 dark:text-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="h-5 w-5 shrink-0" />
                        <span className="truncate">
                          {step.id}. {step.label}
                        </span>
                      </span>
                      {step.done && !active && (
                        <Check className="h-5 w-5 shrink-0 text-emerald-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-auto space-y-2.5 border-t border-white/60 dark:border-sky-300/15 pt-4 text-sm font-bold">
                <button
                  type="button"
                  onClick={() => setView('history')}
                  className="btn-3d-glass flex min-h-[48px] w-full items-center rounded-2xl px-4 py-2.5 text-left"
                >
                  {s.history}
                </button>
                <button
                  type="button"
                  onClick={() => setView('help')}
                  className="btn-3d-glass flex min-h-[48px] w-full items-center rounded-2xl px-4 py-2.5 text-left"
                >
                  {s.help}
                </button>
              </div>
            </aside>

            {/* Center Stage: Live Preview + Timeline */}
            <section className="flex flex-col items-center justify-between gap-2.5 p-3 sm:p-4 overflow-y-auto min-h-0 smooth-scroll">
              <div className="flex w-full items-center justify-between lg:hidden">
                <span className="text-base font-extrabold text-slate-900 dark:text-white">
                  Live Preview
                </span>
                <button
                  type="button"
                  onClick={() => setMobilePreviewExpanded(!mobilePreviewExpanded)}
                  className="btn-3d-glass inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 py-2 text-sm font-extrabold"
                >
                  {mobilePreviewExpanded ? 'Hide' : 'Show'}
                  {mobilePreviewExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>

              <div className={`w-full transition-all duration-200 ${mobilePreviewExpanded ? 'block' : 'hidden lg:block'}`}>
                <CanvasPreview />
              </div>

              <div className="w-full max-w-[860px]">
                <Timeline />
              </div>
            </section>

            {/* Right Inspector + Clips List */}
            <aside className="flex flex-col glass-panel border-t lg:border-t-0 lg:border-l p-5 sm:p-6 pb-32 lg:pb-6 overflow-y-auto gap-6 smooth-scroll">
              <div key={activeStep} className="flex-1 smooth-panel">
                {activeStep === 1 && <Step1Upload onFileSelected={(f) => setUploadedFile(f)} />}
                {activeStep === 2 && <Step2Split />}
                {activeStep === 3 && <Step3Design />}
                {activeStep === 4 && <Step4Captions uploadedFile={uploadedFile} />}
                {activeStep === 5 && <Step5Metadata />}
                {activeStep === 6 && <Step6Export />}
              </div>

              <div className="border-t border-white/60 dark:border-sky-300/15 pt-5">
                <ClipsList />
              </div>
            </aside>
          </div>
        </main>
      )}

      {/* Mobile Sticky 6-Step Bottom Tab Bar — Frosted Glass & 3D Active Tab */}
      <nav
        aria-label="Editor steps"
        className="fixed bottom-0 inset-x-0 z-30 glass-nav-mobile grid grid-cols-6 gap-1 px-1.5 pt-1.5 pb-2.5 lg:hidden"
      >
        {STEPS.map((step) => {
          const Icon = step.icon;
          const active = activeView === 'editor' && activeStep === step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setStep(step.id)}
              className={`flex h-[70px] flex-col items-center justify-center gap-1 rounded-2xl px-0.5 text-[11px] font-extrabold ${
                active
                  ? 'btn-3d-primary'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/5'
              }`}
            >
              <Icon className="h-6 w-6" />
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
      <FinishStudio
        open={finishStudioOpen}
        autoStart={finishStudioAutoStart}
        onClose={closeFinishStudio}
      />
    </div>
  );
}
