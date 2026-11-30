export type LanguageCategory = 'auto' | 'indian' | 'international';

export interface Language {
  code: string;
  name: string;
  nativeName: string;
  category: LanguageCategory;
  flag: string;
  script?: string;
}

export interface TranslationRequest {
  text: string;
  sourceLang: string; // language code or 'auto'
  targetLang: string; // language code
}

export interface TranslationResult {
  translatedText: string;
  sourceLang: Language;
  targetLang: Language;
  detectedLang?: Language;
  isMock: boolean;
  modelName: string;
  latencyMs: number;
  timestamp: number;
  characterCount: number;
}

export interface HistoryItem {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: Language;
  targetLang: Language;
  detectedLang?: Language;
  timestamp: number;
  isMock: boolean;
  isFavorite?: boolean;
}

export type ThemeMode = 'dark' | 'light';

export interface ThemeColors {
  mode: ThemeMode;
  background: string;
  backgroundSecondary: string;
  backgroundElevated: string;
  cardBg: string;
  cardBorder: string;
  cardBorderHover: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentPrimary: string;
  accentSecondary: string;
  accentTertiary: string;
  accentGlow: string;
  borderSubtle: string;
  borderStrong: string;
  success: string;
  warning: string;
  error: string;
  surfaceGlass: string;
  inputBg: string;
  tagBg: string;
  divider: string;
}
