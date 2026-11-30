import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Platform } from 'react-native';
import { useTheme } from '../context/ThemeContext';

interface VoicePulseVisualizerProps {
  isRecording: boolean;
  isProcessing?: boolean;
  isSpeaking?: boolean;
  size?: number;
}

export const VoicePulseVisualizer: React.FC<VoicePulseVisualizerProps> = ({
  isRecording,
  isProcessing = false,
  isSpeaking = false,
  size = 140,
}) => {
  const { colors, isDark } = useTheme();

  const pulse1 = useRef(new Animated.Value(1)).current;
  const pulse2 = useRef(new Animated.Value(1)).current;
  const pulse3 = useRef(new Animated.Value(1)).current;
  const opacity1 = useRef(new Animated.Value(0.7)).current;
  const opacity2 = useRef(new Animated.Value(0.5)).current;
  const opacity3 = useRef(new Animated.Value(0.3)).current;

  // Wave bar animated heights
  const bar1 = useRef(new Animated.Value(0.3)).current;
  const bar2 = useRef(new Animated.Value(0.6)).current;
  const bar3 = useRef(new Animated.Value(0.9)).current;
  const bar4 = useRef(new Animated.Value(0.5)).current;
  const bar5 = useRef(new Animated.Value(0.2)).current;

  const isActive = isRecording || isProcessing || isSpeaking;

  useEffect(() => {
    let animPulse: Animated.CompositeAnimation | null = null;
    let animBars: Animated.CompositeAnimation | null = null;

    if (isActive) {
      // Concentric pulse animation
      animPulse = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(pulse1, {
              toValue: 1.45,
              duration: 1200,
              useNativeDriver: Platform.OS !== 'web',
            }),
            Animated.timing(pulse1, {
              toValue: 1,
              duration: 1200,
              useNativeDriver: Platform.OS !== 'web',
            }),
          ]),
          Animated.sequence([
            Animated.delay(300),
            Animated.timing(pulse2, {
              toValue: 1.7,
              duration: 1200,
              useNativeDriver: Platform.OS !== 'web',
            }),
            Animated.timing(pulse2, {
              toValue: 1,
              duration: 1200,
              useNativeDriver: Platform.OS !== 'web',
            }),
          ]),
          Animated.sequence([
            Animated.delay(600),
            Animated.timing(pulse3, {
              toValue: 1.95,
              duration: 1200,
              useNativeDriver: Platform.OS !== 'web',
            }),
            Animated.timing(pulse3, {
              toValue: 1,
              duration: 1200,
              useNativeDriver: Platform.OS !== 'web',
            }),
          ]),
        ])
      );
      animPulse.start();

      // Dynamic wave bar height animations
      const createBarAnim = (bar: Animated.Value, dur: number) =>
        Animated.loop(
          Animated.sequence([
            Animated.timing(bar, {
              toValue: 1.0,
              duration: dur,
              useNativeDriver: false,
            }),
            Animated.timing(bar, {
              toValue: 0.25,
              duration: dur,
              useNativeDriver: false,
            }),
          ])
        );

      animBars = Animated.parallel([
        createBarAnim(bar1, 400),
        createBarAnim(bar2, 600),
        createBarAnim(bar3, 350),
        createBarAnim(bar4, 550),
        createBarAnim(bar5, 450),
      ]);
      animBars.start();
    } else {
      pulse1.setValue(1);
      pulse2.setValue(1);
      pulse3.setValue(1);
      bar1.setValue(0.3);
      bar2.setValue(0.5);
      bar3.setValue(0.7);
      bar4.setValue(0.4);
      bar5.setValue(0.2);
    }

    return () => {
      animPulse?.stop();
      animBars?.stop();
    };
  }, [isActive]);

  const activeColor = isRecording
    ? '#EF4444' // Coral red pulse when recording
    : isProcessing
    ? '#3B82F6' // Electric blue pulse when translating
    : isSpeaking
    ? '#10B981' // Emerald green pulse when speaking
    : colors.accentPrimary;

  return (
    <View style={[styles.container, { width: size * 1.5, height: size * 1.5 }]}>
      {/* Concentric Glowing Wave Rings */}
      {isActive && (
        <>
          <Animated.View
            style={[
              styles.ring,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                borderColor: activeColor,
                backgroundColor: isDark ? 'rgba(59, 130, 246, 0.05)' : 'rgba(59, 130, 246, 0.03)',
                transform: [{ scale: pulse3 }],
                opacity: opacity3,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                borderColor: activeColor,
                backgroundColor: isDark ? 'rgba(99, 102, 241, 0.08)' : 'rgba(99, 102, 241, 0.04)',
                transform: [{ scale: pulse2 }],
                opacity: opacity2,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                borderColor: activeColor,
                backgroundColor: isDark ? 'rgba(139, 92, 246, 0.12)' : 'rgba(139, 92, 246, 0.06)',
                transform: [{ scale: pulse1 }],
                opacity: opacity1,
              },
            ]}
          />
        </>
      )}

      {/* Center Wave Bars Indicator (Shown below button or centered) */}
      {isActive && (
        <View style={styles.barsContainer}>
          {[bar1, bar2, bar3, bar4, bar5].map((b, idx) => (
            <Animated.View
              key={idx}
              style={[
                styles.bar,
                {
                  backgroundColor: activeColor,
                  height: b.interpolate({
                    inputRange: [0, 1],
                    outputRange: [6, 28],
                  }),
                },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ring: {
    position: 'absolute',
    borderWidth: 2,
  },
  barsContainer: {
    position: 'absolute',
    bottom: -32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
  },
  bar: {
    width: 4,
    borderRadius: 2,
  },
});
