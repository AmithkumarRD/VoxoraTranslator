import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { GlassCard } from './GlassCard';
import { ModelComparisonResult } from '../types/evaluation';

interface ModelComparisonViewProps {
  comparison: ModelComparisonResult | null;
}

export const ModelComparisonView: React.FC<ModelComparisonViewProps> = ({ comparison }) => {
  const { colors, isDark } = useTheme();

  // Requirement 6: Only show comparison results when actual evaluation results are available
  if (!comparison) {
    return (
      <GlassCard style={styles.emptyContainer}>
        <Ionicons name="git-compare-outline" size={36} color={colors.borderStrong} />
        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
          Model Comparison Awaiting Evaluation
        </Text>
        <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
          Run evaluation on a benchmark dataset to generate a head-to-head comparison between IndicTrans2 and NLLB-200. Comparison metrics will only display when real evaluation data is computed.
        </Text>
      </GlassCard>
    );
  }

  const { modelA, modelB, datasetName, languagePair, sampleCount } = comparison;

  const metricsToCompare = [
    {
      id: 'bleu',
      name: 'BLEU Score',
      unit: '%',
      valA: modelA.bleu,
      valB: modelB.bleu,
      higherBetter: true,
      maxScale: 100,
    },
    {
      id: 'chrf',
      name: 'chrF Score',
      unit: 'pts',
      valA: modelA.chrf,
      valB: modelB.chrf,
      higherBetter: true,
      maxScale: 100,
    },
    {
      id: 'meteor',
      name: 'METEOR',
      unit: '',
      valA: modelA.meteor,
      valB: modelB.meteor,
      higherBetter: true,
      maxScale: 1.0,
    },
    {
      id: 'ter',
      name: 'Translation Edit Rate (TER)',
      unit: '%',
      valA: modelA.ter,
      valB: modelB.ter,
      higherBetter: false,
      maxScale: 100,
    },
    {
      id: 'wer',
      name: 'Word Error Rate (WER)',
      unit: '%',
      valA: modelA.wer,
      valB: modelB.wer,
      higherBetter: false,
      maxScale: 100,
    },
    {
      id: 'latency',
      name: 'Inference Latency',
      unit: 'ms',
      valA: modelA.inferenceTimeMs,
      valB: modelB.inferenceTimeMs,
      higherBetter: false,
      maxScale: Math.max(modelA.inferenceTimeMs || 500, modelB.inferenceTimeMs || 500) * 1.25,
    },
  ];

  return (
    <GlassCard style={styles.card}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="git-compare" size={18} color={colors.accentPrimary} />
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Model Comparison: IndicTrans2 vs NLLB-200
            </Text>
          </View>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Benchmark: {datasetName} • {languagePair} • {sampleCount} samples evaluated
          </Text>
        </View>

        <View style={styles.modelsLegend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#3B82F6' }]} />
            <Text style={[styles.legendText, { color: colors.textPrimary }]}>IndicTrans2</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#8B5CF6' }]} />
            <Text style={[styles.legendText, { color: colors.textPrimary }]}>NLLB-200</Text>
          </View>
        </View>
      </View>

      {/* Comparison Rows */}
      <View style={styles.metricsContainer}>
        {metricsToCompare.map((m) => {
          if (m.valA === null && m.valB === null) return null;

          const numA = m.valA ?? 0;
          const numB = m.valB ?? 0;

          // Determine winner
          const isAWinning = m.higherBetter ? numA > numB : numA < numB;
          const isBWinning = m.higherBetter ? numB > numA : numB < numA;
          const delta = Math.abs(numA - numB);

          // Bar widths relative to maxScale
          const widthA = Math.min(100, Math.max(8, (numA / m.maxScale) * 100));
          const widthB = Math.min(100, Math.max(8, (numB / m.maxScale) * 100));

          const formatVal = (v: number | null) => {
            if (v === null) return 'N/A';
            if (m.id === 'meteor') return v.toFixed(3);
            if (m.id === 'latency') return `${v.toFixed(0)} ms`;
            return `${v.toFixed(1)}${m.unit}`;
          };

          return (
            <View key={m.id} style={[styles.metricRow, { borderBottomColor: colors.borderSubtle }]}>
              {/* Row Header: Metric Name & Delta Badge */}
              <View style={styles.metricMetaRow}>
                <Text style={[styles.metricTitle, { color: colors.textPrimary }]}>{m.name}</Text>
                {delta > 0.01 && (
                  <View
                    style={[
                      styles.deltaBadge,
                      {
                        backgroundColor: isAWinning
                          ? 'rgba(59, 130, 246, 0.15)'
                          : 'rgba(139, 92, 246, 0.15)',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.deltaText,
                        { color: isAWinning ? colors.accentTertiary : colors.accentSecondary },
                      ]}
                    >
                      {isAWinning ? `+${delta.toFixed(1)} IndicTrans2` : `+${delta.toFixed(1)} NLLB-200`}
                    </Text>
                  </View>
                )}
              </View>

              {/* Model A Bar (IndicTrans2) */}
              <View style={styles.barItem}>
                <View style={styles.barLabelCol}>
                  <Text style={[styles.modelLabel, { color: '#60A5FA' }]}>IndicTrans2</Text>
                  <Text style={[styles.modelValue, { color: colors.textPrimary }]}>
                    {formatVal(m.valA)}
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: colors.inputBg }]}>
                  <LinearGradient
                    colors={['#2563EB', '#3B82F6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.barFill, { width: `${widthA}%` }]}
                  />
                </View>
              </View>

              {/* Model B Bar (NLLB-200) */}
              <View style={[styles.barItem, { marginTop: 6 }]}>
                <View style={styles.barLabelCol}>
                  <Text style={[styles.modelLabel, { color: '#A78BFA' }]}>NLLB-200</Text>
                  <Text style={[styles.modelValue, { color: colors.textPrimary }]}>
                    {formatVal(m.valB)}
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: colors.inputBg }]}>
                  <LinearGradient
                    colors={['#7C3AED', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.barFill, { width: `${widthB}%` }]}
                  />
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    marginTop: 20,
  },
  emptyContainer: {
    padding: 36,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 520,
    lineHeight: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    flexWrap: 'wrap',
    gap: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  modelsLegend: {
    flexDirection: 'row',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metricsContainer: {
    padding: 20,
    gap: 18,
  },
  metricRow: {
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  metricMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  deltaBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  deltaText: {
    fontSize: 11,
    fontWeight: '800',
  },
  barItem: {
    flexDirection: 'column',
    gap: 4,
  },
  barLabelCol: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modelLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  modelValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    width: '100%',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
});
