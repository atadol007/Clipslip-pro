export type AppView =
  | 'home'
  | 'editor'
  | 'brand-kit'
  | 'templates'
  | 'history'
  | 'settings'
  | 'help';

export type EditorStep = 1 | 2 | 3 | 4 | 5 | 6;
export type ProcessingMode = 'local' | 'cloud';
export type UILanguage = 'en' | 'bn';
export type DigitStyle = 'latin' | 'bengali';

export type PlatformId =
  | 'youtube_shorts'
  | 'instagram_reels'
  | 'tiktok'
  | 'facebook_reels'
  | 'facebook_post'
  | 'x'
  | 'linkedin'
  | 'pinterest'
  | 'snapchat_spotlight';

export interface PlatformLimit {
  id: PlatformId;
  name: string;
  shortName: string;
  titleMaxChars: number;
  descriptionMaxChars: number;
  hashtagsRecommended: number;
  hashtagsMax: number;
  youtubeTagsMaxChars?: number;
  maxDurationSec: number;
  safeZone: { topPct: number; bottomPct: number; rightPct: number };
  recommendedRatio: CanvasRatio;
  note: string;
}

export type CanvasRatio = '9:16' | '1:1' | '4:5' | '16:9' | '4:3' | '3:4' | '21:9' | 'custom';
export type FrameShape = 'full' | 'source' | '16:9' | '1:1' | '4:5' | '4:3' | '3:4' | '9:16' | '21:9' | 'custom';
export type FrameFit = 'cover' | 'contain' | 'stretch';
export type BackgroundType = 'solid' | 'gradient' | 'blur' | 'image' | 'pattern' | 'auto_profile';

export interface SourceVideo {
  id: string;
  fileName: string;
  sizeBytes: number;
  durationSec: number;
  fpsNum: number;
  fpsDen: number;
  isVfr: boolean;
  width: number;
  height: number;
  rotation: number;
  videoCodec: string;
  audioCodec: string;
  audioChannels: number;
  audioSampleRate: number;
  hasAudio: boolean;
  isHdr: boolean;
  bitrateKbps: number;
  hash: string;
  isDemo: boolean;
  objectUrl?: string;
}

export interface SplitSettings {
  mode: 'equal' | 'custom';
  partsCount: number;
  secondsPerPart: number;
  customDurations: number[];
  startOffset: number;
  endLimit: number | null;
  overlap: number;
  lastPartPolicy: 'keep' | 'merge' | 'drop';
  smartBoundaries: boolean;
  startNumber: number;
  labelTemplate: string;
  digits: DigitStyle;
}

export interface CaptionWord {
  t: string;
  start: number;
  end: number;
  conf: number;
}

export interface CaptionLine {
  id: string;
  start: number;
  end: number;
  text: string;
  translation?: string;
  words: CaptionWord[];
  speaker?: string;
}

export interface TitleVariant {
  text: string;
  style: string;
  charCount: number;
  platformFit: boolean;
  hookStrength: number; // model estimate 1-5
}

export interface ClipHashtags {
  series: string[];
  brand: string[];
  niche: string[];
  broad: string[];
  locale: string[];
  partSpecific: string[];
}

export interface ClipMetadataHistoryItem {
  field: string;
  value: string;
  timestamp: number;
}

export interface ClipMetadata {
  status: 'empty' | 'generating' | 'ready' | 'edited';
  titles: TitleVariant[];
  selectedTitleIndex: number;
  selectedTitle: string;
  onScreenHook: string;
  description: string;
  cta: string;
  hashtags: ClipHashtags;
  finalHashtags: string[];
  seoKeywords: string[];
  youtubeTags: string[];
  thumbnailText: string;
  nextPartTeaser: string;
  pinnedComment: string;
  altText: string;
  userContextHint: string;
  flags: {
    lowSpeech: boolean;
    possiblySensitive: boolean;
    namesToVerify: string[];
  };
  locked: boolean;
  history: ClipMetadataHistoryItem[];
}

export interface ProfilePosition {
  preset: 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br' | 'custom';
  xPct: number;
  yPct: number;
}

export interface BrandProfile {
  id: string;
  name: string;
  photoUrl: string;
  photoOriginalWidth: number;
  displayName: string;
  tagline: string;
  autoAt: boolean;
  verifiedIcon: boolean;
  picture: {
    diameter: number; // at 1080 width
    ringType: 'none' | 'solid' | 'gradient' | 'double';
    ringColor: string;
    ringColor2: string;
    ringThickness: number;
    innerGap: boolean;
    shadow: boolean;
    glow: boolean;
  };
  text: {
    font: string;
    size: number;
    weight: number;
    color: string;
    autoContrast: boolean;
    outline: boolean;
    outlineColor: string;
    shadow: boolean;
    letterSpacing: number;
    pillEnabled: boolean;
    pillColor: string;
    pillOpacity: number;
    pillRadius: number;
  };
  layout: 'above' | 'left' | 'pictureOnly' | 'nameOnly';
  gap: number;
  positions: {
    '9:16': ProfilePosition;
    '1:1': ProfilePosition;
    '16:9': ProfilePosition;
    other: ProfilePosition;
  };
  showFor: 'all' | number;
  animation: 'none' | 'fade' | 'slide' | 'pop';
  showPartLine: boolean;
  enabled: boolean;
}

