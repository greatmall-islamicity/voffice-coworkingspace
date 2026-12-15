import React, { useState } from "react";
import { IslamicityVaQuery } from "../types";
import { VIRTUAL_CITIES } from "../data/islamicity4Data";
import {
  Bot,
  Send,
  BookOpen,
  HeartHandshake,
  CheckCircle2,
  RefreshCw,
  Copy,
  Check,
  Globe2,
  Scale,
  Activity,
  Handshake,
  AlertTriangle,
  Compass,
  ArrowUpRight,
} from "lucide-react";

interface IslamicityAssistantViewProps {
  onNavigateTab?: (tab: string) => void;
}

type AssistantMode =
  | "ecosystem_sdg"
  | "fiqh_muamalah"
  | "operations_copilot"
  | "umkm_empowerment";

export const IslamicityAssistantView: React.FC<IslamicityAssistantViewProps> = ({
  onNavigateTab,
}) => {
  const [assistantMode, setAssistantMode] = useState<AssistantMode>("ecosystem_sdg");
  const [messages, setMessages] = useState<IslamicityVaQuery[]>([
    {
      id: "VA-WELCOME",
      timestamp: "09:00 WIB",
      sender: "assistant",
      text: "Assalamu'alaikum Warahmatullahi Wabarakatuh. Saya adalah Islamicity Smart Virtual Assistant (VA), asisten AI yang dirancang untuk memandu Fiqh Muamalah, tata kelola SDGs, legalitas aset, jaminan kolateral, dan pemberdayaan ekosistem VirtualOffice 4.0 bagi 800.000+ Usaha Komunitas Masjid (UKM) di 8.000 kecamatan.\n\nBerbeda dengan Virtual Assistant manusia yang menangani administrasi umum maupun Google Assistant untuk perintah harian, Islamicity VA difokuskan pada kepatuhan Fatwa DSN-MUI, indikator keberlanjutan SDGs, dan ekonomi produktif berbasis masjid.",
      topic: "virtual_office_guide",
      sdgAlignment: "SDG 1 (Tanpa Kemiskinan), SDG 4 (Pendidikan), SDG 8 (Pekerjaan Layak) & SDG 17 (Kemitraan)",
      quranReference: "QS. Al-Baqarah: 282 (Perintah mencatat muamalah secara transparan dan adil)",
      hadithReference: "HR. Tirmidzi No. 1209 ('Pedagang yang jujur dan amanah akan bersama para Nabi, orang-orang shiddiq, dan para syuhada')",
      actionRecommendation: "Ajukan pertanyaan seputar akad sewa Ijarah, strategi SDGs masjid, permodalan syariah tanpa riba, atau cara pendaftaran di http://potensi.islamicity.tv.",
    },
  ]);

  const [inputQuery, setInputQuery] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>(VIRTUAL_CITIES[0].name);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const SUGGESTED_PROMPTS = [
    "Bagaimana peran SDGs dalam pengembangan Islamicity Virtual Office & Co-Working?",
    "Bagaimana hukum syariah sewa virtual office dan coworking space di masjid?",
    "Apa peran Koperasi - Bank Broker DUIT Voucher dalam permodalan tanpa bunga?",
    "Jelaskan jaminan kolateral aset dan kepemilikan yang sah sesuai Fatwa DSN-MUI.",
  ];

  const handleSend = async (queryText?: string) => {
    const textToSend = (queryText || inputQuery).trim();
    if (!textToSend || isLoading) return;

    const userMessage: IslamicityVaQuery = {
      id: `USER-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB",
      sender: "user",
      text: textToSend,
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ sender: m.sender, text: m.text }));

    setMessages((prev) => [...prev, userMessage]);
    if (!queryText) setInputQuery("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/ai/islamicity-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userQuery: textToSend,
          virtualCityContext: selectedCity,
          assistantMode,
          conversationHistory: historyPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memproses jawaban dari layanan AI.");

      const aiMessage: IslamicityVaQuery = {
        id: `VA-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB",
        sender: "assistant",
        text: data.assistantResponse || "Alhamdulillah, kami telah mencatat pertanyaan Anda.",
        topic: data.topic,
        quranReference: data.quranReference || undefined,
        hadithReference: data.hadithReference || undefined,
        sdgAlignment: data.sdgAlignment || undefined,
        actionRecommendation: data.actionRecommendation || undefined,
        suggestedActions: Array.isArray(data.suggestedActions) ? data.suggestedActions : undefined,
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `VA-ERR-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB",
          sender: "assistant",
          text:
            err?.message ||
            "Layanan asisten AI tidak dapat dihubungi. Pastikan GEMINI_API_KEY telah dikonfigurasi di Settings > Secrets.",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header & City Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#5A5A40] font-semibold">
            <Bot className="w-4 h-4" />
            <span>Islamicity Smart Virtual Assistant</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#72725e] font-normal">Fiqh Muamalah, SDGs & Ekosistem VirtualOffice 4.0</span>
          </div>

          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#2d2d22]">
            Asisten Cerdas Fiqh Muamalah, SDGs & Ekosistem Masjid
          </h2>
          <p className="text-xs text-[#72725e]">
            Membimbing pengurus DKM, pelaku UKM komunitas masjid, dan UMKM di 8.000 kecamatan dalam tata kelola bisnis Islami, kolateral syariah, dan dampak SDGs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="px-3.5 py-2 bg-white border border-black/10 rounded-xl text-xs font-semibold text-[#2d2d22]"
          >
            {VIRTUAL_CITIES.map((vc) => (
              <option key={vc.id} value={vc.name}>
                {vc.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "ecosystem_sdg" as const, label: "Ekosistem & SDGs", icon: Globe2 },
          { id: "fiqh_muamalah" as const, label: "Fiqh Muamalah & Akad", icon: Scale },
          { id: "operations_copilot" as const, label: "Operasional & Wakaf", icon: Activity },
          { id: "umkm_empowerment" as const, label: "Pemberdayaan UMKM", icon: Handshake },
        ].map((mode) => {
          const Icon = mode.icon;
          const isActive = assistantMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setAssistantMode(mode.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                isActive
                  ? "bg-[#5A5A40] text-white"
                  : "bg-white border border-black/10 text-[#626252] hover:text-[#2d2d22]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* Comparison Matrix: Human VA vs Google Assistant vs Islamicity VA */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="p-4 rounded-2xl bg-white border border-black/10 space-y-1">
          <div className="font-bold text-[#2d2d22]">Virtual Assistant (VA) & Office VA</div>
          <span className="text-[11px] text-[#72725e] block">Staf Manusia Jarak Jauh</span>
          <p className="text-[11px] text-[#626252] leading-relaxed">
            Menangani tugas administratif kantor jarak jauh: manajemen email, jadwal temu, pembukuan dasar, dan input data.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-black/10 space-y-1">
          <div className="font-bold text-[#2d2d22]">Google Assistant</div>
          <span className="text-[11px] text-[#72725e] block">Asisten Suara Umum</span>
          <p className="text-[11px] text-[#626252] leading-relaxed">
            Membantu perintah suara harian perangkat: pengingat waktu, navigasi jalan, putar media, dan informasi umum.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#f5f2ed] border border-[#5A5A40]/30 space-y-1">
          <div className="font-bold text-[#383827]">Islamicity Smart Virtual Assistant</div>
          <span className="text-[11px] text-[#5A5A40] font-semibold block">AI Khusus Muamalah, SDGs & Masjid Hub</span>
          <p className="text-[11px] text-[#3a3a2e] leading-relaxed">
            Menjawab Fiqh Muamalah, legalitas kolateral syariah, pemetaan SDGs, rujukan Al-Qur'an/Hadits, dan ekosistem 800.000 masjid.
          </p>
        </div>
      </div>

      {/* Chat Workspace */}
      <div className="bg-white rounded-[24px] border border-black/10 overflow-hidden flex flex-col h-[580px]">
        <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-[#fafaf7]/60">
          {messages.map((msg) => {
            const isUser = msg.sender === "user";
            return (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-2xl ${isUser ? "ml-auto flex-row-reverse" : ""}`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold ${
                    isUser ? "bg-[#383827]" : "bg-[#5A5A40]"
                  }`}
                >
                  {isUser ? "Anda" : <Bot className="w-4 h-4 text-[#E4E3DA]" />}
                </div>

                <div
                  className={`p-4 rounded-2xl space-y-2.5 text-xs leading-relaxed ${
                    isUser
                      ? "bg-[#5A5A40] text-white rounded-tr-none"
                      : msg.isError
                      ? "bg-amber-50 border border-amber-200 text-amber-950 rounded-tl-none"
                      : "bg-white border border-black/10 text-[#2d2d22] rounded-tl-none"
                  }`}
                >
                  {msg.isError && (
                    <div className="flex items-center gap-1.5 font-bold text-amber-800">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Gagal Memproses Permintaan AI</span>
                    </div>
                  )}

                  <div className="whitespace-pre-line">{msg.text}</div>

                  {!isUser && !msg.isError && (msg.sdgAlignment || msg.quranReference || msg.hadithReference) && (
                    <div className="pt-2.5 border-t border-black/10 space-y-1.5 text-[11px] text-[#383827]">
                      {msg.sdgAlignment && (
                        <div className="flex items-start gap-1.5">
                          <Globe2 className="w-3.5 h-3.5 text-[#5A5A40] shrink-0 mt-0.5" />
                          <span><strong>Keselarasan SDGs:</strong> {msg.sdgAlignment}</span>
                        </div>
                      )}
                      {msg.quranReference && (
                        <div className="flex items-start gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-[#5A5A40] shrink-0 mt-0.5" />
                          <span><strong>Dalil Al-Qur'an:</strong> {msg.quranReference}</span>
                        </div>
                      )}
                      {msg.hadithReference && (
                        <div className="flex items-start gap-1.5">
                          <HeartHandshake className="w-3.5 h-3.5 text-[#5A5A40] shrink-0 mt-0.5" />
                          <span><strong>Rujukan Hadits:</strong> {msg.hadithReference}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {!isUser && !msg.isError && msg.actionRecommendation && (
                    <div className="text-[11px] text-[#2d2d22] bg-[#f5f2ed] border border-[#5A5A40]/15 p-2.5 rounded-xl font-medium flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#5A5A40] shrink-0 mt-0.5" />
                      <span>{msg.actionRecommendation}</span>
                    </div>
                  )}

                  {!isUser && !msg.isError && msg.suggestedActions && msg.suggestedActions.length > 0 && onNavigateTab && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.suggestedActions.map((act, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onNavigateTab(act.targetTab)}
                          className="px-3 py-1.5 rounded-lg bg-[#fafaf7] hover:bg-[#f5f2ed] border border-[#5A5A40]/25 text-[#5A5A40] text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Compass className="w-3 h-3" />
                          <span>{act.label}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] opacity-70 pt-1">
                    <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    {!isUser && !msg.isError && (
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="hover:underline flex items-center gap-1 cursor-pointer"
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
            <div className="flex gap-3 items-center text-xs text-[#72725e]">
              <div className="w-8 h-8 rounded-full bg-[#5A5A40] text-white flex items-center justify-center">
                <RefreshCw className="w-4 h-4 animate-spin text-[#E4E3DA]" />
              </div>
              <div className="bg-white p-3 rounded-2xl border border-black/10">
                Sedang mengkaji rujukan Fiqh Muamalah, SDGs, dan tata kelola syariah...
              </div>
            </div>
          )}
        </div>

        {/* Suggested Prompts Strip */}
        <div className="p-3 bg-[#f5f2ed] border-t border-black/5 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
          <span className="text-[10px] font-bold text-[#72725e] shrink-0 px-2">
            Topik Cepat:
          </span>
          {SUGGESTED_PROMPTS.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSend(prompt)}
              className="px-3 py-1 bg-white hover:bg-[#E4E3DA] text-[#5A5A40] border border-[#5A5A40]/20 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 bg-white border-t border-black/5 flex items-center gap-2"
        >
          <input
            type="text"
            placeholder={`Tanyakan SDGs, Fiqh Muamalah, legalitas aset, atau cara daftar UKM di ${selectedCity}...`}
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            disabled={isLoading}
            className="flex-1 text-xs text-[#2d2d22] bg-[#fafaf7] border border-black/10 rounded-full px-4 py-3 focus:outline-none focus:border-[#5A5A40]"
          />
          <button
            type="submit"
            disabled={isLoading || !inputQuery.trim()}
            className="p-3 bg-[#5A5A40] hover:bg-[#484833] disabled:opacity-50 text-white rounded-full transition-all cursor-pointer"
            title="Kirim Pertanyaan"
          >
            <Send className="w-4 h-4 text-[#E4E3DA]" />
          </button>
        </form>
      </div>
    </div>
  );
};

