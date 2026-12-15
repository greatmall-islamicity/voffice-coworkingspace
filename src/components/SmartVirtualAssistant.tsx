import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AssetItem,
  FacilityBooking,
  Invoice,
  IslamicityVaQuery,
  MailItem,
  MaintenanceTicket,
  ResourceExchangePost,
  Tenant,
} from "../types";
import {
  Bot,
  Send,
  X,
  ArrowUpRight,
  BookOpen,
  HeartHandshake,
  Globe2,
  AlertTriangle,
  Copy,
  Check,
  RotateCcw,
  Mic,
  MicOff,
  Loader2,
  Compass,
  Scale,
  Activity,
  Handshake,
} from "lucide-react";

interface SmartVirtualAssistantProps {
  activeTab: string;
  tenants: Tenant[];
  mails: MailItem[];
  bookings: FacilityBooking[];
  invoices: Invoice[];
  assets: AssetItem[];
  maintenanceTickets: MaintenanceTicket[];
  exchangePosts: ResourceExchangePost[];
  onNavigateTab: (tabId: string) => void;
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
}

type AssistantMode =
  | "ecosystem_sdg"
  | "fiqh_muamalah"
  | "operations_copilot"
  | "umkm_empowerment";

const VALID_TABS = new Set([
  "overview",
  "voffice_4",
  "sop_hub",
  "mailroom",
  "facility_booking",
  "clients",
  "contract_generator",
  "ecosystem_architect",
  "billing",
  "zakat_calculator",
  "logistics_hub",
  "collaboration_forum",
  "receptionist",
]);

const MODE_OPTIONS: {
  id: AssistantMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "ecosystem_sdg", label: "Ekosistem & SDGs", icon: Globe2 },
  { id: "fiqh_muamalah", label: "Fiqh Muamalah", icon: Scale },
  { id: "operations_copilot", label: "Copilot Operasional", icon: Activity },
  { id: "umkm_empowerment", label: "UMKM Masjid", icon: Handshake },
];

