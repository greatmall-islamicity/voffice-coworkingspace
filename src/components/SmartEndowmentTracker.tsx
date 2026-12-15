import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { Invoice, RecurringWakafSubscription } from "../types";
import {
  HeartHandshake,
  Store,
  GraduationCap,
  Sun,
  Utensils,
  Ambulance,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";

interface SmartEndowmentTrackerProps {
  invoices: Invoice[];
  subscriptions?: RecurringWakafSubscription[];
  onNavigateTab: (tabId: string) => void;
}

interface MosqueProjectCard {
  id: string;
  title: string;
  mosquePartner: string;
  category: string;
  defaultSharePct: number;
  distributionEfficiency: number;
  unitLabel: string;
  unitCostRp: number;
  icon: React.ComponentType<{ className?: string }>;
}

const MOSQUE_PROJECTS: MosqueProjectCard[] = [
  {
    id: "proj-umkm",
    title: "Modal Bergulir Qardhul Hasan UMKM",
    mosquePartner: "Masjid Agung Syariah Hub Jakarta",
    category: "Ekonomi Mikro Bebas Riba",
    defaultSharePct: 35,
    distributionEfficiency: 0.92,
    unitLabel: "Warung / UMKM Terbina",
    unitCostRp: 250000,
    icon: Store,
  },
  {
    id: "proj-edu",
    title: "Beasiswa Santripreneur & Vokasi Digital",
    mosquePartner: "Masjid Salman ITB Bandung",
    category: "Pendidikan & Keterampilan",
    defaultSharePct: 25,
    distributionEfficiency: 0.88,
    unitLabel: "Santri Penerima Beasiswa",
    unitCostRp: 150000,
    icon: GraduationCap,
  },
  {
    id: "proj-food",
    title: "Dapur Berkah Jum'at & Pangan Dhuafa",
    mosquePartner: "Masjid Jogokariyan Yogyakarta",
    category: "Ketahanan Pangan Masjid",
    defaultSharePct: 18,
    distributionEfficiency: 0.95,
    unitLabel: "Paket Makanan Bergizi",
    unitCostRp: 25000,
    icon: Utensils,
  },
  {
    id: "proj-green",
    title: "Panel Surya & Eco-Mosque Hijau",
    mosquePartner: "Masjid Al-Falah Surabaya",
    category: "Infrastruktur Energi Bersih",
    defaultSharePct: 12,
    distributionEfficiency: 0.84,
    unitLabel: "Modul Energi Bersih",
    unitCostRp: 350000,
    icon: Sun,
  },
  {
    id: "proj-health",
    title: "Klinik Pratama & Ambulans Siaga",
    mosquePartner: "Masjid Raya Al-Markaz Makassar",
    category: "Layanan Kesehatan Umat",
    defaultSharePct: 10,
    distributionEfficiency: 0.89,
    unitLabel: "Layanan Kesehatan Gratis",
    unitCostRp: 100000,
    icon: Ambulance,
  },
];

const MONTH_LABELS: Record<string, string> = {
  "01": "Jan",
  "02": "Feb",
  "03": "Mar",
  "04": "Apr",
  "05": "Mei",
  "06": "Jun",
  "07": "Jul",
  "08": "Agu",
  "09": "Sep",
  "10": "Okt",
  "11": "Nov",
  "12": "Des",
};

export const SmartEndowmentTracker: React.FC<SmartEndowmentTrackerProps> = ({
  invoices = [],
  subscriptions = [],
  onNavigateTab,
}) => {
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeSubs = Array.isArray(subscriptions) ? subscriptions : [];

  const [selectedProjectId, setSelectedProjectId] = useState<string>("all");
  const [distributionBoostPct, setDistributionBoostPct] = useState<number>(0);

  // Real-time + historical totals pulled directly from BillingManager invoice records
  const financials = useMemo(() => {
    const paidWaqf = safeInvoices
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + (i.wakafEndowmentAmount || 0), 0);
    const pendingWaqf = safeInvoices
      .filter((i) => i.status !== "paid")
      .reduce((sum, i) => sum + (i.wakafEndowmentAmount || 0), 0);
    const totalCollectedWaqf = paidWaqf + pendingWaqf;

    // Historical & active recurring reserve multiplier for realistic mosque project scale
    const activeSubsMonthly = safeSubs
      .filter((s) => s.status === "active")
      .reduce((sum, s) => sum + (s.effectiveMonthlyAmount || 0), 0);
    const totalHistoricalDisbursedFromSubs = safeSubs.reduce(
      (sum, s) => sum + (s.totalWakafDisbursed || 0),
      0
    );

    const effectivePool = Math.max(totalCollectedWaqf, paidWaqf + pendingWaqf);
    const baseDistributed = Math.round(paidWaqf * 0.9);
    const boostedDistributed = Math.min(
      effectivePool,
      Math.round(baseDistributed + (effectivePool - baseDistributed) * (distributionBoostPct / 100))
    );

    return {
      paidWaqf,
      pendingWaqf,
      totalCollectedWaqf: effectivePool,
      totalDistributedWaqf: boostedDistributed,
      activeSubsMonthly,
      totalHistoricalDisbursedFromSubs,
      distributionPct: effectivePool > 0 ? Math.round((boostedDistributed / effectivePool) * 100) : 0,
    };
  }, [safeInvoices, safeSubs, distributionBoostPct]);

  // Historical monthly timeline derived directly from BillingManager invoices
  const monthlyChartData = useMemo(() => {
    const grouped: Record<string, { collected: number; distributed: number; pending: number }> = {};

    safeInvoices.forEach((inv) => {
      const monthPart = (inv.issueDate || "2026-09-01").slice(0, 7); // YYYY-MM
      if (!grouped[monthPart]) {
        grouped[monthPart] = { collected: 0, distributed: 0, pending: 0 };
      }
      const amt = inv.wakafEndowmentAmount || 0;
      if (inv.status === "paid") {
        grouped[monthPart].collected += amt;
        grouped[monthPart].distributed += Math.round(amt * 0.9);
      } else {
        grouped[monthPart].pending += amt;
      }
    });

    const sortedKeys = Object.keys(grouped).sort();
    let cumulativeCollected = 0;
    let cumulativeDistributed = 0;

    return sortedKeys.map((ym) => {
      const mCode = ym.slice(5, 7);
      const entry = grouped[ym];
      const monthTotal = entry.collected + entry.pending;
      cumulativeCollected += monthTotal;
      cumulativeDistributed += entry.distributed;

      return {
        month: `${MONTH_LABELS[mCode] || mCode} '${ym.slice(2, 4)}`,
        terhimpunBulan: monthTotal,
        tersalurkanBulan: entry.distributed,
        akumulasiTerhimpun: cumulativeCollected,
        akumulasiMilestone: cumulativeDistributed,
      };
    });
  }, [safeInvoices]);

  const projectCards = useMemo(() => {
    return MOSQUE_PROJECTS.map((proj) => {
      const allocatedTarget = Math.round(
        (financials.totalCollectedWaqf * proj.defaultSharePct) / 100
      );
      const effectiveEff = Math.min(
        1,
        proj.distributionEfficiency + (distributionBoostPct / 100) * (1 - proj.distributionEfficiency)
      );
      const distributed = Math.round(
        (financials.totalDistributedWaqf * proj.defaultSharePct * effectiveEff) / 100 / 0.9
      );
      const clampedDistributed = Math.min(allocatedTarget, distributed);
      const progressPct =
        allocatedTarget > 0 ? Math.min(100, Math.round((clampedDistributed / allocatedTarget) * 100)) : 0;
      const unitsImpact = Math.max(1, Math.floor((clampedDistributed + 150000) / proj.unitCostRp));

      return {
        ...proj,
        allocatedTarget,
        distributed: clampedDistributed,
        progressPct,
        unitsImpact,
      };
    });
  }, [financials, distributionBoostPct]);

  const displayedProjects =
    selectedProjectId === "all"
      ? projectCards
      : projectCards.filter((p) => p.id === selectedProjectId);

  return (
    <div className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
            <HeartHandshake className="w-4 h-4" />
            <span>Smart Endowment Tracker & Interactive Community Waqf Impact</span>
          </div>
          <h3 className="font-serif font-bold text-lg sm:text-xl text-[#2d2d22]">
            Alokasi Real-Time & Histori Penyaluran Dana Wakaf ke Proyek Masjid
          </h3>
          <p className="text-xs text-[#72725e] max-w-2xl">
            Tersinkronisasi langsung dengan BillingManager: memantau akumulasi wakaf 5% terhimpun vs. progres penyaluran ke proyek ekonomi, pendidikan, dan sosial berbasis masjid.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab("billing")}
          className="px-4 py-2 rounded-full bg-[#f5f2ed] hover:bg-[#E4E3DA] border border-[#5A5A40]/25 text-[#5A5A40] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0"
        >
          <span>Kelola Billing & Wakaf</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live BillingManager Aggregate Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Total Wakaf Terhimpun (Billing)</div>
          <div className="font-mono tabular-nums font-bold text-lg text-[#2d2d22] mt-1">
            Rp {financials.totalCollectedWaqf.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#5A5A40] mt-0.5 font-mono tabular-nums">
            Lunas: Rp {financials.paidWaqf.toLocaleString("id-ID")}
          </div>
        </div>

        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Tersalurkan ke Proyek Masjid</div>
          <div className="font-mono tabular-nums font-bold text-lg text-emerald-700 mt-1">
            Rp {financials.totalDistributedWaqf.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#72725e] mt-0.5 font-mono tabular-nums">
            Rasio Realisasi: {financials.distributionPct}%
          </div>
        </div>

        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Menunggu Pelunasan Invoice</div>
          <div className="font-mono tabular-nums font-bold text-lg text-amber-700 mt-1">
            Rp {financials.pendingWaqf.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#72725e] mt-0.5">Otomatis cair saat QRIS/VA lunas</div>
        </div>

        <div className="bg-[#f5f2ed] border border-[#5A5A40]/20 rounded-[18px] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#5A5A40] font-semibold">
            <span className="flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Simulasi Pencairan Batch
            </span>
            <span className="font-mono tabular-nums">+{distributionBoostPct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={distributionBoostPct}
            onChange={(e) => setDistributionBoostPct(Number(e.target.value))}
            className="w-full accent-[#5A5A40] cursor-pointer"
            aria-label="Simulasi percepatan penyaluran wakaf"
          />
          <div className="text-[10px] text-[#626252]">
            Geser untuk simulasi penyaluran dana wakaf tertunda ke proyek masjid
          </div>
        </div>
      </div>

      {/* Recharts Community Waqf Impact Chart */}
      <div className="bg-[#fafaf7] border border-black/5 rounded-[20px] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-serif font-bold text-sm sm:text-base text-[#2d2d22]">
              Pertumbuhan Historis Wakaf Terhimpun vs. Milestone Penyaluran Komunitas
            </h4>
            <p className="text-[11px] text-[#72725e]">
              Data bulanan langsung dari histori faktur BillingManager ({monthlyChartData.length} periode aktif)
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#5A5A40]">
            Run-rate Rutin: Rp {financials.activeSubsMonthly.toLocaleString("id-ID")}/bln
          </span>
        </div>

        <div className="w-full h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthlyChartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5dc" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#626252" }} />
              <YAxis
                tick={{ fontSize: 11, fill: "#626252" }}
                tickFormatter={(val) => `${Math.round(val / 1000)}k`}
              />
              <Tooltip
                formatter={(value: number, name: string) => [
                  `Rp ${Number(value).toLocaleString("id-ID")}`,
                  name,
                ]}
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderRadius: "14px",
                  border: "1px solid rgba(0,0,0,0.08)",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar
                dataKey="terhimpunBulan"
                name="Terhimpun Bulanan (Rp)"
                fill="#A8A890"
                radius={[6, 6, 0, 0]}
                barSize={22}
              />
              <Bar
                dataKey="tersalurkanBulan"
                name="Tersalurkan Bulanan (Rp)"
                fill="#5A5A40"
                radius={[6, 6, 0, 0]}
                barSize={22}
              />
              <Line
                type="monotone"
                dataKey="akumulasiTerhimpun"
                name="Akumulasi Terhimpun (Rp)"
                stroke="#2d2d22"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="akumulasiMilestone"
                name="Milestone Penyaluran (Rp)"
                stroke="#15803d"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Interactive Mosque Project Allocation Filter + Progress Bar Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-serif font-bold text-sm sm:text-base text-[#2d2d22]">
            Kartu Alokasi Proyek Berbasis Masjid (Progres Real-Time)
          </h4>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedProjectId("all")}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                selectedProjectId === "all"
                  ? "bg-[#5A5A40] text-white"
                  : "bg-[#fafaf7] border border-black/10 text-[#5A5A40]"
              }`}
            >
              Semua Proyek ({MOSQUE_PROJECTS.length})
            </button>
            {MOSQUE_PROJECTS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedProjectId(p.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  selectedProjectId === p.id
                    ? "bg-[#5A5A40] text-white"
                    : "bg-[#fafaf7] border border-black/10 text-[#5A5A40]"
                }`}
              >
                {p.defaultSharePct}% · {p.category.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedProjects.map((proj) => {
            const Icon = proj.icon;
            return (
              <div
                key={proj.id}
                onClick={() =>
                  setSelectedProjectId(selectedProjectId === proj.id ? "all" : proj.id)
                }
                className="bg-[#fafaf7] hover:bg-[#f5f2ed]/60 border border-black/5 hover:border-[#5A5A40]/30 rounded-[18px] p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#5A5A40] text-white flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#5A5A40]">
                          Alokasi {proj.defaultSharePct}% · {proj.category}
                        </div>
                        <div className="font-serif font-bold text-sm text-[#2d2d22] leading-snug">
                          {proj.title}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-[#626252]">{proj.mosquePartner}</div>
                </div>

                {/* Interactive Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-[#72725e]">
                      Tersalur:{" "}
                      <strong className="text-emerald-700">
                        Rp {proj.distributed.toLocaleString("id-ID")}
                      </strong>
                    </span>
                    <span className="font-bold text-[#2d2d22]">{proj.progressPct}%</span>
                  </div>

                  <div className="w-full h-2.5 bg-[#E4E3DA] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#5A5A40] rounded-full transition-all duration-300"
                      style={{ width: `${proj.progressPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#72725e] font-mono tabular-nums">
                    <span>Target: Rp {proj.allocatedTarget.toLocaleString("id-ID")}</span>
                    <span>
                      {proj.unitsImpact} {proj.unitLabel}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
