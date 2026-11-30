import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { GlassCard } from './GlassCard';
import { EvaluationDataset } from '../types/evaluation';

interface DatasetInfoCardProps {
  dataset: EvaluationDataset;
}

export const DatasetInfoCard: React.FC<DatasetInfoCardProps> = ({ dataset }) => {
  const { colors, isDark } = useTheme();

  return (
    <GlassCard style={styles.card}>
      <View style={styles.row}>
        {/* Dataset Badge & Name */}
        <View style={styles.leftCol}>
          <View style={styles.badgeRow}>
            <View style={[styles.datasetBadge, { backgroundColor: colors.tagBg }]}>
              <Ionicons name="folder-open" size={12} color={colors.accentPrimary} style={{ marginRight: 4 }} />
              <Text style={[styles.badgeText, { color: colors.accentPrimary }]}>BENCHMARK DATASET</Text>
            </View>
            <View
              style={[
                styles.verifiedBadge,
                {
                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                  borderColor: 'rgba(16, 185, 129, 0.3)',
                },
              ]}
            >
              <Ionicons name="checkmark-done" size={12} color={colors.success} style={{ marginRight: 4 }} />
              <Text style={[styles.verifiedText, { color: colors.success }]}>Human References Verified</Text>
            </View>
          </View>

          <Text style={[styles.datasetTitle, { color: colors.textPrimary }]}>{dataset.name}</Text>
          <Text style={[styles.datasetDesc, { color: colors.textSecondary }]}>{dataset.description}</Text>
        </View>

        {/* Dataset Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statPill, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Language Pair</Text>
            <Text style={[styles.statVal, { color: colors.textPrimary }]}>
              {dataset.sourceLangName} → {dataset.targetLangName}
            </Text>
          </View>

          <View style={[styles.statPill, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Domain</Text>
            <Text style={[styles.statVal, { color: colors.textPrimary }]}>{dataset.domain}</Text>
          </View>

          <View style={[styles.statPill, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Sample Count</Text>
            <Text style={[styles.statVal, { color: colors.accentPrimary }]}>
              {dataset.samples.length} sentences
            </Text>
          </View>
        </View>
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 20,
  },
  row: {
    flexDirection: 'column',
    gap: 14,
  },
  leftCol: {
    gap: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  datasetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: '700',
  },
  datasetTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  datasetDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  statPill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 130,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statVal: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
});
