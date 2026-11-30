import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Animated,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useHistory } from '../context/HistoryContext';
import { useEvaluation } from '../context/EvaluationContext';
import { useResponsive } from '../utils/responsive';
import { Language, TranslationResult } from '../types';
import { EvaluationRecord } from '../types/evaluation';
import {
  SUPPORTED_LANGUAGES,
  SOURCE_LANGUAGES,
  TARGET_LANGUAGES,
  AUTO_DETECT_LANGUAGE,
  getLanguageByCode,
} from '../constants/languages';
import { translateText, detectLanguageByScript } from '../services/translationService';
import { API_CONFIG } from '../services/apiConfig';
import { SAMPLE_PROMPTS } from '../constants/samplePrompts';
import { LanguageSelectorModal } from '../components/LanguageSelectorModal';
import { GlassCard } from '../components/GlassCard';
import { Toast } from '../components/Toast';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

export default function TranslatorScreen() {
  const { colors, isDark } = useTheme();
  const { isDesktop, isTablet } = useResponsive();
  const { addHistoryItem } = useHistory();
  const { recordTranslation, evaluateRecordWithReference } = useEvaluation();
  const router = useRouter();

  // Translation States
  const [sourceLang, setSourceLang] = useState<Language>(AUTO_DETECT_LANGUAGE);
  const [targetLang, setTargetLang] = useState<Language>(getLanguageByCode('kn')); // Kannada as default target
  const [inputText, setInputText] = useState('');
  const [translationResult, setTranslationResult] = useState<TranslationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Optional Reference Translation for Model Evaluation
  const [referenceText, setReferenceText] = useState('');
  const [showReferenceInput, setShowReferenceInput] = useState(false);
  const [lastEvaluation, setLastEvaluation] = useState<EvaluationRecord | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);

  // Modals & UI States
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [toastConfig, setToastConfig] = useState<{ visible: boolean; message: string; type: 'success' | 'info' | 'error' }>({
    visible: false,
    message: '',
    type: 'success',
  });

  // Animation values
  const swapAnim = useRef(new Animated.Value(0)).current;

  // Trigger toast
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastConfig({ visible: true, message, type });
  };

  // Language Swap
  const handleSwapLanguages = () => {
    Animated.sequence([
      Animated.timing(swapAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
      Animated.timing(swapAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
    ]).start();

    let newSource: Language;
    let newTarget: Language;

    if (sourceLang.code === 'auto') {
      // If Auto Detect is active, check if we have a detected script or fallback to English
      const detected = translationResult?.detectedLang || detectLanguageByScript(inputText);
      newSource = targetLang;
      newTarget = (detected && detected.code !== 'auto' && detected.code !== targetLang.code)
        ? detected
        : (targetLang.code === 'en' ? getLanguageByCode('hi') : getLanguageByCode('en'));
    } else {
      newSource = targetLang;
      newTarget = sourceLang;
    }

    setSourceLang(newSource);
    setTargetLang(newTarget);

    // CRITICAL REQUIREMENT:
    // Preserve the user's input text appropriately.
    // Avoid accidentally treating an old translation as new input.
    // Clear translationResult so stale reverse translations are not displayed.
    setTranslationResult(null);
    setLastEvaluation(null);
    setErrorMessage(null);

    showToast(`Swapped: ${newSource.name} ⇄ ${newTarget.name}`, 'info');
  };

  // Perform Translation
  const handleTranslate = async () => {
    if (!inputText.trim()) {
      setErrorMessage('Please enter text to translate.');
      showToast('Please enter text first', 'info');
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const result = await translateText({
        text: inputText,
        sourceLang: sourceLang.code,
        targetLang: targetLang.code,
      });

      setTranslationResult(result);

      // Save to History
      await addHistoryItem({
        sourceText: inputText.trim(),
        translatedText: result.translatedText,
        sourceLang: result.sourceLang,
        targetLang: result.targetLang,
        detectedLang: result.detectedLang,
        isMock: result.isMock,
      });

      // Dynamically record to EvaluationContext with real input, output, language pair & inference time
      const evalRec = await recordTranslation({
        sourceText: inputText.trim(),
        translatedText: result.translatedText,
        referenceText: referenceText.trim() || undefined,
        sourceLang: result.sourceLang,
        targetLang: result.targetLang,
        modelName: result.modelName,
        inferenceTimeMs: result.latencyMs,
      });
      setLastEvaluation(evalRec);

      if (evalRec.hasReference && evalRec.bleu !== null) {
        showToast(`Translated & Evaluated: BLEU ${evalRec.bleu}% (⚡ ${result.latencyMs}ms)`, 'success');
      } else {
        showToast(`Translated successfully (⚡ ${result.latencyMs}ms)`, 'success');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Translation failed. Please try again.');
      showToast(err.message || 'Translation failed', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Evaluate Current Translation with Reference
  const handleEvaluateTranslation = async () => {
    if (!translationResult) {
      showToast('Please translate text first', 'info');
      return;
    }

    if (!referenceText.trim()) {
      setShowReferenceInput(true);
      setErrorMessage('Please enter a ground-truth reference translation below to calculate quality metrics.');
      showToast('Reference translation required', 'info');
      return;
    }

    setIsEvaluating(true);
    setErrorMessage(null);

    try {
      let evalRec: EvaluationRecord;
      if (lastEvaluation?.id) {
        evalRec = await evaluateRecordWithReference(lastEvaluation.id, referenceText.trim());
      } else {
        evalRec = await recordTranslation({
          sourceText: inputText.trim(),
          translatedText: translationResult.translatedText,
          referenceText: referenceText.trim(),
          sourceLang: translationResult.sourceLang,
          targetLang: translationResult.targetLang,
          modelName: translationResult.modelName,
          inferenceTimeMs: translationResult.latencyMs,
        });
      }
      setLastEvaluation(evalRec);
      showToast(`Evaluation completed! BLEU: ${evalRec.bleu}%, chrF: ${evalRec.chrf}`, 'success');
    } catch (err: any) {
      setErrorMessage(err.message || 'Evaluation failed.');
      showToast(err.message || 'Evaluation failed', 'error');
    } finally {
      setIsEvaluating(false);
    }
  };

  // Evaluation Badge Action (Navigate to dashboard if evaluated, or prompt for reference)
  const handleBadgePress = () => {
    if (lastEvaluation?.hasReference && lastEvaluation.bleu !== null) {
      router.push('/evaluation');
    } else {
      setShowReferenceInput(true);
      if (referenceText.trim()) {
        handleEvaluateTranslation();
      } else {
        showToast('Enter reference translation below to calculate scores', 'info');
      }
    }
  };

  // Copy to Clipboard
  const handleCopy = async (text: string) => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    showToast('Copied to clipboard!', 'success');
  };

  // Clear Source Text
  const handleClearSource = () => {
    setInputText('');
    setErrorMessage(null);
  };

  // Clear Output
  const handleClearOutput = () => {
    setTranslationResult(null);
  };

  // Use Sample Prompt
  const handleSelectPrompt = (text: string, src: string, tgt: string) => {
    setInputText(text);
    setSourceLang(getLanguageByCode(src));
    setTargetLang(getLanguageByCode(tgt));
    setErrorMessage(null);
  };

  // Swap icon rotation interpolation
  const swapRotate = swapAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const isWideScreen = isDesktop || isTablet;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.workspaceWrapper}>
        {/* Banner */}
        <DisclaimerBanner />

        {/* Translation Card Container */}
        <GlassCard style={styles.mainCard}>
          {/* Language Selector Header Bar */}
          <View
            style={[
              styles.languagesBar,
              {
                backgroundColor: isDark ? 'rgba(10, 16, 32, 0.7)' : 'rgba(241, 245, 249, 0.85)',
                borderBottomColor: colors.borderSubtle,
              },
            ]}
          >
            {/* Source Language Button */}
            <TouchableOpacity
              onPress={() => setSourceModalOpen(true)}
              style={[
                styles.langSelectBtn,
                {
                  backgroundColor: isDark ? 'rgba(19, 29, 53, 0.8)' : '#FFFFFF',
                  borderColor: colors.cardBorder,
                },
              ]}
              activeOpacity={0.7}
            >
              <Text style={styles.flagIcon}>{sourceLang.flag}</Text>
              <View style={styles.langNameCol}>
                <Text style={[styles.langSelectLabel, { color: colors.textPrimary }]}>
                  {sourceLang.name}
                </Text>
                {sourceLang.code === 'auto' ? (
                  <Text style={[styles.langNativeLabel, { color: colors.accentPrimary }]}>
                    Detect Language
                  </Text>
                ) : (
                  <Text style={[styles.langNativeLabel, { color: colors.textMuted }]}>
                    {sourceLang.nativeName}
                  </Text>
                )}
              </View>
              <Ionicons name="chevron-down" size={16} color={colors.textSecondary} style={{ marginLeft: 6 }} />
            </TouchableOpacity>

            {/* Swap Languages Button */}
            <Animated.View style={{ transform: [{ rotate: swapRotate }] }}>
              <TouchableOpacity
                onPress={handleSwapLanguages}
                style={[
                  styles.swapButton,
                  {
                    backgroundColor: colors.tagBg,
                    borderColor: colors.cardBorder,
                  },
                ]}
                activeOpacity={0.7}
                accessibilityLabel="Swap Languages"
              >
                <Ionicons
                  name="swap-horizontal"
                  size={20}
                  color={colors.accentPrimary}
                />
              </TouchableOpacity>
            </Animated.View>

            {/* Target Language Button */}
            <TouchableOpacity
              onPress={() => setTargetModalOpen(true)}
              style={[
                styles.langSelectBtn,
                {
                  backgroundColor: isDark ? 'rgba(19, 29, 53, 0.8)' : '#FFFFFF',
                  borderColor: colors.cardBorder,
                },
              ]}
              activeOpacity={0.7}
            >
              <Text style={styles.flagIcon}>{targetLang.flag}</Text>
              <View style={styles.langNameCol}>
                <Text style={[styles.langSelectLabel, { color: colors.textPrimary }]}>
                  {targetLang.name}
                </Text>
                <Text style={[styles.langNativeLabel, { color: colors.textMuted }]}>
                  {targetLang.nativeName}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={16} color={colors.textSecondary} style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          </View>

          {/* Translation Dual-Panels */}
          <View style={[styles.panelsContainer, isWideScreen ? styles.panelsRow : styles.panelsColumn]}>
            {/* SOURCE INPUT PANEL */}
            <View
              style={[
                styles.panel,
                isWideScreen && {
                  borderRightWidth: 1,
                  borderRightColor: colors.borderSubtle,
                },
              ]}
            >
              <View style={styles.inputHeader}>
                <Text style={[styles.panelLabel, { color: colors.textMuted }]}>
                  Source Text
                  {translationResult?.detectedLang && sourceLang.code === 'auto' && (
                    <Text style={{ color: colors.accentPrimary }}>
                      {' '}(Detected: {translationResult.detectedLang.name})
                    </Text>
                  )}
                </Text>
                {inputText.length > 0 && (
                  <TouchableOpacity
                    onPress={handleClearSource}
                    style={styles.clearBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close" size={16} color={colors.textMuted} />
                    <Text style={[styles.clearBtnText, { color: colors.textMuted }]}>Clear</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TextInput
                value={inputText}
                onChangeText={(text) => {
                  setInputText(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Type or paste text to translate..."
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={API_CONFIG.MAX_CHARACTER_LIMIT}
                style={[
                  styles.textArea,
                  {
                    color: colors.textPrimary,
                  },
                ]}
                textAlignVertical="top"
              />

              {/* Character Counter & Bottom Controls */}
              <View style={[styles.panelBottomBar, { borderTopColor: colors.borderSubtle }]}>
                <View style={styles.counterRow}>
                  <Text
                    style={[
                      styles.counterText,
                      {
                        color:
                          inputText.length >= API_CONFIG.MAX_CHARACTER_LIMIT
                            ? colors.error
                            : colors.textMuted,
                      },
                    ]}
                  >
                    {inputText.length.toLocaleString()} / {API_CONFIG.MAX_CHARACTER_LIMIT.toLocaleString()}
                  </Text>
                </View>

                {/* Translate CTA Button */}
                <TouchableOpacity
                  onPress={handleTranslate}
                  disabled={isLoading || !inputText.trim()}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={
                      !inputText.trim() || isLoading
                        ? ['#475569', '#334155']
                        : ['#3B82F6', '#6366F1', '#8B5CF6']
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.translateBtn}
                  >
                    {isLoading ? (
                      <>
                        <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                        <Text style={styles.translateBtnText}>Translating...</Text>
                      </>
                    ) : (
                      <>
                        <Ionicons name="sparkles" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
                        <Text style={styles.translateBtnText}>Translate</Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>

            {/* TARGET OUTPUT PANEL */}
            <View
              style={[
                styles.panel,
                !isWideScreen && {
                  borderTopWidth: 1,
                  borderTopColor: colors.borderSubtle,
                },
              ]}
            >
              <View style={styles.outputHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={[styles.panelLabel, { color: colors.textMuted }]}>
                    Translation ({targetLang.name})
                  </Text>
                  {translationResult && (
                    <View style={[styles.mockIndicator, { backgroundColor: colors.tagBg, flexDirection: 'row', alignItems: 'center' }]}>
                      <Ionicons name="hardware-chip" size={11} color={colors.accentPrimary} style={{ marginRight: 4 }} />
                      <Text style={[styles.mockIndicatorText, { color: colors.accentPrimary }]}>
                        {translationResult.modelName}
                      </Text>
                    </View>
                  )}
                </View>

                {translationResult && (
                  <View style={styles.outputActionsRow}>
                    <TouchableOpacity
                      onPress={() => handleCopy(translationResult.translatedText)}
                      style={[styles.outputActionBtn, { backgroundColor: colors.tagBg }]}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel="Copy Translation"
                    >
                      <Ionicons name="copy-outline" size={15} color={colors.accentPrimary} />
                      <Text style={[styles.actionBtnText, { color: colors.accentPrimary }]}>Copy</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={handleClearOutput}
                      style={[styles.outputActionBtn, { backgroundColor: colors.tagBg, marginLeft: 6 }]}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityLabel="Clear Output"
                    >
                      <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Output Content */}
              <View style={styles.outputContentWrapper}>
                {isLoading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.accentPrimary} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                      Synthesizing multilingual representation...
                    </Text>
                  </View>
                ) : translationResult ? (
                  <ScrollView style={styles.outputScrollView} showsVerticalScrollIndicator={true}>
                    <Text
                      selectable
                      style={[
                        styles.outputText,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {translationResult.translatedText}
                    </Text>
                  </ScrollView>
                ) : (
                  <View style={styles.placeholderContainer}>
                    <Ionicons name="chatbubble-ellipses-outline" size={36} color={colors.borderStrong} />
                    <Text style={[styles.placeholderText, { color: colors.textMuted }]}>
                      Translation will appear here
                    </Text>
                    <Text style={[styles.placeholderSubtext, { color: colors.textMuted }]}>
                      Supports 11 Indian & 6 International languages
                    </Text>
                  </View>
                )}
              </View>

              {/* Output Footer with Metadata & Live Evaluation Link */}
              {translationResult && (
                <View style={[styles.panelBottomBar, { borderTopColor: colors.borderSubtle, flexWrap: 'wrap', gap: 8 }]}>
                  <View style={styles.metaRow}>
                    <Ionicons name="flash-outline" size={14} color={colors.accentSecondary} />
                    <Text style={[styles.metaText, { color: colors.textMuted }]}>
                      {translationResult.latencyMs}ms • {translationResult.modelName}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={handleBadgePress}
                    style={[
                      styles.evalBadgeBtn,
                      {
                        backgroundColor:
                          (lastEvaluation?.hasReference && lastEvaluation.bleu !== null) ||
                          (lastEvaluation?.comet !== null && lastEvaluation?.comet !== undefined)
                            ? 'rgba(99, 102, 241, 0.15)'
                            : colors.tagBg,
                      },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={
                        (lastEvaluation?.hasReference && lastEvaluation.bleu !== null) ||
                        (lastEvaluation?.comet !== null && lastEvaluation?.comet !== undefined)
                          ? 'analytics'
                          : 'information-circle-outline'
                      }
                      size={12}
                      color={
                        (lastEvaluation?.hasReference && lastEvaluation.bleu !== null) ||
                        (lastEvaluation?.comet !== null && lastEvaluation?.comet !== undefined)
                          ? colors.accentPrimary
                          : colors.textMuted
                      }
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[
                        styles.evalBadgeText,
                        {
                          color:
                            (lastEvaluation?.hasReference && lastEvaluation.bleu !== null) ||
                            (lastEvaluation?.comet !== null && lastEvaluation?.comet !== undefined)
                              ? colors.accentPrimary
                              : colors.textMuted,
                        },
                      ]}
                    >
                      {lastEvaluation?.hasReference && lastEvaluation.bleu !== null
                        ? `BLEU: ${lastEvaluation.bleu}% • chrF: ${lastEvaluation.chrf}${lastEvaluation.comet !== null && lastEvaluation.comet !== undefined ? ` • COMET: ${lastEvaluation.comet.toFixed(4)}` : ''} • View Dashboard →`
                        : lastEvaluation?.comet !== null && lastEvaluation?.comet !== undefined
                        ? `COMETKiwi: ${lastEvaluation.comet.toFixed(4)} (QE) • View Dashboard →`
                        : 'Evaluation: Reference required'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>

          {/* OPTIONAL GROUND-TRUTH REFERENCE PANEL (DYNAMIC EVALUATION) */}
          <View style={[styles.referenceCard, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
            <TouchableOpacity
              onPress={() => setShowReferenceInput((prev) => !prev)}
              style={styles.referenceHeader}
              activeOpacity={0.7}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 8, flexWrap: 'wrap' }}>
                <Ionicons
                  name={referenceText.trim() ? 'checkmark-circle' : 'analytics-outline'}
                  size={16}
                  color={referenceText.trim() ? colors.success : colors.accentPrimary}
                />
                <Text style={[styles.referenceTitle, { color: colors.textPrimary }]}>
                  Optional Ground-Truth Reference
                  <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '400' }}> (for Model Evaluation)</Text>
                </Text>
                {referenceText.trim().length > 0 && (
                  <View style={[styles.refProvidedBadge, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                    <Text style={{ color: colors.success, fontSize: 10, fontWeight: '700' }}>Reference Ready</Text>
                  </View>
                )}
              </View>
              <Ionicons
                name={showReferenceInput ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {(showReferenceInput || referenceText.length > 0) && (
              <View style={{ marginTop: 10 }}>
                <TextInput
                  value={referenceText}
                  onChangeText={setReferenceText}
                  placeholder={`Enter verified human reference in ${targetLang.name} to evaluate BLEU, chrF, METEOR, TER...`}
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={[
                    styles.referenceTextInput,
                    {
                      color: colors.textPrimary,
                      backgroundColor: isDark ? 'rgba(10, 15, 29, 0.6)' : '#FFFFFF',
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                />
                <View style={styles.referenceFooter}>
                  <Text style={[styles.referenceHint, { color: colors.textMuted }]}>
                    {referenceText.trim()
                      ? '✓ Ground-truth reference provided. Quality metrics will be computed dynamically.'
                      : 'Provide a human reference to compute BLEU, chrF, METEOR, TER & WER. If empty, quality metrics will show "Reference required".'}
                  </Text>
                  {translationResult && (
                    <TouchableOpacity
                      onPress={handleEvaluateTranslation}
                      disabled={isEvaluating}
                      style={[styles.evaluateActionBtn, { backgroundColor: colors.accentPrimary }]}
                      activeOpacity={0.8}
                    >
                      {isEvaluating ? (
                        <>
                          <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
                          <Text style={styles.evaluateActionBtnText}>Calculating...</Text>
                        </>
                      ) : (
                        <>
                          <Ionicons name="calculator-outline" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                          <Text style={styles.evaluateActionBtnText}>Evaluate Translation</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}
          </View>
        </GlassCard>

        {/* Error Notification Banner if any */}
        {errorMessage && (
          <View
            style={[
              styles.errorCard,
              {
                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.08)',
                borderColor: colors.error,
              },
            ]}
          >
            <Ionicons name="alert-circle" size={18} color={colors.error} style={{ marginRight: 8 }} />
            <Text style={[styles.errorCardText, { color: colors.error }]}>{errorMessage}</Text>
          </View>
        )}

        {/* Quick Sample Prompts Section */}
        <View style={styles.promptsSection}>
          <View style={styles.promptsHeader}>
            <Ionicons name="bulb-outline" size={16} color={colors.accentPrimary} style={{ marginRight: 6 }} />
            <Text style={[styles.promptsTitle, { color: colors.textSecondary }]}>
              Try sample expressions
            </Text>
          </View>
          <View style={styles.chipsRow}>
            {SAMPLE_PROMPTS.map((prompt) => (
              <TouchableOpacity
                key={prompt.id}
                onPress={() => handleSelectPrompt(prompt.text, prompt.sourceLang, prompt.targetLang)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isDark ? 'rgba(19, 29, 53, 0.7)' : '#FFFFFF',
                    borderColor: colors.cardBorder,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipTitle, { color: colors.accentPrimary }]}>{prompt.title}: </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.chipText, { color: colors.textPrimary }]}
                >
                  {prompt.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Language Selector Modals - Unified Shared Configuration */}
      <LanguageSelectorModal
        visible={sourceModalOpen}
        onClose={() => setSourceModalOpen(false)}
        onSelect={(lang) => setSourceLang(lang)}
        selectedLanguage={sourceLang}
        languages={SUPPORTED_LANGUAGES}
        title="Select Source Language"
        allowAutoDetect={true}
      />

      <LanguageSelectorModal
        visible={targetModalOpen}
        onClose={() => setTargetModalOpen(false)}
        onSelect={(lang) => setTargetLang(lang)}
        selectedLanguage={targetLang}
        languages={SUPPORTED_LANGUAGES}
        title="Select Target Language"
        allowAutoDetect={false}
      />

      {/* In-app Toast */}
      <Toast
        visible={toastConfig.visible}
        message={toastConfig.message}
        type={toastConfig.type}
        onDismiss={() => setToastConfig((prev) => ({ ...prev, visible: false }))}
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
    paddingVertical: 20,
    alignItems: 'center',
  },
  workspaceWrapper: {
    maxWidth: 1200,
    width: '100%',
  },
  mainCard: {
    marginTop: 8,
    borderRadius: 20,
  },
  languagesBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  langSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    maxWidth: 240,
  },
  flagIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  langNameCol: {
    flex: 1,
  },
  langSelectLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  langNativeLabel: {
    fontSize: 11,
    marginTop: 1,
  },
  swapButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 10,
  },
  panelsContainer: {
    minHeight: 380,
  },
  panelsRow: {
    flexDirection: 'row',
  },
  panelsColumn: {
    flexDirection: 'column',
  },
  panel: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: 340,
  },
  inputHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 6,
  },
  panelLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '500',
  },
  textArea: {
    flex: 1,
    minHeight: 220,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 16,
    lineHeight: 24,
    outlineStyle: 'none' as any,
  },
  panelBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  counterText: {
    fontSize: 12,
    fontWeight: '500',
  },
  translateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 3,
  },
  translateBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  outputHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 6,
  },
  mockIndicator: {
    marginLeft: 8,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  mockIndicatorText: {
    fontSize: 10,
    fontWeight: '700',
  },
  outputActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  outputActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  outputContentWrapper: {
    flex: 1,
    minHeight: 220,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  outputScrollView: {
    flex: 1,
  },
  outputText: {
    fontSize: 16,
    lineHeight: 25,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    minHeight: 200,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '500',
  },
  placeholderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
    gap: 8,
  },
  placeholderText: {
    fontSize: 15,
    fontWeight: '600',
  },
  placeholderSubtext: {
    fontSize: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorCardText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  promptsSection: {
    marginTop: 24,
  },
  promptsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  promptsTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: '100%',
  },
  chipTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  chipText: {
    fontSize: 12,
    maxWidth: 240,
  },
  referenceCard: {
    marginTop: 16,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  referenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  referenceTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  refProvidedBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  referenceTextInput: {
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 14,
    lineHeight: 20,
    outlineStyle: 'none' as any,
  },
  referenceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  referenceHint: {
    fontSize: 11,
    flex: 1,
    minWidth: 200,
  },
  evaluateActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  evaluateActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  evalBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginLeft: 'auto',
  },
  evalBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
