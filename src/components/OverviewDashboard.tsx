import React, { useEffect, useMemo, useState } from "react";
import {
  Tenant,
  MailItem,
  FacilityBooking,
  Invoice,
  SopModule,
  RecurringWakafSubscription,
  AssetItem,
  MaintenanceTicket,
  SystemActivityItem,
} from "../types";
import { MOSQUE_COMMUNITIES_LIST, REGIONAL_WAQF_NODES } from "../data/mockData";
import { SmartEndowmentTracker } from "./SmartEndowmentTracker";
import { WaqfDistributionMap } from "./WaqfDistributionMap";
import { WaqfDistributionHeatmap } from "./WaqfDistributionHeatmap";
import { AssetLedger } from "./AssetLedger";
import { MosqueKpiMilestoneTracker } from "./MosqueKpiMilestoneTracker";
import {
  Building2,
  Users,
  Mail,
  Calendar,
  HeartHandshake,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  FileSignature,
  BookOpen,
  Compass,
  Scale,
  Globe2,
  AlertTriangle,
  Activity,
  Handshake,
  Plus,
  TrendingUp,
} from "lucide-react";

interface OverviewDashboardProps {
  tenants: Tenant[];
  mails: MailItem[];
  bookings: FacilityBooking[];
  invoices: Invoice[];
  sopModules: SopModule[];
  subscriptions?: RecurringWakafSubscription[];
  assets: AssetItem[];
  maintenanceTickets: MaintenanceTicket[];
  onUpdateAssetCondition: (assetId: string, newRating: number, thresholdPct: number) => void;
  onUpdateTicketStatus: (ticketId: string, nextStatus: MaintenanceTicket["status"]) => void;
  onQuickAddTenant: (newTenant: Tenant) => void;
  onTouchMailActivity: (mailId: string) => void;
  onNavigateTab: (tabId: string) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  tenants = [],
  mails = [],
  bookings = [],
  invoices = [],
  sopModules = [],
  subscriptions = [],
  assets = [],
  maintenanceTickets = [],
  onUpdateAssetCondition,
  onUpdateTicketStatus,
  onQuickAddTenant,
  onTouchMailActivity,
  onNavigateTab,
}) => {
  const safeTenants = Array.isArray(tenants) ? tenants : [];
  const safeMails = Array.isArray(mails) ? mails : [];
  const safeBookings = Array.isArray(bookings) ? bookings : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeSopModules = Array.isArray(sopModules) ? sopModules : [];
  const safeSubscriptions = Array.isArray(subscriptions) ? subscriptions : [];
  const safeAssets = Array.isArray(assets) ? assets : [];
  const safeTickets = Array.isArray(maintenanceTickets) ? maintenanceTickets : [];

  // Live SLA clock ticked every 60 seconds
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Overview Mosque Community Filter & Quick Registration state
  const [selectedMosqueFilter, setSelectedMosqueFilter] = useState<string>("All");
  const [quickCompanyName, setQuickCompanyName] = useState("");
  const [quickRepName, setQuickRepName] = useState("");
  const [quickEmail, setQuickEmail] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [quickMosque, setQuickMosque] = useState<string>(MOSQUE_COMMUNITIES_LIST[0]);
  const [quickSuccessMsg, setQuickSuccessMsg] = useState<string | null>(null);

  // Performance Metrics Calculations
  const performanceMetrics = useMemo(() => {
    const activeTenantsCount = safeTenants.filter((t) => t.status === "active").length;
    const totalTenantsCount = safeTenants.length;

    // Average monthly revenue from active monthly invoice cycles or tenant base rates
    const uniqueMonths = new Set(safeInvoices.map((i) => (i.issueDate || "").slice(0, 7)).filter(Boolean));
    const totalInvoiceRevenue = safeInvoices.reduce((acc, i) => acc + (i.totalAmount || 0), 0);
    const avgMonthlyRevenue =
      uniqueMonths.size > 0
        ? Math.round(totalInvoiceRevenue / uniqueMonths.size)
        : safeTenants.reduce((acc, t) => acc + t.monthlyRate, 0);

    const totalWakafCollected = safeInvoices.reduce(
      (acc, i) => acc + (i.wakafEndowmentAmount || 0),
      0
    );
    const regionalBeneficiaries = REGIONAL_WAQF_NODES.reduce(
      (acc, n) => acc + n.beneficiariesCount,
      0
    );
    const inLockerMailsCount = safeMails.filter((m) => m.status !== "picked_up").length;

    return {
      activeTenantsCount,
      totalTenantsCount,
      avgMonthlyRevenue,
      totalInvoiceRevenue,
      totalWakafCollected,
      regionalBeneficiaries,
      inLockerMailsCount,
    };
  }, [safeTenants, safeInvoices, safeMails]);

  // Recent System Activities Feed with 24h SLA Urgent Timer
  const systemActivities: Array<
    SystemActivityItem & { elapsedHours: number; isUrgentSla: boolean }
  > = useMemo(() => {
    const items: SystemActivityItem[] = [];

    safeMails.forEach((mail) => {
      const iso = mail.lastActivityAtISO || mail.receivedAtISO || new Date().toISOString();
      items.push({
        id: `ACT-MAIL-${mail.id}`,
        type: "mail_arrival",
        title: `Surat Masuk: ${mail.subject}`,
        description: `${mail.sender} · Locker ${mail.lockerNumber} · PIN ${mail.pickupCodePin}`,
        actorOrTenant: mail.tenantName,
        timestampISO: iso,
        displayTime: mail.receivedTime || mail.receivedDate,
        status: mail.status === "picked_up" ? "completed" : "pending",
        slaHoursLimit: 24,
        sourceMailId: mail.id,
      });
    });

    safeTickets.forEach((ticket) => {
      items.push({
        id: `ACT-MNT-${ticket.id}`,
        type: "maintenance_ticket",
        title: `Tiket Pemeliharaan Aset: ${ticket.assetName}`,
        description: ticket.issueSummary,
        actorOrTenant: ticket.location,
        timestampISO: ticket.createdAtISO,
        displayTime: ticket.createdAtDisplay,
        status: ticket.status === "resolved" ? "resolved" : "pending",
        slaHoursLimit: 24,
        sourceTicketId: ticket.id,
      });
    });

    safeBookings.slice(0, 3).forEach((b, idx) => {
      const iso = new Date(nowMs - (idx + 2) * 3600 * 1000).toISOString();
      items.push({
        id: `ACT-BKG-${b.id}`,
        type: "booking_completed",
        title:
          b.status === "completed"
            ? `Reservasi Selesai: ${b.roomName}`
            : `Reservasi Fasilitas: ${b.roomName}`,
        description: `${b.purpose} (${b.startTime} - ${b.endTime})`,
        actorOrTenant: b.tenantName,
        timestampISO: iso,
        displayTime: `${b.date} · ${b.startTime}`,
        status: b.status === "completed" ? "completed" : "pending",
        slaHoursLimit: 24,
      });
    });

    safeTenants
      .filter((t) => Boolean(t.registeredAtISO))
      .slice(0, 3)
      .forEach((t) => {
        items.push({
          id: `ACT-TNT-${t.id}`,
          type: "tenant_registration",
          title: `Registrasi Tenant Baru: ${t.companyName}`,
          description: `${t.packageType} · Komunitas: ${t.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0]}`,
          actorOrTenant: t.representativeName,
          timestampISO: t.registeredAtISO || new Date().toISOString(),
          displayTime: t.startDate,
          status: "completed",
          slaHoursLimit: 24,
        });
      });

    return items
      .map((item) => {
        const ts = new Date(item.timestampISO).getTime();
        const elapsedHours = Math.max(0, Math.floor((nowMs - (isNaN(ts) ? nowMs : ts)) / 3600000));
        const isUrgentSla = item.status === "pending" && elapsedHours >= item.slaHoursLimit;
        return { ...item, elapsedHours, isUrgentSla };
      })
      .sort((a, b) => {
        // Surface Urgent SLA items first, then newest timestamps
        if (a.isUrgentSla !== b.isUrgentSla) return a.isUrgentSla ? -1 : 1;
        return new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime();
      });
  }, [safeMails, safeTickets, safeBookings, safeTenants, nowMs]);

  const urgentSlaCount = systemActivities.filter((a) => a.isUrgentSla).length;

  const mosqueFilteredTenants = useMemo(() => {
    if (selectedMosqueFilter === "All") return safeTenants;
    return safeTenants.filter(
      (t) => (t.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0]) === selectedMosqueFilter
    );
  }, [safeTenants, selectedMosqueFilter]);

  const handleQuickRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCompanyName.trim() || !quickRepName.trim()) return;

    const newTenant: Tenant = {
      id: `TNT-${String(safeTenants.length + 1).padStart(3, "0")}`,
      companyName: quickCompanyName.trim(),
      businessType: "UMKM Komunitas Masjid",
      businessSector: "Usaha Komunitas Halal",
      representativeName: quickRepName.trim(),
      email: quickEmail.trim() || "mitra@komunitasmasjid.id",
      phone: quickPhone.trim() || "0812-0000-1122",
      registeredAddress: `${quickMosque} Business Hub, Unit Baru`,
      mosqueCommunity: quickMosque,
      packageType: "Paket Komunitas Masjid Hub",
      monthlyRate: 150000,
      startDate: new Date().toISOString().split("T")[0],
      endDate: new Date(Date.now() + 365 * 86400000).toISOString().split("T")[0],
      status: "active",
      kycVerified: true,
      shariaComplianceVerified: true,
      meetingQuotaHours: 6,
      meetingQuotaUsed: 0,
      coworkingDeskQuotaDays: 4,
      coworkingDeskQuotaUsed: 0,
      uncollectedMailsCount: 0,
      wakafEndowmentContributed: 7500,
      registeredAtISO: new Date().toISOString(),
    };

    onQuickAddTenant(newTenant);
    setQuickSuccessMsg(`${newTenant.companyName} terdaftar & terafiliasi dengan ${quickMosque}.`);
    setQuickCompanyName("");
    setQuickRepName("");
    setQuickEmail("");
    setQuickPhone("");
    setTimeout(() => setQuickSuccessMsg(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Mission & Hub Hero Banner */}
      <div className="relative overflow-hidden rounded-[28px] bg-[#4a4a35] p-6 sm:p-10 text-[#f5f5f0] shadow-md border border-[#5A5A40]/30">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 text-[#E4E3DA] text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5 text-[#E4E3DA]" />
            <span>Platform Virtual Office Cerdas Berdaya Terpadu Masjid & UMKM</span>
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-[#f5f5f0]">
            Infrastruktur Kantor Virtual Syariah Terlengkap & Terpercaya
          </h1>

          <p className="text-[#E4E3DA]/90 text-xs sm:text-sm leading-relaxed max-w-2xl font-normal">
            Solusi alamat domisili hukum resmi, smart mailroom locker dengan push notifikasi & SLA 24 jam, pengelolaan aset wakaf bersama, serta ekosistem Gotong Royong UMKM antar komunitas masjid.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3 text-xs font-medium">
            <button
              onClick={() => onNavigateTab("voffice_4")}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-full shadow-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe2 className="w-4 h-4 text-emerald-100" />
              <span>VirtualOffice 4.0 (800k Masjid)</span>
            </button>

            <button
              onClick={() => onNavigateTab("collaboration_forum")}
              className="px-5 py-2.5 bg-[#f5f5f0] hover:bg-[#E4E3DA] text-[#383827] font-bold rounded-full shadow-sm transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Handshake className="w-4 h-4 text-[#5A5A40]" />
              <span>Forum Gotong Royong UMKM</span>
            </button>

            <button
              onClick={() => onNavigateTab("ecosystem_architect")}
              className="px-5 py-2.5 bg-[#5A5A40]/80 hover:bg-[#5A5A40] text-[#f5f5f0] font-semibold rounded-full border border-[#A8A890]/40 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4 text-[#E4E3DA]" />
              <span>Ecosystem Matchmaker AI</span>
            </button>

            <button
              onClick={() => onNavigateTab("sop_hub")}
              className="px-5 py-2.5 bg-[#5A5A40]/80 hover:bg-[#5A5A40] text-[#f5f5f0] font-semibold rounded-full border border-[#A8A890]/40 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4 text-[#E4E3DA]" />
              <span>8 Modul SOP</span>
            </button>

            <button
              onClick={() => onNavigateTab("contract_generator")}
              className="px-5 py-2.5 bg-[#5A5A40]/80 hover:bg-[#5A5A40] text-[#f5f5f0] font-semibold rounded-full border border-[#A8A890]/40 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSignature className="w-4 h-4 text-[#E4E3DA]" />
              <span>Akad Ijarah AI</span>
            </button>
          </div>
        </div>

        <div className="absolute right-0 bottom-0 translate-x-12 translate-y-12 opacity-10 pointer-events-none">
          <Building2 className="w-96 h-96 text-white" />
        </div>
      </div>

      {/* 1. Performance Metrics Widget (Real-Time KPI Summary) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
            <TrendingUp className="w-4 h-4" />
            <span>Metrik Performa Ekosistem Real-Time</span>
          </div>
          <span className="text-[11px] text-[#72725e] font-mono tabular-nums">
            {safeTenants.length} Tenant Terdaftar · {safeInvoices.length} Transaksi
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            onClick={() => onNavigateTab("clients")}
            className="bg-white rounded-[22px] border border-black/5 p-5 shadow-xs hover:border-[#5A5A40]/35 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#72725e]">Total Tenant Aktif</span>
              <div className="w-8 h-8 rounded-full bg-[#f5f2ed] text-[#5A5A40] flex items-center justify-center group-hover:bg-[#5A5A40] group-hover:text-white transition-all">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#2d2d22] mt-2">
              {performanceMetrics.activeTenantsCount}
              <span className="text-sm font-normal text-[#72725e] ml-1.5">
                / {performanceMetrics.totalTenantsCount} Entitas
              </span>
            </div>
            <div className="text-[11px] text-[#5A5A40] font-medium mt-1.5 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> 100% Terverifikasi KYC & Halal
            </div>
          </div>

          <div
            onClick={() => onNavigateTab("billing")}
            className="bg-white rounded-[22px] border border-black/5 p-5 shadow-xs hover:border-[#5A5A40]/35 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#72725e]">Rata-Rata Pendapatan / Bulan</span>
              <div className="w-8 h-8 rounded-full bg-[#f5f2ed] text-[#5A5A40] flex items-center justify-center group-hover:bg-[#5A5A40] group-hover:text-white transition-all">
                <Scale className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#2d2d22] mt-2">
              Rp {performanceMetrics.avgMonthlyRevenue.toLocaleString("id-ID")}
            </div>
            <div className="text-[11px] text-[#72725e] mt-1.5 font-mono tabular-nums">
              Akumulasi: Rp {performanceMetrics.totalInvoiceRevenue.toLocaleString("id-ID")}
            </div>
          </div>

          <div
            onClick={() => onNavigateTab("billing")}
            className="bg-white rounded-[22px] border border-black/5 p-5 shadow-xs hover:border-[#5A5A40]/35 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#72725e]">Dampak Komunitas Kumulatif</span>
              <div className="w-8 h-8 rounded-full bg-[#383827] text-[#E4E3DA] flex items-center justify-center">
                <HeartHandshake className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-emerald-700 mt-2">
              Rp {performanceMetrics.totalWakafCollected.toLocaleString("id-ID")}
            </div>
            <div className="text-[11px] text-[#5A5A40] font-medium mt-1.5 font-mono tabular-nums">
              {performanceMetrics.regionalBeneficiaries.toLocaleString("id-ID")} Penerima Manfaat ·{" "}
              {REGIONAL_WAQF_NODES.length} Simpul Masjid
            </div>
          </div>

          <div
            onClick={() => onNavigateTab("mailroom")}
            className="bg-white rounded-[22px] border border-black/5 p-5 shadow-xs hover:border-[#5A5A40]/35 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#72725e]">Surat Locker & Antrean SLA</span>
              <div className="w-8 h-8 rounded-full bg-[#f5f2ed] text-[#5A5A40] flex items-center justify-center group-hover:bg-[#5A5A40] group-hover:text-white transition-all">
                <Mail className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#5A5A40] mt-2">
              {performanceMetrics.inLockerMailsCount}
              <span className="text-sm font-normal text-[#72725e] ml-1.5">Item Aktif</span>
            </div>
            <div
              className={`text-[11px] font-semibold mt-1.5 flex items-center gap-1 ${
                urgentSlaCount > 0 ? "text-amber-700" : "text-[#5A5A40]"
              }`}
            >
              {urgentSlaCount > 0 ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" /> {urgentSlaCount} Tiket &gt;24j SLA Urgent
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5" /> Semua SLA Terkendali (&lt;24j)
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. KPI Milestone Tracker: Monthly Tenant Growth & Community Mosque Social Impact */}
      <MosqueKpiMilestoneTracker
        tenants={safeTenants}
        invoices={safeInvoices}
        onNavigateTab={onNavigateTab}
      />

      {/* 3. Smart Endowment Tracker & Interactive Recharts Community Waqf Impact */}
      <SmartEndowmentTracker
        invoices={safeInvoices}
        subscriptions={safeSubscriptions}
        onNavigateTab={onNavigateTab}
      />

      {/* 3. Leaflet Geographic Waqf Distribution Map */}
      <WaqfDistributionMap invoices={safeInvoices} />

      {/* 3b. D3 Waqf Distribution Heatmap across Mosque Locations & Sectors */}
      <WaqfDistributionHeatmap invoices={safeInvoices} tenants={safeTenants} />

      {/* 4. Recent System Activities (24h SLA Urgent Timer) + Local Mosque Affiliation & Quick Registration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent System Activities Feed */}
        <div className="lg:col-span-7 bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 pb-3.5">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
                <Activity className="w-4 h-4" />
                <span>Recent System Activities · SLA Monitor 24 Jam</span>
              </div>
              <h3 className="font-serif font-bold text-base sm:text-lg text-[#2d2d22] mt-0.5">
                Aktivitas Sistem Real-Time & Deteksi Ticket Urgent (&gt;24 Jam)
              </h3>
            </div>
            <div className="text-xs font-mono tabular-nums font-semibold">
              {urgentSlaCount > 0 ? (
                <span className="text-amber-800 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                  {urgentSlaCount} Urgent (&gt;24j Inaktif)
                </span>
              ) : (
                <span className="text-emerald-700">0 Urgent</span>
              )}
            </div>
          </div>

          <div className="divide-y divide-black/5 max-h-[460px] overflow-y-auto pr-1">
            {systemActivities.map((act) => (
              <div key={act.id} className="py-3.5 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {act.isUrgentSla ? (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md text-[11px]">
                        <AlertTriangle className="w-3 h-3 text-amber-700" />
                        Urgent · {act.elapsedHours}j SLA
                      </span>
                    ) : act.status === "pending" ? (
                      <span className="font-semibold text-[#5A5A40] text-[11px] font-mono tabular-nums">
                        Aktif · {act.elapsedHours}j
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-semibold text-[11px] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Selesai
                      </span>
                    )}
                    <span className="text-[11px] text-[#72725e] font-mono">{act.actorOrTenant}</span>
                  </div>

                  <div className="font-semibold text-[#2d2d22] leading-snug">{act.title}</div>
                  <div className="text-[11px] text-[#626252]">{act.description}</div>
                </div>

                <div className="text-right shrink-0 space-y-1.5">
                  <div className="text-[11px] font-mono text-[#72725e]">{act.displayTime}</div>
                  {act.sourceMailId && act.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => onTouchMailActivity(act.sourceMailId!)}
                      className="px-2.5 py-1 rounded-lg bg-[#5A5A40] hover:bg-[#484833] text-white font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                    >
                      Tindak Lanjuti
                    </button>
                  )}
                  {act.sourceTicketId && act.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => onUpdateTicketStatus(act.sourceTicketId!, "resolved")}
                      className="px-2.5 py-1 rounded-lg border border-[#5A5A40]/30 text-[#5A5A40] hover:bg-[#f5f2ed] font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                    >
                      Selesaikan
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Masjid / Komunitas Lokal Affiliation Directory & Quick Registration */}
        <div className="lg:col-span-5 bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-5">
          <div className="space-y-1 border-b border-black/5 pb-3.5">
            <div className="text-xs font-semibold text-[#5A5A40] flex items-center gap-1.5">
              <Building2 className="w-4 h-4" />
              <span>Afiliasi Masjid / Komunitas Lokal</span>
            </div>
            <h3 className="font-serif font-bold text-base sm:text-lg text-[#2d2d22]">
              Direktori & Registrasi Cepat Komunitas Masjid
            </h3>
          </div>

          {/* Filter by Mosque Community */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="font-semibold text-[#2d2d22]">Filter Masjid / Komunitas Lokal:</label>
              <span className="font-mono tabular-nums text-[11px] text-[#72725e]">
                {mosqueFilteredTenants.length} Tenant
              </span>
            </div>
            <select
              value={selectedMosqueFilter}
              onChange={(e) => setSelectedMosqueFilter(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-black/15 bg-[#fafaf7] text-xs font-medium text-[#2d2d22]"
            >
              <option value="All">Semua Masjid / Komunitas Lokal</option>
              {MOSQUE_COMMUNITIES_LIST.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <div className="divide-y divide-black/5 max-h-[175px] overflow-y-auto border border-black/5 rounded-xl px-3">
              {mosqueFilteredTenants.map((t) => (
                <div key={t.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#2d2d22] truncate">{t.companyName}</div>
                    <div className="text-[11px] text-[#72725e] truncate">
                      {t.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0]}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[#5A5A40] shrink-0">{t.id}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Registration with Mosque Affiliation */}
          <form onSubmit={handleQuickRegister} className="space-y-2.5 pt-3 border-t border-black/5 text-xs">
            <div className="font-bold text-[#2d2d22] flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-[#5A5A40]" />
              <span>Daftarkan Tenant Baru dengan Afiliasi Masjid</span>
            </div>

            {quickSuccessMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-medium">
                {quickSuccessMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Nama Usaha / PT / UMKM"
                value={quickCompanyName}
                onChange={(e) => setQuickCompanyName(e.target.value)}
                className="p-2 rounded-xl border border-black/15"
              />
              <input
                type="text"
                required
                placeholder="Nama Pimpinan / PIC"
                value={quickRepName}
                onChange={(e) => setQuickRepName(e.target.value)}
                className="p-2 rounded-xl border border-black/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="email"
                placeholder="Email (opsional)"
                value={quickEmail}
                onChange={(e) => setQuickEmail(e.target.value)}
                className="p-2 rounded-xl border border-black/15"
              />
              <input
                type="text"
                placeholder="No. WhatsApp PIC"
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                className="p-2 rounded-xl border border-black/15"
              />
            </div>

            <div>
              <select
                value={quickMosque}
                onChange={(e) => setQuickMosque(e.target.value)}
                className="w-full p-2 rounded-xl border border-black/15 bg-white"
              >
                {MOSQUE_COMMUNITIES_LIST.map((m) => (
                  <option key={m} value={m}>
                    Afiliasi: {m}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#5A5A40] hover:bg-[#484833] text-white font-bold rounded-full cursor-pointer transition-all"
            >
              Simpan & Afiliasikan Tenant
            </button>
          </form>
        </div>
      </div>

      {/* 5. Asset Ledger & Automated Maintenance Request System */}
      <AssetLedger
        assets={safeAssets}
        tickets={safeTickets}
        onUpdateAssetCondition={onUpdateAssetCondition}
        onUpdateTicketStatus={onUpdateTicketStatus}
      />

      {/* 6. Gotong Royong Forum & VirtualOffice 4.0 Ecosystem Bridges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#f5f2ed] rounded-[24px] border border-[#5A5A40]/20 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#5A5A40] flex items-center gap-1.5">
              <Handshake className="w-4 h-4" />
              <span>Gotong Royong Resource Exchange</span>
            </div>
            <h3 className="font-serif font-bold text-lg text-[#2d2d22]">
              Forum Kolaborasi & Pertukaran Sumber Daya Tenant UMKM
            </h3>
            <p className="text-xs text-[#626252] leading-relaxed">
              Tukar manfaat jam ruang rapat, peralatan kantor, dan kapasitas kargo logistik antar UMKM terverifikasi syariah di bawah Akad Ariyah & Tabarru&apos;.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => onNavigateTab("collaboration_forum")}
              className="px-5 py-2.5 bg-[#5A5A40] hover:bg-[#484833] text-white text-xs font-bold rounded-full inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Buka Forum Gotong Royong</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-[#383827] text-white rounded-[24px] border border-[#5A5A40]/40 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#E4E3DA] flex items-center gap-1.5">
              <Globe2 className="w-4 h-4" />
              <span>VirtualOffice 4.0 · 800.000+ Masjid</span>
            </div>
            <h3 className="font-serif font-bold text-lg text-white">
              Jaringan Multi-Portal Masjid & Global TECS Islamicity
            </h3>
            <p className="text-xs text-[#E4E3DA]/90 leading-relaxed">
              Terhubung dengan program inkubasi UKM Masjid di 8.000 kecamatan serta pelatihan jarak jauh Global TECS untuk peningkatan daya saing global.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => onNavigateTab("voffice_4")}
              className="px-5 py-2.5 bg-[#f5f5f0] hover:bg-white text-[#2d2d22] text-xs font-bold rounded-full inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Jelajahi Ekosistem 4.0</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 7. Quick Access Matrix to 8 SOP Functions */}
      <div className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#f5f2ed] text-[#5A5A40] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <h3 className="font-serif font-bold text-[#2d2d22] text-base sm:text-lg">
              Akses Cepat 8 Alur Kerja & SOP Standar Operasional V-Office
            </h3>
          </div>
          <button
            onClick={() => onNavigateTab("sop_hub")}
            className="text-xs font-semibold text-[#5A5A40] hover:text-[#383827] flex items-center gap-1 cursor-pointer"
          >
            Lihat Semua SOP <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {safeSopModules.map((sop) => (
            <div
              key={sop.id}
              onClick={() => onNavigateTab("sop_hub")}
              className="p-4 rounded-[18px] border border-black/5 hover:border-[#5A5A40]/30 hover:bg-[#f5f2ed]/50 transition-all cursor-pointer flex flex-col justify-between group bg-white"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold font-mono text-[#5A5A40]">{sop.code}</span>
                  <span className="text-[#72725e] font-mono tabular-nums">
                    {(sop.steps || []).length} Langkah
                  </span>
                </div>
                <h4 className="font-serif font-bold text-[#2d2d22] text-xs sm:text-sm line-clamp-1">
                  {sop.title}
                </h4>
                <p className="text-[11px] text-[#72725e] line-clamp-2 leading-relaxed">
                  {sop.summary || ""}
                </p>
              </div>

              <div className="pt-2.5 mt-2.5 border-t border-black/5 flex items-center justify-between text-[10px] text-[#5A5A40] font-medium">
                <span>{(sop.shariaReference || "").split(":")[0]}</span>
                <span className="text-[#A8A890] group-hover:text-[#5A5A40] transition-colors">➔</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 8. Mailroom & Facility Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#5A5A40]" />
              <h3 className="font-serif font-bold text-[#2d2d22] text-base">
                Surat & Paket Terbaru di Smart Locker
              </h3>
            </div>
            <button
              onClick={() => onNavigateTab("mailroom")}
              className="text-xs text-[#5A5A40] font-semibold hover:underline cursor-pointer"
            >
              Buka Mailroom
            </button>
          </div>

          <div className="divide-y divide-black/5 text-xs">
            {safeMails.slice(0, 3).map((m) => (
              <div key={m.id} className="py-3 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#2d2d22]">{m.tenantName}</span>
                    <span className="text-[11px] font-mono text-[#5A5A40]">· {m.lockerNumber}</span>
                  </div>
                  <div className="text-[#626252] text-[11px] mt-0.5 line-clamp-1">
                    Dari: {m.sender} ({m.senderType})
                  </div>
                  <div className="text-[#72725e] text-[10px] mt-0.5">{m.subject}</div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[11px] font-semibold text-[#5A5A40]">{m.urgency}</div>
                  <div className="text-[10px] text-[#72725e] mt-0.5 font-mono">{m.receivedTime}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-[24px] border border-black/5 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#5A5A40]" />
              <h3 className="font-serif font-bold text-[#2d2d22] text-base">
                Jadwal Penggunaan Ruang Rapat
              </h3>
            </div>
            <button
              onClick={() => onNavigateTab("facility_booking")}
              className="text-xs text-[#5A5A40] font-semibold hover:underline cursor-pointer"
            >
              Kelola Jadwal
            </button>
          </div>

          <div className="divide-y divide-black/5 text-xs">
            {safeBookings.slice(0, 3).map((b) => (
              <div key={b.id} className="py-3 flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#2d2d22]">{b.roomName}</div>
                  <div className="text-[#626252] text-[11px] mt-0.5">
                    Penyewa: <strong className="text-[#5A5A40]">{b.tenantName}</strong> · {b.purpose}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono font-bold text-[#5A5A40] text-[11px]">
                    {b.startTime} - {b.endTime}
                  </div>
                  <div className="text-[10px] text-[#72725e] mt-0.5">{b.date}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
