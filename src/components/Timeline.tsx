import { useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { formatPartLabel, formatTime } from '../core/formatters';
import { generateDeterministicWaveform } from '../lib/videoUtils';
import { useActiveProject, useAppStore } from '../store/useAppStore';

export function Timeline() {
  const project = useActiveProject();
  const selectedClipIndex = useAppStore((s) => s.selectedClipIndex);
  const currentTimeSec = useAppStore((s) => s.currentTimeSec);
  const setSelectedClipIndex = useAppStore((s) => s.setSelectedClipIndex);
  const setCurrentTimeSec = useAppStore((s) => s.setCurrentTimeSec);
  const adjustBoundary = useAppStore((s) => s.adjustBoundary);

  const [zoom, setZoom] = useState(1);
  const [draggingClipIdx, setDraggingClipIdx] = useState<number | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ label: string; xPct: number } | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const totalDur = Math.max(1, project.source.durationSec);
  const bars = useMemo(
    () => generateDeterministicWaveform(project.source.hash, 120),
    [project.source.hash]
  );

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingClipIdx !== null || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const t = ratio * totalDur;
    setCurrentTimeSec(t);
    const hit = project.clips.find((c) => t >= c.start && t <= c.end);
    if (hit) setSelectedClipIndex(hit.index);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const t = ratio * totalDur;

    if (draggingClipIdx !== null) {
      let target = t;
      if (!e.shiftKey) {
        target = e.altKey ? Math.round(t * 30) / 30 : Math.round(t);
      }
      adjustBoundary(draggingClipIdx, target);
      return;
    }

    const hit = project.clips.find((c) => t >= c.start && t <= c.end);
    if (hit) {
      const lbl = formatPartLabel(
        project.split.labelTemplate,
        hit.index,
        project.clips.length,
        'latin',
        project.split.startNumber
      );
      setHoverInfo({
        label: `${lbl} · ${formatTime(hit.start)}–${formatTime(hit.end)} (${hit.duration.toFixed(1)}s)`,
        xPct: Math.min(82, Math.max(18, ratio * 100)),
      });
    } else {
      setHoverInfo(null);
    }
  };

  const playheadPct = Math.max(0, Math.min(100, (currentTimeSec / totalDur) * 100));

  return (
    <div className="w-full rounded-2xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-3.5 sm:p-4 shadow-sm">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-500 dark:text-[#8B94B3] tabular-nums min-w-0">
          <span className="font-bold text-slate-900 dark:text-[#E8ECF8] whitespace-nowrap">Timeline</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap font-medium">
            {project.clips.length} <span className="hidden sm:inline">sequential </span>parts
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline whitespace-nowrap">{formatTime(totalDur, false, 'latin')} total</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom out timeline"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3] hover:border-[#7C5CFF] hover:text-slate-900 dark:hover:text-[#E8ECF8]"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="w-9 text-center font-mono text-xs font-semibold text-slate-600 dark:text-[#8B94B3] tabular-nums">
            {zoom}x
          </span>
          <button
            type="button"
            aria-label="Zoom in timeline"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3] hover:border-[#7C5CFF] hover:text-slate-900 dark:hover:text-[#E8ECF8]"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-1 smooth-scroll">
        <div
          ref={trackRef}
          onClick={handleTrackClick}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingClipIdx(null)}
          onPointerLeave={() => {
            setDraggingClipIdx(null);
            setHoverInfo(null);
          }}
          style={{ width: `${zoom * 100}%`, minWidth: '100%' }}
          className="relative h-20 cursor-pointer select-none overflow-hidden rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] transition-[width] duration-200"
        >
          {hoverInfo && (
            <div
              style={{ left: `${hoverInfo.xPct}%` }}
              className="pointer-events-none absolute top-1.5 z-30 -translate-x-1/2 rounded-lg bg-[#0B0F1A]/95 px-2.5 py-1 font-mono text-xs text-white shadow-lg"
            >
              {hoverInfo.label}
            </div>
          )}

          {/* Background Waveform */}
          <div className="pointer-events-none absolute inset-0 flex items-center gap-[2px] px-1 opacity-30">
            {bars.map((amp, i) => (
              <div
                key={i}
                className="flex-1 rounded-full bg-indigo-400 dark:bg-[#7C5CFF]"
                style={{ height: `${Math.round(amp * 74)}%` }}
              />
            ))}
          </div>

          {/* Sequential Part Segments */}
          {project.clips.map((clip, i) => {
            const leftPct = (clip.start / totalDur) * 100;
            const widthPct = Math.max(0.8, ((clip.end - clip.start) / totalDur) * 100);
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
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className={`absolute inset-y-0 transition-colors duration-150 border-r border-slate-300 dark:border-[#262E48] ${
                  !clip.enabled
                    ? 'bg-slate-400/20 opacity-45'
                    : isSelected
                    ? 'bg-[#7C5CFF]/32 ring-2 ring-inset ring-[#7C5CFF]'
                    : i % 2 === 0
                    ? 'bg-[#3B82F6]/15 hover:bg-[#3B82F6]/25'
                    : 'bg-[#7C5CFF]/12 hover:bg-[#7C5CFF]/22'
                }`}
              >
                <div className="flex h-full flex-col justify-between px-2.5 pt-3 pb-1.5 overflow-hidden">
                  <span className="truncate text-xs font-bold text-slate-900 dark:text-[#E8ECF8]">
                    {lbl}
                    {clip.flaggedShort ? ' · short' : ''}
                  </span>
                  <span className="truncate font-mono text-[11px] font-medium text-slate-600 dark:text-[#8B94B3] tabular-nums">
                    {clip.duration.toFixed(0)}s
                  </span>
                </div>

                {i < project.clips.length - 1 && (
                  <button
                    type="button"
                    aria-label={`Drag boundary after ${lbl}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
                      setDraggingClipIdx(clip.index);
                    }}
                    className="touch-none absolute right-[-8px] top-0 bottom-0 z-20 w-[16px] cursor-col-resize bg-transparent hover:bg-[#7C5CFF]/60"
                  />
                )}
              </div>
            );
          })}

          {/* Playhead line */}
          <div
            style={{ left: `${playheadPct}%` }}
            className="pointer-events-none absolute inset-y-0 z-20 w-[2.5px] bg-white shadow-[0_0_10px_rgba(124,92,255,0.95)]"
          >
            <div className="absolute -left-[4.5px] -top-[2px] h-2.5 w-2.5 rounded-full bg-white ring-2 ring-[#7C5CFF]" />
          </div>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500 dark:text-[#8B94B3]">
        Tap any part to preview. Drag dividers to resize cleanly.
      </p>
    </div>
  );
}
