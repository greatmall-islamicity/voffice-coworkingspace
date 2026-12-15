import React, { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  CheckInAttendanceLog,
  FacilityBooking as FacilityBookingType,
  Tenant,
} from "../types";
import {
  exportAttendanceToCsv,
  exportAttendanceToOfficialExcel,
} from "../utils/exportAttendanceReport";
import {
  QrCode,
  ScanLine,
  Camera,
  CameraOff,
  CheckCircle2,
  LogOut,
  Download,
  Copy,
  Check,
  Search,
  Users,
  Clock,
  AlertTriangle,
  UserCheck,
  Building,
  FileSpreadsheet,
} from "lucide-react";

interface RoomCatalogItem {
  name: FacilityBookingType["roomName"];
  capacity: number;
  ratePerHour: number;
  tag: string;
}

interface FacilityQrCheckInPanelProps {
  bookings: FacilityBookingType[];
  tenants: Tenant[];
  attendanceLogs: CheckInAttendanceLog[];
  roomsCatalog: RoomCatalogItem[];
  onCheckIn: (log: CheckInAttendanceLog) => void;
  onCheckOut: (attendanceId: string) => void;
}

type PassGeneratorMode = "booking_qr" | "coworking_pass" | "room_door";

export const FacilityQrCheckInPanel: React.FC<FacilityQrCheckInPanelProps> = ({
  bookings = [],
  tenants = [],
  attendanceLogs = [],
  roomsCatalog = [],
  onCheckIn,
  onCheckOut,
}) => {
  const [passMode, setPassMode] = useState<PassGeneratorMode>("coworking_pass");
  const [selectedTenantId, setSelectedTenantId] = useState<string>(tenants[0]?.id || "");
  const [selectedBookingId, setSelectedBookingId] = useState<string>(bookings[0]?.id || "");
  const [selectedDoorRoom, setSelectedDoorRoom] = useState<FacilityBookingType["roomName"]>(
    "Hot Desk Coworking Area"
  );
  const [memberNameInput, setMemberNameInput] = useState<string>(
    tenants[0]?.representativeName || ""
  );
  const [memberRoleInput, setMemberRoleInput] = useState<string>("Anggota Terdaftar");

  // QR Image State
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState(false);

  // Scanner & Manual Verification State
  const [scanInput, setScanInput] = useState<string>("");
  const [scanFeedback, setScanFeedback] = useState<{
    type: "success" | "warning" | "error";
    message: string;
  } | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Attendance Table Filters & Export Notice
  const [statusFilter, setStatusFilter] = useState<"all" | "checked_in" | "checked_out">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<number | null>(null);

  // Sync member name when switching selected tenant
  useEffect(() => {
    const t = tenants.find((item) => item.id === selectedTenantId);
    if (t) {
      setMemberNameInput(t.representativeName);
    }
  }, [selectedTenantId, tenants]);

  // Active booking & tenant references
  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === selectedTenantId) || tenants[0],
    [tenants, selectedTenantId]
  );
  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedBookingId) || bookings[0],
    [bookings, selectedBookingId]
  );

  // Build deterministic pass code & encoded QR payload
  const qrSpec = useMemo(() => {
    if (passMode === "booking_qr" && selectedBooking) {
      const passCode = `IVO-CHK-${selectedBooking.id.replace(/[^A-Za-z0-9]/g, "")}`;
      const payload = JSON.stringify({
        sys: "ISLAMICITY_VO_CHECKIN",
        type: "booking_qr",
        passCode,
        bookingId: selectedBooking.id,
        tenantId: selectedBooking.tenantId,
        room: selectedBooking.roomName,
        slot: `${selectedBooking.date} ${selectedBooking.startTime}-${selectedBooking.endTime}`,
      });
      return {
        passCode,
        payload,
        title: selectedBooking.roomName,
        subtitle: `${selectedBooking.tenantName} · ${selectedBooking.date} (${selectedBooking.startTime}-${selectedBooking.endTime})`,
      };
    }

    if (passMode === "room_door") {
      const slug = selectedDoorRoom
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "")
        .slice(0, 8);
      const passCode = `IVO-DOOR-${slug}`;
      const payload = JSON.stringify({
        sys: "ISLAMICITY_VO_CHECKIN",
        type: "room_door_scan",
        passCode,
        room: selectedDoorRoom,
      });
      return {
        passCode,
        payload,
        title: selectedDoorRoom,
        subtitle: "Poster QR Pintu Ruangan · Pindai untuk log kehadiran instan",
      };
    }

    const t = selectedTenant;
    const passCode = `IVO-PASS-${(t?.id || "TNT001").replace(/[^A-Za-z0-9]/g, "")}`;
    const payload = JSON.stringify({
      sys: "ISLAMICITY_VO_CHECKIN",
      type: "coworking_desk_pass",
      passCode,
      tenantId: t?.id || "TNT-001",
      memberName: memberNameInput || t?.representativeName || "Anggota Hub",
      room: "Hot Desk Coworking Area",
    });
    return {
      passCode,
      payload,
      title: `${memberNameInput || t?.representativeName || "Anggota"} · Hot Desk Pass`,
      subtitle: `${t?.companyName || "Mitra Tenant"} · Kuota Terpakai ${t?.coworkingDeskQuotaUsed ?? 0}/${t?.coworkingDeskQuotaDays ?? 4} hari`,
    };
  }, [passMode, selectedBooking, selectedDoorRoom, selectedTenant, memberNameInput]);

  // Generate QR image whenever payload updates
  useEffect(() => {
    QRCode.toDataURL(qrSpec.payload, {
      width: 240,
      margin: 2,
      color: { dark: "#2d2d22", light: "#ffffff" },
      errorCorrectionLevel: "M",
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("QR generation failed:", err));
  }, [qrSpec.payload]);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (scanIntervalRef.current !== null) {
      window.clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Browser tidak mendukung akses kamera langsung. Gunakan input kode token atau tombol Check-In Cepat di bawah."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setIsCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);

      const BarcodeDetectorCtor = (window as any).BarcodeDetector;
      if (BarcodeDetectorCtor) {
        const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
        scanIntervalRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              processScannedPayload(barcodes[0].rawValue, "QR Scanner Terminal");
              stopCamera();
            }
          } catch {
            // Ignore frame decode error
          }
        }, 500);
      } else {
        setCameraError(
          "Kamera aktif, namun deteksi QR otomatis tidak tersedia di browser ini. Tempelkan kode QR pada kolom verifikasi atau gunakan tombol Check-In Cepat."
        );
      }
    } catch {
      setCameraError(
        "Izin kamera tidak tersedia atau perangkat tanpa webcam. Gunakan kolom verifikasi kode QR atau tombol simulasi scan instan."
      );
      setIsCameraActive(false);
    }
  };

  // Core Attendance Logger & Duplicate Prevention
  const processScannedPayload = (
    rawInput: string,
    verifiedBy: CheckInAttendanceLog["verifiedBy"] = "QR Scanner Terminal"
  ) => {
    const cleaned = rawInput.trim();
    if (!cleaned) return;

    let parsedType: CheckInAttendanceLog["checkInType"] = "coworking_desk_pass";
    let passCode = cleaned;
    let targetBooking: FacilityBookingType | undefined;
    let targetTenant: Tenant | undefined;
    let facilityName: FacilityBookingType["roomName"] = "Hot Desk Coworking Area";
    let resolvedMemberName = memberNameInput.trim() || "Anggota Terdaftar";

    // Try JSON QR payload first
    try {
      const json = JSON.parse(cleaned);
      if (json && json.passCode) {
        passCode = String(json.passCode);
        if (json.type) parsedType = json.type;
        if (json.bookingId) {
          targetBooking = bookings.find((b) => b.id === json.bookingId);
        }
        if (json.tenantId) {
          targetTenant = tenants.find((t) => t.id === json.tenantId);
        }
        if (json.room) {
          facilityName = json.room;
        }
        if (json.memberName) {
          resolvedMemberName = json.memberName;
        }
      }
    } catch {
      // Plain token string matching (e.g. IVO-CHK-BKG103, BKG-103, IVO-PASS-TNT001, IVO-DOOR-...)
      const upper = cleaned.toUpperCase();
      targetBooking = bookings.find(
        (b) =>
          b.id.toUpperCase() === upper ||
          `IVO-CHK-${b.id.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}` === upper
      );

      if (targetBooking) {
        parsedType = "booking_qr";
        passCode = `IVO-CHK-${targetBooking.id.replace(/[^A-Za-z0-9]/g, "")}`;
        facilityName = targetBooking.roomName;
        targetTenant = tenants.find((t) => t.id === targetBooking?.tenantId);
        resolvedMemberName = targetTenant?.representativeName || targetBooking.tenantName;
      } else if (upper.startsWith("IVO-DOOR-")) {
        parsedType = "room_door_scan";
        const matchedRoom = roomsCatalog.find(
          (r) =>
            `IVO-DOOR-${r.name.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 8)}` === upper
        );
        if (matchedRoom) facilityName = matchedRoom.name;
        targetTenant = selectedTenant;
        resolvedMemberName = memberNameInput.trim() || targetTenant?.representativeName || "Tamu Terdaftar";
      } else {
        targetTenant =
          tenants.find(
            (t) =>
              t.id.toUpperCase() === upper ||
              `IVO-PASS-${t.id.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}` === upper
          ) || selectedTenant;
        if (targetTenant) {
          parsedType = "coworking_desk_pass";
          passCode = `IVO-PASS-${targetTenant.id.replace(/[^A-Za-z0-9]/g, "")}`;
          resolvedMemberName =
            targetTenant.id === selectedTenant?.id && memberNameInput.trim()
              ? memberNameInput.trim()
              : targetTenant.representativeName;
        }
      }
    }

    if (!targetTenant && targetBooking) {
      targetTenant = tenants.find((t) => t.id === targetBooking?.tenantId);
    }
    if (!targetTenant) {
      targetTenant = tenants[0];
    }
    if (!targetTenant) {
      setScanFeedback({
        type: "error",
        message: "Kode QR tidak cocok dengan tenant atau jadwal reservasi aktif.",
      });
      return;
    }

    // Check if already checked in with same active passCode & facility
    const existingActive = attendanceLogs.find(
      (log) =>
        log.status === "checked_in" &&
        log.passCode === passCode &&
        log.facilityName === facilityName
    );
    if (existingActive) {
      setScanFeedback({
        type: "warning",
        message: `${existingActive.memberName} (${existingActive.tenantName}) sudah tercatat hadir di ${facilityName} sejak ${existingActive.checkInTimeDisplay}. Gunakan tombol Check-Out pada tabel di bawah bila sesi telah selesai.`,
      });
      return;
    }

    const now = new Date();
    const timeDisplay =
      now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB";

    const quotaLabel = targetBooking
      ? targetBooking.paidWithQuota
        ? `Kuota Rapat (${targetBooking.startTime}-${targetBooking.endTime})`
        : "Invoice Sesi Ruangan"
      : facilityName === "Hot Desk Coworking Area"
      ? "1 Hari Kuota Coworking"
      : "Akses Pintu Ruangan Terverifikasi";

    const newLog: CheckInAttendanceLog = {
      id: `ATT-${now.getFullYear()}-${String(attendanceLogs.length + 1).padStart(3, "0")}`,
      passCode,
      bookingId: targetBooking?.id,
      tenantId: targetTenant.id,
      tenantName: targetTenant.companyName,
      memberName: resolvedMemberName || targetTenant.representativeName,
      memberRole: memberRoleInput.trim() || "Anggota Hub",
      facilityName,
      checkInType: parsedType,
      checkInTimeISO: now.toISOString(),
      checkInTimeDisplay: timeDisplay,
      status: "checked_in",
      quotaDeductedLabel: quotaLabel,
      verifiedBy,
    };

    onCheckIn(newLog);
    setScanInput("");
    setScanFeedback({
      type: "success",
      message: `Check-In berhasil dicatat pada ${timeDisplay} · ${newLog.memberName} (${newLog.tenantName}) di ${newLog.facilityName}.`,
    });
  };

  // Occupancy & Metrics computed live from attendanceLogs
  const metrics = useMemo(() => {
    const activeLogs = attendanceLogs.filter((l) => l.status === "checked_in");
    const coworkingActive = activeLogs.filter(
      (l) => l.facilityName === "Hot Desk Coworking Area"
    ).length;
    const meetingRoomsActive = activeLogs.filter(
      (l) => l.facilityName !== "Hot Desk Coworking Area"
    ).length;

    return {
      activeCount: activeLogs.length,
      coworkingActive,
      coworkingCapacity: 30,
      meetingRoomsActive,
      totalToday: attendanceLogs.length,
    };
  }, [attendanceLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendanceLogs.filter((log) => {
      if (statusFilter !== "all" && log.status !== statusFilter) return false;
      if (!q) return true;
      return (
        log.memberName.toLowerCase().includes(q) ||
        log.tenantName.toLowerCase().includes(q) ||
        log.facilityName.toLowerCase().includes(q) ||
        log.passCode.toLowerCase().includes(q)
      );
    });
  }, [attendanceLogs, statusFilter, searchQuery]);

  const handleCopyPassCode = () => {
    navigator.clipboard?.writeText(qrSpec.passCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `${qrSpec.passCode}.png`;
    a.click();
  };

  const handleExportCsv = () => {
    const fileName = exportAttendanceToCsv(filteredLogs, "Kehadiran-QR-Islamicity");
    setExportNotice(`Log kehadiran (${filteredLogs.length} baris) berhasil diekspor ke CSV: ${fileName}`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handleExportOfficialExcel = () => {
    const filterDesc =
      statusFilter === "all"
        ? "Semua Status"
        : statusFilter === "checked_in"
        ? "Sedang Hadir"
        : "Selesai / Check-Out";
    const fileName = exportAttendanceToOfficialExcel(
      filteredLogs,
      bookings,
      tenants,
      roomsCatalog,
      {
        filterLabel: searchQuery.trim()
          ? `${filterDesc} · Pencarian: "${searchQuery.trim()}"`
          : filterDesc,
      }
    );
    setExportNotice(
      `Laporan resmi Excel (${filteredLogs.length} log, 3 lembar rekapitulasi) diunduh: ${fileName}`
    );
    setTimeout(() => setExportNotice(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Real-Time Occupancy Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-[20px] border border-black/10 p-4 space-y-1">
          <div className="text-[11px] text-[#72725e] font-medium">Anggota Sedang Hadir</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#5A5A40]">
            {metrics.activeCount}
          </div>
          <div className="text-[11px] text-[#626252]">Tercatat aktif di lokasi hub</div>
        </div>

        <div className="bg-white rounded-[20px] border border-black/10 p-4 space-y-1">
          <div className="text-[11px] text-[#72725e] font-medium">Okupansi Hot Desk Coworking</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#2d2d22]">
            {metrics.coworkingActive} / {metrics.coworkingCapacity}
          </div>
          <div className="text-[11px] text-[#626252]">
            {metrics.coworkingCapacity - metrics.coworkingActive} kursi tersedia
          </div>
        </div>

        <div className="bg-white rounded-[20px] border border-black/10 p-4 space-y-1">
          <div className="text-[11px] text-[#72725e] font-medium">Sesi Ruang Rapat & Studio</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#2d2d22]">
            {metrics.meetingRoomsActive}
          </div>
          <div className="text-[11px] text-[#626252]">Ruangan sedang digunakan</div>
        </div>

        <div className="bg-white rounded-[20px] border border-black/10 p-4 space-y-1">
          <div className="text-[11px] text-[#72725e] font-medium">Total Log Kehadiran</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#2d2d22]">
            {metrics.totalToday}
          </div>
          <div className="text-[11px] text-[#626252]">Terekam via QR Code Pass</div>
        </div>
      </div>

      {/* Main 2-Column QR Pass Generator & Scanner Terminal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: QR Pass & Door Poster Generator */}
        <div className="lg:col-span-6 bg-white rounded-[24px] border border-black/10 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-black/5 pb-3">
              <div>
                <h3 className="font-serif font-bold text-base sm:text-lg text-[#2d2d22] flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-[#5A5A40]" />
                  <span>Generator QR Pass & Poster Pintu</span>
                </h3>
                <p className="text-xs text-[#72725e]">
                  Terbitkan kode QR unik untuk tiket rapat, akses harian coworking, atau tempel di pintu ruangan.
                </p>
              </div>
            </div>

            {/* Pass Mode Segmented Control */}
            <div className="flex items-center gap-1 p-1 bg-[#f5f5f0] rounded-xl border border-black/5">
              {[
                { id: "coworking_pass" as const, label: "Day Pass Coworking" },
                { id: "booking_qr" as const, label: "QR Tiket Rapat" },
                { id: "room_door" as const, label: "QR Pintu Ruangan" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPassMode(tab.id)}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    passMode === tab.id
                      ? "bg-[#5A5A40] text-white"
                      : "text-[#626252] hover:text-[#2d2d22]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Pass Configuration Controls */}
            {passMode === "coworking_pass" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#3a3a2e] mb-1">
                    Perusahaan Tenant Terdaftar
                  </label>
                  <select
                    value={selectedTenantId}
                    onChange={(e) => setSelectedTenantId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-black/10 bg-[#fafaf7] font-medium text-[#2d2d22]"
                  >
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.companyName} ({t.coworkingDeskQuotaUsed}/{t.coworkingDeskQuotaDays} hari terpakai)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#3a3a2e] mb-1">
                    Nama Anggota Hadir
                  </label>
                  <input
                    type="text"
                    value={memberNameInput}
                    onChange={(e) => setMemberNameInput(e.target.value)}
                    placeholder="Nama anggota tim"
                    className="w-full px-3.5 py-2 rounded-xl border border-black/10 bg-[#fafaf7] text-[#2d2d22]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#3a3a2e] mb-1">
                    Peran / Jabatan
                  </label>
                  <input
                    type="text"
                    value={memberRoleInput}
                    onChange={(e) => setMemberRoleInput(e.target.value)}
                    placeholder="Contoh: Staf Operasional"
                    className="w-full px-3.5 py-2 rounded-xl border border-black/10 bg-[#fafaf7] text-[#2d2d22]"
                  />
                </div>
              </div>
            )}

            {passMode === "booking_qr" && (
              <div className="text-xs">
                <label className="block font-semibold text-[#3a3a2e] mb-1">
                  Pilih Jadwal Reservasi Ruangan
                </label>
                <select
                  value={selectedBookingId}
                  onChange={(e) => setSelectedBookingId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#fafaf7] font-medium text-[#2d2d22]"
                >
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id} · {b.roomName} · {b.tenantName} ({b.startTime}-{b.endTime})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {passMode === "room_door" && (
              <div className="text-xs">
                <label className="block font-semibold text-[#3a3a2e] mb-1">
                  Pilih Ruangan / Area Coworking
                </label>
                <select
                  value={selectedDoorRoom}
                  onChange={(e) => setSelectedDoorRoom(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#fafaf7] font-medium text-[#2d2d22]"
                >
                  {roomsCatalog.map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.name} (Kapasitas {r.capacity} orang)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Generated QR Display */}
            <div className="bg-[#fafaf7] border border-black/10 rounded-[20px] p-5 flex flex-col sm:flex-row items-center gap-5">
              <div className="w-40 h-40 bg-white rounded-2xl border border-black/10 p-2 flex items-center justify-center shrink-0">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code ${qrSpec.passCode}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-16 h-16 text-[#5A5A40]" />
                )}
              </div>

              <div className="space-y-2 text-center sm:text-left min-w-0 flex-1">
                <div className="font-mono tabular-nums text-xs font-bold text-[#5A5A40]">
                  {qrSpec.passCode}
                </div>
                <div className="font-serif font-bold text-base text-[#2d2d22] leading-snug">
                  {qrSpec.title}
                </div>
                <p className="text-xs text-[#626252] leading-relaxed">{qrSpec.subtitle}</p>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleCopyPassCode}
                    className="px-3 py-1.5 rounded-lg bg-white border border-black/10 hover:bg-[#f5f2ed] text-[#2d2d22] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-[#5A5A40]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? "Tersalin" : "Salin Kode"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadQrPng}
                    className="px-3 py-1.5 rounded-lg bg-white border border-black/10 hover:bg-[#f5f2ed] text-[#2d2d22] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh PNG</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => processScannedPayload(qrSpec.payload, "Member Mobile Scan")}
            className="w-full py-2.5 bg-[#5A5A40] hover:bg-[#484833] text-white text-xs font-bold rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <UserCheck className="w-4 h-4" />
            <span>Check-In Instan Menggunakan QR Pass Ini</span>
          </button>
        </div>

        {/* Right: Instant QR Scanner Terminal */}
        <div className="lg:col-span-6 bg-white rounded-[24px] border border-black/10 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-black/5 pb-3">
              <div>
                <h3 className="font-serif font-bold text-base sm:text-lg text-[#2d2d22] flex items-center gap-2">
                  <ScanLine className="w-4 h-4 text-[#5A5A40]" />
                  <span>Terminal Pemindai QR Check-In</span>
                </h3>
                <p className="text-xs text-[#72725e]">
                  Pindai QR anggota atau tempelkan token kode QR untuk mencatat kehadiran secara langsung.
                </p>
              </div>

              <button
                type="button"
                onClick={isCameraActive ? stopCamera : startCamera}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                  isCameraActive
                    ? "bg-red-50 border border-red-200 text-red-700"
                    : "bg-[#f5f2ed] border border-[#5A5A40]/25 text-[#5A5A40] hover:bg-[#E4E3DA]"
                }`}
              >
                {isCameraActive ? (
                  <>
                    <CameraOff className="w-3.5 h-3.5" />
                    <span>Matikan Kamera</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-3.5 h-3.5" />
                    <span>Aktifkan Kamera QR</span>
                  </>
                )}
              </button>
            </div>

            {/* Camera Viewport or Clean Scanner Frame */}
            <div className="bg-[#fafaf7] border border-black/10 rounded-[20px] p-4 space-y-3">
              {isCameraActive ? (
                <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-h-52 mx-auto flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 border-2 border-dashed border-white/60 m-6 rounded-xl pointer-events-none" />
                </div>
              ) : (
                <div className="py-5 text-center space-y-1.5">
                  <div className="w-11 h-11 rounded-full bg-[#f5f2ed] text-[#5A5A40] mx-auto flex items-center justify-center">
                    <ScanLine className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-bold text-[#2d2d22]">
                    Terminal Siap Menerima Pindaian QR
                  </div>
                  <p className="text-[11px] text-[#72725e] max-w-sm mx-auto">
                    Aktifkan kamera perangkat, masukkan kode QR dari resepsionis, atau pilih salah satu reservasi siap check-in di bawah.
                  </p>
                </div>
              )}

              {cameraError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
              )}

              {/* Manual Token Verification Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  processScannedPayload(scanInput, "QR Scanner Terminal");
                }}
                className="flex items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="Masukkan kode QR (mis. IVO-CHK-BKG103 atau IVO-PASS-TNT001)..."
                  className="flex-1 px-4 py-2.5 rounded-full border border-black/10 bg-white text-xs font-mono text-[#2d2d22] focus:outline-none focus:border-[#5A5A40]"
                />
                <button
                  type="submit"
                  disabled={!scanInput.trim()}
                  className="px-4 py-2.5 rounded-full bg-[#5A5A40] hover:bg-[#484833] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Verifikasi & Log
                </button>
              </form>
            </div>

            {/* Quick-Scan Presets from Upcoming Bookings */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[#72725e]">
                Simulasi Scan Cepat Jadwal Ruangan:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bookings.slice(0, 4).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      processScannedPayload(`IVO-CHK-${b.id}`, "QR Scanner Terminal")
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#fafaf7] hover:bg-[#f5f2ed] border border-black/10 text-[11px] font-medium text-[#2d2d22] cursor-pointer transition-colors"
                  >
                    <span className="font-mono font-bold text-[#5A5A40]">{b.id}</span> ·{" "}
                    {b.roomName.split("(")[0].trim()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {scanFeedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                scanFeedback.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : scanFeedback.type === "warning"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : "bg-red-50 border-red-200 text-red-900"
              }`}
            >
              {scanFeedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{scanFeedback.message}</span>
            </div>
          )}
        </div>
      </div>

      {/* Live Attendance Log Table */}
      <div className="bg-white rounded-[24px] border border-black/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif font-bold text-base text-[#2d2d22] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#5A5A40]" />
              <span>Log Kehadiran Real-Time (QR Check-In Ledger)</span>
            </h3>
            <p className="text-xs text-[#72725e]">
              Setiap pindaian QR otomatis mencatat waktu masuk, pemotongan kuota, dan status sesi ruangan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#72725e] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari anggota, tenant, atau ruangan..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-black/10 bg-[#fafaf7] text-xs text-[#2d2d22] focus:outline-none focus:border-[#5A5A40]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#f5f5f0] rounded-lg border border-black/5 text-xs">
              {[
                { id: "all" as const, label: "Semua" },
                { id: "checked_in" as const, label: "Sedang Hadir" },
                { id: "checked_out" as const, label: "Check-Out" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    statusFilter === f.id
                      ? "bg-white text-[#2d2d22] shadow-2xs"
                      : "text-[#72725e] hover:text-[#2d2d22]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-lg bg-[#fafaf7] border border-black/10 hover:bg-[#f5f2ed] text-[#5A5A40] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportOfficialExcel}
              className="px-3 py-1.5 rounded-lg bg-[#5A5A40] hover:bg-[#484833] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ekspor Excel Resmi</span>
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="p-3 rounded-xl bg-[#eef5ed] border border-[#2f6629]/20 text-[#2f6629] text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#fafaf7] text-[#72725e] font-bold border-b border-black/10">
              <tr>
                <th className="py-3 px-4">Kode QR</th>
                <th className="py-3 px-4">Anggota & Tenant</th>
                <th className="py-3 px-4">Ruangan / Area</th>
                <th className="py-3 px-4">Jam Masuk / Keluar</th>
                <th className="py-3 px-4">Kuota & Metode</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#fafaf7]">
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#5A5A40] whitespace-nowrap">
                    {log.passCode}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#2d2d22]">{log.memberName}</div>
                    <div className="text-[11px] text-[#72725e]">
                      {log.tenantName} · {log.memberRole}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#2d2d22] flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-[#72725e] shrink-0" />
                      <span>{log.facilityName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#3a3a2e] whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#5A5A40]" />
                      <span>{log.checkInTimeDisplay}</span>
                    </div>
                    {log.checkOutTimeDisplay && (
                      <div className="text-[11px] text-[#72725e]">
                        Keluar: {log.checkOutTimeDisplay}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-[#626252]">
                    <div>{log.quotaDeductedLabel}</div>
                    <div className="text-[11px] text-[#72725e]">{log.verifiedBy}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-semibold">
                    {log.status === "checked_in" ? (
                      <span className="text-emerald-700">Sedang Hadir</span>
                    ) : (
                      <span className="text-[#72725e]">Selesai / Check-Out</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {log.status === "checked_in" ? (
                      <button
                        type="button"
                        onClick={() => onCheckOut(log.id)}
                        className="px-3 py-1.5 rounded-lg border border-black/10 hover:bg-[#f5f2ed] text-[#2d2d22] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" />
                        <span>Check-Out</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#9c9c88]">Tercatat</span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#72725e]">
                    Belum ada log kehadiran yang sesuai dengan filter pencarian saat ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
