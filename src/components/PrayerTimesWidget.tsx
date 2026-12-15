import React, { useState, useEffect, useMemo } from "react";
import { Clock, HeartHandshake, Compass, MapPin } from "lucide-react";

interface CityZoneConfig {
  id: string;
  label: string;
  shortZone: "WIB" | "WITA" | "WIT" | "Lokal";
  timeZone: string;
  lat: number;
  lng: number;
}

const CITY_PRESETS: CityZoneConfig[] = [
  {
    id: "jakarta",
    label: "DKI Jakarta (WIB)",
    shortZone: "WIB",
    timeZone: "Asia/Jakarta",
    lat: -6.2088,
    lng: 106.8456,
  },
  {
    id: "bandung",
    label: "Bandung (WIB)",
    shortZone: "WIB",
    timeZone: "Asia/Jakarta",
    lat: -6.9175,
    lng: 107.6191,
  },
  {
    id: "yogyakarta",
    label: "Yogyakarta (WIB)",
    shortZone: "WIB",
    timeZone: "Asia/Jakarta",
    lat: -7.7956,
    lng: 110.3695,
  },
  {
    id: "surabaya",
    label: "Surabaya (WIB)",
    shortZone: "WIB",
    timeZone: "Asia/Jakarta",
    lat: -7.2575,
    lng: 112.7521,
  },
  {
    id: "medan",
    label: "Medan (WIB)",
    shortZone: "WIB",
    timeZone: "Asia/Jakarta",
    lat: 3.5952,
    lng: 98.6722,
  },
  {
    id: "makassar",
    label: "Makassar (WITA)",
    shortZone: "WITA",
    timeZone: "Asia/Makassar",
    lat: -5.1477,
    lng: 119.4327,
  },
  {
    id: "jayapura",
    label: "Jayapura (WIT)",
    shortZone: "WIT",
    timeZone: "Asia/Jayapura",
    lat: -2.5916,
    lng: 140.669,
  },
];

// Degree trig helpers
const dtr = (d: number) => (d * Math.PI) / 180;
const rtd = (r: number) => (r * 180) / Math.PI;
const sinD = (d: number) => Math.sin(dtr(d));
const cosD = (d: number) => Math.cos(dtr(d));
const tanD = (d: number) => Math.tan(dtr(d));
const asinD = (x: number) => rtd(Math.asin(Math.max(-1, Math.min(1, x))));
const acosD = (x: number) => rtd(Math.acos(Math.max(-1, Math.min(1, x))));
const acotD = (x: number) => rtd(Math.atan(1 / x));
const atan2D = (y: number, x: number) => rtd(Math.atan2(y, x));

const fixAngle = (a: number) => {
  const res = a - 360 * Math.floor(a / 360);
  return res < 0 ? res + 360 : res;
};

const fixHour = (h: number) => {
  const res = h - 24 * Math.floor(h / 24);
  return res < 0 ? res + 24 : res;
};

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    B -
    1524.5
  );
}

function sunPosition(jd: number) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * sinD(g) + 0.02 * sinD(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = atan2D(cosD(e) * sinD(L), cosD(L)) / 15;
  const eqt = q / 15 - fixHour(RA);
  const decl = asinD(sinD(e) * sinD(L));
  return { decl, eqt };
}

/**
 * Compute daily prayer times using Kemenag RI astronomical standard:
 * Fajr = 20 deg, Isha = 18 deg, Asr = Shafi'i (shadow 1x), Sunset = 0.833 deg,
 * plus 2 minutes ihtiyat safety margin.
 */
