import type { SplitSettings } from './types';

export interface SplitSegment {
  index: number; // 1-based sequential
  start: number;
  end: number;
  duration: number;
  flaggedShort: boolean;
  shiftedBySmartBoundary?: number;
}

export interface SplitWarningFix {
  id: 'reduce_parts' | 'reduce_seconds' | 'allow_short_last';
  label: string;
  patch: Partial<SplitSettings>;
}

export interface SplitValidation {
  blockingError: string | null;
  overflowWarning: string | null;
  fixes: SplitWarningFix[];
  totalPlannedSec: number;
  availableSec: number;
  usedSec: number;
  remainingSec: number;
}

export interface SplitPlanResult {
  segments: SplitSegment[];
  validation: SplitValidation;
}

/**
 * Snaps a time in seconds to the nearest exact source frame boundary using
 * rational fps (fpsNum / fpsDen) so consecutive parts never drift.
 */
export function snapToFrame(timeSec: number, fpsNum: number, fpsDen: number): number {
  const safeDen = fpsDen > 0 ? fpsDen : 1;
  const safeNum = fpsNum > 0 ? fpsNum : 30;
  const frameIndex = Math.round((timeSec * safeNum) / safeDen);
  return (frameIndex * safeDen) / safeNum;
}

/**
 * Pure sequential split planner implementing Section 5.4 & Test Vectors A-H.
 * Never skips, reorders, or ranks content. Part k+1 starts at Part k's end (minus overlap).
 */
