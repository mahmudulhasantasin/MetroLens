"""Download the verified ONNX pothole detection artifact into backend/models/."""

from __future__ import annotations

import hashlib
import os
import urllib.request
from pathlib import Path

MODEL_URL = os.environ.get(
    "MODEL_DOWNLOAD_URL",
    "https://huggingface.co/peterhdd/pothole-detection-yolov8/resolve/main/best.onnx",
)
DEFAULT_TARGET = Path(__file__).resolve().parent.parent / "models" / "pothole_yolov8s.onnx"
EXPECTED_SIZE_BYTES = 44_746_345


def download_model(dest: Path | None = None) -> Path:
    """Fetch the ONNX model if not already present locally."""
    target = dest or Path(os.environ.get("MODEL_PATH", str(DEFAULT_TARGET)))
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and target.stat().st_size > 0:
        print(f"Model already exists at {target} ({target.stat().st_size} bytes)")
        return target

    print(f"Downloading model from {MODEL_URL} -> {target}")
    req = urllib.request.Request(MODEL_URL, headers={"User-Agent": "MetroLens-Setup/1.0"})
    hasher = hashlib.sha256()
    total = 0
    tmp_path = target.with_suffix(".onnx.tmp")
    with urllib.request.urlopen(req, timeout=180) as resp, open(tmp_path, "wb") as out:
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            out.write(chunk)
            hasher.update(chunk)
            total += len(chunk)
    tmp_path.replace(target)
    print(f"Downloaded {total} bytes | sha256={hasher.hexdigest()[:16]}...")
    return target


if __name__ == "__main__":
    download_model()
