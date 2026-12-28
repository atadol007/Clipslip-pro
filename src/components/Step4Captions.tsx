import { useRef, useState } from 'react';
import {
  Languages,
  Loader2,
  Merge,
  Plus,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { formatTime, parseSubtitleText } from '../core/formatters';
import { CAPTION_STYLE_PRESETS, OFL_FONTS } from '../core/presets';
import { extractAudioWavBase64 } from '../lib/videoUtils';
import { useActiveProject, useAppStore } from '../store/useAppStore';

export function Step4Captions({ uploadedFile }: { uploadedFile: File | null }) {
  const project = useActiveProject();
  const selectedClipIndex = useAppStore((s) => s.selectedClipIndex);
  const updateCaptions = useAppStore((s) => s.updateCaptions);
  const applyCaptionPreset = useAppStore((s) => s.applyCaptionPreset);
  const setAllCaptions = useAppStore((s) => s.setAllCaptions);
  const updateCaptionLine = useAppStore((s) => s.updateCaptionLine);
  const deleteCaptionLine = useAppStore((s) => s.deleteCaptionLine);
  const addCaptionLine = useAppStore((s) => s.addCaptionLine);
  const mergeCaptionLineDown = useAppStore((s) => s.mergeCaptionLineDown);
  const findReplaceCaptions = useAppStore((s) => s.findReplaceCaptions);
  const applyCaptionTranslations = useAppStore((s) => s.applyCaptionTranslations);
  const setCurrentTimeSec = useAppStore((s) => s.setCurrentTimeSec);
  const addToast = useAppStore((s) => s.addToast);

  const [tab, setTab] = useState<'styles' | 'source' | 'editor'>('styles');
  const [transcribing, setTranscribing] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const cap = project.captions;
  const clip = project.clips.find((c) => c.index === selectedClipIndex) ?? project.clips[0];

  const handleUploadSubtitle = async (file: File) => {
    const text = await file.text();
    const lines = parseSubtitleText(text, project.source.durationSec);
    if (lines.length === 0) {
      addToast('No caption lines detected in that file.', 'error');
      return;
    }
    setAllCaptions(lines);
    updateCaptions((c) => { c.source = 'uploaded'; });
    addToast(`Imported ${lines.length} caption lines`, 'success');
    setTab('editor');
  };

  const handleGenerateCaptions = async () => {
    setAiError(null);
    if (!uploadedFile) {
      setAiError('Upload a video or audio file in Step 1 to run speech-to-text transcription.');
      return;
    }
    setTranscribing(true);
    try {
      const audioBase64 = await extractAudioWavBase64(uploadedFile, 90);
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: 'audio/wav',
          language: cap.language,
          durationSec: project.source.durationSec,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transcription failed');
      const parsed = parseSubtitleText(data.transcript || '', project.source.durationSec);
      setAllCaptions(parsed);
      updateCaptions((c) => {
        c.source = 'generated';
        c.detectedLanguage = 'English';
        c.detectedConfidence = 0.96;
      });
      addToast(`Transcribed ${parsed.length} caption lines`, 'success');
      setTab('editor');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleTranslate = async () => {
    setAiError(null);
    if (project.allCaptions.length === 0) return;
    setTranslating(true);
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines: project.allCaptions.slice(0, 60).map((l) => ({ id: l.id, text: l.text })),
          targetLanguage: 'English',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Translation failed');
      const map: Record<string, string> = {};
      for (const item of data.translations || []) {
        map[item.id] = item.translation;
      }
      applyCaptionTranslations(map);
      updateCaptions((c) => { c.dualLanguage = true; });
      addToast('Captions updated', 'success');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-[#E8ECF8]">
          Captions
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#8B94B3]">
          Crisp burned-in captions matching preview and exported video.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#0B0F1A] p-1.5">
        {([
          ['styles', 'Styles'],
          ['source', 'Source'],
          ['editor', `Edit (${project.allCaptions.length})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[44px] rounded-lg py-2 text-sm font-semibold ${
              tab === id
                ? 'bg-white dark:bg-[#1A2138] text-slate-900 dark:text-[#E8ECF8] shadow-sm'
                : 'text-slate-600 dark:text-[#8B94B3]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {aiError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
          {aiError}
        </div>
      )}

      {/* STYLES TAB */}
      {tab === 'styles' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1 smooth-scroll">
            {CAPTION_STYLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyCaptionPreset(preset.id)}
                className={`overflow-hidden rounded-xl border text-left ${
                  cap.stylePresetId === preset.id
                    ? 'border-[#7C5CFF] ring-2 ring-[#7C5CFF]/40'
                    : 'border-slate-200 dark:border-[#262E48] hover:border-[#7C5CFF]/60'
                }`}
              >
                <div
                  className="flex h-12 items-center justify-center px-2 text-center"
                  style={{ backgroundColor: preset.previewBg }}
                >
                  <span
                    className="truncate text-sm"
                    style={{
                      fontFamily: preset.style.fontFamily,
                      fontWeight: preset.style.fontWeight,
                      color: preset.style.textColor,
                    }}
                  >
                    Caption · Aa
                  </span>
                </div>
                <div className="bg-white dark:bg-[#121829] px-2.5 py-2 text-xs font-semibold truncate">
                  {preset.name}
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-3.5 border-t border-slate-200 dark:border-[#262E48] pt-4 text-sm">
            <select
              aria-label="Caption font"
              value={cap.style.fontFamily}
              onChange={(e) => updateCaptions((c) => { c.style.fontFamily = e.target.value; })}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
            >
              {OFL_FONTS.map((f) => (
                <option key={f.id} value={f.family}>{f.label}</option>
              ))}
            </select>

            <div className="space-y-3">
              <label className="block">
                <span className="flex justify-between mb-1.5 font-medium">
                  <span>Font size</span>
                  <span className="font-mono text-slate-500">{cap.style.fontSize}px</span>
                </span>
                <input
                  type="range"
                  min={28}
                  max={92}
                  value={cap.style.fontSize}
                  onChange={(e) => updateCaptions((c) => { c.style.fontSize = Number(e.target.value); })}
                  className="w-full"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block font-medium">Position</span>
                <select
                  value={cap.style.position}
                  onChange={(e) => updateCaptions((c) => { c.style.position = e.target.value as typeof c.style.position; })}
                  className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3 text-sm"
                >
                  <option value="bottom">Bottom</option>
                  <option value="middle">Middle</option>
                  <option value="top">Top</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 font-medium">
                Text
                <input
                  type="color"
                  value={cap.style.textColor}
                  onChange={(e) => updateCaptions((c) => { c.style.textColor = e.target.value; })}
                  className="h-9 w-11 cursor-pointer rounded-lg border border-slate-300 dark:border-[#262E48]"
                />
              </label>
              <label className="flex items-center gap-2 font-medium">
                Highlight
                <input
                  type="color"
                  value={cap.style.highlightColor}
                  onChange={(e) => updateCaptions((c) => { c.style.highlightColor = e.target.value; })}
                  className="h-9 w-11 cursor-pointer rounded-lg border border-slate-300 dark:border-[#262E48]"
                />
              </label>
            </div>

            <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 dark:border-[#262E48] px-4 py-3 font-medium">
              <span>Burn captions into exported video</span>
              <input
                type="checkbox"
                checked={cap.burnIn}
                onChange={(e) => updateCaptions((c) => { c.burnIn = e.target.checked; })}
                className="h-5 w-5 accent-[#7C5CFF]"
              />
            </label>

            {/* Clean English Font Preview */}
            <div className="rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50 dark:bg-[#0B0F1A] p-3">
              <div className="text-xs font-medium text-slate-500 dark:text-[#8B94B3]">
                Font preview
              </div>
              <div
                className="mt-1 text-base font-semibold leading-snug text-slate-900 dark:text-[#E8ECF8]"
                style={{ fontFamily: cap.style.fontFamily }}
              >
                Build momentum one focused clip at a time.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SOURCE TAB */}
      {tab === 'source' && (
        <div className="space-y-3.5 text-sm">
          <div className="rounded-2xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60 p-4 space-y-3">
            <div className="font-bold text-slate-900 dark:text-[#E8ECF8]">
              Auto speech-to-text
            </div>
            <p className="text-xs text-slate-500 dark:text-[#8B94B3]">
              Privacy: only extracted mono 16 kHz audio is uploaded for transcription — never your video file.
            </p>
            <select
              aria-label="Transcription language"
              value={cap.language}
              onChange={(e) => updateCaptions((c) => { c.language = e.target.value; })}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#121829] px-3 text-sm"
            >
              <option value="en">English</option>
            </select>
            <button
              type="button"
              disabled={transcribing}
              onClick={handleGenerateCaptions}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] py-3 text-sm font-semibold text-white disabled:opacity-60 shadow-md"
            >
              {transcribing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {transcribing ? 'Transcribing audio...' : 'Transcribe uploaded video'}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60 p-4 space-y-3">
            <div className="font-bold text-slate-900 dark:text-[#E8ECF8]">
              Upload subtitle file
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".srt,.vtt,.ass,.ssa,.txt,.lrc"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadSubtitle(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#262E48] py-3 text-sm font-semibold hover:border-[#7C5CFF]"
            >
              <Upload className="h-4 w-4" /> Import SRT / VTT / TXT
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/60 p-4 space-y-3">
            <div className="font-bold text-slate-900 dark:text-[#E8ECF8]">
              Refine captions in English
            </div>
            <button
              type="button"
              disabled={translating || project.allCaptions.length === 0}
              onClick={handleTranslate}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#262E48] py-3 text-sm font-semibold hover:border-[#7C5CFF] disabled:opacity-50"
            >
              {translating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}
              Translate to English
            </button>
          </div>
        </div>
      )}

      {/* EDITOR TAB */}
      {tab === 'editor' && (
        <div className="space-y-3 text-sm">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Find"
              value={findText}
              onChange={(e) => setFindText(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3"
            />
            <input
              type="text"
              placeholder="Replace"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#262E48] bg-white dark:bg-[#0B0F1A] px-3"
            />
            <button
              type="button"
              onClick={() => {
                const n = findReplaceCaptions(findText, replaceText);
                addToast(`Replaced ${n} occurrences`, 'info');
              }}
              className="min-h-[44px] shrink-0 rounded-xl bg-[#7C5CFF] px-4 font-semibold text-white"
            >
              Go
            </button>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1 smooth-scroll">
            {project.allCaptions.map((line) => {
              const dur = Math.max(0.1, line.end - line.start);
              const cps = line.text.length / dur;
              const isFast = cps > 20;
              return (
                <div
                  key={line.id}
                  className="rounded-xl border border-slate-200 dark:border-[#262E48] bg-slate-50/70 dark:bg-[#0B0F1A]/70 p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-[#8B94B3]">
                    <button
                      type="button"
                      onClick={() => setCurrentTimeSec(line.start + 0.05)}
                      className="hover:text-[#7C5CFF] tabular-nums py-1"
                    >
                      {formatTime(line.start, true)} → {formatTime(line.end, true)}
                    </button>
                    <div className="flex items-center gap-1">
                      {isFast && <span className="text-amber-500 mr-1">{cps.toFixed(0)} cps</span>}
                      <button
                        type="button"
                        aria-label="Merge line down"
                        onClick={() => mergeCaptionLineDown(line.id)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl hover:bg-slate-200/70 dark:hover:bg-[#1A2138] hover:text-[#7C5CFF]"
                      >
                        <Merge className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete caption line"
                        onClick={() => deleteCaptionLine(line.id)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={line.text}
                    onChange={(e) => updateCaptionLine(line.id, { text: e.target.value })}
                    className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm text-slate-900 dark:text-[#E8ECF8] focus:border-[#7C5CFF] focus:bg-white dark:focus:bg-[#121829]"
                  />
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => addCaptionLine(clip?.start ?? 0, 'New caption line')}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-[#262E48] py-2.5 text-sm font-semibold text-slate-600 dark:text-[#8B94B3] hover:border-[#7C5CFF]"
          >
            <Plus className="h-4 w-4" /> Add caption line
          </button>
        </div>
      )}
    </div>
  );
}
