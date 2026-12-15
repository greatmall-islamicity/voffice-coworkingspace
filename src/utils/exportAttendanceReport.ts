import * as XLSX from "xlsx";
import {
  CheckInAttendanceLog,
  FacilityBooking as FacilityBookingType,
  Tenant,
} from "../types";
import { MOSQUE_COMMUNITIES_LIST } from "../data/mockData";

export interface RoomCatalogSummaryItem {
  name: FacilityBookingType["roomName"];
  capacity: number;
  ratePerHour: number;
  tag: string;
}

export interface AttendanceExportMeta {
  reportNumber?: string;
  preparedBy?: string;
  filterLabel?: string;
  notes?: string;
}

const CHECKIN_TYPE_LABELS: Record<CheckInAttendanceLog["checkInType"], string> = {
  booking_qr: "QR E-Ticket Reservasi",
  coworking_desk_pass: "Day Pass Coworking",
  room_door_scan: "Scan QR Pintu Ruangan",
};

export function exportAttendanceToCsv(
  logs: CheckInAttendanceLog[],
  filenamePrefix = "Kehadiran-QR-Islamicity"
): string {
  const headers = [
    "ID Kehadiran",
    "Kode QR",
    "Booking ID",
    "Nama Anggota",
    "Peran / Jabatan",
    "Perusahaan Tenant",
    "Fasilitas / Ruangan",
    "Jenis Check-In",
    "Jam Check-In",
    "Jam Check-Out",
    "Status",
    "Kuota / Penagihan",
    "Metode Verifikasi",
  ];

  const rows = logs.map((l) => [
    l.id,
    l.passCode,
    l.bookingId || "-",
    `"${(l.memberName || "").replace(/"/g, '""')}"`,
    `"${(l.memberRole || "").replace(/"/g, '""')}"`,
    `"${(l.tenantName || "").replace(/"/g, '""')}"`,
    `"${(l.facilityName || "").replace(/"/g, '""')}"`,
    `"${CHECKIN_TYPE_LABELS[l.checkInType] || l.checkInType}"`,
    l.checkInTimeDisplay,
    l.checkOutTimeDisplay || "-",
    l.status === "checked_in" ? "Sedang Hadir" : "Check-Out",
    `"${(l.quotaDeductedLabel || "").replace(/"/g, '""')}"`,
    `"${(l.verifiedBy || "").replace(/"/g, '""')}"`,
  ]);

  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const fileName = `${filenamePrefix}-${new Date().toISOString().split("T")[0]}.csv`;
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return fileName;
}

