import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { createDefaultBrandProfiles, createDemoProject, createEmptyMetadata } from '../core/demo';
import {
  extractKeywordsOffline,
  formatHashtags,
  sliceCaptionsForClip,
} from '../core/formatters';
import { getRatioDimensions } from '../core/layout';
import { DEFAULT_PLATFORMS } from '../core/platforms';
import { CAPTION_STYLE_PRESETS, LAYOUT_TEMPLATES } from '../core/presets';
import { computeSplitPlan } from '../core/split';
import { clearRenderedClipsForProject } from '../lib/renderedCache';
import type {
  AppView,
  BrandProfile,
  CaptionLine,
  CaptionSettings,
  Clip,
  ClipMetadata,
  DesignSettings,
  DesignTemplate,
  DownloadHistoryEntry,
  EditorStep,
  ExportSettings,
  MetadataSettings,
  PlatformId,
  PlatformLimit,
  Project,
  SourceVideo,
  SplitSettings,
  UILanguage,
} from '../core/types';

const STORAGE_KEY_PROJECTS = 'clipsplit_pro_projects_v2';
const STORAGE_KEY_BRANDS = 'clipsplit_pro_brands_v2';
const STORAGE_KEY_HISTORY = 'clipsplit_pro_history_v2';
const STORAGE_KEY_TEMPLATES = 'clipsplit_pro_templates_v2';
const STORAGE_KEY_UI = 'clipsplit_pro_ui_v3';
const MAX_UNDO = 50;

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSave(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or restricted storage
  }
}

function syncClipsFromSplit(project: Project) {
  const plan = computeSplitPlan(
    project.source.durationSec,
    project.source.fpsNum,
    project.source.fpsDen,
    project.split
  );
  const existingByIndex = new Map<number, Clip>();
  project.clips.forEach((c) => existingByIndex.set(c.index, c));

  const extra =
    (project.design.overlays.introEnabled ? project.design.overlays.introDurationSec : 0) +
    (project.design.overlays.recapCardEnabled ? project.design.overlays.recapDurationSec : 0) +
    (project.design.overlays.endCardEnabled ? project.design.overlays.endCardDurationSec : 0);

  project.clips = plan.segments.map((seg) => {
    const prev = existingByIndex.get(seg.index);
    const captionLines = sliceCaptionsForClip(project.allCaptions, seg.start, seg.end);
    return {
      id: prev?.id ?? `clip_${seg.index}_${Math.round(seg.start * 10)}`,
      index: seg.index,
      start: seg.start,
      end: seg.end,
      duration: seg.duration,
      enabled: prev?.enabled ?? true,
      flaggedShort: seg.flaggedShort,
      shiftedBySmartBoundary: seg.shiftedBySmartBoundary,
      extraSeconds: extra,
      overrides: prev?.overrides ?? {},
      captionLines,
      metadata: prev?.metadata ?? createEmptyMetadata(),
      status: prev?.status === 'done' && prev.start === seg.start && prev.end === seg.end ? 'done' : 'pending',
      progress: prev?.status === 'done' && prev.start === seg.start && prev.end === seg.end ? 100 : 0,
      outputUrl: prev?.outputUrl,
      outputSizeBytes: prev?.outputSizeBytes,
      thumbnailDataUrl: prev?.thumbnailDataUrl,
    };
  });
}

