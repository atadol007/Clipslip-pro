import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  FileVideo,
  HardDrive,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { formatFileSize, formatTime } from '../core/formatters';
import { probeVideoFile } from '../lib/videoUtils';
import { useActiveProject, useAppStore } from '../store/useAppStore';

export function Step1Upload({ onFileSelected }: { onFileSelected: (file: File) => void }) {
  const project = useActiveProject();
  const replaceSourceVideo = useAppStore((s) => s.replaceSourceVideo);
  const setRightsConfirmed = useAppStore((s) => s.setRightsConfirmed);
  const setProcessingMode = useAppStore((s) => s.setProcessingMode);
  const loadDemoProject = useAppStore((s) => s.loadDemoProject);
  const addToast = useAppStore((s) => s.addToast);
  const setStep = useAppStore((s) => s.setStep);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [probing, setProbing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    setProbing(true);
    try {
      const source = await probeVideoFile(file);
      replaceSourceVideo(source);
      onFileSelected(file);
      if (file.size > 1024 * 1024 * 1024) {
        addToast('Large file (>1 GB): Cloud mode is recommended for faster exports.', 'info');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read video file.');
    } finally {
      setProbing(false);
    }
  };

  const src = project.source;
  const recommendCloud = src.sizeBytes > 1024 * 1024 * 1024;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-[#E8ECF8]">
          Source Video
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
          Upload one long video. Local mode keeps the file strictly on your device.
        </p>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
          dragging
            ? 'border-[#7C5CFF] bg-[#7C5CFF]/12 scale-[1.01]'
            : 'border-slate-300 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v,.ts,.3gp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        <Upload className="mx-auto h-9 w-9 text-[#7C5CFF]" />
        <p className="mt-3 text-base font-semibold text-slate-900 dark:text-[#E8ECF8]">
          {probing ? 'Analyzing video stream...' : 'Drop a video file here'}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-[#8B94B3]">
          MP4, MOV, MKV, WEBM, AVI, M4V, TS, 3GP
        </p>
        <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={probing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] px-5 py-3 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50"
          >
            <FileVideo className="h-4 w-4" />
            {src.isDemo ? 'Choose video file' : 'Replace video'}
          </button>
          <button
            type="button"
            onClick={loadDemoProject}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#262E48] px-4 py-3 text-sm font-semibold text-slate-700 dark:text-[#E8ECF8] hover:border-[#7C5CFF]"
          >
            <RefreshCw className="h-4 w-4" />
            Reset demo
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Rights confirmation checkbox */}
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#1A2138]/50 p-4 text-sm text-slate-700 dark:text-[#E8ECF8]">
        <input
          type="checkbox"
          checked={project.rightsConfirmed}
          onChange={(e) => setRightsConfirmed(e.target.checked)}
          className="h-5 w-5 shrink-0 rounded accent-[#7C5CFF]"
        />
        <span>I own this video or have permission to use it.</span>
      </label>

      {/* Processing Mode selector */}
      <div className="space-y-2.5">
        <span className="block text-sm font-semibold text-slate-800 dark:text-[#E8ECF8]">
          Processing mode
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setProcessingMode('local')}
            className={`flex min-h-[58px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm ${
              project.mode === 'local'
                ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-slate-900 dark:text-[#E8ECF8]'
                : 'border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3]'
            }`}
          >
            <HardDrive className="h-5 w-5 shrink-0 text-[#7C5CFF]" />
            <div>
              <div className="font-bold">Local</div>
              <div className="text-xs opacity-80">On device</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setProcessingMode('cloud')}
            className={`flex min-h-[58px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm ${
              project.mode === 'cloud'
                ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-slate-900 dark:text-[#E8ECF8]'
                : 'border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3]'
            }`}
          >
            <Cloud className="h-5 w-5 shrink-0 text-[#3B82F6]" />
            <div>
              <div className="font-bold">Cloud</div>
              <div className="text-xs opacity-80">Server queue</div>
            </div>
          </button>
        </div>
        {recommendCloud && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            This file exceeds 1 GB — Cloud mode is recommended for smoother exports.
          </p>
        )}
      </div>

      {/* Source Info Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60 p-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#262E48]">
          <span className="truncate text-sm font-bold text-slate-900 dark:text-[#E8ECF8]">
            {src.fileName}
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-[#8B94B3] whitespace-nowrap">
            {src.isDemo ? 'Demo stream' : 'Local file'}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm tabular-nums">
          <div>
            <dt className="text-xs text-slate-500 dark:text-[#8B94B3]">Duration</dt>
            <dd className="font-mono font-semibold text-slate-900 dark:text-[#E8ECF8]">
              {formatTime(src.durationSec, true)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-[#8B94B3]">File size</dt>
            <dd className="font-mono font-semibold text-slate-900 dark:text-[#E8ECF8]">
              {formatFileSize(src.sizeBytes)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-[#8B94B3]">Resolution</dt>
            <dd className="font-mono font-semibold text-slate-900 dark:text-[#E8ECF8]">
              {src.width} × {src.height}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-[#8B94B3]">Frame rate</dt>
            <dd className="font-mono font-semibold text-slate-900 dark:text-[#E8ECF8]">
              {(src.fpsNum / src.fpsDen).toFixed(2)} fps
            </dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        onClick={() => setStep(2)}
        className="w-full min-h-[48px] rounded-xl border border-[#7C5CFF]/60 bg-[#7C5CFF]/15 py-3 text-sm font-bold text-[#7C5CFF] dark:text-[#C4B5FD] hover:bg-[#7C5CFF]/25"
      >
        Continue to Split Planner
      </button>
    </div>
  );
}