function calculateKemenagPrayerTimes(
  year: number,
  month: number,
  day: number,
  lat: number,
  lng: number,
  tzOffsetHours: number
) {
  const jdBase = julianDate(year, month, day) - lng / 360;

  const midDay = (t: number) => {
    const eqt = sunPosition(jdBase + t).eqt;
    return fixHour(12 - eqt);
  };

  const sunAngleTime = (angle: number, t: number, ccw: boolean) => {
    const decl = sunPosition(jdBase + t).decl;
    const noon = midDay(t);
    const num = -sinD(angle) - sinD(decl) * sinD(lat);
    const den = cosD(decl) * cosD(lat);
    const cosVal = Math.max(-1, Math.min(1, num / den));
    const tDiff = (1 / 15) * acosD(cosVal);
    return noon + (ccw ? -tDiff : tDiff);
  };

  const asrTime = (factor: number, t: number) => {
    const decl = sunPosition(jdBase + t).decl;
    const angle = -acotD(factor + tanD(Math.abs(lat - decl)));
    return sunAngleTime(angle, t, false);
  };

  // Iterative refinement
  let fajr = 5 / 24;
  let sunrise = 6 / 24;
  let dhuhr = 12 / 24;
  let asr = 15 / 24;
  let maghrib = 18 / 24;
  let isha = 19 / 24;

  for (let i = 0; i < 2; i++) {
    fajr = sunAngleTime(20, fajr, true) / 24;
    sunrise = sunAngleTime(0.833, sunrise, true) / 24;
    dhuhr = midDay(dhuhr) / 24;
    asr = asrTime(1, asr) / 24;
    maghrib = sunAngleTime(0.833, maghrib, false) / 24;
    isha = sunAngleTime(18, isha, false) / 24;
  }

  const toMinutes = (dayFraction: number, ihtiyatMin: number) => {
    const localHours = fixHour(dayFraction * 24 + tzOffsetHours - lng / 15);
    return Math.round(localHours * 60) + ihtiyatMin;
  };

  return {
    subuh: toMinutes(fajr, 2),
    terbit: toMinutes(sunrise, 0),
    dzuhur: toMinutes(dhuhr, 2),
    ashar: toMinutes(asr, 2),
    maghrib: toMinutes(maghrib, 2),
    isya: toMinutes(isha, 2),
  };
}

function formatMinutesToHHMM(totalMinutes: number): string {
  const m = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function parseHHMMToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!match) return null;
  return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
}

function getZoneOffsetHours(timeZone: string, date: Date): number {
  if (timeZone === "Asia/Jakarta") return 7;
  if (timeZone === "Asia/Makassar") return 8;
  if (timeZone === "Asia/Jayapura") return 9;
  try {
    const utcStr = date.toLocaleString("en-US", { timeZone: "UTC" });
    const tzStr = date.toLocaleString("en-US", { timeZone });
    return (new Date(tzStr).getTime() - new Date(utcStr).getTime()) / 3600000;
  } catch {
    return -date.getTimezoneOffset() / 60;
  }
}

function getDatePartsInZone(date: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(date);

    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
    return {
      year: get("year"),
      month: get("month"),
      day: get("day"),
      hour: get("hour") === 24 ? 0 : get("hour"),
      minute: get("minute"),
      second: get("second"),
    };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
    };
  }
}

function detectInitialCityId(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === "Asia/Makassar") return "makassar";
    if (tz === "Asia/Jayapura") return "jayapura";
    if (tz === "Asia/Jakarta" || tz === "Asia/Pontianak") return "jakarta";
    return "local";
  } catch {
    return "jakarta";
  }
}

