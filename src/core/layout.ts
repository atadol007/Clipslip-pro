import type {
  BrandProfile,
  CanvasRatio,
  ComputedLayout,
  DesignSettings,
  FrameShape,
  PlatformLimit,
  Rect,
} from './types';

export function getRatioDimensions(ratio: CanvasRatio, customW = 1080, customH = 1920): { w: number; h: number } {
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  switch (ratio) {
    case '9:16': return { w: 1080, h: 1920 };
    case '1:1': return { w: 1080, h: 1080 };
    case '4:5': return { w: 1080, h: 1350 };
    case '16:9': return { w: 1920, h: 1080 };
    case '4:3': return { w: 1440, h: 1080 };
    case '3:4': return { w: 1080, h: 1440 };
    case '21:9': return { w: 2520, h: 1080 };
    case 'custom': return { w: even(customW), h: even(customH) };
  }
}

export function getFrameAspect(
  shape: FrameShape,
  canvasW: number,
  canvasH: number,
  sourceW: number,
  sourceH: number,
  customW = 16,
  customH = 9
): number {
  switch (shape) {
    case 'full': return canvasW / canvasH;
    case 'source': return sourceH > 0 ? sourceW / sourceH : 16 / 9;
    case '16:9': return 16 / 9;
    case '1:1': return 1;
    case '4:5': return 4 / 5;
    case '4:3': return 4 / 3;
    case '3:4': return 3 / 4;
    case '9:16': return 9 / 16;
    case '21:9': return 21 / 9;
    case 'custom': return customH > 0 ? customW / customH : 16 / 9;
  }
}

function getProfilePositionKey(ratio: CanvasRatio): '9:16' | '1:1' | '16:9' | 'other' {
  if (ratio === '9:16') return '9:16';
  if (ratio === '1:1') return '1:1';
  if (ratio === '16:9') return '16:9';
  return 'other';
}

export function getAutoContrastColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.56 ? '#0F172A' : '#FFFFFF';
}

/**
 * Pure shared layout engine (R3): drives BOTH live Canvas 2D preview and export rendering.
 * Coordinates are returned in canvas pixels (canvasW x canvasH).
 */
