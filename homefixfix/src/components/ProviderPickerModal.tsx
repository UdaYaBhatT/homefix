/**
 * ProviderPickerModal
 * 
 * Shows when user clicks "Book Now" on any service card.
 * Displays providers who have set a price for that specific service first.
 * If none — shows ALL providers from the same category as fallback.
 */
"use client";
import { X, Star, CheckCircle, Loader2, ArrowRight, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export type ServiceInfo = {
  name:      string;
  basePrice: number;
  duration:  string;
  category:  string;
  color:     string;
};

export type ProviderOption = {
  uid:           string;
  fullName?:     string;
  rating?:       number;
  completedJobs?: number;
  experience?:   number;
  bio?:          string;
  profileImage?: string;
  services?:     Record<string, string>;
};

interface Props {
  service:   ServiceInfo;
  providers: ProviderOption[]; // ALL approved providers in this category
  loading:   boolean;
  onClose:   () => void;
}

const COLOR = {
  blue:   { btn:"bg-blue-600 hover:bg-blue-700",     badge:"bg-blue-100 text-blue-700",     border:"border-blue-100",  light:"bg-blue-50",   text:"text-blue-600"   },
  yellow: { btn:"bg-yellow-500 hover:bg-yellow-600", badge:"bg-yellow-100 text-yellow-700", border:"border-yellow-100",light:"bg-yellow-50", text:"text-yellow-600" },
  green:  { btn:"bg-green-600 hover:bg-green-700",   badge:"bg-green-100 text-green-700",   border:"border-green-100", light:"bg-green-50",  text:"text-green-600"  },
  pink:   { btn:"bg-pink-600 hover:bg-pink-700",     badge:"bg-pink-100 text-pink-700",     border:"border-pink-100",  light:"bg-pink-50",   text:"text-pink-600"   },
};

export default function ProviderPickerModal({ service, providers, loading, onClose }: Props) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const c = COLOR[service.color as keyof typeof COLOR] || COLOR.blue;

  // Providers who have explicitly set a price for THIS service
  const exactProviders = providers.filter(p => p.services?.[service.name]);

  // Providers who don't have a price for this service but are in same category
  const otherProviders = providers.filter(p => !p.services?.[service.name]);

  // Show exact matches if any, otherwise fall back to ALL category providers
  const showExact    = exactProviders.length > 0;
  const displayList  = showExact ? exactProviders : providers; // all providers when no exact match
  const isFallback   = !showExact && providers.length > 0;

  const getPrice = (p: ProviderOption): number =>
    p.services?.[service.name] ? Number(p.services[service.name]) : service.basePrice;

  const bookProvider = (p: ProviderOption) => {
    if (!isAuthenticated) { router.push("/login"); return; }
    // Any authenticated user can book
    const price = getPrice(p);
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

          {/* No providers at all */}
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

          {/* Fallback banner — showing all category providers */}
          {!loading && isFallback && (
            <div className={`${c.light} ${c.border} border rounded-2xl px-4 py-3 mb-4`}>
              <p className={`text-xs font-bold ${c.text} mb-0.5`}>
                No providers have listed a specific price for "{service.name}" yet
              </p>
              <p className="text-xs text-gray-500">
                Showing all available <span className="font-semibold capitalize">{service.category}</span> providers below —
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
                {displayList
                  .slice()
                  .sort((a, b) => (b.rating || 0) - (a.rating || 0))
                  .map(p => {
                    const price      = getPrice(p);
                    const hasOwnRate = !!p.services?.[service.name];

                    return (
                      <div
                        key={p.uid}
                        onClick={() => bookProvider(p)}
                        className={`border ${c.border} rounded-2xl p-4 hover:${c.light} transition-all cursor-pointer group hover:shadow-sm`}
                      >
                        <div className="flex items-center gap-3">

                          {/* Avatar */}
                          <div className={`w-12 h-12 rounded-xl ${c.light} flex items-center justify-center font-black text-lg overflow-hidden shrink-0`}>
                            {p.profileImage
                              ? <img src={p.profileImage} alt="" className="w-full h-full object-cover rounded-xl" />
                              : <span className={c.text}>{(p.fullName || "P")[0].toUpperCase()}</span>
                            }
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                              <span className="font-black text-gray-900 truncate">{p.fullName}</span>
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
                                <b className="text-gray-700">{p.rating?.toFixed(1) || "New"}</b>
                              </span>
                              <span>{p.completedJobs || 0} jobs done</span>
                              {p.experience ? <span>{p.experience} yrs exp</span> : null}
                            </div>
                            {p.bio && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{p.bio}</p>}
                          </div>

                          {/* Price + Arrow */}
                          <div className="text-right shrink-0 ml-1">
                            <p className="font-black text-gray-900">
                              Rs. {price.toLocaleString()}
                            </p>
                            <p className="text-xs text-gray-400">
                              {hasOwnRate ? "Own rate" : "Base rate"}
                            </p>
                            <div className={`mt-1.5 text-xs font-bold ${c.text} flex items-center gap-0.5 justify-end group-hover:gap-1 transition-all`}>
                              Book <ArrowRight className="w-3 h-3" />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </>
          )}
        </div>

        {/* Footer hint */}
        {!loading && displayList.length > 1 && (
          <div className="border-t border-gray-100 px-6 py-3 bg-gray-50">
            <p className="text-xs text-gray-400 text-center">
              Providers sorted by rating · Click any card to book
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
