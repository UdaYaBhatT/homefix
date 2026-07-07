"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { ServiceProvider } from "@/lib/providers-data"
import { useAuth } from "@/lib/auth-context"
import { collection, query, where, getDocs, doc, updateDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import {
  Star, MapPin, Clock, BadgeCheck, Briefcase, X, Briefcase as BriefcaseIcon,
  ChevronDown, ChevronUp, ThumbsUp, MessageCircle, CheckCircle, Loader2, Phone
} from "lucide-react"

interface ProviderCardProps {
  provider: ServiceProvider
  onConnect: (id: string) => void
  onRemove: (id: string) => void
}

type Review = {
  id: string
  customerName: string
  customerPhoto?: string
  rating: number
  comment: string
  createdAt?: { seconds: number }
  serviceName?: string
}

// ── STAR ROW ──────────────────────────────────────────────────────────────────
function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const cls = size === "md" ? "w-4 h-4" : "w-3 h-3"
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(s => (
        <Star key={s} className={`${cls} ${s <= Math.round(rating) ? "text-yellow-400 fill-yellow-400" : "text-gray-200 fill-gray-200"}`} />
      ))}
    </div>
  )
}

// ── RATING BAR ────────────────────────────────────────────────────────────────
function RatingBar({ label, count, total }: { label: string; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 w-4 shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-yellow-400 rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-400 w-4 text-right">{count}</span>
    </div>
  )
}

