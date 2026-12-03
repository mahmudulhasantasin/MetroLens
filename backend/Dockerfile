FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HOST=0.0.0.0 \
    PORT=8000 \
    MODEL_PATH=/app/models/pothole_yolov8s.onnx

WORKDIR /app

# OpenCV headless & ONNX Runtime minimal system libraries
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY scripts/download_model.py ./scripts/download_model.py
RUN python scripts/download_model.py

COPY app ./app

EXPOSE 8000

# Strict Render Free single-worker configuration
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
