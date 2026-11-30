import { ThemeColors } from '../types';

export const DarkTheme: ThemeColors = {
  mode: 'dark',
  background: '#070B14',
  backgroundSecondary: '#0C1322',
  backgroundElevated: '#131D35',
  cardBg: 'rgba(16, 24, 46, 0.75)',
  cardBorder: 'rgba(99, 102, 241, 0.22)',
  cardBorderHover: 'rgba(129, 140, 248, 0.45)',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  accentPrimary: '#6366F1',   // Indigo
  accentSecondary: '#8B5CF6', // Violet
  accentTertiary: '#3B82F6',  // Blue
  accentGlow: 'rgba(99, 102, 241, 0.25)',
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  surfaceGlass: 'rgba(19, 29, 53, 0.65)',
  inputBg: 'rgba(10, 16, 32, 0.6)',
  tagBg: 'rgba(99, 102, 241, 0.15)',
  divider: 'rgba(255, 255, 255, 0.07)',
};

export const LightTheme: ThemeColors = {
  mode: 'light',
  background: '#F8FAFC',
  backgroundSecondary: '#F1F5F9',
  backgroundElevated: '#FFFFFF',
  cardBg: 'rgba(255, 255, 255, 0.85)',
  cardBorder: 'rgba(99, 102, 241, 0.18)',
  cardBorderHover: 'rgba(99, 102, 241, 0.35)',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  accentPrimary: '#4F46E5',   // Indigo 600
  accentSecondary: '#7C3AED', // Violet 600
  accentTertiary: '#2563EB',  // Blue 600
  accentGlow: 'rgba(79, 70, 229, 0.15)',
  borderSubtle: 'rgba(15, 23, 42, 0.08)',
  borderStrong: 'rgba(15, 23, 42, 0.15)',
  success: '#059669',
  warning: '#D97706',
  error: '#DC2626',
  surfaceGlass: 'rgba(255, 255, 255, 0.9)',
  inputBg: 'rgba(241, 245, 249, 0.8)',
  tagBg: 'rgba(79, 70, 229, 0.1)',
  divider: 'rgba(15, 23, 42, 0.08)',
};

export const GRADIENTS = {
  primary: ['#3B82F6', '#6366F1', '#8B5CF6'] as const,
  primaryLight: ['#60A5FA', '#818CF8', '#A78BFA'] as const,
  secondary: ['#6366F1', '#A855F7'] as const,
  glow: ['rgba(59, 130, 246, 0.3)', 'rgba(139, 92, 246, 0.15)', 'transparent'] as const,
  darkGlass: ['rgba(19, 29, 53, 0.85)', 'rgba(13, 20, 37, 0.95)'] as const,
  lightGlass: ['rgba(255, 255, 255, 0.95)', 'rgba(248, 250, 252, 0.9)'] as const,
};
