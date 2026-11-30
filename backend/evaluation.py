"""
LinguaAI - NLP Model Evaluation Backend Module
File: backend/evaluation.py

Provides rigorous machine translation evaluation using standard NLP metrics:
1. BLEU Score (sacrebleu) - N-gram precision with brevity penalty
2. chrF Score (sacrebleu) - Character n-gram F-score (critical for morphologically rich Indian languages)
3. METEOR Score (nltk) - Alignment harmonic mean of precision & recall with stemming & synonymy
4. TER Score (sacrebleu) - Translation Edit Rate
5. COMET Score (unbabel-comet) - Neural cross-lingual reference metric (when configured)
6. WER Score (jiwer) - Word Error Rate (word-level edit distance, clearly documented as an additional diagnostic)
7. Inference Latency (ms) - Measured separately from translation quality

Strict Accuracy Guardrails:
- No synthetic or fake evaluation numbers are ever returned.
- Reference-based metrics require non-empty ground-truth references.
- Unconfigured metrics (like neural COMET checkpoints when offline) return None/null,
  never confusing them with true zero scores.
"""

import os
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

import sys
import time
from typing import List, Optional, Union, Dict, Any
from pydantic import BaseModel, Field
from fastapi import FastAPI, APIRouter, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

# Initialize NLTK paths for local workspace data if present
WORKSPACE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL_NLTK_DATA = os.path.join(WORKSPACE_DIR, "nltk_data")
if os.path.exists(LOCAL_NLTK_DATA):
    import nltk
    if LOCAL_NLTK_DATA not in nltk.data.path:
        nltk.data.path.insert(0, LOCAL_NLTK_DATA)

# Import NLP Metric Libraries
try:
    import sacrebleu
except ImportError:
    sacrebleu = None

try:
    import nltk
    from nltk.translate.meteor_score import meteor_score
except ImportError:
    nltk = None
    meteor_score = None

try:
    import jiwer
except ImportError:
    jiwer = None

# Reference-Free COMETKiwi Quality Estimation Adapter
try:
    from backend.models.qe_adapter import QualityEstimationAdapter
    COMET_AVAILABLE = True
except Exception:
    QualityEstimationAdapter = None
    COMET_AVAILABLE = False


# ============================================================================
# Pydantic Schemas
# ============================================================================

class EvaluationRequest(BaseModel):
    sources: List[str] = Field(
        ...,
        description="Source input sentences",
        example=["Artificial intelligence is transforming communication."]
    )
    hypotheses: List[str] = Field(
        ...,
        description="Generated machine translations from the model under evaluation",
        example=["AI is changing communication."]
    )
    references: Optional[Union[List[str], List[List[str]]]] = Field(
        default=None,
        description="Ground-truth human reference translations. Optional when evaluating reference-free COMETKiwi quality estimation.",
        example=["Artificial intelligence is changing the way we communicate."]
    )
    model_name: Optional[str] = Field(
        default=None,
        description="Identifier of the model being evaluated (e.g., 'IndicTrans2', 'NLLB-200')"
    )
    language_pair: Optional[str] = Field(
        default=None,
        description="Language pair code, e.g., 'en-kn' or 'hi-en'"
    )
    inference_time_ms: Optional[float] = Field(
        default=None,
        description="Measured inference time for translation generation in milliseconds"
    )


class MetricDetail(BaseModel):
    name: str
    score: Optional[float]
    unit: str
    direction: str  # 'higher_is_better' or 'lower_is_better'
    is_available: bool
    status_message: str
    description: str


