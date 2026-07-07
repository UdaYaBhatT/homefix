"use client";
import { useEffect, useState, Suspense, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import SharedNavbar from "@/components/SharedNavbar";
import { addDoc, collection, serverTimestamp, doc, getDoc, getDocs, query, where, updateDoc } from "firebase/firestore";
import { sendNotification } from "@/lib/notifications";
import { notifyProviderWhatsApp } from "@/lib/whatsapp";
import { db } from "@/lib/firebase";
import {
  Calendar, Clock, MapPin, CheckCircle, Loader2, AlertCircle,
  ChevronRight, Navigation, ExternalLink, RefreshCw,
  Crosshair, ChevronLeft, Info, ShieldCheck, Edit3, Star, X,
  ThumbsUp, MessageCircle, ChevronDown, ChevronUp,
} from "lucide-react";

const TIMES = [
  "08:00 AM","09:00 AM","10:00 AM","11:00 AM",
  "12:00 PM","01:00 PM","02:00 PM","03:00 PM",
  "04:00 PM","05:00 PM","06:00 PM",
];

const CAT_ROUTE: Record<string, string> = {
  plumbing: "plumber", electrical: "electrical",
  painting: "painter",  beautician: "beautician",
};

const DAYS   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

type LocationMode = "none" | "live" | "manual";
type LiveLocation = { lat: number; lng: number; accuracy: number; address?: string };
type Review = {
  id: string;
  customerName: string;
  customerPhoto?: string;
  rating: number;
  comment: string;
  createdAt?: { seconds: number };
  serviceName?: string;
};

function todayMidnight(): Date {
  const d = new Date(); d.setHours(0,0,0,0); return d;
}
function daysFromToday(n: number): Date {
  const d = todayMidnight(); d.setDate(d.getDate() + n); return d;
}
function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function fromYMD(s: string): Date {
  const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d);
}
function isValidFutureDate(ymd: string): boolean {
  if (!ymd) return false;
  return fromYMD(ymd) >= todayMidnight();
}
function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-US", { weekday:"short", month:"short", day:"numeric" });
}
function daysAhead(ymd: string): number {
  return Math.round((fromYMD(ymd).getTime() - todayMidnight().getTime()) / 86_400_000);
}
function isTimeFutureEnough(timeStr: string, selectedYmd: string): boolean {
  const todayYmd = toYMD(todayMidnight());
  if (selectedYmd !== todayYmd) return true;
  const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return false;
  let h = parseInt(match[1]);
  const min = parseInt(match[2]);
  const ampm = match[3].toUpperCase();
  if (ampm === "PM" && h !== 12) h += 12;
  if (ampm === "AM" && h === 12) h = 0;
  const selected = new Date();
  selected.setHours(h, min, 0, 0);
  return selected.getTime() > Date.now() + 15 * 60 * 1000;
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res  = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`, { headers: { "Accept-Language": "en" } });
    const data = await res.json();
    return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch { return `${lat.toFixed(5)}, ${lng.toFixed(5)}`; }
}

function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const cls = size === "md" ? "w-4 h-4" : "w-3 h-3";
  return (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(s => (
        <Star key={s} className={`${cls} ${s <= Math.round(rating) ? "text-yellow-400 fill-yellow-400" : "text-gray-200 fill-gray-200"}`} />
      ))}
    </div>
  );
}

function RatingBar({ label, count, total }: { label: string; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 w-4 shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-yellow-400 rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-400 w-4 text-right">{count}</span>
    </div>
  );
}

function ProviderDetailModal({
  providerId,
  providerName,
  onClose,
}: {
  providerId: string;
  providerName: string;
  onClose: () => void;
}) {
  const [providerData, setProviderData]       = useState<Record<string, unknown> | null>(null);
  const [loadingProvider, setLoadingProvider] = useState(true);
  const [showReviews, setShowReviews]         = useState(false);
  const [reviews, setReviews]                 = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews]   = useState(false);
  const [reviewsFetched, setReviewsFetched]   = useState(false);
  const [liveCount, setLiveCount]             = useState<number | null>(null);
  const [liveRating, setLiveRating]           = useState<number | null>(null);

  useEffect(() => {
    if (!providerId) return;
    getDoc(doc(db, "users", providerId))
      .then(snap => { if (snap.exists()) setProviderData(snap.data()); })
      .catch(() => {})
      .finally(() => setLoadingProvider(false));
  }, [providerId]);

  useEffect(() => {
    if (!providerId) return;
    const syncStats = async () => {
      try {
        const snap = await getDocs(query(collection(db, "feedback"), where("providerId", "==", providerId)));
        const allRatings = snap.docs.map(d => d.data().rating || 0);
        const count  = allRatings.length;
        const newAvg = count > 0 ? parseFloat((allRatings.reduce((sum, r) => sum + r, 0) / count).toFixed(1)) : 0;
        setLiveCount(count);
        setLiveRating(count > 0 ? newAvg : null);
        const storedRating = providerData?.rating ? Number(providerData.rating) : 0;
        const storedCount  = providerData?.reviewCount ? Number(providerData.reviewCount) : 0;
        if (count !== storedCount || newAvg !== storedRating) {
          await updateDoc(doc(db, "users", providerId), { reviewCount: count, rating: newAvg });
        }
      } catch (err) { console.error("Sync error:", err); }
    };
    syncStats();
  }, [providerId, providerData]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const fetchReviews = async () => {
    const next = !showReviews;
    setShowReviews(next);
    if (!next || reviewsFetched) return;
    setLoadingReviews(true);
    try {
      const snap = await getDocs(query(collection(db, "feedback"), where("providerId", "==", providerId)));
      const fetched = snap.docs.map(d => {
        const data = d.data();
        return {
          id:            d.id,
          customerName:  data.customerName  || data.userName    || "Customer",
          customerPhoto: data.customerPhoto || data.profileImage || "",
          rating:        data.rating        || 0,
          comment:       data.comment       || data.review      || data.message || "",
          createdAt:     data.createdAt,
          serviceName:   data.serviceName   || "",
        } as Review;
      });
      setReviews(fetched);
      setLiveCount(fetched.length);
    } catch (err) { console.error("Reviews fetch error:", err); setReviews([]); }
    finally { setLoadingReviews(false); setReviewsFetched(true); }
  };

  const displayRating = liveRating ?? (providerData?.rating ? Number(providerData.rating) : null);
  const displayCount  = liveCount  ?? (providerData?.reviewCount ? Number(providerData.reviewCount) : 0);
  const dist = [5,4,3,2,1].map(star => ({ star, count: reviews.filter(r => Math.round(r.rating) === star).length }));
  const avgFromReviews = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : displayRating;
  const photo = (providerData?.profileImage as string) || (providerData?.photoUrl as string) || "";
  const name  = providerName || "Provider";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col" style={{ maxHeight: "90vh" }} onClick={e => e.stopPropagation()}>

        {/* HEADER */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 px-6 pt-8 pb-6 relative shrink-0">
          <button onClick={onClose} aria-label="Close" className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition-colors">
            <X className="w-4 h-4 text-white" />
          </button>
          {loadingProvider ? (
            <div className="flex items-center justify-center py-6"><Loader2 className="w-8 h-8 animate-spin text-white" /></div>
          ) : (
            <div className="flex flex-col items-center text-center">
              <div className="relative mb-3">
                <div className="w-20 h-20 rounded-full border-4 border-white/40 shadow-lg overflow-hidden bg-white/20 flex items-center justify-center">
                  {photo ? <img src={photo} alt={name} className="w-full h-full object-cover" /> : <span className="text-3xl font-black text-white">{name.charAt(0).toUpperCase()}</span>}
                </div>
                <span className="absolute bottom-0.5 right-0.5 w-4 h-4 bg-emerald-400 border-2 border-white rounded-full" />
              </div>
              <h2 className="text-xl font-black text-white mb-0.5">{name}</h2>
              <p className="text-blue-200 text-sm mb-2 capitalize">{(providerData?.category as string) || "Service Provider"}</p>
              <span className="flex items-center gap-1 text-xs bg-white/20 text-white px-2 py-0.5 rounded-full font-semibold mb-2">
                <CheckCircle className="w-3 h-3" /> Verified Provider
              </span>
              {displayRating && (
                <div className="flex items-center gap-1.5">
                  <StarRow rating={displayRating} size="md" />
                  <span className="text-white text-sm font-black">{displayRating.toFixed(1)}</span>
                  {displayCount > 0 && <span className="text-blue-200 text-xs">({displayCount})</span>}
                </div>
              )}
            </div>
          )}
        </div>

        {/* SCROLLABLE BODY */}
        {!loadingProvider && (
          <div className="overflow-y-auto flex-1 p-6 space-y-4">
            {providerData ? (
              <>
                {/* Stats */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-blue-50 rounded-2xl p-3 text-center">
                    <p className="text-lg font-black text-blue-600">{displayRating ? displayRating.toFixed(1) : "—"}</p>
                    <p className="text-xs text-gray-400 font-semibold">Rating</p>
                  </div>
                  <div className="bg-blue-50 rounded-2xl p-3 text-center">
                    <p className="text-lg font-black text-blue-600">{(providerData.completedJobs as number) || 0}</p>
                    <p className="text-xs text-gray-400 font-semibold">Jobs Done</p>
                  </div>
                  <div className="bg-blue-50 rounded-2xl p-3 text-center">
                    <p className="text-lg font-black text-blue-600">{(providerData.experience as number) || 0}yr</p>
                    <p className="text-xs text-gray-400 font-semibold">Experience</p>
                  </div>
                </div>

                {/* Contact + About */}
                <div className="space-y-2">
                  {providerData.phone && (
                    <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                      <span className="text-base">📞</span>
                      <span className="text-sm text-gray-700">{providerData.phone as string}</span>
                    </div>
                  )}
                  {(providerData.workDescription || providerData.bio) && (
                    <div className="bg-gray-50 rounded-2xl px-4 py-3">
                      <p className="text-xs font-bold text-gray-400 mb-1">About</p>
                      <p className="text-sm text-gray-700 leading-relaxed">{(providerData.workDescription || providerData.bio) as string}</p>
                    </div>
                  )}
                </div>

                {/* Reviews accordion */}
                <div className="border border-gray-100 rounded-2xl overflow-hidden">
                  <button onClick={fetchReviews} className="w-full flex items-center justify-between px-4 py-3.5 bg-gray-50 hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-blue-500" />
                      <span className="text-sm font-black text-gray-800">Reviews</span>
                      {displayCount > 0 && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-bold">{displayCount}</span>}
                    </div>
                    {showReviews ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </button>

                  {showReviews && (
                    <div className="px-4 pb-4 pt-3 space-y-4">
                      {loadingReviews ? (
                        <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>
                      ) : reviews.length === 0 ? (
                        <div className="text-center py-6">
                          <MessageCircle className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                          <p className="text-sm text-gray-400 font-semibold">No reviews yet</p>
                          <p className="text-xs text-gray-300">Be the first to leave a review!</p>
                        </div>
                      ) : (
                        <>
                          {/* Rating summary */}
                          <div className="bg-gray-50 rounded-2xl p-4">
                            <div className="flex items-center gap-4">
                              <div className="text-center shrink-0">
                                <p className="text-4xl font-black text-gray-900">{avgFromReviews ? Number(avgFromReviews).toFixed(1) : "—"}</p>
                                <StarRow rating={avgFromReviews || 0} size="sm" />
                                <p className="text-xs text-gray-400 mt-1">{reviews.length} reviews</p>
                              </div>
                              <div className="flex-1 space-y-1.5">
                                {dist.map(({ star, count }) => (
                                  <RatingBar key={star} label={String(star)} count={count} total={reviews.length} />
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* Review cards */}
                          <div className="space-y-3">
                            {reviews.map(r => (
                              <div key={r.id} className="border border-gray-100 rounded-2xl p-4">
                                <div className="flex items-start gap-3 mb-2">
                                  <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center shrink-0 overflow-hidden border border-blue-200">
                                    {r.customerPhoto
                                      ? <img src={r.customerPhoto} alt={r.customerName} className="w-full h-full object-cover" />
                                      : <span className="text-sm font-black text-blue-600">{(r.customerName || "C").charAt(0).toUpperCase()}</span>}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-sm font-black text-gray-900 truncate">{r.customerName || "Customer"}</p>
                                      {r.createdAt && (
                                        <p className="text-xs text-gray-400 shrink-0">
                                          {new Date(r.createdAt.seconds * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <StarRow rating={r.rating} size="sm" />
                                      <span className="text-xs text-gray-500 font-semibold">{r.rating}.0</span>
                                    </div>
                                    {r.serviceName && (
                                      <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-semibold mt-1 inline-block">{r.serviceName}</span>
                                    )}
                                  </div>
                                </div>
                                {r.comment && <p className="text-sm text-gray-600 leading-relaxed pl-12">{r.comment}</p>}
                                <div className="flex items-center gap-1.5 mt-2 pl-12">
                                  <ThumbsUp className="w-3 h-3 text-gray-300" />
                                  <span className="text-xs text-gray-400">Helpful</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <button onClick={onClose} className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl transition-colors text-sm">
                  Close
                </button>
              </>
            ) : (
              <div className="text-center py-8 text-gray-400">
                <p className="font-semibold">Provider details not found.</p>
                <button onClick={onClose} className="mt-4 text-blue-600 font-bold text-sm hover:underline">Close</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function BookingCalendar({ value, onChange }: { value: string; onChange: (ymd: string) => void }) {
  const today   = todayMidnight();
  const minDate = todayMidnight();
  const [viewYear,  setViewYear]  = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const cells = useMemo(() => {
    const first       = new Date(viewYear, viewMonth, 1);
    const startDay    = first.getDay();
    const daysInMonth = new Date(viewYear, viewMonth+1, 0).getDate();
    const grid: (Date|null)[] = [];
    for (let i=0; i<startDay; i++) grid.push(null);
    for (let d=1; d<=daysInMonth; d++) grid.push(new Date(viewYear, viewMonth, d));
    while (grid.length % 7 !== 0) grid.push(null);
    return grid;
  }, [viewYear, viewMonth]);

  const prevMonth = () => { if (viewMonth===0) { setViewYear(y=>y-1); setViewMonth(11); } else setViewMonth(m=>m-1); };
  const nextMonth = () => { if (viewMonth===11) { setViewYear(y=>y+1); setViewMonth(0); } else setViewMonth(m=>m+1); };
  const canGoPrev = useMemo(() => new Date(viewYear, viewMonth, 0) >= minDate, [viewYear, viewMonth, minDate]);

  return (
    <div className="rounded-2xl border border-gray-200 overflow-hidden select-none">
      <div className="flex items-center justify-between bg-blue-600 px-4 py-3">
        <button type="button" onClick={prevMonth} disabled={!canGoPrev} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
          <ChevronLeft className="w-4 h-4 text-white" />
        </button>
        <span className="text-white font-black text-sm tracking-wide">{MONTHS[viewMonth]} {viewYear}</span>
        <button type="button" onClick={nextMonth} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-blue-500 transition-colors">
          <ChevronRight className="w-4 h-4 text-white" />
        </button>
      </div>
      <div className="grid grid-cols-7 bg-blue-50 border-b border-gray-100">
        {DAYS.map(d => <div key={d} className="text-center text-xs font-bold text-blue-400 py-2">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 bg-white p-1 gap-0.5">
        {cells.map((cell, i) => {
          if (!cell) return <div key={`e-${i}`} />;
          const ymd = toYMD(cell);
          const isPast     = cell < minDate;
          const isToday    = toYMD(cell) === toYMD(today);
          const isSelected = ymd === value;
          const ahead      = daysAhead(ymd);
          return (
            <button key={ymd} type="button" disabled={isPast} onClick={() => !isPast && onChange(ymd)}
              className={["relative flex flex-col items-center justify-center h-10 rounded-xl text-xs font-semibold transition-all",
                isPast       ? "text-gray-300 cursor-not-allowed bg-gray-50 line-through" :
                isSelected   ? "bg-blue-600 text-white shadow-md scale-105" :
                isToday      ? "text-blue-600 border-2 border-blue-400 bg-blue-50 hover:bg-blue-100 font-black" :
                               "text-gray-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"].join(" ")}>
              {cell.getDate()}
              {isToday && !isSelected && <span className="absolute bottom-1 w-1 h-1 rounded-full bg-blue-500" />}
              {ahead===1 && !isSelected && !isPast && <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-green-400" />}
            </button>
          );
        })}
      </div>
      <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-100 flex items-center gap-4 text-xs text-gray-400 flex-wrap">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-blue-600 inline-block" /> Selected</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 border-blue-400 bg-blue-50 inline-block" /> Today</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-400 inline-block" /> Tomorrow</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-gray-200 inline-block" /> Unavailable</span>
      </div>
    </div>
  );
}

const QUICK_DAYS = [0, 1, 2, 3, 5, 7];
function QuickDatePicker({ value, onChange }: { value: string; onChange: (ymd: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {QUICK_DAYS.map(n => {
        const d   = daysFromToday(n);
        const ymd = toYMD(d);
        const sel = value === ymd;
        const label = n===0?"Today":n===1?"Tomorrow":n===2?"In 2 days":n===3?"In 3 days":n===5?"In 5 days":"In 1 week";
        return (
          <button key={n} type="button" onClick={() => onChange(ymd)}
            className={["px-3 py-2 rounded-xl text-xs font-bold border transition-all flex flex-col items-center gap-0.5",
              sel   ? "bg-blue-600 text-white border-blue-600 shadow-sm" :
              n===0 ? "border-blue-400 text-blue-600 bg-blue-50 hover:bg-blue-100" :
                      "border-gray-200 text-gray-600 hover:border-blue-300 hover:bg-blue-50"].join(" ")}>
            <span>{label}</span>
            <span className={`font-normal ${sel?"text-blue-200":n===0?"text-blue-400":"text-gray-400"}`}>
              {d.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function LocationSection({
  address, setAddress, locationMode, setLocationMode, liveLocation, setLiveLocation,
}: {
  address: string; setAddress: (v: string) => void;
  locationMode: LocationMode; setLocationMode: (v: LocationMode) => void;
  liveLocation: LiveLocation | null; setLiveLocation: (v: LiveLocation | null) => void;
}) {
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError,   setGpsError]   = useState("");

  const getLocation = () => {
    if (!navigator.geolocation) { setGpsError("Geolocation is not supported by your browser."); return; }
    setGpsLoading(true); setGpsError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        const addr = await reverseGeocode(lat, lng);
        setLiveLocation({ lat, lng, accuracy: Math.round(accuracy) });
        setAddress(addr); setLocationMode("live"); setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === 1)      setGpsError("Location access denied. Please allow location access in your browser settings and try again.");
        else if (err.code === 2) setGpsError("Location unavailable. Please check your device GPS and try again.");
        else                     setGpsError("Timed out getting your location. Please try again.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const googleMapsUrl = liveLocation ? `https://www.google.com/maps?q=${liveLocation.lat},${liveLocation.lng}` : null;

  return (
    <div className="space-y-3">
      <label className="block text-sm font-bold text-gray-700 flex items-center gap-1.5">
        <MapPin className="w-4 h-4 text-gray-400" /> Your Location *
      </label>
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
        <p className="text-blue-700 text-xs font-semibold mb-3 flex items-center gap-1.5">
          <Navigation className="w-4 h-4" /> Live GPS location is required so the provider can find you accurately.
        </p>
        {locationMode !== "live" ? (
          <button type="button" onClick={getLocation} disabled={gpsLoading}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors">
            {gpsLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Detecting location…</> : <><Crosshair className="w-4 h-4" /> Share My Live Location</>}
          </button>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                <div className="w-8 h-8 bg-blue-600 rounded-xl flex items-center justify-center shrink-0 mt-0.5">
                  <Crosshair className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-blue-800 font-bold text-xs mb-0.5 flex items-center gap-1.5">
                    📍 Location Captured
                    <span className="bg-green-100 text-green-700 text-xs font-bold px-1.5 py-0.5 rounded-full">LIVE</span>
                  </p>
                  <p className="text-blue-600 text-xs line-clamp-2 leading-relaxed">{address}</p>
                  <p className="text-blue-400 text-xs mt-1">Accuracy: ±{liveLocation?.accuracy}m</p>
                </div>
              </div>
              <div className="flex flex-col gap-1.5 shrink-0">
                {googleMapsUrl && (
                  <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-blue-600 font-semibold hover:underline whitespace-nowrap">
                    <ExternalLink className="w-3 h-3" /> View Map
                  </a>
                )}
                <button type="button" onClick={getLocation} disabled={gpsLoading} className="flex items-center gap-1 text-xs text-blue-500 font-semibold whitespace-nowrap disabled:opacity-50">
                  <RefreshCw className={`w-3 h-3 ${gpsLoading ? "animate-spin" : ""}`} />
                  {gpsLoading ? "Updating…" : "Refresh"}
                </button>
              </div>
            </div>
            {liveLocation && (
              <div className="rounded-xl overflow-hidden border border-blue-200 h-32 bg-blue-100">
                <iframe title="Location preview"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${liveLocation.lng-0.003},${liveLocation.lat-0.002},${liveLocation.lng+0.003},${liveLocation.lat+0.002}&layer=mapnik&marker=${liveLocation.lat},${liveLocation.lng}`}
                  className="w-full h-full border-0" loading="lazy" />
              </div>
            )}
          </div>
        )}
        {gpsError && (
          <div className="mt-3 flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p>{gpsError}</p>
              <button onClick={getLocation} disabled={gpsLoading} className="mt-1.5 text-red-600 font-bold hover:underline flex items-center gap-1">
                <RefreshCw className="w-3 h-3" /> Try again
              </button>
            </div>
          </div>
        )}
      </div>
      {locationMode !== "live" && !gpsError && (
        <p className="text-xs text-gray-400 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 shrink-0" /> Your GPS coordinates will be shared securely with the service provider only.
        </p>
      )}
    </div>
  );
}

function TimePicker({ value, onChange, selectedDate }: { value: string; onChange: (t: string) => void; selectedDate: string; }) {
  const [manualMode,   setManualMode]   = useState(false);
  const [manualHour,   setManualHour]   = useState("12");
  const [manualMinute, setManualMinute] = useState("00");
  const [manualAmPm,   setManualAmPm]   = useState<"AM"|"PM">("PM");
  const [manualError,  setManualError]  = useState("");
  const isToday = selectedDate === toYMD(todayMidnight());

  const applyManual = () => {
    setManualError("");
    const h = parseInt(manualHour); const m = parseInt(manualMinute);
    if (isNaN(h) || h < 1 || h > 12) { setManualError("Hour must be 1–12."); return; }
    if (isNaN(m) || m < 0 || m > 59) { setManualError("Minutes must be 00–59."); return; }
    const formatted = `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")} ${manualAmPm}`;
    if (!isTimeFutureEnough(formatted, selectedDate)) { setManualError("This time has already passed. Please choose a time at least 15 minutes from now."); return; }
    onChange(formatted); setManualMode(false);
  };

  return (
    <div>
      {!manualMode && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
          {TIMES.map(t => {
            const tooEarly = isToday && !isTimeFutureEnough(t, selectedDate);
            return (
              <button key={t} type="button" onClick={() => !tooEarly && onChange(t)} disabled={tooEarly}
                className={["py-2.5 px-2 text-xs font-bold rounded-xl border transition-all",
                  tooEarly ? "border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed line-through" :
                  value===t ? "bg-blue-600 text-white border-blue-600 shadow-sm" :
                              "border-gray-200 text-gray-600 hover:border-blue-300 hover:bg-blue-50"].join(" ")}>
                {t}
              </button>
            );
          })}
        </div>
      )}
      {manualMode ? (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-3">
          <p className="text-blue-700 text-xs font-bold flex items-center gap-1.5"><Edit3 className="w-3.5 h-3.5" /> Enter a custom time</p>
          <div className="flex items-center gap-2">
            <input type="number" min={1} max={12} value={manualHour} onChange={e => setManualHour(e.target.value)} placeholder="HH"
              className="w-16 text-center border border-gray-300 rounded-xl px-2 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400" />
            <span className="text-gray-500 font-bold text-lg">:</span>
            <input type="number" min={0} max={59} value={manualMinute} onChange={e => setManualMinute(e.target.value.padStart(2,"0"))} placeholder="MM"
              className="w-16 text-center border border-gray-300 rounded-xl px-2 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400" />
            <div className="flex rounded-xl overflow-hidden border border-gray-300">
              {(["AM","PM"] as const).map(ap => (
                <button key={ap} type="button" onClick={() => setManualAmPm(ap)}
                  className={["px-3 py-2.5 text-xs font-bold transition-colors", manualAmPm===ap ? "bg-blue-600 text-white" : "text-gray-500 hover:bg-gray-100"].join(" ")}>{ap}</button>
              ))}
            </div>
            <button type="button" onClick={applyManual} className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors">Set Time</button>
          </div>
          {manualError && <p className="text-red-600 text-xs flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5 shrink-0" /> {manualError}</p>}
          <button type="button" onClick={() => { setManualMode(false); setManualError(""); }} className="text-xs text-gray-400 hover:text-gray-600 underline">← Back to preset slots</button>
        </div>
      ) : (
        <button type="button" onClick={() => setManualMode(true)}
          className="w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-gray-300 rounded-2xl text-xs text-gray-500 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50/40 transition-all">
          <Edit3 className="w-3.5 h-3.5" /> Enter a custom time manually
        </button>
      )}
      {value && (
        <p className="text-xs text-green-600 mt-2 flex items-center gap-1.5">
          <CheckCircle className="w-3.5 h-3.5" /> Slot selected: <strong>{value}</strong>
        </p>
      )}
    </div>
  );
}

function BookContent() {
  const { user, isAuthenticated, loading } = useAuth();
  const router  = useRouter();
  const params  = useSearchParams();

  const serviceName       = params.get("service")      || "Home Service";
  const category          = params.get("category")     || "plumbing";
  const price             = params.get("price")        || "0";
  const duration          = params.get("duration")     || "";
  const providerId        = params.get("providerId")   || "";
  const providerNameParam = params.get("providerName") ? decodeURIComponent(params.get("providerName")!) : "";

  const [date,              setDate]              = useState("");
  const [time,              setTime]              = useState("");
  const [address,           setAddress]           = useState("");
  const [notes,             setNotes]             = useState("");
  const [submitting,        setSubmitting]        = useState(false);
  const [success,           setSuccess]           = useState(false);
  const [bookingId,         setBookingId]         = useState("");
  const [error,             setError]             = useState("");
  const [providerName,      setProviderName]      = useState(providerNameParam);
  const [dateError,         setDateError]         = useState("");
  const [showCalendar,      setShowCalendar]      = useState(false);
  const [locationMode,      setLocationMode]      = useState<LocationMode>("none");
  const [liveLocation,      setLiveLocation]      = useState<LiveLocation | null>(null);
  const [showProviderModal, setShowProviderModal] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) router.push(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [loading, isAuthenticated, router]);

  useEffect(() => {
    if (!providerId || providerNameParam) return;
    getDoc(doc(db, "users", providerId))
      .then(snap => { if (snap.exists()) setProviderName(snap.data().fullName || snap.data().name || ""); })
      .catch(() => {});
  }, [providerId, providerNameParam]);

  const handleDateChange = (ymd: string) => {
    setDateError(""); setError(""); setTime("");
    if (!ymd) { setDate(""); return; }
    if (fromYMD(ymd) < todayMidnight()) { setDateError("⛔ Past dates are not allowed. Please select today or a future date."); setDate(""); return; }
    setDate(ymd); setShowCalendar(false);
  };

  const handleSubmit = async () => {
    setError(""); setDateError("");
    if (!date) { setError("Please select a booking date."); return; }
    if (!isValidFutureDate(date)) { setDateError("⛔ Invalid date. Only today or future dates are accepted."); setDate(""); return; }
    if (!time) { setError("Please select a time slot."); return; }
    if (!isTimeFutureEnough(time, date)) { setError("The selected time has already passed. Please choose a time at least 15 minutes from now."); return; }
    if (locationMode !== "live" || !liveLocation) { setError("Please share your live GPS location to continue."); return; }
    if (!address.trim()) { setError("Location address could not be detected. Please try sharing your location again."); return; }

    setSubmitting(true);
    if (!user?.uid) { setError("You must be logged in to book a service."); setSubmitting(false); return; }

    try {
      const selectedDate = fromYMD(date);
      const bookingData: Record<string, unknown> = {
        serviceName, serviceCategory: category, totalAmount: Number(price) || 0, duration: duration || 0,
        scheduledDate: date, scheduledTime: time, address: address.trim(), notes: notes || "",
        customerId: user?.uid || "", customerName: user?.name || "", customerEmail: user?.email || "",
        status: "pending", paymentStatus: "unpaid", locationMode: "live",
        scheduledTimestamp: isNaN(selectedDate.getTime()) ? Date.now() : selectedDate.getTime(),
        createdAt: serverTimestamp(),
      };
      if (liveLocation) {
        bookingData.liveLocation = { lat: liveLocation.lat, lng: liveLocation.lng, accuracy: liveLocation.accuracy, mapsUrl: `https://www.google.com/maps?q=${liveLocation.lat},${liveLocation.lng}` };
      }
      if (providerId) { bookingData.providerId = providerId; bookingData.providerName = providerName || ""; }

      const ref = await addDoc(collection(db, "bookings"), bookingData);
      setBookingId(ref.id);

      if (providerId) await sendNotification(providerId, "New Booking Request", `${user?.name || "A customer"} booked ${serviceName} on ${date} at ${time}`, "booking_new", ref.id);
      if (user?.uid)  await sendNotification(user.uid, "Booking Submitted", `Your booking for ${serviceName} on ${date} at ${time} has been received.`, "booking_new", ref.id);

      if (providerId) {
        notifyProviderWhatsApp(providerId, {
          bookingId: ref.id, customerName: user?.name || "Customer", customerPhone: user?.phone || "",
          customerEmail: user?.email || "", serviceName, serviceCategory: category, scheduledDate: date,
          scheduledTime: time, address: address.trim(), totalAmount: Number(price), notes: notes || "",
          locationMode: "live", liveLocationUrl: `https://www.google.com/maps?q=${liveLocation.lat},${liveLocation.lng}`,
        }).then(r => { if (r.success) console.log("[WhatsApp] Sent:", r.messageSid); else console.warn("[WhatsApp] Failed:", r.error); })
          .catch(e => console.warn("[WhatsApp] Error:", e));
      }
      setSuccess(true);
    } catch (err) {
      console.error("Booking error:", err);
      setError(`Booking failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally { setSubmitting(false); }
  };

  const selectedDateObj = date ? fromYMD(date) : null;
  const daysUntil       = date ? daysAhead(date) : 0;
  const friendlyDate    = selectedDateObj ? fmtDate(selectedDateObj) : "";
  const isToday         = date === toYMD(todayMidnight());
  const backRoute       = `/services/${CAT_ROUTE[category] || "plumber"}`;

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>;

  if (user?.role === "provider" || user?.role === "admin") return (
    <div className="min-h-screen bg-gray-50"><SharedNavbar />
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-10">
          <div className="w-20 h-20 bg-red-100 rounded-3xl flex items-center justify-center mx-auto mb-6"><ShieldCheck className="w-10 h-10 text-red-500" /></div>
          <h1 className="text-2xl font-black text-gray-900 mb-2">Access Restricted</h1>
          <p className="text-gray-500 text-sm mb-6">{user?.role === "provider" ? "As a service provider, you cannot book services. Please use your provider dashboard to manage your bookings." : "Admins cannot book services."}</p>
          <Link href={user?.role === "provider" ? "/provider-dashboard" : "/admin"} className="w-full inline-block py-3 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl transition-colors text-sm mb-3">
            {user?.role === "provider" ? "Go to Provider Dashboard" : "Go to Admin Panel"}
          </Link>
          <Link href="/" className="w-full inline-block py-3 border border-gray-200 text-gray-600 font-semibold rounded-2xl hover:bg-gray-50 transition-colors text-sm">Back to Home</Link>
        </div>
      </div>
    </div>
  );

  if (success) return (
    <div className="min-h-screen bg-gray-50"><SharedNavbar />
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-10">
          <div className="w-20 h-20 bg-emerald-100 rounded-3xl flex items-center justify-center mx-auto mb-6"><CheckCircle className="w-10 h-10 text-emerald-600" /></div>
          <h1 className="text-2xl font-black text-gray-900 mb-2">Booking Confirmed!</h1>
          <p className="text-gray-500 text-sm mb-4">Your booking for <strong>{serviceName}</strong> has been submitted.</p>
          <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 text-blue-700 text-sm font-bold px-4 py-2 rounded-full mb-4">
            <Calendar className="w-4 h-4" />{friendlyDate} at {time}
            <span className="text-xs font-normal text-blue-500 ml-1">{isToday ? "(Today)" : daysUntil===1 ? "(Tomorrow)" : `(In ${daysUntil} days)`}</span>
          </div>
          {liveLocation && (
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 mb-4 text-left">
              <p className="text-blue-700 text-xs font-semibold flex items-center gap-1.5 mb-1"><Navigation className="w-3.5 h-3.5" /> Live Location Shared</p>
              <p className="text-blue-600 text-xs">{address}</p>
              <a href={`https://www.google.com/maps?q=${liveLocation.lat},${liveLocation.lng}`} target="_blank" rel="noopener noreferrer" className="text-blue-500 text-xs hover:underline flex items-center gap-1 mt-1">
                <ExternalLink className="w-3 h-3" /> Open in Google Maps
              </a>
            </div>
          )}
          <div className="bg-gray-50 rounded-2xl p-4 mb-6 text-left">
            <p className="text-gray-400 text-xs mb-1">Booking ID</p>
            <p className="font-mono font-bold text-gray-700 text-xs break-all">{bookingId}</p>
          </div>
          <div className="flex flex-col gap-3">
            <Link href="/mybookings" className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl transition-colors text-sm">View My Bookings</Link>
            <Link href="/" className="w-full py-3 border border-gray-200 text-gray-600 font-semibold rounded-2xl hover:bg-gray-50 transition-colors text-sm">Back to Home</Link>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <SharedNavbar />

      {showProviderModal && providerId && (
        <ProviderDetailModal providerId={providerId} providerName={providerName} onClose={() => setShowProviderModal(false)} />
      )}

      <div className="max-w-lg mx-auto px-4 py-8">
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
          <Link href="/" className="hover:text-blue-600">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <Link href={backRoute} className="hover:text-blue-600 capitalize">{category}</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-gray-700 font-medium">Book</span>
        </nav>

        <div className="bg-white rounded-3xl border border-gray-100 p-6 mb-4">
          <h1 className="text-2xl font-black text-gray-900 mb-1">Book Service</h1>
          <p className="text-gray-400 text-sm">{serviceName}</p>
          <div className="flex items-center gap-4 mt-3 flex-wrap">
            <span className="text-2xl font-black text-blue-600">Rs. {Number(price).toLocaleString()}</span>
            {duration && <span className="text-sm text-gray-400">· {duration}</span>}
            {providerName && (
              <button type="button" onClick={() => setShowProviderModal(true)} className="text-sm text-blue-600 font-semibold hover:underline flex items-center gap-1">
                · 👤 {providerName}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 text-amber-700 text-xs rounded-2xl p-3 mb-4">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span><strong>Booking Policy:</strong> You can book for <strong>today</strong> or any future date. For same-day bookings, the selected time must be at least <strong>15 minutes</strong> from now. Live GPS location is <strong>required</strong> for all bookings.</span>
        </div>

        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-2xl p-4 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <div className="bg-white rounded-3xl border border-gray-100 p-6 space-y-7">

          {/* DATE */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-blue-500" /> Select Date *
            </label>
            <div className="mb-4">
              <p className="text-xs text-gray-400 font-semibold mb-2">Quick select</p>
              <QuickDatePicker value={date} onChange={handleDateChange} />
            </div>
            <button type="button" onClick={() => setShowCalendar(v => !v)}
              className="w-full flex items-center justify-between px-4 py-2.5 border border-dashed border-gray-300 rounded-2xl text-sm text-gray-500 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50/40 transition-all">
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                {date
                  ? <><strong className="text-gray-900">{friendlyDate}</strong><span className="text-gray-400 text-xs ml-1">{isToday ? "(Today)" : daysUntil===1 ? "(Tomorrow)" : `(In ${daysUntil} days)`}</span></>
                  : "Or pick a specific date from calendar"}
              </span>
              <ChevronRight className={`w-4 h-4 transition-transform ${showCalendar ? "rotate-90" : ""}`} />
            </button>
            {showCalendar && (
              <div className="mt-3 animate-in fade-in slide-in-from-top-2 duration-200">
                <BookingCalendar value={date} onChange={handleDateChange} />
              </div>
            )}
            {dateError && (
              <div className="flex items-center gap-2 mt-2 text-red-600 text-xs bg-red-50 border border-red-200 rounded-xl p-3">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {dateError}
              </div>
            )}
            {date && !dateError && (
              <div className="mt-3 flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-2.5">
                <CheckCircle className="w-4 h-4 text-green-600 shrink-0" />
                <div>
                  <p className="text-green-700 text-sm font-bold">{friendlyDate}</p>
                  <p className="text-green-500 text-xs">{isToday ? "Today — choose a time at least 15 min from now" : daysUntil===1 ? "Tomorrow" : `${daysUntil} days from today`}</p>
                </div>
                <button type="button" onClick={() => { setDate(""); setTime(""); setShowCalendar(true); }} className="ml-auto text-green-400 hover:text-red-500 transition-colors text-xs font-semibold">Change</button>
              </div>
            )}
          </div>

          {/* TIME */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-blue-500" /> Select Time *
              {isToday && <span className="ml-auto text-xs font-normal text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">Past slots hidden for today</span>}
            </label>
            <TimePicker value={time} onChange={setTime} selectedDate={date} />
          </div>

          {/* LOCATION */}
          <LocationSection address={address} setAddress={setAddress} locationMode={locationMode} setLocationMode={setLocationMode} liveLocation={liveLocation} setLiveLocation={setLiveLocation} />

          {/* NOTES */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Additional Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any special instructions, landmarks, or details…" rows={2}
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition resize-none" />
          </div>

          {/* SUMMARY */}
          {(date || time) && (
            <div className="bg-gray-50 rounded-2xl border border-gray-100 p-4 space-y-1.5 text-sm">
              <p className="font-black text-gray-700 text-xs uppercase tracking-wide mb-2">Booking Summary</p>
              <div className="flex justify-between text-gray-600"><span>Service</span><span className="font-semibold text-gray-900 text-right max-w-[60%] truncate">{serviceName}</span></div>
              {date && <div className="flex justify-between text-gray-600"><span>Date</span><span className="font-semibold text-gray-900">{friendlyDate}<span className="text-gray-400 text-xs ml-1">{isToday ? "(Today)" : daysUntil===1 ? "(Tomorrow)" : `(+${daysUntil} days)`}</span></span></div>}
              {time && <div className="flex justify-between text-gray-600"><span>Time</span><span className="font-semibold text-gray-900">{time}</span></div>}
              <div className="flex justify-between text-gray-600 pt-1 border-t border-gray-200 mt-1"><span>Total</span><span className="font-black text-blue-600 text-base">Rs. {Number(price).toLocaleString()}</span></div>
            </div>
          )}

          {/* SUBMIT */}
          <button onClick={handleSubmit} disabled={submitting || !date || !time || locationMode !== "live" || !liveLocation}
            className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black rounded-2xl transition-colors flex items-center justify-center gap-2 text-sm">
            {submitting ? <><Loader2 className="w-4 h-4 animate-spin" />Booking…</> : <><Navigation className="w-4 h-4" /> Confirm Booking · Rs. {Number(price).toLocaleString()}</>}
          </button>

          <p className="text-center text-xs text-gray-400 flex items-center justify-center gap-1.5">
            <Info className="w-3.5 h-3.5" /> Your GPS coordinates will be shared securely with the provider.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>}>
      <BookContent />
    </Suspense>
  );
}