/**
 * LinguaAI - Speech Recognition Service
 * File: frontend/services/speechRecognitionService.ts
 * 
 * Provides real-time speech recognition using the standard Web Speech API
 * (window.SpeechRecognition / window.webkitSpeechRecognition).
 * Maps all 17 supported LinguaAI languages to BCP-47 speech locales.
 */

// Mapping LinguaAI language codes to BCP-47 Speech Recognition locale codes
export const SPEECH_LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  hi: 'hi-IN',
  kn: 'kn-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  ml: 'ml-IN',
  mr: 'mr-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  pa: 'pa-IN',
  ur: 'ur-IN',
  fr: 'fr-FR',
  es: 'es-ES',
  de: 'de-DE',
  ja: 'ja-JP',
  zh: 'zh-CN',
  ar: 'ar-SA',
};

export interface SpeechRecognitionCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onResult?: (finalTranscript: string, interimTranscript: string) => void;
  onError?: (errorMessage: string, errorCode?: string) => void;
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
}

/**
 * Checks whether Web Speech API SpeechRecognition is supported in the current environment.
 */
export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition
  );
}

export class SpeechRecognitionService {
  private recognition: any = null;
  private isListening: boolean = false;
  private finalTranscriptAccumulated: string = '';
  private currentLanguageCode: string = 'en';
  private callbacks: SpeechRecognitionCallbacks = {};

  constructor() {
    this.initRecognition();
  }

  private initRecognition(): boolean {
    if (!isSpeechRecognitionSupported()) {
      return false;
    }

    try {
      const SpeechRecognitionClass =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      this.recognition = new SpeechRecognitionClass();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;

      this.recognition.onstart = () => {
        this.isListening = true;
        this.callbacks.onStart?.();
      };

      this.recognition.onend = () => {
        this.isListening = false;
        this.callbacks.onEnd?.();
      };

      this.recognition.onspeechstart = () => {
        this.callbacks.onSpeechStart?.();
      };

      this.recognition.onspeechend = () => {
        this.callbacks.onSpeechEnd?.();
      };

      this.recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let newFinal = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            newFinal += item[0].transcript;
          } else {
            interimTranscript += item[0].transcript;
          }
        }

        if (newFinal) {
          this.finalTranscriptAccumulated += (this.finalTranscriptAccumulated ? ' ' : '') + newFinal.trim();
        }

        this.callbacks.onResult?.(this.finalTranscriptAccumulated, interimTranscript.trim());
      };

      this.recognition.onerror = (event: any) => {
        let errorMsg = 'Speech recognition encountered an unexpected error.';
        const code = event.error || '';

        switch (code) {
          case 'not-allowed':
          case 'permission-denied':
            errorMsg = 'Microphone permission was denied. Please allow microphone access in your browser to record speech.';
            break;
          case 'no-speech':
            errorMsg = 'No speech was detected. Please check your microphone and speak clearly.';
            break;
          case 'audio-capture':
            errorMsg = 'No microphone was found. Please ensure a working microphone is connected.';
            break;
          case 'network':
            errorMsg = 'Network error occurred during speech recognition. Please verify your internet connection.';
            break;
          case 'aborted':
            // Ignored - usually triggered by manual stop/clear
            return;
          default:
            errorMsg = `Speech recognition error: ${code}`;
        }

        this.callbacks.onError?.(errorMsg, code);
      };

      return true;
    } catch (e: any) {
      console.warn('Failed to initialize SpeechRecognition:', e);
      return false;
    }
  }

  /**
   * Starts listening to microphone input in the given language.
   */
  public start(langCode: string, callbacks: SpeechRecognitionCallbacks): boolean {
    if (!this.recognition && !this.initRecognition()) {
      callbacks.onError?.(
        'Speech Recognition is not supported on this browser or platform. Please use Google Chrome, Microsoft Edge, or Safari on desktop or Android.',
        'UNSUPPORTED'
      );
      return false;
    }

    // If already listening, stop previous session
    if (this.isListening) {
      this.stop();
    }

    this.callbacks = callbacks;
    this.currentLanguageCode = langCode;
    this.finalTranscriptAccumulated = '';

    const bcp47Locale = SPEECH_LOCALE_MAP[langCode.toLowerCase()] || 'en-US';
    this.recognition.lang = bcp47Locale;

    try {
      this.recognition.start();
      return true;
    } catch (e: any) {
      console.warn('SpeechRecognition start error:', e);
      callbacks.onError?.(e.message || 'Failed to start microphone recording.', 'START_ERROR');
      return false;
    }
  }

  /**
   * Stops recording and finalizes transcription.
   */
  public stop(): void {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (e) {
        // Safe ignore
      }
    }
    this.isListening = false;
  }

  /**
   * Aborts active recording immediately without processing pending audio.
   */
  public abort(): void {
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch (e) {
        // Safe ignore
      }
    }
    this.isListening = false;
    this.finalTranscriptAccumulated = '';
  }

  public getIsListening(): boolean {
    return this.isListening;
  }

  public resetTranscript(): void {
    this.finalTranscriptAccumulated = '';
  }
}

// Global Singleton Instance
export const speechRecognitionService = new SpeechRecognitionService();
