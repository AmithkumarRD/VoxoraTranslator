"""
LinguaAI Backend Main Entrypoint
File: backend/main.py

FastAPI Application hosting:
- Real AI-Powered Translation API (POST /translate, POST /api/v1/translate)
  Powered by Meta NLLB-200 and AI4Bharat IndicTrans2.
- Model Evaluation API (POST /evaluate, POST /api/v1/evaluate)
- Health and status endpoints
"""

import os
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

from typing import Optional, Dict, Any
from pydantic import BaseModel, Field
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from backend.models.translator_adapter import (
    NeuralTranslatorAdapter,
    NLLB_LANGUAGE_MAP,
    INDIAN_LANG_CODES
)
from backend.evaluation import router as evaluation_router


# ============================================================================
# Translation Schemas
# ============================================================================

class TranslationRequest(BaseModel):
    source_language: str = Field(
        ...,
        description="Source language code (e.g. 'en', 'hi', 'kn')",
        example="en"
    )
    target_language: str = Field(
        ...,
        description="Target language code (e.g. 'kn', 'hi', 'en')",
        example="kn"
    )
    input_text: str = Field(
        ...,
        description="Text to be translated",
        example="Artificial intelligence is transforming education."
    )

    class Config:
        populate_by_name = True


class TranslationResponse(BaseModel):
    translated_text: str
    source_language: str
    target_language: str
    model_used: str
    processing_time_ms: float


# ============================================================================
# FastAPI Application
# ============================================================================

app = FastAPI(
    title="VOXORA - Multilingual Neural Translation & Evaluation API",
    version="2.0.0",
    description="Real AI-Powered Machine Translation microservice hosting Meta NLLB-200 and AI4Bharat IndicTrans2."
)

# Dynamic CORS Configuration for Production Web Deployment
# Supports comma-separated origins from CORS_ORIGINS or ALLOWED_ORIGINS (e.g. "https://voxora.vercel.app,https://my-app.netlify.app")
# Defaults to "*" for development or public API usage.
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

# Include Model Evaluation Router
app.include_router(evaluation_router)
app.include_router(evaluation_router, prefix="/api/v1")


@app.get("/health", summary="Health check endpoint")
def health():
    return {
        "status": "online",
        "service": "VOXORA Translation Engine",
        "version": "2.0.0",
        "device": "cuda" if NeuralTranslatorAdapter.get_instance().device.type == "cuda" else "cpu",
        "supported_languages": list(NLLB_LANGUAGE_MAP.keys()),
        "indic_languages": list(INDIAN_LANG_CODES)
    }


@app.get("/models", summary="List supported neural translation models")
def list_models():
    adapter = NeuralTranslatorAdapter.get_instance()
    return {
        "models": [
            {
                "name": "Meta NLLB-200",
                "id": "facebook/nllb-200-distilled-600M",
                "description": "Universal multilingual neural translation model covering 200 languages, including 11 Indian and 6 International languages.",
                "status": "loaded" if adapter.nllb_model is not None else "ready_for_lazy_load",
                "license": "CC-BY-NC 4.0 (Open Weights)"
            },
            {
                "name": "AI4Bharat IndicTrans2",
                "id": "ai4bharat/indictrans2-en-indic-dist-200M",
                "description": "Specialized neural translation model for 22 scheduled Indian languages.",
                "status": "configured" if adapter.hf_token else "requires_hf_token_or_local_checkpoint",
                "license": "MIT (Gated on HuggingFace)"
            }
        ]
    }


@app.post(
    "/translate",
    response_model=TranslationResponse,
    summary="Translate text using real neural MT models",
    description="Translates input_text between source_language and target_language using NLLB-200 or IndicTrans2."
)
def translate(request: TranslationRequest):
    try:
        adapter = NeuralTranslatorAdapter.get_instance()
        result = adapter.translate(
            text=request.input_text,
            source_language=request.source_language,
            target_language=request.target_language
        )
        return TranslationResponse(
            translated_text=result["translated_text"],
            source_language=result["source_language"],
            target_language=result["target_language"],
            model_used=result["model_used"],
            processing_time_ms=result["processing_time_ms"]
        )
    except ValueError as ve:
        # Client validation error (e.g. empty text, unsupported language, identical languages)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(ve)
        )
    except Exception as e:
        # Neural inference or execution error
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Translation failed: {str(e)}"
        )


# Also mount under /api/v1/translate for full backwards compatibility
@app.post("/api/v1/translate", response_model=TranslationResponse, include_in_schema=False)
def translate_v1(request: TranslationRequest):
    return translate(request)


if __name__ == "__main__":
    import uvicorn
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "8000"))
    uvicorn.run("backend.main:app", host=host, port=port, reload=False)
