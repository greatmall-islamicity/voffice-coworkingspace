import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Tenant, Invoice } from "../types";
import { MOSQUE_COMMUNITIES_LIST, REGIONAL_WAQF_NODES } from "../data/mockData";
import {
  Target,
  TrendingUp,
  Users,
  HeartHandshake,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Building2,
  ArrowUpRight,
  SlidersHorizontal,
} from "lucide-react";

export interface MosqueKpiMilestone {
  id: string;
  mosqueName: string;
  category: "tenant_growth" | "social_impact";
  title: string;
  metricUnit: string;
  currentValue: number;
  targetValue: number;
  dueMonth: string;
  sdgTag: string;
}

interface MosqueKpiMilestoneTrackerProps {
  tenants: Tenant[];
  invoices: Invoice[];
  onNavigateTab?: (tabId: string) => void;
}

const STORAGE_KEY = "ivo_mosque_kpi_milestones_v1";

const DEFAULT_MILESTONES: MosqueKpiMilestone[] = [
  {
    id: "MS-001",
    mosqueName: "Masjid Agung Syariah Hub Jakarta",
    category: "tenant_growth",
    title: "Target Akuisisi 45 Tenant UMKM & PT Syariah Hub Jakarta",
    metricUnit: "Tenant",
    currentValue: 42,
    targetValue: 45,
    dueMonth: "Des 2026",
    sdgTag: "SDG 8 · Pertumbuhan Ekonomi",
  },
  {
    id: "MS-002",
    mosqueName: "Masjid Agung Syariah Hub Jakarta",
    category: "social_impact",
    title: "Penerima Manfaat Modal Bergulir Qardhul Hasan UMKM",
    metricUnit: "Penerima",
    currentValue: 520,
    targetValue: 550,
    dueMonth: "Des 2026",
    sdgTag: "SDG 1 · Tanpa Kemiskinan",
  },
  {
    id: "MS-003",
    mosqueName: "Masjid Jogokariyan Yogyakarta",
    category: "social_impact",
    title: "Keluarga Terlayani Program Dapur Berkah & Ketahanan Pangan",
    metricUnit: "Keluarga",
    currentValue: 460,
    targetValue: 450,
    dueMonth: "Nov 2026",
    sdgTag: "SDG 2 · Tanpa Kelaparan",
  },
  {
    id: "MS-004",
    mosqueName: "Masjid Salman ITB Bandung",
    category: "social_impact",
    title: "Lulusan Beasiswa Santripreneur & Vokasi Digital UMKM",
    metricUnit: "Peserta",
    currentValue: 380,
    targetValue: 420,
    dueMonth: "Des 2026",
    sdgTag: "SDG 4 · Pendidikan Berkualitas",
  },
  {
    id: "MS-005",
    mosqueName: "Masjid Al-Falah Surabaya",
    category: "tenant_growth",
    title: "Ekspansi Keanggotaan Koperasi & Bisnis Halal Jawa Timur",
    metricUnit: "Tenant",
    currentValue: 31,
    targetValue: 35,
    dueMonth: "Des 2026",
    sdgTag: "SDG 9 · Infrastruktur Industri",
  },
  {
    id: "MS-006",
    mosqueName: "Masjid Raya Al-Markaz Makassar",
    category: "social_impact",
    title: "Layanan Kesehatan Klinik Pratama & Ambulans Dhuafa",
    metricUnit: "Pasien",
    currentValue: 270,
    targetValue: 320,
    dueMonth: "Jan 2027",
    sdgTag: "SDG 3 · Kehidupan Sehat",
  },
  {
    id: "MS-007",
    mosqueName: "Masjid Agung Sumatera Utara Medan",
    category: "tenant_growth",
    title: "Onboarding Pedagang Pasar Syariah & UMKM Sumatera Utara",
    metricUnit: "Tenant",
    currentValue: 19,
    targetValue: 28,
    dueMonth: "Jan 2027",
    sdgTag: "SDG 10 · Kurangi Kesenjangan",
  },
];

