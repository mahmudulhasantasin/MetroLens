"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import type { PublicReportItem } from "@/lib/types";

const DEFAULT_CENTER: [number, number] = [23.7808, 90.4071];

interface PublicMapProps {
  reports: PublicReportItem[];
  heightClass?: string;
}

export function PublicHazardMap({ reports, heightClass = "h-[520px]" }: PublicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 12,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (reports.length === 0) return;

    const bounds: [number, number][] = [];
    for (const r of reports) {
      const color = r.status === "resolved" ? "#059669" : r.severity === "high" ? "#dc2626" : "#0f766e";
      const marker = L.circleMarker([r.latitude, r.longitude], {
        radius: 9,
        fillColor: color,
        color: "#ffffff",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      });

      const safeDesc = r.description
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      const aiNote = r.ai_detected
        ? `AI Detected (${Math.round((r.ai_confidence ?? 0) * 100)}%)`
        : "Manual Citizen Report";

      marker.bindPopup(`
        <div style="min-width:210px;font-family:system-ui,sans-serif;">
          <div style="font-weight:700;text-transform:capitalize;margin-bottom:4px;">${r.issue_type} — ${r.status}</div>
          <div style="font-size:12px;color:#475569;margin-bottom:6px;">${safeDesc}</div>
          <div style="font-size:11px;color:#0f172a;">
            <strong>Severity:</strong> ${r.severity} (${r.severity_source.replace("_", " ")})<br/>
            <strong>Source:</strong> ${aiNote}<br/>
            <strong>Updated:</strong> ${new Date(r.updated_at).toLocaleDateString()}
          </div>
        </div>
      `);
      marker.addTo(layer);
      bounds.push([r.latitude, r.longitude]);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [reports]);

  return <div ref={containerRef} className={`w-full rounded-xl border border-slate-200 ${heightClass}`} />;
}

interface LocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  onSelect: (lat: number, lng: number) => void;
}

export function LocationPickerMap({ latitude, longitude, onSelect }: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initial: [number, number] =
      latitude !== null && longitude !== null ? [latitude, longitude] : DEFAULT_CENTER;
    const map = L.map(containerRef.current, { center: initial, zoom: 13 });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      onSelectRef.current(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || latitude === null || longitude === null) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
    } else {
      markerRef.current = L.circleMarker([latitude, longitude], {
        radius: 9,
        fillColor: "#0f766e",
        color: "#ffffff",
        weight: 2,
        fillOpacity: 0.95,
      }).addTo(map);
    }
    map.setView([latitude, longitude], Math.max(map.getZoom(), 14));
  }, [latitude, longitude]);

  return (
    <div
      ref={containerRef}
      className="h-64 w-full cursor-crosshair rounded-lg border border-slate-300"
    />
  );
}