export const PrayerTimesWidget: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedCityId, setSelectedCityId] = useState<string>(() => detectInitialCityId());
  const [customCoords, setCustomCoords] = useState<{ lat: number; lng: number; label: string } | null>(
    null
  );
  const [apiSchedule, setApiSchedule] = useState<{
    dateKey: string;
    cityKey: string;
    times: { subuh: number; dzuhur: number; ashar: number; maghrib: number; isya: number };
  } | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const activeConfig = useMemo<CityZoneConfig>(() => {
    if (selectedCityId === "local") {
      const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta";
      const offset = getZoneOffsetHours(browserTz, now);
      const shortZone: CityZoneConfig["shortZone"] =
        offset === 7 ? "WIB" : offset === 8 ? "WITA" : offset === 9 ? "WIT" : "Lokal";
      const fallbackCoords =
        offset === 8
          ? { lat: -5.1477, lng: 119.4327 }
          : offset === 9
          ? { lat: -2.5916, lng: 140.669 }
          : { lat: -6.2088, lng: 106.8456 };
      return {
        id: "local",
        label: customCoords?.label || `Waktu Lokal (${browserTz.replace("_", " ")})`,
        shortZone,
        timeZone: browserTz,
        lat: customCoords?.lat ?? fallbackCoords.lat,
        lng: customCoords?.lng ?? fallbackCoords.lng,
      };
    }
    return CITY_PRESETS.find((c) => c.id === selectedCityId) || CITY_PRESETS[0];
  }, [selectedCityId, customCoords, now]);

  const dateParts = useMemo(
    () => getDatePartsInZone(now, activeConfig.timeZone),
    [now, activeConfig.timeZone]
  );

  const dateKey = `${dateParts.year}-${String(dateParts.month).padStart(2, "0")}-${String(
    dateParts.day
  ).padStart(2, "0")}`;

  // Fetch authoritative Kemenag RI timings via Aladhan when online, with immediate local astronomical fallback
  useEffect(() => {
    const controller = new AbortController();
    const cityKey = `${activeConfig.id}-${activeConfig.lat.toFixed(2)}-${activeConfig.lng.toFixed(2)}`;
    const dd = String(dateParts.day).padStart(2, "0");
    const mm = String(dateParts.month).padStart(2, "0");
    const yyyy = dateParts.year;

    fetch(
      `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${activeConfig.lat}&longitude=${activeConfig.lng}&method=20&timezonestring=${encodeURIComponent(
        activeConfig.timeZone
      )}`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const t = json?.data?.timings;
        if (!t) return;
        const subuh = parseHHMMToMinutes(t.Fajr);
        const dzuhur = parseHHMMToMinutes(t.Dhuhr);
        const ashar = parseHHMMToMinutes(t.Asr);
        const maghrib = parseHHMMToMinutes(t.Maghrib);
        const isya = parseHHMMToMinutes(t.Isha);
        if (
          subuh !== null &&
          dzuhur !== null &&
          ashar !== null &&
          maghrib !== null &&
          isya !== null
        ) {
          setApiSchedule({
            dateKey,
            cityKey,
            times: { subuh, dzuhur, ashar, maghrib, isya },
          });
        }
      })
      .catch(() => {
        // Offline/blocked sandbox safely falls back to Kemenag astronomical calculation
      });

    return () => controller.abort();
  }, [dateKey, activeConfig.id, activeConfig.lat, activeConfig.lng, activeConfig.timeZone]);

  const calculatedTimes = useMemo(() => {
    const cityKey = `${activeConfig.id}-${activeConfig.lat.toFixed(2)}-${activeConfig.lng.toFixed(2)}`;
    if (apiSchedule && apiSchedule.dateKey === dateKey && apiSchedule.cityKey === cityKey) {
      return apiSchedule.times;
    }
    const tzOffset = getZoneOffsetHours(activeConfig.timeZone, now);
    return calculateKemenagPrayerTimes(
      dateParts.year,
      dateParts.month,
      dateParts.day,
      activeConfig.lat,
      activeConfig.lng,
      tzOffset
    );
  }, [apiSchedule, dateKey, activeConfig, dateParts.year, dateParts.month, dateParts.day, now]);

  const nowTotalSeconds = dateParts.hour * 3600 + dateParts.minute * 60 + dateParts.second;
  const nowTotalMinutes = dateParts.hour * 60 + dateParts.minute;

  // Determine real-time passed, active/current, and next upcoming prayer
  const { prayerList, nextPrayerName, countdownText } = useMemo(() => {
    const raw = [
      { name: "Subuh", minutes: calculatedTimes.subuh },
      { name: "Dzuhur", minutes: calculatedTimes.dzuhur },
      { name: "Ashar", minutes: calculatedTimes.ashar },
      { name: "Maghrib", minutes: calculatedTimes.maghrib },
      { name: "Isya", minutes: calculatedTimes.isya },
    ];

    // Find next upcoming prayer
    let nextIdx = raw.findIndex((p) => p.minutes * 60 > nowTotalSeconds);
    let targetSeconds = 0;
    if (nextIdx === -1) {
      // Past Isya: next prayer is Subuh tomorrow
      nextIdx = 0;
      targetSeconds = (raw[0].minutes + 1440) * 60 - nowTotalSeconds;
    } else {
      targetSeconds = raw[nextIdx].minutes * 60 - nowTotalSeconds;
    }

    // Active prayer is the most recently started prayer (or Isya if before Subuh)
    const activeIdx = nextIdx === 0 && nowTotalMinutes < raw[0].minutes ? 4 : Math.max(0, nextIdx - 1);

    const h = Math.floor(targetSeconds / 3600);
    const m = Math.floor((targetSeconds % 3600) / 60);
    const s = targetSeconds % 60;
    const countdown = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(
      s
    ).padStart(2, "0")}`;

    const list = raw.map((p, idx) => ({
      name: p.name,
      time: formatMinutesToHHMM(p.minutes),
      passed: nowTotalMinutes >= p.minutes && idx !== activeIdx,
      current: idx === activeIdx && (nowTotalMinutes >= raw[0].minutes || idx === 4),
      isNext: idx === nextIdx,
    }));

    return {
      prayerList: list,
      nextPrayerName: raw[nextIdx].name,
      countdownText: countdown,
    };
  }, [calculatedTimes, nowTotalSeconds, nowTotalMinutes]);

  const currentTimeFormatted = useMemo(() => {
    const hh = String(dateParts.hour).padStart(2, "0");
    const mm = String(dateParts.minute).padStart(2, "0");
    const ss = String(dateParts.second).padStart(2, "0");
    return `${hh}:${mm}:${ss} ${activeConfig.shortZone}`;
  }, [dateParts, activeConfig.shortZone]);

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: `GPS (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
        });
        setSelectedCityId("local");
      },
      () => {
        setSelectedCityId("local");
      }
    );
  };

  return (
    <div className="bg-[#383827] text-[#E4E3DA] border-b border-black/10 px-4 py-2 text-xs rounded-2xl">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Left: Real-Time Clock & Location Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-medium text-[#f5f5f0]">
            <Clock className="w-3.5 h-3.5 text-[#A8A890]" />
            <span className="font-mono tabular-nums">{currentTimeFormatted}</span>
          </div>
          <span className="text-[#5A5A40]">|</span>
          <div className="flex items-center gap-1.5 text-[#E4E3DA]/90">
            <Compass className="w-3.5 h-3.5 text-[#A8A890]" />
            <select
              aria-label="Pilih zona waktu dan kota jadwal sholat"
              value={selectedCityId}
              onChange={(e) => setSelectedCityId(e.target.value)}
              className="bg-[#2d2d1f] text-[#E4E3DA] border border-[#5A5A40]/40 rounded-lg px-2 py-0.5 text-[11px] font-medium focus:outline-hidden cursor-pointer"
            >
              <option value="local">Waktu Lokal Perangkat</option>
              {CITY_PRESETS.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleUseBrowserGps}
              title="Gunakan koordinat GPS perangkat"
              className="p-1 rounded-md hover:bg-[#5A5A40]/40 text-[#A8A890] hover:text-white cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center: Real-Time Prayer Times Strip */}
        <div className="flex items-center gap-2 overflow-x-auto py-0.5 no-scrollbar">
          <span className="text-[#A8A890] font-semibold uppercase tracking-wider text-[10px] whitespace-nowrap">
            Jadwal Sholat:
          </span>
          {prayerList.map((p) => (
            <div
              key={p.name}
              title={
                p.current
                  ? `Waktu ${p.name} sedang berlangsung`
                  : p.isNext
                  ? `Sholat berikutnya: ${p.name}`
                  : p.passed
                  ? `${p.name} telah berlalu`
                  : p.name
              }
              className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                p.current
                  ? "bg-[#5A5A40] text-white border border-[#A8A890]/60 font-semibold shadow-xs"
                  : p.isNext
                  ? "bg-[#2d2d1f] text-[#f5f5f0] border border-[#A8A890]/35 font-medium"
                  : "bg-[#2d2d1f]/70 text-[#E4E3DA]/70"
              }`}
            >
              <span>{p.name}</span>
              <span className="font-mono tabular-nums text-[#f5f5f0]">{p.time}</span>
            </div>
          ))}
          <span className="text-[11px] font-mono tabular-nums text-[#E4E3DA]/90 whitespace-nowrap pl-1">
            · Menuju {nextPrayerName} -{countdownText}
          </span>
        </div>

        {/* Right: Barakah Note */}
        <div className="hidden xl:flex items-center gap-2 text-[#E4E3DA]/90">
          <HeartHandshake className="w-3.5 h-3.5 text-[#A8A890]" />
          <span className="font-serif italic">
            "5% dari Setiap Sewa Diwakafkan untuk Kemakmuran Masjid &amp; Ummat"
          </span>
        </div>
      </div>
    </div>
  );
};
