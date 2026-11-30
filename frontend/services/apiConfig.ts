/**
 * VOXORA API Configuration
 * 
 * Vercel Serverless & Production Web Configuration:
 * - On Web (Vercel production or local with proxy):
 *   Resolves to a relative base URL (""), automatically routing requests to the
 *   same-origin Vercel serverless functions (/api/translate, /api/evaluate).
 *   This eliminates CORS issues and ensures seamless deployment on any Vercel domain.
 * - If EXPO_PUBLIC_API_URL is explicitly set (e.g., custom domain or mobile build):
 *   Uses that URL after safely stripping trailing slashes.
 * - On Native Mobile (Android/iOS):
 *   Uses EXPO_PUBLIC_API_URL (pointing to your deployed Vercel domain),
 *   falling back to Android emulator localhost (http://10.0.2.2:3000) for local dev.
 */

import { Platform } from 'react-native';

function resolveBackendUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    // Strip trailing slashes to prevent double-slash in API routes
    return envUrl.replace(/\/+$/, '');
  }

  // On Web: use relative paths for same-origin Vercel Serverless Functions
  if (Platform.OS === 'web') {
    return '';
  }

  // Android emulator localhost fallback for native mobile development
  return 'http://10.0.2.2:3000';
}

export const API_CONFIG = {
  // Configurable Base URL (relative on web, absolute on native)
  BASE_URL: resolveBackendUrl(),

  // Timeout in milliseconds (ample time for Gemini AI translation)
  TIMEOUT_MS: 30000,

  // Strict Real AI Mode - Mock translation disabled
  FORCE_MOCK_MODE: false,

  // Endpoints mapped to Vercel Serverless Functions
  ENDPOINTS: {
    TRANSLATE: '/api/translate',
    EVALUATE: '/api/evaluate',
    HEALTH: '/api/health',
    MODELS: '/api/models',
  },

  // Limits
  MAX_CHARACTER_LIMIT: 5000,
  MIN_CHARACTER_LIMIT: 1,
};
