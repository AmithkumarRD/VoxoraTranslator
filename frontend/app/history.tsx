import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useHistory } from '../context/HistoryContext';
import { GlassCard } from '../components/GlassCard';
import { Toast } from '../components/Toast';
import { HistoryItem } from '../types';

export default function HistoryScreen() {
  const { colors, isDark } = useTheme();
  const { history, deleteHistoryItem, clearHistory, toggleFavorite } = useHistory();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'favorites'>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => setToastMessage(msg);

  // Filter history
  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      if (activeFilter === 'favorites' && !item.isFavorite) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        item.sourceText.toLowerCase().includes(q) ||
        item.translatedText.toLowerCase().includes(q) ||
        item.sourceLang.name.toLowerCase().includes(q) ||
        item.targetLang.name.toLowerCase().includes(q)
      );
    });
  }, [history, searchQuery, activeFilter]);

  const handleCopy = async (text: string) => {
    await Clipboard.setStringAsync(text);
    showToast('Copied translation to clipboard!');
  };

  const handleClearAll = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to clear your entire translation history?')) {
        clearHistory();
        showToast('History cleared');
      }
    } else {
      Alert.alert(
        'Clear History',
        'Are you sure you want to clear your entire translation history?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Clear All',
            style: 'destructive',
            onPress: () => {
              clearHistory();
              showToast('History cleared');
            },
          },
        ]
      );
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString();
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.innerWrapper}>
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Translation History</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {history.length} {history.length === 1 ? 'record' : 'records'} saved locally
            </Text>
          </View>

          {history.length > 0 && (
            <TouchableOpacity
              onPress={handleClearAll}
              style={[
                styles.clearAllBtn,
                {
                  backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.1)',
                  borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.2)',
                },
              ]}
              activeOpacity={0.7}
            >
              <Ionicons name="trash-outline" size={15} color={colors.error} style={{ marginRight: 6 }} />
              <Text style={[styles.clearAllText, { color: colors.error }]}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filter and Search Bar */}
        {history.length > 0 && (
          <View style={styles.controlsRow}>
            {/* Search Box */}
            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              <Ionicons name="search" size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search history by text or language..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.textPrimary }]}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Filter Toggle */}
            <View style={styles.filterPills}>
              <TouchableOpacity
                onPress={() => setActiveFilter('all')}
                style={[
                  styles.filterPill,
                  activeFilter === 'all'
                    ? { backgroundColor: colors.accentPrimary }
                    : { backgroundColor: colors.tagBg },
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: activeFilter === 'all' ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  All ({history.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setActiveFilter('favorites')}
                style={[
                  styles.filterPill,
                  activeFilter === 'favorites'
                    ? { backgroundColor: colors.accentPrimary }
                    : { backgroundColor: colors.tagBg },
                ]}
              >
                <Ionicons
                  name="star"
                  size={12}
                  color={activeFilter === 'favorites' ? '#FFFFFF' : colors.warning}
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={[
                    styles.filterPillText,
                    { color: activeFilter === 'favorites' ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  Favorites ({history.filter((h) => h.isFavorite).length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* History List */}
        {filteredHistory.length > 0 ? (
          <View style={styles.listContainer}>
            {filteredHistory.map((item) => (
              <GlassCard key={item.id} style={styles.historyCard}>
                {/* Card Top: Languages and Actions */}
                <View style={[styles.cardHeader, { borderBottomColor: colors.borderSubtle }]}>
                  <View style={styles.langBadgeRow}>
                    <View style={styles.langPill}>
                      <Text style={styles.flagText}>{item.sourceLang.flag}</Text>
                      <Text style={[styles.langText, { color: colors.textPrimary }]}>
                        {item.sourceLang.name}
                      </Text>
                    </View>

                    <Ionicons name="arrow-forward" size={14} color={colors.textMuted} style={{ marginHorizontal: 6 }} />

                    <View style={styles.langPill}>
                      <Text style={styles.flagText}>{item.targetLang.flag}</Text>
                      <Text style={[styles.langText, { color: colors.accentPrimary, fontWeight: '700' }]}>
                        {item.targetLang.name}
                      </Text>
                    </View>

                    <Text style={[styles.timestampText, { color: colors.textMuted }]}>
                      • {formatTimestamp(item.timestamp)}
                    </Text>
                  </View>

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      onPress={() => toggleFavorite(item.id)}
                      style={[styles.actionIconBtn, { backgroundColor: colors.tagBg }]}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel="Favorite"
                    >
                      <Ionicons
                        name={item.isFavorite ? 'star' : 'star-outline'}
                        size={16}
                        color={item.isFavorite ? colors.warning : colors.textMuted}
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => handleCopy(item.translatedText)}
                      style={[styles.actionIconBtn, { backgroundColor: colors.tagBg }]}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel="Copy"
                    >
                      <Ionicons name="copy-outline" size={16} color={colors.accentPrimary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => deleteHistoryItem(item.id)}
                      style={[styles.actionIconBtn, { backgroundColor: colors.tagBg }]}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel="Delete"
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Card Body: Source & Output */}
                <View style={styles.cardBody}>
                  <View style={styles.textSection}>
                    <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>Original</Text>
                    <Text style={[styles.sourceText, { color: colors.textSecondary }]}>
                      {item.sourceText}
                    </Text>
                  </View>

                  <View style={[styles.textSection, { marginTop: 12 }]}>
                    <Text style={[styles.sectionHeading, { color: colors.accentPrimary }]}>Translation</Text>
                    <Text selectable style={[styles.translatedText, { color: colors.textPrimary }]}>
                      {item.translatedText}
                    </Text>
                  </View>
                </View>
              </GlassCard>
            ))}
          </View>
        ) : (
          <GlassCard style={styles.emptyCard}>
            <Ionicons name="time-outline" size={48} color={colors.accentPrimary} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              {searchQuery ? 'No matching translations' : 'No translation history yet'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {searchQuery
                ? 'Try adjusting your search query or clear the filter.'
                : 'Translations you perform will be saved here automatically for quick reference and copying.'}
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/')}
              style={[styles.startTranslatingBtn, { backgroundColor: colors.accentPrimary }]}
              activeOpacity={0.8}
            >
              <Ionicons name="language" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.startTranslatingText}>Open Translator</Text>
            </TouchableOpacity>
          </GlassCard>
        )}
      </View>

      <Toast
        visible={!!toastMessage}
        message={toastMessage || ''}
        type="success"
        onDismiss={() => setToastMessage(null)}
      />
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  clearAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    minWidth: 260,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    outlineStyle: 'none' as any,
  },
  filterPills: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContainer: {
    gap: 14,
  },
  historyCard: {
    borderRadius: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    flexWrap: 'wrap',
    gap: 8,
  },
  langBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flagText: {
    fontSize: 16,
    marginRight: 6,
  },
  langText: {
    fontSize: 13,
    fontWeight: '600',
  },
  timestampText: {
    fontSize: 12,
    marginLeft: 8,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    padding: 16,
  },
  textSection: {},
  sectionHeading: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  sourceText: {
    fontSize: 14,
    lineHeight: 20,
  },
  translatedText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  emptyCard: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderRadius: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 420,
    lineHeight: 20,
  },
  startTranslatingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 10,
  },
  startTranslatingText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
