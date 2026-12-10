# Third-Party Attribution & Licensing Notices

MetroLens source code is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** (see `LICENSE`). MetroLens's AGPL-3.0 license applies only to MetroLens's original source code and does not claim to cover, override, or relicense third-party models, datasets, libraries, or map tiles.

## 1. Pothole Detection Model
- **Active Default Source**: [`peterhdd/pothole-detection-yolov8`](https://huggingface.co/peterhdd/pothole-detection-yolov8) (`best.onnx`), fine-tuned on Ultralytics YOLOv8s (`8.4.7`), trained on [`Ryukijano/Pothole-detection-Yolov8`](https://huggingface.co/datasets/Ryukijano/Pothole-detection-Yolov8).
- **Alternative RDD Source**: [`vinothvikas1987/pothole-detection-yolov8`](https://huggingface.co/vinothvikas1987/pothole-detection-yolov8) (`best.onnx`), fine-tuned on Ultralytics YOLOv8s (`8.4.12`).
- **Documented Provenance Discrepancy**:
  - Both Hugging Face model cards declare `Apache-2.0` (no standalone `LICENSE` file is included in those repositories).
  - Both embedded ONNX artifact metadata headers (`best.onnx`) declare `AGPL-3.0 License (https://ultralytics.com/license)` with `author: Ultralytics`.
  - Embedded ONNX metadata is preserved untouched.

## 2. Training Dataset Attribution
- **Ryukijano/Pothole-detection-Yolov8** (used by `peterhdd/pothole-detection-yolov8`):
  - Source: [`Ryukijano/Pothole-detection-Yolov8`](https://huggingface.co/datasets/Ryukijano/Pothole-detection-Yolov8) (exported from Roboflow Universe `project-ssayl/potholes-detection-d4rma/dataset/1`).
  - Documented provenance: Hugging Face dataset metadata specifies `openrail`, while `data.yaml` specifies `CC BY 4.0`.
- **RDD2022 (Road Damage Dataset 2022)** (used by `vinothvikas1987/pothole-detection-yolov8`):
  - *Arya, D., Maeda, H., Ghosh, S. K., Toshniwal, D., Omata, H., Kashiyama, T., & Sekimoto, Y. (2022). RDD2022: A multi-national image dataset for automatic Road Damage Detection. arXiv preprint arXiv:2209.08538.*
  - Distributed under Creative Commons Attribution (`CC BY 4.0`) / ShareAlike (`CC BY-SA 4.0` on certain mirrors).

## 3. Map Tiles & Open-Source Dependencies
- **Map Data**: © OpenStreetMap contributors (`Open Database License 1.0` / `ODbL`).
- **Map Rendering**: Leaflet (`BSD-2-Clause`).
- **Runtime Libraries**: FastAPI (`MIT`), Pydantic (`MIT`), SQLAlchemy (`MIT`), ONNX Runtime (`MIT`), Pillow (`HPND`), NumPy (`BSD-3-Clause`), OpenCV (`Apache-2.0`), Next.js (`MIT`), shadcn/ui (`MIT`).

## 4. Administrative Boundary Data
- **OCHA COD-AB (Bangladesh Administrative Boundaries)**:
  - Source: [`cod-ab-bgd`](https://data.humdata.org/dataset/cod-ab-bgd) (`bgd_admin_boundaries.geojson.zip`, resource `6f9c8c5c-3388-4813-8b0f-7b53b6f687ad`, dated 2025-12-08).
  - License: Creative Commons Attribution (`CC BY`).
  - Usage: Baked subset (`backend/app/data/dhaka_city_corporations.json`) containing Dhaka North City Corporation (`BGD.003.001.007`) and Dhaka South City Corporation (`BGD.003.001.006`) boundaries for deterministic point-in-polygon jurisdiction labeling.

## 5. Landing Page Photograph
- **Dhaka Metro Rail (Agargaon station, MRT Line 6)**:
  - Source: Wikimedia Commons — [`File:Train entering at Agargaon metro station Platform.jpg`](https://commons.wikimedia.org/wiki/File:Train_entering_at_Agargaon_metro_station_Platform.jpg) by **Wasiul Bahar**.
  - License: Creative Commons Attribution-ShareAlike 4.0 (`CC BY-SA 4.0`).
  - Usage: Decorative archive photograph on the landing page (`frontend/public/images/dhaka-metro-rail.jpg`, resized to 1600px / recompressed). Caption credit shown beneath the image; this is illustrative photography, not a MetroLens citizen report.
