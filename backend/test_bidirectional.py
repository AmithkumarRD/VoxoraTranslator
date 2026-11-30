import os
import sys

sys.path.insert(0, os.path.abspath("."))

from backend.models.translator_adapter import NeuralTranslatorAdapter

adapter = NeuralTranslatorAdapter.get_instance()

pairs = [
    # Required minimum pairs
    ("en", "kn", "Hello, how are you?"),
    ("kn", "en", "ನಮಸ್ಕಾರ, ನೀವು ಹೇಗಿದ್ದೀರಿ?"),
    ("en", "hi", "Good morning, have a great day."),
    ("hi", "en", "सुप्रभात, आपका दिन शुभ हो।"),
    ("ta", "te", "வணக்கம், நீங்கள் எப்படி இருக்கிறீர்கள்?"),
    ("te", "ta", "నమస్కారం, మీరు ఎలా ఉన్నారు?"),
    ("ml", "en", "നമസ്കാരം, സുഖമാണോ?"),
    ("en", "ml", "Hello, are you doing well?"),
    # Additional bidirectional pairs
    ("mr", "gu", "नमस्कार, तुम्ही कसे आहात?"),
    ("gu", "mr", "નમસ્તે, તમે કેમ છો?"),
    ("fr", "es", "Bonjour, comment allez-vous?"),
    ("es", "fr", "Hola, ¿cómo estás?"),
    ("en", "ja", "Welcome to LinguaAI translation system."),
    ("ja", "en", "LinguaAI翻訳システムへようこそ。"),
    ("ar", "de", "مرحبا بك في العالم الجديد"),
    ("de", "ar", "Guten Morgen, mein Freund.")
]

print("=== TESTING BIDIRECTIONAL TRANSLATION ===")
for src, tgt, txt in pairs:
    res = adapter.translate(txt, src, tgt)
    print(f"[{src} -> {tgt}] ({res['processing_time_ms']}ms)")
    print(f"  Source:     {txt}")
    print(f"  Translated: {res['translated_text']}")
    print(f"  Model:      {res['model_used']}\n")
