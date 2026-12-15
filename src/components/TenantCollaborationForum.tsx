import React, { useMemo, useState } from "react";
import { ResourceExchangePost, Tenant } from "../types";
import { MOSQUE_COMMUNITIES_LIST } from "../data/mockData";
import {
  Handshake,
  Plus,
  ShieldCheck,
  Building2,
  Clock,
  Truck,
  Laptop,
  Briefcase,
  CheckCircle2,
  X,
  Search,
} from "lucide-react";

interface TenantCollaborationForumProps {
  tenants: Tenant[];
  posts: ResourceExchangePost[];
  onAddPost: (newPost: ResourceExchangePost) => void;
  onClaimPost: (postId: string, claimingTenantName: string) => void;
}

export const TenantCollaborationForum: React.FC<TenantCollaborationForumProps> = ({
  tenants = [],
  posts = [],
  onAddPost,
  onClaimPost,
}) => {
  const safeTenants = Array.isArray(tenants) ? tenants : [];
  const verifiedTenants = useMemo(
    () => safeTenants.filter((t) => t.kycVerified && t.shariaComplianceVerified),
    [safeTenants]
  );
  const safePosts = Array.isArray(posts) ? posts : [];

  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [mosqueFilter, setMosqueFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [claimBanner, setClaimBanner] = useState<string | null>(null);
  const [selectedClaimTenantId, setSelectedClaimTenantId] = useState<string>(
    verifiedTenants[0]?.id || safeTenants[0]?.id || ""
  );

  // New Gotong Royong Post Form State
  const [authorTenantId, setAuthorTenantId] = useState<string>(
    verifiedTenants[0]?.id || safeTenants[0]?.id || ""
  );
  const [category, setCategory] = useState<ResourceExchangePost["category"]>("Office Space Hours");
  const [exchangeType, setExchangeType] = useState<ResourceExchangePost["exchangeType"]>(
    "Barter / Tukar Manfaat"
  );
  const [shariaAkad, setShariaAkad] = useState<ResourceExchangePost["shariaAkad"]>(
    "Akad Ariyah (Pinjam Pakai)"
  );
  const [title, setTitle] = useState("");
  const [quantityAvailable, setQuantityAvailable] = useState("");
  const [locationHub, setLocationHub] = useState("Masjid Agung Syariah Hub Jakarta");
  const [description, setDescription] = useState("");

  const filteredPosts = useMemo(() => {
    return safePosts.filter((p) => {
      const matchCat = categoryFilter === "All" || p.category === categoryFilter;
      const matchMosque = mosqueFilter === "All" || p.mosqueCommunity === mosqueFilter;
      const matchQuery =
        !searchQuery.trim() ||
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.tenantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchMosque && matchQuery;
    });
  }, [safePosts, categoryFilter, mosqueFilter, searchQuery]);

  const handleSubmitPost = (e: React.FormEvent) => {
    e.preventDefault();
    const tenant = verifiedTenants.find((t) => t.id === authorTenantId) || safeTenants[0];
    if (!tenant || !title.trim() || !quantityAvailable.trim()) return;

    const newPost: ResourceExchangePost = {
      id: `EXC-2026-${String(safePosts.length + 1).padStart(2, "0")}`,
      tenantId: tenant.id,
      tenantName: tenant.companyName,
      mosqueCommunity: tenant.mosqueCommunity || MOSQUE_COMMUNITIES_LIST[0],
      authorName: tenant.representativeName,
      category,
      exchangeType,
      title: title.trim(),
      description: description.trim() || "Tersedia untuk pertukaran sumber daya antar tenant terverifikasi.",
      quantityAvailable: quantityAvailable.trim(),
      locationHub: locationHub.trim() || "Hub Utama Virtual Office",
      shariaAkad,
      postedAt: "Baru saja",
      verifiedTenant: tenant.kycVerified && tenant.shariaComplianceVerified,
      claimsCount: 0,
      status: "available",
    };

    onAddPost(newPost);
    setIsPostModalOpen(false);
    setTitle("");
    setQuantityAvailable("");
    setDescription("");
  };

  const handleClaim = (post: ResourceExchangePost) => {
    const claimer = safeTenants.find((t) => t.id === selectedClaimTenantId) || safeTenants[0];
    const claimerName = claimer?.companyName || "Mitra UMKM Terverifikasi";
    onClaimPost(post.id, claimerName);
    setClaimBanner(
      `Pengajuan pertukaran "${post.title}" oleh ${claimerName} tercatat dengan ${post.shariaAkad}. PIC ${post.authorName} telah menerima notifikasi amanah.`
    );
    setTimeout(() => setClaimBanner(null), 5500);
  };

  const getCategoryIcon = (cat: ResourceExchangePost["category"]) => {
    switch (cat) {
      case "Office Space Hours":
        return Clock;
      case "Office Equipment":
        return Laptop;
      case "Logistics Capacity":
        return Truck;
      default:
        return Briefcase;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-[24px] border border-black/5 p-6 sm:p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5A5A40]">
            <ShieldCheck className="w-4 h-4" />
            <span>Verified UMKM Ecosystem · Akad Ta'awun & Gotong Royong Digital</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#2d2d22]">
            Forum Kolaborasi Tenant & Gotong Royong Resource Exchange
          </h2>
          <p className="text-xs sm:text-sm text-[#626252] max-w-2xl leading-relaxed">
            Ruang pertukaran jasa, jam ruang rapat, peralatan kantor, dan kapasitas logistik antar tenant UMKM terverifikasi KYC & Halal demi efisiensi operasional berbasis ta'awun.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsPostModalOpen(true)}
          className="px-5 py-2.5 bg-[#5A5A40] hover:bg-[#484833] text-white text-xs font-bold rounded-full shadow-xs flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Posting Penawaran Gotong Royong</span>
        </button>
      </div>

      {/* Ecosystem Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-[20px] border border-black/5 p-5 shadow-xs">
          <div className="text-xs text-[#72725e]">Tenant UMKM Terverifikasi</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#2d2d22] mt-1">
            {verifiedTenants.length} Entitas
          </div>
          <div className="text-[11px] text-[#5A5A40] mt-1">100% KYC & Bebas Riba</div>
        </div>

        <div className="bg-white rounded-[20px] border border-black/5 p-5 shadow-xs">
          <div className="text-xs text-[#72725e]">Penawaran Sumber Daya Aktif</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#5A5A40] mt-1">
            {safePosts.length} Listing
          </div>
          <div className="text-[11px] text-[#72725e] mt-1">Ruang, Alat, Logistik & Jasa</div>
        </div>

        <div className="bg-white rounded-[20px] border border-black/5 p-5 shadow-xs">
          <div className="text-xs text-[#72725e]">Total Pertukaran Terjalin</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
            {safePosts.reduce((s, p) => s + p.claimsCount, 0)} Kolaborasi
          </div>
          <div className="text-[11px] text-[#72725e] mt-1">Berbasis Akad Ariyah & Tabarru'</div>
        </div>

        <div className="bg-white rounded-[20px] border border-black/5 p-5 shadow-xs">
          <div className="text-xs text-[#72725e]">Bertindak Sebagai Tenant</div>
          <select
            value={selectedClaimTenantId}
            onChange={(e) => setSelectedClaimTenantId(e.target.value)}
            className="mt-1.5 w-full px-3 py-1.5 rounded-xl border border-black/15 bg-[#fafaf7] text-xs font-semibold text-[#2d2d22]"
          >
            {verifiedTenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.companyName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {claimBanner && (
        <div className="p-4 rounded-[18px] bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{claimBanner}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-[20px] border border-black/5 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-sm bg-[#f5f5f0]/70 px-3.5 py-2 rounded-full border border-[#5A5A40]/15">
          <Search className="w-4 h-4 text-[#72725e]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari ruang, peralatan, kapasitas logistik..."
            className="w-full text-xs bg-transparent focus:outline-hidden text-[#2d2d22]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["All", "Office Space Hours", "Office Equipment", "Logistics Capacity", "Layanan Profesional UMKM"].map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? "bg-[#5A5A40] text-white"
                    : "border border-[#5A5A40]/20 text-[#5A5A40] hover:bg-[#f5f2ed]"
                }`}
              >
                {cat === "All" ? "Semua Sumber Daya" : cat}
              </button>
            )
          )}
        </div>

        <select
          value={mosqueFilter}
          onChange={(e) => setMosqueFilter(e.target.value)}
          className="px-3.5 py-1.5 rounded-full border border-black/15 bg-[#fafaf7] text-xs font-medium text-[#2d2d22]"
        >
          <option value="All">Semua Komunitas Masjid</option>
          {MOSQUE_COMMUNITIES_LIST.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Resource Exchange Listings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredPosts.map((post) => {
          const CatIcon = getCategoryIcon(post.category);
          return (
            <div
              key={post.id}
              className="bg-white rounded-[22px] border border-black/5 p-6 shadow-xs flex flex-col justify-between gap-4 hover:border-[#5A5A40]/30 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#f5f2ed] text-[#5A5A40] flex items-center justify-center shrink-0">
                      <CatIcon className="w-4 h-4" />
                    </div>
                    <div className="text-xs">
                      <div className="font-semibold text-[#5A5A40]">{post.category}</div>
                      <div className="text-[11px] text-[#72725e]">
                        {post.exchangeType} · {post.postedAt}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[#72725e] shrink-0">{post.id}</span>
                </div>

                <h3 className="font-serif font-bold text-base text-[#2d2d22] leading-snug">
                  {post.title}
                </h3>

                <p className="text-xs text-[#626252] leading-relaxed">{post.description}</p>

                <div className="bg-[#fafaf7] rounded-[16px] p-3.5 border border-black/5 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#72725e]">Penyedia Terverifikasi:</span>
                    <span className="font-semibold text-[#2d2d22] text-right">
                      {post.tenantName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#72725e]">Komunitas Masjid:</span>
                    <span className="text-[#5A5A40] font-medium text-right flex items-center gap-1">
                      <Building2 className="w-3 h-3 shrink-0" />
                      {post.mosqueCommunity}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#72725e]">Kapasitas / Kuota:</span>
                    <span className="font-mono font-bold text-[#2d2d22]">{post.quantityAvailable}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#72725e]">Akad Syariah:</span>
                    <span className="font-semibold text-emerald-700">{post.shariaAkad}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-black/5 flex items-center justify-between gap-3 text-xs">
                <div className="text-[11px] text-[#72725e] font-mono tabular-nums">
                  {post.claimsCount} Permintaan Pertukaran
                </div>
                <button
                  type="button"
                  onClick={() => handleClaim(post)}
                  className="px-4 py-2 rounded-full bg-[#5A5A40] hover:bg-[#484833] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  <span>Ajukan Pertukaran / Klaim</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: New Resource Exchange Post */}
      {isPostModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl border border-black/10">
            <div className="flex items-center justify-between pb-3 border-b border-black/5">
              <div>
                <h3 className="font-serif font-bold text-lg text-[#2d2d22]">
                  Posting Penawaran Gotong Royong Resource Exchange
                </h3>
                <p className="text-xs text-[#72725e]">
                  Khusus tenant terverifikasi KYC & Syariah untuk berbagi jam ruang, alat, atau kapasitas logistik.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPostModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#f5f5f0] text-[#72725e] hover:text-[#2d2d22] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPost} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#2d2d22] mb-1">Tenant Penyedia (Verified)</label>
                <select
                  value={authorTenantId}
                  onChange={(e) => setAuthorTenantId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-black/15 bg-white"
                >
                  {verifiedTenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.companyName} ({t.mosqueCommunity || "Hub Utama"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#2d2d22] mb-1">Kategori Sumber Daya</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ResourceExchangePost["category"])}
                    className="w-full p-2.5 rounded-xl border border-black/15 bg-white"
                  >
                    <option value="Office Space Hours">Office Space Hours</option>
                    <option value="Office Equipment">Office Equipment</option>
                    <option value="Logistics Capacity">Logistics Capacity</option>
                    <option value="Layanan Profesional UMKM">Layanan Profesional UMKM</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#2d2d22] mb-1">Skema Pertukaran</label>
                  <select
                    value={exchangeType}
                    onChange={(e) => setExchangeType(e.target.value as ResourceExchangePost["exchangeType"])}
                    className="w-full p-2.5 rounded-xl border border-black/15 bg-white"
                  >
                    <option value="Barter / Tukar Manfaat">Barter / Tukar Manfaat</option>
                    <option value="Berbagi Gratis (Ta'awun)">Berbagi Gratis (Ta'awun)</option>
                    <option value="Subsidi Silang Komunitas">Subsidi Silang Komunitas</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#2d2d22] mb-1">Judul Penawaran</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Berbagi 4 Jam Ruang Meeting Al-Fatih atau Printer Laser A3"
                  className="w-full p-2.5 rounded-xl border border-black/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#2d2d22] mb-1">Kuota / Kapasitas Tersedia</label>
                  <input
                    type="text"
                    required
                    value={quantityAvailable}
                    onChange={(e) => setQuantityAvailable(e.target.value)}
                    placeholder="Contoh: 4 Jam / 200 kg kargo"
                    className="w-full p-2.5 rounded-xl border border-black/15"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#2d2d22] mb-1">Akad Syariah</label>
                  <select
                    value={shariaAkad}
                    onChange={(e) => setShariaAkad(e.target.value as ResourceExchangePost["shariaAkad"])}
                    className="w-full p-2.5 rounded-xl border border-black/15 bg-white"
                  >
                    <option value="Akad Ariyah (Pinjam Pakai)">Akad Ariyah (Pinjam Pakai)</option>
                    <option value="Akad Tabarru' (Hibah Manfaat)">Akad Tabarru' (Hibah Manfaat)</option>
                    <option value="Akad Ijarah Ta'awun">Akad Ijarah Ta'awun</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#2d2d22] mb-1">Lokasi Hub / Penyerahan</label>
                <input
                  type="text"
                  value={locationHub}
                  onChange={(e) => setLocationHub(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-black/15"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#2d2d22] mb-1">Deskripsi & Syarat Amanah</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan jadwal ketersediaan atau kebutuhan barter yang diinginkan..."
                  className="w-full p-2.5 rounded-xl border border-black/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/5">
                <button
                  type="button"
                  onClick={() => setIsPostModalOpen(false)}
                  className="px-4 py-2 rounded-full text-[#72725e] hover:bg-[#f5f5f0] font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-[#5A5A40] hover:bg-[#484833] text-white font-bold cursor-pointer"
                >
                  Publikasikan Penawaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
