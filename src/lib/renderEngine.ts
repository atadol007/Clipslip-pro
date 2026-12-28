import JSZip from 'jszip';
import {
  buildMetadataCsv,
  buildMetadataMarkdown,
  buildPostReadyText,
  buildPostingPlan,
  formatFileName,
  formatPartLabel,
  formatTime,
  hasBengaliScript,
  serializePostingPlanCsv,
  serializePostingPlanIcs,
  serializeSrt,
  serializeVtt,
  toDigits,
} from '../core/formatters';
import { computeLayout, getAutoContrastColor } from '../core/layout';
import type {
  BrandProfile,
  CaptionLine,
  Clip,
  DesignSettings,
  PlatformLimit,
  Project,
} from '../core/types';

// Cache loaded HTMLImageElements so canvas draws stay 60fps
const imageCache = new Map<string, HTMLImageElement>();

// Reusable small offscreen canvas for fast, smooth Gaussian-style background blur
let blurBufferCanvas: HTMLCanvasElement | null = null;
function getBlurBufferCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!blurBufferCanvas) {
    blurBufferCanvas = document.createElement('canvas');
  }
  if (blurBufferCanvas.width !== w) blurBufferCanvas.width = w;
  if (blurBufferCanvas.height !== h) blurBufferCanvas.height = h;
  return blurBufferCanvas;
}

export function getCachedImage(url: string): HTMLImageElement | null {
  if (!url) return null;
  const existing = imageCache.get(url);
  if (existing && existing.complete && existing.naturalWidth > 0) return existing;
  if (!existing) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    imageCache.set(url, img);
  }
  return null;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function buildFilterString(enhance: DesignSettings['enhance']): string {
  const isNeutral =
    enhance.brightness === 100 &&
    enhance.contrast === 100 &&
    enhance.saturation === 100 &&
    enhance.look === 'natural' &&
    enhance.temperature === 0;
  if (isNeutral) return 'none';

  let b = enhance.brightness;
  let c = enhance.contrast;
  let s = enhance.saturation;
  let extra = '';
  switch (enhance.look) {
    case 'vivid': c *= 1.08; s *= 1.24; break;
    case 'cinematic': c *= 1.12; s *= 0.88; b *= 0.96; break;
    case 'bw': s = 0; c *= 1.1; break;
    case 'warm': extra += ' sepia(0.18)'; break;
    case 'cool': extra += ' hue-rotate(12deg) saturate(1.05)'; break;
    default: break;
  }
  if (enhance.temperature > 0) extra += ` sepia(${(enhance.temperature / 250).toFixed(2)})`;
  if (enhance.temperature < 0) extra += ` hue-rotate(${Math.round(enhance.temperature * 0.25)}deg)`;
  return `brightness(${b}%) contrast(${c}%) saturate(${s}%)${extra}`;
}

/**
 * Draws an animated, crisp demo studio video scene when no user file is loaded yet.
 */
function drawDemoVideoSource(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  globalTimeSec: number,
  partIndex: number,
  totalParts: number,
  clipTitle: string,
  avatarImg: HTMLImageElement | null
) {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  const hueShift = ((partIndex - 1) * 18) % 60;
  grad.addColorStop(0, `hsl(${222 + hueShift}, 34%, 13%)`);
  grad.addColorStop(0.55, `hsl(${234 + hueShift}, 36%, 18%)`);
  grad.addColorStop(1, `hsl(${248 + hueShift}, 32%, 11%)`);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Subtle ambient studio lamp glow
  const glowX = x + w * (0.28 + Math.sin(globalTimeSec * 0.35) * 0.08);
  const glowY = y + h * 0.32;
  const rg = ctx.createRadialGradient(glowX, glowY, w * 0.02, glowX, glowY, w * 0.52);
  rg.addColorStop(0, 'rgba(124, 92, 255, 0.22)');
  rg.addColorStop(1, 'rgba(124, 92, 255, 0)');
  ctx.fillStyle = rg;
  ctx.fillRect(x, y, w, h);

  // Subtle horizontal grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = Math.max(1, w * 0.0012);
  const step = Math.max(24, w * 0.08);
  for (let gx = x + step; gx < x + w; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }

  // Speaker desk / portrait focus
  const cx = x + w * 0.29;
  const cy = y + h * 0.48;
  const pr = Math.min(w, h) * 0.21;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, pr, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg) {
    const ar = avatarImg.naturalWidth / avatarImg.naturalHeight;
    let dw = pr * 2;
    let dh = pr * 2;
    if (ar > 1) dw = dh * ar; else dh = dw / ar;
    ctx.drawImage(avatarImg, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = '#262E48';
    ctx.fillRect(cx - pr, cy - pr, pr * 2, pr * 2);
  }
  ctx.restore();

  // Thin crisp ring around speaker inside studio frame
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(1.5, w * 0.003);
  ctx.beginPath();
  ctx.arc(cx, cy, pr, 0, Math.PI * 2);
  ctx.stroke();

  // Episode text on the right side
  const tx = x + w * 0.49;
  const maxTw = w * 0.44;
  ctx.fillStyle = 'rgba(232, 236, 248, 0.65)';
  ctx.font = `600 ${Math.round(h * 0.052)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`EP 14 · PART ${partIndex}/${totalParts} · ${formatTime(globalTimeSec)}`, tx, y + h * 0.28);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(h * 0.078)}px "Plus Jakarta Sans", "Inter", sans-serif`;
  const words = (clipTitle || 'Focus & Creator Habits').split(/\s+/);
  const titleLines: string[] = [];
  let curLine = '';
  for (const word of words) {
    const test = curLine ? `${curLine} ${word}` : word;
    if (ctx.measureText(test).width > maxTw && curLine) {
      titleLines.push(curLine);
      curLine = word;
      if (titleLines.length === 2) break;
    } else {
      curLine = test;
    }
  }
  if (curLine && titleLines.length < 3) titleLines.push(curLine);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, tx, y + h * (0.36 + idx * 0.105), maxTw);
  });

  // Live animated voice waveform bars
  const bars = 28;
  const barAreaW = w * 0.4;
  const barGap = barAreaW / bars;
  const baseLineY = y + h * 0.77;
  for (let i = 0; i < bars; i++) {
    const wave =
      Math.abs(Math.sin(globalTimeSec * 4.5 + i * 0.55)) * 0.65 +
      Math.abs(Math.cos(globalTimeSec * 2.2 + i * 0.9)) * 0.35;
    const bh = Math.max(4, h * 0.14 * wave);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(124, 92, 255, 0.9)' : 'rgba(56, 189, 248, 0.72)';
    const bx = tx + i * barGap;
    drawRoundedRectPath(ctx, bx, baseLineY - bh / 2, Math.max(2, barGap * 0.56), bh, 4);
    ctx.fill();
  }

  ctx.restore();
}

