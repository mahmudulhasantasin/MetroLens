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
    <figure className="plate m-0 overflow-hidden">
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
        className="block max-h-[460px] w-full object-contain"
      />
      {w > 0 && h > 0 && detections.length > 0 && (
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-label={`${detections.length} screening bounding box overlay`}
        >
          {detections.map((det, idx) => {
            const bw = Math.max(1, det.bbox.x2 - det.bbox.x1);
            const bh = Math.max(1, det.bbox.y2 - det.bbox.y1);
            const label = `${String(idx + 1).padStart(2, "0")}  ${det.class_name} · ${Math.round(
              det.confidence * 100
            )}%`;
            const strokeW = Math.max(2, Math.round(Math.min(w, h) * 0.004));
            const fontSize = Math.max(12, Math.round(Math.min(w, h) * 0.024));
            const tagH = fontSize + 8;
            const tagY = Math.max(0, det.bbox.y1 - tagH);
            return (
              <g key={`${idx}-${det.bbox.x1}-${det.bbox.y1}`}>
                <rect
                  x={det.bbox.x1}
                  y={det.bbox.y1}
                  width={bw}
                  height={bh}
                  fill="rgba(195, 17, 26, 0.10)"
                  stroke="#c3111a"
                  strokeWidth={strokeW}
                />
                <rect
                  x={det.bbox.x1}
                  y={tagY}
                  width={Math.max(110, label.length * fontSize * 0.6)}
                  height={tagH}
                  fill="#c3111a"
                />
                <text
                  x={det.bbox.x1 + 5}
                  y={tagY + tagH - 5}
                  fill="#ffffff"
                  fontSize={fontSize}
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </figure>
  );
}
