/**
 * LinguaAI - Text-to-Speech (TTS) Service
 * File: frontend/services/textToSpeechService.ts
 * 
 * Provides real speech synthesis using the standard Web Speech API
 * (window.speechSynthesis / SpeechSynthesisUtterance).
 * Reads recognized or translated text aloud in any of the 17 supported languages.
 */

import { SPEECH_LOCALE_MAP } from './speechRecognitionService';

export interface TextToSpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (errorMessage: string) => void;
}

export function isTtsSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export class TextToSpeechService {
  private isSpeakingActive: boolean = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;

  /**
   * Speaks the given text using speech synthesis in the target language.
   */
  public speak(
    text: string,
    langCode: string,
    callbacks?: TextToSpeechCallbacks
  ): boolean {
    if (!text || !text.trim()) {
      callbacks?.onError?.('Cannot speak empty text.');
      return false;
    }

    if (!isTtsSupported()) {
      callbacks?.onError?.('Text-to-Speech is not supported in this browser.');
      return false;
    }

    try {
      // Cancel any ongoing speech first
      this.stop();

      const utterance = new SpeechSynthesisUtterance(text.trim());
      const targetLocale = SPEECH_LOCALE_MAP[langCode.toLowerCase()] || 'en-US';
      utterance.lang = targetLocale;
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      // Select matching voice if available
      const voices = window.speechSynthesis.getVoices();
      if (voices && voices.length > 0) {
        const langPrefix = targetLocale.split('-')[0].toLowerCase();
        const bestVoice =
          voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
        if (bestVoice) {
          utterance.voice = bestVoice;
        }
      }

      utterance.onstart = () => {
        this.isSpeakingActive = true;
        callbacks?.onStart?.();
      };

      utterance.onend = () => {
        this.isSpeakingActive = false;
        this.currentUtterance = null;
        callbacks?.onEnd?.();
      };

      utterance.onerror = (event: any) => {
        this.isSpeakingActive = false;
        this.currentUtterance = null;
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          callbacks?.onError?.(`Speech synthesis error: ${event.error || 'Playback failed'}`);
        } else {
          callbacks?.onEnd?.();
        }
      };

      this.currentUtterance = utterance;
      window.speechSynthesis.speak(utterance);
      return true;
    } catch (e: any) {
      console.warn('TTS speak error:', e);
      this.isSpeakingActive = false;
      this.currentUtterance = null;
      callbacks?.onError?.(e.message || 'Speech playback failed.');
      return false;
    }
  }

  /**
   * Stops any ongoing audio playback.
   */
  public stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {
        // Safe ignore
      }
    }
    this.isSpeakingActive = false;
    this.currentUtterance = null;
  }

  public isSpeaking(): boolean {
    return this.isSpeakingActive;
  }
}

// Global Singleton Instance
export const textToSpeechService = new TextToSpeechService();
