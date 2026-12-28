import { useState } from 'react';
import { AlertTriangle, Minus, Plus, Trash2 } from 'lucide-react';
import { formatTime } from '../core/formatters';
import {
  computeCoverWholeParts,
  computeEqualDuration,
  computeSplitPlan,
} from '../core/split';
import { useActiveProject, useAppStore } from '../store/useAppStore';

const QUICK_SECONDS = [15, 30, 45, 60, 90, 120, 180];

export function Step2Split() {
  const project = useActiveProject();
  const updateSplit = useAppStore((s) => s.updateSplit);
  const platformLimits = useAppStore((s) => s.platformLimits);
  const [pasteInput, setPasteInput] = useState('');

  const sp = project.split;
  const plan = computeSplitPlan(
    project.source.durationSec,
    project.source.fpsNum,
    project.source.fpsDen,
    sp
  );
  const activePlatform = platformLimits[project.metadata.activePlatform];
  const overPlatformLimit = sp.secondsPerPart > activePlatform.maxDurationSec;

  const availableSec = Math.max(
    1,
    (sp.endLimit ?? project.source.durationSec) - sp.startOffset
  );

  const handleCoverWhole = () => {
    const count = computeCoverWholeParts(availableSec, sp.secondsPerPart, sp.overlap);
    updateSplit({ mode: 'equal', partsCount: count });
  };

  const handleDivideEvenly = () => {
    const sec = computeEqualDuration(
      availableSec,
      sp.partsCount,
      project.source.fpsNum,
      project.source.fpsDen,
      sp.overlap
    );
    updateSplit({ mode: 'equal', secondsPerPart: sec });
  };

  const handleApplyPaste = () => {
    const nums = pasteInput
      .split(/[,\s;]+/)
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isFinite(n) && n >= 1);
    if (nums.length > 0) {
      updateSplit({ mode: 'custom', customDurations: nums });
      setPasteInput('');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-[#E8ECF8]">
          Split Planner
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
          Strict sequential cuts only — Part 2 always starts where Part 1 ended.
        </p>
      </div>

      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#0B0F1A] p-1.5">
        <button
          type="button"
          onClick={() => updateSplit({ mode: 'equal' })}
          className={`min-h-[44px] rounded-lg py-2 text-sm font-semibold ${
            sp.mode === 'equal'
              ? 'bg-white dark:bg-[#1A2138] text-slate-900 dark:text-[#E8ECF8] shadow-sm'
              : 'text-slate-600 dark:text-[#8B94B3]'
          }`}
        >
          Equal parts
        </button>
        <button
          type="button"
          onClick={() =>
            updateSplit({
              mode: 'custom',
              customDurations:
                sp.customDurations.length > 0
                  ? sp.customDurations
                  : project.clips.map((c) => Math.max(1, Math.round(c.duration))),
            })
          }
          className={`min-h-[44px] rounded-lg py-2 text-sm font-semibold ${
            sp.mode === 'custom'
              ? 'bg-white dark:bg-[#1A2138] text-slate-900 dark:text-[#E8ECF8] shadow-sm'
              : 'text-slate-600 dark:text-[#8B94B3]'
          }`}
        >
          Custom durations
        </button>
      </div>

      {/* Live summary */}
      <div className="rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] px-4 py-3 text-sm text-slate-700 dark:text-[#E8ECF8] tabular-nums">
        <span className="font-bold">{plan.segments.length} parts</span>{' '}
        ×{' '}
        <span>
          {sp.mode === 'equal' ? `${sp.secondsPerPart}s` : 'custom'}
        </span>{' '}
        = <span className="font-mono font-semibold">{formatTime(plan.validation.usedSec, false, 'latin')}</span> of{' '}
        <span className="font-mono font-semibold">{formatTime(project.source.durationSec, false, 'latin')}</span>{' '}
        <span className="text-slate-500 dark:text-[#8B94B3]">
          ({formatTime(plan.validation.remainingSec, false, 'latin')} left)
        </span>
      </div>

      {plan.validation.blockingError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{plan.validation.blockingError}</span>
        </div>
      )}

      {plan.validation.overflowWarning && (
        <div className="space-y-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-800 dark:text-amber-300">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{plan.validation.overflowWarning}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {plan.validation.fixes.map((fix) => (
              <button
                key={fix.id}
                type="button"
                onClick={() => updateSplit(fix.patch)}
                className="min-h-[40px] rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold hover:bg-amber-500/25"
              >
                {fix.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {sp.mode === 'equal' ? (
        <div className="space-y-4">
          {/* Number of parts */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-[#E8ECF8]">
              Number of parts (1–500)
            </label>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Decrease parts"
                onClick={() => updateSplit({ partsCount: Math.max(1, sp.partsCount - 1) })}
                className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] hover:border-[#7C5CFF]"
              >
                <Minus className="h-5 w-5" />
              </button>
              <input
                type="number"
                min={1}
                max={500}
                value={sp.partsCount}
                onChange={(e) => updateSplit({ partsCount: Math.max(1, Math.min(500, Number(e.target.value) || 1)) })}
                className="h-12 flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-center font-mono text-base font-bold tabular-nums"
              />
              <button
                type="button"
                aria-label="Increase parts"
                onClick={() => updateSplit({ partsCount: Math.min(500, sp.partsCount + 1) })}
                className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] hover:border-[#7C5CFF]"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Seconds per part + quick chips */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-[#E8ECF8]">
              Seconds per part
            </label>
            <input
              type="number"
              min={1}
              step={1}
              value={sp.secondsPerPart}
              onChange={(e) => updateSplit({ secondsPerPart: Math.max(1, Number(e.target.value) || 1) })}
              className="h-12 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-4 font-mono text-base font-bold tabular-nums"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {QUICK_SECONDS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => updateSplit({ secondsPerPart: sec })}
                  className={`min-h-[42px] rounded-xl px-3.5 py-2 font-mono text-sm font-semibold border ${
                    sp.secondsPerPart === sec
                      ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#C4B5FD]'
                      : 'border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3] hover:border-[#7C5CFF]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
            {overPlatformLimit && (
              <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                Exceeds {activePlatform.name} limit ({activePlatform.maxDurationSec}s).
              </p>
            )}
          </div>

          {/* Helper buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCoverWhole}
              className="min-h-[46px] rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#1A2138] px-3.5 py-2.5 text-sm font-semibold text-slate-800 dark:text-[#E8ECF8] hover:border-[#7C5CFF]"
            >
              Cover whole video
            </button>
            <button
              type="button"
              onClick={handleDivideEvenly}
              className="min-h-[46px] rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#1A2138] px-3.5 py-2.5 text-sm font-semibold text-slate-800 dark:text-[#E8ECF8] hover:border-[#7C5CFF]"
            >
              Divide into {sp.partsCount} equal
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Paste list: 30, 45, 60"
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              className="h-11 flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3.5 text-sm"
            />
            <button
              type="button"
              onClick={handleApplyPaste}
              className="min-h-[44px] rounded-xl bg-[#7C5CFF] px-4 text-sm font-semibold text-white"
            >
              Apply
            </button>
          </div>
          <div className="max-h-60 space-y-2 overflow-y-auto pr-1 smooth-scroll">
            {sp.customDurations.map((dur, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A] px-3 py-2 text-sm"
              >
                <span className="w-16 font-semibold text-slate-700 dark:text-[#E8ECF8]">
                  Part {idx + 1}
                </span>
                <input
                  type="number"
                  min={1}
                  value={dur}
                  onChange={(e) => {
                    const next = [...sp.customDurations];
                    next[idx] = Math.max(1, Number(e.target.value) || 1);
                    updateSplit({ customDurations: next });
                  }}
                  className="h-10 w-20 rounded-lg border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-2.5 font-mono text-sm tabular-nums"
                />
                <span className="text-xs text-slate-500 dark:text-[#8B94B3]">sec</span>
                <button
                  type="button"
                  aria-label={`Remove Part ${idx + 1}`}
                  disabled={sp.customDurations.length <= 1}
                  onClick={() => {
                    const next = sp.customDurations.filter((_, i) => i !== idx);
                    updateSplit({ customDurations: next });
                  }}
                  className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-500 disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              updateSplit({
                customDurations: [
                  ...sp.customDurations,
                  sp.customDurations[sp.customDurations.length - 1] ?? 30,
                ],
              })
            }
            className="w-full min-h-[46px] rounded-xl border border-dashed border-slate-300 dark:border-[#262E48] py-2.5 text-sm font-semibold text-slate-600 dark:text-[#8B94B3] hover:border-[#7C5CFF]"
          >
            + Add part row
          </button>
        </div>
      )}

      {/* Advanced Range & Overlap */}
      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-[#262E48]">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-[#8B94B3]">
            Start offset (s)
          </label>
          <input
            type="number"
            min={0}
            value={sp.startOffset}
            onChange={(e) => updateSplit({ startOffset: Math.max(0, Number(e.target.value) || 0) })}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 font-mono text-sm tabular-nums"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-[#8B94B3]">
            Overlap (s)
          </label>
          <input
            type="number"
            min={0}
            step={1}
            value={sp.overlap}
            onChange={(e) => updateSplit({ overlap: Math.max(0, Number(e.target.value) || 0) })}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 font-mono text-sm tabular-nums"
          />
        </div>
        <div className="col-span-2">
          <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-[#8B94B3]">
            Last-part policy
          </label>
          <select
            value={sp.lastPartPolicy}
            onChange={(e) => updateSplit({ lastPartPolicy: e.target.value as 'keep' | 'merge' | 'drop' })}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
          >
            <option value="keep">Keep short part</option>
            <option value="merge">Merge into previous</option>
            <option value="drop">Drop short part</option>
          </select>
        </div>
      </div>

      {/* Part label template — English only */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-[#8B94B3]">
          Part label template
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={sp.labelTemplate}
            onChange={(e) => updateSplit({ labelTemplate: e.target.value })}
            className="h-11 flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
          />
          <button
            type="button"
            onClick={() => updateSplit({ labelTemplate: 'Part {n}', digits: 'latin' })}
            className="min-h-[44px] rounded-xl border border-slate-200 dark:border-[#262E48] px-3 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            Part
          </button>
          <button
            type="button"
            onClick={() => updateSplit({ labelTemplate: 'Ep {n}', digits: 'latin' })}
            className="min-h-[44px] rounded-xl border border-slate-200 dark:border-[#262E48] px-3 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            Ep
          </button>
        </div>
      </div>

      {/* Smart pause boundaries */}
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#1A2138]/40 p-3.5 text-sm">
        <input
          type="checkbox"
          checked={sp.smartBoundaries}
          onChange={(e) => updateSplit({ smartBoundaries: e.target.checked })}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#7C5CFF]"
        />
        <div>
          <div className="font-semibold text-slate-800 dark:text-[#E8ECF8]">
            Smart pause boundaries
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-[#8B94B3]">
            Shifts cuts up to 2s to avoid cutting mid-word. Not highlight detection.
          </div>
        </div>
      </label>
    </div>
  );
}
