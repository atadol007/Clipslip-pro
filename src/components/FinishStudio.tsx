import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  Film,
  FolderArchive,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  StopCircle,
  X,
} from 'lucide-react';
import {
  buildPostReadyText,
  buildPostingPlan,
  formatFileName,
  formatFileSize,
  formatPartLabel,
  formatTime,
  serializePostingPlanCsv,
  serializePostingPlanIcs,
} from '../core/formatters';
import type { Clip } from '../core/types';
import {
  buildProjectZip,
  exportClipToBlob,
  triggerDownloadBlob,
} from '../lib/renderEngine';
import {
  clearRenderedClipsForProject,
  getRenderedClipsForProject,
  setRenderedClip,
  setRenderedClipsForProject,
  type RenderedClipEntry,
} from '../lib/renderedCache';
import { useActiveBrandProfile, useActiveProject, useAppStore } from '../store/useAppStore';

interface FinishStudioProps {
  open: boolean;
  autoStart: boolean;
  onClose: () => void;
}

export function FinishStudio({ open, autoStart, onClose }: FinishStudioProps) {
  const project = useActiveProject();
  const profile = useActiveBrandProfile();
  const platformLimits = useAppStore((s) => s.platformLimits);
  const updateClipRenderState = useAppStore((s) => s.updateClipRenderState);
  const addDownloadHistory = useAppStore((s) => s.addDownloadHistory);
  const addToast = useAppStore((s) => s.addToast);

  const [isRunning, setIsRunning] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [activeClipIndex, setActiveClipIndex] = useState<number | null>(null);
  const [clipProgressMap, setClipProgressMap] = useState<Record<number, number>>({});
  const [clipErrors, setClipErrors] = useState<Record<number, string>>({});
  const [renderedMap, setRenderedMap] = useState<Map<number, RenderedClipEntry>>(() =>
    getRenderedClipsForProject(project.id)
  );
  const [buildingZip, setBuildingZip] = useState(false);
  const [zipPct, setZipPct] = useState(0);
  const [zipInfo, setZipInfo] = useState<{ blob: Blob; name: string; size: number; count: number } | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [previewClip, setPreviewClip] = useState<{ clip: Clip; url: string; ext: string; size: number } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const autoStartedRef = useRef(false);
  const startClockRef = useRef<number>(0);

  const enabledClips = useMemo(() => project.clips.filter((c) => c.enabled), [project.clips]);
  const platform = platformLimits[project.metadata.activePlatform];
  const es = project.exportSettings;
  const effectiveFps = es.fps === 'source' ? '60' : es.fps;

  const getClipFileName = useCallback(
    (clipIndex: number, ext: string) =>
      formatFileName(es.nameTemplate, project.name, clipIndex, enabledClips.length, ext, 'latin'),
    [es.nameTemplate, project.name, enabledClips.length]
  );

  // Sync rendered cache when opened or project changes
  useEffect(() => {
    if (!open) {
      autoStartedRef.current = false;
      return;
    }
    const cached = getRenderedClipsForProject(project.id);
    setRenderedMap(cached);
    setZipInfo(null);
    setCancelled(false);
    setClipErrors({});
    const initialPct: Record<number, number> = {};
    cached.forEach((_, idx) => {
      initialPct[idx] = 100;
    });
    setClipProgressMap(initialPct);
  }, [open, project.id]);

  // Live elapsed timer while processing
  useEffect(() => {
    if (!isRunning) return;
    startClockRef.current = Date.now();
    setElapsedSec(0);
    const id = setInterval(() => {
      setElapsedSec(Math.max(0, (Date.now() - startClockRef.current) / 1000));
    }, 250);
    return () => clearInterval(id);
  }, [isRunning]);

  // Clean up preview blob URL on close/change
  useEffect(() => {
    return () => {
      if (previewClip?.url) {
        URL.revokeObjectURL(previewClip.url);
      }
    };
  }, [previewClip?.url]);

  const buildAndCacheZip = useCallback(
    async (mapToZip: Map<number, RenderedClipEntry>, autoDownload = false) => {
      if (mapToZip.size === 0) return;
      setBuildingZip(true);
      setZipPct(0);
      try {
        const postingStartIso = new Date(Date.now() + 3600 * 1000 * 2).toISOString();
        const zipBlob = await buildProjectZip({
          project,
          renderedClips: mapToZip,
          postingStartIso,
          postingIntervalHours: 24,
          onProgress: (pct) => setZipPct(pct),
        });
        const zipName = `${project.name.replace(/[^\p{L}\p{N}_-]+/gu, '_')}_ClipSplit.zip`;
        setZipInfo({ blob: zipBlob, name: zipName, size: zipBlob.size, count: mapToZip.size });
        addDownloadHistory({
          id: `dl_studio_${Date.now()}`,
          projectId: project.id,
          projectName: project.name,
          timestamp: Date.now(),
          clipCount: mapToZip.size,
          totalSizeBytes: zipBlob.size,
          format: `ZIP (${effectiveFps} FPS · video + captions + metadata)`,
          resolution: es.resolution,
        });
        if (autoDownload) {
          await triggerDownloadBlob(zipBlob, zipName);
          addToast(`Downloaded ZIP with ${mapToZip.size} clips`, 'success');
        }
      } catch (err) {
        addToast(err instanceof Error ? err.message : 'Could not build ZIP file.', 'error');
      } finally {
        setBuildingZip(false);
        setZipPct(0);
      }
    },
    [addDownloadHistory, addToast, effectiveFps, es.resolution, project]
  );

  const runBatch = useCallback(
    async (options?: { forceAll?: boolean; onlyClipIndex?: number }) => {
      if (isRunning || enabledClips.length === 0) return;
      const forceAll = Boolean(options?.forceAll);
      const onlyClipIndex = options?.onlyClipIndex;

      setIsRunning(true);
      setCancelled(false);
      setZipInfo(null);

      const controller = new AbortController();
      abortRef.current = controller;

      // Keep Android screen awake during clip creation
      try {
        window.ClipSplitAndroid?.setKeepScreenOn?.(true);
      } catch {
        // Ignore bridge errors on web
      }

      const workingMap = forceAll
        ? new Map<number, RenderedClipEntry>()
        : new Map<number, RenderedClipEntry>(getRenderedClipsForProject(project.id));

      if (forceAll) {
        clearRenderedClipsForProject(project.id);
        setRenderedMap(new Map());
        setClipProgressMap({});
        setClipErrors({});
      } else if (onlyClipIndex != null) {
        setClipErrors((prev) => {
          const copy = { ...prev };
          delete copy[onlyClipIndex];
          return copy;
        });
      }

      const targets =
        onlyClipIndex != null
          ? enabledClips.filter((c) => c.index === onlyClipIndex)
          : enabledClips;

      try {
        for (const clip of targets) {
          if (controller.signal.aborted) break;
          if (!forceAll && onlyClipIndex == null && workingMap.has(clip.index)) {
            setClipProgressMap((prev) => ({ ...prev, [clip.index]: 100 }));
            continue;
          }

          setActiveClipIndex(clip.index);
          setClipProgressMap((prev) => ({ ...prev, [clip.index]: 1 }));
          updateClipRenderState(clip.index, { status: 'rendering', progress: 1, error: undefined });

          try {
            const result = await exportClipToBlob({
              project,
              clip,
              profile,
              platform,
              signal: controller.signal,
              onProgress: (pct) => {
                setClipProgressMap((prev) => ({ ...prev, [clip.index]: pct }));
                updateClipRenderState(clip.index, { progress: pct });
              },
            });

            workingMap.set(clip.index, result);
            setRenderedClip(project.id, clip.index, result);
            setRenderedMap(new Map(workingMap));
            setClipProgressMap((prev) => ({ ...prev, [clip.index]: 100 }));
            setClipErrors((prev) => {
              const copy = { ...prev };
              delete copy[clip.index];
              return copy;
            });
            updateClipRenderState(clip.index, {
              status: 'done',
              progress: 100,
              outputSizeBytes: result.blob.size,
              thumbnailDataUrl: result.thumbnailDataUrl,
            });
            // Brief breather so mobile garbage collection runs smoothly between clips
            await new Promise((r) => setTimeout(r, 120));
          } catch (err) {
            if (controller.signal.aborted) {
              updateClipRenderState(clip.index, { status: 'pending', progress: 0 });
              setCancelled(true);
              break;
            }
            const msg = err instanceof Error ? err.message : 'Failed to create clip.';
            setClipErrors((prev) => ({ ...prev, [clip.index]: msg }));
            updateClipRenderState(clip.index, { status: 'error', error: msg });
          }
        }

        setRenderedClipsForProject(project.id, workingMap);
        setRenderedMap(new Map(workingMap));

        if (!controller.signal.aborted && workingMap.size > 0) {
          try {
            window.ClipSplitAndroid?.vibrateTick?.();
          } catch {
            // Ignore on web
          }
          await buildAndCacheZip(workingMap, false);
          if (onlyClipIndex != null) {
            addToast(`Part ${onlyClipIndex} is ready to download`, 'success');
          } else {
            addToast(`All ${workingMap.size} clips created at ${effectiveFps} FPS!`, 'success');
          }
        }
      } finally {
        try {
          window.ClipSplitAndroid?.setKeepScreenOn?.(false);
        } catch {
          // Ignore on web
        }
        setIsRunning(false);
        setActiveClipIndex(null);
        abortRef.current = null;
      }
    },
    [
      addToast,
      buildAndCacheZip,
      effectiveFps,
      enabledClips,
      isRunning,
      platform,
      profile,
      project,
      updateClipRenderState,
    ]
  );

  // Auto-start when opened via the top Finish button or Step 6 Finish CTA
  useEffect(() => {
    if (!open || !autoStart || autoStartedRef.current) return;
    autoStartedRef.current = true;
    const cached = getRenderedClipsForProject(project.id);
    const missingAny = enabledClips.some((c) => !cached.has(c.index));
    if (missingAny) {
      void runBatch({ forceAll: false });
    } else if (cached.size > 0 && !zipInfo) {
      void buildAndCacheZip(cached, false);
    }
  }, [open, autoStart, enabledClips, project.id, runBatch, buildAndCacheZip, zipInfo]);

  if (!open) return null;

  const readyCount = enabledClips.filter((c) => renderedMap.has(c.index)).length;
  const totalCount = Math.max(1, enabledClips.length);
  const overallPct = enabledClips.length === 0
    ? 0
    : Math.min(
        100,
        Math.round(
          enabledClips.reduce((acc, c) => {
            if (renderedMap.has(c.index)) return acc + 100;
            return acc + (clipProgressMap[c.index] || 0);
          }, 0) / totalCount
        )
      );

  const totalBytes = enabledClips.reduce((sum, c) => sum + (renderedMap.get(c.index)?.blob.size || 0), 0);
  const totalDurationSec = enabledClips.reduce((sum, c) => sum + c.duration, 0);
  const allComplete = !isRunning && enabledClips.length > 0 && readyCount === enabledClips.length;

  const estRemainingSec =
    isRunning && overallPct > 5
      ? Math.max(0, Math.round((elapsedSec / overallPct) * (100 - overallPct)))
      : null;

  const ringRadius = 82;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - overallPct / 100);

  const handleClose = () => {
    if (isRunning) {
      abortRef.current?.abort();
    }
    setPreviewClip(null);
    onClose();
  };

  const handleDownloadAllSeparately = async () => {
    const ready = enabledClips.filter((c) => renderedMap.has(c.index));
    if (ready.length === 0) return;
    addToast(`Saving ${ready.length} clips safely one by one...`, 'info');
    for (let i = 0; i < ready.length; i++) {
      const clip = ready[i];
      const entry = renderedMap.get(clip.index);
      if (!entry) continue;
      try {
        await triggerDownloadBlob(entry.blob, getClipFileName(clip.index, entry.ext));
      } catch (err) {
        addToast(err instanceof Error ? err.message : `Failed saving Part ${clip.index}`, 'error');
      }
      if (i < ready.length - 1) {
        await new Promise((r) => setTimeout(r, 600));
      }
    }
  };

  const handleCopyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      addToast(`Copied ${label}`, 'success');
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      addToast('Could not copy to clipboard.', 'error');
    }
  };

  const handleCopyAllMetadata = async () => {
    const allText = enabledClips
      .map((clip) => buildPostReadyText(clip, enabledClips.length, project.metadata))
      .join('\n\n────────────────────────\n\n');
    await handleCopyText(allText, 'all_meta', 'all titles & hashtags');
  };

  const openPreview = (clip: Clip, entry: RenderedClipEntry) => {
    if (previewClip?.url) URL.revokeObjectURL(previewClip.url);
    const url = URL.createObjectURL(entry.blob);
    setPreviewClip({ clip, url, ext: entry.ext, size: entry.blob.size });
  };

  return (
    <div
      data-testid="finish-studio"
      className="fixed inset-0 z-50 flex flex-col glow-aurora-bg text-[#0F172A] dark:text-[#F1F5F9] overflow-hidden"
    >
      {/* Top Studio Header — Frosted Glass */}
      <header className="glass-header flex h-[76px] shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={handleClose}
          className="btn-3d-glass inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2 text-sm sm:text-base font-extrabold whitespace-nowrap"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="hidden sm:inline">Back to Editor</span>
          <span className="sm:hidden">Back</span>
        </button>

        <div className="min-w-0 text-center">
          <div className="truncate text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            {project.name}
          </div>
          <div className="text-xs font-bold text-slate-600 dark:text-sky-200/85 tabular-nums">
            {project.design.canvas.ratio} · {es.resolution} · {effectiveFps} FPS · {enabledClips.length} parts
          </div>
        </div>

        <div
          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold tabular-nums ${
            allComplete
              ? 'btn-3d-emerald'
              : 'btn-3d-active'
          }`}
        >
          {isRunning && <Loader2 className="h-4 w-4 animate-spin" />}
          {allComplete && <CheckCircle2 className="h-4 w-4" />}
          {overallPct}%
        </div>
      </header>

      {/* Scrollable Full-Page Body */}
      <div className="flex-1 overflow-y-auto smooth-scroll px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-8">
          {/* HERO: Progress Ring during rendering OR Complete Celebration Banner */}
          {isRunning ? (
            <section className="glass-card rounded-[32px] p-8 sm:p-14 text-center">
              <div className="mx-auto relative flex h-60 w-60 items-center justify-center">
                <svg className="h-60 w-60 -rotate-90 drop-shadow-[0_0_18px_rgba(56,189,248,0.45)]" viewBox="0 0 196 196">
                  <circle
                    cx="98"
                    cy="98"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="15"
                    className="text-sky-200/65 dark:text-slate-800"
                  />
                  <circle
                    cx="98"
                    cy="98"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#finishRingGrad)"
                    strokeWidth="15"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-200 ease-out"
                  />
                  <defs>
                    <linearGradient id="finishRingGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#22D3EE" />
                      <stop offset="50%" stopColor="#3B82F6" />
                      <stop offset="100%" stopColor="#6366F1" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    data-testid="overall-progress-pct"
                    className="text-5xl sm:text-6xl font-extrabold tracking-tight tabular-nums glow-brand-text"
                  >
                    {overallPct}%
                  </span>
                  <span className="mt-1 text-sm font-semibold text-slate-500 dark:text-[#8B94B3]">
                    of 100%
                  </span>
                </div>
              </div>

              <h1 className="mt-6 text-2xl sm:text-4xl font-extrabold tracking-tight">
                {activeClipIndex != null
                  ? `Creating Part ${activeClipIndex} of ${enabledClips.length}...`
                  : 'Preparing your clips...'}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-slate-500 dark:text-[#8B94B3]">
                Rendering smooth {effectiveFps} FPS clips with your frame, branding, and captions. Keep this screen open.
              </p>

              {/* Overall horizontal bar */}
              <div className="mx-auto mt-7 max-w-2xl">
                <div className="h-4 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1E2640]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-500 to-indigo-500 shadow-[0_0_16px_rgba(56,189,248,0.6)] transition-all duration-200 ease-out"
                    style={{ width: `${Math.max(2, overallPct)}%` }}
                  />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-bold text-slate-600 dark:text-sky-200 tabular-nums">
                  <span>Ready: {readyCount}/{enabledClips.length}</span>
                  <span>Elapsed: {formatTime(elapsedSec)}</span>
                  {estRemainingSec != null && <span>Est. left: {formatTime(estRemainingSec)}</span>}
                  <span>{effectiveFps} FPS</span>
                </div>
              </div>

              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="btn-3d-danger inline-flex min-h-[58px] items-center gap-2.5 rounded-2xl px-9 py-3.5 text-base font-extrabold"
                >
                  <StopCircle className="h-5 w-5" />
                  Cancel
                </button>
              </div>
            </section>
          ) : (
            <section className="glass-card rounded-[32px] p-6 sm:p-9">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="space-y-2.5">
                  <div
                    className={`inline-flex items-center gap-2 rounded-2xl px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide border ${
                      allComplete
                        ? 'bg-emerald-400/20 text-emerald-800 dark:text-emerald-200 border-emerald-400/50'
                        : 'bg-sky-400/20 text-sky-800 dark:text-sky-200 border-sky-400/50'
                    }`}
                  >
                    {allComplete ? <Sparkles className="h-4 w-4" /> : <Film className="h-4 w-4" />}
                    {allComplete
                      ? '100% Complete — Ready to Download'
                      : cancelled
                      ? `Paused at ${overallPct}%`
                      : `${overallPct}% Ready`}
                  </div>

                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {allComplete
                      ? `All ${readyCount} clips are ready!`
                      : readyCount > 0
                      ? `${readyCount} of ${enabledClips.length} clips ready`
                      : `Create all ${enabledClips.length} clips at ${effectiveFps} FPS`}
                  </h1>

                  <p className="text-sm sm:text-base font-semibold text-slate-600 dark:text-sky-200/85 tabular-nums">
                    {formatTime(totalDurationSec)} total duration · {es.resolution} · {effectiveFps} FPS
                    {totalBytes > 0 ? ` · ${formatFileSize(totalBytes)} total size` : ''}
                  </p>
                </div>

                {/* Primary Bulk Actions — Huge Sculpted 3D Buttons */}
                <div className="flex flex-col sm:flex-row flex-wrap gap-3.5 shrink-0">
                  {readyCount < enabledClips.length && (
                    <button
                      type="button"
                      onClick={() => void runBatch({ forceAll: false })}
                      className="btn-3d-primary inline-flex min-h-[62px] items-center justify-center gap-2.5 rounded-2xl px-8 py-4 text-[17px] font-extrabold"
                    >
                      <Play className="h-5 w-5" />
                      {readyCount > 0 ? `Finish remaining (${enabledClips.length - readyCount})` : `Create all ${enabledClips.length} clips`}
                    </button>
                  )}

                  {readyCount > 0 && (
                    <button
                      type="button"
                      disabled={buildingZip}
                      onClick={() => {
                        if (zipInfo) {
                          void triggerDownloadBlob(zipInfo.blob, zipInfo.name).then(() => {
                            addToast(`Downloaded ${zipInfo.name}`, 'success');
                          }).catch(() => {
                            addToast('Could not save ZIP file. Try saving clips separately.', 'error');
                          });
                        } else {
                          void buildAndCacheZip(renderedMap, true);
                        }
                      }}
                      className="btn-3d-emerald inline-flex min-h-[62px] items-center justify-center gap-2 rounded-2xl px-4 sm:px-8 py-4 text-[15px] sm:text-[17px] font-extrabold disabled:opacity-65 whitespace-nowrap"
                    >
                      {buildingZip ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : <FolderArchive className="h-5 w-5 shrink-0" />}
                      {buildingZip
                        ? `Preparing ZIP ${zipPct}%...`
                        : `Download All (ZIP${zipInfo ? ` · ${formatFileSize(zipInfo.size)}` : ''})`}
                    </button>
                  )}

                  {readyCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadAllSeparately()}
                      className="btn-3d-glass inline-flex min-h-[62px] items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-[16px] font-extrabold"
                    >
                      <Download className="h-5 w-5 text-sky-600 dark:text-sky-300" />
                      Save Separately ({readyCount})
                    </button>
                  )}
                </div>
              </div>

              {/* Extra Pro Action Strip */}
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/70 dark:border-sky-300/15 pt-5">
                <button
                  type="button"
                  onClick={() => void handleCopyAllMetadata()}
                  className="btn-3d-glass inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 text-xs sm:text-sm font-extrabold"
                >
                  <Copy className="h-4 w-4 text-sky-600 dark:text-sky-300" />
                  {copiedId === 'all_meta' ? 'Copied all!' : 'Copy all titles & hashtags'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const plan = buildPostingPlan(
                      enabledClips,
                      project.metadata,
                      new Date(Date.now() + 3600 * 1000 * 2).toISOString(),
                      24
                    );
                    triggerDownloadBlob(new Blob([serializePostingPlanCsv(plan)], { type: 'text/csv' }), 'posting_plan.csv');
                    addToast('Downloaded posting_plan.csv', 'success');
                  }}
                  className="btn-3d-glass inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 text-xs sm:text-sm font-extrabold"
                >
                  <Calendar className="h-4 w-4 text-sky-600 dark:text-sky-300" />
                  Posting Plan CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const plan = buildPostingPlan(
                      enabledClips,
                      project.metadata,
                      new Date(Date.now() + 3600 * 1000 * 2).toISOString(),
                      24
                    );
                    triggerDownloadBlob(new Blob([serializePostingPlanIcs(plan, project.name)], { type: 'text/calendar' }), 'posting_plan.ics');
                    addToast('Downloaded posting_plan.ics', 'success');
                  }}
                  className="btn-3d-glass inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 text-xs sm:text-sm font-extrabold"
                >
                  <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                  Calendar ICS
                </button>
                {readyCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void runBatch({ forceAll: true })}
                    className="btn-3d-glass inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 text-xs sm:text-sm font-extrabold sm:ml-auto"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Recreate all
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Responsive Grid of All Clip Cards */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">
                Your clips ({enabledClips.length})
              </h2>
              <span className="text-sm font-semibold text-slate-500 dark:text-[#8B94B3] tabular-nums">
                {readyCount}/{enabledClips.length} ready
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {enabledClips.map((clip) => {
                const entry = renderedMap.get(clip.index);
                const pct = entry ? 100 : clipProgressMap[clip.index] || 0;
                const isActive = isRunning && activeClipIndex === clip.index;
                const err = clipErrors[clip.index];
                const label = formatPartLabel(
                  project.split.labelTemplate,
                  clip.index,
                  project.clips.length,
                  'latin',
                  project.split.startNumber
                );
                const postText = buildPostReadyText(clip, enabledClips.length, project.metadata);

                return (
                  <article
                    key={clip.id}
                    className={`glass-card flex flex-col overflow-hidden rounded-3xl transition-all ${
                      entry
                        ? 'border-emerald-400/60'
                        : isActive
                        ? 'border-sky-400 ring-2 ring-sky-400/40'
                        : err
                        ? 'border-red-400/60'
                        : ''
                    }`}
                  >
                    {/* Preview Thumbnail Area */}
                    <div className="relative flex aspect-video w-full items-center justify-center bg-[#0B0F1A] overflow-hidden">
                      {entry?.thumbnailDataUrl ? (
                        <img
                          src={entry.thumbnailDataUrl}
                          alt={label}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <Film className="h-10 w-10 text-slate-600" />
                      )}

                      <div className="absolute top-2.5 left-2.5 rounded-xl bg-black/75 px-2.5 py-1 text-xs font-extrabold text-white backdrop-blur-sm">
                        {label}
                      </div>

                      <div className="absolute top-2.5 right-2.5 rounded-xl bg-black/75 px-2.5 py-1 text-[11px] font-extrabold text-white tabular-nums backdrop-blur-sm">
                        {entry ? `${entry.ext.toUpperCase()} · ${effectiveFps} FPS` : isActive ? `${pct}%` : `${formatTime(clip.duration)}`}
                      </div>

                      {entry && (
                        <button
                          type="button"
                          aria-label={`Preview ${label}`}
                          onClick={() => openPreview(clip, entry)}
                          className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-95 hover:bg-black/40 transition-colors"
                        >
                          <span className="btn-3d-glass flex h-13 w-13 items-center justify-center rounded-full">
                            <Play className="h-5 w-5 ml-0.5 text-sky-700" />
                          </span>
                        </button>
                      )}

                      {isActive && (
                        <div className="absolute inset-x-0 bottom-0 h-2 bg-white/20">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-400 to-indigo-500 transition-all duration-150"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Card Details */}
                    <div className="flex flex-1 flex-col p-4 sm:p-5 gap-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono font-bold text-slate-600 dark:text-sky-200 tabular-nums">
                          <span>{formatTime(clip.start)}–{formatTime(clip.end)}</span>
                          <span>{entry ? formatFileSize(entry.blob.size) : isActive ? `Creating ${pct}%` : err ? 'Failed' : 'Waiting'}</span>
                        </div>
                        <h3 className="mt-1.5 line-clamp-2 text-[15px] font-extrabold text-slate-900 dark:text-white">
                          {clip.metadata.selectedTitle || `${project.name} — ${label}`}
                        </h3>
                        {err && (
                          <div className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-red-500">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{err}</span>
                          </div>
                        )}
                      </div>

                      {/* Card Actions — Extra Big Sculpted 3D Touch Buttons */}
                      <div className="mt-auto flex items-center gap-3">
                        {entry ? (
                          <>
                            <button
                              type="button"
                              aria-label={`Download ${label}`}
                              onClick={() => {
                                void triggerDownloadBlob(entry.blob, getClipFileName(clip.index, entry.ext))
                                  .then(() => addToast(`Downloaded ${label}`, 'success'))
                                  .catch(() => addToast(`Could not save ${label}`, 'error'));
                              }}
                              className="btn-3d-emerald inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-[16px] font-extrabold"
                            >
                              <Download className="h-5 w-5" />
                              Download
                            </button>
                            <button
                              type="button"
                              title={`Copy title & hashtags for ${label}`}
                              aria-label={`Copy text for ${label}`}
                              onClick={() => void handleCopyText(postText, `clip_${clip.index}`, `${label} text`)}
                              className="btn-3d-glass inline-flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-2xl"
                            >
                              {copiedId === `clip_${clip.index}` ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                              ) : (
                                <Copy className="h-5 w-5 text-sky-700 dark:text-sky-300" />
                              )}
                            </button>
                          </>
                        ) : err ? (
                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => void runBatch({ onlyClipIndex: clip.index })}
                            className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl border border-amber-500/45 bg-amber-500/15 px-4 text-[15px] font-bold text-amber-700 dark:text-amber-300 disabled:opacity-40"
                          >
                            <RefreshCw className="h-5 w-5" />
                            Retry {label}
                          </button>
                        ) : (
                          <div className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-[#1A2138] text-sm font-semibold text-slate-500 dark:text-[#8B94B3]">
                            {isActive ? (
                              <>
                                <Loader2 className="h-5 w-5 animate-spin text-[#7C5CFF]" />
                                Creating {pct}%
                              </>
                            ) : (
                              'Waiting in queue'
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Built-in Rendered Clip Preview Modal */}
      {previewClip && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPreviewClip(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#262E48] bg-[#121829] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#262E48] px-4 py-3">
              <div>
                <div className="text-sm font-bold text-white">
                  Part {previewClip.clip.index} Preview
                </div>
                <div className="text-xs text-[#8B94B3] tabular-nums">
                  {previewClip.ext.toUpperCase()} · {effectiveFps} FPS · {formatFileSize(previewClip.size)}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewClip(null)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl hover:bg-white/10 text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex max-h-[65vh] items-center justify-center bg-black">
              <video
                src={previewClip.url}
                controls
                autoPlay
                playsInline
                className="max-h-[65vh] w-full object-contain"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-[#262E48] p-4">
              <button
                type="button"
                onClick={() => setPreviewClip(null)}
                className="min-h-[44px] rounded-xl border border-[#262E48] px-4 text-sm font-semibold text-[#E8ECF8]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const entry = renderedMap.get(previewClip.clip.index);
                  if (entry) {
                    triggerDownloadBlob(entry.blob, getClipFileName(previewClip.clip.index, entry.ext));
                    addToast(`Downloaded Part ${previewClip.clip.index}`, 'success');
                  }
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-500"
              >
                <Download className="h-4 w-4" />
                Download Part {previewClip.clip.index}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