export function computeLayout(
  design: DesignSettings,
  profile: BrandProfile | null,
  sourceSize: { w: number; h: number },
  platform: PlatformLimit,
  canvasW: number,
  canvasH: number,
  captionPosition: 'top' | 'middle' | 'bottom' | 'custom' = 'bottom',
  captionCustomYPct = 76
): ComputedLayout {
  const scale = canvasW / 1080;
  const isVertical = canvasH > canvasW;

  const safeZone = {
    top: Math.round((canvasH * platform.safeZone.topPct) / 100),
    bottom: Math.round((canvasH * platform.safeZone.bottomPct) / 100),
    right: Math.round((canvasW * platform.safeZone.rightPct) / 100),
    left: Math.round(canvasW * 0.045),
  };

  // 1. Video Frame rectangle
  let frameW: number;
  let frameH: number;
  if (design.frame.shape === 'full') {
    frameW = canvasW;
    frameH = canvasH;
  } else {
    const aspect = getFrameAspect(
      design.frame.shape,
      canvasW,
      canvasH,
      sourceSize.w,
      sourceSize.h,
      design.frame.customW,
      design.frame.customH
    );
    frameW = Math.round((canvasW * Math.min(100, Math.max(25, design.frame.widthPct))) / 100);
    frameH = Math.round(frameW / aspect);
    const maxFrameH = Math.round(canvasH * 0.88);
    if (frameH > maxFrameH) {
      frameH = maxFrameH;
      frameW = Math.round(frameH * aspect);
    }
  }

  const freeSpaceY = Math.max(0, canvasH - frameH);
  const frameX = Math.round((canvasW - frameW) / 2 + design.frame.offsetX * scale);
  const frameY =
    design.frame.shape === 'full'
      ? 0
      : Math.round(freeSpaceY * design.frame.anchorY + design.frame.offsetY * scale);

  const videoFrame: Rect = { x: frameX, y: frameY, w: frameW, h: frameH };

  // 2. Brand Profile Block
  let profileBlock: Rect | null = null;
  let profilePicture: { cx: number; cy: number; r: number } | null = null;
  let profileText: { x: number; y: number; maxW: number; align: 'center' | 'left' } | null = null;

  if (profile && profile.enabled) {
    const d = Math.round(profile.picture.diameter * scale);
    const r = d / 2;
    const textH = Math.round(profile.text.size * scale * (profile.tagline ? 2.1 : 1.3));
    const gap = Math.round(profile.gap * scale);

    const posKey = getProfilePositionKey(design.canvas.ratio);
    const pos = profile.positions[posKey] ?? { preset: 'tc', xPct: 50, yPct: 7 };

    const isWindowed = design.frame.shape !== 'full';

    if (profile.layout === 'above') {
      const blockW = Math.round(canvasW * 0.78);
      const blockH = d + gap + textH;
      let cx = Math.round((canvasW * pos.xPct) / 100);
      let topY = Math.round((canvasH * pos.yPct) / 100);

      // In auto-stack windowed vertical mode, sit centered cleanly above the video window
      if (design.layoutMode === 'auto' && isWindowed && isVertical && pos.preset === 'tc') {
        cx = Math.round(canvasW / 2);
        const spaceAbove = Math.max(0, videoFrame.y);
        topY = Math.max(
          Math.round(canvasH * 0.04),
          Math.round((spaceAbove - blockH) / 2)
        );
        if (topY + blockH > videoFrame.y - Math.round(24 * scale)) {
          topY = Math.max(Math.round(20 * scale), videoFrame.y - blockH - Math.round(20 * scale));
        }
      }

      profileBlock = { x: Math.round(cx - blockW / 2), y: topY, w: blockW, h: blockH };
      profilePicture = { cx, cy: Math.round(topY + r), r };
      profileText = { x: cx, y: Math.round(topY + d + gap), maxW: blockW, align: 'center' };
    } else if (profile.layout === 'left') {
      const smallD = Math.round(Math.min(d, 108 * scale));
      const smallR = smallD / 2;
      const blockW = Math.round(canvasW * 0.62);
      const blockH = Math.max(smallD, textH);
      let leftX = Math.max(safeZone.left, Math.round((canvasW * pos.xPct) / 100 - blockW * 0.25));
      let topY = Math.round((canvasH * pos.yPct) / 100);
      if (design.layoutMode === 'auto' && isWindowed && isVertical && pos.preset === 'tc') {
        leftX = Math.round(safeZone.left + 12 * scale);
        topY = Math.max(Math.round(canvasH * 0.05), Math.round((videoFrame.y - blockH) / 2));
      }
      profileBlock = { x: leftX, y: topY, w: blockW, h: blockH };
      profilePicture = { cx: Math.round(leftX + smallR), cy: Math.round(topY + blockH / 2), r: smallR };
      profileText = {
        x: Math.round(leftX + smallD + gap),
        y: Math.round(topY + blockH / 2 - textH * 0.35),
        maxW: Math.round(blockW - smallD - gap),
        align: 'left',
      };
    } else if (profile.layout === 'pictureOnly') {
      const cx = Math.round((canvasW * pos.xPct) / 100);
      const cy = Math.round((canvasH * pos.yPct) / 100 + r);
      profileBlock = { x: Math.round(cx - r), y: Math.round(cy - r), w: d, h: d };
      profilePicture = { cx, cy, r };
      profileText = null;
    } else {
      const blockW = Math.round(canvasW * 0.72);
      const cx = Math.round((canvasW * pos.xPct) / 100);
      const topY = Math.round((canvasH * pos.yPct) / 100);
      profileBlock = { x: Math.round(cx - blockW / 2), y: topY, w: blockW, h: textH };
      profilePicture = null;
      profileText = { x: cx, y: topY, maxW: blockW, align: 'center' };
    }
  }

  // 3. Caption safe box (auto-positioned below video window in auto-stack mode)
  const capMarginX = Math.round(canvasW * (isVertical ? 0.08 : 0.1));
  const capW = canvasW - capMarginX * 2;
  const capH = Math.round(canvasH * (isVertical ? 0.16 : 0.2));
  let capY: number;

  if (captionPosition === 'custom') {
    capY = Math.round((canvasH * captionCustomYPct) / 100 - capH / 2);
  } else if (captionPosition === 'top') {
    capY = safeZone.top + Math.round(24 * scale);
  } else if (captionPosition === 'middle') {
    capY = Math.round((canvasH - capH) / 2);
  } else if (design.layoutMode === 'auto' && design.frame.shape !== 'full' && isVertical) {
    const spaceBelowTop = videoFrame.y + videoFrame.h + Math.round(44 * scale);
    const spaceBelowBottom = canvasH - safeZone.bottom;
    const avail = spaceBelowBottom - spaceBelowTop;
    capY = avail >= capH * 0.7
      ? Math.round(spaceBelowTop + (avail - capH) * 0.35)
      : Math.round(canvasH - safeZone.bottom - capH);
  } else {
    capY = Math.round(canvasH - safeZone.bottom - capH * 0.85);
  }

  // Prevent collision with profile block
  if (profileBlock && capY < profileBlock.y + profileBlock.h + 10 && capY + capH > profileBlock.y) {
    if (captionPosition === 'top') {
      capY = profileBlock.y + profileBlock.h + Math.round(18 * scale);
    }
  }

  const captionBox: Rect = {
    x: capMarginX,
    y: Math.max(Math.round(canvasH * 0.03), Math.min(canvasH - capH - Math.round(canvasH * 0.03), capY)),
    w: capW,
    h: capH,
  };

  // 4. Part Badge
  let partBadge: Rect | null = null;
  if (design.overlays.partBadgeEnabled) {
    const bw = Math.round(190 * scale);
    const bh = Math.round(52 * scale);
    const pad = Math.round(36 * scale);
    const p = design.overlays.partBadgePosition;
    const x = p.includes('right') ? canvasW - bw - pad : pad;
    const y = p.includes('bottom') ? canvasH - safeZone.bottom - bh - 12 : Math.round(canvasH * 0.045);
    partBadge = { x, y, w: bw, h: bh };
  }

  // 5. Hook Box (sits near top of video frame or top third)
  let hookBox: Rect | null = null;
  if (design.overlays.hookOverlayEnabled) {
    const hw = Math.round(canvasW * 0.84);
    const hh = Math.round(120 * scale);
    const hx = Math.round((canvasW - hw) / 2);
    const hy =
      design.frame.shape !== 'full'
        ? Math.max(safeZone.top, videoFrame.y + Math.round(28 * scale))
        : Math.round(canvasH * 0.22);
    hookBox = { x: hx, y: hy, w: hw, h: hh };
  }

  // 6. Progress Bar
  let progressBar: Rect | null = null;
  if (design.overlays.progressBarEnabled) {
    const t = Math.max(2, Math.round(design.overlays.progressBarThickness * scale));
    progressBar = {
      x: 0,
      y: design.overlays.progressBarPosition === 'top' ? 0 : canvasH - t,
      w: canvasW,
      h: t,
    };
  }

  // 7. Watermark
  let watermark: Rect | null = null;
  if (design.overlays.watermarkEnabled && design.overlays.watermarkText) {
    const ww = Math.round(260 * scale);
    const wh = Math.round(42 * scale);
    const pad = Math.round(32 * scale);
    const c = design.overlays.watermarkCorner;
    watermark = {
      x: c.includes('right') ? canvasW - ww - pad : pad,
      y: c.includes('bottom') ? canvasH - wh - pad : pad,
      w: ww,
      h: wh,
    };
  }

  return {
    canvas: { w: canvasW, h: canvasH },
    safeZone,
    videoFrame,
    profileBlock,
    profilePicture,
    profileText,
    captionBox,
    partBadge,
    hookBox,
    progressBar,
    watermark,
  };
}
