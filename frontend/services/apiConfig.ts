/**
 * VOXORA API Configuration
 * 
 * Production-ready backend connection configuration:
 * - Dynamically resolves the API Base URL from EXPO_PUBLIC_API_URL.
 * - Safely handles trailing slashes (e.g. "https://api.domain.com/" -> "https://api.domain.com").
 * - Supports public HTTPS endpoints on platforms like Render, Railway, Hugging Face, AWS, etc.
 * - Gracefully falls back to http://localhost:8000 for local development.
 */

function resolveBackendUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    // Strip trailing slashes to prevent double-slash in API routes
    return envUrl.replace(/\/+$/, '');
  }
  return 'http://localhost:8000';
}

export const API_CONFIG = {
  // Configurable Base URL for FastAPI backend (Production HTTPS or Localhost)
  BASE_URL: resolveBackendUrl(),

  // Timeout in milliseconds (ample time for neural beam search on CPU/GPU)
  TIMEOUT_MS: 60000,

  // Strict Real AI Mode - Mock translation disabled
  FORCE_MOCK_MODE: false,

  // Endpoints
  ENDPOINTS: {
    TRANSLATE: '/translate',
    EVALUATE: '/evaluate',
    HEALTH: '/health',
    MODELS: '/models',
  },

  // Limits
  MAX_CHARACTER_LIMIT: 5000,
  MIN_CHARACTER_LIMIT: 1,
};
