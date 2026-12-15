import React, { useMemo, useState } from "react";
import { AssetItem, MaintenanceTicket } from "../types";
import {
  Wrench,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  SlidersHorizontal,
  Building2,
  Clock,
} from "lucide-react";

interface AssetLedgerProps {
  assets: AssetItem[];
  tickets: MaintenanceTicket[];
  thresholdPct?: number;
  onUpdateAssetCondition: (assetId: string, newRating: number, thresholdPct: number) => void;
  onUpdateTicketStatus: (ticketId: string, nextStatus: MaintenanceTicket["status"]) => void;
}

export const AssetLedger: React.FC<AssetLedgerProps> = ({
  assets = [],
  tickets = [],
  thresholdPct: initialThreshold = 60,
  onUpdateAssetCondition,
  onUpdateTicketStatus,
}) => {
  const safeAssets = Array.isArray(assets) ? assets : [];
  const safeTickets = Array.isArray(tickets) ? tickets : [];

  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [thresholdPct, setThresholdPct] = useState<number>(initialThreshold);
  const [autoAlertMessage, setAutoAlertMessage] = useState<string | null>(null);

  const categories = [
    "All",
    "Co-Working Furniture",
    "IT & Smart Office",
    "Meeting Facility",
    "Mosque & Ibadah Equipment",
    "Mailroom Hardware",
  ];

  const filteredAssets = useMemo(() => {
    if (categoryFilter === "All") return safeAssets;
    return safeAssets.filter((a) => a.category === categoryFilter);
  }, [safeAssets, categoryFilter]);

  const openTickets = safeTickets.filter((t) => t.status !== "resolved");
  const halalVerifiedCount = safeAssets.filter(
    (a) => a.shariaComplianceStatus === "Halal & Wakaf Verified" || a.shariaComplianceStatus === "Akad Milkiah Sah"
  ).length;
  const avgCondition =
    safeAssets.length > 0
      ? Math.round(safeAssets.reduce((sum, a) => sum + a.physicalConditionRating, 0) / safeAssets.length)
      : 100;

  const handleRatingChange = (asset: AssetItem, nextRating: number) => {
    const clamped = Math.max(0, Math.min(100, nextRating));
    onUpdateAssetCondition(asset.id, clamped, thresholdPct);
    if (clamped < thresholdPct) {
      setAutoAlertMessage(
        `Tiket pemeliharaan otomatis dibuat untuk ${asset.name} (${asset.assetCode}) karena kondisi fisik turun ke ${clamped}% (di bawah ambang batas ${thresholdPct}%).`
      );
      setTimeout(() => setAutoAlertMessage(null), 6000);
    }
  };

  return (
    <div className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
            <PackageCheck className="w-4 h-4" />
            <span>Asset Ledger & Automated Maintenance System</span>
          </div>
          <h3 className="font-serif font-bold text-lg sm:text-xl text-[#2d2d22]">
            Buku Besar Aset Bersama, Kepatuhan Syariah & Tiket Perawatan Otomatis
          </h3>
          <p className="text-xs text-[#72725e] max-w-2xl">
            Memantau kondisi fisik furnitur co-working, perangkat pintar, dan status akad aset. Sistem otomatis menerbitkan tiket pemeliharaan saat kondisi turun di bawah ambang batas standar.
          </p>
        </div>

        {/* Configurable Maintenance Threshold */}
        <div className="bg-[#fafaf7] border border-black/10 rounded-[16px] px-4 py-2.5 flex items-center gap-3 text-xs">
          <SlidersHorizontal className="w-4 h-4 text-[#5A5A40] shrink-0" />
          <div>
            <div className="text-[11px] text-[#72725e]">Ambang Batas Tiket Otomatis</div>
            <div className="flex items-center gap-2 mt-0.5">
              <input
                type="number"
                min={20}
                max={90}
                value={thresholdPct}
                onChange={(e) => setThresholdPct(Math.max(20, Math.min(90, Number(e.target.value) || 60)))}
                className="w-16 px-2 py-0.5 rounded-lg border border-black/15 bg-white font-mono tabular-nums font-bold text-[#2d2d22]"
              />
              <span className="font-mono text-[#5A5A40] font-semibold">% Kondisi Minimum</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Total Aset Terdaftar</div>
          <div className="font-mono tabular-nums font-bold text-xl text-[#2d2d22] mt-1">
            {safeAssets.length} Unit
          </div>
          <div className="text-[11px] text-[#5A5A40] mt-0.5">Terdaftar di seluruh hub</div>
        </div>

        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Rata-Rata Kondisi Fisik</div>
          <div className="font-mono tabular-nums font-bold text-xl text-[#5A5A40] mt-1">
            {avgCondition}%
          </div>
          <div className="text-[11px] text-[#72725e] mt-0.5">Standar prima &ge; {thresholdPct}%</div>
        </div>

        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Status Kepatuhan Syariah</div>
          <div className="font-mono tabular-nums font-bold text-xl text-emerald-700 mt-1">
            {halalVerifiedCount} / {safeAssets.length} Sah
          </div>
          <div className="text-[11px] text-[#72725e] mt-0.5">Wakaf & Akad Milkiah bebas riba</div>
        </div>

        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Tiket Perawatan Aktif</div>
          <div
            className={`font-mono tabular-nums font-bold text-xl mt-1 ${
              openTickets.length > 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {openTickets.length} Tiket
          </div>
          <div className="text-[11px] text-[#72725e] mt-0.5">
            {openTickets.length > 0 ? "Perlu tindak lanjut pengelola" : "Seluruh aset optimal"}
          </div>
        </div>
      </div>

      {autoAlertMessage && (
        <div className="p-3.5 rounded-[16px] bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>{autoAlertMessage}</span>
        </div>
      )}

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              categoryFilter === cat
                ? "bg-[#5A5A40] text-white"
                : "bg-[#fafaf7] border border-black/10 text-[#5A5A40] hover:bg-[#f5f2ed]"
            }`}
          >
            {cat === "All" ? "Semua Kategori" : cat}
          </button>
        ))}
      </div>

      {/* Asset Table */}
      <div className="overflow-x-auto border border-black/5 rounded-[18px]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5f5f0] text-[#72725e] font-bold uppercase tracking-wider text-[10px] border-b border-black/5">
            <tr>
              <th className="py-3 px-4">Kode & Nama Aset</th>
              <th className="py-3 px-4">Lokasi & Komunitas Masjid</th>
              <th className="py-3 px-4">Kepatuhan Syariah</th>
              <th className="py-3 px-4">Kondisi Fisik</th>
              <th className="py-3 px-4 text-right">Uji / Perbarui Kondisi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filteredAssets.map((asset) => {
              const isBelowThreshold = asset.physicalConditionRating < thresholdPct;
              const barColor =
                asset.physicalConditionRating < thresholdPct
                  ? "bg-amber-600"
                  : asset.physicalConditionRating >= 80
                  ? "bg-emerald-700"
                  : "bg-[#5A5A40]";

              return (
                <tr key={asset.id} className="hover:bg-[#fafaf7] transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-mono text-[11px] font-bold text-[#5A5A40]">{asset.assetCode}</div>
                    <div className="font-semibold text-[#2d2d22] mt-0.5">{asset.name}</div>
                    <div className="text-[11px] text-[#72725e] mt-0.5">
                      {asset.category} · Nilai: Rp {asset.acquisitionValueRp.toLocaleString("id-ID")}
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[#2d2d22]">{asset.location}</div>
                    <div className="text-[11px] text-[#72725e] flex items-center gap-1 mt-0.5">
                      <Building2 className="w-3 h-3 text-[#5A5A40]" />
                      <span>{asset.mosqueCommunity}</span>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1.5 font-semibold text-[#2d2d22]">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>{asset.shariaComplianceStatus}</span>
                    </div>
                    <div className="text-[11px] text-[#72725e] mt-0.5 max-w-xs">{asset.shariaNotes}</div>
                  </td>

                  <td className="py-3.5 px-4 min-w-[160px]">
                    <div className="flex items-center justify-between font-mono tabular-nums mb-1">
                      <span
                        className={`font-bold ${
                          isBelowThreshold ? "text-amber-700" : "text-[#2d2d22]"
                        }`}
                      >
                        {asset.physicalConditionRating}%
                      </span>
                      <span className="text-[11px] font-sans font-semibold text-[#72725e]">
                        {isBelowThreshold ? "Di Bawah Standar" : "Prima"}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#E4E3DA] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${asset.physicalConditionRating}%` }}
                      />
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="range"
                        min={15}
                        max={100}
                        value={asset.physicalConditionRating}
                        onChange={(e) => handleRatingChange(asset, Number(e.target.value))}
                        className="w-24 accent-[#5A5A40] cursor-pointer"
                        aria-label={`Atur rating kondisi ${asset.name}`}
                      />
                      {!isBelowThreshold ? (
                        <button
                          type="button"
                          onClick={() => handleRatingChange(asset, Math.max(30, thresholdPct - 15))}
                          className="px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] cursor-pointer"
                          title="Simulasikan penurunan kondisi di bawah ambang batas"
                        >
                          Simulasi &lt;{thresholdPct}%
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRatingChange(asset, 95)}
                          className="px-2.5 py-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-semibold text-[11px] cursor-pointer"
                        >
                          Pulihkan 95%
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Automated Maintenance Tickets Queue */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h4 className="font-serif font-bold text-base text-[#2d2d22] flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#5A5A40]" />
            <span>Antrean Tiket Pemeliharaan Otomatis (Office Manager)</span>
          </h4>
          <span className="text-xs font-mono tabular-nums text-[#72725e]">
            {openTickets.length} Terbuka · {safeTickets.length - openTickets.length} Selesai
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {safeTickets.map((ticket) => {
            const isResolved = ticket.status === "resolved";
            return (
              <div
                key={ticket.id}
                className={`p-4 rounded-[18px] border flex flex-col justify-between gap-3 ${
                  isResolved
                    ? "bg-[#fafaf7] border-black/5 opacity-80"
                    : "bg-[#f5f2ed]/70 border-[#5A5A40]/25"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#5A5A40]">
                      {ticket.id} · {ticket.assetCode}
                    </span>
                    <span
                      className={`font-semibold text-[11px] flex items-center gap-1 ${
                        isResolved
                          ? "text-emerald-700"
                          : ticket.priority === "Urgent"
                          ? "text-amber-800"
                          : "text-[#5A5A40]"
                      }`}
                    >
                      {isResolved ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Selesai
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5" /> {ticket.priority} ({ticket.conditionRatingAtTrigger}%)
                        </>
                      )}
                    </span>
                  </div>

                  <div className="font-bold text-xs text-[#2d2d22]">{ticket.assetName}</div>
                  <p className="text-[11px] text-[#626252] leading-relaxed">{ticket.issueSummary}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5 text-[11px]">
                  <span className="text-[#72725e] flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {ticket.createdAtDisplay} · {ticket.location}
                  </span>

                  {!isResolved && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {ticket.status === "open" && (
                        <button
                          type="button"
                          onClick={() => onUpdateTicketStatus(ticket.id, "in_progress")}
                          className="px-2.5 py-1 rounded-lg border border-[#5A5A40]/30 bg-white hover:bg-[#f5f2ed] text-[#5A5A40] font-semibold cursor-pointer"
                        >
                          Proses
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onUpdateTicketStatus(ticket.id, "resolved")}
                        className="px-2.5 py-1 rounded-lg bg-[#5A5A40] hover:bg-[#484833] text-white font-semibold cursor-pointer"
                      >
                        Selesaikan (95%)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
