import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Invoice, Tenant } from "../types";
import {
  QrCode,
  CheckCircle2,
  Smartphone,
  ShieldCheck,
  Copy,
  Check,
  X,
  ArrowRight,
  ScanLine,
  Wallet,
  Building2,
} from "lucide-react";

interface QrisPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice;
  tenant?: Tenant;
  onConfirmQrisPaid: (invoiceId: string) => void;
}

// Build an EMVCo-structured QRIS payload string for the invoice
function buildQrisPayload(invoice: Invoice): string {
  const merchantName = "ISLAMICITY VIRTUAL OFFICE";
  const city = "JAKARTA SELATAN";
  const nmid = "ID1026093088921";
  const amountStr = String(Math.round(invoice.totalAmount));
  const ref = invoice.invoiceNumber.replace(/[^A-Za-z0-9]/g, "");
  return `00020101021226610016ID.CO.BSI.WWW011893600451000889210215${nmid}0303UMI51440014ID.CO.QRIS.WWW0215${nmid}0303UMI52048999530336054${String(
    amountStr.length
  ).padStart(2, "0")}${amountStr}5802ID59${String(merchantName.length).padStart(
    2,
    "0"
  )}${merchantName}60${String(city.length).padStart(2, "0")}${city}62240120${ref.slice(
    0,
    20
  )}6304A1B2`;
}

