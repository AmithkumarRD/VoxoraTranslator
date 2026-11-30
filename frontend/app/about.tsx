import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { GlassCard } from '../components/GlassCard';
import { INDIAN_LANGUAGES, INTERNATIONAL_LANGUAGES } from '../constants/languages';

export default function AboutScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.innerWrapper}>
        {/* Hero Section */}
        <GlassCard style={styles.heroCard}>
          <View style={styles.heroPill}>
            <LinearGradient
              colors={['#3B82F6', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroPillGradient}
            >
              <Ionicons name="school" size={13} color="#FFF" style={{ marginRight: 6 }} />
              <Text style={styles.heroPillText}>NLP ASSIGNMENT PROJECT</Text>
            </LinearGradient>
          </View>

          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
            VOX<Text style={{ color: colors.accentPrimary }}>ORA</Text>
          </Text>
          <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
            A state-of-the-art multilingual neural translation interface engineered for Indian regional languages and global languages.
          </Text>

          <View style={styles.heroStatsRow}>
            <View style={[styles.statBox, { backgroundColor: colors.tagBg, borderColor: colors.cardBorder }]}>
              <Text style={[styles.statNumber, { color: colors.accentPrimary }]}>17</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Languages</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: colors.tagBg, borderColor: colors.cardBorder }]}>
              <Text style={[styles.statNumber, { color: colors.accentSecondary }]}>11</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Indian Languages</Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: colors.tagBg, borderColor: colors.cardBorder }]}>
              <Text style={[styles.statNumber, { color: colors.accentTertiary }]}>2</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Project Phases</Text>
            </View>
          </View>
        </GlassCard>

        {/* Project Roadmap / Phase Breakdown */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Project Roadmap</Text>

          <View style={styles.phasesGrid}>
            {/* Phase 1 Card */}
            <GlassCard style={[styles.phaseCard, { borderColor: colors.accentPrimary }]}>
              <View style={styles.phaseHeader}>
                <View style={[styles.phaseBadge, { backgroundColor: colors.success }]}>
                  <Text style={styles.phaseBadgeText}>PHASE 1 • COMPLETED</Text>
                </View>
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              </View>

              <Text style={[styles.phaseTitle, { color: colors.textPrimary }]}>
                Frontend & UI/UX Development
              </Text>
              <Text style={[styles.phaseDesc, { color: colors.textSecondary }]}>
                Production-grade cross-platform client built with React Native, TypeScript, and Expo Router.
              </Text>

              <View style={styles.featureList}>
                {[
                  'Glassmorphic dark navy SaaS aesthetic with high-contrast accents',
                  'Dual-pane desktop workspace & responsive stacked mobile layout',
                  'Support for 11 Indian & 6 International languages',
                  'Script-based auto-detection algorithm across Unicode codepoints',
                  'Local persistent translation history & favorites using AsyncStorage',
                  'Adaptive dark and light theme system with user persistence',
                  'Modular translation client ready for Phase 2 FastAPI integration',
                ].map((feat, idx) => (
                  <View key={idx} style={styles.featureItem}>
                    <Ionicons name="checkbox" size={14} color={colors.accentPrimary} style={{ marginRight: 8 }} />
                    <Text style={[styles.featureText, { color: colors.textSecondary }]}>{feat}</Text>
                  </View>
                ))}
              </View>
            </GlassCard>

            {/* Phase 2 Card */}
            <GlassCard style={styles.phaseCard}>
              <View style={styles.phaseHeader}>
                <View style={[styles.phaseBadge, { backgroundColor: colors.accentPrimary }]}>
                  <Text style={styles.phaseBadgeText}>PHASE 2 • NEXT PHASE</Text>
                </View>
                <Ionicons name="hourglass-outline" size={20} color={colors.accentPrimary} />
              </View>

              <Text style={[styles.phaseTitle, { color: colors.textPrimary }]}>
                NLP Models & FastAPI Backend
              </Text>
              <Text style={[styles.phaseDesc, { color: colors.textSecondary }]}>
                High-performance neural machine translation microservice hosting specialized open weights.
              </Text>

              <View style={styles.featureList}>
                {[
                  'AI4Bharat IndicTrans2: Specialized sequence-to-sequence model for 22 scheduled Indian languages',
                  'Meta NLLB-200 (No Language Left Behind): Direct cross-lingual translation between Indian and international languages',
                  'FastAPI asynchronous REST microservice with typed Pydantic schemas',
                  'HuggingFace Transformers with PyTorch GPU/CPU inference',
                  'REST endpoints: /api/v1/translate, /api/v1/detect, /api/v1/health',
                  'Model caching, batching, and latency optimizations',
                ].map((feat, idx) => (
                  <View key={idx} style={styles.featureItem}>
                    <Ionicons name="arrow-forward-circle" size={14} color={colors.accentSecondary} style={{ marginRight: 8 }} />
                    <Text style={[styles.featureText, { color: colors.textSecondary }]}>{feat}</Text>
                  </View>
                ))}
              </View>
            </GlassCard>
          </View>
        </View>

        {/* Supported Languages Matrix */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Supported Languages</Text>

          {/* Indian Languages */}
          <Text style={[styles.subSectionTitle, { color: colors.accentPrimary }]}>
            Indian Languages (11)
          </Text>
          <View style={styles.langGrid}>
            {INDIAN_LANGUAGES.map((lang) => (
              <View
                key={lang.code}
                style={[
                  styles.langCard,
                  {
                    backgroundColor: isDark ? 'rgba(19, 29, 53, 0.7)' : '#FFFFFF',
                    borderColor: colors.cardBorder,
                  },
                ]}
              >
                <Text style={styles.langGridFlag}>{lang.flag}</Text>
                <View>
                  <Text style={[styles.langGridName, { color: colors.textPrimary }]}>{lang.name}</Text>
                  <Text style={[styles.langGridNative, { color: colors.textSecondary }]}>
                    {lang.nativeName} {lang.script && `(${lang.script})`}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* International Languages */}
          <Text style={[styles.subSectionTitle, { color: colors.accentSecondary, marginTop: 18 }]}>
            International Languages (6)
          </Text>
          <View style={styles.langGrid}>
            {INTERNATIONAL_LANGUAGES.map((lang) => (
              <View
                key={lang.code}
                style={[
                  styles.langCard,
                  {
                    backgroundColor: isDark ? 'rgba(19, 29, 53, 0.7)' : '#FFFFFF',
                    borderColor: colors.cardBorder,
                  },
                ]}
              >
                <Text style={styles.langGridFlag}>{lang.flag}</Text>
                <View>
                  <Text style={[styles.langGridName, { color: colors.textPrimary }]}>{lang.name}</Text>
                  <Text style={[styles.langGridNative, { color: colors.textSecondary }]}>
                    {lang.nativeName}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Tech Stack Highlights */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Technology Stack</Text>
          <View style={styles.techGrid}>
            {[
              { title: 'React Native & Expo SDK 58', desc: 'Universal native and web compilation', icon: 'logo-react' },
              { title: 'TypeScript 6', desc: 'Strict type safety across services and components', icon: 'code-slash' },
              { title: 'Expo Router', desc: 'File-based declarative navigation architecture', icon: 'navigate' },
              { title: 'AsyncStorage', desc: 'Persistent local cache for settings and history', icon: 'save' },
              { title: 'Linear Gradient & Blur', desc: 'Premium glassmorphic navy styling', icon: 'color-palette' },
              { title: 'FastAPI (Phase 2 Ready)', desc: 'Pre-configured endpoints & modular client', icon: 'server' },
            ].map((tech, idx) => (
              <GlassCard key={idx} style={styles.techCard}>
                <Ionicons name={tech.icon as any} size={22} color={colors.accentPrimary} />
                <Text style={[styles.techTitle, { color: colors.textPrimary }]}>{tech.title}</Text>
                <Text style={[styles.techDesc, { color: colors.textMuted }]}>{tech.desc}</Text>
              </GlassCard>
            ))}
          </View>
        </View>

        {/* Back to Translator CTA */}
        <View style={styles.ctaRow}>
          <TouchableOpacity
            onPress={() => router.push('/')}
            style={[styles.ctaBtn, { backgroundColor: colors.accentPrimary }]}
            activeOpacity={0.8}
          >
            <Ionicons name="language" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
            <Text style={styles.ctaBtnText}>Launch Translator</Text>
          </TouchableOpacity>
        </View>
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
    maxWidth: 960,
    width: '100%',
  },
  heroCard: {
    padding: 28,
    borderRadius: 24,
    alignItems: 'center',
    textAlign: 'center',
  },
  heroPill: {
    marginBottom: 14,
  },
  heroPillGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1,
  },
  heroSubtitle: {
    fontSize: 15,
    textAlign: 'center',
    maxWidth: 620,
    marginTop: 8,
    lineHeight: 22,
  },
  heroStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginTop: 22,
  },
  statBox: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    minWidth: 110,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
    textTransform: 'uppercase',
  },
  section: {
    marginTop: 32,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 14,
  },
  subSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  phasesGrid: {
    gap: 16,
  },
  phaseCard: {
    padding: 20,
    borderRadius: 18,
  },
  phaseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  phaseBadge: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  phaseBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  phaseTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  phaseDesc: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  featureList: {
    marginTop: 14,
    gap: 8,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  featureText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  langGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  langCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 170,
    flex: 1,
  },
  langGridFlag: {
    fontSize: 20,
    marginRight: 10,
  },
  langGridName: {
    fontSize: 13,
    fontWeight: '700',
  },
  langGridNative: {
    fontSize: 11,
    marginTop: 1,
  },
  techGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  techCard: {
    padding: 16,
    borderRadius: 16,
    flex: 1,
    minWidth: 260,
    gap: 6,
  },
  techTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  techDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  ctaRow: {
    alignItems: 'center',
    marginTop: 36,
    marginBottom: 20,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 26,
    borderRadius: 14,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 4,
  },
  ctaBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
