/**
 * VOXORA - Vercel Serverless Translation API
 * File: api/translate.ts
 *
 * Real AI-Powered Translation using Google Gemini API.
 * - Secure server-side execution: GEMINI_API_KEY is never exposed to the client.
 * - Supports all 17 VOXORA Indian & International languages + Auto-Detect.
 * - Primary Model: gemini-3.8-flash (high performance & accuracy)
 * - Fallback Model: gemini-3.5-flash-lite (high efficiency & resilient fallback)
 * - Resilient model fallback logic with full diagnostic error reporting.
 */

// Custom minimal types compatible with Vercel Serverless Functions and Expo/TS
interface ApiRequest {
  method?: string;
  body?: any;
  query?: Record<string, string | string[]>;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: any) => void;
  setHeader: (name: string, value: string) => ApiResponse;
  end: (data?: any) => void;
}

// Supported languages in VOXORA
export const SUPPORTED_LANGUAGES: Record<string, { name: string; nativeName: string; script?: string }> = {
  en: { name: 'English', nativeName: 'English', script: 'Latin' },
  hi: { name: 'Hindi', nativeName: 'हिन्दी', script: 'Devanagari' },
  kn: { name: 'Kannada', nativeName: 'ಕನ್ನಡ', script: 'Kannada' },
  ta: { name: 'Tamil', nativeName: 'தமிழ்', script: 'Tamil' },
  te: { name: 'Telugu', nativeName: 'తెలుగు', script: 'Telugu' },
  ml: { name: 'Malayalam', nativeName: 'മലയാളം', script: 'Malayalam' },
  mr: { name: 'Marathi', nativeName: 'मराठी', script: 'Devanagari' },
  bn: { name: 'Bengali', nativeName: 'বাংলা', script: 'Bengali' },
  gu: { name: 'Gujarati', nativeName: 'ગુજરાતી', script: 'Gujarati' },
  pa: { name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', script: 'Gurmukhi' },
  ur: { name: 'Urdu', nativeName: 'اردو', script: 'Perso-Arabic' },
  fr: { name: 'French', nativeName: 'Français', script: 'Latin' },
  es: { name: 'Spanish', nativeName: 'Español', script: 'Latin' },
  de: { name: 'German', nativeName: 'Deutsch', script: 'Latin' },
  ja: { name: 'Japanese', nativeName: '日本語', script: 'Kanji/Kana' },
  zh: { name: 'Chinese', nativeName: '中文', script: 'Han' },
  ar: { name: 'Arabic', nativeName: 'العربية', script: 'Arabic' },
};

const DEFAULT_PRIMARY_MODEL = 'gemini-3.8-flash';
const DEFAULT_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

/**
 * Builds the prioritized model fallback chain:
 * 1. process.env.GEMINI_MODEL (if specified)
 * 2. gemini-3.8-flash (Primary standard model)
 * 3. gemini-3.5-flash-lite (High-efficiency fallback model)
 */
function getModelChain(): string[] {
  const envModel = process.env.GEMINI_MODEL?.trim();
  const models: string[] = [];

  if (envModel) {
    models.push(envModel);
  }
  if (!models.includes(DEFAULT_PRIMARY_MODEL)) {
    models.push(DEFAULT_PRIMARY_MODEL);
  }
  if (!models.includes(DEFAULT_FALLBACK_MODEL)) {
    models.push(DEFAULT_FALLBACK_MODEL);
  }

  return models;
}

function formatModelDisplayName(model: string): string {
  if (model === 'gemini-3.8-flash') return 'Google Gemini 3.8 Flash';
  if (model === 'gemini-3.5-flash-lite') return 'Google Gemini 3.5 Flash Lite';
  if (model.includes('flash-lite')) return `Google Gemini Flash Lite (${model})`;
  if (model.includes('flash')) return `Google Gemini Flash (${model})`;
  return `Google Gemini (${model})`;
}

function setCorsHeaders(res: ApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setCorsHeaders(res);

  // Handle CORS Preflight
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ detail: `Method ${req.method} not allowed. Use POST.` });
  }

  // 1. Verify Gemini API Key (Strictly Server-Side)
  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GENAI_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    return res.status(500).json({
      detail:
        'Google Gemini API key is not configured on the server. Please add GEMINI_API_KEY to your Vercel Project Settings (Settings -> Environment Variables).',
    });
  }

  // 2. Parse and Validate Request Body
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ detail: 'Invalid JSON request payload.' });
    }
  }
  body = body || {};

  const inputText = (body.input_text || body.inputText || body.text || '').toString().trim();
  const sourceLang = (body.source_language || body.sourceLanguage || body.sourceLang || 'auto').toString().trim().toLowerCase();
  const targetLang = (body.target_language || body.targetLanguage || body.targetLang || '').toString().trim().toLowerCase();

  if (!inputText) {
    return res.status(400).json({ detail: 'Please enter text to translate.' });
  }

  if (inputText.length > 5000) {
    return res.status(400).json({ detail: 'Text exceeds the maximum limit of 5000 characters.' });
  }

  if (!targetLang) {
    return res.status(400).json({ detail: 'Target language must be specified.' });
  }

  const targetLangMeta = SUPPORTED_LANGUAGES[targetLang];
  if (!targetLangMeta) {
    return res.status(400).json({
      detail: `Unsupported target language: '${targetLang}'. Supported languages are: ${Object.keys(SUPPORTED_LANGUAGES).join(', ')}`,
    });
  }

  if (sourceLang !== 'auto') {
    const sourceLangMeta = SUPPORTED_LANGUAGES[sourceLang];
    if (!sourceLangMeta) {
      return res.status(400).json({
        detail: `Unsupported source language: '${sourceLang}'. Use 'auto' or one of: ${Object.keys(SUPPORTED_LANGUAGES).join(', ')}`,
      });
    }

    if (sourceLang === targetLang) {
      return res.status(400).json({
        detail: `Source and target languages are both '${sourceLangMeta.name}'. Please choose a different target language.`,
      });
    }
  }

  // 3. Construct Translation Prompt
  const sourceDesc = sourceLang === 'auto'
    ? 'the detected language of the input'
    : `${SUPPORTED_LANGUAGES[sourceLang].name} (${SUPPORTED_LANGUAGES[sourceLang].nativeName})`;
  const targetDesc = `${targetLangMeta.name} (${targetLangMeta.nativeName})`;

  const systemInstructionText =
    'You are a professional neural machine translation engine for the VOXORA multilingual AI platform. ' +
    'Translate the given text accurately, idiomatically, and faithfully into the target language. ' +
    'Output ONLY the raw translated text. Do NOT include explanations, notes, greetings, quotes, or markdown backticks.';

  const userPromptText =
    `Translate the following text from ${sourceDesc} into ${targetDesc}.\n\n` +
    `Important rules:\n` +
    `1. Provide ONLY the translated text in ${targetLangMeta.name}.\n` +
    `2. Never output extra notes, explanations, or commentary.\n` +
    `3. Preserve formatting, paragraphs, casing, and punctuation where appropriate.\n\n` +
    `Text to translate:\n${inputText}`;

  // 4. Execute Gemini Translation with Model Fallback
  const modelsToAttempt = getModelChain();
  const startTime = Date.now();
  const failureLog: Array<{ model: string; status?: number; error: string }> = [];
  let translatedText = '';
  let successfulModel = '';

  for (const model of modelsToAttempt) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey.trim()}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      let geminiResponse = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: userPromptText }],
            },
          ],
          systemInstruction: {
            parts: [{ text: systemInstructionText }],
          },
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 4096,
          },
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Handle potential 400 from older/specific models if systemInstruction is rejected
      if (!geminiResponse.ok && geminiResponse.status === 400) {
        let err400Json: any = null;
        try {
          err400Json = await geminiResponse.clone().json();
        } catch {
          // ignore
        }
        const err400Msg = (err400Json?.error?.message || '').toLowerCase();
        if (err400Msg.includes('systeminstruction') || err400Msg.includes('unknown field')) {
          const retryController = new AbortController();
          const retryTimeoutId = setTimeout(() => retryController.abort(), 25000);
          geminiResponse = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: userPromptText }] }],
              generationConfig: { temperature: 0.1, maxOutputTokens: 4096 },
            }),
            signal: retryController.signal,
          });
          clearTimeout(retryTimeoutId);
        }
      }

      if (!geminiResponse.ok) {
        let errJson: any = null;
        try {
          errJson = await geminiResponse.json();
        } catch {
          // ignore
        }

        const errMsg = errJson?.error?.message || geminiResponse.statusText || 'Unknown error';
        const errStatus = geminiResponse.status;

        // Invalid API Key (401 or 403 API key invalid) - stop immediately
        if (errStatus === 401 || (errStatus === 403 && errMsg.toLowerCase().includes('api key'))) {
          return res.status(401).json({
            detail: `Google Gemini API key authorization failed (${errStatus}): ${errMsg}. Please verify your GEMINI_API_KEY in Vercel.`,
          });
        }

        failureLog.push({
          model,
          status: errStatus,
          error: errMsg,
        });

        // Continue to the next fallback model (e.g. 404 model not found, 429 quota/rate limit, 500/503 server error)
        continue;
      }

      const geminiData = await geminiResponse.json();
      const candidate = geminiData.candidates?.[0];
      const candidateText = candidate?.content?.parts?.[0]?.text;

      if (candidateText && candidateText.trim()) {
        translatedText = candidateText.trim();
        successfulModel = model;
        break; // Successfully translated!
      } else {
        const finishReason = candidate?.finishReason || 'EMPTY';
        failureLog.push({
          model,
          error: `Empty translation candidate returned (finishReason: ${finishReason}).`,
        });
        continue;
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        failureLog.push({
          model,
          status: 504,
          error: 'Translation request timed out after 25 seconds.',
        });
        continue;
      }
      failureLog.push({
        model,
        error: err.message || 'Network error connecting to Gemini API.',
      });
      continue;
    }
  }

  // 5. If all models fail, return comprehensive diagnostic error
  if (!translatedText) {
    const isAllRateLimited = failureLog.length > 0 && failureLog.every((f) => f.status === 429);
    const statusCode = isAllRateLimited ? 429 : 500;
    const summary = failureLog
      .map((f) => `[${f.model}${f.status ? ` (HTTP ${f.status})` : ''}: ${f.error}]`)
      .join(' | ');

    return res.status(statusCode).json({
      detail: `Translation failed across all attempted models (${modelsToAttempt.join(', ')}): ${summary}`,
    });
  }

  const processingTimeMs = Date.now() - startTime;

  return res.status(200).json({
    translated_text: translatedText,
    source_language: sourceLang,
    target_language: targetLang,
    model_used: formatModelDisplayName(successfulModel),
    processing_time_ms: processingTimeMs,
  });
}
