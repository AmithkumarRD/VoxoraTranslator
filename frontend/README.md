# VOXORA – Multilingual Text Translator
> **Phase 1: Frontend Development** | React Native • Expo • TypeScript • Expo Router

VOXORA is a modern, commercial-grade multilingual translation interface engineered specifically for Indian regional languages and international languages.

---

## 🚀 Key Highlights & Architecture

- **Model Evaluation Dashboard:** Integrated analytics suite computing 7 key NLP metrics: **BLEU**, **chrF**, **METEOR**, **TER**, **COMET**, **WER**, and **Inference Latency**, featuring automated benchmark evaluations and head-to-head comparison between **IndicTrans2** and **NLLB-200**.
- **Visual Design:** Dark navy background with glassmorphic cards, luminous blue/violet gradient accents (`#3B82F6` → `#6366F1` → `#8B5CF6`), subtle borders, backdrop blurs, and crisp typography.
- **Dual-Pane Translation Studio:** Responsive side-by-side translation layout on desktop/tablets and stacked view on mobile.
- **Language Intelligence:** 
  - **Indian Languages (11):** English, Hindi, Kannada, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Urdu.
  - **International Languages (6):** French, Spanish, German, Japanese, Chinese, Arabic.
  - **Script Auto-Detection:** Unicode codepoint analysis that recognizes Kannada, Devanagari, Tamil, Telugu, Malayalam, Gurmukhi, Bengali, Gujarati, Arabic/Perso-Arabic, CJK, and Latin scripts automatically.
- **Theme Engine:** Fully integrated dark and light themes with persistent user preference via `AsyncStorage`.
- **Translation History & Favorites:** Offline-first history manager with search, filtering, item deletion, favorite toggling, and one-click re-translation.
- **Phase 1 Modular Translation Service:** Simulated mock translation service clearly differentiated with educational metadata, simulated latency (400–750ms), and pre-configured endpoints for Phase 2 FastAPI integration.

---

## 📁 Project Structure

```
frontend/
├── app/
│   ├── _layout.tsx               # Root layout (Theme, Safe Area, History context, Persistent Header)
│   ├── index.tsx                 # Main Dual-Pane Translator Screen
│   ├── evaluation.tsx            # NLP Model Evaluation Studio & Comparison Dashboard
│   ├── history.tsx               # Translation History & Favorites Screen
│   └── about.tsx                 # Project Documentation & Architecture Screen
├── components/
│   ├── Header.tsx                # SaaS Navigation Header (Translate, Model Evaluation, History, About)
│   ├── GlassCard.tsx             # Reusable Glassmorphism Container with blur & glowing borders
│   ├── MetricCard.tsx            # NLP Evaluation Metric Card with Direction Indicator & Info Tooltip
│   ├── MetricInfoModal.tsx       # Formula, Definition & Guidance Explainer Modal
│   ├── ModelComparisonView.tsx   # Head-to-head comparison bars between IndicTrans2 and NLLB-200
│   ├── DatasetInfoCard.tsx       # Benchmark Dataset Info & Reference Verification Card
│   ├── LanguageSelectorModal.tsx # Filterable Modal with Indian & International category tabs
│   ├── Toast.tsx                 # Smooth floating toast notifications (copy, clear, swap)
│   └── DisclaimerBanner.tsx      # Transparent banner identifying Phase 1 Evaluation Mode
├── constants/
│   ├── colors.ts                 # Dark Navy & High-contrast Light design tokens & gradients
│   ├── languages.ts              # Supported language catalog, native scripts, ISO codes & flags
│   └── samplePrompts.ts          # Curated test expressions for immediate UI verification
├── context/
│   ├── ThemeContext.tsx          # Dynamic theme manager with local storage persistence
│   └── HistoryContext.tsx        # Translation history and favorites state management
├── services/
│   ├── apiConfig.ts              # FastAPI backend connection configuration for Phase 2
│   └── translationService.ts     # Modular translation service with Unicode script detection
├── types/
│   └── index.ts                  # Comprehensive TypeScript interfaces and models
└── utils/
    └── responsive.ts             # Screen breakpoint hooks for Desktop, Tablet, and Mobile
```

---

## 🛠️ Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Development Server
```bash
# Start Expo Metro Bundler
npm start

# Run directly on Web
npm run web

# Run on Android (Emulator or Expo Go)
npm run android
```

---

## 🔮 Phase 2: Connecting the Backend

In Phase 2, connect your Python FastAPI server running:
- **IndicTrans2** (AI4Bharat) for Indian languages
- **NLLB-200** (Meta) for international translations

Configure your backend URL in `frontend/services/apiConfig.ts`:
```typescript
export const API_CONFIG = {
  BASE_URL: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000',
  FORCE_MOCK_MODE: false, // Switch to false to route calls to FastAPI
  ...
};
```
