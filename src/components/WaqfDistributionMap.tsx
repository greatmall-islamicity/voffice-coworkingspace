import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Invoice, RegionalWaqfNode } from "../types";
import { REGIONAL_WAQF_NODES } from "../data/mockData";
import { MapPin, HeartHandshake, Users, Building2, CheckCircle2 } from "lucide-react";

interface WaqfDistributionMapProps {
  invoices: Invoice[];
}

// Simplified Indonesian archipelago coastlines so map remains readable even if external tile CDNs are throttled
const INDONESIA_COASTLINES: [number, number][][] = [
  // Sumatra
  [
    [5.5, 95.3],
    [3.8, 98.7],
    [1.2, 102.2],
    [-1.5, 104.5],
    [-5.8, 105.9],
    [-4.2, 102.1],
    [0.5, 99.1],
    [4.1, 96.1],
    [5.5, 95.3],
  ],
  // Java
  [
    [-6.1, 105.8],
    [-6.2, 108.5],
    [-6.9, 111.6],
    [-7.3, 114.4],
    [-8.5, 114.3],
    [-8.1, 110.2],
    [-7.7, 107.6],
    [-6.9, 105.4],
    [-6.1, 105.8],
  ],
  // Kalimantan
  [
    [1.6, 109.1],
    [2.1, 113.5],
    [4.2, 117.7],
    [1.0, 118.9],
    [-3.7, 116.1],
    [-3.4, 111.8],
    [-1.5, 109.9],
    [1.6, 109.1],
  ],
  // Sulawesi
  [
    [1.5, 125.1],
    [0.4, 121.5],
    [-1.6, 121.9],
    [-4.6, 122.9],
    [-5.6, 119.5],
    [-2.5, 118.9],
    [1.0, 120.7],
    [1.5, 125.1],
  ],
  // Papua (Western half)
  [
    [-0.8, 131.2],
    [-1.9, 136.5],
    [-2.5, 140.9],
    [-8.3, 140.9],
    [-5.3, 137.4],
    [-3.3, 133.1],
    [-0.8, 131.2],
  ],
];

