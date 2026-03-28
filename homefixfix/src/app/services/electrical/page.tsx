"use client";
import { useEffect, useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Clock, Shield, Loader2, Zap, ChevronRight, Star, CheckCircle, User, X } from "lucide-react";
import SharedNavbar from "@/components/SharedNavbar";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

const DEFAULT_SERVICES = [
  { name: "Electrical Panel Upgrade", basePrice: 6000, duration: "4-6 hours", img: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&auto=format", desc: "Professional panel installation and circuit breaker replacement." },
  { name: "Home Wiring Installation", basePrice: 8000, duration: "Full day", img: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format", desc: "Complete rewiring for new and old homes with modern standards." },
  { name: "Electrical Safety Inspection", basePrice: 1200, duration: "2-3 hours", img: "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=600&auto=format", desc: "Comprehensive electrical safety audit with certified report." },
  { name: "Light Fixture Installation", basePrice: 800, duration: "1-2 hours", img: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&auto=format", desc: "Install ceiling lights, fans, chandeliers and outdoor lighting." },
  { name: "Socket & Switch Repair", basePrice: 600, duration: "30-60 min", img: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&auto=format", desc: "Fix faulty outlets, broken switches and tripped circuits." },
  { name: "Inverter & UPS Setup", basePrice: 2500, duration: "2-3 hours", img: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format", desc: "Installation of inverters, UPS and backup power systems." },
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
  email?: string;
  phone?: string;
  workDescription?: string;
  photoUrl?: string;
  reviewCount?: number;
};

function ProviderDetailModal({ provider, onClose }: { provider: Provider; onClose: () => void }) {
  const name = provider.fullName || provider.name || "Provider";
  const rating = provider.rating ? Number(provider.rating) : null;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="bg-gradient-to-br from-yellow-500 to-yellow-600 px-6 pt-8 pb-6 relative">
          <button onClick={onClose}
          aria-label="Close modal"
           className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition-colors">
            <X className="w-4 h-4 text-white" />
          </button>
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center mb-3 overflow-hidden border-2 border-white/30">
              {provider.photoUrl
                ? <img src={provider.photoUrl} alt={name} className="w-full h-full object-cover" />
                : <span className="text-3xl font-black text-white">{name.charAt(0).toUpperCase()}</span>}
            </div>
            <h2 className="text-xl font-black text-white mb-1">{name}</h2>
            <span className="text-xs font-semibold bg-white/20 text-white px-3 py-1 rounded-full capitalize">
              {provider.category || "Electrician"}
            </span>
            <span className="mt-2 flex items-center gap-1 text-xs bg-white/20 text-white px-2 py-0.5 rounded-full font-semibold">
              <CheckCircle className="w-3 h-3" /> Verified Provider
            </span>
            {rating && (
              <div className="flex items-center gap-1 mt-2">
                {[1,2,3,4,5].map(s => (
                  <Star key={s} className={`w-3.5 h-3.5 ${s <= Math.round(rating) ? "text-white fill-white" : "text-white/30"}`} />
                ))}
                <span className="text-white text-xs font-bold ml-1">{rating.toFixed(1)}</span>
              </div>
            )}
          </div>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-3 gap-2 mb-5">
            <div className="bg-yellow-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-yellow-600">{rating ? rating.toFixed(1) : "—"}</p>
              <p className="text-xs text-gray-400 font-semibold">Rating</p>
            </div>
            <div className="bg-yellow-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-yellow-600">{provider.completedJobs || 0}</p>
              <p className="text-xs text-gray-400 font-semibold">Jobs Done</p>
            </div>
            <div className="bg-yellow-50 rounded-2xl p-3 text-center">
              <p className="text-lg font-black text-yellow-600">{provider.experience || 0}yr</p>
              <p className="text-xs text-gray-400 font-semibold">Experience</p>
            </div>
          </div>
          <div className="space-y-2.5">
            {provider.email && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                <span className="text-base">✉️</span>
                <span className="text-sm text-gray-700 truncate">{provider.email}</span>
              </div>
            )}
            {provider.phone && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                <span className="text-base">📞</span>
                <span className="text-sm text-gray-700">{provider.phone}</span>
              </div>
            )}
            {provider.reviewCount && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                <span className="text-base">💬</span>
                <span className="text-sm text-gray-700">{provider.reviewCount} reviews</span>
              </div>
            )}
            {(provider.workDescription || provider.bio) && (
              <div className="bg-gray-50 rounded-2xl px-4 py-3">
                <p className="text-xs font-bold text-gray-400 mb-1">About</p>
                <p className="text-sm text-gray-700 leading-relaxed">{provider.workDescription || provider.bio}</p>
              </div>
            )}
          </div>
          <button onClick={onClose} className="w-full mt-5 py-3 bg-yellow-500 hover:bg-yellow-600 text-white font-black rounded-2xl transition-colors text-sm">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function ProviderCard({ provider, service, onBook }: { provider: Provider; service: Svc; onBook: (p: Provider, s: Svc) => void }) {
  const [showModal, setShowModal] = useState(false);
  const name = provider.fullName || provider.name || "Provider";
  const rating = provider.rating || 0;
  const jobs = provider.completedJobs || 0;
  const exp = provider.experience || 0;
  const customPrice = provider.services?.[service.name];
  const displayPrice = customPrice ? Number(customPrice) : service.basePrice;

  return (
    <>
      {showModal && <ProviderDetailModal provider={provider} onClose={() => setShowModal(false)} />}
      <div className="bg-white rounded-3xl border border-gray-100 hover:border-yellow-200 hover:shadow-xl transition-all duration-300">
        <div className="p-5">
          <div className="flex items-start gap-4 mb-4">
            <button type="button" onClick={() => setShowModal(true)}
              className="w-14 h-14 rounded-2xl bg-yellow-500 flex items-center justify-center text-white font-black text-xl shrink-0 hover:bg-yellow-600 transition-colors overflow-hidden">
              {provider.photoUrl
                ? <img src={provider.photoUrl} alt={name} className="w-full h-full object-cover" />
                : name[0]?.toUpperCase() || "P"}
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" onClick={() => setShowModal(true)}
                  className="font-black text-gray-900 hover:text-yellow-600 transition-colors hover:underline underline-offset-2 text-left">
                  {name}
                </button>
                <span className="flex items-center gap-1 text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-semibold">
                  <CheckCircle className="w-3 h-3" /> Verified
                </span>
              </div>
              <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                {rating > 0 && (
                  <span className="flex items-center gap-1 text-yellow-500 font-bold">
                    <Star className="w-3.5 h-3.5 fill-yellow-400" /> {rating.toFixed(1)}
                  </span>
                )}
                {jobs > 0 && <span>{jobs} jobs</span>}
                {exp > 0 && <span>{exp}+ yrs exp</span>}
              </div>
            </div>
          </div>
          {provider.bio && <p className="text-sm text-gray-500 mb-4 line-clamp-2">{provider.bio}</p>}
          <div className="flex items-center justify-between mt-2">
            <div>
              <p className="text-xs text-gray-400">Starting price</p>
              <p className="text-xl font-black text-yellow-600">Rs. {displayPrice.toLocaleString()}</p>
              {customPrice && <p className="text-xs text-green-600 font-semibold">Provider&#39;s own rate</p>}
            </div>
            <button onClick={() => onBook(provider, service)}
              className="px-5 py-3 bg-yellow-500 hover:bg-yellow-600 text-white font-bold text-sm rounded-xl transition-colors">
              Book This Provider
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function ElectricalPageContent() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [services, setServices] = useState(DEFAULT_SERVICES);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [selectedService, setSelectedService] = useState<Svc | null>(null);

  useEffect(() => {
    getDoc(doc(db, "settings", "pricing_electrical")).then(snap => {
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
          return cat === "electrical" || cat === "" || cat.includes("electrical");
        });
        const exactMatch = all.filter(p => (p.category||"").toLowerCase().trim() === "electrical");
        console.log("[HomeFix/electrical] total:", all.length, "matched:", matched.length, "exact:", exactMatch.length);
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
    if (!isAuthenticated) { router.push("/login?redirect=/services/electrical"); return; }
    const price = provider.services?.[svc.name] ? Number(provider.services[svc.name]) : svc.basePrice;
    router.push(`/book?service=${encodeURIComponent(svc.name)}&category=electrical&price=${price}&providerId=${provider.uid}&providerName=${encodeURIComponent(provider.fullName || provider.name || "")}`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <SharedNavbar />
      <div className="max-w-7xl mx-auto px-4 py-10">
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
          <Link href="/" className="hover:text-blue-600">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-gray-700 font-medium">Electrical Services</span>
        </nav>
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-yellow-100 text-yellow-700 text-sm font-bold px-4 py-2 rounded-full mb-4">
            <Zap className="w-4 h-4" /> Electrical Services
          </div>
          <h1 className="text-4xl font-black text-gray-900 mb-3">Expert Electrical Solutions</h1>
          <p className="text-gray-500 max-w-xl mx-auto">Safe, certified electrical services for your home. Pick a service below, then choose a provider to book.</p>
        </div>
        <div className="flex items-center justify-center gap-2 mb-10 flex-wrap">
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold text-sm ${selectedService ? "bg-yellow-100 text-yellow-700" : "bg-gray-900 text-white"}`}>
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
              className={`bg-white rounded-3xl overflow-hidden border-2 transition-all duration-300 cursor-pointer hover:shadow-xl ${selectedService?.name === svc.name ? "border-yellow-500 shadow-lg" : "border-gray-100 hover:border-yellow-200"}`}>
              <div className="relative h-44 overflow-hidden">
                <Image src={svc.img} alt={svc.name} fill className="object-cover hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="absolute bottom-3 right-3 bg-yellow-500 text-white font-black text-sm px-3 py-1 rounded-full">Rs. {svc.basePrice.toLocaleString()}</span>
                {selectedService?.name === svc.name && (
                  <div className="absolute top-3 right-3 w-7 h-7 bg-white rounded-full flex items-center justify-center shadow">
                    <CheckCircle className="w-5 h-5 text-yellow-600" />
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
                <div className={`py-2.5 font-bold text-sm text-center rounded-xl ${selectedService?.name === svc.name ? "bg-yellow-500 text-white" : "bg-yellow-50 text-yellow-600"}`}>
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
                <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-yellow-600" /></div>
              ) : providers.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-3xl border border-gray-100">
                  <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4"><User className="w-8 h-8 text-gray-400" /></div>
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
              <Zap className="w-12 h-12 text-yellow-600 mx-auto mb-3 opacity-30" />
              <p className="text-gray-500 font-semibold">Select a service above to see available providers</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ElectricalPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-yellow-600" /></div>}>
      <ElectricalPageContent />
    </Suspense>
  );
}
