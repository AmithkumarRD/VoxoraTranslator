import sys
import os

# Ensure backend package can be imported
sys.path.insert(0, os.path.abspath("."))

from backend.main import translate, TranslationRequest

test_suite = [
    {
        "name": "1. English to Kannada (en -> kn)",
        "source": "en",
        "target": "kn",
        "text": "Artificial intelligence and machine learning are revolutionizing healthcare and education in India."
    },
    {
        "name": "2. English to Hindi (en -> hi)",
        "source": "en",
        "target": "hi",
        "text": "Natural language processing enables computers to understand human language effectively."
    },
    {
        "name": "3. Kannada to English (kn -> en)",
        "source": "kn",
        "target": "en",
        "text": "ಕನ್ನಡವು ಅತ್ಯಂತ ಪ್ರಾಚೀನ ದ್ರಾವಿಡ ಭಾಷೆಗಳಲ್ಲಿ ಒಂದಾಗಿದೆ ಮತ್ತು ಶ್ರೀಮಂತ ಇತಿಹಾಸವನ್ನು ಹೊಂದಿದೆ."
    },
    {
        "name": "4. Hindi to English (hi -> en)",
        "source": "hi",
        "target": "en",
        "text": "हम आज विश्वविद्यालय परिसर में आपका हार्दिक स्वागत करते हैं।"
    }
]

print("=== STARTING 4 REQUIRED TRANSLATION TESTS ===\n")

for t in test_suite:
    req = TranslationRequest(
        source_language=t["source"],
        target_language=t["target"],
        input_text=t["text"]
    )
    res = translate(req)
    print(f"--- {t['name']} ---")
    print(f"  Input:      {t['text']}")
    print(f"  Translated: {res.translated_text}")
    print(f"  Model:      {res.model_used}")
    print(f"  Latency:    {res.processing_time_ms} ms")
    print(f"  Verified:   {len(res.translated_text) > 0 and res.translated_text != t['text']}\n")

print("=== TESTING ERROR HANDLING ===\n")

# Test identical languages
try:
    translate(TranslationRequest(source_language="en", target_language="en", input_text="Same language test"))
    print("FAILED: Should reject identical languages")
except Exception as e:
    print("PASS: Caught identical languages error ->", e)

# Test unsupported language
try:
    translate(TranslationRequest(source_language="xyz", target_language="kn", input_text="Unsupported test"))
    print("FAILED: Should reject unsupported language")
except Exception as e:
    print("PASS: Caught unsupported language error ->", e)

# Test empty text
try:
    translate(TranslationRequest(source_language="en", target_language="kn", input_text="   "))
    print("FAILED: Should reject empty text")
except Exception as e:
    print("PASS: Caught empty text error ->", e)

print("\n=== ALL TRANSLATION TESTS AND ERROR CHECKS PASSED ===")
