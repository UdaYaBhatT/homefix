"use client";
import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  collection, query, where, onSnapshot, doc, updateDoc,
  getDoc, setDoc, serverTimestamp, getDocs
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { sendNotification } from "@/lib/notifications";
import NotificationBell from "@/components/NotificationBell";
import {
  BookOpen, Star, Settings, LogOut, Menu, X, Clock, CheckCircle,
  XCircle, DollarSign, User, MessageSquare, Loader2, TrendingUp,
  Package, Edit3, Save, ChevronDown, ChevronRight, Bell, Shield
} from "lucide-react";

const SERVICE_NAMES: Record<string, string[]> = {
  plumbing:   ["Emergency Plumbing Repair","Bathroom Renovation","Drain Cleaning","Water Heater Installation","Pipe Repair & Replacement","Faucet & Tap Installation"],
  electrical: ["Electrical Panel Upgrade","Home Wiring Installation","Electrical Safety Inspection","Light Fixture Installation","Socket & Switch Repair","Inverter & UPS Setup"],
  painting:   ["Interior Wall Painting","Exterior House Painting","Ceiling Painting","Texture & Design Work","Wood Polish & Varnish","Waterproofing"],
  beautician: ["Bridal Makeup","Hair Styling","Facial & Skin Care","Manicure & Pedicure","Party Makeup","Eyebrow & Threading"],
};

type Booking = {
  id: string; serviceName?: string; customerName?: string; customerEmail?: string;
  scheduledDate?: string; scheduledTime?: string; address?: string; notes?: string;
  totalAmount?: number; status?: string; category?: string; createdAt?: unknown;
  liveLocation?: { lat: number; lng: number; accuracy: number; mapsUrl: string };
};
type Feedback = {
  id: string; rating?: number; comment?: string; customerName?: string;
  serviceName?: string; createdAt?: unknown;
};
type ServicePrice = { name: string; customPrice: string; enabled: boolean };

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  confirmed: "bg-blue-50 text-blue-700 border-blue-200",
  in_progress: "bg-violet-50 text-violet-700 border-violet-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

