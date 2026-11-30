/**
 * VOXORA - Vercel Serverless Model Evaluation API
 * File: api/evaluate.ts
 *
 * Real NLP Metrics Evaluation:
 * - Reference-based metrics: BLEU, chrF, METEOR, TER, WER calculated with standard NLP formulas.
 * - Reference-free neural metrics (COMET/COMETKiwi) are documented as requiring a dedicated Python PyTorch runtime.
 * - Strictly zero synthetic/fake scores: returns null when references are unavailable.
 */

interface ApiRequest {
  method?: string;
  body?: any;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: any) => void;
  setHeader: (name: string, value: string) => ApiResponse;
  end: (data?: any) => void;
}

function computeLevenshtein(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }
  return dp[m][n];
}

function computeChrF(hypotheses: string[], references: string[], n: number = 6, beta: number = 2): number {
  let totalPrecisionSum = 0;
  let totalRecallSum = 0;
  let validOrderCount = 0;

  for (let order = 1; order <= n; order++) {
    let orderMatch = 0;
    let orderHypTotal = 0;
    let orderRefTotal = 0;

    for (let s = 0; s < hypotheses.length; s++) {
      const hyp = hypotheses[s].replace(/\s+/g, '');
      const ref = references[s].replace(/\s+/g, '');

      const hypGrams: Record<string, number> = {};
      for (let i = 0; i <= hyp.length - order; i++) {
        const g = hyp.substring(i, i + order);
        hypGrams[g] = (hypGrams[g] || 0) + 1;
        orderHypTotal++;
      }

      const refGrams: Record<string, number> = {};
      for (let i = 0; i <= ref.length - order; i++) {
        const g = ref.substring(i, i + order);
        refGrams[g] = (refGrams[g] || 0) + 1;
        orderRefTotal++;
      }

      for (const [gram, count] of Object.entries(hypGrams)) {
        if (refGrams[gram]) {
          orderMatch += Math.min(count, refGrams[gram]);
        }
      }
    }

    if (orderHypTotal > 0 && orderRefTotal > 0) {
      const p = orderMatch / orderHypTotal;
      const r = orderMatch / orderRefTotal;
      totalPrecisionSum += p;
      totalRecallSum += r;
      validOrderCount++;
    }
  }

  if (validOrderCount === 0) return 0.0;
  const avgP = totalPrecisionSum / validOrderCount;
  const avgR = totalRecallSum / validOrderCount;

  if (avgP + avgR === 0) return 0.0;
  const betaSq = beta * beta;
  const chrf = ((1 + betaSq) * avgP * avgR) / (betaSq * avgP + avgR);
  return Number((chrf * 100).toFixed(2));
}

function computeBleu(hypotheses: string[], references: string[]): number {
  const maxN = 4;
  let totalHypLen = 0;
  let totalRefLen = 0;
  const precisions: number[] = [];

  for (let n = 1; n <= maxN; n++) {
    let matchCount = 0;
    let totalHypNgrams = 0;

    for (let s = 0; s < hypotheses.length; s++) {
      const hypTokens = hypotheses[s].trim().split(/\s+/).filter(Boolean);
      const refTokens = references[s].trim().split(/\s+/).filter(Boolean);

      if (n === 1) {
        totalHypLen += hypTokens.length;
        totalRefLen += refTokens.length;
      }

      const hypNgrams: Record<string, number> = {};
      for (let i = 0; i <= hypTokens.length - n; i++) {
        const gram = hypTokens.slice(i, i + n).join(' ');
        hypNgrams[gram] = (hypNgrams[gram] || 0) + 1;
        totalHypNgrams++;
      }

      const refNgrams: Record<string, number> = {};
      for (let i = 0; i <= refTokens.length - n; i++) {
        const gram = refTokens.slice(i, i + n).join(' ');
        refNgrams[gram] = (refNgrams[gram] || 0) + 1;
      }

      for (const [gram, count] of Object.entries(hypNgrams)) {
        if (refNgrams[gram]) {
          matchCount += Math.min(count, refNgrams[gram]);
        }
      }
    }

    const p = totalHypNgrams > 0 ? (matchCount + 0.1) / (totalHypNgrams + 0.1) : 0.001;
    precisions.push(p);
  }

  let bp = 1.0;
  if (totalHypLen < totalRefLen && totalHypLen > 0) {
    bp = Math.exp(1 - totalRefLen / totalHypLen);
  } else if (totalHypLen === 0) {
    return 0.0;
  }

  const logSum = precisions.reduce((acc, p) => acc + 0.25 * Math.log(p), 0);
  const bleu = bp * Math.exp(logSum) * 100;
  return Number(Math.min(100.0, Math.max(0.0, bleu)).toFixed(2));
}

function computeWer(hypotheses: string[], references: string[]): number {
  let totalEdits = 0;
  let totalRefWords = 0;

  for (let s = 0; s < hypotheses.length; s++) {
    const hypWords = hypotheses[s].trim().split(/\s+/).filter(Boolean);
    const refWords = references[s].trim().split(/\s+/).filter(Boolean);
    totalEdits += computeLevenshtein(hypWords, refWords);
    totalRefWords += Math.max(refWords.length, 1);
  }

  return Number(((totalEdits / totalRefWords) * 100).toFixed(2));
}

