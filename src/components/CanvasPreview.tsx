import { useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Shield,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatPartLabel, formatTime } from '../core/formatters';
import { renderCompositeFrame } from '../lib/renderEngine';
import { useActiveBrandProfile, useActiveProject, useAppStore } from '../store/useAppStore';

export function CanvasPreview() {
  const project = useActiveProject();
  const profile = useActiveBrandProfile();
  const selectedClipIndex = useAppStore((s) => s.selectedClipIndex);
  const currentTimeSec = useAppStore((s) => s.currentTimeSec);
  const isPlaying = useAppStore((s) => s.isPlaying);
  const playbackRate = useAppStore((s) => s.playbackRate);
  const volume = useAppStore((s) => s.volume);
  const platformLimits = useAppStore((s) => s.platformLimits);

  const setSelectedClipIndex = useAppStore((s) => s.setSelectedClipIndex);
  const setCurrentTimeSec = useAppStore((s) => s.setCurrentTimeSec);
  const setIsPlaying = useAppStore((s) => s.setIsPlaying);
  const setPlaybackRate = useAppStore((s) => s.setPlaybackRate);
  const setVolume = useAppStore((s) => s.setVolume);
  const updateDesign = useAppStore((s) => s.updateDesign);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timeRef = useRef(currentTimeSec);
  timeRef.current = currentTimeSec;

  const clip =
    project.clips.find((c) => c.index === selectedClipIndex) ?? project.clips[0];
  const platform = platformLimits[project.metadata.activePlatform];

  const aspect = project.design.canvas.w / project.design.canvas.h;
  const previewW = aspect >= 1 ? 768 : Math.round(768 * aspect);
  const previewH = aspect >= 1 ? Math.round(768 / aspect) : 768;

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || project.source.isDemo || !project.source.objectUrl) return;
    if (Math.abs(vid.currentTime - currentTimeSec) > 0.25) {
      vid.currentTime = Math.max(0, Math.min(project.source.durationSec, currentTimeSec));
    }
    vid.playbackRate = playbackRate;
    vid.volume = project.design.enhance.mute ? 0 : volume;
  }, [currentTimeSec, playbackRate, volume, project.source.isDemo, project.source.objectUrl, project.source.durationSec, project.design.enhance.mute]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || project.source.isDemo || !project.source.objectUrl) return;
    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [isPlaying, project.source.isDemo, project.source.objectUrl]);

  useEffect(() => {
    if (!clip) return;
    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (isPlaying) {
            const dt = Math.min(0.1, (ts - lastTs) / 1000) * playbackRate;
            lastTs = ts;
            let nextT = timeRef.current + dt;
            if (!project.source.isDemo && videoRef.current && !videoRef.current.paused) {
              nextT = videoRef.current.currentTime;
            }
            if (nextT >= clip.end) {
              nextT = clip.start;
              if (videoRef.current && !project.source.isDemo) {
                videoRef.current.currentTime = clip.start;
              }
            }
            timeRef.current = nextT;
            setCurrentTimeSec(nextT);
          }

          renderCompositeFrame({
            ctx,
            canvasW: previewW,
            canvasH: previewH,
            project,
            clip,
            profile,
            platform,
            globalTimeSec: timeRef.current,
            videoElement: videoRef.current,
            showSafeZones: project.design.safeZones,
          });
        }
      }
      if (isPlaying) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    const settleTimer = setTimeout(() => requestAnimationFrame(draw), 220);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(settleTimer);
    };
  }, [
    clip,
    isPlaying,
    playbackRate,
    previewW,
    previewH,
    project,
    profile,
    platform,
    currentTimeSec,
    setCurrentTimeSec,
  ]);

  if (!clip) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-2xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-10 text-center">
        <p className="text-base text-slate-500 dark:text-[#8B94B3]">
          Adjust your split settings to preview sequential clips.
        </p>
      </div>
    );
  }

  const clipLocalTime = Math.max(0, Math.min(clip.duration, currentTimeSec - clip.start));
  const partLabel = formatPartLabel(
    `${project.split.labelTemplate} / {N}`,
    clip.index,
    project.clips.length,
    'latin',
    project.split.startNumber
  );

  const stepFrame = (deltaSec: number) => {
    setIsPlaying(false);
    const next = Math.max(clip.start, Math.min(clip.end, currentTimeSec + deltaSec));
    setCurrentTimeSec(next);
  };

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      {!project.source.isDemo && project.source.objectUrl && (
        <video
          ref={videoRef}
          src={project.source.objectUrl}
          className="hidden"
          playsInline
          preload="auto"
          muted={project.design.enhance.mute}
        />
      )}

      {/* Top Clip Selector Bar — Big Touch Targets */}
      <div className="flex w-full max-w-[600px] flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous part"
            disabled={clip.index <= 1}
            onClick={() => setSelectedClipIndex(Math.max(1, clip.index - 1))}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] text-slate-700 dark:text-[#E8ECF8] disabled:opacity-40 hover:border-[#7C5CFF]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="min-w-[96px] sm:min-w-[112px] text-center text-base font-bold text-slate-900 dark:text-[#E8ECF8] tabular-nums whitespace-nowrap">
            {partLabel}
          </span>
          <button
            type="button"
            aria-label="Next part"
            disabled={clip.index >= project.clips.length}
            onClick={() => setSelectedClipIndex(Math.min(project.clips.length, clip.index + 1))}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] text-slate-700 dark:text-[#E8ECF8] disabled:opacity-40 hover:border-[#7C5CFF]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-[#8B94B3] tabular-nums">
          <span className="font-medium whitespace-nowrap">{project.design.canvas.ratio}</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline whitespace-nowrap">
            {project.design.canvas.w}×{project.design.canvas.h}
          </span>
          <button
            type="button"
            aria-pressed={project.design.safeZones}
            onClick={() => updateDesign((d) => { d.safeZones = !d.safeZones; })}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold whitespace-nowrap ${
              project.design.safeZones
                ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#C4B5FD]'
                : 'border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] text-slate-700 dark:text-[#E8ECF8] hover:border-[#7C5CFF]'
            }`}
          >
            <Shield className="h-4 w-4" />
            Safe zones
          </button>
        </div>
      </div>

      {/* Live Canvas Stage */}
      <div className="relative flex w-full items-center justify-center py-1">
        <div
          className={`relative overflow-hidden shadow-2xl border border-slate-300/70 dark:border-[#262E48] bg-[#0B0F1A] transition-all duration-300 ${
            aspect < 0.8 ? 'rounded-[30px]' : 'rounded-2xl'
          }`}
          style={{
            maxHeight: '43vh',
            aspectRatio: `${project.design.canvas.w} / ${project.design.canvas.h}`,
            width: aspect >= 1 ? 'min(100%, 620px)' : 'auto',
            height: aspect >= 1 ? 'auto' : 'min(43vh, 420px)',
          }}
        >
          <canvas
            ref={canvasRef}
            width={previewW}
            height={previewH}
            data-testid="live-preview-canvas"
            className="block h-full w-full object-contain"
          />
        </div>
      </div>

      {/* Big, Smooth Transport Controls */}
      <div className="flex w-full max-w-[660px] flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3.5 sm:px-4 py-2.5 sm:py-3 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Step back frame"
            onClick={() => stepFrame(-1 / 30)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-[#8B94B3] hover:bg-slate-100 dark:hover:bg-[#1A2138] hover:text-slate-900 dark:hover:text-[#E8ECF8]"
          >
            <SkipBack className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
            onClick={() => setIsPlaying(!isPlaying)}
            className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] text-white shadow-lg shadow-[#7C5CFF]/30 hover:opacity-95"
          >
            {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
          </button>
          <button
            type="button"
            aria-label="Step forward frame"
            onClick={() => stepFrame(1 / 30)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-[#8B94B3] hover:bg-slate-100 dark:hover:bg-[#1A2138] hover:text-slate-900 dark:hover:text-[#E8ECF8]"
          >
            <SkipForward className="h-5 w-5" />
          </button>
        </div>

        {/* Clip-local scrubber */}
        <div className="flex w-full sm:w-auto sm:flex-1 items-center gap-2.5 min-w-0">
          <span className="shrink-0 font-mono text-sm font-medium text-slate-700 dark:text-[#E8ECF8] tabular-nums">
            {formatTime(clipLocalTime, false, 'latin')}
          </span>
          <input
            type="range"
            aria-label="Seek within clip"
            min={clip.start}
            max={Math.max(clip.start + 0.1, clip.end)}
            step={0.05}
            value={Math.max(clip.start, Math.min(clip.end, currentTimeSec))}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTimeSec(Number(e.target.value));
            }}
            className="min-w-0 flex-1"
          />
          <span className="shrink-0 font-mono text-sm font-medium text-slate-500 dark:text-[#8B94B3] tabular-nums">
            {formatTime(clip.duration, false, 'latin')}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <select
            aria-label="Playback speed"
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
            className="h-10 rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#1A2138] px-2.5 font-mono text-sm font-semibold text-slate-700 dark:text-[#E8ECF8]"
          >
            <option value={0.5}>0.5x</option>
            <option value={1}>1x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
            <option value={2}>2x</option>
          </select>
          <button
            type="button"
            aria-label={project.design.enhance.mute ? 'Unmute audio' : 'Mute audio'}
            onClick={() => updateDesign((d) => { d.enhance.mute = !d.enhance.mute; })}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-[#8B94B3] hover:bg-slate-100 dark:hover:bg-[#1A2138]"
          >
            {project.design.enhance.mute || volume === 0 ? (
              <VolumeX className="h-5 w-5" />
            ) : (
              <Volume2 className="h-5 w-5" />
            )}
          </button>
          <input
            type="range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="hidden md:block w-16"
          />
        </div>
      </div>
    </div>
  );
}
