import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  FolderArchive,
  Loader2,
  Package,
  StopCircle,
} from 'lucide-react';
import {
  buildPostingPlan,
  formatFileName,
  formatFileSize,
  formatPartLabel,
  formatTime,
  serializePostingPlanCsv,
  serializePostingPlanIcs,
} from '../core/formatters';
import { EXPORT_PRESETS } from '../core/presets';
import type { Clip, PreExportIssue } from '../core/types';
import {
  buildProjectZip,
  exportClipToBlob,
  triggerDownloadBlob,
} from '../lib/renderEngine';
import {
  getRenderedClipsForProject,
  setRenderedClip,
  setRenderedClipsForProject,
  type RenderedClipEntry,
} from '../lib/renderedCache';
import { useActiveBrandProfile, useActiveProject, useAppStore } from '../store/useAppStore';

export function Step6Export() {
  const project = useActiveProject();
  const profile = useActiveBrandProfile();
  const platformLimits = useAppStore((s) => s.platformLimits);
  const quickDownloadClipIndex = useAppStore((s) => s.quickDownloadClipIndex);
  const clearQuickDownloadClip = useAppStore((s) => s.clearQuickDownloadClip);
  const updateExportSettings = useAppStore((s) => s.updateExportSettings);
  const updateClipRenderState = useAppStore((s) => s.updateClipRenderState);
  const addDownloadHistory = useAppStore((s) => s.addDownloadHistory);
  const setCanvasRatio = useAppStore((s) => s.setCanvasRatio);
  const setStep = useAppStore((s) => s.setStep);
  const addToast = useAppStore((s) => s.addToast);

  const [renderingMode, setRenderingMode] = useState<'none' | 'all' | 'single'>('none');
  const [activeRenderClipIndex, setActiveRenderClipIndex] = useState<number | null>(null);
  const [buildingZip, setBuildingZip] = useState(false);
  const [zipReady, setZipReady] = useState<{ blob: Blob; name: string; size: number; count: number } | null>(null);
  const [renderedMap, setRenderedMap] = useState<Map<number, RenderedClipEntry>>(() =>
    getRenderedClipsForProject(project.id)
  );
  const [postingStart, setPostingStart] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000 * 2);
    return d.toISOString().slice(0, 16);
  });
  const [postingInterval, setPostingInterval] = useState(24);
  const abortRef = useRef<AbortController | null>(null);

  // Sync cached rendered clips when switching projects
  useEffect(() => {
    setRenderedMap(getRenderedClipsForProject(project.id));
    setZipReady(null);
  }, [project.id]);

  const es = project.exportSettings;
  const platform = platformLimits[project.metadata.activePlatform];
  const enabledClips = project.clips.filter((c) => c.enabled);
  const renderedCount = enabledClips.filter((c) => renderedMap.has(c.index)).length;
  const isBusy = renderingMode !== 'none';

  const getClipFileName = useCallback(
    (clipIndex: number, ext: string) =>
      formatFileName(es.nameTemplate, project.name, clipIndex, enabledClips.length, ext, 'latin'),
    [es.nameTemplate, project.name, enabledClips.length]
  );

  // Pre-export checklist
  const issues: PreExportIssue[] = [];
  if (project.allCaptions.length === 0) {
    issues.push({
      id: 'missing_caps',
      severity: 'warning',
      message: 'No captions loaded yet.',
      fixLabel: 'Add captions',
      fixAction: 'step4',
    });
  }
  const missingTitles = enabledClips.filter((c) => !c.metadata.selectedTitle.trim()).length;
  if (missingTitles > 0) {
    issues.push({
      id: 'missing_titles',
      severity: 'warning',
      message: `${missingTitles} clips are missing titles.`,
      fixLabel: 'Open Titles',
      fixAction: 'step5',
    });
  }
  const overDur = enabledClips.filter((c) => c.duration > platform.maxDurationSec).length;
  if (overDur > 0) {
    issues.push({
      id: 'over_dur',
      severity: 'warning',
      message: `${overDur} clips exceed ${platform.name} max (${platform.maxDurationSec}s).`,
      fixLabel: 'Adjust Split',
      fixAction: 'step2',
    });
  }
  if (!profile.photoUrl) {
    issues.push({
      id: 'no_photo',
      severity: 'info',
      message: 'No brand profile photo uploaded (using initials).',
    });
  }

  const packageAndSaveZip = async (mapToZip: Map<number, RenderedClipEntry>, autoTrigger = false) => {
    if (mapToZip.size === 0) return;
    setBuildingZip(true);
    try {
      const zipBlob = await buildProjectZip({
        project,
        renderedClips: mapToZip,
        postingStartIso: new Date(postingStart).toISOString(),
        postingIntervalHours: postingInterval,
      });
      const zipName = `${project.name.replace(/[^\p{L}\p{N}_-]+/gu, '_')}_ClipSplit.zip`;
      setZipReady({ blob: zipBlob, name: zipName, size: zipBlob.size, count: mapToZip.size });
      addDownloadHistory({
        id: `dl_${Date.now()}`,
        projectId: project.id,
        projectName: project.name,
        timestamp: Date.now(),
        clipCount: mapToZip.size,
        totalSizeBytes: zipBlob.size,
        format: 'ZIP (video + captions + metadata)',
        resolution: es.resolution,
      });
      if (autoTrigger) {
        triggerDownloadBlob(zipBlob, zipName);
        addToast(`Downloaded ZIP with ${mapToZip.size} clips`, 'success');
      } else {
        addToast(`ZIP ready (${mapToZip.size} clips)`, 'success');
      }
    } finally {
      setBuildingZip(false);
    }
  };

  const handleDownloadSingleClip = useCallback(
    async (clip: Clip) => {
      const label = formatPartLabel(
        project.split.labelTemplate,
        clip.index,
        project.clips.length,
        'latin',
        project.split.startNumber
      );

      // Instant download if already rendered in cache
      const existing = renderedMap.get(clip.index);
      if (existing) {
        triggerDownloadBlob(existing.blob, getClipFileName(clip.index, existing.ext));
        addToast(`Downloaded ${label}`, 'success');
        return;
      }

      if (isBusy) return;
      setRenderingMode('single');
      setActiveRenderClipIndex(clip.index);
      const controller = new AbortController();
      abortRef.current = controller;

      updateClipRenderState(clip.index, { status: 'rendering', progress: 1, error: undefined });
      try {
        const result = await exportClipToBlob({
          project,
          clip,
          profile,
          platform,
          signal: controller.signal,
          onProgress: (pct) => updateClipRenderState(clip.index, { progress: pct }),
        });

        setRenderedClip(project.id, clip.index, result);
        const nextMap = getRenderedClipsForProject(project.id);
        setRenderedMap(nextMap);
        setZipReady(null);

        updateClipRenderState(clip.index, {
          status: 'done',
          progress: 100,
          outputSizeBytes: result.blob.size,
          thumbnailDataUrl: result.thumbnailDataUrl,
        });

        const fileName = getClipFileName(clip.index, result.ext);
        triggerDownloadBlob(result.blob, fileName);

        addDownloadHistory({
          id: `dl_single_${clip.index}_${Date.now()}`,
          projectId: project.id,
          projectName: `${project.name} — ${label}`,
          timestamp: Date.now(),
          clipCount: 1,
          totalSizeBytes: result.blob.size,
          format: `${result.ext.toUpperCase()} (single clip)`,
          resolution: es.resolution,
        });
        addToast(`Downloaded ${label} (${formatFileSize(result.blob.size)})`, 'success');
      } catch (err) {
        if (controller.signal.aborted) {
          updateClipRenderState(clip.index, { status: 'pending', progress: 0 });
          addToast(`Cancelled ${label}`, 'info');
        } else {
          updateClipRenderState(clip.index, {
            status: 'error',
            error: err instanceof Error ? err.message : 'Render failed',
          });
          addToast(`Failed to export ${label}`, 'error');
        }
      } finally {
        setRenderingMode('none');
        setActiveRenderClipIndex(null);
        abortRef.current = null;
      }
    },
    [
      addDownloadHistory,
      addToast,
      es.resolution,
      getClipFileName,
      isBusy,
      platform,
      profile,
      project,
      renderedMap,
      updateClipRenderState,
    ]
  );

  // Support one-tap single-clip download triggered from ClipsList
  useEffect(() => {
    if (quickDownloadClipIndex == null || isBusy) return;
    const target = project.clips.find((c) => c.index === quickDownloadClipIndex);
    clearQuickDownloadClip();
    if (target) {
      void handleDownloadSingleClip(target);
    }
  }, [quickDownloadClipIndex, isBusy, project.clips, clearQuickDownloadClip, handleDownloadSingleClip]);

  const handleRenderAllAndZip = async () => {
    if (enabledClips.length === 0 || isBusy) return;
    setRenderingMode('all');
    setZipReady(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const nextMap = new Map<number, RenderedClipEntry>(renderedMap);

    try {
      for (const clip of enabledClips) {
        if (controller.signal.aborted) break;
        if (nextMap.has(clip.index)) {
          // Reuse already-rendered clip for speed
          continue;
        }
        setActiveRenderClipIndex(clip.index);
        updateClipRenderState(clip.index, { status: 'rendering', progress: 1, error: undefined });
        try {
          const result = await exportClipToBlob({
            project,
            clip,
            profile,
            platform,
            signal: controller.signal,
            onProgress: (pct) => updateClipRenderState(clip.index, { progress: pct }),
          });
          nextMap.set(clip.index, result);
          setRenderedClip(project.id, clip.index, result);
          setRenderedMap(new Map(nextMap));
          updateClipRenderState(clip.index, {
            status: 'done',
            progress: 100,
            outputSizeBytes: result.blob.size,
            thumbnailDataUrl: result.thumbnailDataUrl,
          });
        } catch (err) {
          if (controller.signal.aborted) {
            updateClipRenderState(clip.index, { status: 'pending', progress: 0 });
            break;
          }
          updateClipRenderState(clip.index, {
            status: 'error',
            error: err instanceof Error ? err.message : 'Render failed',
          });
        }
      }

      setRenderedClipsForProject(project.id, nextMap);
      setRenderedMap(new Map(nextMap));
      if (nextMap.size > 0 && !controller.signal.aborted) {
        await packageAndSaveZip(nextMap, false);
      }
    } finally {
      setRenderingMode('none');
      setActiveRenderClipIndex(null);
      abortRef.current = null;
    }
  };

  const handleDownloadAllIndividually = async () => {
    const ready = enabledClips.filter((c) => renderedMap.has(c.index));
    if (ready.length === 0) return;
    addToast(`Starting ${ready.length} individual downloads...`, 'info');
    for (let i = 0; i < ready.length; i++) {
      const clip = ready[i];
      const entry = renderedMap.get(clip.index);
      if (!entry) continue;
      triggerDownloadBlob(entry.blob, getClipFileName(clip.index, entry.ext));
      if (i < ready.length - 1) {
        await new Promise((r) => setTimeout(r, 380));
      }
    }
  };

  return (
    <div className="space-y-5 text-sm">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-[#E8ECF8]">
          Export & Download
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
          Download any clip individually, or package and download all clips together.
        </p>
      </div>

      {/* Export Presets */}
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-[#E8ECF8]">
          Export preset
        </label>
        <select
          aria-label="Export preset"
          value={es.presetId}
          onChange={(e) => {
            const found = EXPORT_PRESETS.find((p) => p.id === e.target.value);
            if (!found) return;
            updateExportSettings({
              presetId: found.id,
              resolution: found.res as typeof es.resolution,
              fps: found.fps as typeof es.fps,
              quality: found.quality as typeof es.quality,
              crf: found.crf,
            });
            setCanvasRatio(found.ratio);
          }}
          className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
        >
          {EXPORT_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.ratio} · {p.res})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-[#8B94B3]">Resolution</label>
          <select
            value={es.resolution}
            onChange={(e) => updateExportSettings({ resolution: e.target.value as typeof es.resolution })}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
          >
            <option value="480p">480p (Small)</option>
            <option value="720p">720p (Balanced)</option>
            <option value="1080p">1080p (HD)</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-[#8B94B3]">Frame rate</label>
          <select
            value={es.fps}
            onChange={(e) => updateExportSettings({ fps: e.target.value as typeof es.fps })}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
          >
            <option value="24">24 fps</option>
            <option value="30">30 fps</option>
            <option value="source">Source</option>
          </select>
        </div>
      </div>

      {/* Include toggles */}
      <div className="flex flex-wrap gap-x-4 gap-y-2.5 text-sm">
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={es.includeThumbnails}
            onChange={(e) => updateExportSettings({ includeThumbnails: e.target.checked })}
            className="h-5 w-5 accent-[#7C5CFF]"
          />
          Thumbnails
        </label>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={es.includeCaptions}
            onChange={(e) => updateExportSettings({ includeCaptions: e.target.checked })}
            className="h-5 w-5 accent-[#7C5CFF]"
          />
          SRT/VTT
        </label>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={es.includeMetadata}
            onChange={(e) => updateExportSettings({ includeMetadata: e.target.checked })}
            className="h-5 w-5 accent-[#7C5CFF]"
          />
          Metadata pack
        </label>
      </div>

      {/* Pre-export checklist */}
      {issues.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60 p-3.5 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-[#8B94B3]">
            Pre-export check
          </div>
          {issues.map((iss) => (
            <div key={iss.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {iss.message}
              </span>
              {iss.fixLabel && iss.fixAction && (
                <button
                  type="button"
                  onClick={() => {
                    const map: Record<string, 2 | 4 | 5> = { step2: 2, step4: 4, step5: 5 };
                    setStep(map[iss.fixAction!]);
                  }}
                  className="shrink-0 font-semibold underline text-[#7C5CFF]"
                >
                  {iss.fixLabel}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Download ALL actions */}
      <div className="space-y-2.5">
        {!isBusy ? (
          <button
            type="button"
            disabled={enabledClips.length === 0 || buildingZip}
            onClick={handleRenderAllAndZip}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] py-3 text-sm font-bold text-white shadow-lg shadow-[#7C5CFF]/25 hover:opacity-95 disabled:opacity-60"
          >
            {buildingZip ? <Loader2 className="h-5 w-5 animate-spin" /> : <Package className="h-5 w-5" />}
            {renderedCount === enabledClips.length && enabledClips.length > 0
              ? `Rebuild ZIP for all ${enabledClips.length} clips`
              : renderedCount > 0
              ? `Render remaining & ZIP all (${renderedCount}/${enabledClips.length} ready)`
              : `Render & download all ${enabledClips.length} clips (ZIP)`}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-red-500/50 bg-red-500/15 py-3 text-sm font-bold text-red-600 dark:text-red-300"
          >
            <StopCircle className="h-5 w-5" />
            {renderingMode === 'single' && activeRenderClipIndex != null
              ? `Cancel Part ${activeRenderClipIndex}`
              : 'Cancel export'}
          </button>
        )}

        {zipReady && (
          <button
            type="button"
            onClick={() => triggerDownloadBlob(zipReady.blob, zipReady.name)}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/15 py-3 text-sm font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25"
          >
            <FolderArchive className="h-5 w-5" />
            Download all (ZIP · {zipReady.count} clips · {formatFileSize(zipReady.size)})
          </button>
        )}

        {renderedCount > 0 && !isBusy && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {!zipReady && (
              <button
                type="button"
                disabled={buildingZip}
                onClick={() => packageAndSaveZip(renderedMap, true)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60"
              >
                <FolderArchive className="h-4 w-4" />
                Download ZIP ({renderedCount})
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadAllIndividually}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 py-2 text-xs font-bold text-slate-800 dark:text-[#E8ECF8] hover:border-[#7C5CFF] ${
                zipReady ? 'sm:col-span-2' : ''
              }`}
            >
              <Download className="h-4 w-4" />
              Save separately ({renderedCount} {renderedCount === 1 ? 'file' : 'files'})
            </button>
          </div>
        )}
      </div>

      {/* Individual Clip Downloads List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-[#E8ECF8]">
            Individual clips ({enabledClips.length})
          </h3>
          <span className="text-xs font-medium text-slate-500 dark:text-[#8B94B3] tabular-nums">
            {renderedCount}/{enabledClips.length} ready
          </span>
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto pr-1 smooth-scroll">
          {enabledClips.map((c) => {
            const rendered = renderedMap.get(c.index);
            const isRenderingThis = c.status === 'rendering' || (isBusy && activeRenderClipIndex === c.index);
            const label = formatPartLabel(
              project.split.labelTemplate,
              c.index,
              project.clips.length,
              'latin',
              project.split.startNumber
            );
            return (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/70 px-3.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold text-slate-900 dark:text-[#E8ECF8]">
                      {label}
                    </span>
                    {rendered && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-mono text-slate-500 dark:text-[#8B94B3] tabular-nums">
                    <span>{formatTime(c.start)}–{formatTime(c.end)}</span>
                    {rendered && <span>· {formatFileSize(rendered.blob.size)}</span>}
                    {!rendered && isRenderingThis && <span>· {c.progress}%</span>}
                    {!rendered && !isRenderingThis && c.status === 'error' && (
                      <span className="text-red-500" title={c.error || 'Export failed'}>
                        · {c.error ? c.error.slice(0, 36) : 'Error'}
                      </span>
                    )}
                  </div>
                  {isRenderingThis && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#262E48]">
                      <div
                        className="h-full bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] transition-all duration-150"
                        style={{ width: `${Math.max(4, c.progress)}%` }}
                      />
                    </div>
                  )}
                </div>

                {isRenderingThis ? (
                  <button
                    type="button"
                    aria-label={`Cancel ${label}`}
                    onClick={() => abortRef.current?.abort()}
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-300"
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {c.progress}%
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    aria-label={`Download ${label}`}
                    onClick={() => void handleDownloadSingleClip(c)}
                    className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold disabled:opacity-40 whitespace-nowrap ${
                      rendered
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                        : 'border border-[#7C5CFF]/40 bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#C4B5FD] hover:bg-[#7C5CFF]/25'
                    }`}
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Posting Planner */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60 p-4 space-y-2.5">
        <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#E8ECF8]">
          <Calendar className="h-4 w-4 text-[#7C5CFF]" />
          Posting planner
        </div>
        <div className="flex flex-col gap-2">
          <input
            type="datetime-local"
            aria-label="Posting start date and time"
            value={postingStart}
            onChange={(e) => setPostingStart(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 text-sm"
          />
          <select
            aria-label="Posting interval"
            value={postingInterval}
            onChange={(e) => setPostingInterval(Number(e.target.value))}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 text-sm"
          >
            <option value={12}>Every 12 hours</option>
            <option value={24}>Daily</option>
            <option value={48}>Every 2 days</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              const plan = buildPostingPlan(enabledClips, project.metadata, new Date(postingStart).toISOString(), postingInterval);
              triggerDownloadBlob(new Blob([serializePostingPlanCsv(plan)], { type: 'text/csv' }), 'posting_plan.csv');
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] py-2 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              const plan = buildPostingPlan(enabledClips, project.metadata, new Date(postingStart).toISOString(), postingInterval);
              triggerDownloadBlob(new Blob([serializePostingPlanIcs(plan, project.name)], { type: 'text/calendar' }), 'posting_plan.ics');
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] py-2 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            Export ICS
          </button>
        </div>
      </div>
    </div>
  );
}
