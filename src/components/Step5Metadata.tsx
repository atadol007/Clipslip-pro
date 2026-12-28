import { useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Lock,
  Plus,
  Unlock,
  Wand2,
  X,
} from 'lucide-react';
import {
  applyPartLabelToTitle,
  buildMetadataCsv,
  buildMetadataMarkdown,
  buildPostReadyText,
  countGraphemes,
  formatHashtags,
} from '../core/formatters';
import { PLATFORM_LIST } from '../core/platforms';
import type { MetadataSettings, PlatformId } from '../core/types';
import { triggerDownloadBlob } from '../lib/renderEngine';
import { useActiveProject, useAppStore } from '../store/useAppStore';

export function Step5Metadata() {
  const project = useActiveProject();
  const selectedClipIndex = useAppStore((s) => s.selectedClipIndex);
  const platformLimits = useAppStore((s) => s.platformLimits);
  const updateMetadataSettings = useAppStore((s) => s.updateMetadataSettings);
  const updateClipMetadata = useAppStore((s) => s.updateClipMetadata);
  const generateBasicMetadataOffline = useAppStore((s) => s.generateBasicMetadataOffline);
  const bulkAddHashtag = useAppStore((s) => s.bulkAddHashtag);
  const addToast = useAppStore((s) => s.addToast);

  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [instruction, setInstruction] = useState('');
  const [newTag, setNewTag] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const clip = project.clips.find((c) => c.index === selectedClipIndex) ?? project.clips[0];
  const ms = project.metadata;
  const platform = platformLimits[ms.activePlatform];

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      addToast('Copied to clipboard', 'success');
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      addToast('Copy blocked by browser', 'error');
    }
  };

  const handleGenerateAI = async (onlySelected = false) => {
    setAiError(null);
    const targets = onlySelected && clip
      ? [clip]
      : project.clips.filter((c) => !c.metadata.locked).slice(0, 10);
    if (targets.length === 0) return;

    setGenerating(true);
    try {
      const res = await fetch('/api/ai/metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seriesTitle: ms.seriesTitle || project.name,
          seriesSummary: ms.seriesSummary || project.name,
          nicheKeywords: ms.nicheKeywords,
          platformName: platform.name,
          titleMaxChars: platform.titleMaxChars,
          descriptionMaxChars: platform.descriptionMaxChars,
          hashtagCount: ms.hashtags.count,
          outputLanguage: ms.outputLanguage,
          tone: ms.tone,
          audience: ms.audience,
          titleStyle: ms.titleStyle,
          brandVoice: ms.brandVoice,
          safeMode: ms.safeMode,
          variants: ms.variants,
          userInstruction: instruction || undefined,
          previousTitles: project.clips.map((c) => c.metadata.selectedTitle).filter(Boolean),
          clips: targets.map((c) => ({
            index: c.index,
            start: c.start,
            end: c.end,
            transcript: c.captionLines.map((l) => l.text).join(' ') || ms.seriesSummary,
            hint: c.metadata.userContextHint || undefined,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI generation failed');

      for (const item of data.clips || []) {
        const finalTags = formatHashtags(item.hashtags, {
          count: ms.hashtags.count,
          caseStyle: ms.hashtags.caseStyle,
          alwaysInclude: ms.hashtags.alwaysInclude,
          neverInclude: ms.hashtags.neverInclude,
        });
        const firstTitle = item.titles?.[0]?.text || '';
        updateClipMetadata(item.index, {
          status: 'ready',
          titles: (item.titles || []).map((t: { text: string; style: string; hookStrength: number }) => ({
            text: t.text,
            style: t.style,
            charCount: countGraphemes(t.text),
            platformFit: countGraphemes(t.text) <= platform.titleMaxChars,
            hookStrength: t.hookStrength,
          })),
          selectedTitleIndex: 0,
          selectedTitle: firstTitle,
          onScreenHook: item.onScreenHook || '',
          description: item.description || '',
          cta: item.cta || '',
          hashtags: item.hashtags,
          finalHashtags: finalTags,
          seoKeywords: item.seoKeywords || [],
          youtubeTags: item.youtubeTags || [],
          thumbnailText: item.thumbnailText || '',
          nextPartTeaser: item.nextPartTeaser || '',
          pinnedComment: item.pinnedComment || '',
          altText: item.altText || '',
        });
      }
      addToast(`Generated metadata for ${(data.clips || []).length} clips`, 'success');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Metadata generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  if (!clip) return null;

  const fullTitle = applyPartLabelToTitle(
    clip.metadata.selectedTitle,
    clip.index,
    project.clips.length,
    ms.partLabel,
    project.split.startNumber
  );
  const titleLen = countGraphemes(fullTitle);
  const titleOver = titleLen > platform.titleMaxChars;

  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-start justify-between gap-2.5">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-[#E8ECF8]">
            Titles & Hashtags
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#8B94B3]">
            AI-suggested hashtags · part labels inserted automatically by code.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#262E48] px-3 py-2 text-xs font-semibold hover:border-[#7C5CFF] whitespace-nowrap"
        >
          {showSettings ? 'Hide rules' : 'Series rules'}
        </button>
      </div>

      {/* Platform & language row */}
      <div className="grid grid-cols-2 gap-2.5">
        <select
          aria-label="Target platform"
          value={ms.activePlatform}
          onChange={(e) => updateMetadataSettings((m) => { m.activePlatform = e.target.value as PlatformId; })}
          className="h-11 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
        >
          {PLATFORM_LIST.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select
          aria-label="Metadata output language"
          value={ms.outputLanguage}
          onChange={(e) => updateMetadataSettings((m) => { m.outputLanguage = e.target.value as MetadataSettings['outputLanguage']; })}
          className="h-11 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
        >
          <option value="en">English</option>
        </select>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={generating}
          onClick={() => handleGenerateAI(false)}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-md disabled:opacity-60"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          Generate AI
        </button>
        <button
          type="button"
          disabled={generating}
          onClick={() => handleGenerateAI(true)}
          className="min-h-[48px] rounded-xl border border-slate-200 dark:border-[#262E48] px-3.5 py-2.5 text-sm font-semibold hover:border-[#7C5CFF]"
        >
          This part
        </button>
        <button
          type="button"
          onClick={() => generateBasicMetadataOffline()}
          className="min-h-[48px] rounded-xl border border-slate-200 dark:border-[#262E48] px-3.5 py-2.5 text-sm font-semibold hover:border-[#7C5CFF]"
          title="Offline keyword extraction mode"
        >
          Basic
        </button>
      </div>

      {aiError && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-[11px] text-red-700 dark:text-red-300">
          {aiError}
        </div>
      )}

      {/* Optional Global Series Settings */}
      {showSettings && (
        <div className="space-y-2.5 rounded-2xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60 p-3.5">
          <input
            type="text"
            placeholder="Series title"
            value={ms.seriesTitle}
            onChange={(e) => updateMetadataSettings((m) => { m.seriesTitle = e.target.value; })}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Series summary"
            value={ms.seriesSummary}
            onChange={(e) => updateMetadataSettings((m) => { m.seriesSummary = e.target.value; })}
            className="w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] p-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={ms.tone}
              onChange={(e) => updateMetadataSettings((m) => { m.tone = e.target.value as MetadataSettings['tone']; })}
              className="h-11 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 text-sm"
            >
              <option value="educational">Educational</option>
              <option value="curious">Curious</option>
              <option value="emotional">Emotional</option>
              <option value="motivational">Motivational</option>
              <option value="storytelling">Storytelling</option>
              <option value="professional">Professional</option>
              <option value="spiritual">Calm / Spiritual</option>
            </select>
            <input
              type="number"
              min={3}
              max={30}
              value={ms.hashtags.count}
              onChange={(e) => updateMetadataSettings((m) => { m.hashtags.count = Number(e.target.value) || 8; })}
              className="h-11 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 font-mono text-sm"
              aria-label="Hashtag count"
            />
          </div>
          <input
            type="text"
            placeholder="Regenerate instruction (e.g. shorter, add question)"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 text-sm"
          />
        </div>
      )}

      {/* Selected Clip Metadata Editor */}
      <div className="space-y-2.5 border-t border-slate-200 dark:border-[#262E48] pt-3">
        <div className="flex items-center justify-between">
          <span className="text-base font-bold text-slate-900 dark:text-[#E8ECF8]">
            Part {clip.index} Metadata
          </span>
          <button
            type="button"
            onClick={() => updateClipMetadata(clip.index, { locked: !clip.metadata.locked })}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#262E48] px-3 py-1.5 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            {clip.metadata.locked ? <Lock className="h-3.5 w-3.5 text-amber-500" /> : <Unlock className="h-3.5 w-3.5" />}
            {clip.metadata.locked ? 'Locked' : 'Lock'}
          </button>
        </div>

        {/* Title Variants */}
        {clip.metadata.titles.length > 0 && (
          <div className="space-y-1.5">
            {clip.metadata.titles.map((v, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  updateClipMetadata(clip.index, {
                    selectedTitleIndex: idx,
                    selectedTitle: v.text,
                  })
                }
                className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs ${
                  clip.metadata.selectedTitleIndex === idx
                    ? 'border-[#7C5CFF] bg-[#7C5CFF]/12 text-slate-900 dark:text-[#E8ECF8]'
                    : 'border-slate-200 dark:border-[#262E48] text-slate-600 dark:text-[#8B94B3]'
                }`}
              >
                <div className="font-semibold text-sm">{v.text}</div>
                <div className="mt-0.5 text-xs opacity-75">
                  {v.style} · est. hook {v.hookStrength}/5
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Title Input with grapheme counter */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs font-medium">
            <label className="text-slate-600 dark:text-[#8B94B3]">Title (label added auto)</label>
            <span className={`font-mono tabular-nums ${titleOver ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {titleLen}/{platform.titleMaxChars}
            </span>
          </div>
          <input
            type="text"
            value={clip.metadata.selectedTitle}
            onChange={(e) => updateClipMetadata(clip.index, { selectedTitle: e.target.value }, 'selectedTitle')}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3.5 text-sm"
          />
          <p className="mt-1 truncate text-xs text-slate-500 dark:text-[#8B94B3]">
            Final: {fullTitle}
          </p>
        </div>

        {/* Hook */}
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#8B94B3]">
            On-screen hook
          </label>
          <input
            type="text"
            value={clip.metadata.onScreenHook}
            onChange={(e) => updateClipMetadata(clip.index, { onScreenHook: e.target.value })}
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3.5 text-sm"
          />
        </div>

        {/* Description */}
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#8B94B3]">
            Description / caption
          </label>
          <textarea
            rows={3}
            value={clip.metadata.description}
            onChange={(e) => updateClipMetadata(clip.index, { description: e.target.value })}
            className="w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] p-3 text-sm"
          />
        </div>

        {/* Hashtags interactive chips */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
            <span className="text-slate-600 dark:text-[#8B94B3]">Hashtags (AI-suggested)</span>
            <span className="font-mono text-slate-500 tabular-nums">
              {clip.metadata.finalHashtags.length}/{platform.hashtagsRecommended} rec
            </span>
          </div>
          <div className="flex flex-wrap gap-2 mb-2.5">
            {clip.metadata.finalHashtags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  updateClipMetadata(clip.index, {
                    finalHashtags: clip.metadata.finalHashtags.filter((t) => t !== tag),
                  })
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#1A2138] px-3 py-1 text-xs font-medium hover:border-red-400"
              >
                {tag}
                <X className="h-3.5 w-3.5 opacity-60" />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="#addTag"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              className="h-11 flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                const clean = newTag.trim().startsWith('#') ? newTag.trim() : `#${newTag.trim()}`;
                if (clean.length > 1) {
                  updateClipMetadata(clip.index, {
                    finalHashtags: [...clip.metadata.finalHashtags, clean],
                  });
                  setNewTag('');
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#262E48] px-3.5 text-xs font-semibold hover:border-[#7C5CFF]"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
            <button
              type="button"
              onClick={() => {
                if (newTag.trim()) {
                  bulkAddHashtag(newTag.trim());
                  setNewTag('');
                  addToast('Added hashtag to all unlocked clips', 'info');
                }
              }}
              className="min-h-[44px] rounded-xl border border-slate-200 dark:border-[#262E48] px-3.5 text-xs font-semibold hover:border-[#7C5CFF]"
            >
              All
            </button>
          </div>
        </div>

        {/* Copy actions */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            onClick={() => copyText('title', fullTitle)}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#262E48] py-2 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            {copiedKey === 'title' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            Title
          </button>
          <button
            type="button"
            onClick={() => copyText('tags', clip.metadata.finalHashtags.join(' '))}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#262E48] py-2 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            {copiedKey === 'tags' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            Tags
          </button>
          <button
            type="button"
            onClick={() => copyText('post', buildPostReadyText(clip, project.clips.length, ms))}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#262E48] py-2 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            {copiedKey === 'post' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            Post text
          </button>
        </div>

        {/* Metadata File Exports */}
        <div className="flex gap-2 border-t border-slate-200 dark:border-[#262E48] pt-3">
          <button
            type="button"
            onClick={() => {
              const csv = buildMetadataCsv(project.clips, project.name, ms, (c) => `part_${String(c.index).padStart(2, '0')}.webm`);
              triggerDownloadBlob(new Blob([csv], { type: 'text/csv' }), 'metadata.csv');
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] py-2 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            CSV
          </button>
          <button
            type="button"
            onClick={() => {
              const md = buildMetadataMarkdown(project.clips, project.name, ms);
              triggerDownloadBlob(new Blob([md], { type: 'text/markdown' }), 'metadata.md');
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] py-2 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            MD
          </button>
          <button
            type="button"
            onClick={() => {
              const json = JSON.stringify({ project: project.name, clips: project.clips.map((c) => ({ index: c.index, metadata: c.metadata })) }, null, 2);
              triggerDownloadBlob(new Blob([json], { type: 'application/json' }), 'metadata.json');
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 dark:border-[#262E48] py-2 text-xs font-semibold hover:border-[#7C5CFF]"
          >
            JSON
          </button>
        </div>
      </div>
    </div>
  );
}