class EvaluationResponse(BaseModel):
    model_name: Optional[str]
    language_pair: Optional[str]
    sample_count: int
    
    # Primary Metrics
    bleu: Optional[float] = Field(None, description="BLEU score (0.0 to 100.0%). Higher is better.")
    chrf: Optional[float] = Field(None, description="chrF character n-gram F-score (0.0 to 100.0). Higher is better.")
    meteor: Optional[float] = Field(None, description="METEOR score (0.0 to 1.0). Higher is better.")
    ter: Optional[float] = Field(None, description="Translation Edit Rate (0.0 to 100.0%). Lower is better.")
    comet: Optional[float] = Field(None, description="COMET neural metric score. Higher is better.")
    comet_status: str = Field(..., description="Status of COMET metric ('available', 'unconfigured', etc.)")
    wer: Optional[float] = Field(None, description="Word Error Rate (0.0 to 100.0%). Lower is better.")
    
    # Latency
    inference_time_ms: Optional[float] = Field(None, description="Average inference time per translation in milliseconds")
    total_inference_time_ms: Optional[float] = Field(None, description="Total inference time in milliseconds")
    
    # Diagnostic & Metric Guidance
    metric_details: Dict[str, MetricDetail]
    wer_disclaimer: str = Field(
        default="Notice: Word Error Rate (WER) is an additional word-level edit diagnostic and not a standard standalone MT quality metric. Legitimate syntactic variations and synonyms can increase WER without reducing translation quality."
    )
    guidance: Dict[str, str] = Field(
        default={
            "higher_is_better": "BLEU, chrF, METEOR, COMET",
            "lower_is_better": "TER, WER",
            "latency": "Measured separately from translation quality scores."
        }
    )


# ============================================================================
# Evaluator Engine
# ============================================================================

