import { CheckCircle2, Download, Eye, EyeOff, Lock, AlertCircle } from 'lucide-react';
import { formatPartLabel, formatTime } from '../core/formatters';
import { useActiveProject, useAppStore } from '../store/useAppStore';

export function ClipsList() {
  const project = useActiveProject();
  const selectedClipIndex = useAppStore((s) => s.selectedClipIndex);
  const setSelectedClipIndex = useAppStore((s) => s.setSelectedClipIndex);
  const toggleClipEnabled = useAppStore((s) => s.toggleClipEnabled);
  const requestQuickDownloadClip = useAppStore((s) => s.requestQuickDownloadClip);
  const setStep = useAppStore((s) => s.setStep);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-900 dark:text-[#E8ECF8]">
          Clips ({project.clips.length})
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-[#8B94B3] tabular-nums">
            {project.clips.filter((c) => c.enabled).length} enabled
          </span>
          <button
            type="button"
            onClick={() => setStep(6)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#7C5CFF]/40 bg-[#7C5CFF]/12 px-3 py-1.5 text-xs font-semibold text-[#7C5CFF] dark:text-[#C4B5FD] hover:bg-[#7C5CFF]/20 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download all
          </button>
        </div>
      </div>

      <div className="flex gap-2.5 overflow-x-auto pb-2 lg:flex-col lg:max-h-72 lg:overflow-y-auto lg:pr-1 smooth-scroll">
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
              className={`group flex min-w-[248px] lg:min-w-0 items-center gap-1.5 rounded-xl border px-3.5 py-3 transition-all duration-150 ${
                isSelected
                  ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 shadow-sm'
                  : 'border-slate-200 dark:border-[#262E48] bg-slate-50/80 dark:bg-[#0B0F1A]/60 hover:border-[#7C5CFF]/60'
              } ${!clip.enabled ? 'opacity-50' : ''}`}
            >
              <button
                type="button"
                onClick={() => setSelectedClipIndex(clip.index)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#E8ECF8]">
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
                <div className="mt-1 flex items-center gap-1.5 text-xs font-mono text-slate-500 dark:text-[#8B94B3] tabular-nums">
                  <span>{formatTime(clip.start)}–{formatTime(clip.end)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{clip.duration.toFixed(1)}s</span>
                  {clip.extraSeconds > 0 && <span>+{clip.extraSeconds}s</span>}
                </div>
                {clip.metadata.selectedTitle && (
                  <div className="mt-1 truncate text-xs text-slate-600 dark:text-[#8B94B3]">
                    {clip.metadata.selectedTitle}
                  </div>
                )}
              </button>

              <button
                type="button"
                aria-label={`Download ${lbl}`}
                title={`Download ${lbl}`}
                onClick={() => requestQuickDownloadClip(clip.index)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#7C5CFF] dark:text-[#C4B5FD] hover:bg-[#7C5CFF]/15"
              >
                <Download className="h-4 w-4" />
              </button>

              <button
                type="button"
                aria-label={clip.enabled ? `Disable ${lbl}` : `Enable ${lbl}`}
                onClick={() => toggleClipEnabled(clip.index)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#1A2138] hover:text-slate-900 dark:hover:text-[#E8ECF8]"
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