export const SmartVirtualAssistant: React.FC<SmartVirtualAssistantProps> = ({
  activeTab,
  tenants = [],
  mails = [],
  bookings = [],
  invoices = [],
  assets = [],
  maintenanceTickets = [],
  exchangePosts = [],
  onNavigateTab,
  isOpen,
  onToggleOpen,
}) => {
  const [assistantMode, setAssistantMode] = useState<AssistantMode>("ecosystem_sdg");
  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);

  // Live operational telemetry computed from current platform state
  const platformSnapshot = useMemo(() => {
    const now = Date.now();
    const slaUrgentMailsList = mails.filter((m) => {
      if (m.status === "picked_up") return false;
      const refIso = m.lastActivityAtISO || m.receivedAtISO;
      if (!refIso) return false;
      return now - new Date(refIso).getTime() >= 24 * 3600 * 1000;
    });

    const uncollectedMails = mails.filter((m) => m.status !== "picked_up").length;
    const paidWaqfRp = invoices
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + (i.wakafEndowmentAmount || 0), 0);
    const totalWaqfRp = invoices.reduce((sum, i) => sum + (i.wakafEndowmentAmount || 0), 0);
    const unpaidInvoicesCount = invoices.filter((i) => i.status !== "paid").length;
    const criticalAssets = assets.filter((a) => a.physicalConditionRating < 60);
    const openTickets = maintenanceTickets.filter((t) => t.status !== "resolved");

    const mosqueCommunities = Array.from(
      new Set(tenants.map((t) => t.mosqueCommunity).filter(Boolean))
    ) as string[];

    const priorityItems: string[] = [];
    if (slaUrgentMailsList.length > 0) {
      priorityItems.push(`${slaUrgentMailsList.length} surat melewati batas SLA 24 jam`);
    }
    if (criticalAssets.length > 0) {
      priorityItems.push(
        `${criticalAssets.length} aset di bawah kondisi 60% (${criticalAssets.map((a) => a.assetCode).join(", ")})`
      );
    }
    if (unpaidInvoicesCount > 0) {
      priorityItems.push(`${unpaidInvoicesCount} tagihan menunggu pelunasan`);
    }

    return {
      activeTab,
      totalTenants: tenants.length,
      activeTenants: tenants.filter((t) => t.status === "active").length,
      expiringTenants: tenants.filter((t) => t.status === "expiring_soon").length,
      mosqueCommunities,
      uncollectedMails,
      slaUrgentMails: slaUrgentMailsList.length,
      bookingsCount: bookings.length,
      totalWaqfRp,
      paidWaqfRp,
      unpaidInvoicesCount,
      totalAssets: assets.length,
      criticalAssetsCount: criticalAssets.length,
      openTicketsCount: openTickets.length,
      exchangePostsCount: exchangePosts.length,
      urgentAlertsTotal: slaUrgentMailsList.length + openTickets.length,
      priorityNotes:
        priorityItems.length > 0
          ? priorityItems.join("; ")
          : "Seluruh SLA surat, aset, dan tagihan dalam kondisi terkendali.",
    };
  }, [activeTab, tenants, mails, bookings, invoices, assets, maintenanceTickets, exchangePosts]);

  const initialGreeting = useMemo<IslamicityVaQuery>(
    () => ({
      id: "SMART-VA-WELCOME",
      timestamp: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB",
      sender: "assistant",
      text: `Assalamu'alaikum Warahmatullahi Wabarakatuh. Saya Asisten Cerdas Islamicity Virtual Office.\n\nSaya membaca data operasional secara langsung (${platformSnapshot.totalTenants} tenant aktif, akumulasi wakaf Rp ${platformSnapshot.totalWaqfRp.toLocaleString("id-ID")}, ${platformSnapshot.slaUrgentMails} surat SLA >24 jam, dan ${platformSnapshot.openTicketsCount} tiket pemeliharaan aset). Pilih fokus konsultasi di atas atau ajukan pertanyaan langsung.`,
      topic: "sdg_impact",
      sdgAlignment: "SDG 1, SDG 4, SDG 8, SDG 13 & SDG 17",
      actionRecommendation:
        platformSnapshot.urgentAlertsTotal > 0
          ? `Terdapat ${platformSnapshot.urgentAlertsTotal} item prioritas yang perlu ditindaklanjuti pada mailroom atau pemeliharaan aset.`
          : "Pantau pertumbuhan wakaf produktif dan peluang sinergi UMKM lintas masjid.",
      suggestedActions: [
        {
          label: "Lihat Ringkasan Keuangan & Wakaf",
          targetTab: "billing",
          rationale: "Pantau pelunasan invoice dan dampak wakaf produktif.",
        },
        {
          label: "Cek SLA Mailroom & Aset",
          targetTab: platformSnapshot.slaUrgentMails > 0 ? "mailroom" : "overview",
          rationale: "Tindak lanjuti surat >24 jam atau tiket pemeliharaan aset.",
        },
      ],
    }),
    [
      platformSnapshot.totalTenants,
      platformSnapshot.totalWaqfRp,
      platformSnapshot.slaUrgentMails,
      platformSnapshot.openTicketsCount,
      platformSnapshot.urgentAlertsTotal,
    ]
  );

  const [messages, setMessages] = useState<IslamicityVaQuery[]>([initialGreeting]);

  useEffect(() => {
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognitionCtor) {
      setSpeechSupported(true);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isLoading]);

  const situationalPrompts = useMemo(() => {
    if (assistantMode === "operations_copilot") {
      return [
        "Ringkas prioritas operasional hari ini (SLA surat, aset <60%, dan tagihan belum lunas).",
        "Analisis performa penghimpunan wakaf produktif dari tagihan aktif saat ini.",
        "Strategi percepatan pelunasan invoice secara santun tanpa denda riba.",
      ];
    }
    if (assistantMode === "fiqh_muamalah") {
      return [
        "Bagaimana landasan Fatwa DSN-MUI untuk Akad Ijarah Virtual Office & Wakaf 5%?",
        "Jelaskan perbedaan akad Ariyah, Tabarru', dan Ijarah pada Forum Gotong Royong.",
        "Bagaimana tata kelola kolateral dan kepemilikan aset syariah di platform ini?",
      ];
    }
    if (assistantMode === "umkm_empowerment") {
      return [
        "Rekomendasikan langkah onboarding UMKM masjid agar cepat lolos kurasi halal.",
        "Bagaimana menghubungkan produk UMKM binaan dengan Green Logistics Hub?",
        "Strategi memaksimalkan pertukaran sumber daya di Forum Gotong Royong.",
      ];
    }
    return [
      "Bagaimana peran SDGs dalam pengembangan platform Virtual Office berbasis masjid?",
      "Susun rencana aksi 30 hari meningkatkan dampak SDG 1, 8, dan 13 bagi tenant saat ini.",
      "Jelaskan sinergi VirtualCity, Global TECS, dan Bank Broker DUIT Voucher.",
    ];
  }, [assistantMode]);

  const handleToggleVoice = () => {
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = "id-ID";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setInputQuery((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSend = async (overrideQuery?: string) => {
    const textToSend = (overrideQuery ?? inputQuery).trim();
    if (!textToSend || isLoading) return;

    const timestampNow =
      new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB";

    const userMessage: IslamicityVaQuery = {
      id: `USER-${Date.now()}`,
      timestamp: timestampNow,
      sender: "user",
      text: textToSend,
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ sender: m.sender, text: m.text }));

    setMessages((prev) => [...prev, userMessage]);
    if (!overrideQuery) setInputQuery("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/ai/islamicity-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userQuery: textToSend,
          assistantMode,
          virtualCityContext:
            platformSnapshot.mosqueCommunities[0] || "Nasional (8.000 Kecamatan)",
          platformContext: platformSnapshot,
          conversationHistory: historyPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error || `Permintaan asisten gagal (HTTP ${res.status}).`
        );
      }

      const validActions = Array.isArray(data.suggestedActions)
        ? data.suggestedActions.filter(
            (a: any) => a && typeof a.targetTab === "string" && VALID_TABS.has(a.targetTab)
          )
        : [];

      const aiMessage: IslamicityVaQuery = {
        id: `VA-${Date.now()}`,
        timestamp:
          new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) +
          " WIB",
        sender: "assistant",
        text: data.assistantResponse || "Respons diterima tanpa teks.",
        topic: data.topic,
        quranReference: data.quranReference || undefined,
        hadithReference: data.hadithReference || undefined,
        sdgAlignment: data.sdgAlignment || undefined,
        actionRecommendation: data.actionRecommendation || undefined,
        suggestedActions: validActions,
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `ERR-${Date.now()}`,
          timestamp:
            new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) +
            " WIB",
          sender: "assistant",
          text:
            err?.message ||
            "Gagal terhubung ke layanan Asisten Cerdas AI. Periksa pengaturan kunci API pada Settings > Secrets.",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetConversation = () => {
    setMessages([initialGreeting]);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <>
      {/* Global Compact Launcher */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => onToggleOpen(true)}
          aria-label="Buka Asisten Cerdas Islamicity"
          className="fixed bottom-5 right-5 z-40 h-11 px-4 rounded-full bg-[#5A5A40] hover:bg-[#484833] text-white shadow-lg border border-black/10 flex items-center gap-2.5 text-xs font-semibold transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Bot className="w-4 h-4 text-[#E4E3DA]" />
          <span>Asisten Cerdas AI</span>
          {platformSnapshot.urgentAlertsTotal > 0 && (
            <span className="font-mono tabular-nums text-[11px] text-[#E4E3DA] border-l border-white/25 pl-2">
              {platformSnapshot.urgentAlertsTotal} Prioritas
            </span>
          )}
        </button>
      )}

      {/* Slide-Over Assistant Drawer */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[1px] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Asisten Cerdas Islamicity Virtual Office"
        >
          <div
            className="flex-1"
            onClick={() => onToggleOpen(false)}
            aria-hidden="true"
          />

          <aside className="w-full max-w-xl bg-white h-full flex flex-col border-l border-black/10 shadow-2xl">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-black/10 bg-[#fafaf7] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#5A5A40] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-[#E4E3DA]" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-serif font-bold text-base text-[#2d2d22] truncate">
                    Asisten Cerdas Islamicity
                  </h2>
                  <p className="text-[11px] text-[#72725e] truncate">
                    Copilot Ekosistem · SDGs · Fiqh Muamalah · Data Real-Time
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetConversation}
                  title="Mulai Percakapan Baru"
                  className="p-2 rounded-lg text-[#72725e] hover:text-[#2d2d22] hover:bg-black/5 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleOpen(false)}
                  title="Tutup Asisten"
                  className="p-2 rounded-lg text-[#72725e] hover:text-[#2d2d22] hover:bg-black/5 cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Live Context Summary Bar */}
            <div className="px-5 py-2.5 bg-[#f5f2ed] border-b border-black/5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#3a3a2e] font-mono tabular-nums">
              <span>{platformSnapshot.totalTenants} Tenant</span>
              <span aria-hidden="true">·</span>
              <span>Wakaf Rp {platformSnapshot.totalWaqfRp.toLocaleString("id-ID")}</span>
              <span aria-hidden="true">·</span>
              <span>{platformSnapshot.slaUrgentMails} Surat SLA &gt;24j</span>
              <span aria-hidden="true">·</span>
              <span>{platformSnapshot.openTicketsCount} Tiket Aset</span>
            </div>

            {/* Specialist Mode Selector */}
            <div className="px-5 py-2.5 border-b border-black/5 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {MODE_OPTIONS.map((mode) => {
                const Icon = mode.icon;
                const isActive = assistantMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setAssistantMode(mode.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isActive
                        ? "bg-[#5A5A40] text-white"
                        : "bg-[#fafaf7] border border-black/10 text-[#626252] hover:text-[#2d2d22]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#fafaf7]/60">
              {messages.map((msg) => {
                const isUser = msg.sender === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1.5 ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl p-4 text-xs leading-relaxed space-y-2.5 ${
                        isUser
                          ? "bg-[#5A5A40] text-white rounded-tr-xs"
                          : msg.isError
                          ? "bg-amber-50 border border-amber-200 text-amber-950 rounded-tl-xs"
                          : "bg-white border border-black/10 text-[#2d2d22] rounded-tl-xs"
                      }`}
                    >
                      {msg.isError && (
                        <div className="flex items-center gap-1.5 font-bold text-amber-800">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Kendala Layanan AI</span>
                        </div>
                      )}

                      <div className="whitespace-pre-line">{msg.text}</div>

                      {!isUser && !msg.isError && (msg.sdgAlignment || msg.quranReference || msg.hadithReference) && (
                        <div className="pt-2.5 border-t border-black/10 space-y-1.5 text-[11px] text-[#3a3a2e]">
                          {msg.sdgAlignment && (
                            <div className="flex items-start gap-1.5">
                              <Globe2 className="w-3.5 h-3.5 text-[#5A5A40] shrink-0 mt-0.5" />
                              <span>
                                <strong>Keselarasan SDGs:</strong> {msg.sdgAlignment}
                              </span>
                            </div>
                          )}
                          {msg.quranReference && (
                            <div className="flex items-start gap-1.5">
                              <BookOpen className="w-3.5 h-3.5 text-[#5A5A40] shrink-0 mt-0.5" />
                              <span>
                                <strong>Al-Qur'an:</strong> {msg.quranReference}
                              </span>
                            </div>
                          )}
                          {msg.hadithReference && (
                            <div className="flex items-start gap-1.5">
                              <HeartHandshake className="w-3.5 h-3.5 text-[#5A5A40] shrink-0 mt-0.5" />
                              <span>
                                <strong>Hadits:</strong> {msg.hadithReference}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {!isUser && !msg.isError && msg.actionRecommendation && (
                        <div className="bg-[#f5f2ed] border border-[#5A5A40]/15 rounded-xl p-2.5 text-[11px] text-[#2d2d22]">
                          <span className="font-semibold text-[#5A5A40]">
                            Langkah Disarankan:{" "}
                          </span>
                          {msg.actionRecommendation}
                        </div>
                      )}

                      {!isUser &&
                        !msg.isError &&
                        msg.suggestedActions &&
                        msg.suggestedActions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {msg.suggestedActions.map((act, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  onNavigateTab(act.targetTab);
                                  onToggleOpen(false);
                                }}
                                title={act.rationale}
                                className="px-3 py-1.5 rounded-lg bg-[#fafaf7] hover:bg-[#f5f2ed] border border-[#5A5A40]/25 text-[#5A5A40] text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Compass className="w-3 h-3" />
                                <span>{act.label}</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            ))}
                          </div>
                        )}

                      <div className="flex items-center justify-between gap-3 pt-1 text-[10px] opacity-70">
                        <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        {!isUser && !msg.isError && (
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.text)}
                            className="flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>Tersalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex items-center gap-2.5 text-xs text-[#626252] bg-white border border-black/10 rounded-xl px-4 py-3 w-fit">
                  <Loader2 className="w-4 h-4 animate-spin text-[#5A5A40]" />
                  <span>Menganalisis data operasional, Fiqh Muamalah & SDGs...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Situational Quick Prompts */}
            <div className="px-4 py-2.5 border-t border-black/5 bg-[#f5f2ed] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {situationalPrompts.map((promptText, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(promptText)}
                  disabled={isLoading}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#E4E3DA] border border-black/10 text-[11px] font-medium text-[#2d2d22] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {promptText}
                </button>
              ))}
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-4 bg-white border-t border-black/10 flex items-center gap-2"
            >
              {speechSupported && (
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  title={isListening ? "Hentikan Dikte Suara" : "Input Suara (Bahasa Indonesia)"}
                  className={`p-2.5 rounded-full border cursor-pointer transition-colors shrink-0 ${
                    isListening
                      ? "bg-red-50 border-red-300 text-red-700"
                      : "bg-[#fafaf7] border-black/10 text-[#5A5A40] hover:bg-[#f5f2ed]"
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}

              <input
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                disabled={isLoading}
                placeholder="Tanya SDGs, Fiqh Muamalah, SLA surat, atau keuangan wakaf..."
                className="flex-1 text-xs text-[#2d2d22] bg-[#fafaf7] border border-black/10 rounded-full px-4 py-2.5 focus:outline-none focus:border-[#5A5A40]"
              />

              <button
                type="submit"
                disabled={isLoading || !inputQuery.trim()}
                aria-label="Kirim pertanyaan"
                className="h-10 px-4 bg-[#5A5A40] hover:bg-[#484833] disabled:opacity-50 text-white rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim</span>
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
};