export const WaqfDistributionMap: React.FC<WaqfDistributionMapProps> = ({ invoices = [] }) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const safeInvoices = Array.isArray(invoices) ? invoices : [];

  const paidLiveWaqf = useMemo(
    () =>
      safeInvoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + (inv.wakafEndowmentAmount || 0), 0),
    [safeInvoices]
  );

  // Merge baseline regional distribution with real-time BillingManager paid Waqf delta
  const enrichedRegions: RegionalWaqfNode[] = useMemo(() => {
    const weights = [0.26, 0.16, 0.17, 0.14, 0.08, 0.08, 0.05, 0.06];
    return REGIONAL_WAQF_NODES.map((node, index) => {
      const liveDelta = Math.round(paidLiveWaqf * (weights[index] || 0.05));
      const collected = node.collectedWaqfRp + liveDelta;
      const distributed = Math.min(collected, node.distributedWaqfRp + Math.round(liveDelta * 0.9));
      return {
        ...node,
        collectedWaqfRp: collected,
        distributedWaqfRp: distributed,
      };
    });
  }, [paidLiveWaqf]);

  const [selectedRegionId, setSelectedRegionId] = useState<string>(REGIONAL_WAQF_NODES[0].id);
  const selectedRegion = useMemo(
    () => enrichedRegions.find((r) => r.id === selectedRegionId) || enrichedRegions[0],
    [enrichedRegions, selectedRegionId]
  );

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-2.3, 114.0],
      zoom: 4,
      minZoom: 4,
      maxZoom: 12,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: false,
    });

    // Subtle coastline polygons underneath tiles so geography is always crisp
    INDONESIA_COASTLINES.forEach((coords) => {
      L.polygon(coords, {
        color: "#72725e",
        weight: 1,
        opacity: 0.45,
        fillColor: "#E4E3DA",
        fillOpacity: 0.55,
      }).addTo(map);
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layerGroup = markersLayerRef.current;
    const map = mapInstanceRef.current;
    if (!layerGroup || !map) return;

    layerGroup.clearLayers();

    enrichedRegions.forEach((node) => {
      const pct = node.collectedWaqfRp > 0 ? Math.round((node.distributedWaqfRp / node.collectedWaqfRp) * 100) : 0;
      const isSelected = node.id === selectedRegionId;

      const marker = L.circleMarker([node.lat, node.lng], {
        radius: isSelected ? 11 : 7 + Math.min(4, Math.floor(node.activeTenantsCount / 12)),
        color: isSelected ? "#2d2d22" : "#5A5A40",
        weight: isSelected ? 2.5 : 1.5,
        fillColor: pct >= 90 ? "#2f6b47" : "#5A5A40",
        fillOpacity: 0.88,
      });

      marker.bindPopup(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:210px;color:#2d2d22;">
          <div style="font-size:11px;font-weight:700;color:#5A5A40;text-transform:uppercase;letter-spacing:0.04em;">${node.province}</div>
          <div style="font-size:13px;font-weight:700;margin:2px 0;">${node.mosqueName}</div>
          <div style="font-size:11px;color:#626252;margin-bottom:6px;">${node.primaryProject}</div>
          <div style="font-size:11px;display:flex;justify-content:space-between;border-top:1px solid #e5e5df;padding-top:4px;">
            <span>Tersalurkan:</span>
            <strong style="font-family:monospace;">Rp ${node.distributedWaqfRp.toLocaleString("id-ID")} (${pct}%)</strong>
          </div>
          <div style="font-size:11px;display:flex;justify-content:space-between;">
            <span>Penerima Manfaat:</span>
            <strong style="font-family:monospace;">${node.beneficiariesCount} Jiwa</strong>
          </div>
        </div>`
      );

      marker.on("click", () => {
        setSelectedRegionId(node.id);
      });

      marker.addTo(layerGroup);
    });
  }, [enrichedRegions, selectedRegionId]);

  const handleSelectRegion = (node: RegionalWaqfNode) => {
    setSelectedRegionId(node.id);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([node.lat, node.lng], 6, { duration: 0.6 });
    }
  };

  const totalRegionalCollected = enrichedRegions.reduce((acc, r) => acc + r.collectedWaqfRp, 0);
  const totalRegionalDistributed = enrichedRegions.reduce((acc, r) => acc + r.distributedWaqfRp, 0);
  const totalBeneficiaries = enrichedRegions.reduce((acc, r) => acc + r.beneficiariesCount, 0);

  return (
    <div className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
            <MapPin className="w-4 h-4" />
            <span>Peta Distribusi Geografis Wakaf Produktif Nusantara</span>
          </div>
          <h3 className="font-serif font-bold text-lg sm:text-xl text-[#2d2d22]">
            Sebaran Penyaluran Dana Wakaf per Wilayah Masjid & Komunitas
          </h3>
          <p className="text-xs text-[#72725e] max-w-2xl">
            Visualisasi interaktif progres penyaluran dana wakaf dari tenant Virtual Office ke simpul masjid mitra di Indonesia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-right">
          <div>
            <div className="text-[11px] text-[#72725e]">Total Terhimpun Regional</div>
            <div className="font-mono tabular-nums font-bold text-base text-[#2d2d22]">
              Rp {totalRegionalCollected.toLocaleString("id-ID")}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#72725e]">Realisasi Tersalurkan</div>
            <div className="font-mono tabular-nums font-bold text-base text-emerald-700">
              Rp {totalRegionalDistributed.toLocaleString("id-ID")}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#72725e]">Penerima Manfaat</div>
            <div className="font-mono tabular-nums font-bold text-base text-[#5A5A40]">
              {totalBeneficiaries.toLocaleString("id-ID")} Jiwa
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Leaflet Map Canvas */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div
            ref={mapContainerRef}
            className="w-full h-[340px] sm:h-[380px] rounded-[20px] border border-black/10 overflow-hidden bg-[#f5f5f0] z-0"
          />

          {/* Selected Region Detail Strip */}
          <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold text-[#5A5A40]">
                {selectedRegion.regionName} · {selectedRegion.province}
              </div>
              <div className="font-serif font-bold text-sm text-[#2d2d22]">
                {selectedRegion.mosqueName}
              </div>
              <div className="text-[11px] text-[#626252]">
                Fokus Program: {selectedRegion.primaryProject}
              </div>
            </div>
            <div className="flex items-center gap-5 font-mono tabular-nums">
              <div>
                <div className="text-[10px] text-[#72725e] font-sans">Tenant Hub</div>
                <div className="font-bold text-[#2d2d22]">{selectedRegion.activeTenantsCount} Entitas</div>
              </div>
              <div>
                <div className="text-[10px] text-[#72725e] font-sans">Tersalurkan</div>
                <div className="font-bold text-emerald-700">
                  Rp {selectedRegion.distributedWaqfRp.toLocaleString("id-ID")}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Regional Progress Breakdown */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-2.5 max-h-[460px] overflow-y-auto pr-1">
          {enrichedRegions.map((node) => {
            const pct =
              node.collectedWaqfRp > 0
                ? Math.min(100, Math.round((node.distributedWaqfRp / node.collectedWaqfRp) * 100))
                : 0;
            const isSelected = node.id === selectedRegionId;

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => handleSelectRegion(node)}
                className={`w-full text-left p-3.5 rounded-[16px] border transition-all cursor-pointer space-y-2 ${
                  isSelected
                    ? "bg-[#f5f2ed] border-[#5A5A40]/40"
                    : "bg-white border-black/5 hover:border-[#5A5A40]/25 hover:bg-[#fafaf7]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-[#2d2d22] truncate">{node.mosqueName}</div>
                    <div className="text-[11px] text-[#72725e] flex items-center gap-1.5 mt-0.5">
                      <span>{node.regionName}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{node.activeTenantsCount} Tenant</span>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#5A5A40] shrink-0">
                    {pct}%
                  </span>
                </div>

                <div className="w-full h-2 bg-[#E4E3DA] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      pct >= 90 ? "bg-emerald-700" : "bg-[#5A5A40]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#626252] font-mono tabular-nums">
                  <span>
                    Tersalur: <strong className="text-[#2d2d22]">Rp {node.distributedWaqfRp.toLocaleString("id-ID")}</strong>
                  </span>
                  <span>
                    Target: Rp {node.collectedWaqfRp.toLocaleString("id-ID")}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
