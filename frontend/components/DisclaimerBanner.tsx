import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

interface DisclaimerBannerProps {
  compact?: boolean;
}

export const DisclaimerBanner: React.FC<DisclaimerBannerProps> = ({ compact = false }) => {
  const { colors, isDark } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? 'rgba(99, 102, 241, 0.08)' : 'rgba(99, 102, 241, 0.06)',
          borderColor: isDark ? 'rgba(99, 102, 241, 0.25)' : 'rgba(99, 102, 241, 0.2)',
        },
      ]}
    >
      <View style={styles.contentRow}>
        <View style={styles.badgeContainer}>
          <LinearGradient
            colors={['#10B981', '#3B82F6', '#8B5CF6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.pill}
          >
            <Ionicons name="hardware-chip" size={12} color="#FFF" style={{ marginRight: 4 }} />
            <Text style={styles.pillText}>REAL NEURAL MT ACTIVE</Text>
          </LinearGradient>
        </View>

        <Text style={[styles.text, { color: colors.textSecondary }]}>
          <Text style={{ fontWeight: '700', color: colors.textPrimary }}>Neural Translation: </Text>
          Powered live by{' '}
          <Text style={{ color: colors.accentPrimary, fontWeight: '700' }}>Meta NLLB-200</Text> &{' '}
          <Text style={{ color: colors.accentSecondary, fontWeight: '700' }}>AI4Bharat IndicTrans2</Text>{' '}
          via Python FastAPI backend.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginVertical: 10,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeContainer: {
    flexShrink: 0,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  pillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  text: {
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
    minWidth: 240,
  },
});
