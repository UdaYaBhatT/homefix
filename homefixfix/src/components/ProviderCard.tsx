"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { ServiceProvider } from "@/lib/providers-data"
import { useAuth } from "@/lib/auth-context"
import {
  Star, MapPin, Clock, BadgeCheck, Briefcase, X, Phone, Mail, Briefcase as BriefcaseIcon
} from "lucide-react"

interface ProviderCardProps {
  provider: ServiceProvider
  onConnect: (id: string) => void
  onRemove: (id: string) => void
}

// ── PROFILE MODAL ─────────────────────────────────────────────────────────────
function ProviderProfileModal({
  provider,
  onClose,
  onBook,
}: {
  provider: ServiceProvider
  onClose: () => void
  onBook: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-gradient-to-br from-blue-600 to-blue-700 px-6 pt-8 pb-6">
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition-colors"
          >
            <X className="w-4 h-4 text-white" />
          </button>

          <div className="flex flex-col items-center text-center">
            <div className="relative mb-3">
              <Avatar className="w-20 h-20 border-4 border-white/30 shadow-lg">
                <AvatarImage src={provider.avatar} alt={provider.name} className="object-cover" />
                <AvatarFallback className="text-2xl font-black bg-white/20 text-white">
                  {provider.name.split(" ").map(n => n[0]).join("")}
                </AvatarFallback>
              </Avatar>
              {provider.isOnline && (
                <span className="absolute bottom-1 right-1 w-4 h-4 bg-emerald-400 border-2 border-white rounded-full" />
              )}
              {provider.isVerified && (
                <span className="absolute -top-1 -right-1 bg-white rounded-full p-0.5 shadow">
                  <BadgeCheck className="w-5 h-5 text-sky-500 fill-sky-500" />
                </span>
              )}
            </div>

            <h2 className="text-xl font-black text-white mb-0.5">{provider.name}</h2>
            <p className="text-blue-200 text-sm mb-2">{provider.profession}</p>

            <div className="flex items-center gap-1">
              {[1,2,3,4,5].map(s => (
                <Star key={s}
                  className={`w-3.5 h-3.5 ${s <= Math.round(provider.rating) ? "text-yellow-300 fill-yellow-300" : "text-white/30"}`}
                />
              ))}
              <span className="text-white text-xs font-bold ml-1">{provider.rating}</span>
              <span className="text-blue-200 text-xs ml-0.5">({provider.reviewCount} reviews)</span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-2 mb-5">
            <div className="bg-blue-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-blue-600">{provider.rating}</p>
              <p className="text-xs text-gray-400 font-semibold">Rating</p>
            </div>
            <div className="bg-blue-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-blue-600">{provider.completedJobs}</p>
              <p className="text-xs text-gray-400 font-semibold">Jobs Done</p>
            </div>
            <div className="bg-blue-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-blue-600">{provider.experience}yr</p>
              <p className="text-xs text-gray-400 font-semibold">Experience</p>
            </div>
          </div>

          {/* Details */}
          <div className="space-y-2.5 mb-5">
            <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
              <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-sm text-gray-700">{provider.location}</span>
            </div>

            {provider.category && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                <BriefcaseIcon className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-sm text-gray-700 capitalize">{provider.category}</span>
              </div>
            )}

            <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
              <Clock className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-sm text-gray-700">{provider.experience} years of experience</span>
            </div>

            {provider.isOnline && (
              <div className="flex items-center gap-3 bg-emerald-50 rounded-2xl px-4 py-3">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-sm text-emerald-700 font-semibold">Available Now</span>
              </div>
            )}

            <div className="bg-gray-50 rounded-2xl px-4 py-3">
              <p className="text-xs font-bold text-gray-400 mb-0.5">Starting Price</p>
              <p className="text-lg font-black text-blue-600">
                Rs. {provider.hourlyRate}<span className="text-sm font-normal text-gray-400">/hr</span>
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 py-3 border border-gray-200 text-gray-600 font-semibold rounded-2xl hover:bg-gray-50 transition-colors text-sm"
            >
              Close
            </button>
            <button
              onClick={() => { onClose(); onBook(); }}
              className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl transition-colors text-sm"
            >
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
  const [showModal, setShowModal] = useState(false)

  const handleBook = () => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/book?providerId=${provider.id}&category=${provider.category}&service=${encodeURIComponent(provider.profession + " service")}&price=${provider.hourlyRate}`)
      return
    }
    router.push(`/book?providerId=${provider.id}&category=${provider.category}&service=${encodeURIComponent(provider.profession + " service")}&price=${provider.hourlyRate}`)
  }

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      plumbing: "bg-sky-500/10 text-sky-600 border-sky-500/20",
      electrical: "bg-amber-500/10 text-amber-600 border-amber-500/20",
      painting: "bg-rose-500/10 text-rose-600 border-rose-500/20",
      beautician: "bg-fuchsia-500/10 text-fuchsia-600 border-fuchsia-500/20",
    }
    return colors[category] || "bg-gray-500/10 text-gray-600 border-gray-500/20"
  }

  return (
    <>
      {/* Profile Modal */}
      {showModal && (
        <ProviderProfileModal
          provider={provider}
          onClose={() => setShowModal(false)}
          onBook={handleBook}
        />
      )}

      <div className="group relative bg-white rounded-2xl border border-zinc-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] hover:border-zinc-300/80 transition-all duration-300 overflow-hidden">

        {/* Cover gradient */}
        <div className="h-20 bg-gradient-to-br from-zinc-100 via-zinc-50 to-white relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(0,0,0,0.02)_0%,transparent_50%)]" />
        </div>

        {/* Avatar section */}
        <div className="px-4 -mt-10 relative z-10">
          <div className="relative inline-block">
            <Avatar className="w-20 h-20 border-4 border-white shadow-lg ring-2 ring-zinc-100">
              <AvatarImage src={provider.avatar} alt={provider.name} className="object-cover" />
              <AvatarFallback className="text-lg font-semibold bg-zinc-100 text-zinc-600">
                {provider.name.split(" ").map(n => n[0]).join("")}
              </AvatarFallback>
            </Avatar>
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

        {/* Content */}
        <div className="px-4 pt-3 pb-4">

          {/* Name — CLICKABLE */}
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

          {/* Category */}
          <Badge className={`${getCategoryColor(provider.category)} text-[11px] font-medium mb-3 capitalize`}>
            {provider.category}
          </Badge>

          {/* Rating + Location */}
          <div className="flex items-center gap-3 text-xs text-zinc-500 mb-3">
            <span className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="font-medium text-zinc-700">{provider.rating}</span>
              <span>({provider.reviewCount})</span>
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {provider.location}
            </span>
          </div>

          {/* Experience + Jobs */}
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

          {/* Price */}
          <div className="mb-4">
            <p className="text-xs text-zinc-400 mb-0.5">Starting price</p>
            <span className="text-lg font-bold text-zinc-900">
              Rs. {provider.hourlyRate || "—"}
            </span>
            {provider.hourlyRate > 0 && <span className="text-sm text-zinc-400">/hr</span>}
          </div>

          {/* Book Button */}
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