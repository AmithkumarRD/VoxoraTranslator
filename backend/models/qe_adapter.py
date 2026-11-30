"""
LinguaAI - COMETKiwi Quality Estimation Model Adapter
File: backend/models/qe_adapter.py

Integrates:
- Unbabel WMT22 COMETKiwi (Unbabel/wmt22-cometkiwi-da)
- Reference-Free Quality Estimation (QE) metric predicting human translation quality.
- Uses Microsoft InfoXLM Large as cross-lingual encoder.
- Locally cached checkpoint under Hugging Face cache.

Features:
- Lazy Model Loading: Loads model into memory only when first requested.
- Singleton / Caching: Loaded model reused across requests.
- Python 3.14 & Transformers 5.x compatibility patches.
- Strict Error Handling: If model cannot be loaded, returns None / 'Evaluation unavailable',
  never fake or simulated numbers.
"""

import os
import sys
import glob
import logging
from typing import List, Optional, Dict, Any

# Ensure Hugging Face runs in offline mode using cached snapshots
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"

# 1. Python 3.14 standard library polyfill for functools._HashedSeq
import functools
if not hasattr(functools, "_HashedSeq"):
    class _HashedSeq(list):
        __slots__ = "hashvalue"
        def __init__(self, tup, hash=hash):
            self[:] = tup
            self.hashvalue = hash(tup)
        def __hash__(self):
            return self.hashvalue
    functools._HashedSeq = _HashedSeq

# 2. Transformers 5.x compatibility polyfills for XLMRobertaTokenizer & XLMREncoder
try:
    from transformers import XLMRobertaTokenizer
    def _build_inputs_with_special_tokens(self, token_ids_0, token_ids_1=None):
        cls_id = [self.cls_token_id] if getattr(self, "cls_token_id", None) is not None else ([self.bos_token_id] if getattr(self, "bos_token_id", None) is not None else [0])
        sep_id = [self.sep_token_id] if getattr(self, "sep_token_id", None) is not None else ([self.eos_token_id] if getattr(self, "eos_token_id", None) is not None else [2])
        if token_ids_1 is None:
            return cls_id + token_ids_0 + sep_id
        return cls_id + token_ids_0 + sep_id + sep_id + token_ids_1 + sep_id

    XLMRobertaTokenizer.build_inputs_with_special_tokens = _build_inputs_with_special_tokens
except Exception as e:
    pass

try:
    from comet.encoders.xlmr import XLMREncoder
    def _patched_xlmr_forward(self, input_ids, attention_mask, **kwargs):
        out = self.model(
            input_ids=input_ids,
            attention_mask=attention_mask,
            output_hidden_states=True,
            return_dict=False,
        )
        if len(out) == 2:
            last_hidden_states, all_layers = out
        else:
            last_hidden_states, _, all_layers = out
        return {
            "sentemb": last_hidden_states[:, 0, :],
            "wordemb": last_hidden_states,
            "all_layers": all_layers,
            "attention_mask": attention_mask,
        }

    XLMREncoder.forward = _patched_xlmr_forward
except Exception as e:
    pass

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("LinguaAI.QEAdapter")


def find_cached_cometkiwi_path() -> Optional[str]:
    """Locates the cached COMETKiwi model.ckpt in the local Hugging Face cache."""
    candidates = [
        os.path.expanduser("~/.cache/huggingface/hub/models--ben-xl8--wmt22-cometkiwi-da/snapshots/*/checkpoints/model.ckpt"),
        os.path.expanduser("~/.cache/huggingface/hub/models--ben-xl8--wmt22-cometkiwi-da/snapshots/*/model.ckpt"),
        os.path.expanduser("~/.cache/huggingface/hub/models--Unbabel--wmt22-cometkiwi-da/snapshots/*/checkpoints/model.ckpt"),
        os.path.expanduser("~/.cache/huggingface/hub/models--Unbabel--wmt22-cometkiwi-da/snapshots/*/model.ckpt"),
    ]
    for pattern in candidates:
        matches = glob.glob(pattern)
        if matches and os.path.exists(matches[0]):
            return matches[0]
    return None


class QualityEstimationAdapter:
    """
    Singleton Adapter for Reference-Free Translation Quality Estimation
    using Unbabel COMETKiwi (WMT22 Quality Estimation Model).
    """

    _instance: Optional["QualityEstimationAdapter"] = None

    def __init__(self):
        self.model = None
        self.model_path = find_cached_cometkiwi_path()
        self.is_loaded = False
        self.load_error: Optional[str] = None
        logger.info(f"Initialized QualityEstimationAdapter (checkpoint found: {bool(self.model_path)})")

    @classmethod
    def get_instance(cls) -> "QualityEstimationAdapter":
        if cls._instance is None:
            cls._instance = QualityEstimationAdapter()
        return cls._instance

    def load_model(self) -> bool:
        """Loads COMETKiwi lazily from local checkpoint."""
        if self.is_loaded and self.model is not None:
            return True

        if not self.model_path:
            self.load_error = "COMETKiwi checkpoint not found in local cache"
            logger.warning(self.load_error)
            return False

        try:
            from comet import load_from_checkpoint
            logger.info(f"Loading COMETKiwi checkpoint from: {self.model_path}...")
            self.model = load_from_checkpoint(self.model_path)
            self.is_loaded = True
            self.load_error = None
            logger.info("COMETKiwi model successfully loaded into memory.")
            return True
        except Exception as e:
            self.load_error = f"Failed to load COMETKiwi model: {str(e)}"
            logger.error(self.load_error, exc_info=True)
            self.model = None
            self.is_loaded = False
            return False

    def predict(
        self,
        sources: List[str],
        translations: List[str]
    ) -> Dict[str, Any]:
        """
        Executes reference-free quality estimation on (source, translation) pairs.
        Returns:
            {
                "scores": List[float],
                "system_score": float,
                "status": "Available",
                "model_name": "Unbabel/wmt22-cometkiwi-da"
            }
        Or on failure:
            {
                "scores": None,
                "system_score": None,
                "status": "Evaluation unavailable",
                "error": str
            }
        """
        if not sources or not translations:
            return {
                "scores": None,
                "system_score": None,
                "status": "Evaluation unavailable",
                "error": "Sources or translations cannot be empty."
            }

        if len(sources) != len(translations):
            return {
                "scores": None,
                "system_score": None,
                "status": "Evaluation unavailable",
                "error": "Source and translation count mismatch."
            }

        success = self.load_model()
        if not success or self.model is None:
            return {
                "scores": None,
                "system_score": None,
                "status": "Evaluation unavailable",
                "error": self.load_error or "Model is not loaded."
            }

        try:
            data = [{"src": s.strip(), "mt": t.strip()} for s, t in zip(sources, translations)]
            # Run inference on CPU
            output = self.model.predict(data, batch_size=len(data), gpus=0)
            scores = [round(float(s), 4) for s in output.scores]
            system_score = round(float(output.system_score), 4)

            return {
                "scores": scores,
                "system_score": system_score,
                "status": "Available",
                "model_name": "Unbabel/wmt22-cometkiwi-da"
            }
        except Exception as e:
            logger.error(f"Inference error in COMETKiwi: {str(e)}", exc_info=True)
            return {
                "scores": None,
                "system_score": None,
                "status": "Evaluation unavailable",
                "error": str(e)
            }