export const MosqueKpiMilestoneTracker: React.FC<MosqueKpiMilestoneTrackerProps> = ({
  tenants = [],
  invoices = [],
  onNavigateTab,
}) => {
  const safeTenants = Array.isArray(tenants) ? tenants : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];

  const [selectedMosque, setSelectedMosque] = useState<string>("All");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | "tenant_growth" | "social_impact"
  >("all");
  const [timeframe, setTimeframe] = useState<"6m" | "12m">("6m");

  // Milestone persistence & creation drawer
  const [milestones, setMilestones] = useState<MosqueKpiMilestone[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage error
    }
    return DEFAULT_MILESTONES;
  });

  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newMosque, setNewMosque] = useState<string>(MOSQUE_COMMUNITIES_LIST[0]);
  const [newCategory, setNewCategory] = useState<"tenant_growth" | "social_impact">(
    "tenant_growth"
  );
  const [newUnit, setNewUnit] = useState("Tenant");
  const [newCurrent, setNewCurrent] = useState(12);
  const [newTarget, setNewTarget] = useState(25);
  const [newDueMonth, setNewDueMonth] = useState("Jan 2027");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(milestones));
    } catch {
      // ignore storage error
    }
  }, [milestones]);

  // Live tenant additions per mosque beyond initial 6 seeded tenants
  const liveTenantAdditionsByMosque = useMemo(() => {
    const counts: Record<string, number> = {};
    // Seeded tenants are TNT-001 .. TNT-006; any extra tenants registered live increment the mosque node
    safeTenants.forEach((t) => {
      const m = t.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0];
      counts[m] = (counts[m] || 0) + 1;
    });
    return counts;
  }, [safeTenants]);

  const liveWaqfByMosque = useMemo(() => {
    const map: Record<string, number> = {};
    safeTenants.forEach((t) => {
      const m = t.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0];
      const tenantInvoicesWaqf = safeInvoices
        .filter((inv) => inv.tenantId === t.id)
        .reduce((s, inv) => s + (inv.wakafEndowmentAmount || 0), 0);
      map[m] = (map[m] || 0) + Math.max(t.wakafEndowmentContributed || 0, tenantInvoicesWaqf);
    });
    return map;
  }, [safeTenants, safeInvoices]);

  // Aggregate metrics for selected mosque or all community mosques
  const mosqueMetrics = useMemo(() => {
    const relevantNodes =
      selectedMosque === "All"
        ? REGIONAL_WAQF_NODES
        : REGIONAL_WAQF_NODES.filter((n) => n.mosqueName === selectedMosque);

    const extraTenantsDelta = Math.max(0, safeTenants.length - 6);
    const totalNodeTenants =
      relevantNodes.reduce((s, n) => s + n.activeTenantsCount, 0) +
      (selectedMosque === "All"
        ? extraTenantsDelta
        : Math.max(0, (liveTenantAdditionsByMosque[selectedMosque] || 0) - 1));

    const totalBeneficiaries =
      relevantNodes.reduce((s, n) => s + n.beneficiariesCount, 0) +
      (selectedMosque === "All" ? extraTenantsDelta * 8 : 0);

    const totalDistributedWaqf = relevantNodes.reduce(
      (s, n) => s + n.distributedWaqfRp + (liveWaqfByMosque[n.mosqueName] || 0),
      0
    );
    const totalCollectedWaqf = relevantNodes.reduce(
      (s, n) => s + n.collectedWaqfRp + (liveWaqfByMosque[n.mosqueName] || 0),
      0
    );

    const utilizationPct =
      totalCollectedWaqf > 0
        ? Math.min(100, Math.round((totalDistributedWaqf / totalCollectedWaqf) * 100))
        : 0;

    const targetTenantsGoal = selectedMosque === "All" ? 240 : 50;
    const tenantMilestonePct = Math.min(
      100,
      Math.round((totalNodeTenants / targetTenantsGoal) * 100)
    );

    const monthlyGrowthPct =
      selectedMosque === "All" ? 14.8 + extraTenantsDelta * 1.2 : 12.4;

    return {
      totalNodeTenants,
      targetTenantsGoal,
      tenantMilestonePct,
      totalBeneficiaries,
      totalDistributedWaqf,
      totalCollectedWaqf,
      utilizationPct,
      monthlyGrowthPct: Number(monthlyGrowthPct.toFixed(1)),
      mosqueCount: relevantNodes.length,
    };
  }, [selectedMosque, safeTenants, liveTenantAdditionsByMosque, liveWaqfByMosque]);

  // Monthly Trend Data for Recharts (Tenant Growth vs Social Impact Beneficiaries)
  const monthlyChartData = useMemo(() => {
    const months12 = [
      { month: "Jan", tenantFactor: 0.61, impactFactor: 0.54 },
      { month: "Feb", tenantFactor: 0.65, impactFactor: 0.60 },
      { month: "Mar", tenantFactor: 0.70, impactFactor: 0.66 },
      { month: "Apr", tenantFactor: 0.74, impactFactor: 0.71 },
      { month: "Mei", tenantFactor: 0.79, impactFactor: 0.76 },
      { month: "Jun", tenantFactor: 0.83, impactFactor: 0.80 },
      { month: "Jul", tenantFactor: 0.86, impactFactor: 0.84 },
      { month: "Agu", tenantFactor: 0.90, impactFactor: 0.88 },
      { month: "Sep", tenantFactor: 0.93, impactFactor: 0.91 },
      { month: "Okt", tenantFactor: 0.96, impactFactor: 0.95 },
      { month: "Nov", tenantFactor: 0.98, impactFactor: 0.98 },
      { month: "Des", tenantFactor: 1.0, impactFactor: 1.0 },
    ];

    const series = timeframe === "6m" ? months12.slice(6) : months12;

    return series.map((m, idx) => {
      const tenantsActive = Math.max(
        1,
        Math.round(mosqueMetrics.totalNodeTenants * m.tenantFactor)
      );
      const prevTenants =
        idx === 0
          ? Math.max(1, Math.round(mosqueMetrics.totalNodeTenants * (m.tenantFactor - 0.04)))
          : Math.max(1, Math.round(mosqueMetrics.totalNodeTenants * series[idx - 1].tenantFactor));
      const newTenants = Math.max(1, tenantsActive - prevTenants);
      const beneficiaries = Math.max(
        10,
        Math.round(mosqueMetrics.totalBeneficiaries * m.impactFactor)
      );
      const waqfMillions = Number(
        ((mosqueMetrics.totalDistributedWaqf * m.impactFactor) / 1000000).toFixed(1)
      );

      return {
        month: m.month,
        tenantsActive,
        newTenants,
        beneficiaries,
        waqfMillions,
      };
    });
  }, [mosqueMetrics, timeframe]);

  // Filtered Milestones with live synchronization for dynamic tenant additions
  const visibleMilestones = useMemo(() => {
    const extraTenantsDelta = Math.max(0, safeTenants.length - 6);
    return milestones
      .filter((m) => {
        if (selectedMosque !== "All" && m.mosqueName !== selectedMosque) return false;
        if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
        return true;
      })
      .map((m) => {
        const dynamicBump =
          m.category === "tenant_growth" && m.id === "MS-001" ? extraTenantsDelta : 0;
        const effectiveCurrent = m.currentValue + dynamicBump;
        const pct = Math.min(100, Math.round((effectiveCurrent / Math.max(1, m.targetValue)) * 100));
        const status: "achieved" | "on_track" | "needs_attention" =
          pct >= 100 ? "achieved" : pct >= 75 ? "on_track" : "needs_attention";
        return { ...m, effectiveCurrent, pct, status };
      });
  }, [milestones, selectedMosque, categoryFilter, safeTenants.length]);

  const achievedMilestonesCount = visibleMilestones.filter((m) => m.status === "achieved").length;

  const handleIncrementMilestone = (id: string, delta: number) => {
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, currentValue: Math.max(0, m.currentValue + delta) } : m
      )
    );
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: MosqueKpiMilestone = {
      id: `MS-${Date.now().toString().slice(-4)}`,
      mosqueName: newMosque,
      category: newCategory,
      title: newTitle.trim(),
      metricUnit: newUnit.trim() || "Unit",
      currentValue: Math.max(0, Number(newCurrent)),
      targetValue: Math.max(1, Number(newTarget)),
      dueMonth: newDueMonth.trim() || "Q1 2027",
      sdgTag:
        newCategory === "tenant_growth"
          ? "SDG 8 · Pertumbuhan Ekonomi"
          : "SDG 1 & 2 · Pemberdayaan Sosial",
    };
    setMilestones((prev) => [item, ...prev]);
    setNewTitle("");
    setIsAddFormOpen(false);
  };

  return (
    <section className="bg-white rounded-[24px] border border-black/10 p-6 sm:p-7 space-y-6">
      {/* Header Row & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#5A5A40] font-semibold">
            <Target className="w-4 h-4" />
            <span>KPI Milestone Tracker · Komunitas Masjid Berdaya</span>
          </div>
          <h2 className="font-serif font-bold text-lg sm:text-xl text-[#2d2d22]">
            Pelacak Pertumbuhan Tenant Bulanan &amp; Dampak Sosial Masjid
          </h2>
          <p className="text-xs text-[#626252] max-w-2xl leading-relaxed">
            Pantau pencapaian target ekspansi tenant UMKM terafiliasi masjid, penyaluran dana sosial
            produktif, dan jumlah penerima manfaat setiap bulan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#5A5A40]" />
            <select
              aria-label="Filter Komunitas Masjid Milestone"
              value={selectedMosque}
              onChange={(e) => setSelectedMosque(e.target.value)}
              className="px-3 py-2 rounded-xl border border-black/15 bg-[#fafaf7] font-semibold text-[#2d2d22] max-w-[240px]"
            >
              <option value="All">Semua Komunitas Masjid ({REGIONAL_WAQF_NODES.length})</option>
              {MOSQUE_COMMUNITIES_LIST.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#f5f5f0] rounded-xl border border-black/5">
            <button
              type="button"
              onClick={() => setTimeframe("6m")}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                timeframe === "6m"
                  ? "bg-[#5A5A40] text-white"
                  : "text-[#626252] hover:text-[#2d2d22]"
              }`}
            >
              6 Bulan
            </button>
            <button
              type="button"
              onClick={() => setTimeframe("12m")}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                timeframe === "12m"
                  ? "bg-[#5A5A40] text-white"
                  : "text-[#626252] hover:text-[#2d2d22]"
              }`}
            >
              12 Bulan
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsAddFormOpen((v) => !v)}
            className="px-4 py-2 bg-[#5A5A40] hover:bg-[#484833] text-white font-bold rounded-full flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Target KPI</span>
          </button>
        </div>
      </div>

      {/* Add New Milestone Collapsible Form */}
      {isAddFormOpen && (
        <form
          onSubmit={handleAddMilestone}
          className="p-4 rounded-2xl bg-[#fafaf7] border border-black/10 space-y-3 text-xs"
        >
          <div className="font-serif font-bold text-sm text-[#2d2d22]">
            Tetapkan Target KPI Milestone Komunitas Masjid Baru
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#3a3a2e] mb-1">
                Judul Milestone KPI:
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Contoh: Beasiswa Pelatihan Ekspor Halal 30 UMKM Binaan"
                className="w-full px-3 py-2 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#3a3a2e] mb-1">
                Komunitas Masjid:
              </label>
              <select
                value={newMosque}
                onChange={(e) => setNewMosque(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
              >
                {MOSQUE_COMMUNITIES_LIST.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block font-semibold text-[#3a3a2e] mb-1">Kategori:</label>
              <select
                value={newCategory}
                onChange={(e) => {
                  const val = e.target.value as "tenant_growth" | "social_impact";
                  setNewCategory(val);
                  setNewUnit(val === "tenant_growth" ? "Tenant" : "Penerima");
                }}
                className="w-full px-3 py-2 rounded-xl border border-black/15 bg-white"
              >
                <option value="tenant_growth">Pertumbuhan Tenant</option>
                <option value="social_impact">Dampak Sosial</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#3a3a2e] mb-1">Satuan:</label>
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-black/15 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#3a3a2e] mb-1">Capaian Awal:</label>
              <input
                type="number"
                min={0}
                value={newCurrent}
                onChange={(e) => setNewCurrent(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-black/15 bg-white font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#3a3a2e] mb-1">Target Akhir:</label>
              <input
                type="number"
                min={1}
                value={newTarget}
                onChange={(e) => setNewTarget(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-black/15 bg-white font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#3a3a2e] mb-1">Batas Waktu:</label>
              <input
                type="text"
                value={newDueMonth}
                onChange={(e) => setNewDueMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-black/15 bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAddFormOpen(false)}
              className="px-4 py-1.5 rounded-full border border-black/15 text-[#626252] font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-[#5A5A40] hover:bg-[#484833] text-white font-bold cursor-pointer"
            >
              Simpan Milestone
            </button>
          </div>
        </form>
      )}

      {/* 4-Column KPI Milestone Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#fafaf7] border border-black/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#626252]">
            <span>Pertumbuhan Tenant Masjid</span>
            <span className="font-mono font-bold text-[#2f6629] flex items-center gap-0.5">
              <ArrowUpRight className="w-3.5 h-3.5" />+{mosqueMetrics.monthlyGrowthPct}% MoM
            </span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#2d2d22]">
            {mosqueMetrics.totalNodeTenants}
            <span className="text-xs font-normal text-[#72725e] ml-1.5">
              / {mosqueMetrics.targetTenantsGoal} Target
            </span>
          </div>
          <div className="w-full h-1.5 bg-black/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#5A5A40] rounded-full transition-all"
              style={{ width: `${mosqueMetrics.tenantMilestonePct}%` }}
            />
          </div>
          <div className="text-[11px] text-[#626252] font-mono tabular-nums">
            {mosqueMetrics.tenantMilestonePct}% dari target kapasitas simpul masjid
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#fafaf7] border border-black/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#626252]">
            <span>Penyaluran Dana Sosial &amp; Wakaf</span>
            <HeartHandshake className="w-4 h-4 text-[#5A5A40]" />
          </div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#5A5A40]">
            Rp {(mosqueMetrics.totalDistributedWaqf / 1000000).toFixed(1)} Jt
          </div>
          <div className="w-full h-1.5 bg-black/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2f6629] rounded-full transition-all"
              style={{ width: `${mosqueMetrics.utilizationPct}%` }}
            />
          </div>
          <div className="text-[11px] text-[#626252] font-mono tabular-nums">
            {mosqueMetrics.utilizationPct}% tersalurkan dari Rp{" "}
            {(mosqueMetrics.totalCollectedWaqf / 1000000).toFixed(1)} Jt
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#fafaf7] border border-black/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#626252]">
            <span>Penerima Manfaat Langsung</span>
            <Users className="w-4 h-4 text-[#5A5A40]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#2d2d22]">
            {mosqueMetrics.totalBeneficiaries.toLocaleString("id-ID")}
            <span className="text-xs font-normal text-[#72725e] ml-1.5">Jiwa</span>
          </div>
          <div className="text-[11px] text-[#5A5A40] font-medium">
            Mustahiq, santripreneur, &amp; pelaku UMKM binaan
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#fafaf7] border border-black/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#626252]">
            <span>Status Target Milestone</span>
            <TrendingUp className="w-4 h-4 text-[#5A5A40]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#2d2d22]">
            {achievedMilestonesCount}
            <span className="text-xs font-normal text-[#72725e] ml-1.5">
              / {visibleMilestones.length} Tercapai
            </span>
          </div>
          <div className="text-[11px] text-[#626252]">
            Mencakup {mosqueMetrics.mosqueCount} simpul masjid komunitas aktif
          </div>
        </div>
      </div>

      {/* Main 2-Column Split: Monthly Trend Chart & Milestone Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Monthly Growth & Social Impact Chart */}
        <div className="lg:col-span-6 p-5 rounded-2xl border border-black/10 bg-[#fcfbf9] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif font-bold text-sm sm:text-base text-[#2d2d22]">
                Tren Bulanan: Tenant Aktif vs Penerima Manfaat Sosial
              </h3>
              <p className="text-[11px] text-[#626252]">
                Korelasi langsung pertumbuhan unit usaha tenant terhadap jangkauan dampak mustahiq
              </p>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab("clients")}
                className="text-xs font-semibold text-[#5A5A40] hover:underline cursor-pointer whitespace-nowrap"
              >
                Lihat Direktori Tenant
              </button>
            )}
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyChartData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "#626252" }}
                  axisLine={{ stroke: "rgba(0,0,0,0.1)" }}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: "#5A5A40" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: "#2f6629" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid rgba(0,0,0,0.1)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  yAxisId="left"
                  dataKey="tenantsActive"
                  name="Tenant Aktif"
                  fill="#5A5A40"
                  radius={[6, 6, 0, 0]}
                  barSize={22}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="beneficiaries"
                  name="Penerima Manfaat (Jiwa)"
                  stroke="#2f6629"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#2f6629" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Interactive KPI Milestone Progress List */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2d2d22]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#5A5A40]" />
              <span>Daftar Target Milestone KPI ({visibleMilestones.length})</span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#f5f5f0] rounded-xl border border-black/5 text-[11px]">
              {[
                { id: "all" as const, label: "Semua" },
                { id: "tenant_growth" as const, label: "Tenant" },
                { id: "social_impact" as const, label: "Dampak Sosial" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    categoryFilter === tab.id
                      ? "bg-white text-[#2d2d22] shadow-2xs"
                      : "text-[#626252] hover:text-[#2d2d22]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-black/10 border border-black/10 rounded-2xl bg-white max-h-[340px] overflow-y-auto">
            {visibleMilestones.map((m) => (
              <div key={m.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#626252]">
                      <span className="font-semibold text-[#5A5A40]">{m.mosqueName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.sdgTag}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Target {m.dueMonth}</span>
                    </div>
                    <div className="font-serif font-bold text-sm text-[#2d2d22] leading-snug">
                      {m.title}
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                      m.status === "achieved"
                        ? "text-[#2f6629]"
                        : m.status === "on_track"
                        ? "text-[#5A5A40]"
                        : "text-amber-700"
                    }`}
                  >
                    {m.status === "achieved" ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Tercapai
                      </>
                    ) : m.status === "on_track" ? (
                      <>
                        <Clock className="w-3.5 h-3.5" /> Sesuai Jalur
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5" /> Perlu Dorongan
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2 bg-[#f0efe8] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        m.status === "achieved"
                          ? "bg-[#2f6629]"
                          : m.status === "on_track"
                          ? "bg-[#5A5A40]"
                          : "bg-amber-600"
                      }`}
                      style={{ width: `${m.pct}%` }}
                    />
                  </div>
                  <div className="font-mono tabular-nums text-xs font-bold text-[#2d2d22] shrink-0">
                    {m.effectiveCurrent.toLocaleString("id-ID")} /{" "}
                    {m.targetValue.toLocaleString("id-ID")} {m.metricUnit}{" "}
                    <span className="text-[#626252] font-normal">({m.pct}%)</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      handleIncrementMilestone(
                        m.id,
                        m.category === "tenant_growth" ? 1 : 10
                      )
                    }
                    className="px-2.5 py-1 rounded-lg border border-black/10 hover:bg-[#f5f2ed] text-[#5A5A40] font-semibold cursor-pointer transition-colors"
                  >
                    + Catat Progres ({m.category === "tenant_growth" ? "+1" : "+10"} {m.metricUnit})
                  </button>
                </div>
              </div>
            ))}

            {visibleMilestones.length === 0 && (
              <div className="p-8 text-center text-xs text-[#626252]">
                Belum ada target KPI milestone untuk filter masjid dan kategori ini. Klik{" "}
                <strong>Tambah Target KPI</strong> untuk membuat target baru.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
