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
    <div className="glass-card w-full rounded-3xl p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-600 dark:text-sky-200 tabular-nums min-w-0">
          <span className="text-base font-extrabold text-slate-900 dark:text-white whitespace-nowrap">Timeline</span>
          <span aria-hidden="true" className="text-sky-400">·</span>
          <span className="whitespace-nowrap font-bold">
            {project.clips.length} <span className="hidden sm:inline">sequential </span>parts
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-sky-400">·</span>
          <span className="hidden sm:inline whitespace-nowrap font-semibold">{formatTime(totalDur, false, 'latin')} total</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Zoom out timeline"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            className="btn-3d-glass inline-flex h-12 w-12 items-center justify-center rounded-2xl"
          >
            <ZoomOut className="h-5 w-5" />
          </button>
          <span className="w-11 text-center font-mono text-sm font-extrabold text-slate-800 dark:text-white tabular-nums">
            {zoom}x
          </span>
          <button
            type="button"
            aria-label="Zoom in timeline"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
            className="btn-3d-glass inline-flex h-12 w-12 items-center justify-center rounded-2xl"
          >
            <ZoomIn className="h-5 w-5" />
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
          className="relative h-28 cursor-pointer select-none overflow-hidden rounded-2xl border-2 border-white/85 dark:border-sky-300/25 bg-sky-50/75 dark:bg-slate-950/60 shadow-inner transition-[width] duration-200"
        >
          {hoverInfo && (
            <div
              style={{ left: `${hoverInfo.xPct}%` }}
              className="pointer-events-none absolute top-1.5 z-30 -translate-x-1/2 rounded-xl bg-slate-900/90 px-3 py-1 font-mono text-xs font-bold text-white shadow-lg"
            >
              {hoverInfo.label}
            </div>
          )}

          {/* Background Waveform */}
          <div className="pointer-events-none absolute inset-0 flex items-center gap-[2px] px-1 opacity-40">
            {bars.map((amp, i) => (
              <div
                key={i}
                className="flex-1 rounded-full bg-gradient-to-t from-sky-500 to-indigo-400"
                style={{ height: `${Math.round(amp * 76)}%` }}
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
                className={`absolute inset-y-0 transition-colors duration-150 border-r border-white/80 dark:border-sky-300/20 ${
                  !clip.enabled
                    ? 'bg-slate-400/20 opacity-45'
                    : isSelected
                    ? 'bg-gradient-to-b from-sky-400/40 to-indigo-500/30 ring-2 ring-inset ring-sky-500 shadow-[inset_0_0_20px_rgba(56,189,248,0.45)]'
                    : i % 2 === 0
                    ? 'bg-sky-400/12 hover:bg-sky-400/24'
                    : 'bg-indigo-400/12 hover:bg-indigo-400/24'
                }`}
              >
                <div className="flex h-full flex-col justify-between px-2.5 pt-3.5 pb-2.5 overflow-hidden">
                  <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                    {lbl}
                    {clip.flaggedShort ? ' · short' : ''}
                  </span>
                  <span className="truncate font-mono text-xs font-bold text-slate-700 dark:text-sky-200 tabular-nums">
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
                    className="touch-none absolute right-[-11px] top-0 bottom-0 z-20 w-[22px] cursor-col-resize bg-transparent hover:bg-sky-500/55"
                  />
                )}
              </div>
            );
          })}

          {/* Luminous Playhead line */}
          <div
            style={{ left: `${playheadPct}%` }}
            className="pointer-events-none absolute inset-y-0 z-20 w-[3px] bg-sky-500 shadow-[0_0_12px_rgba(14,165,233,0.95)]"
          >
            <div className="absolute -left-[5px] -top-[2px] h-3 w-3 rounded-full bg-white ring-2 ring-sky-500 shadow-md" />
          </div>
        </div>
      </div>
      <p className="mt-2.5 text-xs font-semibold text-slate-600 dark:text-sky-200/80">
        Tap any part to preview. Drag dividers to resize cleanly.
      </p>
    </div>
  );
}
