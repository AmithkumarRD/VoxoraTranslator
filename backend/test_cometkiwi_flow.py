"""
LinguaAI - Complete End-to-End English -> Kannada Translation & COMETKiwi Evaluation Test
File: backend/test_cometkiwi_flow.py
"""

import json
import time
from fastapi.testclient import TestClient
from backend.main import app

def p(*args, **kwargs):
    print(*args, **kwargs, flush=True)

def run_test():
    client = TestClient(app)
    
    p("=" * 70)
    p("1. TESTING HEALTH & COMETKIWI STATUS")
    p("=" * 70)
    health_resp = client.get("/evaluate/health")
    p(f"Health status code: {health_resp.status_code}")
    p(f"Health response: {json.dumps(health_resp.json(), indent=2)}")
    
    p("\n" + "=" * 70)
    p("2. REAL ENGLISH -> KANNADA NEURAL TRANSLATION (NLLB-200)")
    p("=" * 70)
    trans_payload = {
        "source_language": "en",
        "target_language": "kn",
        "input_text": "Artificial intelligence is transforming education."
    }
    t0 = time.time()
    trans_resp = client.post("/translate", json=trans_payload)
    t_elapsed = (time.time() - t0) * 1000
    
    p(f"Translation status code: {trans_resp.status_code}")
    trans_data = trans_resp.json()
    p(f"Translation response:\n{json.dumps(trans_data, ensure_ascii=False, indent=2)}")
    
    source_text = trans_payload["input_text"]
    translated_text = trans_data.get("translated_text", "")
    model_used = trans_data.get("model_used", "NLLB-200")
    latency_ms = trans_data.get("processing_time_ms", round(t_elapsed, 1))
    
    p("\n" + "=" * 70)
    p("3. REFERENCE-FREE EVALUATION (COMETKiwi QE without reference)")
    p("=" * 70)
    eval_no_ref_payload = {
        "sources": [source_text],
        "hypotheses": [translated_text],
        "language_pair": "en-kn",
        "model_name": model_used,
        "inference_time_ms": latency_ms
    }
    eval_no_ref_resp = client.post("/evaluate", json=eval_no_ref_payload)
    p(f"Evaluation (no-ref) status code: {eval_no_ref_resp.status_code}")
    eval_no_ref_data = eval_no_ref_resp.json()
    p(f"Evaluation (no-ref) response:\n{json.dumps(eval_no_ref_data, ensure_ascii=False, indent=2)}")
    
    p("\n" + "=" * 70)
    p("4. REFERENCE-GROUNDED EVALUATION (COMETKiwi + BLEU/chrF/METEOR/TER/WER)")
    p("=" * 70)
    eval_with_ref_payload = {
        "sources": [source_text],
        "hypotheses": [translated_text],
        "references": ["ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆಯು ಶಿಕ್ಷಣವನ್ನು ಪರಿವರ್ತಿಸುತ್ತಿದೆ."],
        "language_pair": "en-kn",
        "model_name": model_used,
        "inference_time_ms": latency_ms
    }
    eval_with_ref_resp = client.post("/evaluate", json=eval_with_ref_payload)
    p(f"Evaluation (with-ref) status code: {eval_with_ref_resp.status_code}")
    eval_with_ref_data = eval_with_ref_resp.json()
    p(f"Evaluation (with-ref) response:\n{json.dumps(eval_with_ref_data, ensure_ascii=False, indent=2)}")
    
    p("\n" + "=" * 70)
    p("SUMMARY VERIFICATION RESULTS:")
    p("=" * 70)
    p(f"Source: {source_text}")
    p(f"Kannada Translation: {translated_text}")
    p(f"COMETKiwi QE Score (Reference-Free): {eval_no_ref_data.get('comet')}")
    p(f"COMETKiwi Status: {eval_no_ref_data.get('comet_status')}")
    p(f"BLEU (Reference-Free): {eval_no_ref_data.get('bleu')} (Status: {eval_no_ref_data['metric_details']['bleu']['status_message']})")
    p(f"COMETKiwi Score (With Reference): {eval_with_ref_data.get('comet')}")
    p(f"BLEU Score (With Reference): {eval_with_ref_data.get('bleu')}%")
    p(f"chrF Score (With Reference): {eval_with_ref_data.get('chrf')}")
    p(f"METEOR Score (With Reference): {eval_with_ref_data.get('meteor')}")
    p(f"TER Score (With Reference): {eval_with_ref_data.get('ter')}%")

if __name__ == "__main__":
    run_test()
