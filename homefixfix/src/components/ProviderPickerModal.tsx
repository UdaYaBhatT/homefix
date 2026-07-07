/**
 * ProviderPickerModal
 *
 * Shows when user clicks "Book Now" on any service card.
 * Displays providers who have set a price for that specific service first.
 * If none — shows ALL providers from the same category as fallback.
 * Now includes live rating sync, reviews accordion, and full profile modal.
 */
"use client";
import { useEffect, useState } from "react";
import { X, Star, CheckCircle, Loader2, ArrowRight, Users, ChevronDown, ChevronUp, ThumbsUp, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { collection, query, where, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type ServiceInfo = {
  name:      string;
  basePrice: number;
  duration:  string;
  category:  string;
  color:     string;
};

export type ProviderOption = {
  uid:            string;
  fullName?:      string;
  rating?:        number;
  reviewCount?:   number;
  completedJobs?: number;
  experience?:    number;
  bio?:           string;
  workDescription?: string;
  phone?:         string;
  profileImage?:  string;
  photoUrl?:      string;
  services?:      Record<string, string>;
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

interface Props {
  service:   ServiceInfo;
  providers: ProviderOption[];
  loading:   boolean;
  onClose:   () => void;
}

const COLOR = {
  blue:   { btn:"bg-blue-600 hover:bg-blue-700",     badge:"bg-blue-100 text-blue-700",     border:"border-blue-100",  light:"bg-blue-50",   text:"text-blue-600",   ring:"ring-blue-300",   avatar:"bg-blue-100 text-blue-600",   reviewBg:"bg-blue-50",  reviewBorder:"border-blue-200",  reviewText:"text-blue-700",  spin:"text-blue-600",  gradient:"from-blue-600 to-blue-700"   },
  yellow: { btn:"bg-yellow-500 hover:bg-yellow-600", badge:"bg-yellow-100 text-yellow-700", border:"border-yellow-100",light:"bg-yellow-50", text:"text-yellow-600", ring:"ring-yellow-300", avatar:"bg-yellow-100 text-yellow-600",reviewBg:"bg-yellow-50",reviewBorder:"border-yellow-200",reviewText:"text-yellow-700",spin:"text-yellow-500",gradient:"from-yellow-500 to-yellow-600" },
  green:  { btn:"bg-green-600 hover:bg-green-700",   badge:"bg-green-100 text-green-700",   border:"border-green-100", light:"bg-green-50",  text:"text-green-600",  ring:"ring-green-300",  avatar:"bg-green-100 text-green-600",  reviewBg:"bg-green-50", reviewBorder:"border-green-200", reviewText:"text-green-700", spin:"text-green-600", gradient:"from-green-600 to-green-700"  },
  pink:   { btn:"bg-pink-500 hover:bg-pink-600",     badge:"bg-pink-100 text-pink-700",     border:"border-pink-100",  light:"bg-pink-50",   text:"text-pink-600",   ring:"ring-pink-300",   avatar:"bg-pink-100 text-pink-600",    reviewBg:"bg-pink-50",  reviewBorder:"border-pink-200",  reviewText:"text-pink-700",  spin:"text-pink-500",  gradient:"from-pink-500 to-pink-600"   },
};

// ── STAR ROW ──────────────────────────────────────────────────────────────────
function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const cls = size === "md" ? "w-4 h-4" : "w-3 h-3";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(s => (
        <Star key={s} className={`${cls} ${s <= Math.round(rating) ? "text-yellow-400 fill-yellow-400" : "text-gray-200 fill-gray-200"}`} />
      ))}
    </div>
  );
}

// ── RATING BAR ────────────────────────────────────────────────────────────────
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

