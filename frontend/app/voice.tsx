import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { useResponsive } from '../utils/responsive';
import { GlassCard } from '../components/GlassCard';
import { LanguageSelectorModal } from '../components/LanguageSelectorModal';
import { VoicePulseVisualizer } from '../components/VoicePulseVisualizer';
import { Toast } from '../components/Toast';
import { Language, TranslationResult } from '../types';
import {
  SUPPORTED_LANGUAGES,
  getLanguageByCode,
} from '../constants/languages';
import { translateText } from '../services/translationService';
import {
  speechRecognitionService,
  isSpeechRecognitionSupported,
} from '../services/speechRecognitionService';
import {
  textToSpeechService,
  isTtsSupported,
} from '../services/textToSpeechService';

export default function VoiceTranslationScreen() {
  const { colors, isDark } = useTheme();
  const { isMobile, isDesktop } = useResponsive();

  // Language Selection States
  const [sourceLang, setSourceLang] = useState<Language>(getLanguageByCode('en'));
  const [targetLang, setTargetLang] = useState<Language>(getLanguageByCode('kn'));
  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);
  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);

  // Speech Recognition States
  const [isRecording, setIsRecording] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');

  // Translation States
  const [translationResult, setTranslationResult] = useState<TranslationResult | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Text-To-Speech (Audio Playback) States
  const [isSpeakingTarget, setIsSpeakingTarget] = useState(false);
  const [isSpeakingSource, setIsSpeakingSource] = useState(false);

  // Environment Capabilities
  const [hasSpeechRecognitionSupport, setHasSpeechRecognitionSupport] = useState(true);
  const [hasTtsSupport, setHasTtsSupport] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Active combined transcript
  const activeTranscript = (finalTranscript + (interimTranscript ? ' ' + interimTranscript : '')).trim();

  // Check browser/device capabilities on mount
  useEffect(() => {
    setHasSpeechRecognitionSupport(isSpeechRecognitionSupported());
    setHasTtsSupport(isTtsSupported());

    return () => {
      speechRecognitionService.abort();
      textToSpeechService.stop();
    };
  }, []);

  // Show Toast helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  // Swap Languages
  const handleSwapLanguages = () => {
    speechRecognitionService.abort();
    textToSpeechService.stop();
    setIsRecording(false);
    setIsSpeakingTarget(false);
    setIsSpeakingSource(false);

    const prevSource = sourceLang;
    const prevTarget = targetLang;
    setSourceLang(prevTarget);
    setTargetLang(prevSource);

    // If a translation already exists, swap the texts appropriately
    if (translationResult?.translatedText) {
      setFinalTranscript(translationResult.translatedText);
      setInterimTranscript('');
      setTranslationResult(null);
    }
    showToast(`Swapped: ${prevTarget.name} ⇄ ${prevSource.name}`);
  };

  // Execute Translation via Backend API
  const handleTranslate = async (textToTranslate?: string) => {
    const text = (textToTranslate ?? activeTranscript).trim();
    if (!text) {
      setErrorMessage('Please speak or record speech before translating.');
      return;
    }

    setIsTranslating(true);
    setErrorMessage(null);

    try {
      const result = await translateText({
        text,
        sourceLang: sourceLang.code,
        targetLang: targetLang.code,
      });
      setTranslationResult(result);
      showToast('Translation completed!');

      // Automatically play translated speech if audio is supported
      if (isTtsSupported() && result.translatedText) {
        handlePlayTargetAudio(result.translatedText);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Translation failed. Please check your backend connection.');
    } finally {
      setIsTranslating(false);
    }
  };

  // Start Speech Recognition
  const handleStartRecording = () => {
    setErrorMessage(null);
    textToSpeechService.stop();
    setIsSpeakingTarget(false);
    setIsSpeakingSource(false);

    if (!isSpeechRecognitionSupported()) {
      setErrorMessage(
        'Speech Recognition is not supported by your current browser. For the best voice experience, please use Google Chrome, Microsoft Edge, or Safari.'
      );
      return;
    }

    setInterimTranscript('');
    const started = speechRecognitionService.start(sourceLang.code, {
      onStart: () => {
        setIsRecording(true);
        showToast(`Listening in ${sourceLang.name}...`);
      },
      onEnd: () => {
        setIsRecording(false);
      },
      onResult: (finalText, interimText) => {
        setFinalTranscript(finalText);
        setInterimTranscript(interimText);
      },
      onError: (err) => {
        setIsRecording(false);
        setErrorMessage(err);
      },
    });

    if (started) {
      setIsRecording(true);
    }
  };

  // Stop Speech Recognition
  const handleStopRecording = () => {
    speechRecognitionService.stop();
    setIsRecording(false);
    setIsTranslating(false);

    // Automatically trigger translation if speech was captured
    setTimeout(() => {
      const captured = (speechRecognitionService as any).finalTranscriptAccumulated || activeTranscript;
      if (captured && captured.trim()) {
        handleTranslate(captured.trim());
      }
    }, 300);
  };

  // Toggle Recording
  const handleToggleRecording = () => {
    if (isRecording) {
      handleStopRecording();
    } else {
      handleStartRecording();
    }
  };

  // Clear all states
  const handleClearAll = () => {
    speechRecognitionService.abort();
    textToSpeechService.stop();
    setIsRecording(false);
    setIsSpeakingTarget(false);
    setIsSpeakingSource(false);
    setInterimTranscript('');
    setFinalTranscript('');
    setTranslationResult(null);
    setErrorMessage(null);
    showToast('Voice session cleared.');
  };

  // Play Target Audio (TTS)
  const handlePlayTargetAudio = (textOverride?: string) => {
    const textToSpeak = textOverride || translationResult?.translatedText;
    if (!textToSpeak) return;

    if (isSpeakingTarget) {
      textToSpeechService.stop();
      setIsSpeakingTarget(false);
      return;
    }

    textToSpeechService.stop();
    setIsSpeakingSource(false);
    setIsSpeakingTarget(true);

    textToSpeechService.speak(textToSpeak, targetLang.code, {
      onStart: () => setIsSpeakingTarget(true),
      onEnd: () => setIsSpeakingTarget(false),
      onError: () => setIsSpeakingTarget(false),
    });
  };

  // Play Source Audio (TTS)
  const handlePlaySourceAudio = () => {
    if (!activeTranscript) return;

    if (isSpeakingSource) {
      textToSpeechService.stop();
      setIsSpeakingSource(false);
      return;
    }

    textToSpeechService.stop();
    setIsSpeakingTarget(false);
    setIsSpeakingSource(true);

    textToSpeechService.speak(activeTranscript, sourceLang.code, {
      onStart: () => setIsSpeakingSource(true),
      onEnd: () => setIsSpeakingSource(false),
      onError: () => setIsSpeakingSource(false),
    });
  };

  // Copy to Clipboard
  const handleCopy = async (text: string, label: string) => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    showToast(`${label} copied to clipboard!`);
  };

  // Quick Practice Phrases
  const SAMPLE_PHRASES = [
    'Hello, how are you today?',
    'Artificial intelligence is transforming education.',
    'Where is the nearest train station?',
    'Thank you very much for your kind assistance.',
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.innerWrapper}>
        {/* HERO SECTION */}
        <GlassCard style={styles.heroCard}>
          <View style={styles.heroBadgeRow}>
            <LinearGradient
              colors={['#3B82F6', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroBadge}
            >
              <Ionicons name="mic" size={13} color="#FFF" style={{ marginRight: 6 }} />
              <Text style={styles.heroBadgeText}>VOICE-TO-VOICE NEURAL MT</Text>
            </LinearGradient>
            <View style={[styles.statusPill, { backgroundColor: colors.tagBg }]}>
              <Text style={[styles.statusPillText, { color: colors.accentPrimary }]}>
                {isRecording
                  ? '● Recording Active'
                  : isTranslating
                  ? '● Translating Neural Beam...'
                  : isSpeakingTarget || isSpeakingSource
                  ? '● Audio Playback Active'
                  : '● Standalone Voice Module'}
              </Text>
            </View>
          </View>

          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
            Voice <Text style={{ color: colors.accentPrimary }}>Translation</Text>
          </Text>
          <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
            Speak in any of the 17 supported languages. Convert speech to text, translate via Meta NLLB-200 and AI4Bharat IndicTrans2, and listen to spoken translations in real time.
          </Text>

          {/* LANGUAGE SELECTOR BAR */}
          <View style={[styles.languageBar, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
            {/* Source Language Picker */}
            <TouchableOpacity
              onPress={() => setIsSourceModalOpen(true)}
              style={[styles.langPickerBtn, { backgroundColor: isDark ? 'rgba(30, 41, 59, 0.7)' : 'rgba(255, 255, 255, 0.9)' }]}
              activeOpacity={0.7}
              accessibilityLabel={`Select source language, currently ${sourceLang.name}`}
            >
              <Text style={styles.langFlag}>{sourceLang.flag}</Text>
              <View style={styles.langTextContainer}>
                <Text style={[styles.langLabel, { color: colors.textMuted }]}>SPEAK IN</Text>
                <Text style={[styles.langName, { color: colors.textPrimary }]} numberOfLines={1}>
                  {sourceLang.name}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Swap Languages Button */}
            <TouchableOpacity
              onPress={handleSwapLanguages}
              style={[styles.swapBtn, { backgroundColor: colors.tagBg, borderColor: colors.cardBorder }]}
              activeOpacity={0.7}
              accessibilityLabel="Swap source and target languages"
            >
              <Ionicons name="swap-horizontal" size={18} color={colors.accentPrimary} />
            </TouchableOpacity>

            {/* Target Language Picker */}
            <TouchableOpacity
              onPress={() => setIsTargetModalOpen(true)}
              style={[styles.langPickerBtn, { backgroundColor: isDark ? 'rgba(30, 41, 59, 0.7)' : 'rgba(255, 255, 255, 0.9)' }]}
              activeOpacity={0.7}
              accessibilityLabel={`Select target language, currently ${targetLang.name}`}
            >
              <Text style={styles.langFlag}>{targetLang.flag}</Text>
              <View style={styles.langTextContainer}>
                <Text style={[styles.langLabel, { color: colors.textMuted }]}>TRANSLATE TO</Text>
                <Text style={[styles.langName, { color: colors.textPrimary }]} numberOfLines={1}>
                  {targetLang.name}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </GlassCard>

        {/* UNSUPPORTED BROWSER BANNER */}
        {!hasSpeechRecognitionSupport && (
          <GlassCard style={[styles.warningBanner, { borderColor: colors.warning }]}>
            <Ionicons name="warning-outline" size={20} color={colors.warning} style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.warningTitle, { color: colors.warning }]}>
                Speech Recognition Not Supported in This Browser
              </Text>
              <Text style={[styles.warningDesc, { color: colors.textSecondary }]}>
                The Web Speech Recognition API is currently unavailable in this environment. For real microphone recording, please run VOXORA in Google Chrome, Microsoft Edge, or Safari.
              </Text>
            </View>
          </GlassCard>
        )}

        {/* ERROR MESSAGE BANNER */}
        {errorMessage && (
          <GlassCard style={[styles.errorBanner, { borderColor: colors.error }]}>
            <Ionicons name="alert-circle" size={20} color={colors.error} style={{ marginRight: 10 }} />
            <Text style={[styles.errorText, { color: colors.error }]}>{errorMessage}</Text>
            <TouchableOpacity onPress={() => setErrorMessage(null)} style={{ padding: 4 }}>
              <Ionicons name="close" size={16} color={colors.error} />
            </TouchableOpacity>
          </GlassCard>
        )}

        {/* MAIN VOICE INTERACTIVE CONSOLE */}
        <GlassCard style={styles.consoleCard}>
          {/* Centered Glowing Microphone Console */}
          <View style={styles.micConsoleWrapper}>
            {/* Visualizer concentric glowing waves */}
            <VoicePulseVisualizer
              isRecording={isRecording}
              isProcessing={isTranslating}
              isSpeaking={isSpeakingTarget || isSpeakingSource}
              size={120}
            />

            {/* Central Master Microphone Action Button */}
            <TouchableOpacity
              onPress={handleToggleRecording}
              style={[
                styles.mainMicBtn,
                {
                  shadowColor: isRecording ? '#EF4444' : '#6366F1',
                },
              ]}
              activeOpacity={0.8}
              accessibilityLabel={isRecording ? 'Stop recording speech' : 'Start recording speech'}
            >
              <LinearGradient
                colors={
                  isRecording
                    ? ['#EF4444', '#DC2626', '#B91C1C']
                    : ['#3B82F6', '#6366F1', '#8B5CF6']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.micBtnGradient}
              >
                <Ionicons
                  name={isRecording ? 'stop' : 'mic'}
                  size={42}
                  color="#FFFFFF"
                />
              </LinearGradient>
            </TouchableOpacity>

            {/* Status Heading Under Mic */}
            <Text style={[styles.micStatusText, { color: colors.textPrimary }]}>
              {isRecording
                ? `Listening in ${sourceLang.name}...`
                : isTranslating
                ? 'Synthesizing neural translation...'
                : isSpeakingTarget
                ? `Speaking translation in ${targetLang.name}...`
                : isSpeakingSource
                ? `Speaking input in ${sourceLang.name}...`
                : 'Tap Microphone to Speak'}
            </Text>

            <Text style={[styles.micSubStatusText, { color: colors.textMuted }]}>
              {isRecording
                ? 'Speak clearly into your microphone. Tap stop when finished.'
                : isTranslating
                ? 'Connecting to Meta NLLB-200 / AI4Bharat IndicTrans2 via FastAPI...'
                : hasSpeechRecognitionSupport
                ? `Ready for ${sourceLang.name} → ${targetLang.name} voice translation`
                : 'Speech recognition requires a supported web browser'}
            </Text>
          </View>

          {/* Master Control Buttons (Start, Stop, Translate, Clear, Play Audio) */}
          <View style={[styles.controlsRow, { borderTopColor: colors.borderSubtle }]}>
            {/* Start / Stop Button */}
            <TouchableOpacity
              onPress={handleToggleRecording}
              style={[
                styles.controlBtn,
                {
                  backgroundColor: isRecording
                    ? 'rgba(239, 68, 68, 0.15)'
                    : colors.tagBg,
                  borderColor: isRecording ? '#EF4444' : colors.cardBorder,
                },
              ]}
              activeOpacity={0.7}
            >
              <Ionicons
                name={isRecording ? 'stop-circle' : 'mic-outline'}
                size={16}
                color={isRecording ? '#EF4444' : colors.accentPrimary}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.controlBtnText,
                  { color: isRecording ? '#EF4444' : colors.textPrimary },
                ]}
              >
                {isRecording ? 'Stop Recording' : 'Start Recording'}
              </Text>
            </TouchableOpacity>

            {/* Translate Button */}
            <TouchableOpacity
              onPress={() => handleTranslate()}
              disabled={isTranslating || !activeTranscript}
              style={[
                styles.controlBtn,
                {
                  backgroundColor: colors.accentPrimary,
                  opacity: isTranslating || !activeTranscript ? 0.5 : 1,
                },
              ]}
              activeOpacity={0.7}
            >
              {isTranslating ? (
                <ActivityIndicator size="small" color="#FFF" style={{ marginRight: 6 }} />
              ) : (
                <Ionicons name="sparkles" size={16} color="#FFF" style={{ marginRight: 6 }} />
              )}
              <Text style={[styles.controlBtnText, { color: '#FFF' }]}>
                {isTranslating ? 'Translating...' : 'Translate'}
              </Text>
            </TouchableOpacity>

            {/* Play Target Audio Button */}
            <TouchableOpacity
              onPress={() => handlePlayTargetAudio()}
              disabled={!translationResult?.translatedText}
              style={[
                styles.controlBtn,
                {
                  backgroundColor: isSpeakingTarget
                    ? 'rgba(16, 185, 129, 0.2)'
                    : colors.tagBg,
                  borderColor: isSpeakingTarget ? colors.success : colors.cardBorder,
                  opacity: !translationResult?.translatedText ? 0.5 : 1,
                },
              ]}
              activeOpacity={0.7}
            >
              <Ionicons
                name={isSpeakingTarget ? 'volume-high' : 'volume-medium-outline'}
                size={16}
                color={isSpeakingTarget ? colors.success : colors.accentSecondary}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.controlBtnText,
                  { color: isSpeakingTarget ? colors.success : colors.textPrimary },
                ]}
              >
                {isSpeakingTarget ? 'Stop Audio' : 'Play Audio'}
              </Text>
            </TouchableOpacity>

            {/* Clear Button */}
            <TouchableOpacity
              onPress={handleClearAll}
              disabled={!activeTranscript && !translationResult}
              style={[
                styles.controlBtn,
                {
                  backgroundColor: colors.tagBg,
                  borderColor: colors.cardBorder,
                  opacity: !activeTranscript && !translationResult ? 0.5 : 1,
                },
              ]}
              activeOpacity={0.7}
            >
              <Ionicons name="trash-outline" size={16} color={colors.textMuted} style={{ marginRight: 6 }} />
              <Text style={[styles.controlBtnText, { color: colors.textMuted }]}>Clear</Text>
            </TouchableOpacity>
          </View>
        </GlassCard>

        {/* DUAL DISPLAY CARDS: RECOGNIZED SPEECH & TRANSLATED SPEECH */}
        <View style={[styles.transcriptGrid, isDesktop && styles.transcriptGridDesktop]}>
          {/* Card 1: Recognized Speech Transcript */}
          <GlassCard style={[styles.transcriptCard, isDesktop && styles.halfCard]}>
            <View style={[styles.cardHeader, { borderBottomColor: colors.borderSubtle }]}>
              <View style={styles.cardHeaderTitleRow}>
                <Text style={styles.cardFlag}>{sourceLang.flag}</Text>
                <View>
                  <Text style={[styles.cardHeaderTitle, { color: colors.textPrimary }]}>
                    Recognized Speech
                  </Text>
                  <Text style={[styles.cardHeaderSubtitle, { color: colors.textMuted }]}>
                    Source: {sourceLang.name} ({sourceLang.code})
                  </Text>
                </View>
              </View>

              <View style={styles.cardActionGroup}>
                {/* Listen to Source Speech button */}
                <TouchableOpacity
                  onPress={handlePlaySourceAudio}
                  disabled={!activeTranscript}
                  style={[styles.iconActionBtn, { backgroundColor: colors.tagBg, opacity: activeTranscript ? 1 : 0.4 }]}
                  accessibilityLabel="Read recognized speech aloud"
                >
                  <Ionicons
                    name={isSpeakingSource ? 'volume-high' : 'volume-medium-outline'}
                    size={16}
                    color={isSpeakingSource ? colors.accentPrimary : colors.textSecondary}
                  />
                </TouchableOpacity>

                {/* Copy recognized text button */}
                <TouchableOpacity
                  onPress={() => handleCopy(activeTranscript, 'Recognized speech')}
                  disabled={!activeTranscript}
                  style={[styles.iconActionBtn, { backgroundColor: colors.tagBg, opacity: activeTranscript ? 1 : 0.4 }]}
                  accessibilityLabel="Copy recognized speech"
                >
                  <Ionicons name="copy-outline" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.transcriptContent}>
              {activeTranscript ? (
                <ScrollView style={styles.textScroll} showsVerticalScrollIndicator={true}>
                  <Text style={[styles.transcriptText, { color: colors.textPrimary }]}>
                    {finalTranscript}
                    {interimTranscript ? (
                      <Text style={[styles.interimText, { color: colors.accentSecondary }]}>
                        {finalTranscript ? ' ' : ''}
                        {interimTranscript}
                      </Text>
                    ) : null}
                  </Text>
                </ScrollView>
              ) : (
                <View style={styles.emptyStateContainer}>
                  <Ionicons name="mic-outline" size={32} color={colors.borderStrong} />
                  <Text style={[styles.emptyStateTitle, { color: colors.textMuted }]}>
                    {isRecording ? 'Listening for speech...' : 'No spoken words captured yet'}
                  </Text>
                  <Text style={[styles.emptyStateSubtitle, { color: colors.textMuted }]}>
                    Tap the microphone above and speak clearly in {sourceLang.name}.
                  </Text>
                </View>
              )}
            </View>

            {/* Bottom Info Row */}
            <View style={[styles.cardFooter, { borderTopColor: colors.borderSubtle }]}>
              <Text style={[styles.footerMeta, { color: colors.textMuted }]}>
                {activeTranscript.length} characters
              </Text>
              {isRecording && (
                <View style={styles.liveRecordingTag}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveTagText}>LIVE AUDIO</Text>
                </View>
              )}
            </View>
          </GlassCard>

          {/* Card 2: Translated Output */}
          <GlassCard style={[styles.transcriptCard, isDesktop && styles.halfCard]}>
            <View style={[styles.cardHeader, { borderBottomColor: colors.borderSubtle }]}>
              <View style={styles.cardHeaderTitleRow}>
                <Text style={styles.cardFlag}>{targetLang.flag}</Text>
                <View>
                  <Text style={[styles.cardHeaderTitle, { color: colors.textPrimary }]}>
                    Translated Output
                  </Text>
                  <Text style={[styles.cardHeaderSubtitle, { color: colors.textMuted }]}>
                    Target: {targetLang.name} ({targetLang.code})
                  </Text>
                </View>
              </View>

              <View style={styles.cardActionGroup}>
                {/* Listen to Translated Speech button */}
                <TouchableOpacity
                  onPress={() => handlePlayTargetAudio()}
                  disabled={!translationResult?.translatedText}
                  style={[
                    styles.iconActionBtn,
                    {
                      backgroundColor: isSpeakingTarget ? 'rgba(16, 185, 129, 0.2)' : colors.tagBg,
                      opacity: translationResult?.translatedText ? 1 : 0.4,
                    },
                  ]}
                  accessibilityLabel="Read translation aloud"
                >
                  <Ionicons
                    name={isSpeakingTarget ? 'volume-high' : 'volume-medium-outline'}
                    size={16}
                    color={isSpeakingTarget ? colors.success : colors.accentPrimary}
                  />
                </TouchableOpacity>

                {/* Copy translation button */}
                <TouchableOpacity
                  onPress={() => handleCopy(translationResult?.translatedText || '', 'Translation')}
                  disabled={!translationResult?.translatedText}
                  style={[styles.iconActionBtn, { backgroundColor: colors.tagBg, opacity: translationResult?.translatedText ? 1 : 0.4 }]}
                  accessibilityLabel="Copy translation"
                >
                  <Ionicons name="copy-outline" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.transcriptContent}>
              {isTranslating ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={colors.accentPrimary} />
                  <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                    Translating speech into {targetLang.name}...
                  </Text>
                </View>
              ) : translationResult ? (
                <ScrollView style={styles.textScroll} showsVerticalScrollIndicator={true}>
                  <Text selectable style={[styles.translatedText, { color: colors.textPrimary }]}>
                    {translationResult.translatedText}
                  </Text>
                </ScrollView>
              ) : (
                <View style={styles.emptyStateContainer}>
                  <Ionicons name="language-outline" size={32} color={colors.borderStrong} />
                  <Text style={[styles.emptyStateTitle, { color: colors.textMuted }]}>
                    Translation will appear here
                  </Text>
                  <Text style={[styles.emptyStateSubtitle, { color: colors.textMuted }]}>
                    Once speech is recorded, the neural model translates it into {targetLang.name}.
                  </Text>
                </View>
              )}
            </View>

            {/* Bottom Info Row */}
            <View style={[styles.cardFooter, { borderTopColor: colors.borderSubtle }]}>
              {translationResult ? (
                <View style={styles.resultMetaRow}>
                  <Text style={[styles.footerMeta, { color: colors.accentPrimary }]}>
                    {translationResult.modelName}
                  </Text>
                  <Text style={[styles.footerMeta, { color: colors.textMuted }]}>
                    • {translationResult.latencyMs} ms
                  </Text>
                </View>
              ) : (
                <Text style={[styles.footerMeta, { color: colors.textMuted }]}>
                  Powered by Meta NLLB-200 & AI4Bharat IndicTrans2
                </Text>
              )}
            </View>
          </GlassCard>
        </View>

        {/* QUICK PRACTICE PHRASES */}
        <GlassCard style={styles.quickPhrasesCard}>
          <Text style={[styles.quickPhrasesTitle, { color: colors.textPrimary }]}>
            Practice Phrases
          </Text>
          <Text style={[styles.quickPhrasesSubtitle, { color: colors.textSecondary }]}>
            Tap any phrase to practice voice translation:
          </Text>
          <View style={styles.phrasesList}>
            {SAMPLE_PHRASES.map((phrase, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => {
                  setFinalTranscript(phrase);
                  setInterimTranscript('');
                  handleTranslate(phrase);
                }}
                style={[styles.phraseChip, { backgroundColor: colors.tagBg, borderColor: colors.cardBorder }]}
                activeOpacity={0.7}
              >
                <Ionicons name="chatbubble-outline" size={13} color={colors.accentPrimary} style={{ marginRight: 6 }} />
                <Text style={[styles.phraseChipText, { color: colors.textPrimary }]}>
                  "{phrase}"
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassCard>
      </View>

      {/* LANGUAGE SELECTOR MODALS */}
      <LanguageSelectorModal
        visible={isSourceModalOpen}
        onClose={() => setIsSourceModalOpen(false)}
        onSelect={(lang) => {
          setSourceLang(lang);
          setIsSourceModalOpen(false);
          speechRecognitionService.abort();
          setIsRecording(false);
        }}
        selectedLanguage={sourceLang}
        languages={SUPPORTED_LANGUAGES}
        title="Select Spoken Language"
        allowAutoDetect={false}
      />

      <LanguageSelectorModal
        visible={isTargetModalOpen}
        onClose={() => setIsTargetModalOpen(false)}
        onSelect={(lang) => {
          setTargetLang(lang);
          setIsTargetModalOpen(false);
        }}
        selectedLanguage={targetLang}
        languages={SUPPORTED_LANGUAGES}
        title="Select Target Language"
        allowAutoDetect={false}
      />

      {/* TOAST FEEDBACK */}
      <Toast
        visible={Boolean(toastMessage)}
        message={toastMessage || ''}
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
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  innerWrapper: {
    width: '100%',
    maxWidth: 1100,
    gap: 20,
  },
  heroCard: {
    padding: 24,
    gap: 16,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  heroBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  statusPill: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 22,
  },
  languageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 8,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
  },
  langPickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 10,
  },
  langFlag: {
    fontSize: 24,
  },
  langTextContainer: {
    flex: 1,
  },
  langLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  langName: {
    fontSize: 15,
    fontWeight: '700',
  },
  swapBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  warningDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  consoleCard: {
    padding: 24,
    alignItems: 'center',
    gap: 20,
  },
  micConsoleWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    position: 'relative',
    width: '100%',
  },
  mainMicBtn: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 8,
    zIndex: 10,
  },
  micBtnGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micStatusText: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 36,
    textAlign: 'center',
  },
  micSubStatusText: {
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
    maxWidth: 500,
  },
  controlsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  controlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  controlBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  transcriptGrid: {
    flexDirection: 'column',
    gap: 20,
  },
  transcriptGridDesktop: {
    flexDirection: 'row',
  },
  transcriptCard: {
    minHeight: 240,
    flexDirection: 'column',
  },
  halfCard: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  cardHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardFlag: {
    fontSize: 22,
  },
  cardHeaderTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardHeaderSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  cardActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transcriptContent: {
    flex: 1,
    padding: 18,
    minHeight: 140,
  },
  textScroll: {
    flex: 1,
  },
  transcriptText: {
    fontSize: 17,
    lineHeight: 26,
    fontWeight: '500',
  },
  interimText: {
    fontStyle: 'italic',
  },
  translatedText: {
    fontSize: 18,
    lineHeight: 28,
    fontWeight: '600',
  },
  emptyStateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  emptyStateTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyStateSubtitle: {
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 18,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  footerMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  resultMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveRecordingTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    gap: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
  },
  liveTagText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  quickPhrasesCard: {
    padding: 20,
    gap: 12,
  },
  quickPhrasesTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  quickPhrasesSubtitle: {
    fontSize: 12,
  },
  phrasesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  phraseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  phraseChipText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
