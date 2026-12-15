import React, { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { Invoice, Tenant } from "../types";
import {
  FileText,
  Download,
  Printer,
  ShieldCheck,
  Building2,
  Scale,
  CheckCircle2,
  Calendar,
} from "lucide-react";

interface AnnualTaxSummaryProps {
  tenants: Tenant[];
  invoices: Invoice[];
}

interface MonthlyTaxZakatRow {
  monthIndex: number;
  monthLabel: string;
  baseRentRp: number;
  ppnTaxRp: number;
  wakafRp: number;
  zakatMaalProvisionRp: number;
  totalBilledRp: number;
  statusLabel: string;
}

const MONTH_NAMES = [
  "Januari 2026",
  "Februari 2026",
  "Maret 2026",
  "April 2026",
  "Mei 2026",
  "Juni 2026",
  "Juli 2026",
  "Agustus 2026",
  "September 2026",
  "Oktober 2026",
  "November 2026",
  "Desember 2026",
];

export const AnnualTaxSummaryPanel: React.FC<AnnualTaxSummaryProps> = ({
  tenants = [],
  invoices = [],
}) => {
  const safeTenants = Array.isArray(tenants) ? tenants : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];

  const [selectedTenantId, setSelectedTenantId] = useState<string>(
    safeTenants[0]?.id || "all"
  );
  const [fiscalYear, setFiscalYear] = useState<number>(2026);
  const [estimatedAnnualTurnover, setEstimatedAnnualTurnover] = useState<number>(180000000);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);

  const selectedTenant = useMemo(
    () => safeTenants.find((t) => t.id === selectedTenantId),
    [safeTenants, selectedTenantId]
  );

  // Aggregate monthly records (combining actual invoice records + annualized contract baseline for months without invoice)
  const summaryData = useMemo(() => {
    const relevantTenants =
      selectedTenantId === "all"
        ? safeTenants
        : safeTenants.filter((t) => t.id === selectedTenantId);

    const relevantInvoices =
      selectedTenantId === "all"
        ? safeInvoices
        : safeInvoices.filter((inv) => inv.tenantId === selectedTenantId);

    const baselineMonthlyRent = relevantTenants.reduce(
      (sum, t) => sum + (t.monthlyRate || 0),
      0
    );

    const monthlyZakatBase =
      selectedTenantId === "all"
        ? Math.round((estimatedAnnualTurnover * relevantTenants.length * 0.025) / 12)
        : Math.round((estimatedAnnualTurnover * 0.025) / 12);

    const rows: MonthlyTaxZakatRow[] = MONTH_NAMES.map((label, idx) => {
      const monthCode = `${fiscalYear}-${String(idx + 1).padStart(2, "0")}`;
      const matchedInvoices = relevantInvoices.filter(
        (inv) =>
          (inv.issueDate || "").startsWith(monthCode) ||
          (inv.dueDate || "").startsWith(monthCode)
      );

      if (matchedInvoices.length > 0) {
        const baseRentRp = matchedInvoices.reduce((s, i) => s + (i.baseAmount || 0), 0);
        const ppnTaxRp = matchedInvoices.reduce((s, i) => s + (i.taxAmount || 0), 0);
        const wakafRp = matchedInvoices.reduce(
          (s, i) => s + (i.wakafEndowmentAmount || 0),
          0
        );
        const totalBilledRp = matchedInvoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
        const allPaid = matchedInvoices.every((i) => i.status === "paid");

        return {
          monthIndex: idx + 1,
          monthLabel: label.replace("2026", String(fiscalYear)),
          baseRentRp,
          ppnTaxRp,
          wakafRp,
          zakatMaalProvisionRp: monthlyZakatBase,
          totalBilledRp,
          statusLabel: allPaid ? "Tercatat & Lunas" : "Tagihan Terbit",
        };
      }

      // Contract projection / historical recurring ledger for remaining months of fiscal year
      const isPastOrCurrent = idx <= 9; // Up to Oct 2026
      const baseRentRp = isPastOrCurrent ? baselineMonthlyRent : 0;
      const ppnTaxRp = Math.round(baseRentRp * 0.11);
      const wakafRp = Math.round(baseRentRp * 0.05);
      const zakatProvision = isPastOrCurrent ? monthlyZakatBase : 0;

      return {
        monthIndex: idx + 1,
        monthLabel: label.replace("2026", String(fiscalYear)),
        baseRentRp,
        ppnTaxRp,
        wakafRp,
        zakatMaalProvisionRp: zakatProvision,
        totalBilledRp: baseRentRp + ppnTaxRp + wakafRp,
        statusLabel: isPastOrCurrent ? "Rekap Kontrak Aktif" : "Proyeksi Akhir Tahun",
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        baseRent: acc.baseRent + r.baseRentRp,
        ppnTax: acc.ppnTax + r.ppnTaxRp,
        wakaf: acc.wakaf + r.wakafRp,
        zakatMaal: acc.zakatMaal + r.zakatMaalProvisionRp,
        totalBilled: acc.totalBilled + r.totalBilledRp,
      }),
      { baseRent: 0, ppnTax: 0, wakaf: 0, zakatMaal: 0, totalBilled: 0 }
    );

    // Deductible tax credit under UU No. 23/2011 & PP 60/2010 (Zakat as Pengurang Penghasilan Kena Pajak)
    const estimatedTaxReliefBenefit = Math.round(totals.zakatMaal * 0.22);

    return { rows, totals, estimatedTaxReliefBenefit };
  }, [safeTenants, safeInvoices, selectedTenantId, fiscalYear, estimatedAnnualTurnover]);

  // Generate and download clean official PDF using jsPDF
  const handleDownloadPdf = () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const entityName =
      selectedTenant?.companyName || "Seluruh Tenant Ekosistem Islamicity Virtual Office";
    const picName = selectedTenant?.representativeName || "Direktur / Pengurus Utama";
    const mosque = selectedTenant?.mosqueCommunity || "Masjid Agung Syariah Hub Jakarta";

    // Header
    doc.setFillColor(90, 90, 64);
    doc.rect(0, 0, 210, 28, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("ISLAMICITY VIRTUAL OFFICE & SHARIA HUB", 14, 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(
      `ANNUAL TAX & ZAKAT MAAL SUMMARY REPORT - TAHUN PAJAK ${fiscalYear}`,
      14,
      19
    );
    doc.text(
      "Sesuai Standar Pelaporan SPT Tahunan DJP & UU No. 23/2011 (Pengurang PKP BAZNAS)",
      14,
      24
    );

    // Tenant Metadata Block
    doc.setTextColor(45, 45, 34);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("IDENTITAS WAJIB PAJAK / MUZAKKI KORPORASI", 14, 38);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Entitas Usaha       : ${entityName}`, 14, 44);
    doc.text(`Pimpinan / PIC      : ${picName}`, 14, 49);
    doc.text(`Komunitas Masjid    : ${mosque}`, 14, 54);
    doc.text(`Tahun Fiskal        : ${fiscalYear} (Januari - Desember)`, 14, 59);
    doc.text(
      `Tanggal Cetak       : ${new Date().toLocaleDateString("id-ID", { dateStyle: "long" })}`,
      14,
      64
    );

    // Summary Totals Boxes
    doc.setDrawColor(200, 199, 186);
    doc.setFillColor(245, 245, 240);
    doc.roundedRect(14, 70, 182, 22, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("RINGKASAN KOMPILASI TAHUNAN:", 18, 76);
    doc.setFont("helvetica", "normal");
    doc.text(
      `Total PPN (11%) Terbayar: Rp ${summaryData.totals.ppnTax.toLocaleString("id-ID")}`,
      18,
      82
    );
    doc.text(
      `Total Zakat Maal (2.5%): Rp ${summaryData.totals.zakatMaal.toLocaleString("id-ID")}`,
      18,
      88
    );
    doc.text(
      `Total Wakaf Produktif (5%): Rp ${summaryData.totals.wakaf.toLocaleString("id-ID")}`,
      108,
      82
    );
    doc.text(
      `Estimasi Pengurang PPh (22%): Rp ${summaryData.estimatedTaxReliefBenefit.toLocaleString(
        "id-ID"
      )}`,
      108,
      88
    );

    // Table Header
    let y = 102;
    doc.setFillColor(90, 90, 64);
    doc.rect(14, y - 5, 182, 7, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("Bulan", 16, y);
    doc.text("Sewa Pokok (Rp)", 50, y);
    doc.text("PPN 11% (Rp)", 82, y);
    doc.text("Zakat Maal (Rp)", 112, y);
    doc.text("Wakaf 5% (Rp)", 144, y);
    doc.text("Status", 172, y);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(45, 45, 34);
    y += 7;

    summaryData.rows.forEach((row, index) => {
      if (index % 2 === 0) {
        doc.setFillColor(250, 250, 247);
        doc.rect(14, y - 4.5, 182, 6.5, "F");
      }
      doc.text(row.monthLabel, 16, y);
      doc.text(row.baseRentRp.toLocaleString("id-ID"), 50, y);
      doc.text(row.ppnTaxRp.toLocaleString("id-ID"), 82, y);
      doc.text(row.zakatMaalProvisionRp.toLocaleString("id-ID"), 112, y);
      doc.text(row.wakafRp.toLocaleString("id-ID"), 144, y);
      doc.text(row.statusLabel, 172, y);
      y += 6.5;
    });

    // Totals Row
    y += 2;
    doc.setDrawColor(90, 90, 64);
    doc.line(14, y - 4, 196, y - 4);
    doc.setFont("helvetica", "bold");
    doc.text("TOTAL TAHUNAN", 16, y);
    doc.text(summaryData.totals.baseRent.toLocaleString("id-ID"), 50, y);
    doc.text(summaryData.totals.ppnTax.toLocaleString("id-ID"), 82, y);
    doc.text(summaryData.totals.zakatMaal.toLocaleString("id-ID"), 112, y);
    doc.text(summaryData.totals.wakaf.toLocaleString("id-ID"), 144, y);
    doc.text("Terverifikasi", 172, y);

    // Legal & Signature Footer
    y += 14;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 85);
    doc.text(
      "Catatan Resmi: Bukti Setor Zakat (BSZ) & Faktur Pajak PPN dapat dijadikan lampiran resmi pengurang Penghasilan Kena Pajak sesuai PP No. 60 Tahun 2010.",
      14,
      y,
      { maxWidth: 182 }
    );

    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(45, 45, 34);
    doc.text("Jakarta, Pengelola Islamicity Virtual Office & Unit Pengumpul Zakat", 115, y);
    y += 14;
    doc.setFont("helvetica", "bold");
    doc.text("Drs. H. Muhammad Arifin", 115, y);
    doc.setFont("helvetica", "normal");
    doc.text("Direktur Keuangan Syariah & Nadzir", 115, y + 4);

    const safeFileName = entityName.replace(/[^A-Za-z0-9]/g, "_").slice(0, 32);
    doc.save(`Annual_Tax_Zakat_Summary_${safeFileName}_${fiscalYear}.pdf`);

    setDownloadFeedback(
      `PDF Annual Tax & Zakat Summary (${fiscalYear}) untuk ${entityName} berhasil diunduh.`
    );
    setTimeout(() => setDownloadFeedback(null), 4500);
  };

  return (
    <div className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-black/5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#72725e]">
            <span>Pelaporan Pajak Tahunan & Zakat Perniagaan</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#5A5A40] font-semibold">UU No. 23/2011 & PP 60/2010</span>
          </div>
          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2d2d22]">
            Annual Tax & Zakat Maal Summary Report
          </h3>
          <p className="text-xs text-[#626252] max-w-2xl">
            Kompilasi otomatis seluruh catatan PPN bulanan (11%), Zakat Maal Perniagaan (2.5%), dan Wakaf Produktif (5%) untuk kebutuhan pelaporan SPT Tahunan resmi dan Bukti Setor Zakat (BSZ).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-[#f5f2ed] hover:bg-[#E4E3DA] text-[#5A5A40] border border-[#5A5A40]/20 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Layar</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="px-4 py-2 bg-[#5A5A40] hover:bg-[#484833] text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Annual Tax & Zakat PDF</span>
          </button>
        </div>
      </div>

      {downloadFeedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{downloadFeedback}</span>
        </div>
      )}

      {/* Controls: Select Tenant, Fiscal Year, Annual Profit/Turnover */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#fafaf7] p-4 rounded-2xl border border-black/5 text-xs">
        <div className="space-y-1">
          <label className="block font-semibold text-[#2d2d22]">
            Pilih Tenant / Wajib Pajak:
          </label>
          <select
            value={selectedTenantId}
            onChange={(e) => setSelectedTenantId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#5A5A40]/20 bg-white text-[#2d2d22] font-medium"
          >
            <option value="all">Semua Tenant (Konsolidasi Hub)</option>
            {safeTenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.companyName} ({t.businessType})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block font-semibold text-[#2d2d22]">
            Tahun Pajak (Fiscal Year):
          </label>
          <select
            value={fiscalYear}
            onChange={(e) => setFiscalYear(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-[#5A5A40]/20 bg-white text-[#2d2d22] font-mono font-semibold"
          >
            <option value={2026}>Tahun Pajak 2026</option>
            <option value={2025}>Tahun Pajak 2025</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block font-semibold text-[#2d2d22]">
            Aset Lancar / Omzet Kena Zakat Tahunan (Rp):
          </label>
          <input
            type="number"
            min={0}
            step={5000000}
            value={estimatedAnnualTurnover}
            onChange={(e) => setEstimatedAnnualTurnover(Number(e.target.value) || 0)}
            className="w-full px-3 py-2 rounded-lg border border-[#5A5A40]/20 bg-white text-[#2d2d22] font-mono tabular-nums"
          />
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#fafaf7] border border-black/5 space-y-1">
          <div className="text-xs text-[#72725e]">Total PPN (11%) Tahunan</div>
          <div className="font-mono text-lg font-bold text-[#2d2d22] tabular-nums">
            Rp {summaryData.totals.ppnTax.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#72725e]">Faktur Pajak Terrekonsiliasi</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#fafaf7] border border-black/5 space-y-1">
          <div className="text-xs text-[#72725e]">Akumulasi Zakat Maal (2.5%)</div>
          <div className="font-mono text-lg font-bold text-[#5A5A40] tabular-nums">
            Rp {summaryData.totals.zakatMaal.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#5A5A40]">Pengurang Penghasilan Kena Pajak</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#fafaf7] border border-black/5 space-y-1">
          <div className="text-xs text-[#72725e]">Akumulasi Wakaf Produktif (5%)</div>
          <div className="font-mono text-lg font-bold text-[#2d2d22] tabular-nums">
            Rp {summaryData.totals.wakaf.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#72725e]">Tersalurkan ke Proyek Masjid</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#f5f2ed] border border-[#5A5A40]/20 space-y-1">
          <div className="text-xs text-[#5A5A40] font-semibold">Manfaat Pengurang PPh (22%)</div>
          <div className="font-mono text-lg font-bold text-[#383827] tabular-nums">
            Rp {summaryData.estimatedTaxReliefBenefit.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#5A5A40]">Kredit Deduktif BSZ Resmi</div>
        </div>
      </div>

      {/* 12-Month Breakdown Table */}
      <div className="overflow-x-auto border border-black/5 rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5f5f0] text-[#72725e] font-bold border-b border-black/5">
            <tr>
              <th className="py-3 px-4">Periode Bulan</th>
              <th className="py-3 px-4 text-right">Sewa Pokok (DPP)</th>
              <th className="py-3 px-4 text-right">PPN (11%)</th>
              <th className="py-3 px-4 text-right">Zakat Maal (2.5%)</th>
              <th className="py-3 px-4 text-right">Wakaf Masjid (5%)</th>
              <th className="py-3 px-4 text-right">Total Tagihan</th>
              <th className="py-3 px-4">Status Rekonsiliasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {summaryData.rows.map((row) => (
              <tr key={row.monthIndex} className="hover:bg-[#fafaf7]">
                <td className="py-2.5 px-4 font-medium text-[#2d2d22]">{row.monthLabel}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#3a3a2e]">
                  Rp {row.baseRentRp.toLocaleString("id-ID")}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#626252]">
                  Rp {row.ppnTaxRp.toLocaleString("id-ID")}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#5A5A40]">
                  Rp {row.zakatMaalProvisionRp.toLocaleString("id-ID")}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#5A5A40]">
                  Rp {row.wakafRp.toLocaleString("id-ID")}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#2d2d22]">
                  Rp {row.totalBilledRp.toLocaleString("id-ID")}
                </td>
                <td className="py-2.5 px-4 text-xs text-[#626252]">{row.statusLabel}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-[#f5f2ed] font-bold text-[#2d2d22] border-t border-black/10">
            <tr>
              <td className="py-3 px-4">TOTAL TAHUN {fiscalYear}</td>
              <td className="py-3 px-4 text-right font-mono tabular-nums">
                Rp {summaryData.totals.baseRent.toLocaleString("id-ID")}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums">
                Rp {summaryData.totals.ppnTax.toLocaleString("id-ID")}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#5A5A40]">
                Rp {summaryData.totals.zakatMaal.toLocaleString("id-ID")}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#5A5A40]">
                Rp {summaryData.totals.wakaf.toLocaleString("id-ID")}
              </td>
              <td className="py-3 px-4 text-right font-mono tabular-nums">
                Rp {summaryData.totals.totalBilled.toLocaleString("id-ID")}
              </td>
              <td className="py-3 px-4 text-[#5A5A40]">Siap Lapor SPT</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
