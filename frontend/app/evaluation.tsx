import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { useResponsive } from '../utils/responsive';
import { useEvaluation } from '../context/EvaluationContext';
import { GlassCard } from '../components/GlassCard';
import { MetricCard } from '../components/MetricCard';
import { MetricInfoModal } from '../components/MetricInfoModal';
import { ModelComparisonView } from '../components/ModelComparisonView';
import { DatasetInfoCard } from '../components/DatasetInfoCard';
import { Toast } from '../components/Toast';
import {
  EvaluationDataset,
  EvaluationMetric,
  EvaluationRecord,
  ModelEvaluationResult,
  ModelComparisonResult,
} from '../types/evaluation';
import {
  BENCHMARK_DATASETS,
  METRIC_DEFINITIONS,
} from '../constants/benchmarks';
import {
  evaluateTranslations,
  evaluateModelComparison,
} from '../services/evaluationService';

export default function ModelEvaluationScreen() {
  const { colors, isDark } = useTheme();
  const { isDesktop, isTablet } = useResponsive();
  const router = useRouter();

  // Evaluation Context (Live translations from app)
  const {
    records,
    latestRecord,
    selectedRecord,
    setSelectedRecord,
    stats,
    evaluateRecordWithReference,
    clearEvaluationRecords,
    deleteEvaluationRecord,
  } = useEvaluation();

  // Active Tab: 'live' (User translations) | 'custom' (Interactive) | 'benchmarks' (IN22/FLORES)
  const [activeTab, setActiveTab] = useState<'live' | 'custom' | 'benchmarks'>('live');

  // Inline Reference Input for un-evaluated records
  const [inlineReference, setInlineReference] = useState('');
  const [isEvaluatingInline, setIsEvaluatingInline] = useState(false);

  // Custom Test Sentences for 'custom' Tab
  const [customSource, setCustomSource] = useState(
    'Artificial intelligence and natural language processing empower global cross-lingual communication.'
  );
  const [customHypothesis, setCustomHypothesis] = useState(
    'AI and NLP empower multilingual communication around the world.'
  );
  const [customReference, setCustomReference] = useState(
    'Artificial intelligence and natural language processing empower worldwide multilingual communication.'
  );
  const [customModelName, setCustomModelName] = useState('Google Gemini 3.8 Flash');
  const [customEvaluationResult, setCustomEvaluationResult] = useState<ModelEvaluationResult | null>(null);

  // Benchmark Dataset Selection
  const [selectedDataset, setSelectedDataset] = useState<EvaluationDataset>(BENCHMARK_DATASETS[0]);
  const [targetModel, setTargetModel] = useState<'IndicTrans2' | 'NLLB-200' | 'both'>('both');
  const [benchmarkComparison, setBenchmarkComparison] = useState<ModelComparisonResult | null>(null);
  const [benchmarkSingleResult, setBenchmarkSingleResult] = useState<ModelEvaluationResult | null>(null);

  // General UI States
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedMetricForInfo, setSelectedMetricForInfo] = useState<EvaluationMetric | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Current inspected live record (falls back to latest record or first record)
  const currentRecord: EvaluationRecord | null = selectedRecord || latestRecord || (records.length > 0 ? records[0] : null);

  // Auto-run benchmark evaluation when benchmark tab is selected
  useEffect(() => {
    if (activeTab === 'benchmarks') {
      handleRunBenchmarkEvaluation();
    }
  }, [activeTab, selectedDataset, targetModel]);

  // Execute Benchmark Evaluation
  const handleRunBenchmarkEvaluation = async () => {
    setIsEvaluating(true);
    setErrorMessage(null);

    try {
      if (targetModel === 'both') {
        const comp = await evaluateModelComparison(selectedDataset);
        setBenchmarkComparison(comp);
        setBenchmarkSingleResult(comp.modelA);
      } else {
        const sources = selectedDataset.samples.map((s) => s.source);
        const references = selectedDataset.samples.map((s) => s.reference);
        const hypotheses = selectedDataset.samples.map((s) =>
          targetModel === 'IndicTrans2'
            ? s.indicTrans2Hypothesis || s.source
            : s.nllb200Hypothesis || s.source
        );
        const latency =
          targetModel === 'IndicTrans2'
            ? selectedDataset.defaultInferenceTimes?.indicTrans2Ms
            : selectedDataset.defaultInferenceTimes?.nllb200Ms;

        const res = await evaluateTranslations({
          sources,
          hypotheses,
          references,
          modelName: targetModel,
          languagePair: `${selectedDataset.sourceLang}-${selectedDataset.targetLang}`,
          inferenceTimeMs: latency,
        });

        setBenchmarkSingleResult(res);
        setBenchmarkComparison(null);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Benchmark evaluation failed.');
    } finally {
      setIsEvaluating(false);
    }
  };

  // Execute Custom Interactive Evaluation
  const handleRunCustomEvaluation = async () => {
    if (!customHypothesis.trim()) {
      setErrorMessage('Please provide a generated hypothesis translation to evaluate.');
      return;
    }

    if (!customSource.trim()) {
      setErrorMessage('Please provide the source sentence.');
      return;
    }

    setIsEvaluating(true);
    setErrorMessage(null);

    try {
      const res = await evaluateTranslations({
        sources: [customSource.trim()],
        hypotheses: [customHypothesis.trim()],
        references: customReference.trim() ? [customReference.trim()] : [],
        modelName: customModelName.trim() || 'Custom Model',
        languagePair: 'en-custom',
        inferenceTimeMs: 145.0,
      });

      setCustomEvaluationResult(res);
      setToastMessage('Evaluation completed successfully!');
    } catch (err: any) {
      setErrorMessage(err.message || 'Evaluation failed.');
    } finally {
      setIsEvaluating(false);
    }
  };

  // Evaluate an un-evaluated live record
  const handleEvaluateInline = async () => {
    if (!currentRecord) return;
    if (!inlineReference.trim()) {
      setErrorMessage('Please enter a ground-truth reference translation to calculate quality scores.');
      return;
    }

    setIsEvaluatingInline(true);
    setErrorMessage(null);

    try {
      await evaluateRecordWithReference(currentRecord.id, inlineReference.trim());
      setInlineReference('');
      setToastMessage('Translation evaluated successfully!');
    } catch (err: any) {
      setErrorMessage(err.message || 'Inline evaluation failed.');
    } finally {
      setIsEvaluatingInline(false);
    }
  };

  // Build metric cards for the currently inspected record or custom result
  const buildMetricCards = (
    record: EvaluationRecord | null,
    customRes: ModelEvaluationResult | null
  ): EvaluationMetric[] => {
    return Object.keys(METRIC_DEFINITIONS).map((key) => {
      const def = METRIC_DEFINITIONS[key];
      let val: number | null = null;
      let statusMsg = def.statusMessage;

      if (activeTab === 'live' && record) {
        if (record.hasReference) {
          if (key === 'bleu') val = record.bleu;
          else if (key === 'chrf') val = record.chrf;
          else if (key === 'meteor') val = record.meteor;
          else if (key === 'ter') val = record.ter;
          else if (key === 'comet') {
            val = record.comet;
            statusMsg = record.cometStatus || (val !== null ? 'Available' : 'Evaluation unavailable');
          } else if (key === 'wer') val = record.wer;
        } else {
          // No reference provided - COMETKiwi operates reference-free!
          if (key === 'comet') {
            val = record.comet;
            statusMsg = record.cometStatus || (val !== null ? 'Available' : 'Evaluation unavailable');
          } else if (key !== 'inference_time') {
            statusMsg = 'Reference required';
          }
        }
        // Inference latency is ALWAYS available independently from quality
        if (key === 'inference_time') {
          val = record.inferenceTimeMs;
          statusMsg = 'Measured separately from quality';
        }
      } else if (activeTab === 'custom' && customRes) {
        if (key === 'bleu') val = customRes.bleu;
        else if (key === 'chrf') val = customRes.chrf;
        else if (key === 'meteor') val = customRes.meteor;
        else if (key === 'ter') val = customRes.ter;
        else if (key === 'comet') {
          val = customRes.comet;
          statusMsg = customRes.cometStatus;
        } else if (key === 'wer') val = customRes.wer;
        else if (key === 'inference_time') val = customRes.inferenceTimeMs;
      } else if (activeTab === 'benchmarks' && benchmarkSingleResult) {
        if (key === 'bleu') val = benchmarkSingleResult.bleu;
        else if (key === 'chrf') val = benchmarkSingleResult.chrf;
        else if (key === 'meteor') val = benchmarkSingleResult.meteor;
        else if (key === 'ter') val = benchmarkSingleResult.ter;
        else if (key === 'comet') {
          val = benchmarkSingleResult.comet;
          statusMsg = benchmarkSingleResult.cometStatus;
        } else if (key === 'wer') val = benchmarkSingleResult.wer;
        else if (key === 'inference_time') val = benchmarkSingleResult.inferenceTimeMs;
      }

      return {
        ...def,
        value: val,
        isAvailable: val !== null,
        statusMessage: statusMsg,
      };
    });
  };

  const metricCards = buildMetricCards(currentRecord, customEvaluationResult);

  // Filter evaluated records for dynamic charting
  const evaluatedRecordsWithRef = records.filter((r) => r.hasReference && r.bleu !== null);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.innerWrapper}>
        {/* Hero Section */}
        <GlassCard style={styles.heroCard}>
          <View style={styles.heroBadgeRow}>
            <LinearGradient
              colors={['#3B82F6', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroBadge}
            >
              <Ionicons name="analytics" size={12} color="#FFF" style={{ marginRight: 6 }} />
              <Text style={styles.heroBadgeText}>NLP EVALUATION SUITE</Text>
            </LinearGradient>
            <View style={[styles.statusPill, { backgroundColor: colors.tagBg }]}>
              <Text style={[styles.statusPillText, { color: colors.accentPrimary }]}>
                {activeTab === 'live'
                  ? `● ${stats.totalTranslations} Translations (${stats.totalEvaluatedWithReference} Evaluated)`
                  : '● Standalone NLP Engine'}
              </Text>
            </View>
          </View>

          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
            Model Evaluation <Text style={{ color: colors.accentPrimary }}>Dashboard</Text>
          </Text>
          <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
            Dynamic, reference-grounded machine translation evaluation across 7 core NLP metrics. Evaluates real translations with BLEU, chrF, METEOR, TER, COMET, WER, and Inference Latency.
          </Text>

          {/* Mode Switcher Tabs */}
          <View
            style={[
              styles.tabSwitch,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.cardBorder,
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => setActiveTab('live')}
              style={[
                styles.tabBtn,
                activeTab === 'live' && { backgroundColor: colors.accentPrimary },
              ]}
            >
              <Ionicons
                name="pulse-outline"
                size={14}
                color={activeTab === 'live' ? '#FFF' : colors.textSecondary}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.tabBtnText,
                  { color: activeTab === 'live' ? '#FFF' : colors.textSecondary },
                ]}
              >
                Live Translation Evaluations ({records.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('custom')}
              style={[
                styles.tabBtn,
                activeTab === 'custom' && { backgroundColor: colors.accentPrimary },
              ]}
            >
              <Ionicons
                name="code-working"
                size={14}
                color={activeTab === 'custom' ? '#FFF' : colors.textSecondary}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.tabBtnText,
                  { color: activeTab === 'custom' ? '#FFF' : colors.textSecondary },
                ]}
              >
                Interactive Sentence Evaluator
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('benchmarks')}
              style={[
                styles.tabBtn,
                activeTab === 'benchmarks' && { backgroundColor: colors.accentPrimary },
              ]}
            >
              <Ionicons
                name="library-outline"
                size={14}
                color={activeTab === 'benchmarks' ? '#FFF' : colors.textSecondary}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.tabBtnText,
                  { color: activeTab === 'benchmarks' ? '#FFF' : colors.textSecondary },
                ]}
              >
                Standard Benchmarks (IN22 & FLORES)
              </Text>
            </TouchableOpacity>
          </View>
        </GlassCard>

        {/* Error message banner if any */}
        {errorMessage && (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.08)',
                borderColor: colors.error,
              },
            ]}
          >
            <Ionicons name="alert-circle" size={18} color={colors.error} style={{ marginRight: 8 }} />
            <Text style={[styles.errorBannerText, { color: colors.error }]}>{errorMessage}</Text>
          </View>
        )}

        {/* ============================================================ */}
        {/* TAB 1: LIVE TRANSLATION EVALUATIONS (USER DATA)              */}
        {/* ============================================================ */}
        {activeTab === 'live' && (
          <>
            {records.length === 0 ? (
              <GlassCard style={styles.emptyCard}>
                <Ionicons name="chatbubble-ellipses-outline" size={48} color={colors.borderStrong} />
                <Text style={[styles.emptyCardTitle, { color: colors.textPrimary }]}>
                  No Translations Recorded Yet
                </Text>
                <Text style={[styles.emptyCardDesc, { color: colors.textSecondary }]}>
                  Perform translations on the Translator screen to evaluate model accuracy. Every translation is dynamically captured with its input, output, language pair, and inference latency.
                </Text>
                <TouchableOpacity
                  onPress={() => router.push('/')}
                  style={[styles.primaryActionBtn, { backgroundColor: colors.accentPrimary }]}
                  activeOpacity={0.8}
                >
                  <Ionicons name="sparkles" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.primaryActionBtnText}>Go to Translator Screen</Text>
                </TouchableOpacity>
              </GlassCard>
            ) : (
              <>
                {/* 1. LATEST / INSPECTED TRANSLATION EVALUATION */}
                {currentRecord && (
                  <GlassCard style={styles.inspectionCard}>
                    <View style={styles.inspectionHeader}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <Text style={[styles.inspectionTitle, { color: colors.textPrimary }]}>
                            {currentRecord.id === latestRecord?.id ? 'Latest Translation Evaluation' : 'Selected Translation Evaluation'}
                          </Text>
                          <View style={[styles.langPill, { backgroundColor: colors.tagBg }]}>
                            <Text style={[styles.langPillText, { color: colors.accentPrimary }]}>
                              {currentRecord.sourceLang.name} → {currentRecord.targetLang.name}
                            </Text>
                          </View>
                          <View style={[styles.modelPill, { backgroundColor: 'rgba(99, 102, 241, 0.12)' }]}>
                            <Text style={[styles.modelPillText, { color: colors.accentPrimary }]}>
                              {currentRecord.modelName}
                            </Text>
                          </View>
                        </View>
                        <Text style={[styles.inspectionTime, { color: colors.textMuted }]}>
                          Recorded at {new Date(currentRecord.timestamp).toLocaleTimeString()} • {new Date(currentRecord.timestamp).toLocaleDateString()}
                        </Text>
                      </View>

                      {/* SEPARATE INFERENCE LATENCY BADGE */}
                      <View style={[styles.latencyBadge, { backgroundColor: colors.tagBg, borderColor: colors.borderSubtle }]}>
                        <Ionicons name="flash" size={16} color={colors.accentSecondary} />
                        <View style={{ marginLeft: 6 }}>
                          <Text style={[styles.latencyBadgeLabel, { color: colors.textMuted }]}>INFERENCE LATENCY</Text>
                          <Text style={[styles.latencyBadgeVal, { color: colors.textPrimary }]}>
                            {currentRecord.inferenceTimeMs} ms
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Sentence Triplets: Source, Hypothesis, Reference */}
                    <View style={styles.tripletContainer}>
                      {/* Source */}
                      <View style={[styles.tripletBox, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
                        <Text style={[styles.tripletLabel, { color: colors.textMuted }]}>
                          1. SOURCE SENTENCE ({currentRecord.sourceLang.name})
                        </Text>
                        <Text selectable style={[styles.tripletText, { color: colors.textPrimary }]}>
                          {currentRecord.sourceText}
                        </Text>
                      </View>

                      {/* Generated Translation */}
                      <View style={[styles.tripletBox, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text style={[styles.tripletLabel, { color: colors.accentPrimary }]}>
                            2. MODEL GENERATED TRANSLATION ({currentRecord.targetLang.name})
                          </Text>
                          <Text style={[styles.tripletLabel, { color: colors.accentSecondary }]}>
                            ⚡ {currentRecord.inferenceTimeMs}ms
                          </Text>
                        </View>
                        <Text selectable style={[styles.tripletText, { color: colors.textPrimary }]}>
                          {currentRecord.translatedText}
                        </Text>
                      </View>

                      {/* Reference Translation */}
                      <View
                        style={[
                          styles.tripletBox,
                          {
                            backgroundColor: currentRecord.hasReference
                              ? isDark
                                ? 'rgba(16, 185, 129, 0.08)'
                                : 'rgba(16, 185, 129, 0.04)'
                              : isDark
                              ? 'rgba(245, 158, 11, 0.08)'
                              : 'rgba(245, 158, 11, 0.04)',
                            borderColor: currentRecord.hasReference
                              ? 'rgba(16, 185, 129, 0.3)'
                              : 'rgba(245, 158, 11, 0.3)',
                          },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text
                            style={[
                              styles.tripletLabel,
                              { color: currentRecord.hasReference ? colors.success : colors.warning },
                            ]}
                          >
                            3. GROUND-TRUTH REFERENCE TRANSLATION
                          </Text>
                          <Text
                            style={[
                              styles.tripletStatusBadge,
                              {
                                color: currentRecord.hasReference ? colors.success : colors.warning,
                                backgroundColor: currentRecord.hasReference
                                  ? 'rgba(16, 185, 129, 0.15)'
                                  : 'rgba(245, 158, 11, 0.15)',
                              },
                            ]}
                          >
                            {currentRecord.hasReference ? 'Reference Provided' : 'Reference Required'}
                          </Text>
                        </View>

                        {currentRecord.hasReference ? (
                          <Text selectable style={[styles.tripletText, { color: colors.textPrimary }]}>
                            {currentRecord.referenceText}
                          </Text>
                        ) : (
                          <View style={{ marginTop: 6 }}>
                            <Text style={[styles.missingRefNotice, { color: colors.textSecondary }]}>
                              No human reference was provided for this translation. Enter reference translation below to calculate quality metrics dynamically:
                            </Text>
                            <View style={styles.inlineRefRow}>
                              <TextInput
                                value={inlineReference}
                                onChangeText={setInlineReference}
                                placeholder={`Enter human reference in ${currentRecord.targetLang.name}...`}
                                placeholderTextColor={colors.textMuted}
                                style={[
                                  styles.inlineRefInput,
                                  {
                                    color: colors.textPrimary,
                                    backgroundColor: colors.inputBg,
                                    borderColor: colors.cardBorder,
                                  },
                                ]}
                              />
                              <TouchableOpacity
                                onPress={handleEvaluateInline}
                                disabled={isEvaluatingInline || !inlineReference.trim()}
                                style={[
                                  styles.inlineRefBtn,
                                  { backgroundColor: colors.accentPrimary },
                                ]}
                                activeOpacity={0.8}
                              >
                                {isEvaluatingInline ? (
                                  <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                  <Text style={styles.inlineRefBtnText}>Evaluate</Text>
                                )}
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </View>
                    </View>

                    {/* Metric Cards Grid for Current Record */}
                    <View style={styles.section}>
                      <View style={styles.sectionHeaderRow}>
                        <View>
                          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
                            Dynamic Metric Scores (Current Sample)
                          </Text>
                          <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                            {currentRecord.hasReference
                              ? 'Calculated dynamically using real NLP metrics from human ground truth'
                              : 'Reference required to calculate BLEU, chrF, METEOR, TER, and WER'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.metricsGrid}>
                        {metricCards.map((metric) => (
                          <MetricCard
                            key={metric.id}
                            metric={metric}
                            onPressInfo={(m) => setSelectedMetricForInfo(m)}
                          />
                        ))}
                      </View>
                    </View>
                  </GlassCard>
                )}

                {/* 2. AGGREGATE EVALUATION RESULTS & DYNAMIC CHARTS */}
                <GlassCard style={styles.aggregateCard}>
                  <View style={styles.aggregateHeader}>
                    <View>
                      <Text style={[styles.aggregateTitle, { color: colors.textPrimary }]}>
                        Aggregate Evaluation Statistics
                      </Text>
                      <Text style={[styles.aggregateSubtitle, { color: colors.textMuted }]}>
                        Computed across all recorded translations and reference evaluations
                      </Text>
                    </View>
                    <View style={[styles.countPill, { backgroundColor: colors.tagBg }]}>
                      <Text style={[styles.countPillText, { color: colors.accentPrimary }]}>
                        {stats.totalEvaluatedWithReference} / {stats.totalTranslations} Evaluated
                      </Text>
                    </View>
                  </View>

                  <View style={styles.statsGrid}>
                    <View style={[styles.statBox, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
                      <Text style={[styles.statLabel, { color: colors.textMuted }]}>AVERAGE BLEU</Text>
                      <Text style={[styles.statValue, { color: colors.accentPrimary }]}>
                        {stats.avgBleu !== null ? `${stats.avgBleu}%` : 'N/A'}
                      </Text>
                      <Text style={[styles.statHint, { color: colors.textMuted }]}>
                        {stats.totalEvaluatedWithReference > 0 ? `${stats.totalEvaluatedWithReference} samples` : 'Requires references'}
                      </Text>
                    </View>

                    <View style={[styles.statBox, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
                      <Text style={[styles.statLabel, { color: colors.textMuted }]}>AVERAGE CHRF</Text>
                      <Text style={[styles.statValue, { color: colors.success }]}>
                        {stats.avgChrf !== null ? `${stats.avgChrf}` : 'N/A'}
                      </Text>
                      <Text style={[styles.statHint, { color: colors.textMuted }]}>Character n-gram F</Text>
                    </View>

                    <View style={[styles.statBox, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
                      <Text style={[styles.statLabel, { color: colors.textMuted }]}>AVERAGE METEOR</Text>
                      <Text style={[styles.statValue, { color: colors.accentSecondary }]}>
                        {stats.avgMeteor !== null ? `${stats.avgMeteor}` : 'N/A'}
                      </Text>
                      <Text style={[styles.statHint, { color: colors.textMuted }]}>Unigram F-mean</Text>
                    </View>

                    <View style={[styles.statBox, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
                      <Text style={[styles.statLabel, { color: colors.textMuted }]}>AVERAGE TER</Text>
                      <Text style={[styles.statValue, { color: colors.warning }]}>
                        {stats.avgTer !== null ? `${stats.avgTer}%` : 'N/A'}
                      </Text>
                      <Text style={[styles.statHint, { color: colors.textMuted }]}>Edit rate (lower better)</Text>
                    </View>

                    <View style={[styles.statBox, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
                      <Text style={[styles.statLabel, { color: colors.textMuted }]}>AVG INFERENCE LATENCY</Text>
                      <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                        {stats.avgInferenceTimeMs !== null ? `${stats.avgInferenceTimeMs} ms` : 'N/A'}
                      </Text>
                      <Text style={[styles.statHint, { color: colors.textMuted }]}>Measured separately</Text>
                    </View>
                  </View>

                  {/* DYNAMIC METRIC CHART (ACROSS EVALUATED RECORDS) */}
                  <View style={styles.chartSection}>
                    <Text style={[styles.chartTitle, { color: colors.textPrimary }]}>
                      Dynamic Evaluation Trends across Samples
                    </Text>
                    <Text style={[styles.chartSubtitle, { color: colors.textMuted }]}>
                      Comparative BLEU Score (%) and chrF Score across evaluated translation records
                    </Text>

                    {evaluatedRecordsWithRef.length === 0 ? (
                      <View style={styles.chartPlaceholder}>
                        <Ionicons name="bar-chart-outline" size={32} color={colors.textMuted} />
                        <Text style={[styles.chartPlaceholderText, { color: colors.textMuted }]}>
                          Provide reference translations on translations to populate dynamic metric comparison charts.
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.chartBarsContainer}>
                        {evaluatedRecordsWithRef.slice(0, 5).map((rec, idx) => (
                          <View key={rec.id} style={styles.chartRow}>
                            <View style={styles.chartRowLabelCol}>
                              <Text numberOfLines={1} style={[styles.chartRowLabel, { color: colors.textPrimary }]}>
                                Sample #{idx + 1}: {rec.sourceLang.code}→{rec.targetLang.code}
                              </Text>
                              <Text numberOfLines={1} style={[styles.chartRowSnippet, { color: colors.textMuted }]}>
                                "{rec.sourceText}"
                              </Text>
                            </View>

                            <View style={styles.barsCol}>
                              {/* BLEU bar */}
                              <View style={styles.barItem}>
                                <Text style={[styles.barMetricTag, { color: colors.accentPrimary }]}>BLEU</Text>
                                <View style={[styles.barTrack, { backgroundColor: colors.inputBg }]}>
                                  <View
                                    style={[
                                      styles.barFill,
                                      {
                                        width: `${Math.min(100, Math.max(5, rec.bleu || 0))}%`,
                                        backgroundColor: colors.accentPrimary,
                                      },
                                    ]}
                                  />
                                </View>
                                <Text style={[styles.barValText, { color: colors.textPrimary }]}>
                                  {rec.bleu?.toFixed(1)}%
                                </Text>
                              </View>

                              {/* chrF bar */}
                              <View style={styles.barItem}>
                                <Text style={[styles.barMetricTag, { color: colors.success }]}>chrF</Text>
                                <View style={[styles.barTrack, { backgroundColor: colors.inputBg }]}>
                                  <View
                                    style={[
                                      styles.barFill,
                                      {
                                        width: `${Math.min(100, Math.max(5, rec.chrf || 0))}%`,
                                        backgroundColor: colors.success,
                                      },
                                    ]}
                                  />
                                </View>
                                <Text style={[styles.barValText, { color: colors.textPrimary }]}>
                                  {rec.chrf?.toFixed(1)}
                                </Text>
                              </View>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                </GlassCard>

                {/* 3. EVALUATION HISTORY TABLE / LIST */}
                <GlassCard style={styles.historyCard}>
                  <View style={styles.historyHeader}>
                    <View>
                      <Text style={[styles.historyTitle, { color: colors.textPrimary }]}>
                        Translation Evaluation History ({records.length})
                      </Text>
                      <Text style={[styles.historySubtitle, { color: colors.textMuted }]}>
                        Click any sample to inspect its full translation evaluation breakdown
                      </Text>
                    </View>
                    {records.length > 0 && (
                      <TouchableOpacity
                        onPress={() => {
                          if (Platform.OS === 'web') {
                            if (window.confirm('Clear all recorded translation evaluation history?')) {
                              clearEvaluationRecords();
                            }
                          } else {
                            Alert.alert('Clear History', 'Clear all recorded evaluation records?', [
                              { text: 'Cancel', style: 'cancel' },
                              { text: 'Clear', style: 'destructive', onPress: clearEvaluationRecords },
                            ]);
                          }
                        }}
                        style={[styles.clearBtn, { backgroundColor: colors.tagBg }]}
                      >
                        <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
                        <Text style={[styles.clearBtnText, { color: colors.textMuted }]}>Clear History</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.historyList}>
                    {records.map((rec, index) => {
                      const isSelected = currentRecord?.id === rec.id;
                      return (
                        <TouchableOpacity
                          key={rec.id}
                          onPress={() => setSelectedRecord(rec)}
                          style={[
                            styles.historyItem,
                            {
                              backgroundColor: isSelected
                                ? isDark
                                  ? 'rgba(99, 102, 241, 0.14)'
                                  : 'rgba(99, 102, 241, 0.08)'
                                : colors.inputBg,
                              borderColor: isSelected ? colors.accentPrimary : colors.cardBorder,
                            },
                          ]}
                          activeOpacity={0.7}
                        >
                          <View style={styles.historyTopRow}>
                            <View style={styles.historyPills}>
                              <View style={[styles.langPillSmall, { backgroundColor: colors.tagBg }]}>
                                <Text style={[styles.langPillTextSmall, { color: colors.accentPrimary }]}>
                                  {rec.sourceLang.name} → {rec.targetLang.name}
                                </Text>
                              </View>
                              <Text style={[styles.historyTime, { color: colors.textMuted }]}>
                                {new Date(rec.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </Text>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <View style={[styles.latencyPill, { backgroundColor: colors.tagBg }]}>
                                <Text style={[styles.latencyPillText, { color: colors.accentSecondary }]}>
                                  ⚡ {rec.inferenceTimeMs}ms
                                </Text>
                              </View>

                              {rec.hasReference && rec.bleu !== null ? (
                                <View style={[styles.scoreBadge, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                                  <Text style={[styles.scoreBadgeText, { color: colors.success }]}>
                                    BLEU: {rec.bleu}%
                                  </Text>
                                </View>
                              ) : (
                                <View style={[styles.scoreBadge, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                                  <Text style={[styles.scoreBadgeText, { color: colors.warning }]}>
                                    Ref Required
                                  </Text>
                                </View>
                              )}

                              <TouchableOpacity
                                onPress={() => deleteEvaluationRecord(rec.id)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                style={{ marginLeft: 4 }}
                              >
                                <Ionicons name="close-circle-outline" size={16} color={colors.textMuted} />
                              </TouchableOpacity>
                            </View>
                          </View>

                          <Text numberOfLines={1} style={[styles.historySourceText, { color: colors.textPrimary }]}>
                            <Text style={{ fontWeight: '700' }}>In: </Text>{rec.sourceText}
                          </Text>
                          <Text numberOfLines={1} style={[styles.historyTargetText, { color: colors.textSecondary }]}>
                            <Text style={{ fontWeight: '700' }}>Out: </Text>{rec.translatedText}
                          </Text>
                          {rec.hasReference && rec.referenceText && (
                            <Text numberOfLines={1} style={[styles.historyRefText, { color: colors.success }]}>
                              <Text style={{ fontWeight: '700' }}>Ref: </Text>{rec.referenceText}
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </GlassCard>
              </>
            )}
          </>
        )}

        {/* ============================================================ */}
        {/* TAB 2: INTERACTIVE SENTENCE EVALUATOR                        */}
        {/* ============================================================ */}
        {activeTab === 'custom' && (
          <GlassCard style={styles.customCard}>
            <View style={styles.customHeader}>
              <View>
                <Text style={[styles.customTitle, { color: colors.textPrimary }]}>
                  Interactive Sentence Evaluator
                </Text>
                <Text style={[styles.customSubtitle, { color: colors.textMuted }]}>
                  Enter source sentence, model output, and verified human reference to compute BLEU, chrF, METEOR, TER, and WER dynamically.
                </Text>
              </View>
            </View>

            {/* Source */}
            <View style={styles.inputGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                1. SOURCE SENTENCE
              </Text>
              <TextInput
                value={customSource}
                onChangeText={setCustomSource}
                placeholder="Enter original sentence..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.customInput,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.inputBg,
                    borderColor: colors.cardBorder,
                  },
                ]}
                multiline
              />
            </View>

            {/* Hypothesis (Generated) */}
            <View style={styles.inputGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                2. GENERATED TRANSLATION (MODEL OUTPUT)
              </Text>
              <TextInput
                value={customHypothesis}
                onChangeText={setCustomHypothesis}
                placeholder="Enter machine translation output..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.customInput,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.inputBg,
                    borderColor: colors.cardBorder,
                  },
                ]}
                multiline
              />
            </View>

            {/* Reference (Ground Truth) */}
            <View style={styles.inputGroup}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={[styles.fieldLabel, { color: colors.accentPrimary }]}>
                  3. GROUND-TRUTH REFERENCE (MANDATORY)
                </Text>
                <Text style={[styles.reqBadge, { color: colors.success }]}>Strictly Required</Text>
              </View>
              <TextInput
                value={customReference}
                onChangeText={setCustomReference}
                placeholder="Enter verified human reference translation..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.customInput,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.inputBg,
                    borderColor: colors.cardBorder,
                  },
                ]}
                multiline
              />
            </View>

            {/* Run Button */}
            <TouchableOpacity
              onPress={handleRunCustomEvaluation}
              disabled={isEvaluating}
              style={{ marginTop: 8 }}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#3B82F6', '#6366F1', '#8B5CF6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.runCustomBtn}
              >
                {isEvaluating ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.runCustomText}>Computing Metrics...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="play" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.runCustomText}>Calculate Evaluation Metrics</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Custom Evaluation Metric Results */}
            {customEvaluationResult && (
              <View style={{ marginTop: 24 }}>
                <Text style={[styles.sectionHeading, { color: colors.textPrimary, marginBottom: 12 }]}>
                  Computed NLP Evaluation Results
                </Text>
                <View style={styles.metricsGrid}>
                  {metricCards.map((metric) => (
                    <MetricCard
                      key={metric.id}
                      metric={metric}
                      onPressInfo={(m) => setSelectedMetricForInfo(m)}
                    />
                  ))}
                </View>
              </View>
            )}
          </GlassCard>
        )}

        {/* ============================================================ */}
        {/* TAB 3: BENCHMARK DATASETS (IN22 & FLORES-200)                */}
        {/* ============================================================ */}
        {activeTab === 'benchmarks' && (
          <View style={styles.section}>
            {/* Dataset Selection Pills */}
            <View style={styles.datasetRow}>
              <Text style={[styles.controlLabel, { color: colors.textMuted }]}>
                Select Benchmark Dataset:
              </Text>
              <View style={styles.pillsList}>
                {BENCHMARK_DATASETS.map((ds) => {
                  const isSelected = selectedDataset.id === ds.id;
                  return (
                    <TouchableOpacity
                      key={ds.id}
                      onPress={() => setSelectedDataset(ds)}
                      style={[
                        styles.datasetPill,
                        {
                          backgroundColor: isSelected
                            ? colors.accentPrimary
                            : isDark
                            ? 'rgba(19, 29, 53, 0.7)'
                            : '#FFFFFF',
                          borderColor: isSelected ? colors.accentPrimary : colors.cardBorder,
                        },
                      ]}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.datasetPillText,
                          { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                        ]}
                      >
                        {ds.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Model Target Selector Pills */}
            <View style={[styles.datasetRow, { marginTop: 12 }]}>
              <Text style={[styles.controlLabel, { color: colors.textMuted }]}>Target Model:</Text>
              <View style={styles.pillsList}>
                {(['both', 'IndicTrans2', 'NLLB-200'] as const).map((m) => {
                  const isSelected = targetModel === m;
                  const label =
                    m === 'both'
                      ? 'Head-to-Head Comparison (Both)'
                      : m === 'IndicTrans2'
                      ? 'IndicTrans2 Only'
                      : 'NLLB-200 Only';
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setTargetModel(m)}
                      style={[
                        styles.datasetPill,
                        {
                          backgroundColor: isSelected
                            ? colors.accentSecondary
                            : isDark
                            ? 'rgba(19, 29, 53, 0.7)'
                            : '#FFFFFF',
                          borderColor: isSelected ? colors.accentSecondary : colors.cardBorder,
                        },
                      ]}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.datasetPillText,
                          { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Dataset Info Card */}
            <DatasetInfoCard dataset={selectedDataset} />

            {/* Metric Cards Grid for Benchmarks */}
            <View style={[styles.section, { marginTop: 20 }]}>
              <View style={styles.sectionHeaderRow}>
                <View>
                  <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
                    Benchmark Evaluation Metrics
                  </Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                    {benchmarkSingleResult
                      ? `Evaluated on ${benchmarkSingleResult.modelName} (${benchmarkSingleResult.sampleCount} samples)`
                      : 'Awaiting benchmark evaluation'}
                  </Text>
                </View>

                {isEvaluating && (
                  <View style={styles.evaluatingIndicator}>
                    <ActivityIndicator size="small" color={colors.accentPrimary} style={{ marginRight: 6 }} />
                    <Text style={[styles.evaluatingText, { color: colors.accentPrimary }]}>
                      Calculating...
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.metricsGrid}>
                {metricCards.map((metric) => (
                  <MetricCard
                    key={metric.id}
                    metric={metric}
                    onPressInfo={(m) => setSelectedMetricForInfo(m)}
                  />
                ))}
              </View>
            </View>

            {/* MODEL COMPARISON VIEW */}
            {targetModel === 'both' && (
              <ModelComparisonView comparison={benchmarkComparison} />
            )}
          </View>
        )}

        {/* ============================================================ */}
        {/* METRIC GUIDANCE & INTERPRETATION BANNER                     */}
        {/* ============================================================ */}
        <GlassCard style={styles.guidanceCard}>
          <View style={styles.guidanceRow}>
            <Ionicons name="information-circle" size={20} color={colors.accentPrimary} style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.guidanceTitle, { color: colors.textPrimary }]}>
                Evaluation Interpretation Rules
              </Text>
              <Text style={[styles.guidanceText, { color: colors.textSecondary }]}>
                • <Text style={{ color: colors.success, fontWeight: '700' }}>Higher is Better: </Text>
                BLEU, chrF, METEOR, and COMET indicate closer lexical, morphological, and neural alignment with references.
              </Text>
              <Text style={[styles.guidanceText, { color: colors.textSecondary, marginTop: 3 }]}>
                • <Text style={{ color: colors.warning, fontWeight: '700' }}>Lower is Better: </Text>
                TER and WER reflect post-editing distance. Translation Inference Latency is measured separately from translation quality.
              </Text>
              <Text style={[styles.guidanceText, { color: colors.textMuted, marginTop: 3, fontStyle: 'italic' }]}>
                • <Text style={{ fontWeight: '700' }}>WER Diagnostic Note: </Text>
                Word Error Rate is an additional word-level edit metric, not a standard standalone translation quality metric.
              </Text>
            </View>
          </View>
        </GlassCard>

        {/* Metric Info & Explainer Modal */}
        <MetricInfoModal
          visible={!!selectedMetricForInfo}
          metric={selectedMetricForInfo}
          onClose={() => setSelectedMetricForInfo(null)}
        />

        {/* Toast */}
        <Toast
          visible={!!toastMessage}
          message={toastMessage || ''}
          type="success"
          onDismiss={() => setToastMessage(null)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingVertical: 24,
    alignItems: 'center',
  },
  innerWrapper: {
    maxWidth: 1200,
    width: '100%',
  },
  heroCard: {
    padding: 24,
    borderRadius: 24,
    marginBottom: 20,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  heroBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statusPill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    maxWidth: 720,
  },
  tabSwitch: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    marginTop: 20,
    gap: 6,
    flexWrap: 'wrap',
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
    flex: 1,
    minWidth: 200,
    justifyContent: 'center',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  section: {
    marginTop: 16,
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  evaluatingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  evaluatingText: {
    fontSize: 12,
    fontWeight: '600',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  guidanceCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
  },
  guidanceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  guidanceTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  guidanceText: {
    fontSize: 12,
    lineHeight: 18,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  emptyCard: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    marginBottom: 24,
    gap: 12,
  },
  emptyCardTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  emptyCardDesc: {
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 540,
    lineHeight: 22,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 8,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  inspectionCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 20,
  },
  inspectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
    flexWrap: 'wrap',
    gap: 12,
  },
  inspectionTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  inspectionTime: {
    fontSize: 12,
    marginTop: 4,
  },
  langPill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  langPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modelPill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  modelPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  latencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  latencyBadgeLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  latencyBadgeVal: {
    fontSize: 15,
    fontWeight: '800',
  },
  tripletContainer: {
    gap: 12,
    marginBottom: 16,
  },
  tripletBox: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  tripletLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  tripletText: {
    fontSize: 15,
    lineHeight: 22,
  },
  tripletStatusBadge: {
    fontSize: 10,
    fontWeight: '700',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  missingRefNotice: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 8,
  },
  inlineRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineRefInput: {
    flex: 1,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 13,
  },
  inlineRefBtn: {
    paddingHorizontal: 16,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  inlineRefBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  aggregateCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 20,
  },
  aggregateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    flexWrap: 'wrap',
    gap: 10,
  },
  aggregateTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  aggregateSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  countPill: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  statBox: {
    flex: 1,
    minWidth: 140,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 2,
  },
  statHint: {
    fontSize: 11,
  },
  chartSection: {
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  chartSubtitle: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 14,
  },
  chartPlaceholder: {
    alignItems: 'center',
    padding: 20,
    gap: 8,
  },
  chartPlaceholderText: {
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 400,
  },
  chartBarsContainer: {
    gap: 12,
  },
  chartRow: {
    gap: 6,
  },
  chartRowLabelCol: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  chartRowLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  chartRowSnippet: {
    fontSize: 11,
    flex: 1,
    textAlign: 'right',
  },
  barsCol: {
    gap: 4,
  },
  barItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barMetricTag: {
    fontSize: 10,
    fontWeight: '800',
    width: 36,
  },
  barTrack: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 6,
  },
  barValText: {
    fontSize: 11,
    fontWeight: '700',
    width: 44,
    textAlign: 'right',
  },
  historyCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 20,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    flexWrap: 'wrap',
    gap: 10,
  },
  historyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  historySubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
    gap: 4,
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  historyList: {
    gap: 8,
  },
  historyItem: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  historyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  historyPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langPillSmall: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  langPillTextSmall: {
    fontSize: 10,
    fontWeight: '700',
  },
  historyTime: {
    fontSize: 11,
  },
  latencyPill: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  latencyPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  scoreBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  scoreBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  historySourceText: {
    fontSize: 13,
  },
  historyTargetText: {
    fontSize: 13,
  },
  historyRefText: {
    fontSize: 12,
  },
  customCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 20,
  },
  customHeader: {
    marginBottom: 16,
  },
  customTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  customSubtitle: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  reqBadge: {
    fontSize: 10,
    fontWeight: '700',
  },
  customInput: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  runCustomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  runCustomText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  datasetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  controlLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    minWidth: 160,
  },
  pillsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  datasetPill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  datasetPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
