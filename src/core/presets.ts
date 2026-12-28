import type { CaptionStyle, DesignTemplate } from './types';

export interface FontOption {
  id: string;
  label: string;
  family: string;
  bengali: boolean;
}

export const OFL_FONTS: FontOption[] = [
  { id: 'plus_jakarta', label: 'Plus Jakarta Sans', family: '"Plus Jakarta Sans", "Inter", sans-serif', bengali: false },
  { id: 'inter', label: 'Inter', family: '"Inter", "Plus Jakarta Sans", sans-serif', bengali: false },
  { id: 'dm_sans', label: 'DM Sans', family: '"DM Sans", "Plus Jakarta Sans", sans-serif', bengali: false },
  { id: 'sora', label: 'Sora', family: '"Sora", "Plus Jakarta Sans", sans-serif', bengali: false },
  { id: 'manrope', label: 'Manrope', family: '"Manrope", "Plus Jakarta Sans", sans-serif', bengali: false },
  { id: 'oswald', label: 'Oswald Condensed', family: '"Oswald", "Plus Jakarta Sans", sans-serif', bengali: false },
  { id: 'playfair', label: 'Playfair Display', family: '"Playfair Display", Georgia, serif', bengali: false },
];

export const COLOR_SWATCHES: string[] = [
  '#0B0F1A', '#111827', '#1E293B', '#334155', '#475569', '#0F172A', '#18181B', '#27272A',
  '#FFFFFF', '#F8FAFC', '#E2E8F0', '#CBD5E1', '#F5EFE6', '#EAE4F2', '#DCEAF7', '#E2F2E8',
  '#7C5CFF', '#6366F1', '#3B82F6', '#0EA5E9', '#14B8A6', '#22C55E', '#84CC16', '#EAB308',
  '#F59E0B', '#F97316', '#EF4444', '#EC4899', '#A855F7', '#4C1D95', '#064E3B', '#7F1D1D',
];

export const GRADIENT_PRESETS: Array<{ id: string; name: string; angle: number; stops: string[] }> = [
  { id: 'midnight', name: 'Midnight Indigo', angle: 135, stops: ['#0F172A', '#1E1B4B', '#312E81'] },
  { id: 'studio_blue', name: 'Studio Slate', angle: 145, stops: ['#0B0F1A', '#172554'] },
  { id: 'aurora', name: 'Quiet Aurora', angle: 135, stops: ['#0F172A', '#134E4A', '#1E3A8A'] },
  { id: 'dusk', name: 'Twilight Dusk', angle: 160, stops: ['#1E1B4B', '#581C87', '#9A3412'] },
  { id: 'obsidian', name: 'Obsidian', angle: 180, stops: ['#09090B', '#18181B', '#27272A'] },
  { id: 'ocean', name: 'Deep Ocean', angle: 135, stops: ['#082F49', '#0C4A6E', '#0F766E'] },
  { id: 'crimson', name: 'Velvet Crimson', angle: 135, stops: ['#1F1118', '#7F1D1D', '#450A0A'] },
  { id: 'forest', name: 'Pine Forest', angle: 135, stops: ['#052E16', '#064E3B', '#115E59'] },
  { id: 'sunset', name: 'Warm Sunset', angle: 135, stops: ['#431407', '#9A3412', '#C2410C'] },
  { id: 'royal', name: 'Royal Violet', angle: 135, stops: ['#2E1065', '#4C1D95', '#3B82F6'] },
  { id: 'graphite', name: 'Graphite', angle: 120, stops: ['#111827', '#374151', '#1F2937'] },
  { id: 'plum', name: 'Soft Plum', angle: 135, stops: ['#1E1028', '#5B21B6', '#BE185D'] },
  { id: 'coffee', name: 'Espresso', angle: 135, stops: ['#1C1917', '#44403C', '#292524'] },
  { id: 'teal_gold', name: 'Teal Horizon', angle: 135, stops: ['#042F2E', '#115E59', '#92400E'] },
  { id: 'paper', name: 'Light Paper', angle: 180, stops: ['#F8FAFC', '#E2E8F0'] },
  { id: 'mist', name: 'Soft Mist', angle: 135, stops: ['#EEF2FF', '#E0F2FE', '#F1F5F9'] },
];

export const BUILTIN_BACKGROUNDS = [
  { id: 'studio_slate', name: 'Studio Slate', url: '/src/assets/images/bg_studio_slate_1798428717427.jpg' },
  { id: 'warm_dusk', name: 'Twilight Dusk', url: '/src/assets/images/bg_warm_dusk_1798428715773.jpg' },
  { id: 'grad_indigo', name: 'Deep Indigo', gradient: 'linear-gradient(135deg,#0B0F1A 0%,#1E1B4B 55%,#312E81 100%)' },
  { id: 'grad_emerald', name: 'Emerald Calm', gradient: 'linear-gradient(145deg,#052E16 0%,#064E3B 50%,#0F172A 100%)' },
  { id: 'grad_sunset', name: 'Amber Dusk', gradient: 'linear-gradient(160deg,#1E1B4B 0%,#7C2D12 65%,#431407 100%)' },
  { id: 'grad_ocean', name: 'Midnight Sea', gradient: 'linear-gradient(135deg,#082F49 0%,#0C4A6E 50%,#111827 100%)' },
];

