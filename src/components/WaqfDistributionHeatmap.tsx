import React, { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { Invoice, RegionalWaqfNode, Tenant } from "../types";
import { REGIONAL_WAQF_NODES } from "../data/mockData";
import { Flame, MapPin, Layers } from "lucide-react";

interface WaqfDistributionHeatmapProps {
  invoices: Invoice[];
  tenants?: Tenant[];
}

interface SectorColumn {
  id: string;
  label: string;
  shortLabel: string;
  sharePct: number;
  efficiencyBias: number;
}

const SECTORS: SectorColumn[] = [
  { id: "umkm", label: "Modal Bergulir UMKM", shortLabel: "UMKM Mikro", sharePct: 35, efficiencyBias: 1.04 },
  { id: "edu", label: "Beasiswa Santripreneur", shortLabel: "Pendidikan", sharePct: 25, efficiencyBias: 0.98 },
  { id: "food", label: "Dapur Berkah & Pangan", shortLabel: "Pangan", sharePct: 18, efficiencyBias: 1.06 },
  { id: "green", label: "Panel Surya Eco-Masjid", shortLabel: "Eco-Masjid", sharePct: 12, efficiencyBias: 0.92 },
  { id: "health", label: "Klinik & Ambulans Siaga", shortLabel: "Kesehatan", sharePct: 10, efficiencyBias: 0.96 },
];

// GeoJSON-compatible simplified Indonesian archipelago outlines for D3 geoMercator projection
const INDONESIA_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { name: "Sumatra" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [95.3, 5.5],
            [98.7, 3.8],
            [102.2, 1.2],
            [104.5, -1.5],
            [105.9, -5.8],
            [102.1, -4.2],
            [99.1, 0.5],
            [96.1, 4.1],
            [95.3, 5.5],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: { name: "Java" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [105.8, -6.1],
            [108.5, -6.2],
            [111.6, -6.9],
            [114.4, -7.3],
            [114.3, -8.5],
            [110.2, -8.1],
            [107.6, -7.7],
            [105.4, -6.9],
            [105.8, -6.1],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: { name: "Kalimantan" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [109.1, 1.6],
            [113.5, 2.1],
            [117.7, 4.2],
            [118.9, 1.0],
            [116.1, -3.7],
            [111.8, -3.4],
            [109.9, -1.5],
            [109.1, 1.6],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: { name: "Sulawesi" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [125.1, 1.5],
            [121.5, 0.4],
            [121.9, -1.6],
            [122.9, -4.6],
            [119.5, -5.6],
            [118.9, -2.5],
            [120.7, 1.0],
            [125.1, 1.5],
          ],
        ],
      },
    },
    {
      type: "Feature",
      properties: { name: "Papua" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [131.2, -0.8],
            [136.5, -1.9],
            [140.9, -2.5],
            [140.9, -8.3],
            [137.4, -5.3],
            [133.1, -3.3],
            [131.2, -0.8],
          ],
        ],
      },
    },
  ],
};

interface HeatmapCell {
  mosqueId: string;
  mosqueName: string;
  regionName: string;
  province: string;
  sectorId: string;
  sectorLabel: string;
  allocatedRp: number;
  utilizedRp: number;
  utilizationPct: number;
}

interface MosqueSummary extends RegionalWaqfNode {
  collectedRp: number;
  distributedRp: number;
  overallPct: number;
}