export interface DesignSettings {
  canvas: {
    ratio: CanvasRatio;
    w: number;
    h: number;
  };
  frame: {
    shape: FrameShape;
    customW: number;
    customH: number;
    fit: FrameFit;
    widthPct: number;
    anchorY: number; // 0 top, 0.5 center, 1 bottom
    offsetX: number;
    offsetY: number;
    zoom: number;
    panX: number;
    panY: number;
    radius: number;
    borderWidth: number;
    borderColor: string;
    shadow: boolean;
    glow: boolean;
    flipH: boolean;
    rotate90: number; // 0, 90, 180, 270
  };
  background: {
    type: BackgroundType;
    solidColor: string;
    gradientMode: 'linear' | 'radial';
    gradientAngle: number;
    gradientStops: string[];
    gradientAnimated: boolean;
    blurAmount: number;
    blurDim: number; // -50..50
    blurSaturation: number; // 0..200
    blurScale: number; // 100..140
    imageUrl: string;
    imageFit: 'cover' | 'contain';
    imageBlur: number;
    imageDim: number;
    patternType: 'dots' | 'grid' | 'grain';
    patternOpacity: number;
    recentColors: string[];
  };
  overlays: {
    partBadgeEnabled: boolean;
    partBadgeStyle: 'pill' | 'ribbon' | 'minimal' | 'sticker';
    partBadgePosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    partBadgeColor: string;
    partBadgeTextColor: string;
    partBadgeShowFor: 'all' | number;
    progressBarEnabled: boolean;
    progressBarPosition: 'top' | 'bottom';
    progressBarThickness: number;
    progressBarColor: string;
    hookOverlayEnabled: boolean;
    hookDurationSec: number;
    watermarkEnabled: boolean;
    watermarkText: string;
    watermarkOpacity: number;
    watermarkCorner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    introEnabled: boolean;
    introDurationSec: number;
    introText: string;
    recapCardEnabled: boolean;
    recapDurationSec: number;
    endCardEnabled: boolean;
    endCardDurationSec: number;
    endCardText: string;
  };
  enhance: {
    look: 'natural' | 'vivid' | 'cinematic' | 'bw' | 'warm' | 'cool';
    brightness: number;
    contrast: number;
    saturation: number;
    temperature: number;
    speed: number;
    audioNormalize: boolean;
    audioLufs: number;
    noiseReduction: boolean;
    voiceClarity: boolean;
    mute: boolean;
  };
  layoutMode: 'auto' | 'free';
  templateId: string;
  safeZones: boolean;
}

export interface CaptionStyle {
  fontFamily: string;
  fontSize: number; // base px at 1080 width
  fontWeight: number;
  textColor: string;
  highlightColor: string;
  secondaryColor: string;
  outlineColor: string;
  outlineWidth: number;
  shadow: boolean;
  shadowColor: string;
  bgEnabled: boolean;
  bgColor: string;
  bgOpacity: number;
  bgRadius: number;
  bgPaddingX: number;
  bgPaddingY: number;
  letterSpacing: number;
  lineHeight: number;
  uppercase: boolean;
  align: 'left' | 'center' | 'right';
  animation: 'none' | 'fade' | 'pop' | 'slide' | 'bounce' | 'typewriter' | 'karaoke' | 'marker' | 'two_tone';
  position: 'top' | 'middle' | 'bottom' | 'custom';
  customYPct: number;
  marginX: number;
  maxLines: number;
  keywordEmphasis: string[];
  emojiAuto: boolean;
}

export interface CaptionSettings {
  source: 'generated' | 'uploaded' | 'none';
  language: string;
  detectedLanguage?: string;
  detectedConfidence?: number;
  stylePresetId: string;
  style: CaptionStyle;
  burnIn: boolean;
  sidecar: boolean;
  wordsPerBlock: number;
  maxLines: number;
  dualLanguage: boolean;
  targetTranslateLang: string;
  bengaliDigits: boolean;
  profanityMask: string[];
  fillerFilter: boolean;
}

