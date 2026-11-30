import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  EvaluationRecord,
  EvaluationAggregateStats,
} from '../types/evaluation';
import { Language } from '../types';
import { evaluateTranslations } from '../services/evaluationService';

export interface RecordTranslationParams {
  sourceText: string;
  translatedText: string;
  referenceText?: string;
  sourceLang: Language;
  targetLang: Language;
  modelName: string;
  inferenceTimeMs: number;
}

interface EvaluationContextType {
  records: EvaluationRecord[];
  latestRecord: EvaluationRecord | null;
  selectedRecord: EvaluationRecord | null;
  stats: EvaluationAggregateStats;
  isEvaluating: boolean;
  recordTranslation: (params: RecordTranslationParams) => Promise<EvaluationRecord>;
  evaluateRecordWithReference: (recordId: string, referenceText: string) => Promise<EvaluationRecord>;
  setSelectedRecord: (record: EvaluationRecord | null) => void;
  clearEvaluationRecords: () => Promise<void>;
  deleteEvaluationRecord: (id: string) => Promise<void>;
}

const EVALUATION_STORAGE_KEY = '@lingua_ai_evaluation_records_v2';
const MAX_RECORDS = 50;

function computeStats(records: EvaluationRecord[]): EvaluationAggregateStats {
  const totalTranslations = records.length;
  const withRefs = records.filter((r) => r.hasReference && r.bleu !== null);
  const totalEvaluatedWithReference = withRefs.length;

  if (totalTranslations === 0) {
    return {
      totalTranslations: 0,
      totalEvaluatedWithReference: 0,
      avgInferenceTimeMs: null,
      avgBleu: null,
      avgChrf: null,
      avgMeteor: null,
      avgTer: null,
      avgWer: null,
    };
  }

  const avgInferenceTimeMs = Number(
    (records.reduce((acc, r) => acc + (r.inferenceTimeMs || 0), 0) / totalTranslations).toFixed(1)
  );

  if (totalEvaluatedWithReference === 0) {
    return {
      totalTranslations,
      totalEvaluatedWithReference: 0,
      avgInferenceTimeMs,
      avgBleu: null,
      avgChrf: null,
      avgMeteor: null,
      avgTer: null,
      avgWer: null,
    };
  }

  const avgBleu = Number(
    (withRefs.reduce((acc, r) => acc + (r.bleu || 0), 0) / totalEvaluatedWithReference).toFixed(2)
  );
  const avgChrf = Number(
    (withRefs.reduce((acc, r) => acc + (r.chrf || 0), 0) / totalEvaluatedWithReference).toFixed(2)
  );
  const avgMeteor = Number(
    (withRefs.reduce((acc, r) => acc + (r.meteor || 0), 0) / totalEvaluatedWithReference).toFixed(3)
  );
  const avgTer = Number(
    (withRefs.reduce((acc, r) => acc + (r.ter || 0), 0) / totalEvaluatedWithReference).toFixed(2)
  );
  const avgWer = Number(
    (withRefs.reduce((acc, r) => acc + (r.wer || 0), 0) / totalEvaluatedWithReference).toFixed(2)
  );

  return {
    totalTranslations,
    totalEvaluatedWithReference,
    avgInferenceTimeMs,
    avgBleu,
    avgChrf,
    avgMeteor,
    avgTer,
    avgWer,
  };
}

const EvaluationContext = createContext<EvaluationContextType>({
  records: [],
  latestRecord: null,
  selectedRecord: null,
  stats: computeStats([]),
  isEvaluating: false,
  recordTranslation: async () => ({} as EvaluationRecord),
  evaluateRecordWithReference: async () => ({} as EvaluationRecord),
  setSelectedRecord: () => {},
  clearEvaluationRecords: async () => {},
  deleteEvaluationRecord: async () => {},
});