export const QrisPaymentModal: React.FC<QrisPaymentModalProps> = ({
  isOpen,
  onClose,
  invoice,
  tenant,
  onConfirmQrisPaid,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<
    "BSI Mobile" | "Muamalat DIN" | "LinkAja Syariah" | "Dompet Digital QRIS"
  >("BSI Mobile");
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentDone, setPaymentDone] = useState(invoice.status === "paid");

  const payloadString = buildQrisPayload(invoice);

  useEffect(() => {
    if (!isOpen) return;
    setPaymentDone(invoice.status === "paid");
    QRCode.toDataURL(payloadString, {
      width: 240,
      margin: 2,
      color: {
        dark: "#2d2d22",
        light: "#ffffff",
      },
      errorCorrectionLevel: "M",
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("QR generation failed:", err));
  }, [isOpen, payloadString, invoice.status]);

  if (!isOpen) return null;

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(payloadString);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2500);
  };

  const handleSimulatePayment = () => {
    setPaymentProcessing(true);
    setTimeout(() => {
      onConfirmQrisPaid(invoice.id);
      setPaymentProcessing(false);
      setPaymentDone(true);
    }, 650);
  };

  const howToSteps = [
    {
      step: "01",
      title: `Buka Aplikasi ${selectedWallet}`,
      desc: "Masuk ke aplikasi perbankan syariah (BSI Mobile, Muamalat DIN, atau dompet digital berizin BI berlogo QRIS).",
    },
    {
      step: "02",
      title: "Pilih Menu Scan QRIS",
      desc: "Ketuk ikon QRIS pada layar utama dan arahkan kamera ke kode QR dinamis di sebelah kiri.",
    },
    {
      step: "03",
      title: "Verifikasi Merchant & Nominal Wakaf",
      desc: `Pastikan nama merchant 'ISLAMICITY VIRTUAL OFFICE' dan nominal tepat Rp ${invoice.totalAmount.toLocaleString(
        "id-ID"
      )} (sudah termasuk wakaf 5%).`,
    },
    {
      step: "04",
      title: "Otorisasi PIN Syariah & Simpan Resi",
      desc: "Masukkan PIN transaksi Anda. Sistem billing akan otomatis memperbarui status invoice menjadi Lunas.",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-[24px] max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl border border-black/10">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[#72725e]">
              <span>QRIS Syariah Dinamis</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#5A5A40] font-semibold">NMID ID1026093088921</span>
            </div>
            <h3 className="font-serif font-bold text-xl text-[#2d2d22]">
              Pembayaran Instan & Panduan How-to-Pay dengan QRIS
            </h3>
            <p className="text-xs text-[#626252]">
              Invoice <strong className="font-mono">{invoice.invoiceNumber}</strong> · {invoice.tenantName}
              {tenant?.mosqueCommunity ? ` · ${tenant.mosqueCommunity}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#72725e] hover:text-[#2d2d22] hover:bg-[#f5f5f0] transition-colors cursor-pointer"
            aria-label="Tutup modal QRIS"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two-column body: Dynamic QR Code Card + Step-by-Step How-to-Pay Visual Guide */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Dynamic QRIS Card */}
          <div className="lg:col-span-5 bg-[#fafaf7] border border-black/10 rounded-[20px] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#5A5A40]" />
                <span className="font-serif font-bold text-sm text-[#2d2d22]">
                  QRIS Nasional (GPN / BI)
                </span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#5A5A40]">
                Syariah Verified
              </span>
            </div>

            <div className="bg-white border border-black/10 rounded-2xl p-4 flex flex-col items-center space-y-3">
              <div className="text-center">
                <div className="text-xs font-bold tracking-wide text-[#2d2d22]">
                  ISLAMICITY VIRTUAL OFFICE
                </div>
                <div className="text-[11px] text-[#72725e] font-mono tabular-nums">
                  NMID: ID1026093088921 · A01
                </div>
              </div>

              {qrDataUrl ? (
                <div className="relative p-2 bg-white border border-black/10 rounded-xl">
                  <img
                    src={qrDataUrl}
                    alt={`QRIS untuk ${invoice.invoiceNumber}`}
                    className="w-48 h-48 object-contain"
                  />
                </div>
              ) : (
                <div className="w-48 h-48 rounded-xl bg-[#f5f5f0] border border-dashed border-[#5A5A40]/40 flex flex-col items-center justify-center text-xs text-[#72725e] gap-2">
                  <ScanLine className="w-6 h-6 text-[#5A5A40]" />
                  <span>Menghasilkan QRIS Dinamis...</span>
                </div>
              )}

              <div className="w-full pt-2 border-t border-black/5 flex items-center justify-between text-xs">
                <span className="text-[#72725e]">Nominal Tagihan:</span>
                <span className="font-mono font-bold text-base text-[#5A5A40] tabular-nums">
                  Rp {invoice.totalAmount.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="w-full flex items-center justify-between text-[11px] text-[#72725e]">
                <span>Termasuk Wakaf Masjid (5%):</span>
                <span className="font-mono font-semibold text-[#2d2d22] tabular-nums">
                  Rp {invoice.wakafEndowmentAmount.toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyPayload}
                className="flex-1 py-2 px-3 bg-white hover:bg-[#f5f2ed] border border-black/10 rounded-lg text-xs font-semibold text-[#3a3a2e] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedPayload ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="text-emerald-700">Kode QRIS Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#5A5A40]" />
                    <span>Salin String QRIS</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right: Step-by-Step How-to-Pay Visual Guide */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#72725e]">
                Pilih Kanal Aplikasi Pembayaran Syariah Anda:
              </div>
              <div className="flex flex-wrap gap-1.5 p-1 bg-[#f5f5f0] rounded-xl border border-black/5">
                {(
                  ["BSI Mobile", "Muamalat DIN", "LinkAja Syariah", "Dompet Digital QRIS"] as const
                ).map((wallet) => (
                  <button
                    key={wallet}
                    type="button"
                    onClick={() => setSelectedWallet(wallet)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      selectedWallet === wallet
                        ? "bg-[#5A5A40] text-white shadow-2xs"
                        : "text-[#626252] hover:text-[#2d2d22]"
                    }`}
                  >
                    {wallet}
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Guide Steps */}
            <div className="space-y-2.5">
              {howToSteps.map((item) => (
                <div
                  key={item.step}
                  className="p-3.5 rounded-xl bg-[#fafaf7] border border-black/5 flex items-start gap-3"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#5A5A40] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {item.step}
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#2d2d22]">{item.title}</div>
                    <p className="text-xs text-[#626252] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Sharia Compliance Note */}
            <div className="p-3.5 rounded-xl bg-[#f5f2ed] border border-[#5A5A40]/20 text-xs text-[#3a3a2e] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#5A5A40] shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <strong>Bebas Biaya Admin Tambahan & Bebas Riba:</strong> Pembayaran QRIS langsung masuk ke rekening penampungan Bank Syariah Indonesia (BSI) Yayasan Sentra Bisnis Masjid.
              </div>
            </div>

            {/* Action Footer */}
            {paymentDone ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-emerald-900 text-xs font-semibold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>
                    Alhamdulillah! Tagihan {invoice.invoiceNumber} telah lunas via QRIS Syariah.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg cursor-pointer shrink-0"
                >
                  Selesai
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-black/5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-[#72725e] hover:bg-[#f5f5f0] rounded-lg cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={paymentProcessing}
                  onClick={handleSimulatePayment}
                  className="px-5 py-2.5 bg-[#5A5A40] hover:bg-[#484833] disabled:opacity-60 text-white text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Wallet className="w-4 h-4" />
                  <span>
                    {paymentProcessing
                      ? "Memverifikasi Pembayaran QRIS..."
                      : `Konfirmasi Pembayaran ${selectedWallet} Sukses`}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
