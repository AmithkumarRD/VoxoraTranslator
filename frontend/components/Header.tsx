import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useRouter, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useResponsive } from '../utils/responsive';

export const Header: React.FC = () => {
  const { colors, isDark, toggleTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const { isMobile } = useResponsive();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Translate', path: '/', icon: 'language' },
    { label: 'Voice Translation', path: '/voice', icon: 'mic' },
    { label: 'Model Evaluation', path: '/evaluation', icon: 'analytics' },
    { label: 'History', path: '/history', icon: 'time' },
    { label: 'About', path: '/about', icon: 'information-circle' },
  ];

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    router.push(path as any);
  };

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: isDark ? 'rgba(7, 11, 20, 0.85)' : 'rgba(248, 250, 252, 0.9)',
          borderBottomColor: colors.borderSubtle,
        },
        Platform.OS === 'web' && ({
          backdropFilter: 'blur(16px)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        } as any),
      ]}
    >
      <View style={styles.inner}>
        {/* Logo and Brand */}
        <TouchableOpacity
          onPress={() => router.push('/')}
          style={styles.logoRow}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={['#3B82F6', '#6366F1', '#8B5CF6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoIconContainer}
          >
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
          </LinearGradient>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>
                VOX<Text style={{ color: colors.accentPrimary }}>ORA</Text>
              </Text>
              <View style={[styles.badge, { backgroundColor: colors.tagBg }]}>
                <Text style={[styles.badgeText, { color: colors.accentPrimary }]}>NLP</Text>
              </View>
            </View>
            <Text style={[styles.brandSubtitle, { color: colors.textMuted }]}>
              Multilingual Neural Translator
            </Text>
          </View>
        </TouchableOpacity>

        {/* Desktop Navigation Links */}
        {!isMobile && (
          <View
            style={[
              styles.navLinksPill,
              {
                backgroundColor: isDark ? 'rgba(19, 29, 53, 0.6)' : 'rgba(241, 245, 249, 0.85)',
                borderColor: colors.cardBorder,
              },
            ]}
          >
            {navItems.map((item) => {
              const isActive = pathname === item.path;
              return (
                <TouchableOpacity
                  key={item.path}
                  onPress={() => handleNav(item.path)}
                  style={[
                    styles.navItem,
                    isActive && {
                      backgroundColor: colors.accentPrimary,
                      borderRadius: 18,
                    },
                  ]}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={item.icon as any}
                    size={15}
                    color={isActive ? '#FFFFFF' : colors.textSecondary}
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={[
                      styles.navItemText,
                      {
                        color: isActive ? '#FFFFFF' : colors.textSecondary,
                        fontWeight: isActive ? '700' : '500',
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Action Controls: Theme Switch & Mobile Menu Toggle */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            onPress={toggleTheme}
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.tagBg,
                borderColor: colors.cardBorder,
              },
            ]}
            accessibilityLabel="Toggle Theme"
            activeOpacity={0.7}
          >
            <Ionicons
              name={isDark ? 'sunny' : 'moon'}
              size={18}
              color={isDark ? '#F59E0B' : colors.accentPrimary}
            />
          </TouchableOpacity>

          {isMobile && (
            <TouchableOpacity
              onPress={() => setMobileMenuOpen(!mobileMenuOpen)}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: colors.tagBg,
                  borderColor: colors.cardBorder,
                  marginLeft: 8,
                },
              ]}
              activeOpacity={0.7}
            >
              <Ionicons
                name={mobileMenuOpen ? 'close' : 'menu'}
                size={20}
                color={colors.textPrimary}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Mobile Drawer Menu */}
      {isMobile && mobileMenuOpen && (
        <View
          style={[
            styles.mobileMenu,
            {
              backgroundColor: isDark ? '#0D1424' : '#FFFFFF',
              borderTopColor: colors.borderSubtle,
            },
          ]}
        >
          {navItems.map((item) => {
            const isActive = pathname === item.path;
            return (
              <TouchableOpacity
                key={item.path}
                onPress={() => handleNav(item.path)}
                style={[
                  styles.mobileNavItem,
                  isActive && {
                    backgroundColor: isDark ? 'rgba(99, 102, 241, 0.15)' : 'rgba(99, 102, 241, 0.08)',
                    borderRadius: 10,
                  },
                ]}
              >
                <Ionicons
                  name={item.icon as any}
                  size={18}
                  color={isActive ? colors.accentPrimary : colors.textSecondary}
                  style={{ marginRight: 12 }}
                />
                <Text
                  style={[
                    styles.mobileNavText,
                    {
                      color: isActive ? colors.accentPrimary : colors.textPrimary,
                      fontWeight: isActive ? '700' : '500',
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    borderBottomWidth: 1,
  },
  inner: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: 11,
    letterSpacing: -0.2,
  },
  badge: {
    marginLeft: 8,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  navLinksPill: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: 22,
    borderWidth: 1,
    gap: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  navItemText: {
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileMenu: {
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 4,
  },
  mobileNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  mobileNavText: {
    fontSize: 15,
  },
});