function stripBlobUrlsForPersist(projects: Project[]): Project[] {
  return projects.map((p) => ({
    ...p,
    source: { ...p.source, objectUrl: undefined },
    clips: p.clips.map((c) => ({ ...c, outputUrl: undefined })),
  }));
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppState {
  // Navigation & UI
  activeView: AppView;
  activeStep: EditorStep;
  uiLanguage: UILanguage;
  theme: 'dark' | 'light';
  selectedClipIndex: number;
  currentTimeSec: number;
  isPlaying: boolean;
  playbackRate: number;
  volume: number;
  showShortcuts: boolean;
  showCommandPalette: boolean;
  showOnboarding: boolean;
  savedStatus: 'saved' | 'saving';
  toasts: ToastItem[];
  mobilePreviewExpanded: boolean;
  quickDownloadClipIndex: number | null;
  finishStudioOpen: boolean;
  finishStudioAutoStart: boolean;

  // Data
  projects: Project[];
  activeProjectId: string;
  brandProfiles: BrandProfile[];
  customTemplates: DesignTemplate[];
  downloadHistory: DownloadHistoryEntry[];
  platformLimits: Record<PlatformId, PlatformLimit>;

  // Undo/Redo (snapshots of active project settings)
  undoStack: string[];
  redoStack: string[];

  // Actions
  setView: (view: AppView) => void;
  setStep: (step: EditorStep) => void;
  setUILanguage: (lang: UILanguage) => void;
  toggleTheme: () => void;
  setSelectedClipIndex: (index: number) => void;
  setCurrentTimeSec: (sec: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setVolume: (vol: number) => void;
  setShowShortcuts: (open: boolean) => void;
  setShowCommandPalette: (open: boolean) => void;
  setShowOnboarding: (open: boolean) => void;
  setMobilePreviewExpanded: (expanded: boolean) => void;
  requestQuickDownloadClip: (clipIndex: number) => void;
  clearQuickDownloadClip: () => void;
  openFinishStudio: (autoStart?: boolean) => void;
  closeFinishStudio: () => void;
  addToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;

  // Project lifecycle
  createProject: (name?: string) => void;
  openProject: (id: string) => void;
  deleteProject: (id: string) => void;
  loadDemoProject: () => void;
  renameProject: (name: string) => void;
  setRightsConfirmed: (ok: boolean) => void;
  setProcessingMode: (mode: 'local' | 'cloud') => void;
  replaceSourceVideo: (source: SourceVideo) => void;
  saveVersionSnapshot: (label: string) => void;
  restoreVersionSnapshot: (versionId: string) => void;

  // History
  pushUndo: () => void;
  undo: () => void;
  redo: () => void;

  // Step 2 Split
  updateSplit: (patch: Partial<SplitSettings>) => void;
  adjustBoundary: (clipIndex: number, newEndSec: number) => void;
  toggleClipEnabled: (clipIndex: number) => void;
  resetClipOverrides: (clipIndex: number) => void;

  // Step 3 Design & Brand Profile
  updateDesign: (fn: (d: DesignSettings) => void) => void;
  setCanvasRatio: (ratio: DesignSettings['canvas']['ratio'], customW?: number, customH?: number) => void;
  applyTemplate: (template: DesignTemplate) => void;
  saveCurrentAsTemplate: (name: string, description: string) => void;
  deleteCustomTemplate: (id: string) => void;
  setActiveBrandProfile: (id: string) => void;
  updateBrandProfile: (id: string, fn: (b: BrandProfile) => void) => void;
  createBrandProfile: (name: string) => void;
  deleteBrandProfile: (id: string) => void;
  importBrandProfileJson: (json: string) => boolean;

  // Step 4 Captions
  updateCaptions: (fn: (c: CaptionSettings) => void) => void;
  applyCaptionPreset: (presetId: string) => void;
  setAllCaptions: (lines: CaptionLine[]) => void;
  updateCaptionLine: (lineId: string, patch: Partial<CaptionLine>) => void;
  deleteCaptionLine: (lineId: string) => void;
  addCaptionLine: (afterSec: number, text: string) => void;
  mergeCaptionLineDown: (lineId: string) => void;
  findReplaceCaptions: (find: string, replace: string) => number;
  applyCaptionTranslations: (map: Record<string, string>) => void;

  // Step 5 Metadata
  updateMetadataSettings: (fn: (m: MetadataSettings) => void) => void;
  updateClipMetadata: (clipIndex: number, patch: Partial<ClipMetadata>, pushHistoryField?: string) => void;
  generateBasicMetadataOffline: (targetIndices?: number[]) => void;
  findReplaceAllTitles: (find: string, replace: string) => void;
  bulkAddHashtag: (tag: string) => void;
  bulkRemoveHashtag: (tag: string) => void;

  // Step 6 Export
  updateExportSettings: (patch: Partial<ExportSettings>) => void;
  updateClipRenderState: (clipIndex: number, patch: Partial<Clip>) => void;
  addDownloadHistory: (entry: DownloadHistoryEntry) => void;

  // Platform limits
  updatePlatformLimit: (id: PlatformId, patch: Partial<PlatformLimit>) => void;
  resetAllData: () => void;
}

const initialBrands = safeLoad<BrandProfile[]>(STORAGE_KEY_BRANDS, createDefaultBrandProfiles());
const demoInitial = createDemoProject(initialBrands[0]?.id ?? 'brand_personal');
const initialProjects = safeLoad<Project[]>(STORAGE_KEY_PROJECTS, [demoInitial]);
const initialUi = safeLoad<{ uiLanguage?: UILanguage; theme?: 'dark' | 'light' }>(STORAGE_KEY_UI, {});

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersist(state: AppState) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    safeSave(STORAGE_KEY_PROJECTS, stripBlobUrlsForPersist(state.projects));
    safeSave(STORAGE_KEY_BRANDS, state.brandProfiles);
    safeSave(STORAGE_KEY_TEMPLATES, state.customTemplates);
    safeSave(STORAGE_KEY_HISTORY, state.downloadHistory);
    safeSave(STORAGE_KEY_UI, { uiLanguage: state.uiLanguage, theme: state.theme });
    useAppStore.setState({ savedStatus: 'saved' });
  }, 450);
}

