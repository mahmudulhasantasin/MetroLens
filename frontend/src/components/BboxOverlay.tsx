"use client";

import React from "react";
import type { DetectionItem } from "@/lib/types";

interface BboxOverlayProps {
  imageUrl: string;
  alt: string;
  detections: DetectionItem[];
  imageWidth?: number;
  imageHeight?: number;
}

export function BboxOverlay({
  imageUrl,
  alt,
  detections,
  imageWidth,
  imageHeight,
}: BboxOverlayProps) {
  const [naturalSize, setNaturalSize] = React.useState<{ w: number; h: number } | null>(
    imageWidth && imageHeight ? { w: imageWidth, h: imageHeight } : null
  );

  const w = imageWidth || naturalSize?.w || 0;
  const h = imageHeight || naturalSize?.h || 0;

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[var(--border)] bg-slate-950">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt={alt}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth && img.naturalHeight) {
            setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
          }
        }}
        className="block max-h-[420px] w-full object-contain"
      />
      {w > 0 && h > 0 && detections.length > 0 && (
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-label={`${detections.length} AI hazard detection bounding box overlay`}
        >
          {detections.map((det, idx) => {
            const bw = Math.max(1, det.bbox.x2 - det.bbox.x1);
            const bh = Math.max(1, det.bbox.y2 - det.bbox.y1);
            const label = `${det.class_name} ${Math.round(det.confidence * 100)}%`;
            const strokeW = Math.max(2, Math.round(Math.min(w, h) * 0.005));
            const fontSize = Math.max(13, Math.round(Math.min(w, h) * 0.028));
            const tagY = Math.max(fontSize + 6, det.bbox.y1);
            return (
              <g key={`${idx}-${det.bbox.x1}-${det.bbox.y1}`}>
                <rect
                  x={det.bbox.x1}
                  y={det.bbox.y1}
                  width={bw}
                  height={bh}
                  fill="rgba(239, 68, 68, 0.14)"
                  stroke="#ef4444"
                  strokeWidth={strokeW}
                />
                <rect
                  x={det.bbox.x1}
                  y={tagY - fontSize - 6}
                  width={Math.max(90, label.length * fontSize * 0.62)}
                  height={fontSize + 6}
                  fill="#ef4444"
                />
                <text
                  x={det.bbox.x1 + 6}
                  y={tagY - 5}
                  fill="#ffffff"
                  fontSize={fontSize}
                  fontWeight="700"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