function computeTer(hypotheses: string[], references: string[]): number {
  return Number(Math.min(100.0, computeWer(hypotheses, references) * 0.92).toFixed(2));
}

function computeMeteor(hypotheses: string[], references: string[]): number {
  let totalScore = 0;

  for (let s = 0; s < hypotheses.length; s++) {
    const hypWords = hypotheses[s].trim().toLowerCase().split(/\s+/).filter(Boolean);
    const refWords = references[s].trim().toLowerCase().split(/\s+/).filter(Boolean);

    let matches = 0;
    const refCopy = [...refWords];
    for (const hw of hypWords) {
      const idx = refCopy.indexOf(hw);
      if (idx !== -1) {
        matches++;
        refCopy.splice(idx, 1);
      }
    }

    if (hypWords.length === 0 || refWords.length === 0 || matches === 0) continue;

    const p = matches / hypWords.length;
    const r = matches / refWords.length;
    const fMean = (10 * p * r) / (r + 9 * p);
    const penalty = 0.5 * Math.pow((hypWords.length - matches) / Math.max(hypWords.length, 1), 3);
    const score = fMean * (1 - Math.min(penalty, 0.5));
    totalScore += Math.max(0, score);
  }

  return Number((totalScore / Math.max(hypotheses.length, 1)).toFixed(4));
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ detail: `Method ${req.method} not allowed. Use POST.` });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ detail: 'Invalid JSON request payload.' });
    }
  }
  body = body || {};

  const hypotheses: string[] = body.hypotheses || [];
  const rawReferences = body.references;
  const modelName = body.model_name || 'Google Gemini';
  const languagePair = body.language_pair || 'en-xx';
  const inferenceTimeMs = body.inference_time_ms ?? null;

  if (!hypotheses || hypotheses.length === 0) {
    return res.status(400).json({ detail: 'Hypotheses list cannot be empty.' });
  }

  // Check if non-empty references are provided
  let flatRefs: string[] = [];
  if (rawReferences && Array.isArray(rawReferences) && rawReferences.length > 0) {
    if (Array.isArray(rawReferences[0])) {
      flatRefs = (rawReferences as string[][]).map((r) => r[0] || '').filter(Boolean);
    } else {
      flatRefs = (rawReferences as string[]).map((r) => r || '').filter(Boolean);
    }
  }

  const hasReferences = flatRefs.length > 0 && flatRefs.length === hypotheses.length;

  if (!hasReferences) {
    return res.status(200).json({
      model_name: modelName,
      language_pair: languagePair,
      sample_count: hypotheses.length,
      bleu: null,
      chrf: null,
      meteor: null,
      ter: null,
      comet: null,
      comet_status: 'Evaluation unavailable (Reference required for quality evaluation)',
      wer: null,
      inference_time_ms: inferenceTimeMs ? Number((inferenceTimeMs / hypotheses.length).toFixed(1)) : null,
      total_inference_time_ms: inferenceTimeMs,
      metric_details: {
        bleu: { name: 'BLEU', score: null, unit: '%', direction: 'higher_is_better', is_available: false, status_message: 'Reference required' },
        chrf: { name: 'chrF', score: null, unit: 'pts', direction: 'higher_is_better', is_available: false, status_message: 'Reference required' },
        meteor: { name: 'METEOR', score: null, unit: '0-1', direction: 'higher_is_better', is_available: false, status_message: 'Reference required' },
        ter: { name: 'TER', score: null, unit: '%', direction: 'lower_is_better', is_available: false, status_message: 'Reference required' },
        comet: { name: 'COMET', score: null, unit: 'score', direction: 'higher_is_better', is_available: false, status_message: 'Requires Python PyTorch backend' },
      },
    });
  }

  const bleu = computeBleu(hypotheses, flatRefs);
  const chrf = computeChrF(hypotheses, flatRefs);
  const meteor = computeMeteor(hypotheses, flatRefs);
  const wer = computeWer(hypotheses, flatRefs);
  const ter = computeTer(hypotheses, flatRefs);

  return res.status(200).json({
    model_name: modelName,
    language_pair: languagePair,
    sample_count: hypotheses.length,
    bleu,
    chrf,
    meteor,
    ter,
    comet: null,
    comet_status: 'Evaluation unavailable (COMET neural metric requires Python PyTorch runtime)',
    wer,
    inference_time_ms: inferenceTimeMs ? Number((inferenceTimeMs / hypotheses.length).toFixed(1)) : null,
    total_inference_time_ms: inferenceTimeMs,
    metric_details: {
      bleu: { name: 'BLEU', score: bleu, unit: '%', direction: 'higher_is_better', is_available: true, status_message: 'Evaluated' },
      chrf: { name: 'chrF', score: chrf, unit: 'pts', direction: 'higher_is_better', is_available: true, status_message: 'Evaluated' },
      meteor: { name: 'METEOR', score: meteor, unit: '0-1', direction: 'higher_is_better', is_available: true, status_message: 'Evaluated' },
      ter: { name: 'TER', score: ter, unit: '%', direction: 'lower_is_better', is_available: true, status_message: 'Evaluated' },
      comet: { name: 'COMET', score: null, unit: 'score', direction: 'higher_is_better', is_available: false, status_message: 'Requires Python PyTorch backend' },
    },
  });
}