export default function ProviderDashboard() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<"bookings" | "feedback" | "services" | "profile">("bookings");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [services, setServices] = useState<ServicePrice[]>([]);
  const [profile, setProfile] = useState<Record<string, unknown>>({});
  const [fetching, setFetching] = useState(true);
  const [savingPrices, setSavingPrices] = useState(false);
  const [toast, setToast] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  useEffect(() => {
    if (!loading) {
      if (!isAuthenticated) { router.push("/login/provider"); return; }
      if (user?.role !== "provider") { router.push("/"); return; }
    }
  }, [loading, isAuthenticated, user, router]);

  // Load profile and initialize services
  useEffect(() => {
    if (loading || !user?.uid) return;
    const loadProfile = async () => {
      const snap = await getDoc(doc(db, "users", user.uid));
      if (snap.exists()) {
        const data = snap.data();
        setProfile(data);
        const cat = (data.category as string) || "plumbing";
        const names = SERVICE_NAMES[cat] || [];
        const savedServices = (data.services as Record<string, unknown>) || {};
        setServices(names.map(name => ({
          name,
          customPrice: (savedServices[name] as string) || "",
          enabled: true,
        })));
      }
    };
    loadProfile();
  }, [user?.uid, loading]);

  // Real-time bookings
  useEffect(() => {
    if (loading || !user?.uid) return;
    const q = query(collection(db, "bookings"), where("providerId", "==", user.uid));
    const unsub = onSnapshot(q, snap => {
      const sorted = snap.docs.map(d => ({ id: d.id, ...d.data() } as Booking))
        .sort((a, b) => ((b.createdAt as {seconds:number}|null)?.seconds ?? 0) - ((a.createdAt as {seconds:number}|null)?.seconds ?? 0));
      setBookings(sorted);
      setFetching(false);
    }, () => setFetching(false));
    return () => unsub();
  }, [user?.uid, loading]);

  useEffect(() => {
    if (loading || !user?.uid) return;
    const q = query(collection(db, "feedback"), where("providerId", "==", user.uid));
    const unsub = onSnapshot(q, snap => {
      const sorted = snap.docs.map(d => ({ id: d.id, ...d.data() } as Feedback))
        .sort((a, b) => ((b.createdAt as {seconds:number}|null)?.seconds ?? 0) - ((a.createdAt as {seconds:number}|null)?.seconds ?? 0));
      setFeedbacks(sorted);
    });
    return () => unsub();
  }, [user?.uid, loading]);

  const updateBookingStatus = async (bookingId: string, status: string) => {
    await updateDoc(doc(db, "bookings", bookingId), { status, updatedAt: serverTimestamp() });
    showToast(`Booking ${status}`);

    // ── Sync completedJobs count back to user doc ──
    if (status === "completed" && user?.uid) {
      const completedCount = bookings.filter(b => b.status === "completed").length + 1;
      await updateDoc(doc(db, "users", user.uid), { completedJobs: completedCount });
    }

    const booking = bookings.find(b => b.id === bookingId);
    if (booking) {
      const snap = await getDoc(doc(db, "bookings", bookingId));
      const customerId = snap.data()?.customerId;
      if (customerId) {
        const msgs: Record<string, { title: string; message: string }> = {
          confirmed: { title: "Booking Confirmed ✅", message: `Your booking for ${booking.serviceName} has been confirmed.` },
          cancelled: { title: "Booking Declined ❌", message: `Your booking for ${booking.serviceName} was declined.` },
          completed: { title: "Booking Completed 🎉", message: `Your booking for ${booking.serviceName} is complete.` },
        };
        if (msgs[status]) {
          await sendNotification(customerId, msgs[status].title, msgs[status].message, status as any, bookingId);
        }
      }
    }
  };

  const saveServicePrices = async () => {
    if (!user?.uid) return;
    setSavingPrices(true);
    const servicesMap: Record<string, string> = {};
    services.forEach(s => { if (s.customPrice) servicesMap[s.name] = s.customPrice; });
    await updateDoc(doc(db, "users", user.uid), { services: servicesMap });
    showToast("Prices saved successfully!");
    setSavingPrices(false);
  };

  const stats = {
    total: bookings.length,
    pending: bookings.filter(b => b.status === "pending").length,
    // ── Live count from bookings collection ──
    completed: bookings.filter(b => b.status === "completed").length,
    avgRating: feedbacks.length > 0 ? (feedbacks.reduce((s, f) => s + (f.rating || 0), 0) / feedbacks.length).toFixed(1) : "—",
  };

  const isApproved = profile.isApproved === true;

  if (loading || fetching) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
    </div>
  );

  if (!isApproved) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-sm border border-gray-100 p-10 text-center">
        <div className="w-16 h-16 bg-amber-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Shield className="w-8 h-8 text-amber-600" />
        </div>
        <h2 className="text-xl font-black text-gray-900 mb-2">Pending Approval</h2>
        <p className="text-gray-500 text-sm mb-6">
          Your provider application is under review by our admin team. You'll be notified via email once approved.
        </p>
        <button onClick={async () => { await logout(); router.push("/"); }}
          className="px-6 py-3 bg-gray-900 text-white font-bold rounded-2xl hover:bg-gray-800 transition-colors">
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-100 transform transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:relative md:translate-x-0 flex flex-col`}>
        <div className="p-5 border-b border-gray-100">
          <Link href="/" className="flex items-center gap-1">
            <Image src="/Images/logo.png" alt="Logo" width={40} height={40} className="object-contain" />
            <span className="text-lg font-black text-gray-900">Home<span className="text-blue-600">Fix.</span></span>
          </Link>
          <div className="mt-3 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold">
              {(user?.name || "P")[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{user?.name}</p>
              <p className="text-xs text-green-600 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Approved Provider</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {([
            { key: "bookings",  label: "Bookings",               Icon: BookOpen    },
            { key: "feedback",  label: "Customer Feedback",       Icon: Star        },
            { key: "services",  label: "My Services & Pricing",   Icon: DollarSign  },
            { key: "profile",   label: "Profile",                 Icon: User        },
          ] as { key: string; label: string; Icon: React.ElementType }[]).map(({ key, label, Icon }) => (
            <button key={key} onClick={() => { setTab(key as typeof tab); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all text-left ${tab === key ? "bg-blue-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"}`}>
              <Icon className="w-4 h-4 shrink-0" /> {label}
              {key === "bookings" && stats.pending > 0 && (
                <span className={`ml-auto w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold ${tab === key ? "bg-white text-blue-600" : "bg-red-500 text-white"}`}>
                  {stats.pending}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <button onClick={async () => { await logout(); router.push("/"); }}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-h-screen">
        <header className="bg-white border-b border-gray-100 h-14 flex items-center px-4 gap-4 md:px-6 sticky top-0 z-30">
          <button aria-label="Open menu" className="md:hidden p-2" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-black text-gray-900 capitalize">{tab === "services" ? "My Services & Pricing" : tab}</h1>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <span className="text-xs text-gray-400">{user?.email}</span>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-5xl w-full mx-auto">
          {toast && (
            <div className="fixed top-4 right-4 bg-green-600 text-white px-5 py-3 rounded-2xl shadow-lg z-50 text-sm font-medium animate-pulse">
              ✓ {toast}
            </div>
          )}

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Total Bookings", value: stats.total,     color: "text-blue-600",   bg: "bg-blue-50"   },
              { label: "Pending",        value: stats.pending,   color: "text-amber-600",  bg: "bg-amber-50"  },
              { label: "Completed",      value: stats.completed, color: "text-green-600",  bg: "bg-green-50"  },
              { label: "Avg Rating",     value: stats.avgRating + (feedbacks.length > 0 ? "★" : ""), color: "text-purple-600", bg: "bg-purple-50" },
            ].map(s => (
              <div key={s.label} className={`${s.bg} rounded-2xl p-4`}>
                <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>

          {/* BOOKINGS TAB */}
          {tab === "bookings" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-gray-900">Booking Requests</h2>
              {bookings.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-gray-200 p-12 text-center">
                  <BookOpen className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                  <p className="font-bold text-gray-400">No bookings yet</p>
                  <p className="text-sm text-gray-300">Customers will appear here once they book your services</p>
                </div>
              ) : (
                bookings.map(b => (
                  <div key={b.id} className="bg-white rounded-3xl border border-gray-100 p-5 hover:shadow-sm transition-shadow">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-black text-gray-900">{b.serviceName || "Service"}</h3>
                        <p className="text-sm text-gray-500">Customer: {b.customerName || "—"}</p>
                      </div>
                      <span className={`text-xs font-bold px-3 py-1 rounded-full border ${STATUS_COLORS[b.status || "pending"]}`}>
                        {b.status || "pending"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-500 mb-3">
                      <span>📅 {b.scheduledDate || "—"}</span>
                      <span>🕐 {b.scheduledTime || "—"}</span>
                      {b.totalAmount && <span>💰 Rs. {b.totalAmount.toLocaleString()}</span>}
                    </div>
                    {b.liveLocation ? (
                      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 mb-3">
                        <p className="text-blue-700 text-xs font-bold flex items-center gap-1.5 mb-1">
                          📍 Live Location Shared
                          <span className="bg-green-100 text-green-700 text-xs font-bold px-1.5 py-0.5 rounded-full">LIVE</span>
                        </p>
                        <p className="text-blue-600 text-xs mb-2 line-clamp-2">{b.address}</p>
                        <div className="flex gap-2 flex-wrap">
                          <a href={b.liveLocation.mapsUrl} target="_blank" rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700 transition-colors">
                            🗺️ Open in Google Maps
                          </a>
                          <a href={`https://waze.com/ul?ll=${b.liveLocation.lat},${b.liveLocation.lng}&navigate=yes`}
                            target="_blank" rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500 text-white text-xs font-bold rounded-xl hover:bg-cyan-600 transition-colors">
                            🚗 Navigate with Waze
                          </a>
                        </div>
                        <p className="text-blue-400 text-xs mt-2">Accuracy: ±{b.liveLocation.accuracy}m</p>
                      </div>
                    ) : b.address ? (
                      <div className="flex items-start gap-2 bg-gray-50 rounded-xl p-3 mb-3">
                        <span className="text-base">📍</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-500 mb-0.5">Address (Manual)</p>
                          <p className="text-sm text-gray-700">{b.address}</p>
                          <a href={`https://www.google.com/maps/search/${encodeURIComponent(b.address)}`}
                            target="_blank" rel="noopener noreferrer"
                            className="text-blue-500 text-xs hover:underline mt-1 inline-flex items-center gap-1">
                            🗺️ Search on Maps
                          </a>
                        </div>
                      </div>
                    ) : null}
                    {b.notes && <p className="text-xs text-gray-400 bg-gray-50 rounded-xl p-3 mb-3">📝 {b.notes}</p>}
                    {b.status === "pending" && (
                      <div className="flex gap-2">
                        <button onClick={() => updateBookingStatus(b.id, "confirmed")}
                          className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5">
                          <CheckCircle className="w-4 h-4" /> Accept
                        </button>
                        <button onClick={() => updateBookingStatus(b.id, "cancelled")}
                          className="flex-1 py-2.5 border border-red-200 text-red-600 hover:bg-red-50 text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5">
                          <XCircle className="w-4 h-4" /> Decline
                        </button>
                      </div>
                    )}
                    {b.status === "confirmed" && (
                      <button onClick={() => updateBookingStatus(b.id, "completed")}
                        className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5">
                        <CheckCircle className="w-4 h-4" /> Mark as Completed
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* FEEDBACK TAB */}
          {tab === "feedback" && (
            <div className="space-y-4">
              <h2 className="text-lg font-black text-gray-900">Customer Feedback</h2>
              {feedbacks.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-gray-200 p-12 text-center">
                  <Star className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                  <p className="font-bold text-gray-400">No feedback yet</p>
                  <p className="text-sm text-gray-300">Complete bookings to receive customer reviews</p>
                </div>
              ) : (
                feedbacks.map(f => (
                  <div key={f.id} className="bg-white rounded-3xl border border-gray-100 p-5">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-bold text-gray-900">{f.customerName || "Customer"}</p>
                        <p className="text-xs text-gray-400">{f.serviceName || ""}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={`w-4 h-4 ${i < (f.rating || 0) ? "fill-yellow-400 text-yellow-400" : "text-gray-200"}`} />
                        ))}
                      </div>
                    </div>
                    {f.comment && <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-3">{f.comment}</p>}
                  </div>
                ))
              )}
            </div>
          )}

          {/* SERVICES & PRICING TAB */}
          {tab === "services" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-gray-900">My Services & Pricing</h2>
                <button onClick={saveServicePrices} disabled={savingPrices}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-colors disabled:opacity-60">
                  {savingPrices ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save Prices
                </button>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-sm text-blue-700">
                💡 Set your own prices for each service. Leave blank to show "Contact for pricing". These prices will appear when customers book.
              </div>
              <div className="bg-white rounded-3xl border border-gray-100 divide-y divide-gray-50">
                {services.map((svc, idx) => (
                  <div key={svc.name} className="flex items-center gap-4 p-4">
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900 text-sm">{svc.name}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400 text-sm">Rs.</span>
                      <input
                        type="number" min="0" value={svc.customPrice}
                        onChange={e => {
                          const updated = [...services];
                          updated[idx] = { ...updated[idx], customPrice: e.target.value };
                          setServices(updated);
                        }}
                        placeholder="Your price"
                        className="w-32 border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROFILE TAB */}
          {tab === "profile" && (
            <div className="bg-white rounded-3xl border border-gray-100 p-6">
              <h2 className="text-lg font-black text-gray-900 mb-4">Profile Information</h2>
              <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
                <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-black text-2xl">
                  {(user?.name || "P")[0].toUpperCase()}
                </div>
                <div>
                  <p className="font-black text-gray-900 text-lg">{user?.name}</p>
                  <p className="text-sm text-gray-500">{user?.email}</p>
                  <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 text-xs font-bold px-2 py-0.5 rounded-full mt-1">
                    <CheckCircle className="w-3 h-3" /> Verified Provider
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
               {([
  ["Category",       profile.category as string || "—"],
  ["Phone",          profile.phone as string || "—"],
  ["Experience",     profile.experience ? `${profile.experience} years` : "—"],
  ["Rating",         stats.avgRating !== "—" ? `${stats.avgRating}★` : "No ratings yet"],
  ["Jobs Completed", String(stats.completed)],
] as [string, string][]).map(([label, val]) => (
                  <div key={label} className="bg-gray-50 rounded-2xl p-4">
                    <p className="text-gray-400 text-xs mb-1">{label}</p>
                    <p className="font-semibold text-gray-900 capitalize">{val}</p>
                  </div>
                ))}
              </div>
              {typeof profile.workDescription === "string" && profile.workDescription && (
                <div className="mt-4 bg-gray-50 rounded-2xl p-4">
                  <p className="text-gray-400 text-xs mb-1">Work Description</p>
                  <p className="text-sm text-gray-700">{profile.workDescription}</p>
                </div>
              )}
              <Link href="/profile" className="mt-4 inline-flex items-center gap-2 text-blue-600 text-sm font-semibold hover:underline">
                Edit Profile <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="bg-gray-900 text-white py-8 mt-auto">
          <div className="max-w-5xl mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div>
                <Link href="/" className="flex items-center gap-1 mb-2">
                  <Image src="/Images/logo.png" alt="Logo" width={36} height={36} className="object-contain" />
                  <span className="text-lg font-black text-white">Home<span className="text-blue-400">Fix.</span></span>
                </Link>
                <p className="text-gray-400 text-xs">Your trusted home services marketplace.</p>
              </div>
              <div>
                <h4 className="font-bold text-sm mb-3">Quick Links</h4>
                <ul className="space-y-1.5">
                  <li><Link href="/" className="text-gray-400 text-xs hover:text-white transition-colors">Home</Link></li>
                  <li><Link href="/About" className="text-gray-400 text-xs hover:text-white transition-colors">About Us</Link></li>
                  <li><Link href="/helpcenter" className="text-gray-400 text-xs hover:text-white transition-colors">Help Center</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold text-sm mb-3">Support</h4>
                <ul className="space-y-1.5">
                  <li><Link href="/helpcenter" className="text-gray-400 text-xs hover:text-white transition-colors">FAQ</Link></li>
                  <li><Link href="/helpcenter#contactsupport" className="text-gray-400 text-xs hover:text-white transition-colors">Contact Support</Link></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-gray-800 pt-4">
              <p className="text-center text-gray-500 text-xs">© {new Date().getFullYear()} HomeFix. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}