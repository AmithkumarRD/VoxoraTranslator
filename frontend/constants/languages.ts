import { Language } from '../types';

export const AUTO_DETECT_LANGUAGE: Language = {
  code: 'auto',
  name: 'Auto Detect',
  nativeName: 'Auto Detect',
  category: 'auto',
  flag: '✨',
};

export const INDIAN_LANGUAGES: Language[] = [
  { code: 'en', name: 'English', nativeName: 'English', category: 'indian', flag: '🇬🇧', script: 'Latin' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', category: 'indian', flag: '🇮🇳', script: 'Devanagari' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', category: 'indian', flag: '🇮🇳', script: 'Kannada' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', category: 'indian', flag: '🇮🇳', script: 'Tamil' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', category: 'indian', flag: '🇮🇳', script: 'Telugu' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', category: 'indian', flag: '🇮🇳', script: 'Malayalam' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', category: 'indian', flag: '🇮🇳', script: 'Devanagari' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', category: 'indian', flag: '🇮🇳', script: 'Bengali' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', category: 'indian', flag: '🇮🇳', script: 'Gujarati' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', category: 'indian', flag: '🇮🇳', script: 'Gurmukhi' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', category: 'indian', flag: '🇮🇳', script: 'Perso-Arabic' },
];

export const INTERNATIONAL_LANGUAGES: Language[] = [
  { code: 'fr', name: 'French', nativeName: 'Français', category: 'international', flag: '🇫🇷', script: 'Latin' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', category: 'international', flag: '🇪🇸', script: 'Latin' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', category: 'international', flag: '🇩🇪', script: 'Latin' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', category: 'international', flag: '🇯🇵', script: 'Kanji/Kana' },
  { code: 'zh', name: 'Chinese', nativeName: '中文 (简体)', category: 'international', flag: '🇨🇳', script: 'Han' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', category: 'international', flag: '🇸🇦', script: 'Arabic' },
];

// Single shared language configuration for both source and target selectors
export const SUPPORTED_LANGUAGES: Language[] = [
  ...INDIAN_LANGUAGES,
  ...INTERNATIONAL_LANGUAGES,
];

export const ALL_SUPPORTED_LANGUAGES: Language[] = SUPPORTED_LANGUAGES;
export const SOURCE_LANGUAGES: Language[] = SUPPORTED_LANGUAGES;
export const TARGET_LANGUAGES: Language[] = SUPPORTED_LANGUAGES;

export function getLanguageByCode(code: string): Language {
  if (code === 'auto') return AUTO_DETECT_LANGUAGE;
  const found = ALL_SUPPORTED_LANGUAGES.find((lang) => lang.code.toLowerCase() === code.toLowerCase());
  return found || {
    code,
    name: code.toUpperCase(),
    nativeName: code.toUpperCase(),
    category: 'international',
    flag: '🌐',
  };
}
