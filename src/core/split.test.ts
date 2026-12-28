import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSplitPlan, snapToFrame } from './split';
import type { SplitSettings } from './types';

function makeSettings(overrides: Partial<SplitSettings>): SplitSettings {
  return {
    mode: 'equal',
    partsCount: 10,
    secondsPerPart: 60,
    customDurations: [],
    startOffset: 0,
    endLimit: null,
    overlap: 0,
    lastPartPolicy: 'keep',
    smartBoundaries: false,
    startNumber: 1,
    labelTemplate: 'Part {n}',
    digits: 'latin',
    ...overrides,
  };
}

test('Vector A: D=600, P=60, N=10, offset 0, overlap 0 -> exact sequential parts', () => {
  const res = computeSplitPlan(600, 30, 1, makeSettings({ partsCount: 10, secondsPerPart: 60 }));
  assert.equal(res.validation.blockingError, null);
  assert.equal(res.validation.overflowWarning, null);
  assert.equal(res.segments.length, 10);
  assert.equal(res.segments[0].start, 0);
  assert.equal(res.segments[0].end, 60);
  assert.equal(res.segments[9].start, 540);
  assert.equal(res.segments[9].end, 600);
  for (let i = 1; i < res.segments.length; i++) {
    assert.equal(res.segments[i].start, res.segments[i - 1].end);
  }
});

test('Vector B: D=125, P=30, cover whole video (5 parts, last 5s flagged short)', () => {
  const res = computeSplitPlan(125, 30, 1, makeSettings({ partsCount: 5, secondsPerPart: 30 }));
  assert.equal(res.segments.length, 5);
  assert.equal(res.segments[4].start, 120);
  assert.equal(res.segments[4].end, 125);
  assert.equal(res.segments[4].duration, 5);
  assert.equal(res.segments[4].flaggedShort, true);
});

test('Vector C: D=100, N=3, P=40 -> overflow warning with fixes & short last part', () => {
  const res = computeSplitPlan(100, 30, 1, makeSettings({ partsCount: 3, secondsPerPart: 40 }));
  assert.ok(res.validation.overflowWarning);
  assert.equal(res.validation.fixes.length, 3);
  assert.equal(res.segments.length, 3);
  assert.deepEqual(
    res.segments.map((s) => [s.start, s.end]),
    [
      [0, 40],
      [40, 80],
      [80, 100],
    ]
  );
});

test('Vector D: D=200, P=30, N=3, overlap 5', () => {
  const res = computeSplitPlan(200, 30, 1, makeSettings({ partsCount: 3, secondsPerPart: 30, overlap: 5 }));
  assert.deepEqual(
    res.segments.map((s) => [s.start, s.end]),
    [
      [0, 30],
      [25, 55],
      [50, 80],
    ]
  );
});

test('Vector E: offset 10, P=20, N=3', () => {
  const res = computeSplitPlan(200, 30, 1, makeSettings({ startOffset: 10, partsCount: 3, secondsPerPart: 20 }));
  assert.deepEqual(
    res.segments.map((s) => [s.start, s.end]),
    [
      [10, 30],
      [30, 50],
      [50, 70],
    ]
  );
});

test('Vector F: custom durations [30, 45, 60]', () => {
  const res = computeSplitPlan(200, 30, 1, makeSettings({ mode: 'custom', customDurations: [30, 45, 60] }));
  assert.deepEqual(
    res.segments.map((s) => [s.start, s.end]),
    [
      [0, 30],
      [30, 75],
      [75, 135],
    ]
  );
});

test('Vector G: D=59.5, P=30, N=2', () => {
  const res = computeSplitPlan(59.5, 30, 1, makeSettings({ partsCount: 2, secondsPerPart: 30 }));
  assert.equal(res.segments.length, 2);
  assert.equal(res.segments[0].start, 0);
  assert.equal(res.segments[0].end, 30);
  assert.equal(res.segments[1].start, 30);
  assert.equal(res.segments[1].end, 59.5);
});

test('Vector H: 29.97 fps (30000/1001) exact rational boundaries share identical values', () => {
  const res = computeSplitPlan(90, 30000, 1001, makeSettings({ partsCount: 3, secondsPerPart: 30 }));
  assert.equal(res.segments.length, 3);
  assert.equal(res.segments[0].end, snapToFrame(30, 30000, 1001));
  assert.equal(res.segments[1].start, res.segments[0].end);
  assert.equal(res.segments[2].start, res.segments[1].end);
});

test('Last-part policy merge and drop work accurately', () => {
  const merged = computeSplitPlan(125, 30, 1, makeSettings({ partsCount: 5, secondsPerPart: 30, lastPartPolicy: 'merge' }));
  assert.equal(merged.segments.length, 4);
  assert.equal(merged.segments[3].end, 125);

  const dropped = computeSplitPlan(125, 30, 1, makeSettings({ partsCount: 5, secondsPerPart: 30, lastPartPolicy: 'drop' }));
  assert.equal(dropped.segments.length, 4);
  assert.equal(dropped.segments[3].end, 120);
});

test('Smart pause boundaries shift cut at most 2s and keep part count unchanged', () => {
  const res = computeSplitPlan(90, 30, 1, makeSettings({ partsCount: 3, secondsPerPart: 30, smartBoundaries: true }), [31.2, 65.0]);
  assert.equal(res.segments.length, 3);
  assert.ok(Math.abs(res.segments[0].end - 31.2) < 0.05);
  assert.equal(res.segments[1].start, res.segments[0].end);
  assert.equal(res.segments[1].end, 60); // 65.0 is > 2s away so unchanged
});
