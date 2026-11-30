/**
 * VOXORA - Vercel Serverless Health Check API
 * File: api/health.ts
 */

interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: any) => void;
  setHeader: (name: string, value: string) => ApiResponse;
  end: (data?: any) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const hasApiKey = Boolean(
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GENAI_API_KEY
  );

  return res.status(200).json({
    status: 'online',
    service: 'VOXORA Multilingual Translation API',
    engine: 'Google Gemini',
    gemini_key_configured: hasApiKey,
    primary_model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    fallback_model: 'gemini-3.5-flash-lite',
    supported_languages: 17,
    runtime: 'Vercel Serverless (Node.js)',
  });
}