export interface MetadataSettings {
  seriesTitle: string;
  seriesTitleOptions: string[];
  seriesSummary: string;
  seriesDescription: string;
  seriesHashtags: string[];
  nicheKeywords: string[];
  platforms: PlatformId[];
  activePlatform: PlatformId;
  outputLanguage: 'bn' | 'en' | 'bilingual' | 'banglish' | 'hi' | 'ur' | 'ar' | 'auto';
  tone:
    | 'curious'
    | 'emotional'
    | 'educational'
    | 'motivational'
    | 'funny'
    | 'dramatic'
    | 'news'
    | 'professional'
    | 'spiritual'
    | 'storytelling';
  audience: 'general' | 'students' | 'professionals' | 'youth' | 'parents' | 'custom';
  customAudience: string;
  titleStyle: 'curiosity' | 'howto' | 'question' | 'listicle' | 'quote' | 'bold' | 'story' | 'plain';
  partLabel: {
    template: string;
    position: 'prefix' | 'suffix' | 'none';
    separator: ' | ' | ' - ' | ': ';
    digits: DigitStyle;
  };
  titleLength: 'short' | 'medium' | 'max';
  emojiMode: 'none' | 'one' | 'auto';
  descriptionLength: 'none' | 'short' | 'medium' | 'long';
  ctaTemplate: string;
  credits: string;
  hashtags: {
    count: number;
    mixSeries: number;
    mixNiche: number;
    mixBroad: number;
    mixLocale: number;
    caseStyle: 'camel' | 'lower';
    bengaliScript: boolean;
    alwaysInclude: string[];
    neverInclude: string[];
  };
  brandVoice: string;
  safeMode: boolean;
  creativity: number; // 0-1
  variants: number;
}

export interface ExportSettings {
  presetId: string;
  resolution: '480p' | '720p' | '1080p' | '1440p' | '4k';
  fps: 'source' | '24' | '30' | '60';
  container: 'mp4' | 'webm' | 'mov';
  quality: 'fast' | 'balanced' | 'high';
  crf: number;
  audioNormalize: boolean;
  nameTemplate: string;
  digits: DigitStyle;
  includeThumbnails: boolean;
  includeCaptions: boolean;
  includeMetadata: boolean;
  embedMp4Tags: boolean;
  concurrency: number;
}

export interface Clip {
  id: string;
  index: number; // 1-based sequential
  start: number;
  end: number;
  duration: number;
  enabled: boolean;
  flaggedShort: boolean;
  shiftedBySmartBoundary?: number;
  extraSeconds: number;
  overrides: {
    design?: Partial<DesignSettings>;
    profileEnabled?: boolean;
  };
  captionLines: CaptionLine[];
  metadata: ClipMetadata;
  status: 'pending' | 'rendering' | 'done' | 'error';
  progress: number;
  error?: string;
  outputUrl?: string;
  outputSizeBytes?: number;
  thumbnailDataUrl?: string;
}

export interface DesignTemplate {
  id: string;
  name: string;
  description: string;
  design: Partial<DesignSettings>;
  captionPresetId?: string;
  isBuiltIn: boolean;
}

export interface ProjectVersion {
  id: string;
  label: string;
  timestamp: number;
  snapshotJson: string;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  schemaVersion: number;
  mode: ProcessingMode;
  rightsConfirmed: boolean;
  source: SourceVideo;
  split: SplitSettings;
  design: DesignSettings;
  captions: CaptionSettings;
  metadata: MetadataSettings;
  clips: Clip[];
  exportSettings: ExportSettings;
  brandProfileId: string;
  allCaptions: CaptionLine[];
  versions: ProjectVersion[];
}

export interface PostingPlanItem {
  partIndex: number;
  partLabel: string;
  title: string;
  scheduledIso: string;
  scheduledDisplay: string;
  platform: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ComputedLayout {
  canvas: { w: number; h: number };
  safeZone: { top: number; bottom: number; right: number; left: number };
  videoFrame: Rect;
  profileBlock: Rect | null;
  profilePicture: { cx: number; cy: number; r: number } | null;
  profileText: { x: number; y: number; maxW: number; align: 'center' | 'left' } | null;
  captionBox: Rect;
  partBadge: Rect | null;
  hookBox: Rect | null;
  progressBar: Rect | null;
  watermark: Rect | null;
}

export interface RenderSpec {
  canvas: { w: number; h: number; fps: number };
  video: {
    start: number;
    end: number;
    frame: DesignSettings['frame'];
  };
  background: DesignSettings['background'];
  layout: ComputedLayout;
  profile: BrandProfile | null;
  captions: {
    style: CaptionStyle;
    lines: CaptionLine[];
  };
  overlays: DesignSettings['overlays'];
  enhance: DesignSettings['enhance'];
  output: {
    container: ExportSettings['container'];
    crf: number;
    quality: ExportSettings['quality'];
  };
}

export interface PreExportIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  fixLabel?: string;
  fixAction?: string;
  clipIndex?: number;
}

export interface DownloadHistoryEntry {
  id: string;
  projectId: string;
  projectName: string;
  timestamp: number;
  clipCount: number;
  totalSizeBytes: number;
  format: string;
  resolution: string;
}