// ── PROVIDER DETAIL MODAL ─────────────────────────────────────────────────────
function ProviderDetailModal({
  provider,
  service,
  c,
  onClose,
  onBook,
  liveRating,
  liveCount,
}: {
  provider: ProviderOption;
  service: ServiceInfo;
  c: typeof COLOR.blue;
  onClose: () => void;
  onBook: () => void;
  liveRating: number | null;
  liveCount: number | null;
}) {
  const name  = provider.fullName || "Provider";
  const photo = provider.profileImage || provider.photoUrl || "";

  const [showReviews, setShowReviews]       = useState(false);
  const [reviews, setReviews]               = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewsFetched, setReviewsFetched] = useState(false);

  const displayRating = liveRating ?? (provider.rating ? Number(provider.rating) : null);
  const displayCount  = liveCount  ?? (provider.reviewCount || 0);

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
    } catch (err) {
      console.error("Reviews fetch error:", err);
      setReviews([]);
    } finally {
      setLoadingReviews(false);
      setReviewsFetched(true);
    }
  };

  const dist = [5, 4, 3, 2, 1].map(star => ({
    star,
    count: reviews.filter(r => Math.round(r.rating) === star).length,
  }));

  const avgFromReviews = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : displayRating;

  const price      = provider.services?.[service.name] ? Number(provider.services[service.name]) : service.basePrice;
  const hasOwnRate = !!provider.services?.[service.name];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}>
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col"
        style={{ maxHeight: "90vh" }}
        onClick={e => e.stopPropagation()}>

        {/* ── HEADER ── */}
        <div className={`bg-gradient-to-br ${c.gradient} px-6 pt-8 pb-6 relative shrink-0`}>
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
            <p className="text-white/70 text-sm mb-2 capitalize">{service.category}</p>
            <span className="flex items-center gap-1 text-xs bg-white/20 text-white px-2 py-0.5 rounded-full font-semibold mb-2">
              <CheckCircle className="w-3 h-3" /> Verified Provider
            </span>
            {displayRating && (
              <div className="flex items-center gap-1.5">
                <StarRow rating={displayRating} size="md" />
                <span className="text-white text-sm font-black">{displayRating.toFixed(1)}</span>
                {displayCount > 0 && <span className="text-white/60 text-xs">({displayCount})</span>}
              </div>
            )}
          </div>
        </div>

        {/* ── SCROLLABLE BODY ── */}
        <div className="overflow-y-auto flex-1 p-6 space-y-4">

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className={`${c.light} rounded-2xl p-3 text-center`}>
              <p className={`text-lg font-black ${c.text}`}>{displayRating ? displayRating.toFixed(1) : "—"}</p>
              <p className="text-xs text-gray-400 font-semibold">Rating</p>
            </div>
            <div className={`${c.light} rounded-2xl p-3 text-center`}>
              <p className={`text-lg font-black ${c.text}`}>{provider.completedJobs || 0}</p>
              <p className="text-xs text-gray-400 font-semibold">Jobs Done</p>
            </div>
            <div className={`${c.light} rounded-2xl p-3 text-center`}>
              <p className={`text-lg font-black ${c.text}`}>{provider.experience || 0}yr</p>
              <p className="text-xs text-gray-400 font-semibold">Experience</p>
            </div>
          </div>

          {/* Details */}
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
            <div className="bg-gray-50 rounded-2xl px-4 py-3">
              <p className="text-xs font-bold text-gray-400 mb-0.5">Price for {service.name}</p>
              <p className={`text-lg font-black ${c.text}`}>Rs. {price.toLocaleString()}</p>
              {hasOwnRate && <p className="text-xs text-green-600 font-semibold">Provider's own rate</p>}
            </div>
          </div>

          {/* Reviews accordion */}
          <div className="border border-gray-100 rounded-2xl overflow-hidden">
            <button
              onClick={fetchReviews}
              className="w-full flex items-center justify-between px-4 py-3.5 bg-gray-50 hover:bg-gray-100 transition-colors">
              <div className="flex items-center gap-2">
                <MessageCircle className={`w-4 h-4 ${c.text}`} />
                <span className="text-sm font-black text-gray-800">Reviews</span>
                {displayCount > 0 && (
                  <span className={`text-xs ${c.reviewBg} ${c.reviewText} px-2 py-0.5 rounded-full font-bold`}>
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
                    <Loader2 className={`w-6 h-6 animate-spin ${c.spin}`} />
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
                            <div className={`w-9 h-9 rounded-full ${c.reviewBg} flex items-center justify-center shrink-0 overflow-hidden border ${c.reviewBorder}`}>
                              {r.customerPhoto
                                ? <img src={r.customerPhoto} alt={r.customerName} className="w-full h-full object-cover" />
                                : <span className={`text-sm font-black ${c.reviewText}`}>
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
                                <span className={`text-xs ${c.reviewBg} ${c.reviewText} px-2 py-0.5 rounded-full font-semibold mt-1 inline-block`}>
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

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button onClick={onClose}
              className="flex-1 py-3 border border-gray-200 text-gray-600 font-semibold rounded-2xl hover:bg-gray-50 transition-colors text-sm">
              Back
            </button>
            <button onClick={() => { onClose(); onBook(); }}
              className={`flex-1 py-3 ${c.btn} text-white font-black rounded-2xl transition-colors text-sm`}>
              Book Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PROVIDER ROW (inside list) ────────────────────────────────────────────────
function ProviderRow({
  provider,
  service,
  c,
  onBook,
}: {
  provider: ProviderOption;
  service: ServiceInfo;
  c: typeof COLOR.blue;
  onBook: () => void;
}) {
  const [showDetail, setShowDetail] = useState(false);
  const [liveRating, setLiveRating] = useState<number | null>(null);
  const [liveCount, setLiveCount]   = useState<number | null>(null);

  const name       = provider.fullName || "Provider";
  const photo      = provider.profileImage || provider.photoUrl || "";
  const price      = provider.services?.[service.name] ? Number(provider.services[service.name]) : service.basePrice;
  const hasOwnRate = !!provider.services?.[service.name];

  const displayRating = liveRating ?? provider.rating ?? 0;
  const displayCount  = liveCount  ?? provider.reviewCount ?? 0;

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
        if (count !== provider.reviewCount || newAvg !== provider.rating) {
          await updateDoc(doc(db, "users", provider.uid), {
            reviewCount: count,
            rating: newAvg,
          });
        }
      } catch (err) {
        console.error("ProviderRow sync error:", err);
      }
    };
    fetchLiveStats();
  }, [provider.uid]);

  return (
    <>
      {showDetail && (
        <ProviderDetailModal
          provider={provider}
          service={service}
          c={c}
          onClose={() => setShowDetail(false)}
          onBook={onBook}
          liveRating={liveRating}
          liveCount={liveCount}
        />
      )}

      <div className={`border ${c.border} rounded-2xl p-4 hover:${c.light} transition-all group hover:shadow-sm`}>
        <div className="flex items-center gap-3">

          {/* Avatar — clickable to open detail */}
          <button
            type="button"
            onClick={() => setShowDetail(true)}
            className={`w-12 h-12 rounded-xl ${c.light} flex items-center justify-center font-black text-lg overflow-hidden shrink-0 hover:ring-2 ${c.ring} transition-all`}>
            {photo
              ? <img src={photo} alt={name} className="w-full h-full object-cover rounded-xl" />
              : <span className={c.text}>{name[0].toUpperCase()}</span>}
          </button>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
              <button
                type="button"
                onClick={() => setShowDetail(true)}
                className={`font-black text-gray-900 hover:${c.text} hover:underline underline-offset-2 transition-colors text-left`}>
                {name}
              </button>
              <CheckCircle className="w-3.5 h-3.5 text-green-500 shrink-0" />
              {hasOwnRate && (
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${c.badge}`}>
                  Offers this service
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
              <span className="flex items-center gap-0.5">
                <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                <b className="text-gray-700">
                  {displayRating > 0 ? Number(displayRating).toFixed(1) : "New"}
                </b>
                {displayCount > 0 && <span className="text-gray-400">({displayCount})</span>}
              </span>
              <span>{provider.completedJobs || 0} jobs done</span>
              {provider.experience ? <span>{provider.experience} yrs exp</span> : null}
            </div>
            {(provider.workDescription || provider.bio) && (
              <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">
                {provider.workDescription || provider.bio}
              </p>
            )}
          </div>

          {/* Price + Book */}
          <div className="text-right shrink-0 ml-1">
            <p className="font-black text-gray-900">Rs. {price.toLocaleString()}</p>
            <p className="text-xs text-gray-400">{hasOwnRate ? "Own rate" : "Base rate"}</p>
            <button
              onClick={onBook}
              className={`mt-1.5 text-xs font-bold ${c.text} flex items-center gap-0.5 justify-end hover:gap-1 transition-all`}>
              Book <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

// ── MAIN MODAL ────────────────────────────────────────────────────────────────
export default function ProviderPickerModal({ service, providers, loading, onClose }: Props) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const c = COLOR[service.color as keyof typeof COLOR] || COLOR.blue;

  const exactProviders = providers.filter(p => p.services?.[service.name]);
  const showExact      = exactProviders.length > 0;
  const displayList    = showExact ? exactProviders : providers;
  const isFallback     = !showExact && providers.length > 0;

  const bookProvider = (p: ProviderOption) => {
    if (!isAuthenticated) { router.push("/login"); return; }
    const price = p.services?.[service.name] ? Number(p.services[service.name]) : service.basePrice;
    router.push(
      `/book?service=${encodeURIComponent(service.name)}&category=${service.category}` +
      `&price=${price}&duration=${encodeURIComponent(service.duration)}` +
      `&providerId=${p.uid}&providerName=${encodeURIComponent(p.fullName || "Provider")}`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="font-black text-gray-900 text-lg leading-tight">{service.name}</h2>
            <p className="text-sm text-gray-400 mt-0.5">
              Base price: <span className="font-bold text-gray-700">Rs. {service.basePrice.toLocaleString()}</span>
              <span className="mx-1.5">·</span>{service.duration}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-gray-300 hover:text-gray-600 transition-colors ml-4">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-6">

          {/* Loading */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-gray-300" />
              <p className="text-sm text-gray-400">Finding available providers…</p>
            </div>
          )}

          {/* No providers */}
          {!loading && providers.length === 0 && (
            <div className="text-center py-10">
              <Users className="w-12 h-12 text-gray-200 mx-auto mb-3" />
              <p className="font-bold text-gray-700 mb-1">No providers available yet</p>
              <p className="text-sm text-gray-400 mb-2">
                No verified professionals have registered for{" "}
                <span className="font-semibold capitalize">{service.category}</span> services yet.
              </p>
              <p className="text-xs text-gray-400">Check back soon or contact us via Help Center.</p>
            </div>
          )}

          {/* Fallback banner */}
          {!loading && isFallback && (
            <div className={`${c.light} ${c.border} border rounded-2xl px-4 py-3 mb-4`}>
              <p className={`text-xs font-bold ${c.text} mb-0.5`}>
                No providers have listed a specific price for "{service.name}" yet
              </p>
              <p className="text-xs text-gray-500">
                Showing all available <span className="font-semibold capitalize">{service.category}</span> providers —
                they will charge based on their standard rates.
              </p>
            </div>
          )}

          {/* Provider list */}
          {!loading && displayList.length > 0 && (
            <>
              <p className="text-xs text-gray-400 font-semibold mb-3 uppercase tracking-wide">
                {isFallback
                  ? `${displayList.length} ${service.category} provider${displayList.length > 1 ? "s" : ""} available`
                  : `${displayList.length} provider${displayList.length > 1 ? "s" : ""} offer this service`}
              </p>

              <div className="space-y-3">
                {[...displayList]
                  .sort((a, b) => (b.rating || 0) - (a.rating || 0))
                  .map(p => (
                    <ProviderRow
                      key={p.uid}
                      provider={p}
                      service={service}
                      c={c}
                      onBook={() => bookProvider(p)}
                    />
                  ))}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {!loading && displayList.length > 1 && (
          <div className="border-t border-gray-100 px-6 py-3 bg-gray-50">
            <p className="text-xs text-gray-400 text-center">
              Tap a name or photo to view full profile · Sorted by rating
            </p>
          </div>
        )}
      </div>
    </div>
  );
}