class NLPEvaluator:
    """Rigorous NLP Machine Translation Evaluation Engine."""

    @staticmethod
    def normalize_references(
        references: Union[List[str], List[List[str]]],
        sample_count: int
    ) -> List[List[str]]:
        """
        Normalizes references into a format suitable for multi-reference evaluation.
        Returns a list of references per sample: [[ref1_for_sample1, ref2_for_sample1], ...]
        """
        if not references:
            raise ValueError("Reference translations cannot be empty.")

        normalized: List[List[str]] = []

        # If references is a flat list of strings
        if isinstance(references[0], str):
            if len(references) != sample_count:
                raise ValueError(
                    f"Mismatch in sample counts: received {sample_count} hypotheses but {len(references)} references."
                )
            normalized = [[ref] for ref in references]
        # If references is a list of lists of strings
        elif isinstance(references[0], list):
            if len(references) != sample_count:
                raise ValueError(
                    f"Mismatch in sample counts: received {sample_count} hypotheses but {len(references)} reference sets."
                )
            normalized = references
        else:
            raise ValueError("Unsupported references format. Must be List[str] or List[List[str]].")

        # Verify no empty references
        for idx, refs in enumerate(normalized):
            valid_refs = [r.strip() for r in refs if r and r.strip()]
            if not valid_refs:
                raise ValueError(f"Sample at index {idx} has no valid non-empty reference translation.")
            normalized[idx] = valid_refs

        return normalized

    @classmethod
    def evaluate(cls, request: EvaluationRequest) -> EvaluationResponse:
        """Computes all standard translation quality metrics on the given dataset."""
        sources = [s.strip() for s in request.sources]
        hypotheses = [h.strip() for h in request.hypotheses]
        sample_count = len(hypotheses)

        # 1. Validation
        if sample_count == 0:
            raise ValueError("Hypotheses list cannot be empty. Please provide generated translations to evaluate.")

        if len(sources) != sample_count:
            raise ValueError(
                f"Count mismatch: {len(sources)} source sentences provided for {sample_count} translations."
            )

        # Determine whether ground-truth references are provided
        has_references = False
        if request.references is not None:
            if isinstance(request.references, list) and len(request.references) > 0:
                first = request.references[0]
                if isinstance(first, str) and any(r.strip() for r in request.references):
                    has_references = True
                elif isinstance(first, list) and any(any(sub.strip() for sub in item) for item in request.references):
                    has_references = True

        # --------------------------------------------------------------------
        # Reference-grounded Metrics (BLEU, chrF, TER, METEOR, WER)
        # --------------------------------------------------------------------
        bleu_score: Optional[float] = None
        bleu_status = "Reference required"
        chrf_score: Optional[float] = None
        chrf_status = "Reference required"
        ter_score: Optional[float] = None
        ter_status = "Reference required"
        meteor_val: Optional[float] = None
        meteor_status = "Reference required"
        wer_score: Optional[float] = None
        wer_status = "Reference required"

        if has_references:
            # Normalize references
            norm_refs = cls.normalize_references(request.references, sample_count)

            # Format references for SacreBLEU
            max_refs = max(len(r) for r in norm_refs)
            sacrebleu_refs: List[List[str]] = []
            for ref_idx in range(max_refs):
                stream = [
                    norm_refs[i][ref_idx] if ref_idx < len(norm_refs[i]) else norm_refs[i][0]
                    for i in range(sample_count)
                ]
                sacrebleu_refs.append(stream)

            # Flat references (first reference for each sample) for jiwer & meteor
            primary_refs = [r[0] for r in norm_refs]

            # 1. BLEU Score
            bleu_status = "Available"
            if sacrebleu is not None:
                try:
                    bleu_result = sacrebleu.corpus_bleu(
                        hypotheses,
                        sacrebleu_refs,
                        smooth_method="exp",
                        smooth_value=0.1
                    )
                    bleu_score = round(float(bleu_result.score), 2)
                except Exception as e:
                    bleu_status = f"Calculation error: {str(e)}"
            else:
                bleu_status = "sacrebleu library not available"

            # 2. chrF Score
            chrf_status = "Available"
            if sacrebleu is not None:
                try:
                    chrf_result = sacrebleu.corpus_chrf(hypotheses, sacrebleu_refs)
                    chrf_score = round(float(chrf_result.score), 2)
                except Exception as e:
                    chrf_status = f"Calculation error: {str(e)}"
            else:
                chrf_status = "sacrebleu library not available"

            # 3. Translation Edit Rate (TER)
            ter_status = "Available"
            if sacrebleu is not None:
                try:
                    ter_result = sacrebleu.corpus_ter(hypotheses, sacrebleu_refs)
                    ter_score = round(float(ter_result.score), 2)
                except Exception as e:
                    ter_status = f"Calculation error: {str(e)}"
            else:
                ter_status = "sacrebleu library not available"

            # 4. METEOR Score
            meteor_status = "Available"
            if meteor_score is not None:
                try:
                    meteor_scores = []
                    for hyp, refs in zip(hypotheses, norm_refs):
                        hyp_tokens = hyp.split()
                        ref_tokens_list = [r.split() for r in refs]
                        score = meteor_score(ref_tokens_list, hyp_tokens)
                        meteor_scores.append(score)
                    avg_meteor = sum(meteor_scores) / len(meteor_scores)
                    meteor_val = round(float(avg_meteor), 4)
                except Exception as e:
                    meteor_status = f"NLTK meteor error: {str(e)}"
            else:
                meteor_status = "NLTK meteor_score not available"

            # 5. Word Error Rate (WER)
            wer_status = "Available"
            if jiwer is not None:
                try:
                    wer_val = jiwer.wer(primary_refs, hypotheses)
                    wer_score = round(float(wer_val * 100), 2)
                except Exception as e:
                    wer_status = f"jiwer calculation error: {str(e)}"
            else:
                wer_status = "jiwer library not available"

        # --------------------------------------------------------------------
        # Reference-Free COMETKiwi Quality Estimation (Unbabel WMT22)
        # --------------------------------------------------------------------
        comet_score: Optional[float] = None
        comet_status = "Evaluation unavailable"

        if COMET_AVAILABLE and QualityEstimationAdapter is not None:
            try:
                qe_adapter = QualityEstimationAdapter.get_instance()
                qe_result = qe_adapter.predict(sources, hypotheses)
                if qe_result.get("system_score") is not None:
                    comet_score = qe_result["system_score"]
                    comet_status = "Available"
                else:
                    comet_score = None
                    comet_status = qe_result.get("status") or "Evaluation unavailable"
            except Exception as e:
                comet_score = None
                comet_status = "Evaluation unavailable"
        else:
            comet_status = "Evaluation unavailable"

        # --------------------------------------------------------------------
        # Inference Time
        # --------------------------------------------------------------------
        avg_inference_time = None
        total_inference_time = None
        if request.inference_time_ms is not None:
            total_inference_time = round(request.inference_time_ms, 2)
            avg_inference_time = round(request.inference_time_ms / max(sample_count, 1), 2)

        # Assemble Detailed Metric Metadata Dictionary
        metric_details = {
            "bleu": MetricDetail(
                name="BLEU (Bilingual Evaluation Understudy)",
                score=bleu_score,
                unit="%",
                direction="higher_is_better",
                is_available=bleu_score is not None,
                status_message=bleu_status,
                description="Precision of geometric n-gram matches (1 to 4) penalized for brevity against human references."
            ),
            "chrf": MetricDetail(
                name="chrF (Character n-gram F-score)",
                score=chrf_score,
                unit="pts",
                direction="higher_is_better",
                is_available=chrf_score is not None,
                status_message=chrf_status,
                description="F-score of character n-grams. Highly recommended for morphologically rich Indian languages where word boundaries and inflectional morphology vary."
            ),
            "meteor": MetricDetail(
                name="METEOR",
                score=meteor_val,
                unit="ratio",
                direction="higher_is_better",
                is_available=meteor_val is not None,
                status_message=meteor_status,
                description="Harmonic mean of unigram precision and recall with explicit word alignment, incorporating exact, stem, and synonym matching."
            ),
            "ter": MetricDetail(
                name="TER (Translation Edit Rate)",
                score=ter_score,
                unit="%",
                direction="lower_is_better",
                is_available=ter_score is not None,
                status_message=ter_status,
                description="Ratio of edits (insertions, deletions, substitutions, and phrase shifts) needed to transform model output into reference text."
            ),
            "comet": MetricDetail(
                name="COMETKiwi (Quality Estimation)",
                score=comet_score,
                unit="score",
                direction="higher_is_better",
                is_available=comet_score is not None,
                status_message=comet_status,
                description="Unbabel WMT22 COMETKiwi reference-free neural quality estimation model based on Microsoft InfoXLM Large."
            ),
            "wer": MetricDetail(
                name="WER (Word Error Rate)",
                score=wer_score,
                unit="%",
                direction="lower_is_better",
                is_available=wer_score is not None,
                status_message=wer_status,
                description="Word-level Levenshtein edit distance. Included as an auxiliary diagnostic; note that legitimate paraphrasing and synonym choices may increase WER without degrading quality."
            ),
            "inference_time": MetricDetail(
                name="Translation Inference Latency",
                score=avg_inference_time,
                unit="ms",
                direction="lower_is_better",
                is_available=avg_inference_time is not None,
                status_message="Measured directly from generation loop" if avg_inference_time else "Not provided",
                description="Average time required by the model to synthesize the translation, measured separately from quality scores."
            )
        }

        return EvaluationResponse(
            model_name=request.model_name,
            language_pair=request.language_pair,
            sample_count=sample_count,
            bleu=bleu_score,
            chrf=chrf_score,
            meteor=meteor_val,
            ter=ter_score,
            comet=comet_score,
            comet_status=comet_status,
            wer=wer_score,
            inference_time_ms=avg_inference_time,
            total_inference_time_ms=total_inference_time,
            metric_details=metric_details
        )


