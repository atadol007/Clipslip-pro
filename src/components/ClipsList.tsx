import { CheckCircle2, Download, Eye, EyeOff, Lock, AlertCircle } from 'lucide-react';
import { formatPartLabel, formatTime } from '../core/formatters';
import { useActiveProject, useAppStore } from '../store/useAppStore';

export function ClipsList() {
  const project = useActiveProject();
  const selectedClipIndex = useAppStore((s) => s.selectedClipIndex);
  const setSelectedClipIndex = useAppStore((s) => s.setSelectedClipIndex);
  const toggleClipEnabled = useAppStore((s) => s.toggleClipEnabled);
  const requestQuickDownloadClip = useAppStore((s) => s.requestQuickDownloadClip);
  const openFinishStudio = useAppStore((s) => s.openFinishStudio);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-lg font-extrabold text-slate-900 dark:text-white">
          Clips ({project.clips.length})
        </span>
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-bold text-slate-600 dark:text-sky-200 tabular-nums">
            {project.clips.filter((c) => c.enabled).length} enabled
          </span>
          <button
            type="button"
            onClick={() => openFinishStudio(true)}
            className="btn-3d-primary inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2 text-sm font-extrabold whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Download all
          </button>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2 lg:flex-col lg:max-h-80 lg:overflow-y-auto lg:pr-1 smooth-scroll">
        {project.clips.map((clip) => {
          const isSelected = clip.index === selectedClipIndex;
          const lbl = formatPartLabel(
            project.split.labelTemplate,
            clip.index,
            project.clips.length,
            'latin',
            project.split.startNumber
          );
          return (
            <div
              key={clip.id}
              className={`group flex min-w-[262px] lg:min-w-0 items-center gap-2 rounded-2xl px-4 py-3.5 transition-all duration-150 ${
                isSelected
                  ? 'btn-3d-active'
                  : 'glass-card hover:border-sky-400/75'
              } ${!clip.enabled ? 'opacity-50' : ''}`}
            >
              <button
                type="button"
                onClick={() => setSelectedClipIndex(clip.index)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                  <span className="truncate">{lbl}</span>
                  {clip.status === 'done' && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  )}
                  {clip.metadata.locked && (
                    <Lock className="h-4 w-4 shrink-0 text-amber-500" />
                  )}
                  {clip.flaggedShort && (
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                  )}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-600 dark:text-sky-200/80 tabular-nums">
                  <span>{formatTime(clip.start)}–{formatTime(clip.end)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{clip.duration.toFixed(1)}s</span>
                  {clip.extraSeconds > 0 && <span>+{clip.extraSeconds}s</span>}
                </div>
                {clip.metadata.selectedTitle && (
                  <div className="mt-1 truncate text-xs font-medium text-slate-700 dark:text-slate-300">
                    {clip.metadata.selectedTitle}
                  </div>
                )}
              </button>

              <button
                type="button"
                aria-label={`Download ${lbl}`}
                title={`Download ${lbl}`}
                onClick={() => requestQuickDownloadClip(clip.index)}
                className="btn-3d-glass inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sky-600 dark:text-sky-300"
              >
                <Download className="h-4 w-4" />
              </button>

              <button
                type="button"
                aria-label={clip.enabled ? `Disable ${lbl}` : `Enable ${lbl}`}
                onClick={() => toggleClipEnabled(clip.index)}
                className="btn-3d-glass inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300"
              >
                {clip.enabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
