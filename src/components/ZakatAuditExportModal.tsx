import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import { Tenant } from "../types";
import { MOSQUE_COMMUNITIES_LIST } from "../data/mockData";
import {
  FileSpreadsheet,
  FileText,
  Download,
  CheckCircle2,
  ShieldCheck,
  X,
  Building2,
  Landmark,
  Layers,
  Scale,
} from "lucide-react";

interface ChannelSummary {
  id: string;
  name: string;
  category: string;
  accountNumber: string;
  bankName: string;
  transparencyScore: string;
  taxDeductible: boolean;
  asnafFocus: string[];
}

interface AsnafItem {
  asnaf: string;
  allocationPercentage: number;
  programSuggestion: string;
  impactRationale: string;
}

interface ReceiptItem {
  id: string;
  receiptNumber: string;
  tenantName: string;
  paidAmount: number;
  paymentDate: string;
  asnafFocus: string;
  verificationCode: string;
  distributionChannel: {
    name: string;
    accountNumber: string;
  };
}

interface EcosystemTenantZakatRow {
  tenant: Tenant;
  estGross: number;
  estDeduct: number;
  estNet: number;
  reachesNisab: boolean;
  annualZakat: number;
  monthlyZakat: number;
}

interface ZakatAuditExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialScope?: "entity" | "ecosystem";
  entityName: string;
  representativeName: string;
  businessSector: string;
  registeredAddress: string;
  calendarType: "hijriyah" | "masehi";
  hasReachedHaul: boolean;
  goldPricePerGram: number;
  nisabThreshold: number;
  financials: {
    cashAndEquivalents: number;
    accountsReceivable: number;
    inventoryValue: number;
    shortTermInvestments: number;
    totalGrossLiquidAssets: number;
    shortTermPayables: number;
    operationalExpensesDue: number;
    shortTermFinancingDue: number;
    totalDeductibleLiabilities: number;
    netZakatBaseAsset: number;
  };
  annualZakatAmount: number;
  monthlyZakatInstallment: number;
  isZakatObligatory: boolean;
  paymentFrequency: "lump_sum" | "monthly_installment";
  channel: ChannelSummary;
  selectedAsnafFocus: string;
  asnafRecommendations?: AsnafItem[];
  bszVerificationCode?: string;
  shariaEndorsementText?: string;
  ecosystemSummary: EcosystemTenantZakatRow[];
  totalEcosystemZakatPotential: number;
  totalWakafContributed: number;
  savedReceipts: ReceiptItem[];
  terbilangFn: (angka: number) => string;
}

const formatRp = (val: number) => `Rp ${Math.round(val).toLocaleString("id-ID")}`;