export function exportAttendanceToOfficialExcel(
  logs: CheckInAttendanceLog[],
  bookings: FacilityBookingType[],
  tenants: Tenant[],
  roomsCatalog: RoomCatalogSummaryItem[],
  meta: AttendanceExportMeta = {}
): string {
  const wb = XLSX.utils.book_new();
  const todayIso = new Date().toISOString().split("T")[0];
  const todayDisplay = new Date().toLocaleDateString("id-ID", { dateStyle: "long" });
  const reportNumber =
    meta.reportNumber?.trim() ||
    `LAP-ATT/IVO/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, "0")}/018`;
  const preparedBy = meta.preparedBy?.trim() || "Office Manager & Resepsionis Hub";
  const filterLabel = meta.filterLabel?.trim() || "Seluruh Fasilitas & Status";

  const activeLogs = logs.filter((l) => l.status === "checked_in");
  const checkedOutLogs = logs.filter((l) => l.status === "checked_out");
  const coworkingActive = activeLogs.filter(
    (l) => l.facilityName === "Hot Desk Coworking Area"
  ).length;
  const meetingActive = activeLogs.filter(
    (l) => l.facilityName !== "Hot Desk Coworking Area"
  ).length;
  const uniqueTenantsCount = new Set(logs.map((l) => l.tenantId)).size;

  // Sheet 1: Ringkasan Resmi Kehadiran & Okupansi
  const roomSummaryRows = roomsCatalog.map((room) => {
    const roomLogs = logs.filter((l) => l.facilityName === room.name);
    const roomActive = roomLogs.filter((l) => l.status === "checked_in").length;
    const roomOut = roomLogs.filter((l) => l.status === "checked_out").length;
    const occupancyPct =
      room.capacity > 0 ? Math.min(100, Math.round((roomActive / room.capacity) * 100)) : 0;
    return [
      room.name,
      room.tag,
      room.capacity,
      roomLogs.length,
      roomActive,
      roomOut,
      `${occupancyPct}%`,
    ];
  });

  const tenantSummaryRows = tenants
    .map((t) => {
      const tLogs = logs.filter((l) => l.tenantId === t.id);
      const tActive = tLogs.filter((l) => l.status === "checked_in").length;
      return {
        row: [
          t.id,
          t.companyName,
          t.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0],
          t.packageType,
          tLogs.length,
          tActive,
          `${t.coworkingDeskQuotaUsed} / ${t.coworkingDeskQuotaDays} hari`,
          `${t.meetingQuotaUsed} / ${t.meetingQuotaHours} jam`,
        ],
        count: tLogs.length,
      };
    })
    .sort((a, b) => b.count - a.count)
    .map((item) => item.row);

  const sheet1Rows: Array<Array<string | number>> = [
    ["ISLAMICITY VIRTUAL OFFICE & SHARIA CO-WORKING HUB"],
    ["LAPORAN RINGKASAN RESMI KEHADIRAN QR & OKUPANSI FASILITAS (SOP-IVO-06)"],
    [],
    ["METADATA LAPORAN RESMI", "KETERANGAN"],
    ["Nomor Register Laporan", reportNumber],
    ["Tanggal Penerbitan", todayDisplay],
    ["Cakupan Filter Data", filterLabel],
    ["Disusun Oleh", preparedBy],
    ["Catatan Operasional", meta.notes?.trim() || "Rekonsiliasi harian kehadiran QR Co-Working & Ruang Rapat"],
    [],
    ["RINGKASAN KPI KEHADIRAN & OKUPANSI", "NILAI", "SATUAN / CATATAN"],
    ["Total Log Kehadiran QR", logs.length, "Sesi Tercatat"],
    ["Anggota Sedang Hadir (Aktif)", activeLogs.length, "Berada di Lokasi Hub"],
    ["Sesi Selesai (Check-Out)", checkedOutLogs.length, "Telah Keluar Ruangan"],
    ["Okupansi Hot Desk Coworking Area", `${coworkingActive} / 30`, "Kursi Terisi Aktif"],
    ["Ruang Rapat & Studio Aktif", meetingActive, "Sesi Sedang Berlangsung"],
    ["Jumlah Tenant Hadir Unik", uniqueTenantsCount, "Perusahaan / UMKM Mitra"],
    [],
    ["REKAPITULASI UTILISASI PER FASILITAS / RUANGAN", "", "", "", "", "", ""],
    [
      "NAMA FASILITAS / RUANGAN",
      "KATEGORI",
      "KAPASITAS (PAX)",
      "TOTAL KUNJUNGAN QR",
      "SEDANG HADIR",
      "CHECK-OUT",
      "OKUPANSI SAAT INI",
    ],
    ...roomSummaryRows,
    [],
    ["REKAPITULASI KEHADIRAN & KUOTA PER TENANT", "", "", "", "", "", "", ""],
    [
      "ID TENANT",
      "NAMA PERUSAHAAN",
      "AFILIASI MASJID / KOMUNITAS",
      "PAKET LAYANAN",
      "TOTAL CHECK-IN QR",
      "SEDANG AKTIF",
      "KUOTA COWORKING",
      "KUOTA MEETING",
    ],
    ...tenantSummaryRows,
  ];

  const ws1 = XLSX.utils.aoa_to_sheet(sheet1Rows);
  ws1["!cols"] = [
    { wch: 36 },
    { wch: 24 },
    { wch: 28 },
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 20 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, ws1, "Ringkasan Resmi Kehadiran");

  // Sheet 2: Log Detail Kehadiran QR
  const sheet2Rows: Array<Array<string | number>> = [
    ["LOG DETAIL KEHADIRAN ANGGOTA & TAMU BERBASIS QR CODE"],
    ["Nomor Laporan", reportNumber, "Tanggal Cetak", todayDisplay, "Total Baris", logs.length],
    [],
    [
      "NO",
      "ID KEHADIRAN",
      "KODE PASS QR",
      "ID RESERVASI",
      "NAMA ANGGOTA",
      "JABATAN / PERAN",
      "PERUSAHAAN TENANT",
      "FASILITAS / RUANGAN",
      "JENIS CHECK-IN",
      "WAKTU MASUK (ISO)",
      "JAM MASUK",
      "JAM KELUAR",
      "STATUS",
      "PEMOTONGAN KUOTA / TAGIHAN",
      "DIVERIFIKASI OLEH",
    ],
    ...logs.map((l, idx) => [
      idx + 1,
      l.id,
      l.passCode,
      l.bookingId || "-",
      l.memberName,
      l.memberRole,
      l.tenantName,
      l.facilityName,
      CHECKIN_TYPE_LABELS[l.checkInType] || l.checkInType,
      l.checkInTimeISO,
      l.checkInTimeDisplay,
      l.checkOutTimeDisplay || "-",
      l.status === "checked_in" ? "Sedang Hadir" : "Check-Out",
      l.quotaDeductedLabel,
      l.verifiedBy,
    ]),
  ];

  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Rows);
  ws2["!cols"] = [
    { wch: 5 },
    { wch: 16 },
    { wch: 20 },
    { wch: 14 },
    { wch: 24 },
    { wch: 22 },
    { wch: 28 },
    { wch: 30 },
    { wch: 22 },
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 28 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, ws2, "Log Detail QR");

  // Sheet 3: Rekonsiliasi Reservasi Ruangan vs Kehadiran QR
  const sheet3Rows: Array<Array<string | number>> = [
    ["REKONSILIASI RESERVASI RUANGAN VS KEHADIRAN QR"],
    [
      "ID RESERVASI",
      "RUANGAN / FASILITAS",
      "TENANT PENYEWA",
      "TANGGAL",
      "JAM SESI",
      "JUMLAH PESERTA",
      "STATUS RESERVASI",
      "STATUS VERIFIKASI QR",
      "BIAYA / KUOTA",
    ],
    ...bookings.map((b) => {
      const matchedLog = logs.find((l) => l.bookingId === b.id);
      return [
        b.id,
        b.roomName,
        b.tenantName,
        b.date,
        `${b.startTime} - ${b.endTime} WIB`,
        b.attendeesCount,
        b.status === "in_session"
          ? "Sedang Berlangsung"
          : b.status === "completed"
          ? "Selesai"
          : b.status === "cancelled"
          ? "Dibatalkan"
          : "Terkonfirmasi",
        matchedLog
          ? `Tercatat (${matchedLog.passCode} · ${matchedLog.checkInTimeDisplay})`
          : "Belum Scan QR",
        b.paidWithQuota ? "Kuota Bulanan (Lunas)" : `Rp ${b.totalCost.toLocaleString("id-ID")}`,
      ];
    }),
  ];

  const ws3 = XLSX.utils.aoa_to_sheet(sheet3Rows);
  ws3["!cols"] = [
    { wch: 14 },
    { wch: 32 },
    { wch: 28 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 34 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, ws3, "Rekonsiliasi Reservasi");

  const fileName = `Laporan-Resmi-Kehadiran-QR-Islamicity-${todayIso}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}
