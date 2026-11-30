import { Language, TranslationRequest, TranslationResult } from '../types';
import { getLanguageByCode, AUTO_DETECT_LANGUAGE } from '../constants/languages';
import { API_CONFIG } from './apiConfig';

/**
 * Intelligent Script-based Language Detector for Auto-Detect mode.
 * Analyzes Unicode codepoints to accurately detect scripts used by Indian and International languages.
 */
export function detectLanguageByScript(text: string): Language {
  const trimmed = text.trim();
  if (!trimmed) return getLanguageByCode('en');

  let devanagariCount = 0;
  let kannadaCount = 0;
  let tamilCount = 0;
  let teluguCount = 0;
  let malayalamCount = 0;
  let bengaliCount = 0;
  let gujaratiCount = 0;
  let gurmukhiCount = 0;
  let arabicCount = 0;
  let cjkCount = 0;
  let japaneseKanaCount = 0;
  let latinCount = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    // Devanagari (Hindi, Marathi): 0x0900 - 0x097F
    if (code >= 0x0900 && code <= 0x097f) devanagariCount++;
    // Kannada: 0x0C80 - 0x0CFF
    else if (code >= 0x0c80 && code <= 0x0cff) kannadaCount++;
    // Tamil: 0x0B80 - 0x0BFF
    else if (code >= 0x0b80 && code <= 0x0bff) tamilCount++;
    // Telugu: 0x0C00 - 0x0C7F
    else if (code >= 0x0c00 && code <= 0x0c7f) teluguCount++;
    // Malayalam: 0x0D00 - 0x0D7F
    else if (code >= 0x0d00 && code <= 0x0d7f) malayalamCount++;
    // Bengali: 0x0980 - 0x09FF
    else if (code >= 0x0980 && code <= 0x09ff) bengaliCount++;
    // Gujarati: 0x0A80 - 0x0AFF
    else if (code >= 0x0a80 && code <= 0x0aff) gujaratiCount++;
    // Gurmukhi (Punjabi): 0x0A00 - 0x0A7F
    else if (code >= 0x0a00 && code <= 0x0a7f) gurmukhiCount++;
    // Arabic / Perso-Arabic (Arabic, Urdu): 0x0600 - 0x06FF
    else if (code >= 0x0600 && code <= 0x06ff) arabicCount++;
    // Japanese Hiragana & Katakana: 0x3040 - 0x30FF
    else if (code >= 0x3040 && code <= 0x30ff) japaneseKanaCount++;
    // CJK Unified Ideographs: 0x4E00 - 0x9FFF
    else if (code >= 0x4e00 && code <= 0x9fff) cjkCount++;
    // Latin (English, French, Spanish, German): 0x0041 - 0x024F
    else if ((code >= 0x0041 && code <= 0x005a) || (code >= 0x0061 && code <= 0x007a) || (code >= 0x00c0 && code <= 0x024f)) {
      latinCount++;
    }
  }

  const counts = [
    { code: 'kn', count: kannadaCount },
    { code: 'ta', count: tamilCount },
    { code: 'te', count: teluguCount },
    { code: 'ml', count: malayalamCount },
    { code: 'bn', count: bengaliCount },
    { code: 'gu', count: gujaratiCount },
    { code: 'pa', count: gurmukhiCount },
    { code: 'hi', count: devanagariCount },
    { code: 'ar', count: arabicCount },
    { code: 'ja', count: japaneseKanaCount },
    { code: 'zh', count: cjkCount },
    { code: 'en', count: latinCount },
  ];

  counts.sort((a, b) => b.count - a.count);

  if (counts[0].count > 0) {
    return getLanguageByCode(counts[0].code);
  }

  return getLanguageByCode('en');
}

