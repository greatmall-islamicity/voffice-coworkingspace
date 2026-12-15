import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Tenant } from "../types";
import { MOSQUE_COMMUNITIES_LIST } from "../data/mockData";
import {
  QrCode,
  Download,
  Copy,
  Check,
  Printer,
  ShieldCheck,
  UserCheck,
  Building2,
  Calendar,
  Plus,
  Trash2,
  X,
  UserPlus,
  CreditCard,
} from "lucide-react";

export interface IssuedMembershipBadge {
  id: string;
  mode: "tenant" | "guest";
  passCode: string;
  holderName: string;
  holderRoleOrOrg: string;
  companyOrHostName: string;
  mosqueAffiliation: string;
  accessScope: string;
  validPeriod: string;
  theme: "ivory" | "olive";
  issuedAtDisplay: string;
  payload: string;
  tenantId?: string;
}

interface MembershipBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenants: Tenant[];
  preSelectedTenant?: Tenant | null;
}

const STORAGE_KEY = "ivo_issued_qr_badges_v1";

export const MembershipBadgeModal: React.FC<MembershipBadgeModalProps> = ({
  isOpen,
  onClose,
  tenants = [],
  preSelectedTenant = null,
}) => {
  const safeTenants = Array.isArray(tenants) ? tenants : [];

  const [badgeMode, setBadgeMode] = useState<"tenant" | "guest">("tenant");
  const [cardTheme, setCardTheme] = useState<"ivory" | "olive">("ivory");

  // Tenant Member Pass fields
  const [selectedTenantId, setSelectedTenantId] = useState<string>(
    preSelectedTenant?.id || safeTenants[0]?.id || ""
  );
  const [memberName, setMemberName] = useState<string>(
    preSelectedTenant?.representativeName || safeTenants[0]?.representativeName || ""
  );
  const [memberRole, setMemberRole] = useState<string>("Direktur / Penanggung Jawab");
  const [memberAccessScope, setMemberAccessScope] = useState<string>(
    "Co-Working Hub & Ruang Rapat"
  );

  // Guest / Visitor Pass fields
  const [guestName, setGuestName] = useState<string>("Hendra Kusuma");
  const [guestOrg, setGuestOrg] = useState<string>("PT Amanah Logistik Nusantara");
  const [hostTenantId, setHostTenantId] = useState<string>(
    preSelectedTenant?.id || safeTenants[0]?.id || "HUB_MGMT"
  );
  const [guestAccessScope, setGuestAccessScope] = useState<string>("Tamu Rapat Tenant");
  const [visitDate, setVisitDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [visitWindow, setVisitWindow] = useState<string>("08:00 - 17:00 WIB");
  const [guestPassSeq, setGuestPassSeq] = useState<number>(101);

  // QR Rendering & Feedback
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [issuedFeedback, setIssuedFeedback] = useState<string | null>(null);
  const [issuedBadges, setIssuedBadges] = useState<IssuedMembershipBadge[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage read error
    }
    return [];
  });

  // Sync when modal opens with a preSelectedTenant
  useEffect(() => {
    if (isOpen && preSelectedTenant) {
      setBadgeMode("tenant");
      setSelectedTenantId(preSelectedTenant.id);
      setMemberName(preSelectedTenant.representativeName);
      setMemberRole("Direktur / Penanggung Jawab");
      setHostTenantId(preSelectedTenant.id);
      setIssuedFeedback(null);
    } else if (isOpen && !selectedTenantId && safeTenants[0]) {
      setSelectedTenantId(safeTenants[0].id);
      setMemberName(safeTenants[0].representativeName);
    }
  }, [isOpen, preSelectedTenant, safeTenants]);

  // Persist issued badges
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(issuedBadges.slice(0, 12)));
    } catch {
      // ignore storage write error
    }
  }, [issuedBadges]);

  const activeTenant = useMemo(
    () => safeTenants.find((t) => t.id === selectedTenantId) || safeTenants[0],
    [safeTenants, selectedTenantId]
  );

  const hostTenant = useMemo(
    () => safeTenants.find((t) => t.id === hostTenantId) || null,
    [safeTenants, hostTenantId]
  );

  const handleSelectTenant = (nextId: string) => {
    setSelectedTenantId(nextId);
    const found = safeTenants.find((t) => t.id === nextId);
    if (found) {
      setMemberName(found.representativeName);
    }
  };

  // Compute deterministic badge specification & QR payload compatible with FacilityQrCheckInPanel
  const badgeSpec = useMemo(() => {
    if (badgeMode === "tenant" && activeTenant) {
      const cleanId = activeTenant.id.replace(/[^A-Za-z0-9]/g, "");
      const holder = memberName.trim() || activeTenant.representativeName;
      const isPrimaryRep =
        holder.toLowerCase() === activeTenant.representativeName.toLowerCase();
      const initials = holder
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("")
        .slice(0, 3);
      const passCode = isPrimaryRep
        ? `IVO-PASS-${cleanId}`
        : `IVO-PASS-${cleanId}-${initials || "MBR"}`;

      const mosque = activeTenant.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0];
      const payload = JSON.stringify({
        sys: "ISLAMICITY_VO_CHECKIN",
        type: "coworking_desk_pass",
        badgeCategory: "Tenant Member",
        passCode,
        tenantId: activeTenant.id,
        memberName: holder,
        memberRole: memberRole.trim() || "Anggota Tenant",
        companyName: activeTenant.companyName,
        mosqueCommunity: mosque,
        accessScope: memberAccessScope,
        validUntil: activeTenant.endDate,
        room: "Hot Desk Coworking Area",
      });

      return {
        mode: "tenant" as const,
        passCode,
        holderName: holder,
        holderRoleOrOrg: memberRole.trim() || "Anggota Terdaftar",
        companyOrHostName: activeTenant.companyName,
        packageOrCategory: activeTenant.packageType,
        mosqueAffiliation: mosque,
        accessScope: memberAccessScope,
        validPeriod: `${activeTenant.startDate} s/d ${activeTenant.endDate}`,
        verificationText: activeTenant.shariaComplianceVerified
          ? "KYC Sah · Halal Verified"
          : "KYC Terdaftar",
        tenantId: activeTenant.id,
        payload,
      };
    }

    const compactDate = (visitDate || new Date().toISOString().split("T")[0]).replace(/-/g, "");
    const passCode = `IVO-GUEST-${compactDate.slice(2)}-${guestPassSeq}`;
    const hostName = hostTenant
      ? hostTenant.companyName
      : "Pengelola Hub & Takmir Masjid Agung";
    const mosque = hostTenant?.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0];
    const resolvedGuestName = guestName.trim() || "Tamu Pengunjung Hub";

    const payload = JSON.stringify({
      sys: "ISLAMICITY_VO_CHECKIN",
      type: "coworking_desk_pass",
      badgeCategory: "Guest Visitor",
      passCode,
      tenantId: hostTenant?.id || safeTenants[0]?.id || "TNT-001",
      memberName: `${resolvedGuestName} (Tamu)`,
      memberRole: `${guestAccessScope} · ${guestOrg.trim() || "Eksternal"}`,
      hostCompany: hostName,
      mosqueCommunity: mosque,
      validDate: visitDate,
      validWindow: visitWindow,
      room: "Hot Desk Coworking Area",
    });

    return {
      mode: "guest" as const,
      passCode,
      holderName: resolvedGuestName,
      holderRoleOrOrg: guestOrg.trim() || "Pengunjung / Mitra Eksternal",
      companyOrHostName: `Host: ${hostName}`,
      packageOrCategory: guestAccessScope,
      mosqueAffiliation: mosque,
      accessScope: `${guestAccessScope} (${visitWindow})`,
      validPeriod: `${visitDate} · ${visitWindow}`,
      verificationText: "Visitor Pass Terverifikasi Host",
      tenantId: hostTenant?.id,
      payload,
    };
  }, [
    badgeMode,
    activeTenant,
    memberName,
    memberRole,
    memberAccessScope,
    guestName,
    guestOrg,
    hostTenant,
    guestAccessScope,
    visitDate,
    visitWindow,
    guestPassSeq,
    safeTenants,
  ]);

  // Generate QR image whenever badgeSpec updates
  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(badgeSpec.payload, {
      width: 280,
      margin: 2,
      color: { dark: "#2d2d22", light: "#ffffff" },
      errorCorrectionLevel: "M",
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("Membership QR generation error:", err));
  }, [badgeSpec.payload, isOpen]);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(badgeSpec.passCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleIssueAndSaveBadge = () => {
    const nowDisplay = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const newIssued: IssuedMembershipBadge = {
      id: `BDG-${Date.now().toString().slice(-5)}`,
      mode: badgeSpec.mode,
      passCode: badgeSpec.passCode,
      holderName: badgeSpec.holderName,
      holderRoleOrOrg: badgeSpec.holderRoleOrOrg,
      companyOrHostName: badgeSpec.companyOrHostName,
      mosqueAffiliation: badgeSpec.mosqueAffiliation,
      accessScope: badgeSpec.accessScope,
      validPeriod: badgeSpec.validPeriod,
      theme: cardTheme,
      issuedAtDisplay: `${nowDisplay} WIB`,
      payload: badgeSpec.payload,
      tenantId: badgeSpec.tenantId,
    };

    setIssuedBadges((prev) => [
      newIssued,
      ...prev.filter((b) => b.passCode !== newIssued.passCode),
    ]);

    if (badgeMode === "guest") {
      setGuestPassSeq((s) => s + 1);
    }

    setIssuedFeedback(
      `Badge ${newIssued.passCode} atas nama ${newIssued.holderName} diterbitkan dan siap diunduh.`
    );
  };

  const handleDownloadQrOnly = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `${badgeSpec.passCode}-QR.png`;
    link.click();
  };

  const handleDownloadBadgeCardPng = () => {
    if (!qrDataUrl) return;
    const width = 680;
    const height = 980;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isOlive = cardTheme === "olive";
    const bg = isOlive ? "#2d2d22" : "#faf9f5";
    const surface = isOlive ? "#383827" : "#ffffff";
    const borderCol = isOlive ? "rgba(255,255,255,0.14)" : "rgba(45,45,34,0.12)";
    const textPrimary = isOlive ? "#f5f5f0" : "#2d2d22";
    const textMuted = isOlive ? "#c9c8ba" : "#626252";
    const accent = isOlive ? "#d5d3c1" : "#5A5A40";

    // Card Canvas Background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Outer hairline frame
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    // Header bar
    ctx.fillStyle = isOlive ? "#232319" : "#5A5A40";
    ctx.fillRect(24, 24, width - 48, 132);

    ctx.fillStyle = "#f5f5f0";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText("Islamicity Virtual Office", 54, 78);

    ctx.fillStyle = "rgba(245,245,240,0.82)";
    ctx.font = "600 15px sans-serif";
    ctx.fillText("Sharia Co-Working Hub · Kartu Akses Digital", 54, 108);

    ctx.fillStyle = "#E4E3DA";
    ctx.font = "bold 13px monospace";
    ctx.fillText(
      badgeSpec.mode === "tenant" ? "TENANT MEMBER PASS" : "VISITOR / GUEST PASS",
      54,
      136
    );

    // Holder Identity Block
    ctx.fillStyle = textPrimary;
    ctx.font = "bold 32px Georgia, serif";
    ctx.fillText(badgeSpec.holderName.slice(0, 32), 54, 214);

    ctx.fillStyle = accent;
    ctx.font = "600 18px sans-serif";
    ctx.fillText(badgeSpec.holderRoleOrOrg.slice(0, 44), 54, 246);

    ctx.fillStyle = textMuted;
    ctx.font = "500 16px sans-serif";
    ctx.fillText(badgeSpec.companyOrHostName.slice(0, 48), 54, 276);

    // Divider
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(54, 304);
    ctx.lineTo(width - 54, 304);
    ctx.stroke();

    // QR Code Container
    const qrBoxSize = 316;
    const qrX = (width - qrBoxSize) / 2;
    const qrY = 332;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(qrX, qrY, qrBoxSize, qrBoxSize);
    ctx.strokeStyle = borderCol;
    ctx.strokeRect(qrX, qrY, qrBoxSize, qrBoxSize);

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, qrX + 18, qrY + 18, qrBoxSize - 36, qrBoxSize - 36);

      // Pass Code
      ctx.fillStyle = textMuted;
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.fillText("TOKEN AKSES DIGITAL", width / 2, 686);

      ctx.fillStyle = textPrimary;
      ctx.font = "bold 26px monospace";
      ctx.fillText(badgeSpec.passCode, width / 2, 720);

      // Detail panel
      ctx.textAlign = "left";
      ctx.fillStyle = surface;
      ctx.fillRect(54, 752, width - 108, 146);
      ctx.strokeStyle = borderCol;
      ctx.strokeRect(54, 752, width - 108, 146);

      const rows = [
        ["Akses Fasilitas", badgeSpec.accessScope],
        ["Komunitas Masjid", badgeSpec.mosqueAffiliation],
        ["Masa Berlaku", badgeSpec.validPeriod],
      ];

      rows.forEach(([label, val], idx) => {
        const y = 788 + idx * 38;
        ctx.fillStyle = textMuted;
        ctx.font = "500 14px sans-serif";
        ctx.fillText(label, 74, y);

        ctx.fillStyle = textPrimary;
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(String(val).slice(0, 38), width - 74, y);
        ctx.textAlign = "left";
      });

      // Footer Verification
      ctx.fillStyle = accent;
      ctx.font = "bold 14px sans-serif";
      ctx.fillText(badgeSpec.verificationText, 54, 932);

      ctx.fillStyle = textMuted;
      ctx.font = "13px monospace";
      ctx.textAlign = "right";
      ctx.fillText("Pindai di Terminal Check-In", width - 54, 932);

      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `Badge-${badgeSpec.passCode}.png`;
      a.click();
    };
    qrImg.src = qrDataUrl;
  };

  const handleLoadIssuedBadge = (badge: IssuedMembershipBadge) => {
    setCardTheme(badge.theme);
    if (badge.mode === "tenant") {
      setBadgeMode("tenant");
      if (badge.tenantId) setSelectedTenantId(badge.tenantId);
      setMemberName(badge.holderName);
      setMemberRole(badge.holderRoleOrOrg);
      setMemberAccessScope(badge.accessScope);
    } else {
      setBadgeMode("guest");
      setGuestName(badge.holderName);
      setGuestOrg(badge.holderRoleOrOrg);
      if (badge.tenantId) setHostTenantId(badge.tenantId);
    }
    setIssuedFeedback(`Menampilkan ulang badge ${badge.passCode}.`);
  };

  const handleDeleteIssuedBadge = (id: string) => {
    setIssuedBadges((prev) => prev.filter((b) => b.id !== id));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-[28px] max-w-5xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl border border-black/10">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[#626252]">
              <QrCode className="w-4 h-4 text-[#5A5A40]" />
              <span>Kredensial Akses Digital</span>
              <span aria-hidden="true">·</span>
              <span>Terintegrasi dengan Terminal QR Check-In</span>
            </div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2d2d22]">
              Generator Badge Keanggotaan Digital QR (Tenant & Tamu)
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup modal generator badge"
            className="w-9 h-9 rounded-full border border-black/10 hover:bg-[#f5f2ed] text-[#626252] hover:text-[#2d2d22] flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Configurator & Issued History */}
          <div className="lg:col-span-6 space-y-5">
            {/* Segmented Mode Switch */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#2d2d22]">
                Jenis Pemegang Badge:
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#f5f5f0] rounded-xl border border-black/10">
                <button
                  type="button"
                  onClick={() => {
                    setBadgeMode("tenant");
                    setIssuedFeedback(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    badgeMode === "tenant"
                      ? "bg-[#5A5A40] text-white"
                      : "text-[#5A5A40] hover:bg-white"
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Anggota Tenant</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBadgeMode("guest");
                    setIssuedFeedback(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    badgeMode === "guest"
                      ? "bg-[#5A5A40] text-white"
                      : "text-[#5A5A40] hover:bg-white"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Tamu & Visitor</span>
                </button>
              </div>
            </div>

            {badgeMode === "tenant" ? (
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-[#2d2d22] mb-1">
                    Perusahaan Tenant Terdaftar:
                  </label>
                  <select
                    value={activeTenant?.id || ""}
                    onChange={(e) => handleSelectTenant(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22] font-medium"
                  >
                    {safeTenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.companyName} ({t.id}) · {t.packageType}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#2d2d22] mb-1">
                      Nama Pemegang Kartu:
                    </label>
                    <input
                      type="text"
                      value={memberName}
                      onChange={(e) => setMemberName(e.target.value)}
                      placeholder="Nama lengkap anggota"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#2d2d22] mb-1">
                      Jabatan / Peran Tim:
                    </label>
                    <input
                      type="text"
                      value={memberRole}
                      onChange={(e) => setMemberRole(e.target.value)}
                      placeholder="Contoh: Direktur Operasional"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#2d2d22] mb-1">
                    Cakupan Akses Fasilitas:
                  </label>
                  <select
                    value={memberAccessScope}
                    onChange={(e) => setMemberAccessScope(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
                  >
                    <option value="Co-Working Hub & Ruang Rapat">
                      Co-Working Hub & Ruang Rapat
                    </option>
                    <option value="Akses Penuh Hub & Studio Podcast">
                      Akses Penuh Hub & Studio Podcast
                    </option>
                    <option value="Mailroom & Hot Desk Area">Mailroom & Hot Desk Area</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#2d2d22] mb-1">
                      Nama Tamu / Pengunjung:
                    </label>
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Contoh: Hendra Kusuma"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#2d2d22] mb-1">
                      Instansi / Perusahaan Tamu:
                    </label>
                    <input
                      type="text"
                      value={guestOrg}
                      onChange={(e) => setGuestOrg(e.target.value)}
                      placeholder="Contoh: PT Amanah Logistik"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#2d2d22] mb-1">
                    Tenant Penjamin (Host Kunjungan):
                  </label>
                  <select
                    value={hostTenantId}
                    onChange={(e) => setHostTenantId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
                  >
                    {safeTenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.companyName} (PIC: {t.representativeName})
                      </option>
                    ))}
                    <option value="HUB_MGMT">Pengelola Hub & Takmir Masjid Agung</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[#2d2d22] mb-1">
                      Kategori Akses:
                    </label>
                    <select
                      value={guestAccessScope}
                      onChange={(e) => setGuestAccessScope(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22]"
                    >
                      <option value="Tamu Rapat Tenant">Tamu Rapat Tenant</option>
                      <option value="Co-Working Day Guest">Co-Working Day Guest</option>
                      <option value="Mitra Komunitas Masjid">Mitra Komunitas Masjid</option>
                      <option value="Audit & Legalitas">Audit & Legalitas</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#2d2d22] mb-1">
                      Tanggal Kunjungan:
                    </label>
                    <input
                      type="date"
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#2d2d22] mb-1">
                      Jam Berlaku:
                    </label>
                    <input
                      type="text"
                      value={visitWindow}
                      onChange={(e) => setVisitWindow(e.target.value)}
                      placeholder="08:00 - 17:00 WIB"
                      className="w-full px-3 py-2.5 rounded-xl border border-black/15 bg-white text-[#2d2d22] font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Theme Selector & Issue Button */}
            <div className="pt-2 border-t border-black/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#2d2d22]">Tampilan Kartu Badge:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCardTheme("ivory")}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                      cardTheme === "ivory"
                        ? "bg-[#f5f2ed] text-[#2d2d22] border-[#5A5A40]"
                        : "bg-white text-[#626252] border-black/10 hover:bg-[#f5f5f0]"
                    }`}
                  >
                    Klasik Ivory
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardTheme("olive")}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                      cardTheme === "olive"
                        ? "bg-[#2d2d22] text-white border-[#2d2d22]"
                        : "bg-white text-[#626252] border-black/10 hover:bg-[#f5f5f0]"
                    }`}
                  >
                    Eksekutif Zaitun
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleIssueAndSaveBadge}
                className="w-full py-2.5 px-4 bg-[#5A5A40] hover:bg-[#484833] text-white text-xs font-bold rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Terbitkan & Arsipkan Badge Digital Ini</span>
              </button>

              {issuedFeedback && (
                <div className="p-3 rounded-xl bg-[#eef5ed] border border-[#2f6629]/20 text-[#2f6629] text-xs font-medium flex items-start gap-2">
                  <UserCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{issuedFeedback}</span>
                </div>
              )}
            </div>

            {/* Issued Badges History */}
            <div className="pt-3 border-t border-black/10 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-serif font-bold text-[#2d2d22]">
                  Riwayat Badge Terbit ({issuedBadges.length})
                </span>
                <span className="text-[11px] text-[#72725e]">
                  Klik item untuk memuat ulang QR
                </span>
              </div>

              {issuedBadges.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#fafaf7] border border-black/10 text-xs text-[#626252]">
                  Belum ada badge yang diarsipkan sesi ini. Klik{" "}
                  <strong>Terbitkan & Arsipkan Badge Digital Ini</strong> untuk menyimpan kartu
                  tenant atau visitor pass.
                </div>
              ) : (
                <div className="divide-y divide-black/5 border border-black/10 rounded-xl overflow-hidden bg-white max-h-52 overflow-y-auto">
                  {issuedBadges.map((b) => (
                    <div
                      key={b.id}
                      onClick={() => handleLoadIssuedBadge(b)}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-[#f5f2ed]/60 cursor-pointer text-xs transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#2d2d22] truncate">
                            {b.holderName}
                          </span>
                          <span className="text-[11px] text-[#72725e] shrink-0">
                            {b.mode === "tenant" ? "Tenant" : "Tamu"}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#626252] font-mono tabular-nums truncate">
                          {b.passCode} · {b.issuedAtDisplay}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteIssuedBadge(b.id);
                        }}
                        aria-label={`Hapus badge ${b.passCode}`}
                        className="p-1.5 rounded-lg text-[#72725e] hover:text-[#9b2c2c] hover:bg-[#fdf2f2] transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Live Digital Badge Preview & Export */}
          <div className="lg:col-span-6 space-y-4">
            <div
              className={`rounded-[24px] border overflow-hidden transition-colors ${
                cardTheme === "olive"
                  ? "bg-[#2d2d22] text-[#f5f5f0] border-[#2d2d22]"
                  : "bg-[#faf9f5] text-[#2d2d22] border-black/15"
              }`}
            >
              {/* Credential Header Band */}
              <div
                className={`px-6 py-5 flex items-start justify-between gap-3 ${
                  cardTheme === "olive"
                    ? "bg-[#232319] border-b border-white/10"
                    : "bg-[#5A5A40] text-white"
                }`}
              >
                <div>
                  <div className="font-serif font-bold text-base tracking-tight">
                    Islamicity Virtual Office
                  </div>
                  <div className="text-[11px] opacity-85">
                    Sharia Co-Working Hub · Kartu Akses Digital
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold tracking-wider uppercase opacity-90 text-right shrink-0">
                  {badgeSpec.mode === "tenant" ? "TENANT MEMBER" : "VISITOR PASS"}
                </span>
              </div>

              {/* Credential Body */}
              <div className="p-6 space-y-5">
                <div className="space-y-1">
                  <div className="font-serif text-xl font-bold leading-snug">
                    {badgeSpec.holderName}
                  </div>
                  <div
                    className={`text-xs font-semibold ${
                      cardTheme === "olive" ? "text-[#d5d3c1]" : "text-[#5A5A40]"
                    }`}
                  >
                    {badgeSpec.holderRoleOrOrg}
                  </div>
                  <div className="text-xs opacity-75 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{badgeSpec.companyOrHostName}</span>
                  </div>
                </div>

                {/* Scannable QR Display */}
                <div className="flex flex-col items-center justify-center py-2 space-y-2.5">
                  <div className="bg-white p-3 rounded-[18px] border border-black/10">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Badge ${badgeSpec.passCode}`}
                        className="w-44 h-44 object-contain"
                      />
                    ) : (
                      <div className="w-44 h-44 flex items-center justify-center text-xs text-[#626252]">
                        Membuat QR...
                      </div>
                    )}
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] font-mono uppercase tracking-wider opacity-70">
                      TOKEN AKSES DIGITAL
                    </div>
                    <div className="font-mono text-base font-bold tracking-wider tabular-nums">
                      {badgeSpec.passCode}
                    </div>
                  </div>
                </div>

                {/* Metadata Grid (Clean Unboxed Hairline Rows) */}
                <div
                  className={`rounded-2xl border p-4 space-y-2 text-xs ${
                    cardTheme === "olive"
                      ? "bg-[#383827] border-white/10"
                      : "bg-white border-black/10"
                  }`}
                >
                  <div className="flex justify-between gap-3 py-1 border-b border-current/10">
                    <span className="opacity-70 shrink-0">Akses Fasilitas</span>
                    <span className="font-semibold text-right">{badgeSpec.accessScope}</span>
                  </div>
                  <div className="flex justify-between gap-3 py-1 border-b border-current/10">
                    <span className="opacity-70 shrink-0">Komunitas Masjid</span>
                    <span className="font-semibold text-right">{badgeSpec.mosqueAffiliation}</span>
                  </div>
                  <div className="flex justify-between gap-3 py-1">
                    <span className="opacity-70 shrink-0 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Masa Berlaku
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-right">
                      {badgeSpec.validPeriod}
                    </span>
                  </div>
                </div>

                {/* Verification Footer */}
                <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
                  <span
                    className={`font-semibold flex items-center gap-1.5 ${
                      cardTheme === "olive" ? "text-[#d5d3c1]" : "text-[#5A5A40]"
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{badgeSpec.verificationText}</span>
                  </span>
                  <span className="font-mono opacity-70">Pindai di Terminal Check-In</span>
                </div>
              </div>
            </div>

            {/* Export & Utility Action Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <button
                type="button"
                onClick={handleDownloadBadgeCardPng}
                className="sm:col-span-2 py-2.5 px-4 bg-[#5A5A40] hover:bg-[#484833] text-white font-bold rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Kartu Badge (PNG)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadQrOnly}
                className="py-2.5 px-3 bg-white hover:bg-[#f5f2ed] text-[#5A5A40] border border-[#5A5A40]/25 font-bold rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR Saja</span>
              </button>

              <button
                type="button"
                onClick={handleCopyCode}
                className="py-2.5 px-3 bg-white hover:bg-[#f5f2ed] text-[#5A5A40] border border-[#5A5A40]/25 font-bold rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#2f6629]" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Kode</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => window.print()}
                className="text-xs font-semibold text-[#626252] hover:text-[#2d2d22] flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Badge / Simpan PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
