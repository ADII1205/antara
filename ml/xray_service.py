"""
Optional X-ray sidecar for Antara
================================

The app runs fine without this. If XRAY_SERVICE_URL is set, `lib/imaging.ts`
POSTs here and the imaging panel switches from the curated demo findings to a
live model call.

Why a Python sidecar for a "full-stack JS" project: the good chest-X-ray weights
are PyTorch. Pretending otherwise costs you a day of your hackathon. This is ~60
lines and it is the only Python in the repo.

    pip install fastapi uvicorn torch torchxrayvision pillow
    python xray_service.py

Then in .env.local:
    XRAY_SERVICE_URL=http://127.0.0.1:8001

Contract
--------
POST /analyze  { "studyId": "...", "imageUrl": "..." | null }
  -> { "findings": [ { label, box: [x,y,w,h], confidence, isNew, note } ],
       "quality": "good" | "limited" }

`box` is in percent of the image. If you only have image-level labels (which is
all TorchXRayVision gives you), return `box: [10, 10, 80, 80]` or derive a
Grad-CAM box. Anything is better than a confident-sounding number with no
localisation.

If no imageUrl is supplied, this service returns a clearly-labelled stub so you
can develop the front end without a GPU.
"""

from __future__ import annotations

import os
from typing import Any

from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="Antara X-ray sidecar")


class AnalyzeRequest(BaseModel):
    studyId: str
    imageUrl: str | None = None


# Path for condition->human label. Only a handful that matter for a demo.
LABELS = {
    "Atelectasis": "Atelectasis",
    "Consolidation": "Consolidation",
    "Infiltration": "Infiltration",
    "Pneumothorax": "Pneumothorax",
    "Edema": "Pulmonary oedema",
    "Cardiomegaly": "Cardiomegaly",
    "Effusion": "Pleural effusion",
}


def _load_model():
    """
    Lazily load TorchXRayVision. Weights download on first call (~90 MB).

    pip install torchxrayvision
    """
    import torch
    import torchxrayvision as xrv

    model = xrv.models.DenseNet(weights="densenet121-res224-all")
    model.eval()
    return model


_MODEL = None


def _predict(image_url: str) -> list[dict[str, Any]]:
    """
    Real inference path.

    This is intentionally minimal: download the image, normalise to the
    torchxrayvision convention (1 x 224 x 224, scaled to [-1024, 1024]), run,
    threshold. Add Grad-CAM here if you want boxes that are not placeholders.
    """
    global _MODEL
    import io
    import urllib.request

    import torch
    import torchxrayvision as xrv
    from PIL import Image

    if _MODEL is None:
        _MODEL = _load_model()

    with urllib.request.urlopen(image_url, timeout=10) as resp:
        raw = resp.read()

    img = Image.open(io.BytesIO(raw)).convert("L")
    arr = xrv.datasets.normalize(__import__("numpy").array(img), 255)
    arr = arr[None, ...]
    transform = __import__("torchvision").transforms.Compose(
        [xrv.datasets.XRayCenterCrop(), xrv.datasets.XRayResizer(224)]
    )
    tensor = transform(arr)[None, ...].float()

    with torch.no_grad():
        out = _MODEL(tensor)[0]

    findings: list[dict[str, Any]] = []
    for pathology, score in zip(_MODEL.pathologies, out.tolist()):
        if pathology in LABELS and score >= 0.5:
            findings.append(
                {
                    "label": LABELS[pathology],
                    # Placeholder box until you wire Grad-CAM. Be honest in the UI.
                    "box": [12, 12, 76, 76],
                    "confidence": round(float(score), 3),
                    "isNew": False,
                    "note": "Image-level prediction; localisation not yet computed.",
                }
            )
    return findings


@app.post("/analyze")
def analyze(req: AnalyzeRequest) -> dict[str, Any]:
    if not req.imageUrl:
        return {
            "findings": [
                {
                    "label": "Stub — no image supplied",
                    "box": [40, 40, 20, 20],
                    "confidence": 0.4,
                    "isNew": False,
                    "note": "Sidecar is reachable but received no imageUrl.",
                }
            ],
            "quality": "limited",
        }

    try:
        findings = _predict(req.imageUrl)
        return {"findings": findings, "quality": "good" if findings else "good"}
    except Exception as exc:  # noqa: BLE001
        return {
            "findings": [],
            "quality": "limited",
            "error": str(exc),
        }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("PORT", "8001")))