function drawCoverVideo(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  fit: 'cover' | 'contain' | 'stretch',
  zoom = 1,
  panX = 0,
  panY = 0
) {
  const sw = video.videoWidth || 16;
  const sh = video.videoHeight || 9;
  if (fit === 'stretch') {
    ctx.drawImage(video, dx, dy, dw, dh);
    return;
  }
  const srcRatio = sw / sh;
  const dstRatio = dw / dh;
  let rw = dw;
  let rh = dh;
  if (fit === 'cover') {
    if (srcRatio > dstRatio) {
      rh = dh * zoom;
      rw = rh * srcRatio;
    } else {
      rw = dw * zoom;
      rh = rw / srcRatio;
    }
  } else {
    if (srcRatio > dstRatio) {
      rw = dw * zoom;
      rh = rw / srcRatio;
    } else {
      rh = dh * zoom;
      rw = rh * srcRatio;
    }
  }
  const ox = dx + (dw - rw) / 2 + (panX / 100) * dw * 0.35;
  const oy = dy + (dh - rh) / 2 + (panY / 100) * dh * 0.35;
  ctx.drawImage(video, ox, oy, rw, rh);
}

function wrapCaptionLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${cur} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      cur = candidate;
    } else {
      lines.push(cur);
      cur = words[i];
    }
  }
  lines.push(cur);
  return lines;
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  canvasW: number;
  canvasH: number;
  project: Project;
  clip: Clip;
  profile: BrandProfile | null;
  platform: PlatformLimit;
  globalTimeSec: number;
  videoElement: HTMLVideoElement | null;
  showSafeZones?: boolean;
}

/**
 * Renders one exact frame of ClipSplit Pro to any Canvas 2D context.
 * Shared verbatim between live preview and exported video recording (R3).
 */