export const useAppStore = create<AppState>()(
  immer((set, get) => {
    const withActive = (fn: (p: Project) => void, recordUndo = false) => {
      if (recordUndo) get().pushUndo();
      set((s) => {
        s.savedStatus = 'saving';
        const p = s.projects.find((item) => item.id === s.activeProjectId);
        if (p) {
          fn(p);
          p.updatedAt = Date.now();
        }
      });
      schedulePersist(get());
    };

    return {
      activeView: 'editor',
      activeStep: 2,
      uiLanguage: 'en',
      theme: initialUi.theme ?? 'light',
      selectedClipIndex: 1,
      currentTimeSec: 1.5,
      isPlaying: false,
      playbackRate: 1,
      volume: 0.9,
      showShortcuts: false,
      showCommandPalette: false,
      showOnboarding: false,
      savedStatus: 'saved',
      toasts: [],
      mobilePreviewExpanded: true,
      quickDownloadClipIndex: null,
      finishStudioOpen: false,
      finishStudioAutoStart: false,

      projects: initialProjects.length > 0 ? initialProjects : [demoInitial],
      activeProjectId: initialProjects[0]?.id ?? demoInitial.id,
      brandProfiles: initialBrands.length > 0 ? initialBrands : createDefaultBrandProfiles(),
      customTemplates: safeLoad<DesignTemplate[]>(STORAGE_KEY_TEMPLATES, []),
      downloadHistory: safeLoad<DownloadHistoryEntry[]>(STORAGE_KEY_HISTORY, []),
      platformLimits: { ...DEFAULT_PLATFORMS },

      undoStack: [],
      redoStack: [],

      setView: (view) => set((s) => { s.activeView = view; }),
      setStep: (step) => set((s) => { s.activeStep = step; s.activeView = 'editor'; }),
      setUILanguage: (lang) => {
        set((s) => { s.uiLanguage = lang; });
        schedulePersist(get());
      },
      toggleTheme: () => {
        set((s) => {
          s.theme = s.theme === 'dark' ? 'light' : 'dark';
        });
        const next = get().theme;
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle('dark', next === 'dark');
        }
        schedulePersist(get());
      },
      setSelectedClipIndex: (index) => set((s) => {
        const p = s.projects.find((x) => x.id === s.activeProjectId);
        const clip = p?.clips.find((c) => c.index === index);
        s.selectedClipIndex = index;
        if (clip) s.currentTimeSec = clip.start + Math.min(0.6, clip.duration * 0.1);
      }),
      setCurrentTimeSec: (sec) => set((s) => { s.currentTimeSec = Math.max(0, sec); }),
      setIsPlaying: (playing) => set((s) => { s.isPlaying = playing; }),
      setPlaybackRate: (rate) => set((s) => { s.playbackRate = rate; }),
      setVolume: (vol) => set((s) => { s.volume = vol; }),
      setShowShortcuts: (open) => set((s) => { s.showShortcuts = open; }),
      setShowCommandPalette: (open) => set((s) => { s.showCommandPalette = open; }),
      setShowOnboarding: (open) => set((s) => { s.showOnboarding = open; }),
      setMobilePreviewExpanded: (expanded) => set((s) => { s.mobilePreviewExpanded = expanded; }),
      requestQuickDownloadClip: (clipIndex) => set((s) => {
        const p = s.projects.find((x) => x.id === s.activeProjectId);
        const clip = p?.clips.find((c) => c.index === clipIndex);
        s.selectedClipIndex = clipIndex;
        if (clip) s.currentTimeSec = clip.start + Math.min(0.6, clip.duration * 0.1);
        s.activeView = 'editor';
        s.activeStep = 6;
        s.quickDownloadClipIndex = clipIndex;
      }),
      clearQuickDownloadClip: () => set((s) => { s.quickDownloadClipIndex = null; }),
      openFinishStudio: (autoStart = true) => set((s) => {
        s.isPlaying = false;
        s.finishStudioOpen = true;
        s.finishStudioAutoStart = autoStart;
      }),
      closeFinishStudio: () => set((s) => {
        s.finishStudioOpen = false;
        s.finishStudioAutoStart = false;
      }),

      addToast: (message, type = 'info') => {
        const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        set((s) => {
          s.toasts.push({ id, message, type });
          if (s.toasts.length > 4) s.toasts.shift();
        });
        setTimeout(() => get().dismissToast(id), 3600);
      },
      dismissToast: (id) => set((s) => { s.toasts = s.toasts.filter((t) => t.id !== id); }),

      createProject: (name) => {
        const defaultBrand = get().brandProfiles[0]?.id ?? 'brand_personal';
        const proj = createDemoProject(defaultBrand);
        proj.id = `proj_${Date.now()}`;
        proj.name = name?.trim() || `Series Project ${get().projects.length + 1}`;
        proj.createdAt = Date.now();
        proj.updatedAt = Date.now();
        proj.rightsConfirmed = false;
        set((s) => {
          s.projects.unshift(proj);
          s.activeProjectId = proj.id;
          s.activeView = 'editor';
          s.activeStep = 1;
          s.selectedClipIndex = 1;
          s.undoStack = [];
          s.redoStack = [];
        });
        schedulePersist(get());
        get().addToast(`Created "${proj.name}"`, 'success');
      },

      openProject: (id) => set((s) => {
        if (s.projects.some((p) => p.id === id)) {
          s.activeProjectId = id;
          s.activeView = 'editor';
          s.selectedClipIndex = 1;
          s.undoStack = [];
          s.redoStack = [];
        }
      }),

      deleteProject: (id) => {
        set((s) => {
          s.projects = s.projects.filter((p) => p.id !== id);
          if (s.projects.length === 0) {
            const fresh = createDemoProject(s.brandProfiles[0]?.id);
            s.projects = [fresh];
          }
          if (s.activeProjectId === id) {
            s.activeProjectId = s.projects[0].id;
          }
        });
        schedulePersist(get());
      },

      loadDemoProject: () => {
        const demo = createDemoProject(get().brandProfiles[0]?.id);
        demo.id = `proj_demo_${Date.now()}`;
        set((s) => {
          s.projects.unshift(demo);
          s.activeProjectId = demo.id;
          s.activeView = 'editor';
          s.activeStep = 2;
          s.selectedClipIndex = 1;
          s.currentTimeSec = 1.5;
        });
        schedulePersist(get());
        get().addToast('Demo project loaded', 'success');
      },

      renameProject: (name) => withActive((p) => { p.name = name; }),
      setRightsConfirmed: (ok) => withActive((p) => { p.rightsConfirmed = ok; }),
      setProcessingMode: (mode) => withActive((p) => { p.mode = mode; }),

      replaceSourceVideo: (source) => {
        withActive((p) => {
          p.source = source;
          if (!source.isDemo) {
            p.name = source.fileName.replace(/\.[^.]+$/, '');
            // Recommend 10s-60s parts covering source nicely
            const defaultDur = source.durationSec <= 90 ? Math.max(5, Math.floor(source.durationSec / 3)) : 60;
            const defaultParts = Math.max(1, Math.min(20, Math.ceil(source.durationSec / defaultDur)));
            p.split.mode = 'equal';
            p.split.secondsPerPart = defaultDur;
            p.split.partsCount = defaultParts;
            p.split.startOffset = 0;
            p.split.endLimit = null;
            p.allCaptions = [];
          }
          syncClipsFromSplit(p);
        }, true);
        set((s) => {
          s.selectedClipIndex = 1;
          s.currentTimeSec = 0;
        });
        clearRenderedClipsForProject(get().activeProjectId);
        get().addToast(`Loaded ${source.fileName}`, 'success');
      },

      saveVersionSnapshot: (label) => {
        withActive((p) => {
          const snap = JSON.stringify({
            split: p.split,
            design: p.design,
            captions: p.captions,
            metadata: p.metadata,
            clips: p.clips.map((c) => ({ ...c, outputUrl: undefined, thumbnailDataUrl: undefined })),
          });
          p.versions.unshift({
            id: `ver_${Date.now()}`,
            label: label || `Snapshot ${p.versions.length + 1}`,
            timestamp: Date.now(),
            snapshotJson: snap,
          });
          if (p.versions.length > 12) p.versions.pop();
        });
        get().addToast('Version snapshot saved', 'success');
      },

      restoreVersionSnapshot: (versionId) => {
        withActive((p) => {
          const found = p.versions.find((v) => v.id === versionId);
          if (!found) return;
          const data = JSON.parse(found.snapshotJson);
          p.split = data.split;
          p.design = data.design;
          p.captions = data.captions;
          p.metadata = data.metadata;
          syncClipsFromSplit(p);
        }, true);
        get().addToast('Snapshot restored', 'success');
      },

      pushUndo: () => {
        const state = get();
        const active = state.projects.find((p) => p.id === state.activeProjectId);
        if (!active) return;
        const snap = JSON.stringify({
          split: active.split,
          design: active.design,
          captions: active.captions,
          metadata: active.metadata,
          allCaptions: active.allCaptions,
        });
        set((s) => {
          s.undoStack.push(snap);
          if (s.undoStack.length > MAX_UNDO) s.undoStack.shift();
          s.redoStack = [];
        });
      },

      undo: () => {
        const state = get();
        if (state.undoStack.length === 0) return;
        const active = state.projects.find((p) => p.id === state.activeProjectId);
        if (!active) return;
        const currentSnap = JSON.stringify({
          split: active.split,
          design: active.design,
          captions: active.captions,
          metadata: active.metadata,
          allCaptions: active.allCaptions,
        });
        const prevSnap = state.undoStack[state.undoStack.length - 1];
        set((s) => {
          s.undoStack.pop();
          s.redoStack.push(currentSnap);
          const p = s.projects.find((x) => x.id === s.activeProjectId);
          if (p) {
            const parsed = JSON.parse(prevSnap);
            p.split = parsed.split;
            p.design = parsed.design;
            p.captions = parsed.captions;
            p.metadata = parsed.metadata;
            p.allCaptions = parsed.allCaptions;
            syncClipsFromSplit(p);
          }
        });
        schedulePersist(get());
      },

      redo: () => {
        const state = get();
        if (state.redoStack.length === 0) return;
        const active = state.projects.find((p) => p.id === state.activeProjectId);
        if (!active) return;
        const currentSnap = JSON.stringify({
          split: active.split,
          design: active.design,
          captions: active.captions,
          metadata: active.metadata,
          allCaptions: active.allCaptions,
        });
        const nextSnap = state.redoStack[state.redoStack.length - 1];
        set((s) => {
          s.redoStack.pop();
          s.undoStack.push(currentSnap);
          const p = s.projects.find((x) => x.id === s.activeProjectId);
          if (p) {
            const parsed = JSON.parse(nextSnap);
            p.split = parsed.split;
            p.design = parsed.design;
            p.captions = parsed.captions;
            p.metadata = parsed.metadata;
            p.allCaptions = parsed.allCaptions;
            syncClipsFromSplit(p);
          }
        });
        schedulePersist(get());
      },

      updateSplit: (patch) => {
        withActive((p) => {
          p.split = { ...p.split, ...patch };
          syncClipsFromSplit(p);
        }, true);
        const active = get().projects.find((p) => p.id === get().activeProjectId);
        if (active && get().selectedClipIndex > active.clips.length) {
          set((s) => { s.selectedClipIndex = Math.max(1, active.clips.length); });
        }
      },

      adjustBoundary: (clipIndex, newEndSec) => {
        withActive((p) => {
          const durations = p.clips.map((c) => Number(c.duration.toFixed(2)));
          const idx = clipIndex - 1;
          if (idx < 0 || idx >= durations.length) return;
          const prevStart = p.clips[idx].start;
          const clampedEnd = Math.max(prevStart + 1, Math.min(p.source.durationSec - 0.5, newEndSec));
          const delta = clampedEnd - p.clips[idx].end;
          durations[idx] = Math.max(1, Number((clampedEnd - prevStart).toFixed(2)));
          if (idx + 1 < durations.length) {
            durations[idx + 1] = Math.max(1, Number((durations[idx + 1] - delta).toFixed(2)));
          }
          p.split.mode = 'custom';
          p.split.customDurations = durations;
          syncClipsFromSplit(p);
        }, true);
      },

      toggleClipEnabled: (clipIndex) => withActive((p) => {
        const clip = p.clips.find((c) => c.index === clipIndex);
        if (clip) clip.enabled = !clip.enabled;
      }),

      resetClipOverrides: (clipIndex) => withActive((p) => {
        const clip = p.clips.find((c) => c.index === clipIndex);
        if (clip) clip.overrides = {};
      }),

      updateDesign: (fn) => withActive((p) => {
        fn(p.design);
        syncClipsFromSplit(p);
      }, true),

      setCanvasRatio: (ratio, customW, customH) => withActive((p) => {
        const dim = getRatioDimensions(ratio, customW ?? p.design.canvas.w, customH ?? p.design.canvas.h);
        p.design.canvas = { ratio, w: dim.w, h: dim.h };
      }, true),

      applyTemplate: (template) => {
        withActive((p) => {
          if (template.design.canvas) p.design.canvas = { ...p.design.canvas, ...template.design.canvas };
          if (template.design.frame) p.design.frame = { ...p.design.frame, ...template.design.frame };
          if (template.design.background) p.design.background = { ...p.design.background, ...template.design.background };
          if (template.design.layoutMode) p.design.layoutMode = template.design.layoutMode;
          p.design.templateId = template.id;
          if (template.captionPresetId) {
            const preset = CAPTION_STYLE_PRESETS.find((cp) => cp.id === template.captionPresetId);
            if (preset) {
              p.captions.stylePresetId = preset.id;
              p.captions.style = { ...preset.style };
            }
          }
        }, true);
        get().addToast(`Applied template "${template.name}"`, 'success');
      },

      saveCurrentAsTemplate: (name, description) => {
        const active = get().projects.find((p) => p.id === get().activeProjectId);
        if (!active) return;
        const tpl: DesignTemplate = {
          id: `tpl_${Date.now()}`,
          name: name.trim() || 'Custom Template',
          description: description.trim() || 'Saved layout template',
          isBuiltIn: false,
          captionPresetId: active.captions.stylePresetId,
          design: JSON.parse(JSON.stringify(active.design)),
        };
        set((s) => { s.customTemplates.unshift(tpl); });
        schedulePersist(get());
        get().addToast(`Saved template "${tpl.name}"`, 'success');
      },

      deleteCustomTemplate: (id) => {
        set((s) => { s.customTemplates = s.customTemplates.filter((t) => t.id !== id); });
        schedulePersist(get());
      },

      setActiveBrandProfile: (id) => withActive((p) => { p.brandProfileId = id; }),

      updateBrandProfile: (id, fn) => {
        set((s) => {
          const b = s.brandProfiles.find((x) => x.id === id);
          if (b) fn(b);
        });
        schedulePersist(get());
      },

      createBrandProfile: (name) => {
        const base = get().brandProfiles[0] ?? createDefaultBrandProfiles()[0];
        const next: BrandProfile = {
          ...JSON.parse(JSON.stringify(base)),
          id: `brand_${Date.now()}`,
          name: name.trim() || `Profile ${get().brandProfiles.length + 1}`,
        };
        set((s) => { s.brandProfiles.push(next); });
        withActive((p) => { p.brandProfileId = next.id; });
        get().addToast(`Created brand profile "${next.name}"`, 'success');
      },

      deleteBrandProfile: (id) => {
        set((s) => {
          if (s.brandProfiles.length <= 1) return;
          s.brandProfiles = s.brandProfiles.filter((b) => b.id !== id);
          s.projects.forEach((p) => {
            if (p.brandProfileId === id) p.brandProfileId = s.brandProfiles[0].id;
          });
        });
        schedulePersist(get());
      },

      importBrandProfileJson: (json) => {
        try {
          const obj = JSON.parse(json) as BrandProfile;
          if (!obj || !obj.displayName) return false;
          obj.id = `brand_imp_${Date.now()}`;
          set((s) => { s.brandProfiles.push(obj); });
          withActive((p) => { p.brandProfileId = obj.id; });
          get().addToast(`Imported "${obj.name}"`, 'success');
          return true;
        } catch {
          return false;
        }
      },

      updateCaptions: (fn) => withActive((p) => { fn(p.captions); }, true),

      applyCaptionPreset: (presetId) => withActive((p) => {
        const preset = CAPTION_STYLE_PRESETS.find((c) => c.id === presetId);
        if (!preset) return;
        p.captions.stylePresetId = preset.id;
        p.captions.style = { ...preset.style };
      }, true),

      setAllCaptions: (lines) => withActive((p) => {
        p.allCaptions = lines;
        p.clips.forEach((c) => {
          c.captionLines = sliceCaptionsForClip(lines, c.start, c.end);
        });
      }, true),

      updateCaptionLine: (lineId, patch) => withActive((p) => {
        const idx = p.allCaptions.findIndex((l) => l.id === lineId);
        if (idx !== -1) {
          const cur = p.allCaptions[idx];
          const updated = { ...cur, ...patch };
          if (patch.text !== undefined) {
            const toks = updated.text.split(/\s+/).filter(Boolean);
            const step = Math.max(0.05, (updated.end - updated.start) / Math.max(1, toks.length));
            updated.words = toks.map((t, i) => ({
              t,
              start: Number((updated.start + i * step).toFixed(2)),
              end: Number((updated.start + (i + 1) * step).toFixed(2)),
              conf: 0.98,
            }));
          }
          p.allCaptions[idx] = updated;
          p.clips.forEach((c) => {
            c.captionLines = sliceCaptionsForClip(p.allCaptions, c.start, c.end);
          });
        }
      }, true),

      deleteCaptionLine: (lineId) => withActive((p) => {
        p.allCaptions = p.allCaptions.filter((l) => l.id !== lineId);
        p.clips.forEach((c) => {
          c.captionLines = sliceCaptionsForClip(p.allCaptions, c.start, c.end);
        });
      }, true),

      addCaptionLine: (afterSec, text) => withActive((p) => {
        const line: CaptionLine = {
          id: `cap_${Date.now()}`,
          start: Number(afterSec.toFixed(2)),
          end: Number(Math.min(p.source.durationSec, afterSec + 3.5).toFixed(2)),
          text,
          words: text.split(/\s+/).filter(Boolean).map((t, i, arr) => {
            const step = 3.5 / arr.length;
            return { t, start: afterSec + i * step, end: afterSec + (i + 1) * step, conf: 1 };
          }),
        };
        p.allCaptions.push(line);
        p.allCaptions.sort((a, b) => a.start - b.start);
        p.clips.forEach((c) => {
          c.captionLines = sliceCaptionsForClip(p.allCaptions, c.start, c.end);
        });
      }, true),

      mergeCaptionLineDown: (lineId) => withActive((p) => {
        const idx = p.allCaptions.findIndex((l) => l.id === lineId);
        if (idx === -1 || idx >= p.allCaptions.length - 1) return;
        const a = p.allCaptions[idx];
        const b = p.allCaptions[idx + 1];
        a.end = b.end;
        a.text = `${a.text} ${b.text}`.trim();
        a.words = [...a.words, ...b.words];
        p.allCaptions.splice(idx + 1, 1);
        p.clips.forEach((c) => {
          c.captionLines = sliceCaptionsForClip(p.allCaptions, c.start, c.end);
        });
      }, true),

      findReplaceCaptions: (find, replace) => {
        if (!find) return 0;
        let count = 0;
        withActive((p) => {
          p.allCaptions.forEach((l) => {
            if (l.text.includes(find)) {
              const parts = l.text.split(find);
              count += parts.length - 1;
              l.text = parts.join(replace);
            }
          });
          p.clips.forEach((c) => {
            c.captionLines = sliceCaptionsForClip(p.allCaptions, c.start, c.end);
          });
        }, true);
        return count;
      },

      applyCaptionTranslations: (map) => withActive((p) => {
        p.allCaptions.forEach((l) => {
          if (map[l.id]) l.translation = map[l.id];
        });
        p.clips.forEach((c) => {
          c.captionLines = sliceCaptionsForClip(p.allCaptions, c.start, c.end);
        });
      }),

      updateMetadataSettings: (fn) => withActive((p) => { fn(p.metadata); }, true),

      updateClipMetadata: (clipIndex, patch, pushHistoryField) => withActive((p) => {
        const clip = p.clips.find((c) => c.index === clipIndex);
        if (!clip) return;
        if (pushHistoryField) {
          const prevVal = String((clip.metadata as unknown as Record<string, unknown>)[pushHistoryField] ?? '');
          clip.metadata.history.unshift({ field: pushHistoryField, value: prevVal, timestamp: Date.now() });
          if (clip.metadata.history.length > 10) clip.metadata.history.pop();
        }
        clip.metadata = {
          ...clip.metadata,
          ...patch,
          status: patch.status ?? 'edited',
        };
      }),

      generateBasicMetadataOffline: (targetIndices) => {
        withActive((p) => {
          const targets = targetIndices
            ? p.clips.filter((c) => targetIndices.includes(c.index))
            : p.clips.filter((c) => !c.metadata.locked);

          for (const clip of targets) {
            const transcript = clip.captionLines.map((l) => l.text).join(' ').trim();
            const keywords = extractKeywordsOffline(transcript || p.metadata.seriesTitle, 6);
            const lowSpeech = transcript.split(/\s+/).filter(Boolean).length < 12 && !clip.metadata.userContextHint;
            const titleBase =
              clip.metadata.userContextHint.trim() ||
              (lowSpeech
                ? p.metadata.seriesTitle || p.name
                : keywords.slice(0, 4).join(' ') || p.metadata.seriesTitle);
            const groups = {
              series: p.metadata.seriesHashtags,
              brand: p.metadata.hashtags.alwaysInclude,
              niche: p.metadata.nicheKeywords.map((k) => `#${k}`),
              broad: ['#Reels', '#Shorts'],
              locale: ['#Series', '#Clips'],
              partSpecific: keywords.slice(0, 3).map((k) => `#${k}`),
            };
            const finalHashtags = formatHashtags(groups, {
              count: p.metadata.hashtags.count,
              caseStyle: p.metadata.hashtags.caseStyle,
              alwaysInclude: p.metadata.hashtags.alwaysInclude,
              neverInclude: p.metadata.hashtags.neverInclude,
            });
            clip.metadata = {
              ...clip.metadata,
              status: 'ready',
              titles: [
                { text: titleBase, style: 'plain', charCount: titleBase.length, platformFit: true, hookStrength: 3 },
                { text: `${titleBase} — Key Idea`, style: 'howto', charCount: titleBase.length + 11, platformFit: true, hookStrength: 4 },
              ],
              selectedTitleIndex: 0,
              selectedTitle: titleBase,
              onScreenHook: keywords.slice(0, 3).join(' ') || p.metadata.seriesTitle,
              description: transcript ? `${transcript.slice(0, 180)}...` : p.metadata.seriesSummary,
              cta: p.metadata.ctaTemplate || 'Follow for the next part.',
              hashtags: groups,
              finalHashtags,
              seoKeywords: keywords,
              youtubeTags: [...keywords, ...p.metadata.nicheKeywords].slice(0, 12),
              thumbnailText: keywords.slice(0, 2).join(' ') || `Part ${clip.index}`,
              nextPartTeaser: clip.index < p.clips.length ? `Next up: Part ${clip.index + 1}` : 'Series complete!',
              pinnedComment: `What stood out most in this part?`,
              altText: `Clip ${clip.index} from ${p.metadata.seriesTitle}.`,
              flags: { lowSpeech, possiblySensitive: false, namesToVerify: [] },
            };
          }
        }, true);
        get().addToast('Metadata generated in Basic offline mode', 'success');
      },

      findReplaceAllTitles: (find, replace) => {
        if (!find) return;
        withActive((p) => {
          p.clips.forEach((c) => {
            if (!c.metadata.locked && c.metadata.selectedTitle.includes(find)) {
              c.metadata.selectedTitle = c.metadata.selectedTitle.split(find).join(replace);
            }
          });
        }, true);
      },

      bulkAddHashtag: (tag) => {
        const clean = tag.trim().startsWith('#') ? tag.trim() : `#${tag.trim()}`;
        if (clean.length < 2) return;
        withActive((p) => {
          p.clips.forEach((c) => {
            if (!c.metadata.locked && !c.metadata.finalHashtags.includes(clean)) {
              c.metadata.finalHashtags.push(clean);
            }
          });
        }, true);
      },

      bulkRemoveHashtag: (tag) => {
        const low = tag.toLowerCase();
        withActive((p) => {
          p.clips.forEach((c) => {
            if (!c.metadata.locked) {
              c.metadata.finalHashtags = c.metadata.finalHashtags.filter((t) => t.toLowerCase() !== low);
            }
          });
        }, true);
      },

      updateExportSettings: (patch) => withActive((p) => {
        p.exportSettings = { ...p.exportSettings, ...patch };
      }),

      updateClipRenderState: (clipIndex, patch) => set((s) => {
        const p = s.projects.find((x) => x.id === s.activeProjectId);
        const clip = p?.clips.find((c) => c.index === clipIndex);
        if (clip) Object.assign(clip, patch);
      }),

      addDownloadHistory: (entry) => {
        set((s) => {
          s.downloadHistory.unshift(entry);
          if (s.downloadHistory.length > 30) s.downloadHistory.pop();
        });
        schedulePersist(get());
      },

      updatePlatformLimit: (id, patch) => set((s) => {
        s.platformLimits[id] = { ...s.platformLimits[id], ...patch };
      }),

      resetAllData: () => {
        localStorage.removeItem(STORAGE_KEY_PROJECTS);
        localStorage.removeItem(STORAGE_KEY_BRANDS);
        localStorage.removeItem(STORAGE_KEY_HISTORY);
        localStorage.removeItem(STORAGE_KEY_TEMPLATES);
        const freshBrands = createDefaultBrandProfiles();
        const freshProj = createDemoProject(freshBrands[0].id);
        set((s) => {
          s.brandProfiles = freshBrands;
          s.projects = [freshProj];
          s.activeProjectId = freshProj.id;
          s.customTemplates = [];
          s.downloadHistory = [];
          s.selectedClipIndex = 1;
          s.undoStack = [];
          s.redoStack = [];
        });
        get().addToast('All local data reset to defaults', 'info');
      },
    };
  })
);

export const useActiveProject = (): Project => {
  return useAppStore(
    (s) => s.projects.find((p) => p.id === s.activeProjectId) ?? s.projects[0]
  );
};

export const useActiveBrandProfile = (): BrandProfile => {
  const proj = useActiveProject();
  return useAppStore(
    (s) => s.brandProfiles.find((b) => b.id === proj.brandProfileId) ?? s.brandProfiles[0]
  );
};

export const getBuiltInTemplates = () => LAYOUT_TEMPLATES;