// ── PROFILE MODAL ─────────────────────────────────────────────────────────────
function ProviderProfileModal({
  provider,
  onClose,
  onBook,
  liveRating,
  liveCount,
}: {
  provider: ServiceProvider
  onClose: () => void
  onBook: () => void
  liveRating: number | null
  liveCount: number | null
}) {
  const [showReviews, setShowReviews]       = useState(false)
  const [reviews, setReviews]               = useState<Review[]>([])
  const [loadingReviews, setLoadingReviews] = useState(false)
  const [reviewsFetched, setReviewsFetched] = useState(false)

  const displayRating = liveRating ?? provider.rating ?? null
  const displayCount  = liveCount  ?? provider.reviewCount ?? 0

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onClose])

  const fetchReviews = async () => {
    const next = !showReviews
    setShowReviews(next)
    if (!next || reviewsFetched) return
    setLoadingReviews(true)
    try {
      const snap = await getDocs(
        query(collection(db, "feedback"), where("providerId", "==", provider.id))
      )
      const fetched = snap.docs.map(d => {
        const data = d.data()
        return {
          id: d.id,
          customerName:  data.customerName  || data.userName    || "Customer",
          customerPhoto: data.customerPhoto  || data.profileImage || "",
          rating:        data.rating         || 0,
          comment:       data.comment        || data.review      || data.message || "",
          createdAt:     data.createdAt,
          serviceName:   data.serviceName    || "",
        } as Review
      })
      setReviews(fetched)
    } catch (err) {
      console.error("Reviews fetch error:", err)
      setReviews([])
    } finally {
      setLoadingReviews(false)
      setReviewsFetched(true)
    }
  }

  const dist = [5, 4, 3, 2, 1].map(star => ({
    star,
    count: reviews.filter(r => Math.round(r.rating) === star).length,
  }))

  const avgFromReviews = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : displayRating

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      plumbing:   "from-blue-600 to-blue-700",
      electrical: "from-amber-500 to-amber-600",
      painting:   "from-green-600 to-green-700",
      beautician: "from-pink-500 to-pink-600",
    }
    return colors[category] || "from-blue-600 to-blue-700"
  }

  const getAccentColor = (category: string) => {
    const colors: Record<string, string> = {
      plumbing:   "text-blue-600 bg-blue-50 border-blue-200 ring-blue-300",
      electrical: "text-amber-600 bg-amber-50 border-amber-200 ring-amber-300",
      painting:   "text-green-600 bg-green-50 border-green-200 ring-green-300",
      beautician: "text-pink-600 bg-pink-50 border-pink-200 ring-pink-300",
    }
    return colors[category] || "text-blue-600 bg-blue-50 border-blue-200 ring-blue-300"
  }

  const getBtnColor = (category: string) => {
    const colors: Record<string, string> = {
      plumbing:   "bg-blue-600 hover:bg-blue-700",
      electrical: "bg-amber-500 hover:bg-amber-600",
      painting:   "bg-green-600 hover:bg-green-700",
      beautician: "bg-pink-500 hover:bg-pink-600",
    }
    return colors[category] || "bg-blue-600 hover:bg-blue-700"
  }

  const gradient = getCategoryColor(provider.category)
  const accent   = getAccentColor(provider.category)
  const btn      = getBtnColor(provider.category)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col"
        style={{ maxHeight: "90vh" }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── HEADER ── */}
        <div className={`bg-gradient-to-br ${gradient} px-6 pt-8 pb-6 relative shrink-0`}>
          <button onClick={onClose} aria-label="Close"
            className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition-colors">
            <X className="w-4 h-4 text-white" />
          </button>
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-3">
              <Avatar className="w-20 h-20 border-4 border-white/40 shadow-lg">
                <AvatarImage src={provider.avatar} alt={provider.name} className="object-cover" />
                <AvatarFallback className="text-2xl font-black bg-white/20 text-white">
                  {provider.name.split(" ").map(n => n[0]).join("")}
                </AvatarFallback>
              </Avatar>
              {provider.isOnline && (
                <span className="absolute bottom-0.5 right-0.5 w-4 h-4 bg-emerald-400 border-2 border-white rounded-full" />
              )}
              {provider.isVerified && (
                <span className="absolute -top-1 -right-1 bg-white rounded-full p-0.5 shadow">
                  <BadgeCheck className="w-5 h-5 text-sky-500 fill-sky-500" />
                </span>
              )}
            </div>
            <h2 className="text-xl font-black text-white mb-0.5">{provider.name}</h2>
            <p className="text-white/70 text-sm mb-2 capitalize">{provider.profession}</p>
            <span className="flex items-center gap-1 text-xs bg-white/20 text-white px-2 py-0.5 rounded-full font-semibold mb-2">
              <CheckCircle className="w-3 h-3" /> Verified Provider
            </span>
            {displayRating && (
              <div className="flex items-center gap-1.5">
                <StarRow rating={displayRating} size="md" />
                <span className="text-white text-sm font-black">{Number(displayRating).toFixed(1)}</span>
                {displayCount > 0 && (
                  <span className="text-white/60 text-xs">({displayCount})</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── SCROLLABLE BODY ── */}
        <div className="overflow-y-auto flex-1 p-6 space-y-4">

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className={`${accent.split(" ")[1]} rounded-2xl p-3 text-center`}>
              <p className={`text-lg font-black ${accent.split(" ")[0]}`}>
                {displayRating ? Number(displayRating).toFixed(1) : "—"}
              </p>
              <p className="text-xs text-gray-400 font-semibold">Rating</p>
            </div>
            <div className={`${accent.split(" ")[1]} rounded-2xl p-3 text-center`}>
              <p className={`text-lg font-black ${accent.split(" ")[0]}`}>{provider.completedJobs}</p>
              <p className="text-xs text-gray-400 font-semibold">Jobs Done</p>
            </div>
            <div className={`${accent.split(" ")[1]} rounded-2xl p-3 text-center`}>
              <p className={`text-lg font-black ${accent.split(" ")[0]}`}>{provider.experience}yr</p>
              <p className="text-xs text-gray-400 font-semibold">Experience</p>
            </div>
          </div>

          {/* Details */}
          <div className="space-y-2">
            <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
              <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-sm text-gray-700">{provider.location}</span>
            </div>

            {/* ── PHONE (new) ── */}
            {(provider as any).phone && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-sm text-gray-700">{(provider as any).phone}</span>
              </div>
            )}

            {provider.category && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                <BriefcaseIcon className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-sm text-gray-700 capitalize">{provider.category}</span>
              </div>
            )}

            {provider.isOnline && (
              <div className="flex items-center gap-3 bg-emerald-50 rounded-2xl px-4 py-3">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-sm text-emerald-700 font-semibold">Available Now</span>
              </div>
            )}

            {/* ── ABOUT (new) ── */}
            {((provider as any).workDescription || (provider as any).bio) && (
              <div className="bg-gray-50 rounded-2xl px-4 py-3">
                <p className="text-xs font-bold text-gray-400 mb-1">About</p>
                <p className="text-sm text-gray-700 leading-relaxed">
                  {(provider as any).workDescription || (provider as any).bio}
                </p>
              </div>
            )}

            <div className="bg-gray-50 rounded-2xl px-4 py-3">
              <p className="text-xs font-bold text-gray-400 mb-0.5">Starting Price</p>
              <p className={`text-lg font-black ${accent.split(" ")[0]}`}>
                Rs. {provider.hourlyRate}<span className="text-sm font-normal text-gray-400">/hr</span>
              </p>
            </div>
          </div>

          {/* Reviews accordion */}
          <div className="border border-gray-100 rounded-2xl overflow-hidden">
            <button
              onClick={fetchReviews}
              className="w-full flex items-center justify-between px-4 py-3.5 bg-gray-50 hover:bg-gray-100 transition-colors">
              <div className="flex items-center gap-2">
                <MessageCircle className={`w-4 h-4 ${accent.split(" ")[0]}`} />
                <span className="text-sm font-black text-gray-800">Reviews</span>
                {displayCount > 0 && (
                  <span className={`text-xs ${accent.split(" ")[1]} ${accent.split(" ")[0]} px-2 py-0.5 rounded-full font-bold`}>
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
                    <Loader2 className={`w-6 h-6 animate-spin ${accent.split(" ")[0]}`} />
                  </div>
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

                    {/* Individual reviews */}
                    <div className="space-y-3">
                      {reviews.map(r => (
                        <div key={r.id} className="border border-gray-100 rounded-2xl p-4">
                          <div className="flex items-start gap-3 mb-2">
                            <div className={`w-9 h-9 rounded-full ${accent.split(" ")[1]} flex items-center justify-center shrink-0 overflow-hidden border ${accent.split(" ")[2]}`}>
                              {r.customerPhoto
                                ? <img src={r.customerPhoto} alt={r.customerName} className="w-full h-full object-cover" />
                                : <span className={`text-sm font-black ${accent.split(" ")[0]}`}>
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
                                <span className={`text-xs ${accent.split(" ")[1]} ${accent.split(" ")[0]} px-2 py-0.5 rounded-full font-semibold mt-1 inline-block`}>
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
              Close
            </button>
            <button onClick={() => { onClose(); onBook() }}
              className={`flex-1 py-3 ${btn} text-white font-black rounded-2xl transition-colors text-sm`}>
              Book Now
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── PROVIDER CARD ─────────────────────────────────────────────────────────────
export function ProviderCard({ provider }: ProviderCardProps) {
  const { isAuthenticated } = useAuth()
  const router = useRouter()
  const [showModal, setShowModal]   = useState(false)
  const [liveRating, setLiveRating] = useState<number | null>(null)
  const [liveCount, setLiveCount]   = useState<number | null>(null)

  const displayRating = liveRating ?? provider.rating ?? 0
  const displayCount  = liveCount  ?? provider.reviewCount ?? 0

  useEffect(() => {
    const fetchLiveStats = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "feedback"), where("providerId", "==", provider.id))
        )
        const allRatings = snap.docs.map(d => d.data().rating || 0)
        const count  = allRatings.length
        const newAvg = count > 0
          ? parseFloat((allRatings.reduce((sum, r) => sum + r, 0) / count).toFixed(1))
          : 0
        setLiveRating(count > 0 ? newAvg : null)
        setLiveCount(count)
        if (count !== provider.reviewCount || newAvg !== provider.rating) {
          await updateDoc(doc(db, "users", provider.id), {
            reviewCount: count,
            rating: newAvg,
          })
        }
      } catch (err) {
        console.error("ProviderCard sync error:", err)
      }
    }
    fetchLiveStats()
  }, [provider.id])

  const handleBook = () => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/book?providerId=${provider.id}&category=${provider.category}&service=${encodeURIComponent(provider.profession + " service")}&price=${provider.hourlyRate}`)
      return
    }
    router.push(`/book?providerId=${provider.id}&category=${provider.category}&service=${encodeURIComponent(provider.profession + " service")}&price=${provider.hourlyRate}`)
  }

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      plumbing:   "bg-sky-500/10 text-sky-600 border-sky-500/20",
      electrical: "bg-amber-500/10 text-amber-600 border-amber-500/20",
      painting:   "bg-rose-500/10 text-rose-600 border-rose-500/20",
      beautician: "bg-fuchsia-500/10 text-fuchsia-600 border-fuchsia-500/20",
    }
    return colors[category] || "bg-gray-500/10 text-gray-600 border-gray-500/20"
  }

  return (
    <>
      {showModal && (
        <ProviderProfileModal
          provider={provider}
          onClose={() => setShowModal(false)}
          onBook={handleBook}
          liveRating={liveRating}
          liveCount={liveCount}
        />
      )}

      <div className="group relative bg-white rounded-2xl border border-zinc-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] hover:border-zinc-300/80 transition-all duration-300 overflow-hidden">

        <div className="h-20 bg-gradient-to-br from-zinc-100 via-zinc-50 to-white relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(0,0,0,0.02)_0%,transparent_50%)]" />
        </div>

        <div className="px-4 -mt-10 relative z-10">
          <div className="relative inline-block">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="rounded-full hover:ring-2 hover:ring-blue-300 transition-all"
            >
              <Avatar className="w-20 h-20 border-4 border-white shadow-lg ring-2 ring-zinc-100">
                <AvatarImage src={provider.avatar} alt={provider.name} className="object-cover" />
                <AvatarFallback className="text-lg font-semibold bg-zinc-100 text-zinc-600">
                  {provider.name.split(" ").map(n => n[0]).join("")}
                </AvatarFallback>
              </Avatar>
            </button>
            {provider.isOnline && (
              <span className="absolute bottom-1 right-1 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full" />
            )}
            {provider.isVerified && (
              <span className="absolute -top-1 -right-1 bg-white rounded-full p-0.5 shadow-sm">
                <BadgeCheck className="w-5 h-5 text-sky-500 fill-sky-500" />
              </span>
            )}
          </div>
        </div>

        <div className="px-4 pt-3 pb-4">
          <div className="mb-2">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="font-semibold text-zinc-900 text-[15px] leading-tight hover:text-blue-600 hover:underline transition-colors text-left"
            >
              {provider.name}
            </button>
            {provider.isVerified && (
              <span className="inline-flex items-center gap-1 ml-2 text-xs text-sky-600 font-semibold">
                <BadgeCheck className="w-3.5 h-3.5 fill-sky-500" /> Verified
              </span>
            )}
            <p className="text-sm text-zinc-500 mt-0.5">{provider.profession}</p>
          </div>

          <Badge className={`${getCategoryColor(provider.category)} text-[11px] font-medium mb-3 capitalize`}>
            {provider.category}
          </Badge>

          <div className="flex items-center gap-3 text-xs text-zinc-500 mb-3">
            <span className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="font-medium text-zinc-700">
                {displayRating > 0 ? Number(displayRating).toFixed(1) : "—"}
              </span>
              {displayCount > 0 && <span>({displayCount})</span>}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {provider.location}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs text-zinc-500 mb-3">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {provider.experience} yrs exp
            </span>
            <span className="flex items-center gap-1">
              <Briefcase className="w-3.5 h-3.5" />
              {provider.completedJobs} jobs
            </span>
          </div>

          <div className="mb-4">
            <p className="text-xs text-zinc-400 mb-0.5">Starting price</p>
            <span className="text-lg font-bold text-zinc-900">
              Rs. {provider.hourlyRate || "—"}
            </span>
            {provider.hourlyRate > 0 && <span className="text-sm text-zinc-400">/hr</span>}
          </div>

          <Button
            onClick={handleBook}
            className="w-full h-10 text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors"
          >
            Book This Provider
          </Button>
        </div>
      </div>
    </>
  )
}