export const ZakatAuditExportModal: React.FC<ZakatAuditExportModalProps> = ({
  isOpen,
  onClose,
  initialScope = "entity",
  entityName,
  representativeName,
  businessSector,
  registeredAddress,
  calendarType,
  hasReachedHaul,
  goldPricePerGram,
  nisabThreshold,
  financials,
  annualZakatAmount,
  monthlyZakatInstallment,
  isZakatObligatory,
  paymentFrequency,
  channel,
  selectedAsnafFocus,
  asnafRecommendations,
  bszVerificationCode,
  shariaEndorsementText,
  ecosystemSummary,
  totalEcosystemZakatPotential,
  totalWakafContributed,
  savedReceipts,
  terbilangFn,
}) => {
  const [auditScope, setAuditScope] = useState<"entity" | "ecosystem">(initialScope);
  const [fiscalPeriod, setFiscalPeriod] = useState<string>(
    `Tahun Buku ${new Date().getFullYear()} / 1447-1448 H`
  );
  const [auditorName, setAuditorName] = useState<string>(
    "Ustadz Ahmad Fauzan, Lc., M.E.Sy. (DPS & Amil Audit)"
  );
  const [auditDocNumber, setAuditDocNumber] = useState<string>(
    `AUD-ZISWAF/IVO/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(
      2,
      "0"
    )}/042`
  );
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  // Sync scope if modal opens with explicit initialScope
  React.useEffect(() => {
    if (isOpen) {
      setAuditScope(initialScope);
      setExportStatus(null);
    }
  }, [isOpen, initialScope]);

  const effectiveBaseZakat =
    auditScope === "ecosystem" ? totalEcosystemZakatPotential : annualZakatAmount;

  // Transparent 8 Asnaf distribution breakdown (PSAK 109 & BAZNAS standard)
  const asnafMatrix = useMemo(() => {
    const sourceRows: AsnafItem[] =
      asnafRecommendations && asnafRecommendations.length > 0
        ? asnafRecommendations
        : [
            {
              asnaf: "Fakir & Miskin Sekitar Kawasan",
              allocationPercentage: 45,
              programSuggestion:
                "Bantuan pangan bergizi, klinik dhuafa, & modal bergulir qardhul hasan UMKM mikro.",
              impactRationale:
                "Pengentasan kemiskinan ekstrem dan pemberdayaan ekonomi produktif mustahiq.",
            },
            {
              asnaf: "Fisabilillah & Santripreneur",
              allocationPercentage: 25,
              programSuggestion:
                "Beasiswa inkubasi bisnis syariah, pelatihan digital UMKM, & operasional dakwah masjid.",
              impactRationale:
                "Mencetak pelaku usaha muda berintegritas di ekosistem masjid.",
            },
            {
              asnaf: "Gharimin & Pelepasan Jerat Riba",
              allocationPercentage: 15,
              programSuggestion:
                "Advokasi dan pelunasan utang darurat/rentenir bagi pedagang kecil prasejahtera.",
              impactRationale:
                "Memulihkan ketahanan nafkah keluarga rentan agar terbebas dari bunga riba.",
            },
            {
              asnaf: "Amil Zakat Operasional (Maks. 12.5% PSAK 109)",
              allocationPercentage: 10,
              programSuggestion:
                "Audit syariah, sistem transparansi digital, verifikasi mustahiq, & pelaporan BAZNAS.",
              impactRationale:
                "Menjamin tata kelola amanah, akuntabel, dan opini audit Wajar Tanpa Pengecualian.",
            },
            {
              asnaf: "Mualaf & Ibnu Sabil",
              allocationPercentage: 5,
              programSuggestion:
                "Pendampingan usaha mualaf dan bantuan darurat musafir yang kehabisan bekal.",
              impactRationale:
                "Memperkuat solidaritas ukhuwah dan jaring pengaman sosial.",
            },
          ];

    return sourceRows.map((row) => ({
      ...row,
      allocatedAmount: Math.round((effectiveBaseZakat * row.allocationPercentage) / 100),
    }));
  }, [asnafRecommendations, effectiveBaseZakat]);

  const ecosystemTotals = useMemo(() => {
    const totalNet = ecosystemSummary.reduce((s, r) => s + r.estNet, 0);
    const totalAnnual = ecosystemSummary.reduce((s, r) => s + r.annualZakat, 0);
    const totalMonthly = ecosystemSummary.reduce((s, r) => s + r.monthlyZakat, 0);
    const totalWakaf = ecosystemSummary.reduce(
      (s, r) => s + (r.tenant.wakafEndowmentContributed || 0),
      0
    );
    const muzakkiCount = ecosystemSummary.filter((r) => r.reachesNisab).length;
    return {
      totalNet,
      totalAnnual,
      totalMonthly,
      totalWakaf: Math.max(totalWakaf, totalWakafContributed),
      muzakkiCount,
    };
  }, [ecosystemSummary, totalWakafContributed]);

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const todayStr = new Date().toLocaleDateString("id-ID", { dateStyle: "long" });
    const paidNow =
      paymentFrequency === "lump_sum" ? annualZakatAmount : monthlyZakatInstallment;

    // Sheet 1: Ringkasan Audit & Hisab BAZNAS
    const sheet1Rows: Array<Array<string | number>> = [
      ["LAPORAN AUDIT PERHITUNGAN ZAKAT MAAL & DISTRIBUSI TRANSPARAN"],
      ["STANDAR KEPATUHAN: PSAK 109 (ZIS), PSAK 112 (WAKAF BWI), UU NO. 23/2011, PERBAZNAS NO. 1/2024"],
      [],
      ["METADATA DOKUMEN AUDIT", "NILAI / KETERANGAN"],
      ["Nomor Dokumen Audit", auditDocNumber],
      ["Tanggal Penerbitan Laporan", todayStr],
      ["Periode Tahun Buku", fiscalPeriod],
      ["Ruang Lingkup Audit", auditScope === "ecosystem" ? `Konsolidasi Ekosistem (${ecosystemSummary.length} Tenant)` : `Entitas Tunggal (${entityName})`],
      ["Auditor Syariah / Penyusun", auditorName],
      ["Kode Referensi BSZ", bszVerificationCode || "BSZ-IVO-2026-VERIFIED"],
      [],
      ["IDENTITAS MUZAKKI / ENTITAS UTAMA", ""],
      ["Nama Entitas / Perusahaan", entityName],
      ["Penanggung Jawab (PIC)", representativeName],
      ["Sektor Usaha", businessSector],
      ["Alamat Terdaftar", registeredAddress],
      ["Standar Tarif & Tahun Buku", calendarType === "hijriyah" ? "Hijriyah 354 Hari (2.50%)" : "Masehi 365 Hari (2.577%)"],
      ["Pemenuhan Haul (1 Tahun)", hasReachedHaul ? "Ya (Memenuhi Syarat Haul)" : "Belum 1 Tahun"],
      ["Harga Emas Acuan / Gram (Rp)", goldPricePerGram],
      ["Batas Nisab 85 Gram Emas (Rp)", nisabThreshold],
      [],
      ["KOMPONEN NERACA HISAB TIJARAH", "JUMLAH (RP)", "KETERANGAN AUDIT"],
      ["Kas & Rekening Giro Bisnis", financials.cashAndEquivalents, "Aktiva Lancar - Likuid"],
      ["Piutang Lancar Tertagih", financials.accountsReceivable, "Aktiva Lancar - Non Macet"],
      ["Persediaan Stok Dagang / Bahan", financials.inventoryValue, "Aktiva Lancar - Nilai Pasar"],
      ["Investasi Lancar / Sukuk / Deposito", financials.shortTermInvestments, "Aktiva Lancar Syariah"],
      ["TOTAL AKTIVA LANCAR (A)", financials.totalGrossLiquidAssets, "Penjumlahan Harta Kena Hisab"],
      ["Hutang Supplier / Vendor (< 1 Thn)", -financials.shortTermPayables, "Pengurang Kewajiban Jatuh Tempo"],
      ["Gaji & Sewa Kantor Tertunggak", -financials.operationalExpensesDue, "Pengurang Beban Operasional"],
      ["Pokok Cicilan Usaha Jatuh Tempo", -financials.shortTermFinancingDue, "Pengurang Pembiayaan Tahun Berjalan"],
      ["TOTAL KEWAJIBAN PENGURANG (B)", -financials.totalDeductibleLiabilities, "Total Kewajiban Lancar"],
      ["HARTA BERSIH KENA ZAKAT (A - B)", financials.netZakatBaseAsset, isZakatObligatory ? "Melampaui Nisab 85g Emas" : "Di Bawah Nisab"],
      ["STATUS MUZAKKI", isZakatObligatory ? "WAJIB ZAKAT (MUZAKKI SAH)" : "BELUM WAJIB ZAKAT", shariaEndorsementText || "Sesuai Fatwa DSN-MUI"],
      ["KEWAJIBAN ZAKAT TAHUNAN", annualZakatAmount, terbilangFn(annualZakatAmount)],
      ["ANGSURAN ZAKAT BULANAN (1/12)", monthlyZakatInstallment, "Proyeksi Setoran Berkala"],
      ["NOMINAL DISETORKAN SAAT INI", paidNow, paymentFrequency === "lump_sum" ? "Pelunasan Tahunan" : "Cicilan Bulan Berjalan"],
    ];

    const ws1 = XLSX.utils.aoa_to_sheet(sheet1Rows);
    ws1["!cols"] = [{ wch: 38 }, { wch: 28 }, { wch: 46 }];
    XLSX.utils.book_append_sheet(wb, ws1, "Ringkasan Audit BAZNAS");

    // Sheet 2: Distribusi Transparan 8 Asnaf & Wakaf BWI
    const sheet2Rows: Array<Array<string | number>> = [
      ["LAPORAN DISTRIBUSI TRANSPARAN ZAKAT (BAZNAS) & WAKAF PRODUKTIF (BWI)"],
      ["Periode", fiscalPeriod, "Nomor Dokumen", auditDocNumber],
      [],
      ["SALURAN PENYALUR RESMI", channel.name],
      ["Kategori Lembaga", channel.category],
      ["Nomor Rekening Penyaluran", channel.accountNumber],
      ["Akreditasi & Audit", channel.transparencyScore],
      ["Status Pengurang Pajak (PPh)", channel.taxDeductible ? "Memenuhi UU No. 23/2011 Pasal 22 (Tax Deductible)" : "Non-Deductible"],
      ["Fokus Prioritas Asnaf", selectedAsnafFocus],
      ["Basis Dana Zakat Didistribusikan (Rp)", effectiveBaseZakat],
      [],
      ["NO", "KATEGORI ASNAF (PSAK 109)", "PORSI (%)", "NOMINAL PENYALURAN (RP)", "PROGRAM PENYALURAN", "INDIKATOR DAMPAK"],
      ...asnafMatrix.map((row, idx) => [
        idx + 1,
        row.asnaf,
        row.allocationPercentage,
        row.allocatedAmount,
        row.programSuggestion,
        row.impactRationale,
      ]),
      [
        "",
        "TOTAL DISTRIBUSI ZAKAT",
        asnafMatrix.reduce((s, r) => s + r.allocationPercentage, 0),
        asnafMatrix.reduce((s, r) => s + r.allocatedAmount, 0),
        "100% Terdistribusi Transparan",
        "Zero Unallocated Balance",
      ],
      [],
      ["REKONSILIASI WAKAF PRODUKTIF (STANDAR BWI / PSAK 112)", "", "", "", "", ""],
      ["Akumulasi Wakaf Produktif Tenant Ekosistem (Rp)", ecosystemTotals.totalWakaf, "", "", "Tercatat pada Modul Billing & Wakaf Masjid", "Audit Akuntansi Wakaf PSAK 112"],
    ];

    const ws2 = XLSX.utils.aoa_to_sheet(sheet2Rows);
    ws2["!cols"] = [
      { wch: 6 },
      { wch: 34 },
      { wch: 12 },
      { wch: 24 },
      { wch: 48 },
      { wch: 44 },
    ];
    XLSX.utils.book_append_sheet(wb, ws2, "Distribusi Transparan BWI");

    // Sheet 3: Buku Besar Multi-Tenant
    const sheet3Rows: Array<Array<string | number>> = [
      ["BUKU BESAR KONSOLIDASI ZAKAT MAAL & WAKAF MULTI-TENANT"],
      ["Periode", fiscalPeriod, "Acuan Nisab 85g Emas", nisabThreshold],
      [],
      [
        "ID TENANT",
        "NAMA PERUSAHAAN",
        "BADAN USAHA",
        "AFILIASI MASJID / KOMUNITAS",
        "PAKET LAYANAN",
        "ESTIMASI ASET BERSIH (RP)",
        "BATAS NISAB (RP)",
        "STATUS MUZAKKI",
        "POTENSI ZAKAT / TAHUN (RP)",
        "ZAKAT / BULAN (RP)",
        "KONTRIBUSI WAKAF (RP)",
      ],
      ...ecosystemSummary.map((item) => [
        item.tenant.id,
        item.tenant.companyName,
        item.tenant.businessType,
        item.tenant.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0],
        item.tenant.packageType,
        item.estNet,
        nisabThreshold,
        item.reachesNisab ? "Muzakki Sah (Wajib Zakat)" : "Belum Nisab",
        item.annualZakat,
        item.monthlyZakat,
        item.tenant.wakafEndowmentContributed || 0,
      ]),
      [
        "TOTAL",
        `${ecosystemSummary.length} Entitas Terdaftar`,
        "",
        "",
        `${ecosystemTotals.muzakkiCount} Muzakki Sah`,
        ecosystemTotals.totalNet,
        nisabThreshold,
        "",
        ecosystemTotals.totalAnnual,
        ecosystemTotals.totalMonthly,
        ecosystemTotals.totalWakaf,
      ],
    ];

    const ws3 = XLSX.utils.aoa_to_sheet(sheet3Rows);
    ws3["!cols"] = [
      { wch: 12 },
      { wch: 28 },
      { wch: 18 },
      { wch: 30 },
      { wch: 24 },
      { wch: 24 },
      { wch: 20 },
      { wch: 24 },
      { wch: 24 },
      { wch: 20 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, ws3, "Buku Besar Multi-Tenant");

    // Sheet 4: Riwayat BSZ
    const effectiveReceipts: Array<Array<string | number>> =
      savedReceipts.length > 0
        ? savedReceipts.map((r) => [
            r.receiptNumber,
            r.paymentDate,
            r.tenantName,
            r.paidAmount,
            r.distributionChannel.name,
            r.distributionChannel.accountNumber,
            r.asnafFocus,
            r.verificationCode,
            "Terverifikasi BSZ",
          ])
        : [
            [
              bszVerificationCode || "DRAFT-BSZ-2026",
              todayStr,
              entityName,
              paidNow,
              channel.name,
              channel.accountNumber,
              selectedAsnafFocus,
              auditDocNumber,
              "Draft Hisab Aktif (Siap Setor)",
            ],
          ];

    const sheet4Rows: Array<Array<string | number>> = [
      ["REGISTER BUKTI SETOR ZAKAT (BSZ) RESMI"],
      [
        "NO. KUITANSI BSZ",
        "TANGGAL",
        "MUZAKKI / ENTITAS",
        "NOMINAL SETORAN (RP)",
        "LEMBAGA PENYALUR",
        "NO. REKENING",
        "FOKUS ASNAF",
        "KODE VERIFIKASI",
        "STATUS AUDIT",
      ],
      ...effectiveReceipts,
    ];

    const ws4 = XLSX.utils.aoa_to_sheet(sheet4Rows);
    ws4["!cols"] = [
      { wch: 24 },
      { wch: 18 },
      { wch: 28 },
      { wch: 20 },
      { wch: 34 },
      { wch: 22 },
      { wch: 36 },
      { wch: 22 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, ws4, "Riwayat Setor BSZ");

    const safeSlug = (auditScope === "ecosystem" ? "Konsolidasi-Ekosistem" : entityName)
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const fileName = `Laporan-Audit-Zakat-BAZNAS-BWI-${safeSlug}-${new Date().getFullYear()}.xlsx`;
    XLSX.writeFile(wb, fileName);

    setExportStatus(`File Excel resmi "${fileName}" (4 worksheet standar BAZNAS/BWI) berhasil diunduh.`);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = 210;
    const margin = 14;
    const contentWidth = pageWidth - margin * 2;
    let y = 14;

    const ensureSpace = (needed: number) => {
      if (y + needed > 276) {
        doc.addPage();
        y = 16;
      }
    };

    const drawSectionHeader = (title: string) => {
      ensureSpace(14);
      doc.setFillColor(245, 242, 237);
      doc.rect(margin, y, contentWidth, 7.5, "F");
      doc.setDrawColor(90, 90, 64);
      doc.line(margin, y, margin + contentWidth, y);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(45, 45, 34);
      doc.text(title, margin + 2.5, y + 5.2);
      y += 10.5;
    };

    // Top Official Banner
    doc.setFillColor(45, 45, 34);
    doc.rect(margin, y, contentWidth, 26, "F");
    doc.setTextColor(228, 227, 218);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(
      "ISLAMICITY VIRTUAL OFFICE & SHARIA CO-WORKING HUB · BAITUL MAAL MASJID AGUNG",
      margin + 4,
      y + 6.5
    );
    doc.setTextColor(255, 255, 255);
    doc.setFont("times", "bold");
    doc.setFontSize(13.5);
    doc.text(
      "LAPORAN AUDIT ZAKAT MAAL & DISTRIBUSI TRANSPARAN",
      margin + 4,
      y + 14
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(215, 214, 200);
    doc.text(
      "Standar Audit Syariah BAZNAS RI (Perbaznas No. 1/2024) · PSAK 109 (ZIS) · PSAK 112 (Wakaf BWI) · UU No. 23/2011",
      margin + 4,
      y + 20.5
    );
    y += 30;

    // Document Metadata Grid
    doc.setDrawColor(210, 208, 198);
    doc.setFillColor(250, 250, 247);
    doc.rect(margin, y, contentWidth, 24, "FD");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(98, 98, 82);

    const todayStr = new Date().toLocaleDateString("id-ID", { dateStyle: "long" });
    doc.text("Nomor Dokumen Audit:", margin + 3, y + 5.5);
    doc.text("Periode Tahun Buku:", margin + 3, y + 11.5);
    doc.text("Ruang Lingkup:", margin + 3, y + 17.5);

    doc.text("Tanggal Terbit:", margin + 96, y + 5.5);
    doc.text("Auditor / DPS:", margin + 96, y + 11.5);
    doc.text("Ref. BSZ:", margin + 96, y + 17.5);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(45, 45, 34);
    doc.text(auditDocNumber, margin + 37, y + 5.5);
    doc.text(fiscalPeriod, margin + 37, y + 11.5);
    doc.text(
      auditScope === "ecosystem"
        ? `Konsolidasi Ekosistem (${ecosystemSummary.length} Tenant)`
        : entityName,
      margin + 37,
      y + 17.5
    );

    doc.text(todayStr, margin + 123, y + 5.5);
    doc.text(auditorName.slice(0, 36), margin + 123, y + 11.5);
    doc.text(bszVerificationCode || "BSZ-IVO-2026-SYR", margin + 123, y + 17.5);
    y += 29;

    // Section 1: Ringkasan Hisab Zakat Maal Perniagaan
    drawSectionHeader("I. RINGKASAN PERHITUNGAN HISAB ZAKAT MAAL PERNIAGAAN (TIJARAH)");

    const calcRows: Array<[string, string, boolean?]> = [
      ["Kas & Rekening Giro Bisnis", formatRp(financials.cashAndEquivalents)],
      ["Piutang Lancar Tertagih", formatRp(financials.accountsReceivable)],
      ["Persediaan Stok Dagang / Bahan Baku", formatRp(financials.inventoryValue)],
      ["Investasi Lancar / Sukuk / Deposito Syariah", formatRp(financials.shortTermInvestments)],
      ["Total Aktiva Lancar Usaha (A)", formatRp(financials.totalGrossLiquidAssets), true],
      ["Dikurangi: Kewajiban Lancar Jatuh Tempo (B)", `- ${formatRp(financials.totalDeductibleLiabilities)}`],
      ["Harta Bersih Kena Zakat (A - B)", formatRp(financials.netZakatBaseAsset), true],
      [
        `Standar Nisab 85 Gram Emas (@ ${formatRp(goldPricePerGram)}/g)`,
        formatRp(nisabThreshold),
      ],
      [
        `Tarif Zakat (${calendarType === "hijriyah" ? "2.50% Hijriyah" : "2.577% Masehi"}) · Haul: ${
          hasReachedHaul ? "Terpenuhi" : "Belum 1 Tahun"
        }`,
        isZakatObligatory ? "Muzakki Sah (Wajib Zakat)" : "Belum Capai Nisab",
      ],
      ["Kewajiban Zakat Maal Tahunan (Entitas Terpilih)", formatRp(annualZakatAmount), true],
      ["Proyeksi Angsuran Bulanan (1/12)", formatRp(monthlyZakatInstallment)],
    ];

    calcRows.forEach(([label, val, highlight], idx) => {
      ensureSpace(7);
      if (highlight) {
        doc.setFillColor(245, 242, 237);
        doc.rect(margin, y, contentWidth, 6.5, "F");
        doc.setFont("helvetica", "bold");
      } else {
        if (idx % 2 === 1) {
          doc.setFillColor(251, 251, 249);
          doc.rect(margin, y, contentWidth, 6.5, "F");
        }
        doc.setFont("helvetica", "normal");
      }
      doc.setDrawColor(230, 228, 220);
      doc.line(margin, y + 6.5, margin + contentWidth, y + 6.5);
      doc.setFontSize(8.2);
      doc.setTextColor(45, 45, 34);
      doc.text(label, margin + 2.5, y + 4.5);
      doc.text(val, margin + contentWidth - 2.5, y + 4.5, { align: "right" });
      y += 6.5;
    });

    ensureSpace(10);
    doc.setFont("times", "italic");
    doc.setFontSize(8.2);
    doc.setTextColor(90, 90, 64);
    doc.text(
      `Terbilang: "${terbilangFn(effectiveBaseZakat)}" (${
        auditScope === "ecosystem" ? "Konsolidasi Ekosistem" : "Entitas Terpilih"
      })`,
      margin + 2,
      y + 5
    );
    y += 9;

    // Section 2: Transparansi Distribusi 8 Asnaf & Wakaf BWI
    drawSectionHeader("II. TRANSPARANSI DISTRIBUSI 8 ASNAF (BAZNAS) & WAKAF PRODUKTIF (BWI)");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 48);
    doc.text(
      `Lembaga Penyalur: ${channel.name} · Rek: ${channel.accountNumber} · ${channel.transparencyScore}`,
      margin + 2,
      y + 3
    );
    y += 7;

    // Table Header Asnaf
    ensureSpace(10);
    doc.setFillColor(90, 90, 64);
    doc.rect(margin, y, contentWidth, 7, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("KATEGORI ASNAF (PSAK 109)", margin + 2.5, y + 4.8);
    doc.text("PORSI", margin + 62, y + 4.8, { align: "right" });
    doc.text("NOMINAL (RP)", margin + 96, y + 4.8, { align: "right" });
    doc.text("PROGRAM & DAMPAK PEMBERDAYAAN", margin + 101, y + 4.8);
    y += 7;

    asnafMatrix.forEach((row, idx) => {
      const programLines = doc.splitTextToSize(row.programSuggestion, 78);
      const rowH = Math.max(7, programLines.length * 3.8 + 3);
      ensureSpace(rowH + 2);

      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 247);
        doc.rect(margin, y, contentWidth, rowH, "F");
      }
      doc.setDrawColor(230, 228, 220);
      doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

      doc.setTextColor(45, 45, 34);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.6);
      const asnafLines = doc.splitTextToSize(row.asnaf, 48);
      doc.text(asnafLines, margin + 2.5, y + 4.5);

      doc.setFont("helvetica", "normal");
      doc.text(`${row.allocationPercentage}%`, margin + 62, y + 4.5, { align: "right" });
      doc.setFont("helvetica", "bold");
      doc.text(formatRp(row.allocatedAmount), margin + 96, y + 4.5, { align: "right" });

      doc.setFont("helvetica", "normal");
      doc.setTextColor(80, 80, 66);
      doc.text(programLines, margin + 101, y + 4.2);

      y += rowH;
    });

    // Total Asnaf & BWI Wakaf line
    ensureSpace(14);
    doc.setFillColor(245, 242, 237);
    doc.rect(margin, y, contentWidth, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(45, 45, 34);
    doc.text("TOTAL PENYALURAN ZAKAT TRANSPARAN (100%)", margin + 2.5, y + 4.8);
    doc.text(formatRp(effectiveBaseZakat), margin + 96, y + 4.8, { align: "right" });
    doc.text("Rekonsiliasi Wakaf BWI (PSAK 112): " + formatRp(ecosystemTotals.totalWakaf), margin + 101, y + 4.8);
    y += 11;

    // Section 3: Rekapitulasi Buku Besar Multi-Tenant
    drawSectionHeader("III. REKAPITULASI BUKU BESAR TENANT EKOSISTEM & WAKAF PRODUKTIF");

    ensureSpace(10);
    doc.setFillColor(90, 90, 64);
    doc.rect(margin, y, contentWidth, 6.8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.text("ENTITAS TENANT", margin + 2.5, y + 4.6);
    doc.text("MASJID / KOMUNITAS", margin + 56, y + 4.6);
    doc.text("ASET BERSIH", margin + 118, y + 4.6, { align: "right" });
    doc.text("ZAKAT / THN", margin + 150, y + 4.6, { align: "right" });
    doc.text("WAKAF BWI", margin + contentWidth - 2.5, y + 4.6, { align: "right" });
    y += 6.8;

    ecosystemSummary.forEach((item, idx) => {
      ensureSpace(7);
      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 247);
        doc.rect(margin, y, contentWidth, 6.2, "F");
      }
      doc.setDrawColor(232, 230, 222);
      doc.line(margin, y + 6.2, margin + contentWidth, y + 6.2);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.2);
      doc.setTextColor(45, 45, 34);
      doc.text(item.tenant.companyName.slice(0, 28), margin + 2.5, y + 4.3);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(90, 90, 74);
      doc.text(
        (item.tenant.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0]).slice(0, 26),
        margin + 56,
        y + 4.3
      );
      doc.text(formatRp(item.estNet), margin + 118, y + 4.3, { align: "right" });
      doc.setFont("helvetica", "bold");
      doc.setTextColor(90, 90, 64);
      doc.text(formatRp(item.annualZakat), margin + 150, y + 4.3, { align: "right" });
      doc.setFont("helvetica", "normal");
      doc.text(
        formatRp(item.tenant.wakafEndowmentContributed || 0),
        margin + contentWidth - 2.5,
        y + 4.3,
        { align: "right" }
      );
      y += 6.2;
    });

    ensureSpace(12);
    doc.setFillColor(245, 242, 237);
    doc.rect(margin, y, contentWidth, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(45, 45, 34);
    doc.text(
      `TOTAL KONSOLIDASI (${ecosystemSummary.length} TENANT · ${ecosystemTotals.muzakkiCount} MUZAKKI SAH)`,
      margin + 2.5,
      y + 4.8
    );
    doc.text(formatRp(ecosystemTotals.totalNet), margin + 118, y + 4.8, { align: "right" });
    doc.text(formatRp(ecosystemTotals.totalAnnual), margin + 150, y + 4.8, { align: "right" });
    doc.text(formatRp(ecosystemTotals.totalWakaf), margin + contentWidth - 2.5, y + 4.8, {
      align: "right",
    });
    y += 12;

    // Section 4: Pengesahan & Catatan Hukum
    ensureSpace(42);
    doc.setDrawColor(215, 212, 200);
    doc.setFillColor(252, 251, 249);
    doc.rect(margin, y, contentWidth, 13, "FD");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(90, 90, 74);
    const legalLines = doc.splitTextToSize(
      "Catatan Legal & Pajak: Berdasarkan UU RI No. 23 Tahun 2011 Pasal 22 dan PP No. 60 Tahun 2010, zakat yang disetorkan melalui BAZNAS atau LAZ resmi dapat dikurangkan dari Penghasilan Kena Pajak (Tax Deductible). Pengelolaan wakaf produktif mengikuti standar PSAK 112 & Badan Wakaf Indonesia (BWI).",
      contentWidth - 6
    );
    doc.text(legalLines, margin + 3, y + 4.5);
    y += 18;

    // Three-column Signatures
    const colW = contentWidth / 3;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(98, 98, 82);
    doc.text("Muzakki / Perwakilan Entitas,", margin + colW * 0.5, y, { align: "center" });
    doc.text("Amil Pengelola Baitul Maal,", margin + colW * 1.5, y, { align: "center" });
    doc.text("Dewan Pengawas Syariah (DPS),", margin + colW * 2.5, y, { align: "center" });

    y += 15;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(45, 45, 34);
    doc.text(representativeName.slice(0, 26), margin + colW * 0.5, y, { align: "center" });
    doc.text("Drs. H. Muhammad Arifin", margin + colW * 1.5, y, { align: "center" });
    doc.text("Ustadz Ahmad Fauzan, Lc., M.E.Sy.", margin + colW * 2.5, y, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(114, 114, 94);
    doc.text(entityName.slice(0, 28), margin + colW * 0.5, y + 4, { align: "center" });
    doc.text("Pengelola Sentra ZISWAF Hub", margin + colW * 1.5, y + 4, { align: "center" });
    doc.text("Auditor Syariah Terdaftar", margin + colW * 2.5, y + 4, { align: "center" });

    // Stamp pagination footer across all pages
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setDrawColor(220, 218, 210);
      doc.line(margin, 284, pageWidth - margin, 284);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(120, 120, 104);
      doc.text(
        `Islamicity Virtual Office · Audit Zakat & Distribusi BAZNAS/BWI · ${auditDocNumber}`,
        margin,
        288.5
      );
      doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - margin, 288.5, {
        align: "right",
      });
    }

    const safeSlug = (auditScope === "ecosystem" ? "Konsolidasi-Ekosistem" : entityName)
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const fileName = `Laporan-Audit-Zakat-BAZNAS-BWI-${safeSlug}-${new Date().getFullYear()}.pdf`;
    doc.save(fileName);

    setExportStatus(`Laporan PDF Audit resmi "${fileName}" berhasil diunduh.`);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-[28px] max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl border border-black/10">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/10">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#626252]">
              <ShieldCheck className="w-4 h-4 text-[#5A5A40]" />
              <span>Standar Audit BAZNAS RI & BWI</span>
              <span aria-hidden="true">·</span>
              <span>PSAK 109 (ZIS) & PSAK 112 (Wakaf)</span>
              <span aria-hidden="true">·</span>
              <span>UU No. 23/2011</span>
            </div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2d2d22]">
              Ekspor Laporan Audit Zakat Maal & Distribusi Transparan
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal ekspor audit"
            className="w-9 h-9 rounded-full border border-black/10 hover:bg-[#f5f2ed] text-[#626252] hover:text-[#2d2d22] flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scope Switch & Audit Metadata */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="block font-semibold text-[#2d2d22]">
                Cakupan Laporan Audit:
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#f5f5f0] rounded-xl border border-black/10">
                <button
                  type="button"
                  onClick={() => setAuditScope("entity")}
                  className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    auditScope === "entity"
                      ? "bg-[#5A5A40] text-white"
                      : "text-[#5A5A40] hover:bg-white"
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Entitas Terpilih</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuditScope("ecosystem")}
                  className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    auditScope === "ecosystem"
                      ? "bg-[#5A5A40] text-white"
                      : "text-[#5A5A40] hover:bg-white"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Konsolidasi ({ecosystemSummary.length})</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#2d2d22] mb-1">
                Nomor Register Dokumen Audit:
              </label>
              <input
                type="text"
                value={auditDocNumber}
                onChange={(e) => setAuditDocNumber(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-black/15 font-mono text-xs text-[#2d2d22]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#2d2d22] mb-1">
                Periode Tahun Buku:
              </label>
              <input
                type="text"
                value={fiscalPeriod}
                onChange={(e) => setFiscalPeriod(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-black/15 text-xs text-[#2d2d22]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#2d2d22] mb-1">
                Auditor Syariah / Penanggung Jawab:
              </label>
              <input
                type="text"
                value={auditorName}
                onChange={(e) => setAuditorName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-black/15 text-xs text-[#2d2d22]"
              />
            </div>
          </div>

          {/* Right Preview Matrix */}
          <div className="lg:col-span-7 space-y-4">
            {/* Summary Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-[#fafaf7] border border-black/10 space-y-1">
                <div className="text-[11px] text-[#626252]">Basis Zakat Disalurkan</div>
                <div className="font-mono text-sm font-bold text-[#2d2d22] tabular-nums">
                  {formatRp(effectiveBaseZakat)}
                </div>
                <div className="text-[11px] text-[#5A5A40]">
                  {auditScope === "ecosystem"
                    ? `${ecosystemTotals.muzakkiCount} Muzakki Sah`
                    : isZakatObligatory
                    ? "Muzakki Sah"
                    : "Belum Capai Nisab"}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#fafaf7] border border-black/10 space-y-1">
                <div className="text-[11px] text-[#626252]">Wakaf Produktif (BWI)</div>
                <div className="font-mono text-sm font-bold text-[#5A5A40] tabular-nums">
                  {formatRp(ecosystemTotals.totalWakaf)}
                </div>
                <div className="text-[11px] text-[#72725e]">Tercatat PSAK 112</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#fafaf7] border border-black/10 space-y-1">
                <div className="text-[11px] text-[#626252]">Lembaga Penyalur</div>
                <div className="text-xs font-bold text-[#2d2d22] line-clamp-1">
                  {channel.name}
                </div>
                <div className="text-[11px] font-mono text-[#72725e] truncate">
                  {channel.accountNumber}
                </div>
              </div>
            </div>

            {/* Transparent Asnaf Allocation Preview Table */}
            <div className="border border-black/10 rounded-2xl overflow-hidden bg-white">
              <div className="px-4 py-2.5 bg-[#f5f5f0] border-b border-black/10 flex items-center justify-between text-xs">
                <span className="font-serif font-bold text-[#2d2d22] flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-[#5A5A40]" />
                  Matriks Distribusi Transparan (PSAK 109)
                </span>
                <span className="text-[11px] font-mono text-[#626252]">
                  {asnafMatrix.length} Pos Penyaluran
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#fafaf7] text-[#626252] text-[11px] border-b border-black/5">
                    <tr>
                      <th className="py-2 px-3.5">Asnaf Penerima</th>
                      <th className="py-2 px-3.5 text-right">Porsi</th>
                      <th className="py-2 px-3.5 text-right">Nominal (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {asnafMatrix.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#fafaf7]">
                        <td className="py-2 px-3.5">
                          <div className="font-semibold text-[#2d2d22]">{row.asnaf}</div>
                          <div className="text-[11px] text-[#626252] line-clamp-1">
                            {row.programSuggestion}
                          </div>
                        </td>
                        <td className="py-2 px-3.5 text-right font-mono tabular-nums text-[#5A5A40] font-bold">
                          {row.allocationPercentage}%
                        </td>
                        <td className="py-2 px-3.5 text-right font-mono tabular-nums font-bold text-[#2d2d22]">
                          {formatRp(row.allocatedAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Included Sheets / Sections Summary */}
            <div className="p-3.5 rounded-2xl bg-[#f5f2ed]/70 border border-[#5A5A40]/15 text-[11px] text-[#3a3a2e] space-y-1">
              <div className="font-bold text-[#2d2d22] flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-[#5A5A40]" />
                Isi Paket Laporan Audit (Excel 4 Sheet & PDF Resmi):
              </div>
              <p className="text-[#626252] leading-relaxed">
                1. Ringkasan Hisab Neraca Tijarah &amp; Nisab 85g Emas · 2. Matriks Distribusi
                Transparan 8 Asnaf &amp; Rekonsiliasi Wakaf BWI · 3. Buku Besar Konsolidasi{" "}
                {ecosystemSummary.length} Tenant · 4. Register Bukti Setor Zakat (BSZ) &amp; Pengesahan DPS.
              </p>
            </div>
          </div>
        </div>

        {/* Status Alert */}
        {exportStatus && (
          <div className="p-3.5 rounded-xl bg-[#eef5ed] border border-[#2f6629]/20 text-[#2f6629] text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportStatus}</span>
          </div>
        )}

        {/* Export Action Footer */}
        <div className="pt-4 border-t border-black/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-[#626252]">
            Dokumen dihasilkan secara langsung di perangkat dengan format siap audit BAZNAS RI &amp; BWI.
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2.5 bg-white hover:bg-[#f5f2ed] text-[#2f6629] border border-[#2f6629]/30 text-xs font-bold rounded-full flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Unduh Excel Resmi (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="px-5 py-2.5 bg-[#5A5A40] hover:bg-[#484833] text-white text-xs font-bold rounded-full flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <FileText className="w-3.5 h-3.5 -ml-1" />
              <span>Unduh Laporan PDF Audit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
