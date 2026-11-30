import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { EvaluationMetric } from '../types/evaluation';

interface MetricInfoModalProps {
  visible: boolean;
  metric: EvaluationMetric | null;
  onClose: () => void;
}

export const MetricInfoModal: React.FC<MetricInfoModalProps> = ({
  visible,
  metric,
  onClose,
}) => {
  const { colors, isDark } = useTheme();

  if (!metric) return null;

  const isHigherBetter = metric.direction === 'higher_is_better';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.modalCard,
            {
              backgroundColor: isDark ? '#0D1424' : '#FFFFFF',
              borderColor: colors.cardBorderHover,
            },
            Platform.OS === 'web' && ({
              backdropFilter: 'blur(20px)',
              maxHeight: '85vh',
            } as any),
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.borderSubtle }]}>
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                  {metric.name}
                </Text>
                <View
                  style={[
                    styles.directionPill,
                    {
                      backgroundColor: isHigherBetter
                        ? 'rgba(16, 185, 129, 0.15)'
                        : 'rgba(245, 158, 11, 0.15)',
                    },
                  ]}
                >
                  <Ionicons
                    name={isHigherBetter ? 'arrow-up' : 'arrow-down'}
                    size={12}
                    color={isHigherBetter ? colors.success : colors.warning}
                    style={{ marginRight: 4 }}
                  />
                  <Text
                    style={[
                      styles.directionText,
                      { color: isHigherBetter ? colors.success : colors.warning },
                    ]}
                  >
                    {isHigherBetter ? 'Higher is Better' : 'Lower is Better'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.metricAcronym, { color: colors.accentPrimary }]}>
                Standard Evaluation Metric • Unit: {metric.unit}
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.tagBg }]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={true}>
            {/* Description */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>
                What It Measures
              </Text>
              <Text style={[styles.sectionBody, { color: colors.textSecondary }]}>
                {metric.description}
              </Text>
            </View>

            {/* Formula */}
            <View
              style={[
                styles.formulaBox,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              <Text style={[styles.formulaLabel, { color: colors.accentPrimary }]}>
                Mathematical Formulation
              </Text>
              <Text style={[styles.formulaText, { color: colors.textPrimary }]}>
                {metric.formula}
              </Text>
            </View>

            {/* Interpretation */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>
                Interpretation & Guidelines
              </Text>
              <Text style={[styles.sectionBody, { color: colors.textSecondary }]}>
                {metric.interpretation}
              </Text>
            </View>

            {/* Important Caveat / Note for WER or COMET */}
            {metric.id === 'wer' && (
              <View
                style={[
                  styles.warningBox,
                  {
                    backgroundColor: isDark
                      ? 'rgba(245, 158, 11, 0.12)'
                      : 'rgba(245, 158, 11, 0.08)',
                    borderColor: colors.warning,
                  },
                ]}
              >
                <Ionicons
                  name="warning-outline"
                  size={18}
                  color={colors.warning}
                  style={{ marginRight: 8 }}
                />
                <Text style={[styles.warningText, { color: colors.warning }]}>
                  <Text style={{ fontWeight: '700' }}>Crucial NLP Note: </Text>
                  Word Error Rate (WER) is an additional word-level edit metric inherited from speech recognition. It is NOT a standalone machine translation quality metric. Valid lexical choices and synonyms can increase WER without hurting translation semantics.
                </Text>
              </View>
            )}

            {metric.id === 'comet' && (
              <View
                style={[
                  styles.warningBox,
                  {
                    backgroundColor: isDark
                      ? 'rgba(99, 102, 241, 0.12)'
                      : 'rgba(99, 102, 241, 0.08)',
                    borderColor: colors.accentPrimary,
                  },
                ]}
              >
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={colors.accentPrimary}
                  style={{ marginRight: 8 }}
                />
                <Text style={[styles.warningText, { color: colors.textSecondary }]}>
                  <Text style={{ fontWeight: '700', color: colors.accentPrimary }}>Neural Metric: </Text>
                  COMETKiwi uses pretrained neural weights (Unbabel/wmt22-cometkiwi-da). When model weights are not loaded or unavailable in the environment, it is marked as 'Evaluation unavailable' rather than displaying a false zero score.
                </Text>
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 540,
    maxHeight: 620,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 25,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  directionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  directionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metricAcronym: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  modalBody: {
    padding: 20,
  },
  sectionBlock: {
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  sectionBody: {
    fontSize: 14,
    lineHeight: 22,
  },
  formulaBox: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  formulaLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  formulaText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
    marginBottom: 20,
  },
  warningText: {
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },
});
