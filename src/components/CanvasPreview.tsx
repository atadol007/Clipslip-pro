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

  const projectRef = useRef(project);
  projectRef.current = project;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const platformRef = useRef(platform);
  platformRef.current = platform;
  const clipRef = useRef(clip);
  clipRef.current = clip;

  // Static redraw whenever clip, design, or scrubbed time changes (paused state)
  useEffect(() => {
    if (!clip || isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawStatic = () => {
      renderCompositeFrame({
        ctx,
        canvasW: previewW,
        canvasH: previewH,
        project: projectRef.current,
        clip,
        profile: profileRef.current,
        platform: platformRef.current,
        globalTimeSec: timeRef.current,
        videoElement: videoRef.current,
        showSafeZones: projectRef.current.design.safeZones,
      });
    };

    const rafId = requestAnimationFrame(drawStatic);
    const settleTimer = setTimeout(() => requestAnimationFrame(drawStatic), 180);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(settleTimer);
    };
  }, [clip, isPlaying, previewW, previewH, project, profile, platform, currentTimeSec]);

  // Dedicated smooth 60 FPS playback loop — never torn down by store time updates
  useEffect(() => {
    if (!isPlaying || !clip) return;
    let rafId = 0;
    let lastTs = performance.now();
    let lastStoreSync = 0;

    const loop = (ts: number) => {
      const canvas = canvasRef.current;
      const curClip = clipRef.current;
      const curProj = projectRef.current;
      if (canvas && curClip) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000)) * playbackRate;
          lastTs = ts;
          let nextT = timeRef.current + dt;
          if (!curProj.source.isDemo && videoRef.current && !videoRef.current.paused) {
            nextT = videoRef.current.currentTime;
          }
          if (nextT >= curClip.end) {
            nextT = curClip.start;
            if (videoRef.current && !curProj.source.isDemo) {
              videoRef.current.currentTime = curClip.start;
            }
          }
          timeRef.current = nextT;
          // Throttle React store updates (~15Hz) so canvas stays locked at smooth 60fps
          if (ts - lastStoreSync >= 66) {
            lastStoreSync = ts;
            setCurrentTimeSec(nextT);
          }

          renderCompositeFrame({
            ctx,
            canvasW: previewW,
            canvasH: previewH,
            project: curProj,
            clip: curClip,
            profile: profileRef.current,
            platform: platformRef.current,
            globalTimeSec: nextT,
            videoElement: videoRef.current,
            showSafeZones: curProj.design.safeZones,
          });
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      setCurrentTimeSec(timeRef.current);
    };
  }, [isPlaying, clip?.id, playbackRate, previewW, previewH, setCurrentTimeSec]);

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

      {/* Top Clip Selector Bar — Big 3D Glass Controls */}
      <div className="flex w-full max-w-[660px] flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Previous part"
            disabled={clip.index <= 1}
            onClick={() => setSelectedClipIndex(Math.max(1, clip.index - 1))}
            className="btn-3d-glass inline-flex h-13 w-13 items-center justify-center rounded-2xl disabled:opacity-40"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <span className="min-w-[114px] sm:min-w-[132px] text-center text-xl font-extrabold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
            {partLabel}
          </span>
          <button
            type="button"
            aria-label="Next part"
            disabled={clip.index >= project.clips.length}
            onClick={() => setSelectedClipIndex(Math.min(project.clips.length, clip.index + 1))}
            className="btn-3d-glass inline-flex h-13 w-13 items-center justify-center rounded-2xl disabled:opacity-40"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-sm font-bold text-slate-600 dark:text-sky-200 tabular-nums">
          <span className="whitespace-nowrap">{project.design.canvas.ratio}</span>
          <span aria-hidden="true" className="hidden sm:inline text-sky-400">·</span>
          <span className="hidden sm:inline whitespace-nowrap">
            {project.design.canvas.w}×{project.design.canvas.h}
          </span>
          <button
            type="button"
            aria-pressed={project.design.safeZones}
            onClick={() => updateDesign((d) => { d.safeZones = !d.safeZones; })}
            className={`inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-4 py-2 text-sm font-extrabold whitespace-nowrap ${
              project.design.safeZones ? 'btn-3d-active' : 'btn-3d-glass'
            }`}
          >
            <Shield className="h-4 w-4 text-sky-600 dark:text-sky-300" />
            Safe zones
          </button>
        </div>
      </div>

      {/* Live Canvas Stage — Soft Glowing Glass Frame */}
      <div className="relative flex w-full items-center justify-center py-1.5">
        <div
          className={`relative overflow-hidden border-2 border-white/90 dark:border-sky-300/35 bg-[#0B0F1A] shadow-[0_24px_60px_-14px_rgba(14,165,233,0.38)] transition-all duration-300 ${
            aspect < 0.8 ? 'rounded-[34px]' : 'rounded-3xl'
          }`}
          style={{
            maxHeight: '41vh',
            aspectRatio: `${project.design.canvas.w} / ${project.design.canvas.h}`,
            width: aspect >= 1 ? 'min(100%, 660px)' : 'auto',
            height: aspect >= 1 ? 'auto' : 'min(41vh, 390px)',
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

      {/* Big, Smooth 3D Glass Transport Controls */}
      <div className="glass-card flex w-full max-w-[700px] flex-col sm:flex-row items-center justify-between gap-3 rounded-3xl px-4 sm:px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Step back frame"
            onClick={() => stepFrame(-1 / (project.exportSettings.fps === '60' ? 60 : 30))}
            className="btn-3d-glass inline-flex h-13 w-13 items-center justify-center rounded-2xl"
          >
            <SkipBack className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
            onClick={() => setIsPlaying(!isPlaying)}
            className="btn-3d-primary inline-flex h-16 w-16 items-center justify-center rounded-full"
          >
            {isPlaying ? <Pause className="h-7 w-7" /> : <Play className="h-7 w-7 ml-0.5" />}
          </button>
          <button
            type="button"
            aria-label="Step forward frame"
            onClick={() => stepFrame(1 / (project.exportSettings.fps === '60' ? 60 : 30))}
            className="btn-3d-glass inline-flex h-13 w-13 items-center justify-center rounded-2xl"
          >
            <SkipForward className="h-6 w-6" />
          </button>
        </div>

        {/* Clip-local scrubber */}
        <div className="flex w-full sm:w-auto sm:flex-1 items-center gap-3 min-w-0">
          <span className="shrink-0 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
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
          <span className="shrink-0 font-mono text-sm font-bold text-slate-600 dark:text-sky-200 tabular-nums">
            {formatTime(clip.duration, false, 'latin')}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2.5">
          <select
            aria-label="Playback speed"
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
            className="h-11 rounded-2xl border border-white/85 dark:border-sky-300/25 bg-white/75 dark:bg-slate-800/75 px-3 font-mono text-sm font-extrabold text-slate-900 dark:text-white shadow-sm"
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
            className="btn-3d-glass inline-flex h-11 w-11 items-center justify-center rounded-2xl"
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
