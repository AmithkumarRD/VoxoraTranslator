import { Language } from './index';

export type MetricDirection = 'higher_is_better' | 'lower_is_better';

export interface EvaluationRecord {
  id: string;
  timestamp: number;
  sourceText: string;
  translatedText: string;
  referenceText?: string;
  sourceLang: Language;
  targetLang: Language;
  modelName: string;
  inferenceTimeMs: number;
  hasReference: boolean;
  bleu: number | null;
  chrf: number | null;
  meteor: number | null;
  ter: number | null;
  comet: number | null;
  cometStatus?: string;
  wer: number | null;
  evaluatedViaApi: boolean;
}

export interface EvaluationAggregateStats {
  totalTranslations: number;
  totalEvaluatedWithReference: number;
  avgInferenceTimeMs: number | null;
  avgBleu: number | null;
  avgChrf: number | null;
  avgMeteor: number | null;
  avgTer: number | null;
  avgWer: number | null;
}

export interface EvaluationMetric {
  id: 'bleu' | 'chrf' | 'meteor' | 'ter' | 'comet' | 'wer' | 'inference_time';
  name: string;
  shortName: string;
  value: number | null;
  unit: string;
  direction: MetricDirection;
  isAvailable: boolean;
  statusMessage: string;
  description: string;
  formula: string;
  interpretation: string;
  isStandaloneQualityMetric: boolean;
}

export interface BenchmarkSample {
  id: string;
  source: string;
  reference: string;
  indicTrans2Hypothesis?: string;
  nllb200Hypothesis?: string;
}

export interface EvaluationDataset {
  id: string;
  name: string;
  domain: string;
  sourceLang: string;
  targetLang: string;
  sourceLangName: string;
  targetLangName: string;
  description: string;
  samples: BenchmarkSample[];
  defaultInferenceTimes?: {
    indicTrans2Ms: number;
    nllb200Ms: number;
  };
}

export interface ModelEvaluationResult {
  modelName: 'IndicTrans2' | 'NLLB-200' | string;
  languagePair: string;
  sampleCount: number;
  bleu: number | null;
  chrf: number | null;
  meteor: number | null;
  ter: number | null;
  comet: number | null;
  cometStatus: string;
  wer: number | null;
  inferenceTimeMs: number | null;
  timestamp: number;
  evaluatedViaApi: boolean;
}

export interface ModelComparisonResult {
  datasetName: string;
  languagePair: string;
  sampleCount: number;
  modelA: ModelEvaluationResult; // IndicTrans2
  modelB: ModelEvaluationResult; // NLLB-200
  timestamp: number;
}
