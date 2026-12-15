import React, { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { Invoice, RecurringWakafSubscription, Tenant } from "../types";
import { REGIONAL_WAQF_NODES } from "../data/mockData";
import {
  Sparkles,
  HeartHandshake,
  BookOpenText,
  Copy,
  CheckCheck,
  Download,
  AlertTriangle,
  Loader2,
  Building2,
  MessageSquare,
  Quote,
  Check,
  FileText,
} from "lucide-react";

interface WaqfImpactStoryGeneratorProps {
  tenants: Tenant[];
  invoices: Invoice[];
  subscriptions?: RecurringWakafSubscription[];
}

interface GeneratedImpactHighlight {
  metricLabel: string;
  metricValue: string;
  socialOutcome: string;
}

interface GeneratedWaqfStory {
  title: string;
  subtitle: string;
  donorGreeting: string;
  storyBody: string;
  impactHighlights: GeneratedImpactHighlight[];
  beneficiaryVoice: string;
  shariaReflection: string;
  whatsappShareDraft: string;
}

interface CuratedProjectUpdate {
  projectId: string;
  title: string;
  mosquePartner: string;
  province: string;
  sharePct: number;
  regionalDistributedRp: number;
  regionalCollectedRp: number;
  progressPct: number;
  beneficiariesLabel: string;
  fieldUpdateNote: string;
}

const DEFAULT_FIELD_UPDATES: Record<string, string> = {
  "REG-JKT":
    "18 warung sembako & kuliner jamaah menerima pencairan modal Qardhul Hasan tahap II bebas riba dengan tingkat pengembalian amanah 98%.",
  "REG-BDG":
    "24 santri vokasi menyelesaikan pelatihan pengembangan web & pemasaran produk halal digital bersama mentor alumni.",
  "REG-YOG":
    "Dapur Berkah Jum'at menyalurkan 460 porsi pangan bergizi per pekan bagi keluarga dhuafa dan pekerja harian sekitar masjid.",
  "REG-SBY":
    "Instalasi 6 panel surya atap masjid memangkas beban listrik siang hari sebesar 32% dan dialihkan untuk subsidi UMKM sekitar.",
  "REG-MDN":
    "15 pedagang pasar tradisional syariah memperoleh pendampingan pembukuan kas bebas rentenir serta gerobak usaha bersih.",
  "REG-MKS":
    "Unit ambulans siaga dan klinik pratama melayani 270 warga prasejahtera dengan pemeriksaan kesehatan dan obat-obatan gratis.",
};

export const WaqfImpactStoryGenerator: React.FC<WaqfImpactStoryGeneratorProps> = ({
  tenants = [],
  invoices = [],
  subscriptions = [],
}) => {
  const safeTenants = Array.isArray(tenants) ? tenants : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeSubs = Array.isArray(subscriptions) ? subscriptions : [];

  const [selectedDonorScope, setSelectedDonorScope] = useState<string>("consortium");
  const [formatType, setFormatType] = useState<"impact_story" | "donor_report" | "whatsapp_bulletin">(
    "impact_story"
  );
  const [tone, setTone] = useState<"warm_inspiring" | "executive_datadriven" | "community_voice">(
    "warm_inspiring"
  );
  const [language, setLanguage] = useState<"id" | "en">("id");
  const [customHighlightNote, setCustomHighlightNote] = useState<string>("");

  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([
    "REG-JKT",
    "REG-BDG",
    "REG-YOG",
  ]);
  const [customFieldNotes, setCustomFieldNotes] = useState<Record<string, string>>(DEFAULT_FIELD_UPDATES);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedStory, setGeneratedStory] = useState<GeneratedWaqfStory | null>(null);
  const [copiedType, setCopiedType] = useState<"full" | "whatsapp" | null>(null);

  // Selected Donor Profile derived from BillingManager tenants
  const selectedTenant = useMemo(() => {
    if (selectedDonorScope === "consortium") return null;
    return safeTenants.find((t) => t.id === selectedDonorScope) || null;
  }, [safeTenants, selectedDonorScope]);

  // Real-time BillingManager Aggregation scoped to Consortium or Individual Tenant
  const billingSnapshot = useMemo(() => {
    const scopedInvoices =
      selectedDonorScope === "consortium"
        ? safeInvoices
        : safeInvoices.filter((inv) => inv.tenantId === selectedDonorScope);

    const paidInvoices = scopedInvoices.filter((i) => i.status === "paid");
    const unpaidInvoices = scopedInvoices.filter((i) => i.status !== "paid");

    const totalPaidWaqfRp = paidInvoices.reduce(
      (sum, i) => sum + (i.wakafEndowmentAmount || 0),
      0
    );
    const totalPendingWaqfRp = unpaidInvoices.reduce(
      (sum, i) => sum + (i.wakafEndowmentAmount || 0),
      0
    );
    const totalCollectedWaqfRp = totalPaidWaqfRp + totalPendingWaqfRp;
    const totalGrossRentRp = scopedInvoices.reduce((sum, i) => sum + (i.baseAmount || 0), 0);

    const scopedSubs =
      selectedDonorScope === "consortium"
        ? safeSubs.filter((s) => s.status === "active")
        : safeSubs.filter((s) => s.status === "active" && s.tenantId === selectedDonorScope);

    const activeRecurringMonthlyRp = scopedSubs.reduce(
      (sum, s) => sum + (s.effectiveMonthlyAmount || 0),
      0
    );

    // Derive top sector allocation focus from subscriptions
    const sectorTotals: Record<string, number> = {
      "proj-umkm": 0,
      "proj-edu": 0,
      "proj-green": 0,
      "proj-food": 0,
      "proj-health": 0,
    };
    scopedSubs.forEach((sub) => {
      Object.entries(sub.projectAllocations || {}).forEach(([k, pct]) => {
        if (sectorTotals[k] !== undefined) {
          sectorTotals[k] += (sub.effectiveMonthlyAmount || 0) * (Number(pct) / 100);
        }
      });
    });

    const sectorLabels: Record<string, string> = {
      "proj-umkm": "Modal Bergulir Qardhul Hasan UMKM",
      "proj-edu": "Beasiswa Santripreneur & Vokasi Digital",
      "proj-green": "Panel Surya & Eco-Masjid Hijau",
      "proj-food": "Dapur Berkah Jum'at & Pangan Dhuafa",
      "proj-health": "Klinik Pratama & Ambulans Siaga",
    };

    const sortedFocus = Object.entries(sectorTotals).sort((a, b) => b[1] - a[1]);
    const topFocusKey = sortedFocus[0]?.[1] > 0 ? sortedFocus[0][0] : "proj-umkm";

    const dates = scopedInvoices
      .map((i) => i.issueDate)
      .filter(Boolean)
      .sort();
    const periodRangeLabel =
      dates.length > 0
        ? `${dates[0]} s.d. ${dates[dates.length - 1]}`
        : "Tahun Berjalan 2026";

    return {
      totalPaidWaqfRp,
      totalPendingWaqfRp,
      totalCollectedWaqfRp,
      totalGrossRentRp,
      paidInvoiceCount: paidInvoices.length,
      totalInvoiceCount: scopedInvoices.length,
      activeRecurringMonthlyRp,
      topAllocationFocus: sectorLabels[topFocusKey] || "Pemberdayaan Ekonomi Masjid",
      periodRangeLabel,
    };
  }, [safeInvoices, safeSubs, selectedDonorScope]);

  // Project updates grounded in REGIONAL_WAQF_NODES + BillingManager pool
  const projectUpdatesCatalog: CuratedProjectUpdate[] = useMemo(() => {
    const nodes = REGIONAL_WAQF_NODES.slice(0, 6);
    const totalRegionalDistributed = nodes.reduce((acc, n) => acc + n.distributedWaqfRp, 0) || 1;

    return nodes.map((node) => {
      const sharePct = Math.round((node.distributedWaqfRp / totalRegionalDistributed) * 100);
      const progressPct =
        node.collectedWaqfRp > 0
          ? Math.min(100, Math.round((node.distributedWaqfRp / node.collectedWaqfRp) * 100))
          : 0;
      return {
        projectId: node.id,
        title: node.primaryProject,
        mosquePartner: node.mosqueName,
        province: node.province,
        sharePct,
        regionalDistributedRp: node.distributedWaqfRp,
        regionalCollectedRp: node.collectedWaqfRp,
        progressPct,
        beneficiariesLabel: `${node.beneficiariesCount} Penerima Manfaat (${node.activeTenantsCount} Tenant Hub)`,
        fieldUpdateNote:
          customFieldNotes[node.id] ||
          `Realisasi penyaluran di ${node.mosqueName} berjalan sesuai jadwal Nadzir.`,
      };
    });
  }, [customFieldNotes]);

  const toggleProjectSelection = (projectId: string) => {
    setSelectedProjectIds((prev) => {
      if (prev.includes(projectId)) {
        return prev.length > 1 ? prev.filter((id) => id !== projectId) : prev;
      }
      return [...prev, projectId];
    });
  };

  const handleGenerateStory = async () => {
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const selectedUpdates = projectUpdatesCatalog
        .filter((p) => selectedProjectIds.includes(p.projectId))
        .map((p) => ({
          projectId: p.projectId,
          title: p.title,
          mosquePartner: p.mosquePartner,
          province: p.province,
          allocatedRp: Math.round((billingSnapshot.totalCollectedWaqfRp * p.sharePct) / 100),
          distributedRp: Math.round((billingSnapshot.totalPaidWaqfRp * p.sharePct) / 100),
          progressPct: p.progressPct,
          beneficiariesLabel: p.beneficiariesLabel,
          fieldUpdateNote: p.fieldUpdateNote,
        }));

      const donorProfile = selectedTenant
        ? {
            scope: "individual",
            donorName: selectedTenant.companyName,
            businessType: selectedTenant.businessType,
            businessSector: selectedTenant.businessSector,
            mosqueCommunity:
              selectedTenant.mosqueCommunity || "Masjid Agung Syariah Hub Jakarta",
            representativeName: selectedTenant.representativeName,
            activePackage: selectedTenant.packageType,
          }
        : {
            scope: "consortium",
            donorName: `Konsorsium ${safeTenants.length} Mitra Wakif Islamicity Virtual Office`,
            businessType: "Kolaborasi Multi-Entitas UMKM & Korporasi Syariah",
            businessSector: "Logistik Halal, Agri-Organik, Fintech Syariah, Edukasi & Kuliner",
            mosqueCommunity: "Jaringan Sentra Masjid Nasional (Jakarta, Bandung, Yogyakarta, Surabaya, Makassar)",
            representativeName: "Para Pimpinan & Pendiri Tenant Wakif",
            activePackage: "Seluruh Paket Layanan Virtual Office Syariah",
          };

      const res = await fetch("/api/ai/generate-waqf-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donorProfile,
          billingStats: billingSnapshot,
          mosqueUpdates: selectedUpdates,
          formatType,
          tone,
          language,
          customHighlightNote,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error || `Permintaan gagal dengan status ${res.status}.`
        );
      }

      setGeneratedStory(data as GeneratedWaqfStory);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          "Terjadi kendala saat menghubungi generator cerita dampak wakaf AI."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyFullStory = () => {
    if (!generatedStory) return;
    const text = [
      generatedStory.title,
      generatedStory.subtitle,
      "",
      generatedStory.donorGreeting,
      "",
      generatedStory.storyBody,
      "",
      "SOROTAN DAMPAK:",
      ...generatedStory.impactHighlights.map(
        (h) => `- ${h.metricLabel}: ${h.metricValue} (${h.socialOutcome})`
      ),
      "",
      `SUARA PENERIMA MANFAAT:\n"${generatedStory.beneficiaryVoice}"`,
      "",
      `REFLEKSI MUAMALAH:\n${generatedStory.shariaReflection}`,
    ].join("\n");

    navigator.clipboard?.writeText(text);
    setCopiedType("full");
    setTimeout(() => setCopiedType(null), 2500);
  };

  const handleCopyWhatsApp = () => {
    if (!generatedStory) return;
    navigator.clipboard?.writeText(generatedStory.whatsappShareDraft);
    setCopiedType("whatsapp");
    setTimeout(() => setCopiedType(null), 2500);
  };

  const handleDownloadPdf = () => {
    if (!generatedStory) return;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 18;
    const contentWidth = pageWidth - marginX * 2;
    let y = 20;

    const addWrappedText = (
      text: string,
      fontSize: number,
      style: "normal" | "bold" | "italic",
      color: [number, number, number],
      lineHeight = 5.5
    ) => {
      doc.setFont("helvetica", style);
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);
      const lines = doc.splitTextToSize(text, contentWidth);
      for (const line of lines) {
        if (y > 274) {
          doc.addPage();
          y = 20;
        }
        doc.text(line, marginX, y);
        y += lineHeight;
      }
    };

    // Header band
    doc.setFillColor(90, 90, 64);
    doc.rect(0, 0, pageWidth, 14, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text(
      "ISLAMICITY VIRTUAL OFFICE HUB  |  LAPORAN CERITA DAMPAK WAKAF PRODUKTIF",
      marginX,
      9
    );

    y = 24;
    addWrappedText(generatedStory.title, 15, "bold", [45, 45, 34], 6.5);
    y += 1.5;
    addWrappedText(generatedStory.subtitle, 10, "italic", [90, 90, 64], 5);
    y += 4;

    doc.setDrawColor(215, 214, 204);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 6;

    addWrappedText(generatedStory.donorGreeting, 10.5, "bold", [45, 45, 34], 5.5);
    y += 3;

    const paragraphs = generatedStory.storyBody.split(/\n+/).filter(Boolean);
    for (const p of paragraphs) {
      addWrappedText(p, 10, "normal", [58, 58, 46], 5.2);
      y += 3;
    }

    y += 2;
    addWrappedText("RINGKASAN METRIK DAMPAK (DATA BILLING MANAGER)", 10, "bold", [90, 90, 64], 5.5);
    y += 1.5;
    for (const h of generatedStory.impactHighlights) {
      addWrappedText(
        `• ${h.metricLabel}: ${h.metricValue} — ${h.socialOutcome}`,
        9.5,
        "normal",
        [45, 45, 34],
        5
      );
      y += 1;
    }

    y += 3;
    addWrappedText("SUARA PROGRAM LAPANGAN", 9.5, "bold", [90, 90, 64], 5);
    addWrappedText(`"${generatedStory.beneficiaryVoice}"`, 9.5, "italic", [58, 58, 46], 5);

    y += 4;
    addWrappedText("REFLEKSI MUAMALAH & WAKAF", 9.5, "bold", [90, 90, 64], 5);
    addWrappedText(generatedStory.shariaReflection, 9.5, "normal", [90, 90, 64], 5);

    const safeDonorSlug = (selectedTenant?.companyName || "Konsorsium-Wakif")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .slice(0, 32);
    doc.save(`Waqf-Impact-Story-${safeDonorSlug}.pdf`);
  };

  return (
    <section className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
            <Sparkles className="w-4 h-4" />
            <span>AI Waqf Impact Storytelling & Donor Reporting</span>
          </div>
          <h3 className="font-serif font-bold text-lg sm:text-xl text-[#2d2d22]">
            Generator Cerita Dampak & Laporan Wakif Berbasis Data Billing
          </h3>
          <p className="text-xs text-[#72725e] max-w-2xl leading-relaxed">
            Menarik data kontribusi wakaf real-time dari BillingManager dan pembaruan proyek masjid binaan untuk menyusun narasi dampak sosial maupun laporan resmi bagi para wakif.
          </p>
        </div>

        <div className="text-right text-xs text-[#72725e] font-mono tabular-nums">
          <div className="font-semibold text-[#2d2d22]">Periode Terbaca</div>
          <div>{billingSnapshot.periodRangeLabel}</div>
        </div>
      </div>

      {/* Live Grounded Data Snapshot Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Wakaf Terverifikasi Lunas</div>
          <div className="font-mono tabular-nums font-bold text-lg text-[#5A5A40] mt-1">
            Rp {billingSnapshot.totalPaidWaqfRp.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#72725e] mt-0.5 font-mono tabular-nums">
            {billingSnapshot.paidInvoiceCount} / {billingSnapshot.totalInvoiceCount} faktur lunas
          </div>
        </div>

        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Total Komitmen Berjalan</div>
          <div className="font-mono tabular-nums font-bold text-lg text-[#2d2d22] mt-1">
            Rp {billingSnapshot.totalCollectedWaqfRp.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#72725e] mt-0.5 font-mono tabular-nums">
            Pending: Rp {billingSnapshot.totalPendingWaqfRp.toLocaleString("id-ID")}
          </div>
        </div>

        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Komitmen Langganan Rutin</div>
          <div className="font-mono tabular-nums font-bold text-lg text-[#2d2d22] mt-1">
            Rp {billingSnapshot.activeRecurringMonthlyRp.toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#72725e] mt-0.5">Per bulan berjalan</div>
        </div>

        <div className="bg-[#fafaf7] border border-black/5 rounded-[18px] p-4">
          <div className="text-[11px] text-[#72725e]">Fokus Sektor Terpilih</div>
          <div className="font-serif font-bold text-sm text-[#2d2d22] mt-1 leading-snug line-clamp-2">
            {billingSnapshot.topAllocationFocus}
          </div>
          <div className="text-[11px] text-[#5A5A40] mt-0.5 font-mono tabular-nums">
            {selectedProjectIds.length} update proyek masjid
          </div>
        </div>
      </div>

      {/* Configuration Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Donor & Format Parameters */}
        <div className="lg:col-span-5 space-y-4 bg-[#fafaf7] border border-black/5 rounded-[20px] p-5">
          <h4 className="font-serif font-bold text-sm text-[#2d2d22] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#5A5A40]" />
            <span>Parameter Wakif & Format Narasi</span>
          </h4>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3a3a2e]">
              Subjek Penerima Laporan / Wakif
            </label>
            <select
              value={selectedDonorScope}
              onChange={(e) => setSelectedDonorScope(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-white text-xs font-medium text-[#2d2d22] focus:outline-none focus:border-[#5A5A40]"
            >
              <option value="consortium">
                Konsorsium Seluruh Mitra Wakif ({safeTenants.length} Tenant)
              </option>
              {safeTenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.companyName} — {tenant.mosqueCommunity || "Hub Utama"}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3a3a2e]">
                Format Dokumen
              </label>
              <select
                value={formatType}
                onChange={(e) => setFormatType(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-white text-xs font-medium text-[#2d2d22] focus:outline-none focus:border-[#5A5A40]"
              >
                <option value="impact_story">Cerita Dampak Donor</option>
                <option value="donor_report">Laporan Resmi Wakif</option>
                <option value="whatsapp_bulletin">Buletin Masjid & WA</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3a3a2e]">
                Bahasa Output
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-white text-xs font-medium text-[#2d2d22] focus:outline-none focus:border-[#5A5A40]"
              >
                <option value="id">Bahasa Indonesia</option>
                <option value="en">English (Global Donor)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3a3a2e]">
              Gaya Bahasa & Sudut Pandang
            </label>
            <div className="grid grid-cols-1 gap-2">
              {[
                {
                  id: "warm_inspiring",
                  label: "Hangat & Menginspirasi",
                  desc: "Menguatkan ikatan batin wakif dan keberkahan manfaat",
                },
                {
                  id: "executive_datadriven",
                  label: "Eksekutif & Berbasis Data",
                  desc: "Ringkas, fokus akuntabilitas rupiah dan rasio realisasi",
                },
                {
                  id: "community_voice",
                  label: "Perspektif Komunitas Masjid",
                  desc: "Menonjolkan keseharian penerima manfaat di masjid",
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTone(item.id as any)}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                    tone === item.id
                      ? "bg-[#f5f2ed] border-[#5A5A40] text-[#2d2d22]"
                      : "bg-white border-black/10 text-[#626252] hover:border-[#5A5A40]/40"
                  }`}
                >
                  <div className="text-xs font-bold">{item.label}</div>
                  <div className="text-[11px] text-[#72725e]">{item.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3a3a2e]">
              Catatan Fokus Tambahan (Opsional)
            </label>
            <textarea
              rows={2}
              value={customHighlightNote}
              onChange={(e) => setCustomHighlightNote(e.target.value)}
              placeholder="Contoh: Tekankan persiapan penyaluran modal UMKM menjelang Ramadhan atau pencapaian bebas riba."
              className="w-full px-3.5 py-2 rounded-xl border border-black/10 bg-white text-xs text-[#2d2d22] placeholder:text-[#9c9c88] focus:outline-none focus:border-[#5A5A40]"
            />
          </div>
        </div>

        {/* Right: Live Mosque Project Updates Selector */}
        <div className="lg:col-span-7 space-y-3 bg-[#fafaf7] border border-black/5 rounded-[20px] p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif font-bold text-sm text-[#2d2d22] flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-[#5A5A40]" />
                <span>Update Proyek Masjid yang Disertakan</span>
              </h4>
              <span className="text-[11px] text-[#72725e] font-mono tabular-nums">
                {selectedProjectIds.length} / {projectUpdatesCatalog.length} dipilih
              </span>
            </div>

            <div className="space-y-2.5 max-h-[370px] overflow-y-auto pr-1">
              {projectUpdatesCatalog.map((proj) => {
                const isSelected = selectedProjectIds.includes(proj.projectId);
                return (
                  <div
                    key={proj.projectId}
                    className={`rounded-2xl border p-3.5 transition-all ${
                      isSelected
                        ? "bg-white border-[#5A5A40]/40"
                        : "bg-white/60 border-black/5 opacity-80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toggleProjectSelection(proj.projectId)}
                        className="flex items-start gap-2.5 text-left cursor-pointer flex-1"
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            isSelected
                              ? "bg-[#5A5A40] border-[#5A5A40] text-white"
                              : "bg-white border-black/20"
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </span>
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-[#2d2d22]">
                            {proj.title}
                          </div>
                          <div className="text-[11px] text-[#5A5A40] font-medium">
                            {proj.mosquePartner} · {proj.province}
                          </div>
                        </div>
                      </button>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="text-xs font-bold text-[#2d2d22]">
                          {proj.progressPct}% tersalur
                        </div>
                        <div className="text-[10px] text-[#72725e]">
                          {proj.beneficiariesLabel.split("(")[0].trim()}
                        </div>
                      </div>
                    </div>

                    {isSelected && (
                      <div className="mt-2.5 pl-6">
                        <input
                          type="text"
                          value={customFieldNotes[proj.projectId] ?? proj.fieldUpdateNote}
                          onChange={(e) =>
                            setCustomFieldNotes((prev) => ({
                              ...prev,
                              [proj.projectId]: e.target.value,
                            }))
                          }
                          aria-label={`Catatan update lapangan untuk ${proj.title}`}
                          className="w-full px-3 py-1.5 rounded-lg border border-black/10 bg-[#fafaf7] text-[11px] text-[#3a3a2e] focus:outline-none focus:border-[#5A5A40]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-black/5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-[#72725e]">
              Seluruh angka rupiah disinkronkan langsung dari catatan invoice BillingManager.
            </span>
            <button
              type="button"
              onClick={handleGenerateStory}
              disabled={isGenerating}
              className="px-5 py-2.5 bg-[#5A5A40] hover:bg-[#484833] disabled:opacity-60 text-white rounded-full text-xs font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyusun Cerita Dampak...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Cerita Dampak Wakaf AI</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Explicit Error Display (Never masked with mock output) */}
      {errorMsg && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">Gagal Menghasilkan Draf Cerita Dampak AI</div>
            <p className="leading-relaxed">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Generated Editorial Story / Donor Report Output */}
      {generatedStory && (
        <div className="bg-[#fafaf7] border border-[#5A5A40]/20 rounded-[22px] p-5 sm:p-7 space-y-6">
          {/* Output Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
              <BookOpenText className="w-4 h-4" />
              <span>Draf Siap Kirim untuk Wakif & Stakeholder</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyFullStory}
                className="px-3.5 py-1.5 rounded-full bg-white border border-black/10 hover:bg-[#f5f2ed] text-[#2d2d22] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
              >
                {copiedType === "full" ? (
                  <>
                    <CheckCheck className="w-3.5 h-3.5 text-[#5A5A40]" />
                    <span>Laporan Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#5A5A40]" />
                    <span>Salin Laporan</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="px-3.5 py-1.5 rounded-full bg-white border border-black/10 hover:bg-[#f5f2ed] text-[#2d2d22] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
              >
                {copiedType === "whatsapp" ? (
                  <>
                    <CheckCheck className="w-3.5 h-3.5 text-[#5A5A40]" />
                    <span>Draf WA Tersalin</span>
                  </>
                ) : (
                  <>
                    <MessageSquare className="w-3.5 h-3.5 text-[#5A5A40]" />
                    <span>Salin WhatsApp</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="px-4 py-1.5 rounded-full bg-[#5A5A40] hover:bg-[#484833] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh PDF</span>
              </button>
            </div>
          </div>

          {/* Story Headline & Narrative */}
          <div className="space-y-3 max-w-4xl">
            <h4 className="font-serif font-bold text-xl sm:text-2xl text-[#2d2d22] leading-snug">
              {generatedStory.title}
            </h4>
            <p className="text-xs sm:text-sm font-medium text-[#5A5A40]">
              {generatedStory.subtitle}
            </p>
            <div className="pt-2 text-xs sm:text-sm font-semibold text-[#2d2d22]">
              {generatedStory.donorGreeting}
            </div>
            <div className="text-xs sm:text-sm text-[#3a3a2e] leading-relaxed whitespace-pre-line">
              {generatedStory.storyBody}
            </div>
          </div>

          {/* Impact Highlights Grid */}
          {generatedStory.impactHighlights?.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {generatedStory.impactHighlights.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-black/5 rounded-[16px] p-4 space-y-1"
                >
                  <div className="text-[11px] text-[#72725e] font-medium">
                    {item.metricLabel}
                  </div>
                  <div className="font-mono tabular-nums font-bold text-base text-[#5A5A40]">
                    {item.metricValue}
                  </div>
                  <div className="text-xs text-[#3a3a2e] leading-snug">
                    {item.socialOutcome}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Beneficiary Voice & Sharia Reflection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-black/5 rounded-[18px] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2d2d22]">
                <Quote className="w-3.5 h-3.5 text-[#5A5A40]" />
                <span>Suara Program Lapangan</span>
              </div>
              <p className="text-xs text-[#3a3a2e] italic leading-relaxed">
                "{generatedStory.beneficiaryVoice}"
              </p>
            </div>

            <div className="bg-[#f5f2ed] border border-[#5A5A40]/15 rounded-[18px] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#5A5A40]">
                <FileText className="w-3.5 h-3.5" />
                <span>Refleksi Muamalah & Keberkahan Wakaf</span>
              </div>
              <p className="text-xs text-[#3a3a2e] leading-relaxed">
                {generatedStory.shariaReflection}
              </p>
            </div>
          </div>

          {/* Ready-to-Send WhatsApp Preview */}
          <div className="bg-white border border-black/5 rounded-[18px] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2d2d22] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#5A5A40]" />
                <span>Pratinjau Pesan WhatsApp Wakif</span>
              </span>
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="text-[11px] font-semibold text-[#5A5A40] hover:underline cursor-pointer"
              >
                {copiedType === "whatsapp" ? "Tersalin" : "Salin teks WA"}
              </button>
            </div>
            <pre className="text-xs font-sans text-[#3a3a2e] whitespace-pre-wrap leading-relaxed bg-[#fafaf7] p-3.5 rounded-xl border border-black/5">
              {generatedStory.whatsappShareDraft}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
};
