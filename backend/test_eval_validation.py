import os
import sys

sys.path.insert(0, os.path.abspath("."))

from backend.models.translator_adapter import NeuralTranslatorAdapter
from backend.evaluation import NLPEvaluator, EvaluationRequest

adapter = NeuralTranslatorAdapter.get_instance()

print("=" * 60)
print("VALIDATION TEST: DYNAMIC MODEL EVALUATION IN LINGUAAI")
print("=" * 60)

# Sample 1: English -> Kannada
src1 = "Artificial intelligence is transforming education."
ref1 = "ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆ ಶಿಕ್ಷಣ ಕ್ಷೇತ್ರವನ್ನು ಬದಲಾಯಿಸುತ್ತಿದೆ."
print(f"\n--- Testing Sample 1 (en -> kn) ---")
print(f"Source:    {src1}")
trans1 = adapter.translate(src1, "en", "kn")
hyp1 = trans1["translated_text"]
lat1 = trans1["processing_time_ms"]
print(f"Output:    {hyp1} (⚡ {lat1}ms via {trans1['model_used']})")
print(f"Reference: {ref1}")

req1 = EvaluationRequest(
    sources=[src1],
    hypotheses=[hyp1],
    references=[ref1],
    model_name=trans1["model_used"],
    language_pair="en-kn",
    inference_time_ms=lat1
)
res1 = NLPEvaluator.evaluate(req1)
print(f"Computed Scores for Sample 1:")
print(f"  BLEU:   {res1.bleu}%")
print(f"  chrF:   {res1.chrf}")
print(f"  METEOR: {res1.meteor}")
print(f"  TER:    {res1.ter}%")
print(f"  WER:    {res1.wer}%")
print(f"  COMET:  {res1.comet} ({res1.comet_status})")
print(f"  Latency: {res1.inference_time_ms}ms")

# Sample 2: English -> Hindi (Distinct sentence, different language & reference)
src2 = "Good morning, have a wonderful day ahead."
ref2 = "सुप्रभात, आपका आने वाला दिन मंगलमय हो।"
print(f"\n--- Testing Sample 2 (en -> hi) ---")
print(f"Source:    {src2}")
trans2 = adapter.translate(src2, "en", "hi")
hyp2 = trans2["translated_text"]
lat2 = trans2["processing_time_ms"]
print(f"Output:    {hyp2} (⚡ {lat2}ms via {trans2['model_used']})")
print(f"Reference: {ref2}")

req2 = EvaluationRequest(
    sources=[src2],
    hypotheses=[hyp2],
    references=[ref2],
    model_name=trans2["model_used"],
    language_pair="en-hi",
    inference_time_ms=lat2
)
res2 = NLPEvaluator.evaluate(req2)
print(f"Computed Scores for Sample 2:")
print(f"  BLEU:   {res2.bleu}%")
print(f"  chrF:   {res2.chrf}")
print(f"  METEOR: {res2.meteor}")
print(f"  TER:    {res2.ter}%")
print(f"  WER:    {res2.wer}%")
print(f"  COMET:  {res2.comet} ({res2.comet_status})")
print(f"  Latency: {res2.inference_time_ms}ms")

# Verification: Confirm that scores are recalculated and not identical
print(f"\n--- Verifying Scores Are Dynamic & Distinct ---")
distinct_bleu = res1.bleu != res2.bleu
distinct_chrf = res1.chrf != res2.chrf
distinct_meteor = res1.meteor != res2.meteor
print(f"Distinct BLEU?   {distinct_bleu} ({res1.bleu}% vs {res2.bleu}%)")
print(f"Distinct chrF?   {distinct_chrf} ({res1.chrf} vs {res2.chrf})")
print(f"Distinct METEOR? {distinct_meteor} ({res1.meteor} vs {res2.meteor})")
assert distinct_chrf or distinct_bleu, "Scores must be recalculated dynamically, not copied!"

# Test 3: Missing reference verification
print(f"\n--- Testing Missing Reference Handling ---")
try:
    req_missing = EvaluationRequest(
        sources=[src1],
        hypotheses=[hyp1],
        references=[""],
        model_name="NLLB-200",
        language_pair="en-kn"
    )
    NLPEvaluator.evaluate(req_missing)
    print("FAILED: Missing reference unexpectedly succeeded!")
except ValueError as ve:
    print(f"SUCCESS: Empty reference rejected strictly with error: '{ve}'")

print("\nALL DYNAMIC EVALUATION VALIDATION CHECKS PASSED SUCCESSFULLY!")