export function computeSplitPlan(
  sourceDurationSec: number,
  fpsNum: number,
  fpsDen: number,
  settings: SplitSettings,
  pauseTimestampsSec?: number[]
): SplitPlanResult {
  const D = Math.max(0, sourceDurationSec);
  const startOffset = Math.max(0, settings.startOffset || 0);
  const limit = settings.endLimit !== null && settings.endLimit > 0
    ? Math.min(D, settings.endLimit)
    : D;
  const availableSec = Math.max(0, limit - startOffset);
  const overlap = Math.max(0, settings.overlap || 0);
  const partsCount = Math.floor(settings.partsCount || 0);
  const secondsPerPart = settings.secondsPerPart || 0;

  // Blocking validation rules
  let blockingError: string | null = null;
  if (D <= 0) {
    blockingError = 'Source video has zero duration.';
  } else if (startOffset >= D) {
    blockingError = 'Start offset must be less than the video duration.';
  } else if (limit <= startOffset) {
    blockingError = 'End limit must be greater than the start offset.';
  } else if (settings.mode === 'equal') {
    if (partsCount < 1 || partsCount > 500) {
      blockingError = 'Number of parts must be between 1 and 500.';
    } else if (secondsPerPart < 1) {
      blockingError = 'Seconds per part must be at least 1 second.';
    } else if (overlap >= secondsPerPart) {
      blockingError = 'Overlap must be shorter than the part length.';
    }
  } else {
    if (!settings.customDurations || settings.customDurations.length === 0) {
      blockingError = 'Add at least one custom part duration.';
    } else if (settings.customDurations.some((d) => d < 1)) {
      blockingError = 'Every custom part duration must be at least 1 second.';
    } else if (overlap > 0 && settings.customDurations.some((d) => overlap >= d)) {
      blockingError = 'Overlap must be shorter than every custom part duration.';
    }
  }

  if (blockingError) {
    return {
      segments: [],
      validation: {
        blockingError,
        overflowWarning: null,
        fixes: [],
        totalPlannedSec: 0,
        availableSec,
        usedSec: 0,
        remainingSec: availableSec,
      },
    };
  }

  const targetLengths =
    settings.mode === 'equal'
      ? Array.from({ length: partsCount }, () => secondsPerPart)
      : settings.customDurations.slice(0, 500);

  // Calculate theoretical total span accounting for overlap
  const totalPlannedSec = targetLengths.reduce((acc, len, idx) => {
    if (idx === 0) return len;
    return acc + Math.max(0, len - overlap);
  }, 0);

  // Straight sequential walk
  const raw: SplitSegment[] = [];
  let cursor = startOffset;
  for (let i = 0; i < targetLengths.length; i++) {
    const len = targetLengths[i];
    const start = cursor;
    const end = Math.min(start + len, limit);
    if (end - start <= 0.0001) break;
    const dur = end - start;
    const flaggedShort = dur < len * 0.75 && i === targetLengths.length - 1 && len - dur > 0.25;
    raw.push({
      index: i + 1,
      start,
      end,
      duration: dur,
      flaggedShort,
    });
    if (end >= limit - 0.0001) break;
    cursor = Math.max(start + 0.001, end - overlap);
  }

  // Also flag short final segment if loop broke early due to hitting limit
  if (raw.length > 0 && raw.length <= targetLengths.length) {
    const last = raw[raw.length - 1];
    const expected = targetLengths[last.index - 1] ?? secondsPerPart;
    if (last.duration < expected - 0.25 && last.duration < expected * 0.75) {
      last.flaggedShort = true;
    }
  }

  // Last-part policy
  if (raw.length > 1) {
    const last = raw[raw.length - 1];
    if (last.flaggedShort) {
      if (settings.lastPartPolicy === 'merge') {
        const prev = raw[raw.length - 2];
        prev.end = last.end;
        prev.duration = prev.end - prev.start;
        prev.flaggedShort = false;
        raw.pop();
      } else if (settings.lastPartPolicy === 'drop') {
        raw.pop();
      }
    }
  }

  // Optional smart boundaries (max +/- 2s to nearest pause, never changing part count)
  if (settings.smartBoundaries && pauseTimestampsSec && pauseTimestampsSec.length > 0 && raw.length > 1) {
    for (let i = 0; i < raw.length - 1; i++) {
      const target = raw[i].end;
      let bestPause = target;
      let bestDelta = Infinity;
      for (const p of pauseTimestampsSec) {
        const delta = Math.abs(p - target);
        if (delta <= 2.0 && delta < bestDelta) {
          if (p > raw[i].start + 1 && p < raw[i + 1].end - 1) {
            bestDelta = delta;
            bestPause = p;
          }
        }
      }
      if (bestPause !== target) {
        const shift = bestPause - target;
        raw[i].end = bestPause;
        raw[i].duration = raw[i].end - raw[i].start;
        raw[i].shiftedBySmartBoundary = Number(shift.toFixed(2));
        raw[i + 1].start = bestPause - overlap;
        raw[i + 1].duration = raw[i + 1].end - raw[i + 1].start;
      }
    }
  }

  // Frame-align every boundary with exact shared boundary values between consecutive parts
  const segments: SplitSegment[] = [];
  for (let i = 0; i < raw.length; i++) {
    const seg = raw[i];
    const snappedStart =
      i === 0
        ? snapToFrame(seg.start, fpsNum, fpsDen)
        : overlap === 0
        ? segments[i - 1].end
        : snapToFrame(seg.start, fpsNum, fpsDen);
    const snappedEnd =
      i === raw.length - 1 && Math.abs(seg.end - limit) < 0.01
        ? snapToFrame(limit, fpsNum, fpsDen)
        : snapToFrame(seg.end, fpsNum, fpsDen);
    const finalEnd = Math.max(snappedStart, snappedEnd);
    segments.push({
      ...seg,
      start: snappedStart,
      end: finalEnd,
      duration: Math.max(0, finalEnd - snappedStart),
    });
  }

  const usedSec =
    segments.length > 0
      ? Math.max(0, segments[segments.length - 1].end - segments[0].start)
      : 0;
  const remainingSec = Math.max(0, availableSec - usedSec);

  // Overflow warning with 3 one-click fixes
  let overflowWarning: string | null = null;
  const fixes: SplitWarningFix[] = [];
  if (totalPlannedSec > availableSec + 0.05) {
    overflowWarning = `Planned ${Math.round(totalPlannedSec)}s exceeds available ${Math.round(availableSec)}s.`;
    if (settings.mode === 'equal') {
      const fitParts = Math.max(1, Math.floor((availableSec + overlap) / Math.max(1, secondsPerPart)));
      const maxFitSec = Math.max(
        1,
        Math.floor((availableSec + overlap * Math.max(0, partsCount - 1)) / Math.max(1, partsCount))
      );
      if (fitParts < partsCount) {
        fixes.push({
          id: 'reduce_parts',
          label: `Use ${fitParts} full parts`,
          patch: { partsCount: fitParts },
        });
      }
      if (maxFitSec < secondsPerPart) {
        fixes.push({
          id: 'reduce_seconds',
          label: `Set ${maxFitSec}s per part`,
          patch: { secondsPerPart: maxFitSec },
        });
      }
      fixes.push({
        id: 'allow_short_last',
        label: 'Allow shorter last part',
        patch: { lastPartPolicy: 'keep' },
      });
    }
  }

  return {
    segments,
    validation: {
      blockingError: null,
      overflowWarning,
      fixes,
      totalPlannedSec,
      availableSec,
      usedSec,
      remainingSec,
    },
  };
}

export function computeCoverWholeParts(
  availableSec: number,
  secondsPerPart: number,
  overlap = 0
): number {
  const step = Math.max(0.5, secondsPerPart - overlap);
  if (availableSec <= 0) return 1;
  return Math.max(1, Math.min(500, Math.ceil((availableSec - overlap) / step)));
}

export function computeEqualDuration(
  availableSec: number,
  partsCount: number,
  fpsNum: number,
  fpsDen: number,
  overlap = 0
): number {
  const n = Math.max(1, partsCount);
  const raw = (availableSec + overlap * (n - 1)) / n;
  return Math.max(1, Number(snapToFrame(raw, fpsNum, fpsDen).toFixed(2)));
}
