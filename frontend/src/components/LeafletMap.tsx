"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { ISSUE_CATEGORY_MAP, REPORT_STATUS_MAP } from "@/lib/constants";
import type { PublicReportItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const DEFAULT_CENTER: [number, number] = [23.7808, 90.4071];

function recordPin(index: number, color: string, selected: boolean): L.DivIcon {
  return L.divIcon({
    className: cn("ml-pin", selected && "ml-pin--selected"),
    html: `<div class="ml-pin__body"><span class="ml-pin__index" style="background:${color}">${index}</span><span class="ml-pin__bar" style="background:${color}"></span></div>`,
    iconSize: [30, 18],
    iconAnchor: [15, 9],
  });
}

function useMapResize(mapRef: React.RefObject<L.Map | null>, containerRef: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    if (!map || !el) return;
    const invalidate = () => map.invalidateSize({ pan: false });
    invalidate();
    const timer = window.setTimeout(invalidate, 180);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(invalidate);
      observer.observe(el);
    }
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [mapRef, containerRef]);
}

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
      zoomControl: true,
      attributionControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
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

  useMapResize(mapRef, containerRef);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (reports.length === 0) return;

    const bounds: [number, number][] = [];
    reports.forEach((r, i) => {
      const isSelected = r.id === selectedId;
      const catColor = ISSUE_CATEGORY_MAP[r.issue_type]?.markerColor ?? "#c3111a";
      const color =
        r.status === "resolved" ? "#0d6b46" : r.severity === "high" ? "#c3111a" : catColor;

      const marker = L.marker([r.latitude, r.longitude], {
        icon: recordPin(i + 1, color, isSelected),
        keyboard: true,
        title: `${ISSUE_CATEGORY_MAP[r.issue_type]?.shortLabel ?? r.issue_type}, ${
          REPORT_STATUS_MAP[r.status]?.label ?? r.status
        }`,
      });

      const catLabel = ISSUE_CATEGORY_MAP[r.issue_type]?.shortLabel ?? r.issue_type;
      const statusLabel = REPORT_STATUS_MAP[r.status]?.label ?? r.status;
      marker.bindTooltip(`${String(i + 1).padStart(2, "0")} · ${catLabel} · ${statusLabel}`, {
        direction: "top",
        offset: [0, -10],
      });
      marker.on("click", () => {
        onSelectRef.current?.(r);
      });
      marker.addTo(layer);
      bounds.push([r.latitude, r.longitude]);
    });

    if (!selectedId) {
      if (bounds.length === 1) {
        map.setView(bounds[0], 15);
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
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
      className={cn(
        "w-full border border-[var(--rule-2)] bg-[var(--sheet-deep)]",
        heightClass
      )}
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
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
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

  useMapResize(mapRef, containerRef);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || latitude === null || longitude === null) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
    } else {
      markerRef.current = L.circleMarker([latitude, longitude], {
        radius: 7,
        fillColor: "#c3111a",
        color: "#fbfaf6",
        weight: 2,
        fillOpacity: 1,
      }).addTo(map);
    }
    map.setView([latitude, longitude], Math.max(map.getZoom(), 14));
  }, [latitude, longitude]);

  return (
    <div
      ref={containerRef}
      aria-label="Click on map to pick hazard location"
      className={cn(
        "w-full cursor-crosshair border border-[var(--rule-2)]",
        heightClass
      )}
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
      zoomControl: false,
      dragging: false,
      keyboard: false,
      attributionControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    L.circleMarker([latitude, longitude], {
      radius: 7,
      fillColor: "#c3111a",
      color: "#fbfaf6",
      weight: 2,
      fillOpacity: 1,
    }).addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [latitude, longitude]);

  useMapResize(mapRef, containerRef);

  return (
    <div
      ref={containerRef}
      aria-label="Reported hazard location on map"
      className={cn("w-full border border-[var(--rule-2)]", heightClass)}
    />
  );
}
