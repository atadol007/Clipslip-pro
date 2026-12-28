import type { CaptionLine, Clip, DigitStyle, MetadataSettings, PostingPlanItem } from './types';

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const LATIN_DIGITS_MAP: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

export const BENGALI_GOLDEN_STRING = 'ক্ষমতা, জ্ঞান, বিদ্যুৎ, স্বাধীনতা, সংস্কৃতি, শ্রদ্ধা, দুঃখ';

export function toDigits(value: string | number, style: DigitStyle): string {
  const str = String(value);
  if (style !== 'bengali') return str;
  return str.replace(/[0-9]/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function fromBengaliDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => LATIN_DIGITS_MAP[d] ?? d);
}

export function hasBengaliScript(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export function countGraphemes(text: string): number {
  if (!text) return 0;
  try {
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      let count = 0;
      for (const _ of seg.segment(text)) count++;
      return count;
    }
  } catch {
    // Fallback below
  }
  return Array.from(text).length;
}

export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  try {
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      return Array.from(seg.segment(text), (s) => s.segment);
    }
  } catch {
    // Fallback
  }
  return Array.from(text);
}

export function formatTime(seconds: number, includeMs = false, digits: DigitStyle = 'latin'): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 100);
  const pad = (n: number) => String(n).padStart(2, '0');
  const core = h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  const out = includeMs ? `${core}.${pad(Math.min(99, ms))}` : core;
  return toDigits(out, digits);
}

