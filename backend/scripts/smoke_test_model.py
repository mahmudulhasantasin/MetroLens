"""Run functional CPU smoke validation on 5 real pothole photos and 5 non-pothole photos."""

from __future__ import annotations

import asyncio
import json
import sys
import urllib.request
from pathlib import Path

from PIL import Image

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.services.detection import PotholeDetector  # noqa: E402

SMOKE_DIR = Path(
    r"C:\Users\tasin\.gemini\antigravity\brain\acc154cb-c366-4c06-a505-07475d0357bc\scratch\smoke_images"
)


def _download(url: str, dest: Path) -> Path:
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    req = urllib.request.Request(url, headers={"User-Agent": "MetroLens-SmokeTest/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r, open(dest, "wb") as f:
        f.write(r.read())
    return dest


def fetch_smoke_dataset() -> tuple[list[Path], list[Path]]:
    SMOKE_DIR.mkdir(parents=True, exist_ok=True)
    potholes: list[Path] = []
    non_potholes: list[Path] = []

    # 5 real pothole photos from Hugging Face Datasets Server (keremberke/pothole-segmentation test split)
    pothole_api = (
        "https://datasets-server.huggingface.co/rows"
        "?dataset=keremberke%2Fpothole-segmentation&config=full&split=test&offset=0&length=5"
    )
    with urllib.request.urlopen(pothole_api, timeout=30) as r:
        p_rows = json.loads(r.read().decode()).get("rows", [])
    for idx, row in enumerate(p_rows[:5]):
        src = row["row"]["image"]["src"]
        potholes.append(_download(src, SMOKE_DIR / f"pothole_{idx + 1}.jpg"))

    # 5 real non-pothole outdoor/street/building photos
    non_pothole_urls = [
        ("clean_street_1.jpg", "https://raw.githubusercontent.com/ultralytics/yolov5/master/data/images/bus.jpg"),
        ("clean_street_2.jpg", "https://raw.githubusercontent.com/ultralytics/yolov5/master/data/images/zidane.jpg"),
        ("clean_road_3.jpg", "https://raw.githubusercontent.com/opencv/opencv/master/samples/data/left01.jpg"),
        ("clean_road_4.jpg", "https://raw.githubusercontent.com/opencv/opencv/master/samples/data/building.jpg"),
        ("clean_road_5.jpg", "https://raw.githubusercontent.com/opencv/opencv/master/samples/data/home.jpg"),
    ]
    for name, src in non_pothole_urls:
        non_potholes.append(_download(src, SMOKE_DIR / name))

    return potholes, non_potholes


async def main() -> None:
    potholes, non_potholes = fetch_smoke_dataset()
    settings = get_settings()
    detector = PotholeDetector(settings)
    detector.load()

    print(f"Model: {settings.model_name} ({settings.model_version}) | conf={settings.confidence_threshold}")
    print("-" * 88)
    print(f"{'Image':<20} {'Group':<14} {'Size':<12} {'Dets':<6} {'MaxConf':<9} {'TimeMs':<8} {'Heuristic'}")
    print("-" * 88)

    for label, paths in [("pothole", potholes), ("non_pothole", non_potholes)]:
        for p in paths:
            with Image.open(p) as im:
                rgb = im.convert("RGB")
                w, h = rgb.size
            res = await detector.detect(rgb)
            max_c = max((d.confidence for d in res.detections), default=0.0)
            print(
                f"{p.name:<20} {label:<14} {f'{w}x{h}':<12} {len(res.detections):<6} "
                f"{max_c:<9.4f} {res.inference_time_ms:<8} {res.heuristic_severity or '-'}"
            )


if __name__ == "__main__":
    asyncio.run(main())