/**
 * Real AI-Powered Translation API Service.
 * Connects directly to the Python FastAPI backend hosting Meta NLLB-200 and AI4Bharat IndicTrans2.
 * 
 * Strict Error Handling Requirements:
 * - If backend is offline, shows clear actionable error.
 * - If language pair is unsupported, explains it.
 * - Never silently returns original input as a translation.
 * - Never falls back to mock translation.
 */
export async function translateText(
  request: TranslationRequest
): Promise<TranslationResult> {
  const startTime = Date.now();
  const { text, sourceLang: sourceCode, targetLang: targetCode } = request;

  // 1. Input Validation
  if (!text || !text.trim()) {
    throw new Error('Please enter text to translate.');
  }

  if (text.length > API_CONFIG.MAX_CHARACTER_LIMIT) {
    throw new Error(`Text exceeds the maximum limit of ${API_CONFIG.MAX_CHARACTER_LIMIT} characters.`);
  }

  // 2. Resolve source and target languages
  let resolvedSource: Language;
  let detected: Language | undefined;

  if (sourceCode === 'auto' || sourceCode === AUTO_DETECT_LANGUAGE.code) {
    detected = detectLanguageByScript(text);
    resolvedSource = detected;
  } else {
    resolvedSource = getLanguageByCode(sourceCode);
  }

  const resolvedTarget = getLanguageByCode(targetCode);

  // 3. Strict Check: Source and target must not be identical
  if (resolvedSource.code.toLowerCase() === resolvedTarget.code.toLowerCase()) {
    throw new Error(
      `Source and target languages are both '${resolvedSource.name}'. Please choose a different target language.`
    );
  }

  // 4. Dispatch Real Neural Translation Request to FastAPI Backend
  const endpointUrl = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.TRANSLATE}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT_MS);

  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        source_language: resolvedSource.code,
        target_language: resolvedTarget.code,
        input_text: text.trim(),
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // Handle HTTP Client/Server Error responses
    if (!response.ok) {
      let errorMessage = `Server error (${response.status}): ${response.statusText}`;
      try {
        const errorJson = await response.json();
        if (errorJson.detail) {
          errorMessage = typeof errorJson.detail === 'string' ? errorJson.detail : JSON.stringify(errorJson.detail);
        }
      } catch {
        // use default error message if response body is not JSON
      }
      throw new Error(errorMessage);
    }

    const data = await response.json();

    if (!data.translated_text || !data.translated_text.trim()) {
      throw new Error('The neural translation model returned an empty translation.');
    }

    // Strict Check: Never silently return original input as translation
    if (data.translated_text.trim() === text.trim() && text.trim().length > 3) {
      throw new Error(
        `Neural translation produced identical output for '${resolvedSource.name} → ${resolvedTarget.name}'. Please verify the input script.`
      );
    }

    const totalLatency = data.processing_time_ms ?? (Date.now() - startTime);

    return {
      translatedText: data.translated_text,
      sourceLang: resolvedSource,
      targetLang: resolvedTarget,
      detectedLang: detected,
      isMock: false,
      modelName: data.model_used || 'Meta NLLB-200 (600M)',
      latencyMs: Math.round(totalLatency),
      timestamp: Date.now(),
      characterCount: text.length,
    };
  } catch (err: any) {
    clearTimeout(timeoutId);

    // Check if network failed / backend unreachable
    const isNetworkError =
      err.name === 'AbortError' ||
      err.message?.includes('Network request failed') ||
      err.message?.includes('Failed to fetch') ||
      err.message?.includes('ECONNREFUSED');

    if (isNetworkError) {
      throw new Error(
        `Backend server is offline or unreachable at ${API_CONFIG.BASE_URL}.\n\n` +
        `• If running locally: start with 'python -m uvicorn backend.main:app --port 8000'\n` +
        `• If deployed in production: verify your backend URL in EXPO_PUBLIC_API_URL and ensure backend CORS is enabled.`
      );
    }

    // Re-throw meaningful validation or model error
    throw new Error(err.message || 'Translation failed. Please check backend connection.');
  }
}
