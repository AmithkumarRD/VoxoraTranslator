import React, { useState, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Pressable,
  Platform,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Language, LanguageCategory } from '../types';
import { AUTO_DETECT_LANGUAGE } from '../constants/languages';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

interface LanguageSelectorModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (language: Language) => void;
  selectedLanguage: Language;
  languages: Language[];
  title?: string;
  allowAutoDetect?: boolean;
}

export const LanguageSelectorModal: React.FC<LanguageSelectorModalProps> = ({
  visible,
  onClose,
  onSelect,
  selectedLanguage,
  languages,
  title = 'Select Language',
  allowAutoDetect = false,
}) => {
  const { colors, isDark } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'indian' | 'international'>('all');

  const filteredLanguages = useMemo(() => {
    let list = languages;
    if (allowAutoDetect && !list.some((l) => l.code === 'auto')) {
      list = [AUTO_DETECT_LANGUAGE, ...list];
    }

    return list.filter((lang) => {
      // Category filter
      if (activeTab === 'indian' && lang.category !== 'indian' && lang.code !== 'auto') {
        return false;
      }
      if (activeTab === 'international' && lang.category !== 'international' && lang.code !== 'auto') {
        return false;
      }

      // Search query filter
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q)
      );
    });
  }, [languages, searchQuery, activeTab, allowAutoDetect]);

  const handleSelect = (lang: Language) => {
    onSelect(lang);
    setSearchQuery('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.modalContent,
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
          <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
            <View>
              <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                {languages.length} languages supported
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

          {/* Search Box */}
          <View
            style={[
              styles.searchContainer,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.cardBorder,
              },
            ]}
          >
            <Ionicons name="search" size={18} color={colors.textSecondary} style={{ marginRight: 8 }} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search language or script..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.textPrimary }]}
              autoFocus={false}
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {/* Category Tabs */}
          <View style={styles.tabsRow}>
            {(['all', 'indian', 'international'] as const).map((tab) => {
              const isActive = activeTab === tab;
              const label =
                tab === 'all'
                  ? 'All'
                  : tab === 'indian'
                  ? 'Indian (11)'
                  : 'International (6)';
              return (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  style={[
                    styles.tabButton,
                    isActive
                      ? { backgroundColor: colors.accentPrimary }
                      : { backgroundColor: colors.tagBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      { color: isActive ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Language List */}
          <FlatList
            data={filteredLanguages}
            keyExtractor={(item) => item.code}
            showsVerticalScrollIndicator={true}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const isSelected = item.code === selectedLanguage.code;

              return (
                <TouchableOpacity
                  onPress={() => handleSelect(item)}
                  style={[
                    styles.langItem,
                    {
                      borderColor: isSelected ? colors.accentPrimary : colors.borderSubtle,
                      backgroundColor: isSelected
                        ? isDark
                          ? 'rgba(99, 102, 241, 0.18)'
                          : 'rgba(99, 102, 241, 0.08)'
                        : 'transparent',
                    },
                  ]}
                >
                  <View style={styles.langLeft}>
                    <Text style={styles.flag}>{item.flag}</Text>
                    <View>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text
                          style={[
                            styles.langName,
                            {
                              color: isSelected ? colors.accentPrimary : colors.textPrimary,
                              fontWeight: isSelected ? '700' : '500',
                            },
                          ]}
                        >
                          {item.name}
                        </Text>
                        {item.category === 'indian' && (
                          <View style={[styles.categoryBadge, { backgroundColor: colors.tagBg }]}>
                            <Text style={[styles.categoryBadgeText, { color: colors.accentPrimary }]}>
                              Indian
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.nativeName, { color: colors.textSecondary }]}>
                        {item.nativeName}
                        {item.script && ` • ${item.script} Script`}
                      </Text>
                    </View>
                  </View>

                  {isSelected && (
                    <Ionicons name="checkmark-circle" size={20} color={colors.accentPrimary} />
                  )}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="globe-outline" size={36} color={colors.textMuted} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No languages matching "{searchQuery}"
                </Text>
              </View>
            }
          />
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
  modalContent: {
    width: '100%',
    maxWidth: 520,
    maxHeight: 640,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 30,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    outlineStyle: 'none' as any,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 14,
    marginBottom: 8,
  },
  tabButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: 6,
  },
  langItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginVertical: 3,
    borderWidth: 1,
  },
  langLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  flag: {
    fontSize: 22,
    marginRight: 14,
  },
  langName: {
    fontSize: 14,
  },
  nativeName: {
    fontSize: 12,
    marginTop: 2,
  },
  categoryBadge: {
    marginLeft: 8,
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
  },
});
