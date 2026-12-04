"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { ISSUE_CATEGORY_MAP, REPORT_STATUS_MAP } from "@/lib/constants";
import type { PublicReportItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const DEFAULT_CENTER: [number, number] = [23.7808, 90.4071];

interface PublicMapProps {
  reports: PublicReportItem[];
  selectedId?: string | null;
  onSelectReport?: (report: PublicReportItem) => void;
  heightClass?: string;
}

export function PublicHazardMap({
  reports,
  selectedId,
  onSelectReport,
  heightClass = "h-[560px]",
}: PublicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectReport);

  useEffect(() => {
    onSelectRef.current = onSelectReport;
  }, [onSelectReport]);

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
      const isSelected = r.id === selectedId;
      const catColor = ISSUE_CATEGORY_MAP[r.issue_type]?.markerColor ?? "#0f766e";
      const fillColor =
        r.status === "resolved" ? "#059669" : r.severity === "high" ? "#dc2626" : catColor;

      const marker = L.circleMarker([r.latitude, r.longitude], {
        radius: isSelected ? 12 : 9,
        fillColor,
        color: isSelected ? "#0f172a" : "#ffffff",
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.92,
      });

      const catLabel = ISSUE_CATEGORY_MAP[r.issue_type]?.shortLabel ?? r.issue_type;
      const statusLabel = REPORT_STATUS_MAP[r.status]?.label ?? r.status;
      marker.bindTooltip(`${catLabel} (${statusLabel})`, { direction: "top" });
      marker.on("click", () => {
        onSelectRef.current?.(r);
      });
      marker.addTo(layer);
      bounds.push([r.latitude, r.longitude]);
    }

    if (!selectedId) {
      if (bounds.length === 1) {
        map.setView(bounds[0], 15);
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
      }
    }
  }, [reports, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const target = reports.find((r) => r.id === selectedId);
    if (target) {
      map.panTo([target.latitude, target.longitude], { animate: true });
    }
  }, [selectedId, reports]);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive public hazard map"
      className={cn("w-full rounded-xl border border-[var(--border)]", heightClass)}
    />
  );
}

interface LocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  onSelect: (lat: number, lng: number) => void;
  heightClass?: string;
}

export function LocationPickerMap({
  latitude,
  longitude,
  onSelect,
  heightClass = "h-72",
}: LocationPickerProps) {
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
      aria-label="Click on map to pick hazard location"
      className={cn("w-full cursor-crosshair rounded-xl border border-[var(--border-strong)]", heightClass)}
    />
  );
}

export function StaticLocationMap({
  latitude,
  longitude,
  heightClass = "h-52",
}: {
  latitude: number;
  longitude: number;
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 15,
      scrollWheelZoom: false,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    L.circleMarker([latitude, longitude], {
      radius: 9,
      fillColor: "#0f766e",
      color: "#ffffff",
      weight: 2,
      fillOpacity: 0.95,
    }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [latitude, longitude]);

  return (
    <div
      ref={containerRef}
      aria-label="Reported hazard location on map"
      className={cn("w-full rounded-xl border border-[var(--border)]", heightClass)}
    />
  );
}
