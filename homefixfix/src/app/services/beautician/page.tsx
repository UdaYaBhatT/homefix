"use client";
import { useEffect, useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Clock, Shield, Loader2, Sparkles, ChevronRight, Star, CheckCircle, User, X, ChevronDown, ChevronUp, ThumbsUp, MessageCircle } from "lucide-react";
import SharedNavbar from "@/components/SharedNavbar";
import { collection, query, where, getDocs, doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

const DEFAULT_SERVICES = [
  { name: "Bridal Makeup", basePrice: 5000, duration: "3-4 hours", img: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=600&auto=format", desc: "Complete bridal makeup with trial and final look." },
  { name: "Hair Styling", basePrice: 1200, duration: "1-2 hours", img: "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=600&auto=format", desc: "Professional hair styling, blowout and setting." },
  { name: "Facial & Skin Care", basePrice: 1500, duration: "1-1.5 hours", img: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=600&auto=format", desc: "Deep cleansing facial and skin treatment at home." },
  { name: "Manicure & Pedicure", basePrice: 800, duration: "1-1.5 hours", img: "https://images.unsplash.com/photo-1604654894610-df63bc536371?w=600&auto=format", desc: "Full nail care with shaping, polish and spa treatment." },
  { name: "Party Makeup", basePrice: 2000, duration: "1.5-2 hours", img: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&auto=format", desc: "Glamorous party and event makeup looks." },
  { name: "Eyebrow & Threading", basePrice: 500, duration: "30-45 min", img: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=600&auto=format", desc: "Expert eyebrow shaping, threading and tinting." },
];

type Svc = typeof DEFAULT_SERVICES[0];

type Provider = {
  uid: string;
  fullName?: string;
  name?: string;
  rating?: number;
  completedJobs?: number;
  experience?: number;
  bio?: string;
  services?: Record<string, string>;
  isApproved?: boolean;
  category?: string;
  phone?: string;
  workDescription?: string;
  photoUrl?: string;
  profileImage?: string;
  reviewCount?: number;
};

type Review = {
  id: string;
  customerName: string;
  customerPhoto?: string;
  rating: number;
  comment: string;
  createdAt?: { seconds: number };
  serviceName?: string;
};

// ── STAR ROW ───────────────────────────────────────────────────────────────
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

// ── RATING BAR ─────────────────────────────────────────────────────────────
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

// ── PROVIDER DETAIL MODAL ──────────────────────────────────────────────────
function ProviderDetailModal({ provider, onClose, onBook }: {
  provider: Provider;
  onClose: () => void;
  onBook: () => void;
}) {
  const name = provider.fullName || provider.name || "Provider";
  const photo = provider.profileImage || provider.photoUrl || "";

  const [showReviews, setShowReviews]       = useState(false);
  const [reviews, setReviews]               = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewsFetched, setReviewsFetched] = useState(false);
  const [liveCount, setLiveCount]           = useState<number | null>(null);
  const [liveRating, setLiveRating]         = useState<number | null>(null);

  const displayRating = liveRating ?? (provider.rating ? Number(provider.rating) : null);
  const displayCount  = liveCount  ?? (provider.reviewCount || 0);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  useEffect(() => {
    const syncStats = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "feedback"), where("providerId", "==", provider.uid))
        );
        const allRatings = snap.docs.map(d => d.data().rating || 0);
        const count  = allRatings.length;
        const newAvg = count > 0
          ? parseFloat((allRatings.reduce((sum, r) => sum + r, 0) / count).toFixed(1))
          : 0;
        setLiveCount(count);
        setLiveRating(count > 0 ? newAvg : null);
        if (count !== provider.reviewCount || newAvg !== provider.rating) {
          await updateDoc(doc(db, "users", provider.uid), {
            reviewCount: count,
            rating: newAvg,
          });
        }
      } catch (err) {
        console.error("Sync error:", err);
      }
    };
    syncStats();
  }, [provider.uid]);

  const fetchReviews = async () => {
    const next = !showReviews;
    setShowReviews(next);
    if (!next || reviewsFetched) return;
    setLoadingReviews(true);
    try {
      const snap = await getDocs(
        query(collection(db, "feedback"), where("providerId", "==", provider.uid))
      );
      const fetched = snap.docs.map(d => {
        const data = d.data();
        return {
          id: d.id,
          customerName:  data.customerName  || data.userName    || "Customer",
          customerPhoto: data.customerPhoto  || data.profileImage || "",
          rating:        data.rating         || 0,
          comment:       data.comment        || data.review      || data.message || "",
          createdAt:     data.createdAt,
          serviceName:   data.serviceName    || "",
        } as Review;
      });
      setReviews(fetched);
      setLiveCount(fetched.length);
    } catch (err) {
      console.error("Reviews fetch error:", err);
      setReviews([]);
    } finally {
      setLoadingReviews(false);
      setReviewsFetched(true);
    }
  };

  const dist = [5,4,3,2,1].map(star => ({
    star,
    count: reviews.filter(r => Math.round(r.rating) === star).length,
  }));

  const avgFromReviews = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : displayRating;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}>
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col"
        style={{ maxHeight: "90vh" }}
        onClick={e => e.stopPropagation()}>

        {/* ── HEADER ── */}
        <div className="bg-gradient-to-br from-pink-500 to-pink-600 px-6 pt-8 pb-6 relative shrink-0">
          <button onClick={onClose} aria-label="Close"
            className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition-colors">
            <X className="w-4 h-4 text-white" />
          </button>
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-3">
              <div className="w-20 h-20 rounded-full border-4 border-white/40 shadow-lg overflow-hidden bg-white/20 flex items-center justify-center">
                {photo
                  ? <img src={photo} alt={name} className="w-full h-full object-cover" />
                  : <span className="text-3xl font-black text-white">{name.charAt(0).toUpperCase()}</span>}
              </div>
              <span className="absolute bottom-0.5 right-0.5 w-4 h-4 bg-emerald-400 border-2 border-white rounded-full" />
            </div>
            <h2 className="text-xl font-black text-white mb-0.5">{name}</h2>
            <p className="text-pink-100 text-sm mb-2 capitalize">{provider.category || "Beautician"}</p>
            <span className="flex items-center gap-1 text-xs bg-white/20 text-white px-2 py-0.5 rounded-full font-semibold mb-2">
              <CheckCircle className="w-3 h-3" /> Verified Provider
            </span>
            {displayRating && (
              <div className="flex items-center gap-1.5">
                <StarRow rating={displayRating} size="md" />
                <span className="text-white text-sm font-black">{displayRating.toFixed(1)}</span>
                {displayCount > 0 && (
                  <span className="text-pink-200 text-xs">({displayCount})</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── SCROLLABLE BODY ── */}
        <div className="overflow-y-auto flex-1 p-6 space-y-4">

          <div className="grid grid-cols-3 gap-2">
            <div className="bg-pink-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-pink-600">
                {displayRating ? displayRating.toFixed(1) : "—"}
              </p>
              <p className="text-xs text-gray-400 font-semibold">Rating</p>
            </div>
            <div className="bg-pink-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-pink-600">{provider.completedJobs || 0}</p>
              <p className="text-xs text-gray-400 font-semibold">Jobs Done</p>
            </div>
            <div className="bg-pink-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-pink-600">{provider.experience || 0}yr</p>
              <p className="text-xs text-gray-400 font-semibold">Experience</p>
            </div>
          </div>

          <div className="space-y-2">
            {provider.phone && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                <span className="text-base">📞</span>
                <span className="text-sm text-gray-700">{provider.phone}</span>
              </div>
            )}
            {(provider.workDescription || provider.bio) && (
              <div className="bg-gray-50 rounded-2xl px-4 py-3">
                <p className="text-xs font-bold text-gray-400 mb-1">About</p>
                <p className="text-sm text-gray-700 leading-relaxed">
                  {provider.workDescription || provider.bio}
                </p>
              </div>
            )}
          </div>

          <div className="border border-gray-100 rounded-2xl overflow-hidden">
            <button
              onClick={fetchReviews}
              className="w-full flex items-center justify-between px-4 py-3.5 bg-gray-50 hover:bg-gray-100 transition-colors">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-pink-500" />
                <span className="text-sm font-black text-gray-800">Reviews</span>
                {displayCount > 0 && (
                  <span className="text-xs bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full font-bold">
                    {displayCount}
                  </span>
                )}
              </div>
              {showReviews
                ? <ChevronUp className="w-4 h-4 text-gray-400" />
                : <ChevronDown className="w-4 h-4 text-gray-400" />}
            </button>

            {showReviews && (
              <div className="px-4 pb-4 pt-3 space-y-4">
                {loadingReviews ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="w-6 h-6 animate-spin text-pink-500" />
                  </div>
                ) : reviews.length === 0 ? (
                  <div className="text-center py-6">
                    <MessageCircle className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                    <p className="text-sm text-gray-400 font-semibold">No reviews yet</p>
                    <p className="text-xs text-gray-300">Be the first to leave a review!</p>
                  </div>
                ) : (
                  <>
                    <div className="bg-gray-50 rounded-2xl p-4">
                      <div className="flex items-center gap-4">
                        <div className="text-center shrink-0">
                          <p className="text-4xl font-black text-gray-900">
                            {avgFromReviews ? Number(avgFromReviews).toFixed(1) : "—"}
                          </p>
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

                    <div className="space-y-3">
                      {reviews.map(r => (
                        <div key={r.id} className="border border-gray-100 rounded-2xl p-4">
                          <div className="flex items-start gap-3 mb-2">
                            <div className="w-9 h-9 rounded-full bg-pink-100 flex items-center justify-center shrink-0 overflow-hidden border border-pink-200">
                              {r.customerPhoto
                                ? <img src={r.customerPhoto} alt={r.customerName} className="w-full h-full object-cover" />
                                : <span className="text-sm font-black text-pink-600">
                                    {(r.customerName || "C").charAt(0).toUpperCase()}
                                  </span>}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-black text-gray-900 truncate">
                                  {r.customerName || "Customer"}
                                </p>
                                {r.createdAt && (
                                  <p className="text-xs text-gray-400 shrink-0">
                                    {new Date(r.createdAt.seconds * 1000).toLocaleDateString("en-US", {
                                      month: "short", day: "numeric", year: "numeric"
                                    })}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                <StarRow rating={r.rating} size="sm" />
                                <span className="text-xs text-gray-500 font-semibold">{r.rating}.0</span>
                              </div>
                              {r.serviceName && (
                                <span className="text-xs bg-pink-50 text-pink-600 px-2 py-0.5 rounded-full font-semibold mt-1 inline-block">
                                  {r.serviceName}
                                </span>
                              )}
                            </div>
                          </div>
                          {r.comment && (
                            <p className="text-sm text-gray-600 leading-relaxed pl-12">{r.comment}</p>
                          )}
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

          <div className="flex gap-2 pt-1">
            <button onClick={onClose}
              className="flex-1 py-3 border border-gray-200 text-gray-600 font-semibold rounded-2xl hover:bg-gray-50 transition-colors text-sm">
              Close
            </button>
            <button onClick={() => { onClose(); onBook(); }}
              className="flex-1 py-3 bg-pink-500 hover:bg-pink-600 text-white font-black rounded-2xl transition-colors text-sm">
              Book Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PROVIDER CARD ──────────────────────────────────────────────────────────
// Now fetches live rating + reviewCount from feedback collection on mount
function ProviderCard({ provider, service, onBook }: {
  provider: Provider;
  service: Svc;
  onBook: (p: Provider, s: Svc) => void;
}) {
  const [showModal, setShowModal]   = useState(false);
  const [liveRating, setLiveRating] = useState<number | null>(null);
  const [liveCount, setLiveCount]   = useState<number | null>(null);

  const name         = provider.fullName || provider.name || "Provider";
  const photo        = provider.profileImage || provider.photoUrl || "";
  const displayRating = liveRating ?? provider.rating ?? 0;
  const displayCount  = liveCount  ?? provider.reviewCount ?? 0;
  const jobs         = provider.completedJobs || 0;
  const exp          = provider.experience || 0;
  const customPrice  = provider.services?.[service.name];
  const displayPrice = customPrice ? Number(customPrice) : service.basePrice;

  // Fetch real rating from feedback collection on mount
  useEffect(() => {
    const fetchLiveStats = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "feedback"), where("providerId", "==", provider.uid))
        );
        const allRatings = snap.docs.map(d => d.data().rating || 0);
        const count  = allRatings.length;
        const newAvg = count > 0
          ? parseFloat((allRatings.reduce((sum, r) => sum + r, 0) / count).toFixed(1))
          : 0;
        setLiveRating(count > 0 ? newAvg : null);
        setLiveCount(count);

        // Sync back to Firestore if stale
        if (count !== provider.reviewCount || newAvg !== provider.rating) {
          await updateDoc(doc(db, "users", provider.uid), {
            reviewCount: count,
            rating: newAvg,
          });
        }
      } catch (err) {
        console.error("ProviderCard sync error:", err);
      }
    };
    fetchLiveStats();
  }, [provider.uid]);

  return (
    <>
      {showModal && (
        <ProviderDetailModal
          provider={{ ...provider, rating: liveRating ?? provider.rating, reviewCount: liveCount ?? provider.reviewCount }}
          onClose={() => setShowModal(false)}
          onBook={() => onBook(provider, service)}
        />
      )}
      <div className="bg-white rounded-3xl border border-gray-100 hover:border-pink-200 hover:shadow-xl transition-all duration-300">
        <div className="p-5">
          <div className="flex items-start gap-4 mb-4">
            <button
              type="button"
              title={`View ${name}'s profile`}
              onClick={() => setShowModal(true)}
              className="w-14 h-14 rounded-full bg-pink-500 flex items-center justify-center text-white font-black text-xl shrink-0 hover:ring-2 hover:ring-pink-300 transition-all overflow-hidden border-2 border-pink-100">
              {photo
                ? <img src={photo} alt={name} className="w-full h-full object-cover" />
                : name[0]?.toUpperCase() || "P"}
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  title={`View ${name}'s profile`}
                  onClick={() => setShowModal(true)}
                  className="font-black text-gray-900 hover:text-pink-600 transition-colors underline-offset-2 hover:underline text-left">
                  {name}
                </button>
                <span className="flex items-center gap-1 text-xs bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full font-semibold">
                  <CheckCircle className="w-3 h-3" /> Verified
                </span>
              </div>
              <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                {displayRating > 0 && (
                  <span className="flex items-center gap-1 text-yellow-500 font-bold">
                    <Star className="w-3.5 h-3.5 fill-yellow-400" /> {displayRating.toFixed(1)}
                    {displayCount > 0 && (
                      <span className="text-gray-400 font-normal text-xs">({displayCount})</span>
                    )}
                  </span>
                )}
                {jobs > 0 && <span>{jobs} jobs</span>}
                {exp > 0 && <span>{exp}+ yrs exp</span>}
              </div>
            </div>
          </div>
          {(provider.workDescription || provider.bio) && (
            <p className="text-sm text-gray-500 mb-4 line-clamp-2">
              {provider.workDescription || provider.bio}
            </p>
          )}
          <div className="flex items-center justify-between mt-2">
            <div>
              <p className="text-xs text-gray-400">Starting price</p>
              <p className="text-xl font-black text-pink-600">Rs. {displayPrice.toLocaleString()}</p>
              {customPrice && <p className="text-xs text-green-600 font-semibold">Provider&#39;s own rate</p>}
            </div>
            <button
              onClick={() => onBook(provider, service)}
              className="px-5 py-3 bg-pink-500 hover:bg-pink-600 text-white font-bold text-sm rounded-xl transition-colors">
              Book This Provider
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

// ── PAGE ───────────────────────────────────────────────────────────────────
function BeauticianPageContent() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [providers, setProviders]               = useState<Provider[]>([]);
  const [services, setServices]                 = useState(DEFAULT_SERVICES);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [selectedService, setSelectedService]   = useState<Svc | null>(null);

  useEffect(() => {
    getDoc(doc(db, "settings", "pricing_beautician")).then(snap => {
      if (snap.exists() && snap.data().prices) {
        const p = snap.data().prices as Record<string, number>;
        setServices(DEFAULT_SERVICES.map(s => ({ ...s, basePrice: p[s.name] ?? s.basePrice })));
      }
    }).catch(() => {});

    getDocs(query(collection(db, "users"), where("role", "==", "provider")))
      .then(snap => {
        const all = snap.docs.map(d => ({ uid: d.id, ...d.data() } as Provider));
        const matched = all.filter(p => {
          const cat = (p.category || "").toLowerCase().trim();
          return cat === "beautician" || cat === "" || cat.includes("beautician");
        });
        setProviders(matched.length > 0 ? matched : all);
      })
      .catch(err => { console.error("[HomeFix] error:", err); })
      .finally(() => setLoadingProviders(false));
  }, []);

  const handleSelectService = (svc: Svc) => {
    setSelectedService(svc);
    setTimeout(() => document.getElementById("providers-section")?.scrollIntoView({ behavior: "smooth" }), 120);
  };

  const handleBook = (provider: Provider, svc: Svc) => {
    if (!isAuthenticated) { router.push("/login?redirect=/services/beautician"); return; }
    const price = provider.services?.[svc.name] ? Number(provider.services[svc.name]) : svc.basePrice;
    router.push(`/book?service=${encodeURIComponent(svc.name)}&category=beautician&price=${price}&providerId=${provider.uid}&providerName=${encodeURIComponent(provider.fullName || provider.name || "")}`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <SharedNavbar />
      <div className="max-w-7xl mx-auto px-4 py-10">

        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
          <Link href="/" className="hover:text-blue-600">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-gray-700 font-medium">Beautician Services</span>
        </nav>

        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-pink-100 text-pink-700 text-sm font-bold px-4 py-2 rounded-full mb-4">
            <Sparkles className="w-4 h-4" /> Beautician Services
          </div>
          <h1 className="text-4xl font-black text-gray-900 mb-3">Expert Beauty Solutions</h1>
          <p className="text-gray-500 max-w-xl mx-auto">Professional beauty services at your doorstep. Pick a service below, then choose a provider to book.</p>
        </div>

        <div className="flex items-center justify-center gap-2 mb-10 flex-wrap">
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold text-sm ${selectedService ? "bg-pink-100 text-pink-700" : "bg-gray-900 text-white"}`}>
            <span className="w-5 h-5 rounded-full bg-black/10 flex items-center justify-center text-xs font-black">1</span>
            Pick a Service
          </div>
          <ChevronRight className="w-4 h-4 text-gray-300" />
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold text-sm ${selectedService ? "bg-gray-900 text-white" : "bg-gray-200 text-gray-500"}`}>
            <span className="w-5 h-5 rounded-full bg-black/10 flex items-center justify-center text-xs font-black">2</span>
            Choose Provider
          </div>
          <ChevronRight className="w-4 h-4 text-gray-300" />
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-gray-200 text-gray-500 font-bold text-sm">
            <span className="w-5 h-5 rounded-full bg-black/10 flex items-center justify-center text-xs font-black">3</span>
            Book &amp; Confirm
          </div>
        </div>

        <h2 className="text-2xl font-black text-gray-900 mb-6">Step 1 — Choose a Service</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-14">
          {services.map(svc => (
            <div key={svc.name} onClick={() => handleSelectService(svc)}
              className={`bg-white rounded-3xl overflow-hidden border-2 transition-all duration-300 cursor-pointer hover:shadow-xl ${selectedService?.name === svc.name ? "border-pink-500 shadow-lg" : "border-gray-100 hover:border-pink-200"}`}>
              <div className="relative h-44 overflow-hidden">
                <Image src={svc.img} alt={svc.name} fill className="object-cover hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="absolute bottom-3 right-3 bg-pink-500 text-white font-black text-sm px-3 py-1 rounded-full">Rs. {svc.basePrice.toLocaleString()}</span>
                {selectedService?.name === svc.name && (
                  <div className="absolute top-3 right-3 w-7 h-7 bg-white rounded-full flex items-center justify-center shadow">
                    <CheckCircle className="w-5 h-5 text-pink-600" />
                  </div>
                )}
              </div>
              <div className="p-5">
                <h3 className="font-black text-gray-900 mb-1">{svc.name}</h3>
                <p className="text-sm text-gray-500 mb-3 line-clamp-2">{svc.desc}</p>
                <div className="flex items-center gap-2 text-xs text-gray-400 mb-3">
                  <Clock className="w-3.5 h-3.5" /><span>{svc.duration}</span>
                  <span>·</span>
                  <Shield className="w-3.5 h-3.5" /><span>Certified Pro</span>
                </div>
                <div className={`py-2.5 font-bold text-sm text-center rounded-xl ${selectedService?.name === svc.name ? "bg-pink-500 text-white" : "bg-pink-50 text-pink-600"}`}>
                  {selectedService?.name === svc.name ? "✓ Selected — See Providers Below ↓" : "Tap to Select"}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div id="providers-section">
          {selectedService ? (
            <>
              <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
                <div>
                  <h2 className="text-2xl font-black text-gray-900">Step 2 — Choose Your Provider</h2>
                  <p className="text-gray-500 text-sm mt-1">Showing providers for <strong>{selectedService.name}</strong></p>
                </div>
                <button onClick={() => setSelectedService(null)} className="text-sm text-gray-400 hover:text-gray-700 underline shrink-0">← Change service</button>
              </div>
              {loadingProviders ? (
                <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-pink-600" /></div>
              ) : providers.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-3xl border border-gray-100">
                  <div className="w-16 h-16 bg-pink-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <User className="w-8 h-8 text-pink-600" />
                  </div>
                  <h3 className="font-black text-gray-900 mb-2">No specialist providers yet</h3>
                  <p className="text-gray-400 text-sm max-w-xs mx-auto mb-4">No provider has listed this specific service yet — but our general providers can still help!</p>
                  <a href="/serviceproviders" className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white text-sm font-bold rounded-xl hover:bg-blue-600 transition-colors">Browse All Providers</a>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[...providers].sort((a, b) => (b.rating || 0) - (a.rating || 0)).map(provider => (
                    <ProviderCard key={provider.uid} provider={provider} service={selectedService} onBook={handleBook} />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-14 bg-white rounded-3xl border-2 border-dashed border-gray-200">
              <Sparkles className="w-12 h-12 text-pink-600 mx-auto mb-3 opacity-30" />
              <p className="text-gray-500 font-semibold">Select a service above to see available providers</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default function BeauticianPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-pink-600" /></div>}>
      <BeauticianPageContent />
    </Suspense>
  );
}