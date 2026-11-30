export interface SamplePrompt {
  id: string;
  title: string;
  text: string;
  sourceLang: string;
  targetLang: string;
}

export const SAMPLE_PROMPTS: SamplePrompt[] = [
  {
    id: '1',
    title: 'Technology & AI',
    text: 'Artificial Intelligence and Natural Language Processing are transforming how humans communicate across linguistic boundaries.',
    sourceLang: 'en',
    targetLang: 'hi',
  },
  {
    id: '2',
    title: 'Indian Heritage',
    text: 'Kannada is one of the classical Dravidian languages of India, known for its rich literary tradition spanning centuries.',
    sourceLang: 'en',
    targetLang: 'kn',
  },
  {
    id: '3',
    title: 'Hindi Greeting',
    text: 'नमस्ते! वोक्सोरा (VOXORA) अनुवादक में आपका स्वागत है।',
    sourceLang: 'hi',
    targetLang: 'en',
  },
  {
    id: '4',
    title: 'Global Travel',
    text: 'Could you please help me find the nearest train station and recommend a local restaurant?',
    sourceLang: 'en',
    targetLang: 'fr',
  },
];