export function renderCompositeFrame(params: RenderFrameParams) {
  const {
    ctx,
    canvasW,
    canvasH,
    project,
    clip,
    profile,
    platform,
    globalTimeSec,
    videoElement,
    showSafeZones,
  } = params;

  const scale = canvasW / 1080;
  const design = project.design;
  const bg = design.background;
  const clipTimeSec = Math.max(0, globalTimeSec - clip.start);
  const clipProgress = clip.duration > 0 ? Math.min(1, clipTimeSec / clip.duration) : 0;

  const hasLiveVideo =
    videoElement &&
    !project.source.isDemo &&
    videoElement.readyState >= 2 &&
    videoElement.videoWidth > 0;

  const avatarImg = profile?.photoUrl ? getCachedImage(profile.photoUrl) : null;
  const bgImg = bg.imageUrl ? getCachedImage(bg.imageUrl) : null;

  const layout = computeLayout(
    design,
    profile && clip.overrides.profileEnabled !== false ? profile : null,
    { w: project.source.width, h: project.source.height },
    platform,
    canvasW,
    canvasH,
    project.captions.style.position,
    project.captions.style.customYPct
  );

  ctx.save();
  ctx.clearRect(0, 0, canvasW, canvasH);

  // 1. BACKGROUND LAYER
  if (bg.type === 'solid') {
    ctx.fillStyle = bg.solidColor || '#0B0F1A';
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (bg.type === 'gradient' || bg.type === 'auto_profile') {
    const stops =
      bg.type === 'auto_profile'
        ? ['#0B0F1A', '#1E1B4B', '#312E81']
        : bg.gradientStops.length >= 2
        ? bg.gradientStops
        : ['#0B0F1A', '#1E1B4B'];
    const animOffset = bg.gradientAnimated ? Math.sin(globalTimeSec * 0.5) * 20 : 0;
    const angleRad = (((bg.gradientAngle || 135) + animOffset) * Math.PI) / 180;
    let grad: CanvasGradient;
    if (bg.gradientMode === 'radial') {
      grad = ctx.createRadialGradient(
        canvasW / 2,
        canvasH / 2,
        canvasW * 0.05,
        canvasW / 2,
        canvasH / 2,
        Math.max(canvasW, canvasH) * 0.72
      );
    } else {
      const dx = Math.cos(angleRad) * canvasW * 0.6;
      const dy = Math.sin(angleRad) * canvasH * 0.6;
      grad = ctx.createLinearGradient(
        canvasW / 2 - dx,
        canvasH / 2 - dy,
        canvasW / 2 + dx,
        canvasH / 2 + dy
      );
    }
    stops.forEach((c, idx) => grad.addColorStop(idx / Math.max(1, stops.length - 1), c));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (bg.type === 'image') {
    ctx.fillStyle = bg.solidColor || '#0B0F1A';
    ctx.fillRect(0, 0, canvasW, canvasH);
    if (bgImg) {
      ctx.save();
      const dim = 100 + bg.imageDim;
      ctx.filter = `blur(${Math.round(bg.imageBlur * scale * 0.5)}px) brightness(${Math.max(20, dim)}%)`;
      const ar = bgImg.naturalWidth / bgImg.naturalHeight;
      const car = canvasW / canvasH;
      let dw = canvasW;
      let dh = canvasH;
      if (bg.imageFit === 'cover') {
        if (ar > car) dw = dh * ar; else dh = dw / ar;
      } else {
        if (ar > car) dh = dw / ar; else dw = dh * ar;
      }
      ctx.drawImage(bgImg, (canvasW - dw) / 2, (canvasH - dh) / 2, dw, dh);
      ctx.restore();
    }
  } else if (bg.type === 'blur') {
    const dimPct = Math.max(15, 100 + bg.blurDim);
    const blurPx = Math.max(0, Math.round(bg.blurAmount * scale * 0.75));
    const bScale = (bg.blurScale || 120) / 100;
    // Downscale into a compact offscreen buffer before blurring for smooth 60fps rendering & fast exports
    const downFactor = blurPx >= 4 ? 6 : 2;
    const bufW = Math.max(48, Math.round(canvasW / downFactor));
    const bufH = Math.max(48, Math.round(canvasH / downFactor));
    const buf = getBlurBufferCanvas(bufW, bufH);
    const bctx = buf?.getContext('2d');

    if (buf && bctx) {
      bctx.save();
      bctx.clearRect(0, 0, bufW, bufH);
      const scaledBlur = Math.max(0, Math.round((blurPx / downFactor) * 1.15));
      bctx.filter = `blur(${scaledBlur}px) brightness(${dimPct}%) saturate(${bg.blurSaturation}%)`;
      const bw = bufW * bScale;
      const bh = bufH * bScale;
      const bx = (bufW - bw) / 2;
      const by = (bufH - bh) / 2;
      if (hasLiveVideo && videoElement) {
        drawCoverVideo(bctx, videoElement, bx, by, bw, bh, 'cover', 1, 0, 0);
      } else if (bgImg) {
        bctx.drawImage(bgImg, bx, by, bw, bh);
      } else {
        drawDemoVideoSource(
          bctx,
          bx,
          by,
          bw,
          bh,
          globalTimeSec,
          clip.index,
          project.clips.length,
          clip.metadata.selectedTitle || project.metadata.seriesTitle,
          avatarImg
        );
      }
      bctx.restore();
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(buf, 0, 0, canvasW, canvasH);
      ctx.restore();
    } else {
      ctx.save();
      ctx.filter = `blur(${blurPx}px) brightness(${dimPct}%) saturate(${bg.blurSaturation}%)`;
      const bw = canvasW * bScale;
      const bh = canvasH * bScale;
      const bx = (canvasW - bw) / 2;
      const by = (canvasH - bh) / 2;
      if (hasLiveVideo && videoElement) {
        drawCoverVideo(ctx, videoElement, bx, by, bw, bh, 'cover', 1, 0, 0);
      } else if (bgImg) {
        ctx.drawImage(bgImg, bx, by, bw, bh);
      } else {
        drawDemoVideoSource(
          ctx,
          bx,
          by,
          bw,
          bh,
          globalTimeSec,
          clip.index,
          project.clips.length,
          clip.metadata.selectedTitle || project.metadata.seriesTitle,
          avatarImg
        );
      }
      ctx.restore();
    }
    // Gentle dark scrim to guarantee crisp text contrast
    ctx.fillStyle = 'rgba(7, 10, 20, 0.36)';
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (bg.type === 'pattern') {
    ctx.fillStyle = bg.solidColor || '#0B0F1A';
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.save();
    ctx.globalAlpha = Math.max(0.03, Math.min(0.8, bg.patternOpacity || 0.16));
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#FFFFFF';
    const gap = Math.max(18, Math.round(44 * scale));
    if (bg.patternType === 'dots') {
      for (let py = gap; py < canvasH; py += gap) {
        for (let px = gap; px < canvasW; px += gap) {
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.2, 2.5 * scale), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (bg.patternType === 'grid') {
      ctx.lineWidth = Math.max(0.8, 1.4 * scale);
      for (let py = 0; py < canvasH; py += gap) {
        ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(canvasW, py); ctx.stroke();
      }
      for (let px = 0; px < canvasW; px += gap) {
        ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, canvasH); ctx.stroke();
      }
    } else {
      for (let i = 0; i < 650; i++) {
        const gx = ((i * 733) % 1000) / 1000 * canvasW;
        const gy = ((i * 1997) % 1000) / 1000 * canvasH;
        ctx.fillRect(gx, gy, Math.max(1, 2 * scale), Math.max(1, 2 * scale));
      }
    }
    ctx.restore();
  }

  // 2. VIDEO FRAME LAYER
  const vf = layout.videoFrame;
  const fRad = Math.round(design.frame.radius * scale);

  if (design.frame.shadow || design.frame.glow) {
    ctx.save();
    if (design.frame.glow) {
      ctx.shadowColor = 'rgba(124, 92, 255, 0.52)';
      ctx.shadowBlur = 46 * scale;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 36 * scale;
      ctx.shadowOffsetY = 12 * scale;
    }
    ctx.fillStyle = '#000000';
    drawRoundedRectPath(ctx, vf.x, vf.y, vf.w, vf.h, fRad);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  drawRoundedRectPath(ctx, vf.x, vf.y, vf.w, vf.h, fRad);
  ctx.clip();

  // Optional flip/rotate inside video frame
  ctx.translate(vf.x + vf.w / 2, vf.y + vf.h / 2);
  if (design.frame.flipH) ctx.scale(-1, 1);
  if (design.frame.rotate90) ctx.rotate((design.frame.rotate90 * Math.PI) / 180);
  ctx.translate(-(vf.x + vf.w / 2), -(vf.y + vf.h / 2));

  const filterStr = buildFilterString(design.enhance);
  if (filterStr !== 'none') {
    ctx.filter = filterStr;
  }

  if (hasLiveVideo && videoElement) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(vf.x, vf.y, vf.w, vf.h);
    drawCoverVideo(
      ctx,
      videoElement,
      vf.x,
      vf.y,
      vf.w,
      vf.h,
      design.frame.fit,
      design.frame.zoom,
      design.frame.panX,
      design.frame.panY
    );
  } else {
    drawDemoVideoSource(
      ctx,
      vf.x,
      vf.y,
      vf.w,
      vf.h,
      globalTimeSec,
      clip.index,
      project.clips.length,
      clip.metadata.selectedTitle || project.metadata.seriesTitle,
      avatarImg
    );
  }
  ctx.restore();

  if (design.frame.borderWidth > 0 && design.frame.shape !== 'full') {
    ctx.save();
    ctx.strokeStyle = design.frame.borderColor || 'rgba(255,255,255,0.2)';
    ctx.lineWidth = Math.max(1, design.frame.borderWidth * scale);
    drawRoundedRectPath(ctx, vf.x, vf.y, vf.w, vf.h, fRad);
    ctx.stroke();
    ctx.restore();
  }

  // 3. BRAND PROFILE LAYER (Set once, identical on every clip)
  const showProfile =
    profile &&
    profile.enabled &&
    clip.overrides.profileEnabled !== false &&
    (profile.showFor === 'all' || clipTimeSec <= profile.showFor);

  if (showProfile && profile && (layout.profilePicture || layout.profileText)) {
    ctx.save();
    let alpha = 1;
    let offsetY = 0;
    let popScale = 1;
    if (profile.animation === 'fade' && clipTimeSec < 0.6) alpha = clipTimeSec / 0.6;
    if (profile.animation === 'slide' && clipTimeSec < 0.5) offsetY = (1 - clipTimeSec / 0.5) * 28 * scale;
    if (profile.animation === 'pop' && clipTimeSec < 0.35) popScale = 0.85 + 0.15 * (clipTimeSec / 0.35);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(0, offsetY);

    if (layout.profilePicture) {
      const { cx, cy, r: baseR } = layout.profilePicture;
      const r = baseR * popScale;
      const ringT = Math.round(profile.picture.ringThickness * scale);

      if (profile.picture.shadow || profile.picture.glow) {
        ctx.save();
        ctx.shadowColor = profile.picture.glow ? profile.picture.ringColor : 'rgba(0,0,0,0.48)';
        ctx.shadowBlur = (profile.picture.glow ? 28 : 18) * scale;
        ctx.beginPath();
        ctx.arc(cx, cy, r + ringT, 0, Math.PI * 2);
        ctx.fillStyle = '#0B0F1A';
        ctx.fill();
        ctx.restore();
      }

      // Outer ring
      if (profile.picture.ringType !== 'none' && ringT > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, r + ringT, 0, Math.PI * 2);
        if (profile.picture.ringType === 'gradient') {
          const rg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
          rg.addColorStop(0, profile.picture.ringColor);
          rg.addColorStop(1, profile.picture.ringColor2 || '#3B82F6');
          ctx.fillStyle = rg;
        } else {
          ctx.fillStyle = profile.picture.ringColor;
        }
        ctx.fill();

        if (profile.picture.ringType === 'double') {
          ctx.strokeStyle = profile.picture.ringColor2 || '#FFFFFF';
          ctx.lineWidth = Math.max(1.5, ringT * 0.45);
          ctx.beginPath();
          ctx.arc(cx, cy, r + ringT * 1.6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (profile.picture.innerGap) {
        ctx.beginPath();
        ctx.arc(cx, cy, r + Math.max(1.5, 3 * scale), 0, Math.PI * 2);
        ctx.fillStyle = '#0B0F1A';
        ctx.fill();
      }

      // Circular avatar photo
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      if (avatarImg) {
        const ar = avatarImg.naturalWidth / avatarImg.naturalHeight;
        let dw = r * 2;
        let dh = r * 2;
        if (ar > 1) dw = dh * ar; else dh = dw / ar;
        ctx.drawImage(avatarImg, cx - dw / 2, cy - dh / 2, dw, dh);
      } else {
        ctx.fillStyle = '#312E81';
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.round(r * 0.78)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((profile.displayName || 'C').replace(/^@/, '').charAt(0).toUpperCase(), cx, cy);
      }
      ctx.restore();
    }

    if (layout.profileText) {
      const pt = layout.profileText;
      const rawName = profile.displayName || 'Creator';
      const displayName =
        profile.autoAt && !rawName.startsWith('@') ? `@${rawName}` : rawName;
      const fontSize = Math.round(profile.text.size * scale);
      ctx.font = `${profile.text.weight} ${fontSize}px ${profile.text.font}`;
      ctx.textAlign = pt.align;
      ctx.textBaseline = 'top';

      const textMetrics = ctx.measureText(displayName);
      const pillPadX = Math.round(24 * scale);
      const pillPadY = Math.round(8 * scale);

      if (profile.text.pillEnabled) {
        const pw = Math.min(pt.maxW, textMetrics.width + pillPadX * 2 + (profile.verifiedIcon ? fontSize : 0));
        const ph = fontSize * 1.32 + pillPadY * 2;
        const px = pt.align === 'center' ? pt.x - pw / 2 : pt.x - pillPadX * 0.5;
        ctx.save();
        ctx.globalAlpha *= profile.text.pillOpacity;
        ctx.fillStyle = profile.text.pillColor;
        drawRoundedRectPath(ctx, px, pt.y - pillPadY, pw, ph, profile.text.pillRadius * scale);
        ctx.fill();
        ctx.restore();
      }

      const nameColor = profile.text.autoContrast
        ? getAutoContrastColor(bg.solidColor || '#0B0F1A')
        : profile.text.color || '#FFFFFF';

      if (profile.text.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.68)';
        ctx.shadowBlur = 12 * scale;
        ctx.shadowOffsetY = 2 * scale;
      }
      if (profile.text.outline) {
        ctx.strokeStyle = profile.text.outlineColor || '#000000';
        ctx.lineWidth = Math.max(2, 4 * scale);
        ctx.strokeText(displayName, pt.x, pt.y, pt.maxW);
      }
      ctx.fillStyle = nameColor;
      ctx.fillText(displayName, pt.x, pt.y, pt.maxW);
      ctx.shadowBlur = 0;

      // Subtle generic check badge (never a platform trademark)
      if (profile.verifiedIcon) {
        const badgeR = Math.max(6, fontSize * 0.28);
        const bx =
          pt.align === 'center'
            ? pt.x + Math.min(pt.maxW / 2, textMetrics.width / 2) + badgeR + 8 * scale
            : pt.x + Math.min(pt.maxW, textMetrics.width) + badgeR + 8 * scale;
        const by = pt.y + fontSize * 0.52;
        ctx.fillStyle = '#3B82F6';
        ctx.beginPath();
        ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.5, badgeR * 0.28);
        ctx.beginPath();
        ctx.moveTo(bx - badgeR * 0.42, by);
        ctx.lineTo(bx - badgeR * 0.1, by + badgeR * 0.34);
        ctx.lineTo(bx + badgeR * 0.45, by - badgeR * 0.3);
        ctx.stroke();
      }

      if (profile.tagline) {
        const tagSize = Math.round(fontSize * 0.62);
        ctx.font = `500 ${tagSize}px ${profile.text.font}`;
        ctx.fillStyle = 'rgba(232,236,248,0.78)';
        const partSuffix = profile.showPartLine
          ? `  ·  ${formatPartLabel(project.split.labelTemplate, clip.index, project.clips.length, project.split.digits, project.split.startNumber)}`
          : '';
        ctx.fillText(`${profile.tagline}${partSuffix}`, pt.x, pt.y + fontSize * 1.28, pt.maxW);
      } else if (profile.showPartLine) {
        const tagSize = Math.round(fontSize * 0.6);
        ctx.font = `600 ${tagSize}px ${profile.text.font}`;
        ctx.fillStyle = 'rgba(232,236,248,0.82)';
        ctx.fillText(
          formatPartLabel(
            project.split.labelTemplate,
            clip.index,
            project.clips.length,
            project.split.digits,
            project.split.startNumber
          ),
          pt.x,
          pt.y + fontSize * 1.25,
          pt.maxW
        );
      }
    }
    ctx.restore();
  }

  // 4. PART BADGE OVERLAY
  if (
    layout.partBadge &&
    (design.overlays.partBadgeShowFor === 'all' || clipTimeSec <= design.overlays.partBadgeShowFor)
  ) {
    const b = layout.partBadge;
    const label = formatPartLabel(
      `${project.split.labelTemplate}/{N}`,
      clip.index,
      project.clips.length,
      project.split.digits,
      project.split.startNumber
    );
    ctx.save();
    ctx.fillStyle = design.overlays.partBadgeColor || '#7C5CFF';
    if (design.overlays.partBadgeStyle === 'pill') {
      drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, b.h / 2);
      ctx.fill();
    } else if (design.overlays.partBadgeStyle === 'ribbon') {
      drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, 6 * scale);
      ctx.fill();
    } else if (design.overlays.partBadgeStyle === 'sticker') {
      drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, 12 * scale);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, 4 * scale);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(11,15,26,0.55)';
      drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, 10 * scale);
      ctx.fill();
    }
    ctx.fillStyle = design.overlays.partBadgeTextColor || '#FFFFFF';
    ctx.font = `700 ${Math.round(24 * scale)}px "Plus Jakarta Sans", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 16 * scale);
    ctx.restore();
  }

  // 5. HOOK OVERLAY (optional, first X seconds)
  if (
    layout.hookBox &&
    clip.metadata.onScreenHook &&
    clipTimeSec <= design.overlays.hookDurationSec
  ) {
    const hb = layout.hookBox;
    ctx.save();
    const fadeOut =
      clipTimeSec > design.overlays.hookDurationSec - 0.35
        ? (design.overlays.hookDurationSec - clipTimeSec) / 0.35
        : 1;
    ctx.globalAlpha = Math.max(0, Math.min(1, fadeOut));
    ctx.fillStyle = 'rgba(11, 15, 26, 0.78)';
    drawRoundedRectPath(ctx, hb.x, hb.y, hb.w, hb.h * 0.76, 18 * scale);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.font = `800 ${Math.round(38 * scale)}px "Plus Jakarta Sans", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(clip.metadata.onScreenHook, hb.x + hb.w / 2, hb.y + hb.h * 0.38, hb.w - 36 * scale);
    ctx.restore();
  }

  // 6. CAPTIONS LAYER (Perfect Bengali conjunct shaping via browser HarfBuzz!)
  if (project.captions.burnIn && project.captions.source !== 'none') {
    const activeLine: CaptionLine | undefined = clip.captionLines.find(
      (l) => clipTimeSec >= l.start && clipTimeSec <= l.end
    );
    if (activeLine) {
      const style = project.captions.style;
      const isBn = hasBengaliScript(activeLine.text);
      const rawText = project.captions.bengaliDigits
        ? toDigits(activeLine.text, 'bengali')
        : activeLine.text;
      // Disable forced uppercase & tight letter spacing for Bengali (R6 / 7.8)
      const displayText = !isBn && style.uppercase ? rawText.toUpperCase() : rawText;

      const fontSize = Math.round(style.fontSize * scale);
      const lineH = Math.round(fontSize * (isBn ? Math.max(1.32, style.lineHeight) : style.lineHeight));
      ctx.save();
      ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
      ctx.textAlign = style.align;
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;

      const cb = layout.captionBox;
      const lines = wrapCaptionLines(ctx, displayText, cb.w - style.bgPaddingX * scale * 2).slice(
        0,
        style.maxLines || 2
      );
      const totalTextH = lines.length * lineH;
      const blockY = cb.y + (cb.h - totalTextH) / 2;

      // Background box behind captions if enabled
      if (style.bgEnabled && lines.length > 0) {
        const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
        const padX = style.bgPaddingX * scale;
        const padY = style.bgPaddingY * scale;
        const bx =
          style.align === 'left'
            ? cb.x
            : style.align === 'right'
            ? cb.x + cb.w - widest - padX * 2
            : cb.x + (cb.w - widest) / 2 - padX;
        ctx.save();
        ctx.globalAlpha = style.bgOpacity;
        ctx.fillStyle = style.bgColor;
        drawRoundedRectPath(
          ctx,
          bx,
          blockY - padY,
          widest + padX * 2,
          totalTextH + padY * 2 + (project.captions.dualLanguage && activeLine.translation ? lineH * 0.8 : 0),
          style.bgRadius * scale
        );
        ctx.fill();
        ctx.restore();
      }

      // Active word index for karaoke / marker / pop animations
      const lineDur = Math.max(0.1, activeLine.end - activeLine.start);
      const lineProg = Math.max(0, Math.min(1, (clipTimeSec - activeLine.start) / lineDur));
      const allWords = displayText.split(/\s+/).filter(Boolean);
      const activeWordIdx = Math.floor(lineProg * allWords.length);

      let globalWordCounter = 0;
      lines.forEach((lineStr, lIdx) => {
        const ly = blockY + lIdx * lineH;
        const lineWords = lineStr.split(/\s+/).filter(Boolean);
        const lineTotalW = ctx.measureText(lineStr).width;
        const startX =
          style.align === 'left'
            ? cb.x + (style.bgEnabled ? style.bgPaddingX * scale : 0)
            : style.align === 'right'
            ? cb.x + cb.w - lineTotalW
            : cb.x + (cb.w - lineTotalW) / 2;

        if (style.animation === 'typewriter') {
          const charsToShow = Math.max(1, Math.floor(lineStr.length * lineProg));
          const sub = lineStr.slice(0, charsToShow);
          ctx.textAlign = 'center';
          if (style.outlineWidth > 0) {
            ctx.strokeStyle = style.outlineColor;
            ctx.lineWidth = Math.max(1, style.outlineWidth * scale * 2);
            ctx.strokeText(sub, cb.x + cb.w / 2, ly);
          }
          ctx.fillStyle = style.textColor;
          ctx.fillText(sub, cb.x + cb.w / 2, ly);
        } else if (
          style.animation === 'karaoke' ||
          style.animation === 'marker' ||
          style.animation === 'two_tone' ||
          style.animation === 'pop'
        ) {
          ctx.textAlign = 'left';
          let wx = startX;
          const spaceW = ctx.measureText(' ').width;
          lineWords.forEach((wText, wi) => {
            const ww = ctx.measureText(wText).width;
            const isActive = globalWordCounter === activeWordIdx;
            const isPop = style.animation === 'pop' && isActive;
            ctx.save();
            if (style.animation === 'marker' && isActive) {
              ctx.fillStyle = style.highlightColor;
              drawRoundedRectPath(ctx, wx - 6 * scale, ly - 2 * scale, ww + 12 * scale, fontSize * 1.18, 8 * scale);
              ctx.fill();
            }
            if (isPop) {
              ctx.translate(wx + ww / 2, ly + fontSize / 2);
              ctx.scale(1.12, 1.12);
              ctx.translate(-(wx + ww / 2), -(ly + fontSize / 2));
            }
            if (style.shadow) {
              ctx.shadowColor = style.shadowColor || 'rgba(0,0,0,0.75)';
              ctx.shadowBlur = 10 * scale;
              ctx.shadowOffsetY = 3 * scale;
            }
            if (style.outlineWidth > 0) {
              ctx.strokeStyle = style.outlineColor;
              ctx.lineWidth = Math.max(1, style.outlineWidth * scale * 2);
              ctx.strokeText(wText, wx, ly);
            }
            if (style.animation === 'two_tone') {
              ctx.fillStyle = isActive
                ? style.highlightColor
                : wi % 2 === 0
                ? style.textColor
                : style.secondaryColor;
            } else if (style.animation === 'marker' && isActive) {
              ctx.fillStyle = '#0B0F1A';
            } else {
              ctx.fillStyle = isActive ? style.highlightColor : style.textColor;
            }
            ctx.fillText(wText, wx, ly);
            ctx.restore();
            wx += ww + spaceW;
            globalWordCounter++;
          });
        } else {
          ctx.textAlign = style.align;
          const ax =
            style.align === 'left'
              ? cb.x + (style.bgEnabled ? style.bgPaddingX * scale : 0)
              : style.align === 'right'
              ? cb.x + cb.w
              : cb.x + cb.w / 2;
          if (style.shadow) {
            ctx.shadowColor = style.shadowColor || 'rgba(0,0,0,0.75)';
            ctx.shadowBlur = 12 * scale;
            ctx.shadowOffsetY = 3 * scale;
          }
          if (style.outlineWidth > 0) {
            ctx.strokeStyle = style.outlineColor;
            ctx.lineWidth = Math.max(1, style.outlineWidth * scale * 2);
            ctx.strokeText(lineStr, ax, ly);
          }
          ctx.fillStyle = style.textColor;
          ctx.fillText(lineStr, ax, ly);
        }
      });

      // Dual-language second line
      if (project.captions.dualLanguage && activeLine.translation) {
        const subSize = Math.round(fontSize * 0.62);
        ctx.font = `500 ${subSize}px "Plus Jakarta Sans", "Inter", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(232, 236, 248, 0.88)';
        ctx.fillText(
          activeLine.translation,
          cb.x + cb.w / 2,
          blockY + totalTextH + 6 * scale,
          cb.w - 20 * scale
        );
      }

      ctx.restore();
    }
  }

  // 7. PROGRESS BAR
  if (layout.progressBar) {
    const pb = layout.progressBar;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
    ctx.fillStyle = design.overlays.progressBarColor || '#7C5CFF';
    ctx.fillRect(pb.x, pb.y, Math.round(pb.w * clipProgress), pb.h);
    ctx.restore();
  }

  // 8. WATERMARK
  if (layout.watermark && design.overlays.watermarkText) {
    const wm = layout.watermark;
    ctx.save();
    ctx.globalAlpha = design.overlays.watermarkOpacity;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(24 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = design.overlays.watermarkCorner.includes('right') ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    const tx = design.overlays.watermarkCorner.includes('right') ? wm.x + wm.w : wm.x;
    ctx.fillText(design.overlays.watermarkText, tx, wm.y + wm.h / 2);
    ctx.restore();
  }

  // 9. SAFE ZONES OVERLAY (preview only, never baked into export)
  if (showSafeZones) {
    const sz = layout.safeZone;
    ctx.save();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
    ctx.fillRect(0, 0, canvasW, sz.top);
    ctx.fillRect(0, canvasH - sz.bottom, canvasW, sz.bottom);
    ctx.fillRect(canvasW - sz.right, sz.top, sz.right, canvasH - sz.top - sz.bottom);
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
    ctx.setLineDash([8 * scale, 6 * scale]);
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.strokeRect(1, sz.top, canvasW - sz.right, canvasH - sz.top - sz.bottom);
    ctx.restore();
  }

  ctx.restore();
}

export function captureThumbnailDataUrl(
  project: Project,
  clip: Clip,
  profile: BrandProfile | null,
  platform: PlatformLimit,
  videoElement: HTMLVideoElement | null
): string {
  const c = document.createElement('canvas');
  const ratio = project.design.canvas.w / project.design.canvas.h;
  c.width = ratio >= 1 ? 480 : 270;
  c.height = Math.round(c.width / ratio);
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  renderCompositeFrame({
    ctx,
    canvasW: c.width,
    canvasH: c.height,
    project,
    clip,
    profile,
    platform,
    globalTimeSec: clip.start + Math.min(1.5, clip.duration * 0.2),
    videoElement,
    showSafeZones: false,
  });
  return c.toDataURL('image/jpeg', 0.86);
}

/**
 * Renders a real downloadable video clip via Canvas 2D + MediaRecorder.
 * Guarantees pixel-identical parity with the live preview and perfect Bengali conjuncts.
 */
export async function exportClipToBlob(params: {
  project: Project;
  clip: Clip;
  profile: BrandProfile | null;
  platform: PlatformLimit;
  onProgress: (pct: number) => void;
  signal: AbortSignal;
}): Promise<{ blob: Blob; ext: string; thumbnailDataUrl: string }> {
  const { project, clip, profile, platform, onProgress, signal } = params;

  const resHeightMap = { '480p': 480, '720p': 720, '1080p': 1080, '1440p': 1440, '4k': 2160 };
  const targetShort = resHeightMap[project.exportSettings.resolution] || 720;
  const srcRatio = project.design.canvas.w / project.design.canvas.h;
  // Cap browser real-time export width for smooth performance
  const w = srcRatio >= 1 ? Math.min(1280, Math.round(targetShort * srcRatio / 2) * 2) : Math.min(720, Math.round(targetShort / 2) * 2);
  const h = Math.round(w / srcRatio / 2) * 2;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const fps =
    project.exportSettings.fps === 'source'
      ? Math.max(24, Math.min(60, Math.round((project.source.fpsNum || 60) / (project.source.fpsDen || 1)) || 60))
      : Math.max(24, Math.min(60, Number(project.exportSettings.fps) || 60));

  let videoEl: HTMLVideoElement | null = null;
  if (!project.source.isDemo && project.source.objectUrl) {
    videoEl = document.createElement('video');
    videoEl.src = project.source.objectUrl;
    videoEl.muted = project.design.enhance.mute;
    videoEl.playsInline = true;
    videoEl.preload = 'auto';
    await new Promise<void>((resolve, reject) => {
      if (!videoEl) return resolve();
      const timer = setTimeout(() => {
        reject(new Error('Video load timed out. Please try a smaller clip or MP4 file.'));
      }, 10000);
      videoEl.onloadeddata = () => {
        clearTimeout(timer);
        resolve();
      };
      videoEl.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Could not decode source video for export.'));
      };
    });
    videoEl.currentTime = Math.max(0, clip.start);
    await new Promise<void>((res) => {
      if (!videoEl) return res();
      const timer = setTimeout(res, 5000);
      const onSeek = () => {
        clearTimeout(timer);
        videoEl?.removeEventListener('seeked', onSeek);
        res();
      };
      videoEl.addEventListener('seeked', onSeek);
    });
  }

  // Paint frame 0 before captureStream/MediaRecorder starts so encoders receive immediate pixels
  renderCompositeFrame({
    ctx,
    canvasW: w,
    canvasH: h,
    project,
    clip,
    profile,
    platform,
    globalTimeSec: clip.start,
    videoElement: videoEl,
    showSafeZones: false,
  });

  // Capture thumbnail directly from rendered frame 0 without running a second heavy render pass
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = srcRatio >= 1 ? 480 : 270;
  thumbCanvas.height = Math.round(thumbCanvas.width / srcRatio);
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumb = thumbCanvas.toDataURL('image/jpeg', 0.86);

  const stream = canvas.captureStream(fps);
  let hasAudio = false;
  if (videoEl) {
    try {
      const cap = (videoEl as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
      if (cap) {
        const audioTracks = cap.getAudioTracks();
        if (audioTracks.length > 0) {
          audioTracks.forEach((t) => stream.addTrack(t));
          hasAudio = true;
        }
      }
    } catch {
      // Proceed video-only if browser restricts captureStream audio
    }
  }

  // Match MIME type to whether stream actually contains an audio track.
  // Avoid VP8 first because software-only Chromium can emit 0-byte VP8 streams.
  const candidates = hasAudio
    ? [
        'video/webm;codecs=vp9,opus',
        'video/webm',
        'video/mp4',
        'video/webm;codecs=vp8,opus',
      ]
    : [
        'video/webm;codecs=vp9',
        'video/webm',
        'video/mp4',
        'video/webm;codecs=vp8',
      ];
  const mimeType =
    candidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  // Cap real-time recording duration in demo mode so exports complete briskly
  const renderDuration = project.source.isDemo ? Math.min(clip.duration, 2.5) : clip.duration;
  const minFrames = 6;

  return new Promise((resolve, reject) => {
    let rafId = 0;
    let settled = false;
    let frameCount = 0;
    const cleanup = () => {
      cancelAnimationFrame(rafId);
      if (videoEl) {
        videoEl.pause();
        videoEl.src = '';
      }
      stream.getTracks().forEach((t) => t.stop());
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      if (recorder.state !== 'inactive') recorder.stop();
      cleanup();
      reject(new Error('Export cancelled'));
    };
    signal.addEventListener('abort', onAbort, { once: true });

    recorder.onstop = () => {
      signal.removeEventListener('abort', onAbort);
      cleanup();
      if (settled) return;
      settled = true;
      const finalType = mimeType.split(';')[0] || 'video/webm';
      const blob = new Blob(chunks, { type: finalType });
      if (blob.size === 0) {
        reject(new Error('Recorded video was empty. Try a different browser or resolution.'));
        return;
      }
      const ext = finalType.includes('mp4') ? 'mp4' : 'webm';
      resolve({ blob, ext, thumbnailDataUrl: thumb });
    };
    recorder.onerror = () => {
      signal.removeEventListener('abort', onAbort);
      cleanup();
      if (settled) return;
      settled = true;
      reject(new Error('MediaRecorder failed on this clip.'));
    };

    recorder.start(200);
    // Start timer ONLY after recorder.start() so prep work never short-circuits recording
    const startWall = performance.now();
    if (videoEl) {
      videoEl.play().catch(() => {});
    }

    const tick = () => {
      if (signal.aborted || settled) return;
      const elapsed = (performance.now() - startWall) / 1000;
      const globalT = clip.start + (videoEl ? Math.max(0, videoEl.currentTime - clip.start) : Math.min(clip.duration, elapsed));
      renderCompositeFrame({
        ctx,
        canvasW: w,
        canvasH: h,
        project,
        clip,
        profile,
        platform,
        globalTimeSec: globalT,
        videoElement: videoEl,
        showSafeZones: false,
      });
      frameCount += 1;
      const pct = Math.min(99, Math.round((elapsed / Math.max(0.2, renderDuration)) * 100));
      onProgress(pct);
      if (elapsed >= renderDuration && frameCount >= minFrames) {
        onProgress(100);
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  });
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

export async function buildProjectZip(params: {
  project: Project;
  renderedClips: Map<number, { blob: Blob; ext: string; thumbnailDataUrl: string }>;
  postingStartIso: string;
  postingIntervalHours: number;
  onProgress?: (pct: number) => void;
}): Promise<Blob> {
  const { project, renderedClips, postingStartIso, postingIntervalHours, onProgress } = params;
  const zip = new JSZip();
  const rootName = project.name.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'ClipSplit_Project';
  const root = zip.folder(rootName)!;
  const clipsFolder = root.folder('clips')!;
  const capsFolder = root.folder('captions')!;
  const thumbsFolder = root.folder('thumbnails')!;
  const metaFolder = root.folder('metadata')!;
  const postTexts = metaFolder.folder('post_texts')!;

  const enabled = project.clips.filter((c) => c.enabled);
  const fileNameFn = (clip: Clip) => {
    const rendered = renderedClips.get(clip.index);
    return formatFileName(
      project.exportSettings.nameTemplate,
      project.name,
      clip.index,
      enabled.length,
      rendered?.ext ?? project.exportSettings.container,
      project.exportSettings.digits
    );
  };

  for (const clip of enabled) {
    const rendered = renderedClips.get(clip.index);
    const pad = String(clip.index).padStart(2, '0');
    if (rendered) {
      clipsFolder.file(fileNameFn(clip), rendered.blob);
      if (project.exportSettings.includeThumbnails && rendered.thumbnailDataUrl) {
        thumbsFolder.file(`part_${pad}.jpg`, dataUrlToUint8Array(rendered.thumbnailDataUrl));
      }
    }
    if (project.exportSettings.includeCaptions && clip.captionLines.length > 0) {
      capsFolder.file(`part_${pad}.srt`, serializeSrt(clip.captionLines, project.captions.bengaliDigits ? 'bengali' : 'latin'));
      capsFolder.file(`part_${pad}.vtt`, serializeVtt(clip.captionLines, project.captions.bengaliDigits ? 'bengali' : 'latin'));
    }
    if (project.exportSettings.includeMetadata) {
      postTexts.file(`part_${pad}.txt`, buildPostReadyText(clip, enabled.length, project.metadata));
    }
  }

  if (project.exportSettings.includeMetadata) {
    metaFolder.file('metadata.csv', buildMetadataCsv(enabled, project.name, project.metadata, fileNameFn));
    metaFolder.file('metadata.md', buildMetadataMarkdown(enabled, project.name, project.metadata));
    metaFolder.file(
      'metadata.json',
      JSON.stringify(
        {
          project: project.name,
          seriesTitle: project.metadata.seriesTitle,
          platform: project.metadata.activePlatform,
          clips: enabled.map((c) => ({
            index: c.index,
            fileName: fileNameFn(c),
            start: c.start,
            end: c.end,
            duration: c.duration,
            metadata: c.metadata,
          })),
        },
        null,
        2
      )
    );
  }

  const plan = buildPostingPlan(enabled, project.metadata, postingStartIso, postingIntervalHours);
  root.file('posting_plan.csv', serializePostingPlanCsv(plan));
  root.file('posting_plan.ics', serializePostingPlanIcs(plan, project.name));
  root.file(
    'README.txt',
    [
      `${project.name} — Exported by ClipSplit Pro`,
      `Clips: ${enabled.length} sequential parts`,
      `Ratio: ${project.design.canvas.ratio} (${project.design.canvas.w}x${project.design.canvas.h})`,
      '',
      'Folders:',
      '- clips/        Sequential rendered video clips',
      '- captions/     Re-based SRT and VTT sidecar subtitles',
      '- thumbnails/   JPG preview frames per clip',
      '- metadata/     CSV, JSON, Markdown, and per-clip post text files',
      '- posting_plan  CSV and ICS calendar schedule',
    ].join('\n')
  );

  return zip.generateAsync(
    { type: 'blob', streamFiles: true },
    (metadata) => {
      if (onProgress) onProgress(Math.round(metadata.percent));
    }
  );
}

interface ClipSplitAndroidBridge {
  saveBase64File?: (base64Data: string, filename: string, mimeType: string) => void;
  beginDownload?: (filename: string, mimeType: string) => string;
  writeDownloadChunk?: (token: string, base64Chunk: string) => boolean;
  finishDownload?: (token: string) => boolean;
  abortDownload?: (token: string) => void;
  setKeepScreenOn?: (keepOn: boolean) => void;
  vibrateTick?: () => void;
}

declare global {
  interface Window {
    ClipSplitAndroid?: ClipSplitAndroidBridge;
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const step = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export async function triggerDownloadBlob(blob: Blob, filename: string): Promise<void> {
  const bridge = typeof window !== 'undefined' ? window.ClipSplitAndroid : undefined;

  // Streaming chunked save for Android APK — prevents OOM hangs & Binder crashes on large videos/ZIPs
  if (bridge?.beginDownload && bridge.writeDownloadChunk && bridge.finishDownload) {
    const token = bridge.beginDownload(filename, blob.type || 'application/octet-stream');
    if (token) {
      const CHUNK_SIZE = 256 * 1024; // 256 KB per chunk keeps mobile memory ultra-low
      try {
        for (let offset = 0; offset < blob.size; offset += CHUNK_SIZE) {
          const slice = blob.slice(offset, offset + CHUNK_SIZE);
          const buf = await slice.arrayBuffer();
          const ok = bridge.writeDownloadChunk(token, arrayBufferToBase64(buf));
          if (!ok) {
            bridge.abortDownload?.(token);
            throw new Error('Could not write download chunk.');
          }
          // Yield to keep mobile UI silky responsive while writing
          await new Promise((r) => setTimeout(r, 0));
        }
        bridge.finishDownload(token);
        return;
      } catch (err) {
        bridge.abortDownload?.(token);
        console.error('Android chunked download error:', err);
        throw err;
      }
    }
  }

  // Fallback for older APK builds
  if (bridge?.saveBase64File) {
    await new Promise<void>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const base64 = result.includes(',') ? result.split(',')[1] : '';
        if (base64) {
          bridge.saveBase64File?.(base64, filename, blob.type || 'application/octet-stream');
        }
        resolve();
      };
      reader.onerror = () => resolve();
      reader.readAsDataURL(blob);
    });
    return;
  }

  // Standard web browser download (mobile & desktop safe)
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 6000);
}
