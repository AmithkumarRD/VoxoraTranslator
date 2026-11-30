"""
Direct In-Process Test of Translation & COMETKiwi Evaluation
"""
import sys
import json
import time

from backend.main import translate, TranslationRequest
from backend.evaluation import evaluate_translation, EvaluationRequest, evaluation_health

print("1. Testing evaluation health...")
health = evaluation_health()
print("Health:", health)

print("\n2. Testing English -> Kannada Translation...")
trans_req = TranslationRequest(
    source_language="en",
    target_language="kn",
    input_text="Artificial intelligence is transforming education."
)
t0 = time.time()
trans_res = translate(trans_req)
t_elapsed = round((time.time() - t0) * 1000, 1)
print(f"Translated text: {trans_res.translated_text}")
print(f"Model used: {trans_res.model_used}")
print(f"Processing time: {trans_res.processing_time_ms} ms")

print("\n3. Testing Reference-Free COMETKiwi Evaluation...")
eval_no_ref_req = EvaluationRequest(
    sources=[trans_req.input_text],
    hypotheses=[trans_res.translated_text],
    language_pair="en-kn",
    model_name=trans_res.model_used,
    inference_time_ms=trans_res.processing_time_ms
)
eval_no_ref_res = evaluate_translation(eval_no_ref_req)
print(f"COMET score (Reference-Free): {eval_no_ref_res.comet}")
print(f"COMET status: {eval_no_ref_res.comet_status}")
print(f"BLEU score: {eval_no_ref_res.bleu} ({eval_no_ref_res.metric_details['bleu'].status_message})")
print(f"chrF score: {eval_no_ref_res.chrf} ({eval_no_ref_res.metric_details['chrf'].status_message})")

print("\n4. Testing Reference-Grounded Evaluation...")
eval_with_ref_req = EvaluationRequest(
    sources=[trans_req.input_text],
    hypotheses=[trans_res.translated_text],
    references=["ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆಯು ಶಿಕ್ಷಣವನ್ನು ಪರಿವರ್ತಿಸುತ್ತಿದೆ."],
    language_pair="en-kn",
    model_name=trans_res.model_used,
    inference_time_ms=trans_res.processing_time_ms
)
eval_with_ref_res = evaluate_translation(eval_with_ref_req)
print(f"COMET score (With Reference): {eval_with_ref_res.comet}")
print(f"COMET status: {eval_with_ref_res.comet_status}")
print(f"BLEU score: {eval_with_ref_res.bleu}%")
print(f"chrF score: {eval_with_ref_res.chrf}")
print(f"METEOR score: {eval_with_ref_res.meteor}")
print(f"TER score: {eval_with_ref_res.ter}%")
print(f"WER score: {eval_with_ref_res.wer}%")