export const EvaluationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [records, setRecords] = useState<EvaluationRecord[]>([]);
  const [latestRecord, setLatestRecord] = useState<EvaluationRecord | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<EvaluationRecord | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);

  // Load persisted records on startup
  useEffect(() => {
    const loadRecords = async () => {
      try {
        const saved = await AsyncStorage.getItem(EVALUATION_STORAGE_KEY);
        if (saved) {
          const parsed: EvaluationRecord[] = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRecords(parsed);
            setLatestRecord(parsed[0]);
            setSelectedRecord(parsed[0]);
          }
        }
      } catch (err) {
        console.warn('Failed to load evaluation records', err);
      }
    };
    loadRecords();
  }, []);

  const persistRecords = async (newRecords: EvaluationRecord[]) => {
    setRecords(newRecords);
    try {
      await AsyncStorage.setItem(EVALUATION_STORAGE_KEY, JSON.stringify(newRecords));
    } catch (err) {
      console.warn('Failed to save evaluation records', err);
    }
  };

  /**
   * Records a new translation and dynamically computes evaluation metrics
   * when a reference is provided. Never fabricates scores if reference is missing.
   */
  const recordTranslation = async (params: RecordTranslationParams): Promise<EvaluationRecord> => {
    const {
      sourceText,
      translatedText,
      referenceText,
      sourceLang,
      targetLang,
      modelName,
      inferenceTimeMs,
    } = params;

    const trimmedRef = referenceText ? referenceText.trim() : '';
    const hasReference = Boolean(trimmedRef && trimmedRef.length > 0);

    let bleu: number | null = null;
    let chrf: number | null = null;
    let meteor: number | null = null;
    let ter: number | null = null;
    let comet: number | null = null;
    let cometStatus = 'Evaluation unavailable';
    let wer: number | null = null;
    let evaluatedViaApi = false;

    setIsEvaluating(true);
    try {
      const evalResult = await evaluateTranslations({
        sources: [sourceText],
        hypotheses: [translatedText],
        references: hasReference ? [trimmedRef] : [],
        modelName,
        languagePair: `${sourceLang.code}-${targetLang.code}`,
        inferenceTimeMs,
      });

      bleu = evalResult.bleu;
      chrf = evalResult.chrf;
      meteor = evalResult.meteor;
      ter = evalResult.ter;
      comet = evalResult.comet;
      cometStatus = evalResult.cometStatus;
      wer = evalResult.wer;
      evaluatedViaApi = evalResult.evaluatedViaApi;
    } catch (err) {
      console.warn('Evaluation calculation failed:', err);
    } finally {
      setIsEvaluating(false);
    }

    const newRecord: EvaluationRecord = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
      sourceText: sourceText.trim(),
      translatedText: translatedText.trim(),
      referenceText: hasReference ? trimmedRef : undefined,
      sourceLang,
      targetLang,
      modelName,
      inferenceTimeMs,
      hasReference,
      bleu,
      chrf,
      meteor,
      ter,
      comet,
      cometStatus,
      wer,
      evaluatedViaApi,
    };

    const updated = [newRecord, ...records.filter((r) => r.id !== newRecord.id)].slice(0, MAX_RECORDS);
    await persistRecords(updated);
    setLatestRecord(newRecord);
    setSelectedRecord(newRecord);

    return newRecord;
  };

  /**
   * Evaluates an existing un-evaluated record when the user enters a reference post-translation.
   */
  const evaluateRecordWithReference = async (
    recordId: string,
    referenceText: string
  ): Promise<EvaluationRecord> => {
    const trimmedRef = referenceText.trim();
    if (!trimmedRef) {
      throw new Error('Reference translation cannot be empty.');
    }

    const existing = records.find((r) => r.id === recordId);
    if (!existing) {
      throw new Error('Record not found.');
    }

    setIsEvaluating(true);
    try {
      const evalResult = await evaluateTranslations({
        sources: [existing.sourceText],
        hypotheses: [existing.translatedText],
        references: [trimmedRef],
        modelName: existing.modelName,
        languagePair: `${existing.sourceLang.code}-${existing.targetLang.code}`,
        inferenceTimeMs: existing.inferenceTimeMs,
      });

      const updatedRecord: EvaluationRecord = {
        ...existing,
        referenceText: trimmedRef,
        hasReference: true,
        bleu: evalResult.bleu,
        chrf: evalResult.chrf,
        meteor: evalResult.meteor,
        ter: evalResult.ter,
        comet: evalResult.comet,
        cometStatus: evalResult.cometStatus,
        wer: evalResult.wer,
        evaluatedViaApi: evalResult.evaluatedViaApi,
        timestamp: Date.now(),
      };

      const updated = records.map((r) => (r.id === recordId ? updatedRecord : r));
      await persistRecords(updated);
      setLatestRecord(updatedRecord);
      setSelectedRecord(updatedRecord);

      return updatedRecord;
    } finally {
      setIsEvaluating(false);
    }
  };

  const clearEvaluationRecords = async () => {
    await persistRecords([]);
    setLatestRecord(null);
    setSelectedRecord(null);
  };

  const deleteEvaluationRecord = async (id: string) => {
    const updated = records.filter((r) => r.id !== id);
    await persistRecords(updated);
    if (latestRecord?.id === id) {
      setLatestRecord(updated[0] || null);
    }
    if (selectedRecord?.id === id) {
      setSelectedRecord(updated[0] || null);
    }
  };

  const stats = computeStats(records);

  return (
    <EvaluationContext.Provider
      value={{
        records,
        latestRecord,
        selectedRecord,
        stats,
        isEvaluating,
        recordTranslation,
        evaluateRecordWithReference,
        setSelectedRecord,
        clearEvaluationRecords,
        deleteEvaluationRecord,
      }}
    >
      {children}
    </EvaluationContext.Provider>
  );
};

export const useEvaluation = () => useContext(EvaluationContext);