const BASE_CAPTION: CaptionStyle = {
  fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
  fontSize: 56,
  fontWeight: 700,
  textColor: '#FFFFFF',
  highlightColor: '#FACC15',
  secondaryColor: '#38BDF8',
  outlineColor: '#000000',
  outlineWidth: 6,
  shadow: true,
  shadowColor: 'rgba(0,0,0,0.75)',
  bgEnabled: false,
  bgColor: '#000000',
  bgOpacity: 0.65,
  bgRadius: 16,
  bgPaddingX: 24,
  bgPaddingY: 12,
  letterSpacing: 0,
  lineHeight: 1.32,
  uppercase: false,
  align: 'center',
  animation: 'none',
  position: 'bottom',
  customYPct: 76,
  marginX: 60,
  maxLines: 2,
  keywordEmphasis: [],
  emojiAuto: false,
};

export interface CaptionStylePreset {
  id: string;
  name: string;
  category: 'clean' | 'dynamic' | 'editorial';
  style: CaptionStyle;
  previewBg: string;
}

export const CAPTION_STYLE_PRESETS: CaptionStylePreset[] = [
  { id: 'studio_classic', name: 'Studio Classic', category: 'clean', previewBg: '#1E293B', style: { ...BASE_CAPTION, fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', outlineWidth: 7, lineHeight: 1.34, highlightColor: '#FDE047', animation: 'karaoke' } },
  { id: 'classic_outline', name: 'Classic Outline', category: 'clean', previewBg: '#0F172A', style: { ...BASE_CAPTION, fontFamily: '"Inter", "Plus Jakarta Sans", sans-serif', outlineWidth: 8, shadow: true } },
  { id: 'boxed_pro', name: 'Boxed Pro', category: 'clean', previewBg: '#1E1B4B', style: { ...BASE_CAPTION, bgEnabled: true, bgColor: '#0B0F1A', bgOpacity: 0.82, bgRadius: 18, outlineWidth: 0, shadow: false } },
  { id: 'karaoke_glow', name: 'Karaoke Glow', category: 'dynamic', previewBg: '#0C4A6E', style: { ...BASE_CAPTION, highlightColor: '#38BDF8', animation: 'karaoke', outlineWidth: 5 } },
  { id: 'pop_words', name: 'Pop Words', category: 'dynamic', previewBg: '#312E81', style: { ...BASE_CAPTION, fontSize: 62, highlightColor: '#A78BFA', animation: 'pop', outlineWidth: 8 } },
  { id: 'bold_upper', name: 'Bold Uppercase', category: 'dynamic', previewBg: '#18181B', style: { ...BASE_CAPTION, fontFamily: '"Oswald", "Plus Jakarta Sans", sans-serif', uppercase: true, highlightColor: '#FACC15', outlineWidth: 9, fontSize: 62, animation: 'karaoke' } },
  { id: 'minimal_clean', name: 'Minimal Clean', category: 'clean', previewBg: '#334155', style: { ...BASE_CAPTION, fontWeight: 500, fontSize: 48, outlineWidth: 0, shadow: true } },
  { id: 'neon_accent', name: 'Electric Glow', category: 'dynamic', previewBg: '#09090B', style: { ...BASE_CAPTION, textColor: '#E0F2FE', highlightColor: '#22D3EE', outlineColor: '#0E7490', outlineWidth: 4, shadowColor: 'rgba(34,211,238,0.6)', animation: 'karaoke' } },
  { id: 'gradient_fire', name: 'Warm Fire', category: 'dynamic', previewBg: '#450A0A', style: { ...BASE_CAPTION, textColor: '#FEF3C7', highlightColor: '#FB923C', outlineColor: '#450A0A', outlineWidth: 7, animation: 'pop' } },
  { id: 'typewriter', name: 'Typewriter', category: 'editorial', previewBg: '#1C1917', style: { ...BASE_CAPTION, bgEnabled: true, bgColor: '#1C1917', bgOpacity: 0.78, outlineWidth: 0, animation: 'typewriter', fontSize: 48 } },
  { id: 'marker_highlight', name: 'Marker Highlight', category: 'dynamic', previewBg: '#0F172A', style: { ...BASE_CAPTION, highlightColor: '#FACC15', outlineWidth: 4, animation: 'marker' } },
  { id: 'cinematic_serif', name: 'Cinematic Serif', category: 'editorial', previewBg: '#111827', style: { ...BASE_CAPTION, fontFamily: '"Playfair Display", Georgia, serif', fontWeight: 600, fontSize: 52, outlineWidth: 0, shadow: true, animation: 'fade' } },
  { id: 'comic_sticker', name: 'Sticker Pop', category: 'dynamic', previewBg: '#1E3A8A', style: { ...BASE_CAPTION, fontFamily: '"Sora", "Plus Jakarta Sans", sans-serif', textColor: '#0F172A', outlineColor: '#FFFFFF', outlineWidth: 10, highlightColor: '#7C5CFF', animation: 'bounce' } },
  { id: 'story_pill', name: 'Story Pill', category: 'clean', previewBg: '#2E1065', style: { ...BASE_CAPTION, bgEnabled: true, bgColor: '#5B21B6', bgOpacity: 0.9, bgRadius: 40, bgPaddingX: 30, outlineWidth: 0, shadow: true } },
  { id: 'short_classic', name: 'Short Classic', category: 'clean', previewBg: '#0F172A', style: { ...BASE_CAPTION, fontSize: 58, outlineWidth: 9, highlightColor: '#FFFFFF' } },
  { id: 'video_bar', name: 'Bottom Bar', category: 'clean', previewBg: '#1F2937', style: { ...BASE_CAPTION, bgEnabled: true, bgColor: '#000000', bgOpacity: 0.85, bgRadius: 8, outlineWidth: 0, fontSize: 48 } },
  { id: 'two_tone', name: 'Two-Tone', category: 'dynamic', previewBg: '#064E3B', style: { ...BASE_CAPTION, textColor: '#FFFFFF', secondaryColor: '#6EE7B7', highlightColor: '#FDE047', animation: 'two_tone', outlineWidth: 6 } },
  { id: 'emoji_pop', name: 'Bold Accent', category: 'dynamic', previewBg: '#3B0764', style: { ...BASE_CAPTION, fontFamily: '"DM Sans", "Plus Jakarta Sans", sans-serif', highlightColor: '#F472B6', animation: 'pop', outlineWidth: 7 } },
  { id: 'lower_third', name: 'Lower Third', category: 'editorial', previewBg: '#0F172A', style: { ...BASE_CAPTION, align: 'left', bgEnabled: true, bgColor: '#111827', bgOpacity: 0.88, bgRadius: 10, outlineWidth: 0, fontSize: 46 } },
  { id: 'subtitle_bar', name: 'Clean Subtitle', category: 'editorial', previewBg: '#172554', style: { ...BASE_CAPTION, fontFamily: '"Manrope", "Plus Jakarta Sans", sans-serif', bgEnabled: true, bgColor: '#0B0F1A', bgOpacity: 0.72, outlineWidth: 0, fontSize: 48, lineHeight: 1.38 } },
];

export const LAYOUT_TEMPLATES: DesignTemplate[] = [
  {
    id: 'podcast_stack',
    name: 'Podcast Stack',
    description: '9:16 canvas with 16:9 video window, blurred backdrop, profile above, captions below.',
    isBuiltIn: true,
    captionPresetId: 'studio_classic',
    design: {
      canvas: { ratio: '9:16', w: 1080, h: 1920 },
      frame: { shape: '16:9', customW: 16, customH: 9, fit: 'cover', widthPct: 96, anchorY: 0.44, offsetX: 0, offsetY: 0, zoom: 1, panX: 0, panY: 0, radius: 28, borderWidth: 2, borderColor: 'rgba(255,255,255,0.18)', shadow: true, glow: false, flipH: false, rotate90: 0 },
      background: { type: 'blur', solidColor: '#0B0F1A', gradientMode: 'linear', gradientAngle: 135, gradientStops: ['#0F172A', '#1E1B4B'], gradientAnimated: false, blurAmount: 42, blurDim: -22, blurSaturation: 115, blurScale: 120, imageUrl: '/src/assets/images/bg_studio_slate_1798428717427.jpg', imageFit: 'cover', imageBlur: 0, imageDim: -10, patternType: 'dots', patternOpacity: 0.14, recentColors: ['#0B0F1A', '#7C5CFF', '#3B82F6', '#FACC15'] },
      layoutMode: 'auto',
    },
  },
  {
    id: 'full_bleed',
    name: 'Full Bleed',
    description: 'Video fills the entire vertical frame with clean lower-third captions.',
    isBuiltIn: true,
    captionPresetId: 'bold_upper',
    design: {
      canvas: { ratio: '9:16', w: 1080, h: 1920 },
      frame: { shape: 'full', customW: 9, customH: 16, fit: 'cover', widthPct: 100, anchorY: 0.5, offsetX: 0, offsetY: 0, zoom: 1, panX: 0, panY: 0, radius: 0, borderWidth: 0, borderColor: '#FFFFFF', shadow: false, glow: false, flipH: false, rotate90: 0 },
      layoutMode: 'auto',
    },
  },
  {
    id: 'square_center',
    name: 'Square Center',
    description: '1:1 video window inside 9:16 canvas over a soft twilight backdrop.',
    isBuiltIn: true,
    captionPresetId: 'boxed_pro',
    design: {
      canvas: { ratio: '9:16', w: 1080, h: 1920 },
      frame: { shape: '1:1', customW: 1, customH: 1, fit: 'cover', widthPct: 90, anchorY: 0.45, offsetX: 0, offsetY: 0, zoom: 1, panX: 0, panY: 0, radius: 32, borderWidth: 3, borderColor: 'rgba(255,255,255,0.2)', shadow: true, glow: false, flipH: false, rotate90: 0 },
      background: { type: 'image', solidColor: '#0B0F1A', gradientMode: 'linear', gradientAngle: 135, gradientStops: ['#0F172A', '#312E81'], gradientAnimated: false, blurAmount: 30, blurDim: -20, blurSaturation: 110, blurScale: 115, imageUrl: '/src/assets/images/bg_warm_dusk_1798428715773.jpg', imageFit: 'cover', imageBlur: 4, imageDim: -12, patternType: 'dots', patternOpacity: 0.1, recentColors: ['#0B0F1A', '#7C5CFF'] },
      layoutMode: 'auto',
    },
  },
  {
    id: 'story_card',
    name: 'Story Card',
    description: '4:5 framed card with deep corners and subtle gradient wall.',
    isBuiltIn: true,
    captionPresetId: 'story_pill',
    design: {
      canvas: { ratio: '9:16', w: 1080, h: 1920 },
      frame: { shape: '4:5', customW: 4, customH: 5, fit: 'cover', widthPct: 84, anchorY: 0.46, offsetX: 0, offsetY: 0, zoom: 1, panX: 0, panY: 0, radius: 36, borderWidth: 2, borderColor: 'rgba(124,92,255,0.45)', shadow: true, glow: true, flipH: false, rotate90: 0 },
      background: { type: 'gradient', solidColor: '#0F172A', gradientMode: 'linear', gradientAngle: 145, gradientStops: ['#0B0F1A', '#1E1B4B', '#312E81'], gradientAnimated: false, blurAmount: 30, blurDim: -20, blurSaturation: 100, blurScale: 110, imageUrl: '', imageFit: 'cover', imageBlur: 0, imageDim: 0, patternType: 'dots', patternOpacity: 0.1, recentColors: ['#0B0F1A'] },
      layoutMode: 'auto',
    },
  },
  {
    id: 'minimal_landscape',
    name: 'Landscape 16:9',
    description: 'Classic wide 16:9 frame for YouTube, Facebook, or LinkedIn episodes.',
    isBuiltIn: true,
    captionPresetId: 'video_bar',
    design: {
      canvas: { ratio: '16:9', w: 1920, h: 1080 },
      frame: { shape: 'full', customW: 16, customH: 9, fit: 'cover', widthPct: 100, anchorY: 0.5, offsetX: 0, offsetY: 0, zoom: 1, panX: 0, panY: 0, radius: 0, borderWidth: 0, borderColor: '#FFFFFF', shadow: false, glow: false, flipH: false, rotate90: 0 },
      layoutMode: 'auto',
    },
  },
];

export const EXPORT_PRESETS = [
  { id: 'yt_shorts', name: 'YouTube Shorts', ratio: '9:16', res: '1080p', fps: '30', quality: 'balanced', crf: 20 },
  { id: 'ig_reels', name: 'Instagram Reels', ratio: '9:16', res: '1080p', fps: '30', quality: 'balanced', crf: 20 },
  { id: 'tiktok', name: 'TikTok', ratio: '9:16', res: '1080p', fps: '30', quality: 'high', crf: 18 },
  { id: 'fb_reels', name: 'Facebook Reels', ratio: '9:16', res: '1080p', fps: '30', quality: 'balanced', crf: 21 },
  { id: 'whatsapp', name: 'WhatsApp (Small)', ratio: '9:16', res: '480p', fps: '24', quality: 'fast', crf: 26 },
  { id: 'yt_16_9', name: 'YouTube 16:9', ratio: '16:9', res: '1080p', fps: '30', quality: 'high', crf: 18 },
  { id: 'square_post', name: 'Square Post 1:1', ratio: '1:1', res: '1080p', fps: '30', quality: 'balanced', crf: 20 },
  { id: 'max_quality', name: 'Max Quality', ratio: '9:16', res: '1440p', fps: '60', quality: 'high', crf: 16 },
  { id: 'small_file', name: 'Small File', ratio: '9:16', res: '720p', fps: '24', quality: 'fast', crf: 25 },
] as const;
