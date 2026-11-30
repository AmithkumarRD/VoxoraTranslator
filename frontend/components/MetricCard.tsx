import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { GlassCard } from './GlassCard';
import { EvaluationMetric } from '../types/evaluation';

interface MetricCardProps {
  metric: EvaluationMetric;
  onPressInfo: (metric: EvaluationMetric) => void;
  highlighted?: boolean;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  metric,
  onPressInfo,
  highlighted = false,
}) => {
  const { colors, isDark } = useTheme();

  const isHigherBetter = metric.direction === 'higher_is_better';
  const hasValue = metric.value !== null && metric.value !== undefined;

  // Format value display based on metric type
  const formatValue = () => {
    if (!hasValue) {
      if (metric.id === 'comet') return metric.statusMessage || 'Evaluation unavailable';
      return metric.statusMessage || 'Reference required';
    }

    if (metric.id === 'bleu' || metric.id === 'ter' || metric.id === 'wer') {
      return `${metric.value?.toFixed(1)}%`;
    }
    if (metric.id === 'chrf') {
      return `${metric.value?.toFixed(1)}`;
    }
    if (metric.id === 'meteor') {
      return `${metric.value?.toFixed(3)}`;
    }
    if (metric.id === 'comet') {
      return `${metric.value?.toFixed(4)}`;
    }
    if (metric.id === 'inference_time') {
      return `${metric.value?.toFixed(0)} ms`;
    }
    return `${metric.value}`;
  };

  return (
    <GlassCard style={[styles.card, highlighted && { borderColor: colors.accentPrimary }]}>
      {/* Top Row: Name and Info Button */}
      <View style={styles.topRow}>
        <View style={styles.nameRow}>
          <Text style={[styles.metricShortName, { color: colors.accentPrimary }]}>
            {metric.shortName}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.metricName, { color: colors.textSecondary }]}
          >
            {metric.name.split('(')[0].trim()}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => onPressInfo(metric)}
          style={[styles.infoBtn, { backgroundColor: colors.tagBg }]}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={`Learn more about ${metric.name}`}
        >
          <Ionicons
            name="information-circle-outline"
            size={16}
            color={colors.accentPrimary}
          />
        </TouchableOpacity>
      </View>

      {/* Main Score Value Display */}
      <View style={styles.valueRow}>
        <Text
          style={[
            styles.valueText,
            {
              color: hasValue ? colors.textPrimary : colors.textMuted,
              fontSize: !hasValue ? 15 : 30,
              fontWeight: hasValue ? '800' : '600',
            },
          ]}
        >
          {formatValue()}
        </Text>
      </View>

      {/* Bottom Row: Direction & Context Badge */}
      <View style={[styles.bottomRow, { borderTopColor: colors.borderSubtle }]}>
        {hasValue ? (
          <View
            style={[
              styles.directionTag,
              {
                backgroundColor: isHigherBetter
                  ? 'rgba(16, 185, 129, 0.12)'
                  : 'rgba(245, 158, 11, 0.12)',
              },
            ]}
          >
            <Ionicons
              name={isHigherBetter ? 'arrow-up' : 'arrow-down'}
              size={11}
              color={isHigherBetter ? colors.success : colors.warning}
              style={{ marginRight: 3 }}
            />
            <Text
              style={[
                styles.directionTagText,
                { color: isHigherBetter ? colors.success : colors.warning },
              ]}
            >
              {isHigherBetter ? 'Higher is better' : 'Lower is better'}
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.statusTag,
              {
                backgroundColor: colors.tagBg,
              },
            ]}
          >
            <Text style={[styles.statusTagText, { color: colors.textMuted }]}>
              {metric.id === 'comet' ? (metric.statusMessage || 'Evaluation unavailable') : 'Awaiting references'}
            </Text>
          </View>
        )}

        {metric.id === 'wer' && (
          <Text style={[styles.werNote, { color: colors.textMuted }]}>
            Diagnostic
          </Text>
        )}

        {metric.id === 'inference_time' && (
          <Text style={[styles.werNote, { color: colors.accentSecondary }]}>
            Latency
          </Text>
        )}
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 18,
    flex: 1,
    minWidth: 230,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  nameRow: {
    flex: 1,
    marginRight: 6,
  },
  metricShortName: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  metricName: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  infoBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueRow: {
    marginVertical: 8,
  },
  valueText: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
  },
  directionTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  directionTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusTag: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  werNote: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
});
