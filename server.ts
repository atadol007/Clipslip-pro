import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Module-scope Gemini clients (never expose GEMINI_API_KEY to browser)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for gemini-3.5-transcribe
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const app = express();
app.use(express.json({ limit: '25mb' }));

function requireGeminiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'AI service key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets, or use Basic offline mode.',
      code: 'MISSING_API_KEY',
    });
    return false;
  }
  return true;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    mode: 'local-first',
  });
});

const TranscribeSchema = z.object({
  audioBase64: z.string().min(16),
  mimeType: z.enum(['audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/webm', 'audio/ogg', 'audio/mp4']),
  language: z.string().max(24).optional(),
  durationSec: z.number().positive().max(7200).optional(),
});

app.post('/api/ai/transcribe', async (req, res) => {
  if (!requireGeminiKey(res)) return;
  const parsed = TranscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid transcription request payload.' });
    return;
  }
  try {
    const { audioBase64, mimeType, language } = parsed.data;
    const langHint =
      language && language !== 'auto'
        ? ` The primary language is ${language}. Write clean standard English script.`
        : ' Transcribe accurately in clean natural English.';

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType === 'audio/mpeg' ? 'audio/mp3' : mimeType,
        },
        {
          type: 'text',
          text: `Transcribe this audio accurately with natural sentence punctuation.${langHint} Return only the clean transcript text.`,
        },
      ],
      store: false,
    });

    const transcript = (interaction.output_text || '').trim();
    res.json({
      transcript,
      language: language || 'auto',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Transcription request failed.';
    res.status(502).json({ error: message });
  }
});

const MetadataRequestSchema = z.object({
  seriesTitle: z.string().max(200),
  seriesSummary: z.string().max(2000),
  nicheKeywords: z.array(z.string().max(60)).max(20),
  platformName: z.string().max(60),
  titleMaxChars: z.number().int().min(20).max(200),
  descriptionMaxChars: z.number().int().min(60).max(5000),
  hashtagCount: z.number().int().min(3).max(30),
  outputLanguage: z.string().max(24),
  tone: z.string().max(32),
  audience: z.string().max(80),
  titleStyle: z.string().max(32),
  brandVoice: z.string().max(500),
  safeMode: z.boolean(),
  variants: z.number().int().min(1).max(5),
  userInstruction: z.string().max(300).optional(),
  clips: z
    .array(
      z.object({
        index: z.number().int().positive(),
        start: z.number().min(0),
        end: z.number().positive(),
        transcript: z.string().max(6000),
        hint: z.string().max(400).optional(),
      })
    )
    .min(1)
    .max(12),
  previousTitles: z.array(z.string().max(200)).max(50).optional(),
});

app.post('/api/ai/metadata', async (req, res) => {
  if (!requireGeminiKey(res)) return;
  const parsed = MetadataRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid metadata generation payload.' });
    return;
  }
  const data = parsed.data;

  const systemInstruction = [
    'You are an expert social-video editor writing honest, grounded titles, hooks, descriptions, and hashtags for a sequential numbered video series.',
    'Rules:',
    '1. Use ONLY facts, names, numbers, and concepts found in the provided clip transcript, hint, or series summary. Never invent facts or clickbait.',
    '2. Write the title TEXT ONLY without part numbers or "Part X" labels (the app inserts part labels automatically).',
    `3. Respect platform limits: title <= ${data.titleMaxChars} characters, description concise and within ${data.descriptionMaxChars} characters.`,
    `4. Write strictly in clear, natural English with a ${data.tone} tone.`,
    '5. Hashtags must have no spaces or punctuation inside each tag (leading # optional). Keep tags directly relevant.',
    '6. Output valid JSON only matching the requested schema, with no extra commentary.',
  ].join('\n');

  const userPayload = JSON.stringify({
    seriesTitle: data.seriesTitle,
    seriesSummary: data.seriesSummary,
    nicheKeywords: data.nicheKeywords,
    platform: data.platformName,
    audience: data.audience,
    titleStyle: data.titleStyle,
    brandVoice: data.brandVoice,
    safeMode: data.safeMode,
    variantsRequested: data.variants,
    hashtagCount: data.hashtagCount,
    instruction: data.userInstruction || '',
    previousTitles: data.previousTitles || [],
    clips: data.clips,
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: userPayload,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            clips: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  index: { type: 'integer' },
                  titles: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        text: { type: 'string' },
                        style: { type: 'string' },
                        hookStrength: { type: 'integer' },
                      },
                      required: ['text', 'style', 'hookStrength'],
                    },
                  },
                  onScreenHook: { type: 'string' },
                  description: { type: 'string' },
                  cta: { type: 'string' },
                  hashtags: {
                    type: 'object',
                    properties: {
                      series: { type: 'array', items: { type: 'string' } },
                      brand: { type: 'array', items: { type: 'string' } },
                      niche: { type: 'array', items: { type: 'string' } },
                      broad: { type: 'array', items: { type: 'string' } },
                      locale: { type: 'array', items: { type: 'string' } },
                      partSpecific: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['series', 'brand', 'niche', 'broad', 'locale', 'partSpecific'],
                  },
                  seoKeywords: { type: 'array', items: { type: 'string' } },
                  youtubeTags: { type: 'array', items: { type: 'string' } },
                  thumbnailText: { type: 'string' },
                  nextPartTeaser: { type: 'string' },
                  pinnedComment: { type: 'string' },
                  altText: { type: 'string' },
                },
                required: [
                  'index',
                  'titles',
                  'onScreenHook',
                  'description',
                  'cta',
                  'hashtags',
                  'seoKeywords',
                  'youtubeTags',
                  'thumbnailText',
                  'nextPartTeaser',
                  'pinnedComment',
                  'altText',
                ],
              },
            },
          },
          required: ['clips'],
        },
      },
    });

    const raw = (interaction.output_text || '{}').trim();
    const result = JSON.parse(raw);
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Metadata generation failed.';
    res.status(502).json({ error: message });
  }
});

const TranslateSchema = z.object({
  lines: z.array(z.object({ id: z.string(), text: z.string().max(1000) })).min(1).max(200),
  targetLanguage: z.string().min(2).max(32),
});

app.post('/api/ai/translate', async (req, res) => {
  if (!requireGeminiKey(res)) return;
  const parsed = TranslateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid translation payload.' });
    return;
  }
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `Translate each caption line naturally into ${parsed.data.targetLanguage}. Preserve exact IDs and return valid JSON only.`,
      input: JSON.stringify(parsed.data.lines),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            translations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  translation: { type: 'string' },
                },
                required: ['id', 'translation'],
              },
            },
          },
          required: ['translations'],
        },
      },
    });
    const raw = (interaction.output_text || '{}').trim();
    res.json(JSON.parse(raw));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Translation failed.';
    res.status(502).json({ error: message });
  }
});

async function start() {
  const httpServer = http.createServer(app);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ClipSplit Pro server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