# ============================================================================
# FastAPI Router and Standalone App
# ============================================================================

router = APIRouter(tags=["Evaluation"])


@router.post(
    "/evaluate",
    response_model=EvaluationResponse,
    summary="Evaluate Machine Translation Quality",
    description="Calculates standard MT evaluation metrics (BLEU, chrF, METEOR, TER, COMET, WER) and latency."
)
def evaluate_translation(request: EvaluationRequest):
    try:
        return NLPEvaluator.evaluate(request)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Evaluation failed: {str(e)}"
        )


@router.get("/evaluate/health", summary="Evaluation Service Health Check")
def evaluation_health():
    qe_loaded = False
    qe_avail = False
    if COMET_AVAILABLE and QualityEstimationAdapter is not None:
        try:
            adapter = QualityEstimationAdapter.get_instance()
            qe_avail = bool(adapter.model_path)
            qe_loaded = adapter.is_loaded
        except Exception:
            pass
    return {
        "status": "healthy",
        "sacrebleu_available": sacrebleu is not None,
        "nltk_meteor_available": meteor_score is not None,
        "jiwer_available": jiwer is not None,
        "comet_available": COMET_AVAILABLE,
        "cometkiwi_available": qe_avail,
        "cometkiwi_loaded": qe_loaded
    }


# Standalone FastAPI App for direct execution
app = FastAPI(
    title="VOXORA NLP Model Evaluation API",
    version="1.0.0",
    description="Evaluation microservice for IndicTrans2, NLLB-200, and multilingual NLP models."
)

raw_cors = os.environ.get("CORS_ORIGINS", os.environ.get("ALLOWED_ORIGINS", "*")).strip()
if raw_cors == "*" or not raw_cors:
    cors_origins = ["*"]
    allow_credentials = False
else:
    cors_origins = [origin.strip() for origin in raw_cors.split(",") if origin.strip()]
    allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(router, prefix="/api/v1")


if __name__ == "__main__":
    import uvicorn
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "8000"))
    uvicorn.run("backend.evaluation:app", host=host, port=port, reload=True)