export function parseTimeInput(input: string): number | null {
  const normalized = fromBengaliDigits(input.trim());
  if (!normalized) return null;
  if (/^\d+(\.\d+)?$/.test(normalized)) {
    const n = Number(normalized);
    return Number.isFinite(n) ? n : null;
  }
  const parts = normalized.split(':').map((p) => Number(p));
  if (parts.some((p) => !Number.isFinite(p) || p < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatPartLabel(
  template: string,
  index: number,
  total: number,
  digits: DigitStyle = 'latin',
  startNumber = 1
): string {
  const n = startNumber + index - 1;
  const totalOut = startNumber + total - 1;
  const raw = (template || 'Part {n}')
    .replace(/\{n\}/g, toDigits(n, digits))
    .replace(/\{N\}/g, toDigits(totalOut, digits));
  return raw;
}

export function applyPartLabelToTitle(
  baseTitle: string,
  partIndex: number,
  totalParts: number,
  settings: MetadataSettings['partLabel'],
  startNumber = 1
): string {
  const cleanTitle = baseTitle.trim();
  if (settings.position === 'none') return cleanTitle;
  const label = formatPartLabel(settings.template, partIndex, totalParts, settings.digits, startNumber);
  if (!cleanTitle) return label;
  const sep = settings.separator || ' | ';
  if (settings.position === 'prefix') return `${label}${sep}${cleanTitle}`;
  return `${cleanTitle}${sep}${label}`;
}

export function formatFileName(
  template: string,
  projectName: string,
  partIndex: number,
  totalParts: number,
  ext: string,
  digits: DigitStyle = 'latin'
): string {
  const safeProject = projectName
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '') || 'clip';
  const width = Math.max(2, String(totalParts).length);
  const nPad = toDigits(String(partIndex).padStart(width, '0'), digits);
  const totalPad = toDigits(String(totalParts).padStart(width, '0'), digits);
  const name = (template || '{project}_part_{n}_of_{total}')
    .replace(/\{project\}/g, safeProject)
    .replace(/\{n\}/g, nPad)
    .replace(/\{total\}/g, totalPad);
  return `${name}.${ext.replace(/^\./, '')}`;
}

export function sanitizeHashtag(
  raw: string,
  caseStyle: 'camel' | 'lower' = 'camel',
  maxLen = 30
): string {
  const cleaned = raw.trim().replace(/^#+/, '');
  if (!cleaned) return '';
  const words = cleaned
    .split(/[\s\-_/.,;:!?()[\]{}"'“”‘’|\\]+/)
    .map((w) => w.replace(/[^\p{L}\p{M}\p{N}_]/gu, ''))
    .filter(Boolean);
  if (words.length === 0) return '';
  const isBn = words.some((w) => hasBengaliScript(w));
  let body = '';
  if (isBn || caseStyle === 'lower') {
    body = words.join('').toLowerCase();
  } else if (words.length === 1 && /[A-Z]/.test(words[0].slice(1))) {
    body = words[0].charAt(0).toUpperCase() + words[0].slice(1);
  } else {
    body = words
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join('');
  }
  const graphemes = splitGraphemes(body);
  if (graphemes.length > maxLen) {
    body = graphemes.slice(0, maxLen).join('');
  }
  return body ? `#${body}` : '';
}

export function formatHashtags(
  groups: {
    series: string[];
    brand: string[];
    niche: string[];
    broad: string[];
    locale: string[];
    partSpecific: string[];
  },
  options: {
    count: number;
    caseStyle: 'camel' | 'lower';
    alwaysInclude?: string[];
    neverInclude?: string[];
    maxLen?: number;
  }
): string[] {
  const blocked = new Set(
    (options.neverInclude ?? [])
      .map((t) => sanitizeHashtag(t, 'lower', 60).toLowerCase())
      .filter(Boolean)
  );
  const seen = new Set<string>();
  const result: string[] = [];

  const pushTag = (raw: string) => {
    if (result.length >= options.count) return;
    const tag = sanitizeHashtag(raw, options.caseStyle, options.maxLen ?? 30);
    if (!tag) return;
    const key = tag.toLowerCase();
    if (blocked.has(key) || seen.has(key)) return;
    seen.add(key);
    result.push(tag);
  };

  for (const t of options.alwaysInclude ?? []) pushTag(t);
  for (const t of groups.series) pushTag(t);
  for (const t of groups.brand) pushTag(t);
  for (const t of groups.partSpecific) pushTag(t);
  for (const t of groups.niche) pushTag(t);
  for (const t of groups.locale) pushTag(t);
  for (const t of groups.broad) pushTag(t);

  return result;
}

export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(Math.min(999, ms), 3)}`;
}

export function formatVttTime(seconds: number): string {
  return formatSrtTime(seconds).replace(',', '.');
}

function parseTimestamp(str: string): number {
  const clean = str.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number(clean) || 0;
}

function buildWordsForLine(text: string, start: number, end: number) {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const step = Math.max(0.05, (end - start) / tokens.length);
  return tokens.map((t, i) => ({
    t,
    start: Number((start + i * step).toFixed(3)),
    end: Number((start + (i + 1) * step).toFixed(3)),
    conf: 0.94,
  }));
}

export function parseSubtitleText(raw: string, durationFallbackSec = 60): CaptionLine[] {
  const normalized = raw.normalize('NFC').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines: CaptionLine[] = [];

  // SRT / VTT detection
  if (normalized.includes('-->')) {
    const blocks = normalized.replace(/^WEBVTT[^\n]*\n+/i, '').split(/\n{2,}/);
    blocks.forEach((block, idx) => {
      const rows = block.split('\n').map((r) => r.trim()).filter(Boolean);
      const timeRowIdx = rows.findIndex((r) => r.includes('-->'));
      if (timeRowIdx === -1) return;
      const [startStr, endStrRaw] = rows[timeRowIdx].split('-->');
      const endStr = (endStrRaw || '').trim().split(/\s+/)[0];
      const start = parseTimestamp(startStr);
      const end = Math.max(start + 0.35, parseTimestamp(endStr));
      const text = rows.slice(timeRowIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
      if (!text) return;
      lines.push({
        id: `cap_${idx + 1}_${Math.round(start * 100)}`,
        start,
        end,
        text,
        words: buildWordsForLine(text, start, end),
      });
    });
    return lines;
  }

  // Plain TXT fallback: evenly distribute sentences across video duration
  const chunks = normalized
    .split(/[\n।!?]+/)
    .map((c) => c.trim())
    .filter(Boolean);
  if (chunks.length === 0) return [];
  const sliceLen = Math.max(1.5, durationFallbackSec / chunks.length);
  return chunks.map((text, idx) => {
    const start = Number((idx * sliceLen).toFixed(2));
    const end = Number(Math.min(durationFallbackSec, (idx + 1) * sliceLen).toFixed(2));
    return {
      id: `txt_${idx + 1}`,
      start,
      end: Math.max(start + 0.35, end),
      text,
      words: buildWordsForLine(text, start, Math.max(start + 0.35, end)),
    };
  });
}

export function sliceCaptionsForClip(
  allCaptions: CaptionLine[],
  clipStart: number,
  clipEnd: number
): CaptionLine[] {
  const result: CaptionLine[] = [];
  for (const line of allCaptions) {
    if (line.end <= clipStart || line.start >= clipEnd) continue;
    const start = Math.max(0, Number((line.start - clipStart).toFixed(3)));
    const end = Math.min(clipEnd - clipStart, Number((line.end - clipStart).toFixed(3)));
    if (end - start < 0.08) continue;
    const words = line.words
      .filter((w) => w.end > clipStart && w.start < clipEnd)
      .map((w) => ({
        ...w,
        start: Math.max(0, Number((w.start - clipStart).toFixed(3))),
        end: Math.min(clipEnd - clipStart, Number((w.end - clipStart).toFixed(3))),
      }));
    result.push({
      ...line,
      id: `${line.id}_${Math.round(clipStart * 10)}`,
      start,
      end,
      words: words.length > 0 ? words : buildWordsForLine(line.text, start, end),
    });
  }
  return result;
}

export function serializeSrt(lines: CaptionLine[], digits: DigitStyle = 'latin'): string {
  return lines
    .map((line, i) => {
      const text = digits === 'bengali' ? toDigits(line.text, 'bengali') : line.text;
      const body = line.translation ? `${text}\n${line.translation}` : text;
      return `${i + 1}\n${formatSrtTime(line.start)} --> ${formatSrtTime(line.end)}\n${body}`;
    })
    .join('\n\n');
}

export function serializeVtt(lines: CaptionLine[], digits: DigitStyle = 'latin'): string {
  const body = lines
    .map((line) => {
      const text = digits === 'bengali' ? toDigits(line.text, 'bengali') : line.text;
      return `${formatVttTime(line.start)} --> ${formatVttTime(line.end)}\n${text}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

export function buildMetadataCsv(
  clips: Clip[],
  projectName: string,
  metaSettings: MetadataSettings,
  fileNameFn: (clip: Clip) => string
): string {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = [
    'part',
    'file_name',
    'start',
    'end',
    'duration',
    'title',
    'hook',
    'description',
    'hashtags',
    'keywords',
    'youtube_tags',
    'thumbnail_text',
    'teaser',
    'platform',
    'language',
  ].join(',');
  const rows = clips.map((clip) => {
    const fullTitle = applyPartLabelToTitle(
      clip.metadata.selectedTitle,
      clip.index,
      clips.length,
      metaSettings.partLabel
    );
    return [
      clip.index,
      fileNameFn(clip),
      formatTime(clip.start, true),
      formatTime(clip.end, true),
      clip.duration.toFixed(2),
      fullTitle,
      clip.metadata.onScreenHook,
      clip.metadata.description,
      clip.metadata.finalHashtags.join(' '),
      clip.metadata.seoKeywords.join(', '),
      clip.metadata.youtubeTags.join(', '),
      clip.metadata.thumbnailText,
      clip.metadata.nextPartTeaser,
      metaSettings.activePlatform,
      metaSettings.outputLanguage,
    ]
      .map(esc)
      .join(',');
  });
  return [header, ...rows].join('\n');
}

export function buildMetadataMarkdown(
  clips: Clip[],
  projectName: string,
  metaSettings: MetadataSettings
): string {
  const parts = clips.map((clip) => {
    const fullTitle = applyPartLabelToTitle(
      clip.metadata.selectedTitle,
      clip.index,
      clips.length,
      metaSettings.partLabel
    );
    return [
      `## Part ${clip.index} (${formatTime(clip.start)} – ${formatTime(clip.end)})`,
      `**Title:** ${fullTitle}`,
      `**On-Screen Hook:** ${clip.metadata.onScreenHook || '—'}`,
      `**Description:**\n${clip.metadata.description || '—'}`,
      `**CTA:** ${clip.metadata.cta || '—'}`,
      `**Hashtags:** ${clip.metadata.finalHashtags.join(' ') || '—'}`,
      `**Thumbnail Text:** ${clip.metadata.thumbnailText || '—'}`,
      `**Next-Part Teaser:** ${clip.metadata.nextPartTeaser || '—'}`,
      `**Pinned Comment:** ${clip.metadata.pinnedComment || '—'}`,
    ].join('\n\n');
  });
  return `# ${projectName} — Metadata Pack\n\n> Generated by ClipSplit Pro (AI-suggested hashtags — verify current platform limits).\n\n${parts.join('\n\n---\n\n')}`;
}

export function buildPostReadyText(
  clip: Clip,
  totalClips: number,
  metaSettings: MetadataSettings
): string {
  const title = applyPartLabelToTitle(
    clip.metadata.selectedTitle,
    clip.index,
    totalClips,
    metaSettings.partLabel
  );
  const blocks = [title];
  if (clip.metadata.description) blocks.push(clip.metadata.description);
  if (clip.metadata.cta) blocks.push(clip.metadata.cta);
  if (clip.metadata.finalHashtags.length > 0) blocks.push(clip.metadata.finalHashtags.join(' '));
  return blocks.join('\n\n');
}

export function buildPostingPlan(
  clips: Clip[],
  metaSettings: MetadataSettings,
  startIso: string,
  intervalHours: number
): PostingPlanItem[] {
  const baseMs = new Date(startIso).getTime() || Date.now();
  const enabled = clips.filter((c) => c.enabled);
  return enabled.map((clip, i) => {
    const dt = new Date(baseMs + i * intervalHours * 3600 * 1000);
    return {
      partIndex: clip.index,
      partLabel: formatPartLabel(
        metaSettings.partLabel.template,
        clip.index,
        clips.length,
        metaSettings.partLabel.digits
      ),
      title: applyPartLabelToTitle(
        clip.metadata.selectedTitle,
        clip.index,
        clips.length,
        metaSettings.partLabel
      ),
      scheduledIso: dt.toISOString(),
      scheduledDisplay: dt.toLocaleString(),
      platform: metaSettings.activePlatform,
    };
  });
}

export function serializePostingPlanCsv(items: PostingPlanItem[]): string {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = 'part,label,title,scheduled_iso,platform';
  const rows = items.map((it) =>
    [it.partIndex, it.partLabel, it.title, it.scheduledIso, it.platform].map(esc).join(',')
  );
  return [header, ...rows].join('\n');
}

export function serializePostingPlanIcs(items: PostingPlanItem[], projectName: string): string {
  const toIcsDate = (iso: string) =>
    iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const events = items.map((it) => {
    const start = toIcsDate(it.scheduledIso);
    const endIso = new Date(new Date(it.scheduledIso).getTime() + 1800 * 1000).toISOString();
    const end = toIcsDate(endIso);
    const safeSummary = `${it.title}`.replace(/[,;\n]/g, ' ');
    return [
      'BEGIN:VEVENT',
      `UID:clipsplit-${projectName.replace(/\W+/g, '')}-part-${it.partIndex}@clipsplit.local`,
      `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${safeSummary}`,
      `DESCRIPTION:Post ${it.partLabel} to ${it.platform}`,
      'END:VEVENT',
    ].join('\r\n');
  });
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ClipSplit Pro//Posting Planner//EN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}

const STOPWORDS_EN = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'your', 'about', 'what', 'when',
  'will', 'just', 'like', 'more', 'into', 'they', 'them', 'then', 'than', 'also', 'been', 'were',
  'would', 'could', 'should', 'here', 'there', 'their', 'which', 'while', 'where', 'only', 'very',
  'some', 'such', 'because', 'each', 'make', 'made', 'most', 'many', 'much', 'even', 'back', 'over',
]);

const STOPWORDS_BN = new Set([
  'এবং', 'কিন্তু', 'তাই', 'কারণ', 'যেমন', 'যদি', 'তবে', 'হবে', 'হয়েছে', 'করে', 'করা', 'করতে',
  'থেকে', 'জন্য', 'সাথে', 'দিয়ে', 'নিয়ে', 'মধ্যে', 'উপর', 'এই', 'সেই', 'ওই', 'আমি', 'আমরা',
  'তুমি', 'আপনি', 'তার', 'তাদের', 'আমার', 'আমাদের', 'কোন', 'কি', 'কী', 'না', 'হয়', 'ছিল', 'আছে',
  'বলে', 'যায়', 'পারে', 'একটি', 'একটা', 'অনেক', 'সব', 'খুব', 'বা', 'ও', 'আর', 'যা', 'যে',
]);

export function extractKeywordsOffline(text: string, maxKeywords = 6): string[] {
  const words = text
    .normalize('NFC')
    .replace(/[।,.;:!?()[\]{}"'“”‘’]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3);
  const freq = new Map<string, number>();
  for (const w of words) {
    const low = w.toLowerCase();
    if (STOPWORDS_EN.has(low) || STOPWORDS_BN.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxKeywords)
    .map(([w]) => w);
}
