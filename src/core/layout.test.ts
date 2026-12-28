import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout, getRatioDimensions } from './layout';
import { createDefaultBrandProfiles, createDemoProject } from './demo';
import { DEFAULT_PLATFORMS } from './platforms';

test('getRatioDimensions returns even H.264-safe pixel sizes', () => {
  const ratios = ['9:16', '1:1', '4:5', '16:9', '4:3', '3:4', '21:9'] as const;
  for (const r of ratios) {
    const dim = getRatioDimensions(r);
    assert.equal(dim.w % 2, 0);
    assert.equal(dim.h % 2, 0);
  }
  assert.deepEqual(getRatioDimensions('9:16'), { w: 1080, h: 1920 });
  assert.deepEqual(getRatioDimensions('16:9'), { w: 1920, h: 1080 });
  assert.deepEqual(getRatioDimensions('1:1'), { w: 1080, h: 1080 });
});

test('Podcast Stack auto-stack layout avoids overlap between profile, video frame, and captions', () => {
  const proj = createDemoProject();
  const profile = createDefaultBrandProfiles()[0];
  const layout = computeLayout(
    proj.design,
    profile,
    { w: 1920, h: 1080 },
    DEFAULT_PLATFORMS.instagram_reels,
    1080,
    1920,
    'bottom'
  );
  assert.ok(layout.profileBlock);
  assert.ok(layout.profilePicture);
  assert.ok(layout.profileText);
  // Profile block sits completely above video frame
  assert.ok(layout.profileBlock.y + layout.profileBlock.h <= layout.videoFrame.y);
  // Caption box sits completely below video frame
  assert.ok(layout.captionBox.y >= layout.videoFrame.y + layout.videoFrame.h);
});

test('Full bleed layout fills entire canvas identically at preview and export resolutions', () => {
  const proj = createDemoProject();
  proj.design.frame.shape = 'full';
  const profile = createDefaultBrandProfiles()[0];
  const full = computeLayout(proj.design, profile, { w: 1920, h: 1080 }, DEFAULT_PLATFORMS.tiktok, 1080, 1920);
  const half = computeLayout(proj.design, profile, { w: 1920, h: 1080 }, DEFAULT_PLATFORMS.tiktok, 540, 960);
  assert.deepEqual(full.videoFrame, { x: 0, y: 0, w: 1080, h: 1920 });
  assert.deepEqual(half.videoFrame, { x: 0, y: 0, w: 540, h: 960 });
  assert.ok(Math.abs(full.profilePicture!.cx / 1080 - half.profilePicture!.cx / 540) < 0.01);
});