export const WaqfDistributionHeatmap: React.FC<WaqfDistributionHeatmapProps> = ({
  invoices = [],
  tenants = [],
}) => {
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeTenants = Array.isArray(tenants) ? tenants : [];

  const [viewMode, setViewMode] = useState<"matrix" | "geo_density">("matrix");
  const [metricMode, setMetricMode] = useState<"pct" | "amount">("pct");
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);
  const [selectedMosqueId, setSelectedMosqueId] = useState<string>(REGIONAL_WAQF_NODES[0].id);

  const matrixSvgRef = useRef<SVGSVGElement | null>(null);
  const geoSvgRef = useRef<SVGSVGElement | null>(null);

  // Combine BillingManager real-time paid Waqf + tenant mosque counts with regional nodes
  const mosqueSummaries: MosqueSummary[] = useMemo(() => {
    const paidWaqf = safeInvoices
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + (i.wakafEndowmentAmount || 0), 0);

    const weights = [0.26, 0.16, 0.17, 0.14, 0.08, 0.08, 0.05, 0.06];
    return REGIONAL_WAQF_NODES.map((node, idx) => {
      const liveTenantCount = safeTenants.filter((t) => t.mosqueCommunity === node.mosqueName).length;
      const liveDelta = Math.round(paidWaqf * (weights[idx] || 0.05));
      const collectedRp = node.collectedWaqfRp + liveDelta;
      const distributedRp = Math.min(collectedRp, node.distributedWaqfRp + Math.round(liveDelta * 0.92));
      const overallPct = collectedRp > 0 ? Math.round((distributedRp / collectedRp) * 100) : 0;

      return {
        ...node,
        activeTenantsCount: node.activeTenantsCount + liveTenantCount,
        collectedRp,
        distributedRp,
        overallPct,
      };
    });
  }, [safeInvoices, safeTenants]);

  const matrixCells: HeatmapCell[] = useMemo(() => {
    const cells: HeatmapCell[] = [];
    mosqueSummaries.forEach((m, rIdx) => {
      SECTORS.forEach((s, cIdx) => {
        const allocatedRp = Math.round((m.collectedRp * s.sharePct) / 100);
        // Deterministic spatial/sectoral utilization variance anchored to real node distribution
        const nodeRatio = m.collectedRp > 0 ? m.distributedRp / m.collectedRp : 0.85;
        const microVariance = ((rIdx * 7 + cIdx * 11) % 9 - 4) * 0.015;
        const effectiveRatio = Math.max(0.42, Math.min(0.99, nodeRatio * s.efficiencyBias + microVariance));
        const utilizedRp = Math.round(allocatedRp * effectiveRatio);
        const utilizationPct = allocatedRp > 0 ? Math.round((utilizedRp / allocatedRp) * 100) : 0;

        cells.push({
          mosqueId: m.id,
          mosqueName: m.mosqueName,
          regionName: m.regionName,
          province: m.province,
          sectorId: s.id,
          sectorLabel: s.label,
          allocatedRp,
          utilizedRp,
          utilizationPct,
        });
      });
    });
    return cells;
  }, [mosqueSummaries]);

  const colorInterpolator = useMemo(
    () =>
      d3.interpolateRgbBasis(["#f5f2ed", "#d7e0c8", "#90a87c", "#5A5A40", "#1f5f3b"]),
    []
  );

  // Render D3 Matrix Heatmap
  useEffect(() => {
    if (viewMode !== "matrix" || !matrixSvgRef.current) return;

    const svgEl = matrixSvgRef.current;
    const width = 920;
    const height = 400;
    const margin = { top: 44, right: 24, bottom: 28, left: 265 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const g = svg
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleBand<string>()
      .domain(SECTORS.map((s) => s.id))
      .range([0, innerWidth])
      .padding(0.08);

    const yScale = d3
      .scaleBand<string>()
      .domain(mosqueSummaries.map((m) => m.id))
      .range([0, innerHeight])
      .padding(0.12);

    const maxAmount = d3.max(matrixCells, (d) => d.utilizedRp) || 5000000;
    const colorScale =
      metricMode === "pct"
        ? d3.scaleSequential(colorInterpolator).domain([50, 100])
        : d3.scaleSequential(colorInterpolator).domain([0, maxAmount]);

    // Column Headers
    g.selectAll<SVGTextElement, SectorColumn>(".col-label")
      .data(SECTORS)
      .enter()
      .append("text")
      .attr("class", "col-label")
      .attr("x", (d) => (xScale(d.id) || 0) + xScale.bandwidth() / 2)
      .attr("y", -14)
      .attr("text-anchor", "middle")
      .attr("fill", "#2d2d22")
      .style("font-size", "11px")
      .style("font-weight", "700")
      .text((d) => `${d.shortLabel} (${d.sharePct}%)`);

    // Row Labels (Mosque + Province)
    const rowGroup = g
      .selectAll<SVGGElement, MosqueSummary>(".row-label")
      .data(mosqueSummaries)
      .enter()
      .append("g")
      .attr("transform", (d) => `translate(-12, ${(yScale(d.id) || 0) + yScale.bandwidth() / 2})`)
      .style("cursor", "pointer")
      .on("click", (_event, d) => setSelectedMosqueId(d.id));

    rowGroup
      .append("text")
      .attr("text-anchor", "end")
      .attr("dy", "-0.15em")
      .attr("fill", (d) => (d.id === selectedMosqueId ? "#1f5f3b" : "#2d2d22"))
      .style("font-size", "11px")
      .style("font-weight", (d) => (d.id === selectedMosqueId ? "700" : "600"))
      .text((d) => d.mosqueName);

    rowGroup
      .append("text")
      .attr("text-anchor", "end")
      .attr("dy", "1.05em")
      .attr("fill", "#72725e")
      .style("font-size", "10px")
      .text((d) => `${d.province} · ${d.overallPct}% total`);

    // Heatmap Cells
    const cellGroups = g
      .selectAll<SVGGElement, HeatmapCell>(".heat-cell")
      .data(matrixCells)
      .enter()
      .append("g")
      .attr("transform", (d) => `translate(${xScale(d.sectorId) || 0}, ${yScale(d.mosqueId) || 0})`)
      .style("cursor", "pointer")
      .on("mouseenter", (_event, d) => setHoveredCell(d))
      .on("click", (_event, d) => {
        setHoveredCell(d);
        setSelectedMosqueId(d.mosqueId);
      });

    cellGroups
      .append("rect")
      .attr("width", xScale.bandwidth())
      .attr("height", yScale.bandwidth())
      .attr("rx", 8)
      .attr("ry", 8)
      .attr("fill", (d) =>
        colorScale(metricMode === "pct" ? d.utilizationPct : d.utilizedRp)
      )
      .attr("stroke", (d) => (d.mosqueId === selectedMosqueId ? "#2d2d22" : "rgba(0,0,0,0.06)"))
      .attr("stroke-width", (d) => (d.mosqueId === selectedMosqueId ? 1.5 : 1));

    cellGroups
      .append("text")
      .attr("x", xScale.bandwidth() / 2)
      .attr("y", yScale.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "middle")
      .attr("fill", (d) => {
        const val = metricMode === "pct" ? d.utilizationPct : (d.utilizedRp / maxAmount) * 100;
        const threshold = metricMode === "pct" ? 78 : 48;
        return val >= threshold ? "#ffffff" : "#2d2d22";
      })
      .style("font-family", "monospace")
      .style("font-size", "11px")
      .style("font-weight", "700")
      .text((d) =>
        metricMode === "pct"
          ? `${d.utilizationPct}%`
          : `${(d.utilizedRp / 1000000).toFixed(2)}jt`
      );
  }, [viewMode, metricMode, mosqueSummaries, matrixCells, selectedMosqueId, colorInterpolator]);

  // Render D3 Geographic Spatial Density Heatmap
  useEffect(() => {
    if (viewMode !== "geo_density" || !geoSvgRef.current) return;

    const width = 920;
    const height = 380;
    const svg = d3.select(geoSvgRef.current);
    svg.selectAll("*").remove();

    svg.attr("viewBox", `0 0 ${width} ${height}`);

    const defs = svg.append("defs");
    // Radial heat gradient per utilization intensity
    const heatGradHigh = defs.append("radialGradient").attr("id", "waqf-heat-high");
    heatGradHigh.append("stop").attr("offset", "0%").attr("stop-color", "#1f5f3b").attr("stop-opacity", 0.65);
    heatGradHigh.append("stop").attr("offset", "50%").attr("stop-color", "#5A5A40").attr("stop-opacity", 0.3);
    heatGradHigh.append("stop").attr("offset", "100%").attr("stop-color", "#5A5A40").attr("stop-opacity", 0);

    const heatGradMid = defs.append("radialGradient").attr("id", "waqf-heat-mid");
    heatGradMid.append("stop").attr("offset", "0%").attr("stop-color", "#7a8c5a").attr("stop-opacity", 0.55);
    heatGradMid.append("stop").attr("offset", "55%").attr("stop-color", "#A8A890").attr("stop-opacity", 0.25);
    heatGradMid.append("stop").attr("offset", "100%").attr("stop-color", "#A8A890").attr("stop-opacity", 0);

    const projection = d3
      .geoMercator()
      .fitExtent(
        [
          [32, 24],
          [width - 32, height - 24],
        ],
        INDONESIA_GEOJSON
      );

    const pathGenerator = d3.geoPath().projection(projection);

    // Subtle ocean backdrop
    svg
      .append("rect")
      .attr("width", width)
      .attr("height", height)
      .attr("rx", 18)
      .attr("fill", "#f6f5ef");

    // Landmasses
    svg
      .append("g")
      .selectAll("path")
      .data(INDONESIA_GEOJSON.features)
      .enter()
      .append("path")
      .attr("d", (d) => pathGenerator(d) || "")
      .attr("fill", "#e8e6dc")
      .attr("stroke", "#b8b6a4")
      .attr("stroke-width", 1.2);

    const maxDistributed: number = d3.max(mosqueSummaries, (d) => d.distributedRp) ?? 15000000;
    const heatRadiusScale = d3.scaleSqrt<number>().domain([0, maxDistributed]).range([28, 78]);

    // Heat Plumes
    svg
      .append("g")
      .selectAll<SVGCircleElement, MosqueSummary>(".heat-plume")
      .data(mosqueSummaries)
      .enter()
      .append("circle")
      .attr("cx", (d) => (projection([d.lng, d.lat]) || [0, 0])[0])
      .attr("cy", (d) => (projection([d.lng, d.lat]) || [0, 0])[1])
      .attr("r", (d) => heatRadiusScale(d.distributedRp))
      .attr("fill", (d) => (d.overallPct >= 88 ? "url(#waqf-heat-high)" : "url(#waqf-heat-mid)"));

    // Interactive Mosque Hubs
    const nodesG = svg
      .append("g")
      .selectAll<SVGGElement, MosqueSummary>(".mosque-node")
      .data(mosqueSummaries)
      .enter()
      .append("g")
      .attr("transform", (d) => {
        const coords = projection([d.lng, d.lat]) || [0, 0];
        return `translate(${coords[0]}, ${coords[1]})`;
      })
      .style("cursor", "pointer")
      .on("click", (_e, d) => setSelectedMosqueId(d.id));

    nodesG
      .append("circle")
      .attr("r", (d) => (d.id === selectedMosqueId ? 9 : 6.5))
      .attr("fill", (d) => (d.overallPct >= 88 ? "#1f5f3b" : "#5A5A40"))
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 2);

    nodesG
      .append("text")
      .attr("y", -12)
      .attr("text-anchor", "middle")
      .attr("fill", "#2d2d22")
      .style("font-size", "10px")
      .style("font-weight", "700")
      .text((d) => `${d.province.replace("D.I. ", "")} (${d.overallPct}%)`);
  }, [viewMode, mosqueSummaries, selectedMosqueId]);

  const activeMosque =
    mosqueSummaries.find((m) => m.id === selectedMosqueId) || mosqueSummaries[0];

  const activeCells = matrixCells.filter((c) => c.mosqueId === activeMosque.id);

  return (
    <div className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
            <Flame className="w-4 h-4" />
            <span>Waqf Distribution Heatmap (D3 Engine)</span>
          </div>
          <h3 className="font-serif font-bold text-lg sm:text-xl text-[#2d2d22]">
            Peta Panas Utilisasi Dana Wakaf Lintas Masjid & Sektor Program
          </h3>
          <p className="text-xs text-[#72725e] max-w-2xl">
            Analisis intensitas penyerapan dana wakaf real-time per simpul masjid dan sektor pemberdayaan menggunakan skala matriks serta proyeksi geografis D3.
          </p>
        </div>

        {/* Interactive Mode & Metric Switches */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-[#f5f5f0] p-1 border border-black/5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("matrix")}
              className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                viewMode === "matrix" ? "bg-[#5A5A40] text-white" : "text-[#5A5A40]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Matriks Masjid × Sektor</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("geo_density")}
              className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                viewMode === "geo_density" ? "bg-[#5A5A40] text-white" : "text-[#5A5A40]"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Kepadatan Geografis D3</span>
            </button>
          </div>

          {viewMode === "matrix" && (
            <div className="inline-flex rounded-full bg-[#f5f5f0] p-1 border border-black/5 text-xs">
              <button
                type="button"
                onClick={() => setMetricMode("pct")}
                className={`px-3 py-1.5 rounded-full font-semibold cursor-pointer ${
                  metricMode === "pct" ? "bg-[#2d2d22] text-white" : "text-[#5A5A40]"
                }`}
              >
                Utilisasi (%)
              </button>
              <button
                type="button"
                onClick={() => setMetricMode("amount")}
                className={`px-3 py-1.5 rounded-full font-semibold cursor-pointer ${
                  metricMode === "amount" ? "bg-[#2d2d22] text-white" : "text-[#5A5A40]"
                }`}
              >
                Nominal (Rp)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* D3 Visualization Canvas */}
      <div className="w-full overflow-x-auto">
        {viewMode === "matrix" ? (
          <svg ref={matrixSvgRef} className="w-full min-w-[680px] h-auto" />
        ) : (
          <svg ref={geoSvgRef} className="w-full min-w-[640px] h-auto rounded-[18px] border border-black/5" />
        )}
      </div>

      {/* Scale Legend & Selected Cell / Mosque Inspector */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-black/5 text-xs">
        {/* Continuous Color Scale Legend */}
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-semibold text-[#72725e]">
            {metricMode === "pct" || viewMode === "geo_density"
              ? "Intensitas Utilisasi:"
              : "Volume Penyaluran:"}
          </span>
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-[#626252]">
            <span>{metricMode === "pct" || viewMode === "geo_density" ? "50%" : "Rendah"}</span>
            <div
              className="w-32 h-2.5 rounded-full border border-black/10"
              style={{
                background:
                  "linear-gradient(90deg, #f5f2ed 0%, #d7e0c8 25%, #90a87c 50%, #5A5A40 75%, #1f5f3b 100%)",
              }}
            />
            <span>{metricMode === "pct" || viewMode === "geo_density" ? "100%" : "Tinggi"}</span>
          </div>
        </div>

        {/* Live Inspector Strip */}
        <div className="bg-[#fafaf7] border border-black/5 rounded-[14px] px-4 py-2.5 flex flex-wrap items-center gap-4">
          {hoveredCell && viewMode === "matrix" ? (
            <>
              <div>
                <div className="text-[10px] text-[#72725e]">Sel Aktif ({hoveredCell.province})</div>
                <div className="font-bold text-[#2d2d22]">
                  {hoveredCell.mosqueName} · {hoveredCell.sectorLabel}
                </div>
              </div>
              <div className="font-mono tabular-nums text-right">
                <span className="font-bold text-emerald-700">
                  Rp {hoveredCell.utilizedRp.toLocaleString("id-ID")}
                </span>{" "}
                <span className="text-[#72725e]">
                  / Rp {hoveredCell.allocatedRp.toLocaleString("id-ID")} ({hoveredCell.utilizationPct}%)
                </span>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-[10px] text-[#72725e]">
                  Simpul Masjid Terpilih ({activeMosque.regionName})
                </div>
                <div className="font-bold text-[#2d2d22]">
                  {activeMosque.mosqueName} · {activeMosque.primaryProject}
                </div>
              </div>
              <div className="font-mono tabular-nums">
                <span className="font-bold text-emerald-700">
                  Rp {activeMosque.distributedRp.toLocaleString("id-ID")}
                </span>{" "}
                <span className="text-[#72725e]">
                  ({activeMosque.overallPct}% terserap · {activeMosque.activeTenantsCount} Tenant)
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Selected Mosque Sector Quick Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {activeCells.map((c) => (
          <div
            key={`${c.mosqueId}-${c.sectorId}`}
            className="bg-[#fafaf7] border border-black/5 rounded-[14px] p-3 space-y-1 text-[11px]"
          >
            <div className="font-semibold text-[#5A5A40] truncate">{c.sectorLabel}</div>
            <div className="font-mono tabular-nums font-bold text-sm text-[#2d2d22]">
              {c.utilizationPct}%
            </div>
            <div className="font-mono tabular-nums text-[10px] text-[#72725e]">
              Rp {c.utilizedRp.toLocaleString("id-ID")}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
