/**
 * VOXORA - Vercel Serverless Translation API
 * File: api/translate.ts
 *
 * Real AI-Powered Translation using Google Gemini API.
 * - Secure server-side execution: GEMINI_API_KEY is never exposed to the client.
 * - Supports all 17 VOXORA Indian & International languages + Auto-Detect.
 * - Resilient model fallback (gemini-2.5-flash -> gemini-2.0-flash -> gemini-1.5-flash).
 * - Full input validation, quota/timeout handling, and CORS compliance.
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

const GEMINI_MODELS = [
  process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
];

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

  // 1. Verify Gemini API Key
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
    'You are a professional machine translation engine for the VOXORA multilingual AI platform. ' +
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
  const startTime = Date.now();
  let lastError: any = null;
  let translatedText = '';
  let successfulModel = '';

  for (const model of GEMINI_MODELS) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey.trim()}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      const geminiResponse = await fetch(endpoint, {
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

      if (!geminiResponse.ok) {
        let errJson: any = null;
        try {
          errJson = await geminiResponse.json();
        } catch {
          // ignore
        }

        const errMsg = errJson?.error?.message || geminiResponse.statusText;
        const errStatus = geminiResponse.status;

        // Model not found (404) -> fallback to next model
        if (errStatus === 404) {
          lastError = new Error(`Model ${model} not available: ${errMsg}`);
          continue;
        }

        // Quota / Rate limit (429)
        if (errStatus === 429) {
          return res.status(429).json({
            detail: `Google Gemini API quota exceeded or rate limit reached: ${errMsg}. Please check your Google AI Studio plan.`,
          });
        }

        // Invalid API Key (400 or 403)
        if (errStatus === 401 || errStatus === 403) {
          return res.status(401).json({
            detail: `Google Gemini API key authorization failed (${errStatus}): ${errMsg}. Please verify your GEMINI_API_KEY.`,
          });
        }

        lastError = new Error(`Gemini API error (${errStatus}): ${errMsg}`);
        continue;
      }

      const geminiData = await geminiResponse.json();
      const candidate = geminiData.candidates?.[0];
      const candidateText = candidate?.content?.parts?.[0]?.text;

      if (candidateText && candidateText.trim()) {
        translatedText = candidateText.trim();
        successfulModel = model;
        break;
      } else {
        lastError = new Error('Gemini API returned an empty response candidate.');
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return res.status(504).json({ detail: 'Translation request timed out after 25 seconds.' });
      }
      lastError = err;
    }
  }

  if (!translatedText) {
    const errorMsg = lastError?.message || 'Failed to generate translation via Gemini API.';
    return res.status(500).json({ detail: `Translation failed: ${errorMsg}` });
  }

  const processingTimeMs = Date.now() - startTime;

  // Format model display name
  const modelDisplayName = successfulModel.includes('2.5')
    ? 'Google Gemini 2.5 Flash'
    : successfulModel.includes('2.0')
    ? 'Google Gemini 2.0 Flash'
    : 'Google Gemini 1.5 Flash';

  return res.status(200).json({
    translated_text: translatedText,
    source_language: sourceLang,
    target_language: targetLang,
    model_used: modelDisplayName,
    processing_time_ms: processingTimeMs,
  });
}
