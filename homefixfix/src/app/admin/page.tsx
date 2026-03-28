"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  collection, query, onSnapshot, doc, updateDoc,
  getDoc, setDoc, serverTimestamp, where, getDocs, limit, getCountFromServer
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { sendNotification } from "@/lib/notifications";
import {
  Users, ShieldCheck, BookOpen, Star, MessageCircle, Mail,
  CheckCircle, XCircle, Loader2, Settings, Bell, Trash2,
  BarChart2, Calendar, LogOut, Menu, X, AlertCircle,
  MessageSquare, Inbox, Eye, Phone, Briefcase, User, TrendingUp, Edit3, RefreshCw, Upload, DollarSign, Save
} from "lucide-react";

type Tab = "overview" | "users" | "providers" | "bookings" | "feedback" | "messages" | "stats" | "pricing" | "services";

type UserDoc = {
  uid: string; fullName?: string; email?: string; phone?: string;
  role?: string; category?: string; isApproved?: boolean; isActive?: boolean;
  rating?: number; completedJobs?: number; createdAt?: unknown;
  experience?: number; workDescription?: string;
};
type Booking = {
  id: string; serviceName?: string; customerName?: string; providerName?: string;
  scheduledDate?: string; status?: string; totalAmount?: number; serviceCategory?: string;
};
type FeedbackDoc = {
  id: string; userName?: string; userEmail?: string; message?: string;
  rating?: number; type?: string; source?: string; isRead?: boolean; createdAt?: unknown;
  serviceName?: string;
};
type ContactMsg = {
  id: string; name?: string; email?: string; subject?: string;
  message?: string; isRead?: boolean; createdAt?: unknown;
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  confirmed: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
  in_progress: "bg-violet-50 text-violet-700 border-violet-200",
};

export default function AdminDashboard() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [allUsers, setAllUsers] = useState<UserDoc[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackDoc[]>([]);
  const [contactMsgs, setContactMsgs] = useState<ContactMsg[]>([]);
  const [fetching, setFetching] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [toast, setToast] = useState("");

  const [userFilter, setUserFilter] = useState<"all" | "customer" | "provider">("all");
  const [providerFilter, setProviderFilter] = useState<"all" | "pending" | "approved">("all");
  const [bookingFilter, setBookingFilter] = useState("all");
  const [selectedUser, setSelectedUser] = useState<UserDoc | null>(null);

  // ── Site Stats state ──
  type StatField = { auto: string; custom: string; useCustom: boolean; pushing: boolean };
  const [siteStats, setSiteStats] = useState<Record<string, StatField>>({
    verifiedProfessionals: { auto: "0",   custom: "", useCustom: false, pushing: false },
    completedServices:     { auto: "0",   custom: "", useCustom: false, pushing: false },
    averageRating:         { auto: "0.0", custom: "", useCustom: false, pushing: false },
    customerSupport:       { auto: "24/7",custom: "", useCustom: false, pushing: false },
  });
  const [statsLoading, setStatsLoading] = useState(false);

  // ── Custom Services state ──
  type CustomService = { id: string; name: string; category: string; icon: string; description: string; active: boolean };
  const [customServices, setCustomServices] = useState<CustomService[]>([]);
  const [newService, setNewService] = useState({ name: "", category: "plumbing", icon: "🔧", description: "" });
  const [savingService, setSavingService] = useState(false);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(""), 3500); };

  useEffect(() => {
    if (!loading) {
      if (!isAuthenticated) { router.push("/login/admin"); return; }
      if (user?.role !== "admin") { router.push("/"); return; }
    }
  }, [loading, isAuthenticated, user]);

  // Real-time users
  useEffect(() => {
    if (user?.role !== "admin") return;
    const unsub = onSnapshot(
      query(collection(db, "users")),
      snap => {
        const sorted = snap.docs.map(d => ({ uid: d.id, ...d.data() } as UserDoc))
          .sort((a, b) => ((b.createdAt as { seconds: number } | null)?.seconds ?? 0) - ((a.createdAt as { seconds: number } | null)?.seconds ?? 0));
        setAllUsers(sorted);
        setFetching(false);
      }
    );
    return () => unsub();
  }, [user?.role]);

  // Real-time bookings
  useEffect(() => {
    if (user?.role !== "admin") return;
    const unsub = onSnapshot(
      query(collection(db, "bookings")),
      snap => {
        const sorted = snap.docs.map(d => ({ id: d.id, ...d.data() } as Booking))
          .sort((a, b) => ((b.createdAt as { seconds: number } | null)?.seconds ?? 0) - ((a.createdAt as { seconds: number } | null)?.seconds ?? 0));
        setBookings(sorted);
      }
    );
    return () => unsub();
  }, [user?.role]);

  // Real-time feedback
  useEffect(() => {
    if (user?.role !== "admin") return;
    const unsub = onSnapshot(
      query(collection(db, "feedback")),
      snap => {
        const sorted = snap.docs.map(d => ({ id: d.id, ...d.data() } as FeedbackDoc))
          .sort((a, b) => ((b.createdAt as { seconds: number } | null)?.seconds ?? 0) - ((a.createdAt as { seconds: number } | null)?.seconds ?? 0));
        setFeedbacks(sorted);
      }
    );
    return () => unsub();
  }, [user?.role]);

  // Real-time contact messages
  useEffect(() => {
    if (user?.role !== "admin") return;
    const unsub = onSnapshot(
      query(collection(db, "contactMessages")),
      snap => {
        const sorted = snap.docs.map(d => ({ id: d.id, ...d.data() } as ContactMsg))
          .sort((a, b) => ((b.createdAt as { seconds: number } | null)?.seconds ?? 0) - ((a.createdAt as { seconds: number } | null)?.seconds ?? 0));
        setContactMsgs(sorted);
      }
    );
    return () => unsub();
  }, [user?.role]);

  const approveProvider = async (uid: string, approve: boolean) => {
    setActionLoading(uid);
    await updateDoc(doc(db, "users", uid), {
      isApproved: approve,
      isActive: approve,
      updatedAt: serverTimestamp(),
    });
    if (approve) {
      await updateDoc(doc(db, "pendingProviders", uid), { status: "approved" }).catch(() => {});
    }
    // Notify the provider
    await sendNotification(
      uid,
      approve ? "Application Approved! 🎊" : "Application Update",
      approve
        ? "Congratulations! Your provider account has been approved. You can now log in and start accepting bookings."
        : "We're sorry, your provider application was not approved at this time. Please contact support for more information.",
      approve ? "provider_approved" : "provider_rejected"
    );
    showToast(`Provider ${approve ? "approved" : "rejected"}`);
    setActionLoading("");
  };

  const deleteUser = async (uid: string) => {
    if (!confirm("Are you sure you want to deactivate this user?")) return;
    await updateDoc(doc(db, "users", uid), { isActive: false });
    showToast("User deactivated");
  };

  const markMsgRead = async (id: string, collectionName: string) => {
    await updateDoc(doc(db, collectionName, id), { isRead: true });
  };

  // ── Service Pricing state ────────────────────────────────────────────────
  const PRICING_CATEGORIES = [
    {
      key: "plumbing", label: "Plumbing", color: "blue",
      services: [
        "Emergency Plumbing Repair","Bathroom Renovation","Drain Cleaning & Unclogging",
        "Water Heater Installation","Pipe Repair & Replacement","Faucet & Fixture Installation"
      ],
      defaults: { "Emergency Plumbing Repair":1500,"Bathroom Renovation":8000,"Drain Cleaning & Unclogging":1200,"Water Heater Installation":4500,"Pipe Repair & Replacement":2000,"Faucet & Fixture Installation":950 }
    },
    {
      key: "electrical", label: "Electrical", color: "yellow",
      services: [
        "Electrical Panel Upgrade","Home Wiring Installation","Electrical Safety Inspection",
        "Light Fixture Installation","Socket & Switch Repair","Inverter & UPS Setup"
      ],
      defaults: { "Electrical Panel Upgrade":6000,"Home Wiring Installation":8000,"Electrical Safety Inspection":1200,"Light Fixture Installation":800,"Socket & Switch Repair":600,"Inverter & UPS Setup":2500 }
    },
    {
      key: "painting", label: "Painting", color: "green",
      services: [
        "Interior Wall Painting","Exterior House Painting","Ceiling Painting",
        "Texture & Design Painting","Wood Polish & Varnish","Waterproofing Service"
      ],
      defaults: { "Interior Wall Painting":3000,"Exterior House Painting":8000,"Ceiling Painting":2000,"Texture & Design Painting":5000,"Wood Polish & Varnish":2500,"Waterproofing Service":4000 }
    },
    {
      key: "beautician", label: "Beautician", color: "pink",
      services: [
        "Bridal Makeup","Hair Styling","Facial & Skin Care",
        "Manicure & Pedicure","Party Makeup","Threading & Waxing"
      ],
      defaults: { "Bridal Makeup":5000,"Hair Styling":1200,"Facial & Skin Care":1500,"Manicure & Pedicure":800,"Party Makeup":2000,"Threading & Waxing":500 }
    },
  ];

  type PricingMap = Record<string, Record<string, number>>; // category -> service -> price
  const [pricingData,    setPricingData]    = useState<PricingMap>({});
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingSaving,  setPricingSaving]  = useState("");
  const [pricingLoaded,  setPricingLoaded]  = useState(false);

  const loadAllPricing = useCallback(async () => {
    setPricingLoading(true);
    const result: PricingMap = {};
    await Promise.all(PRICING_CATEGORIES.map(async cat => {
      try {
        const snap = await getDoc(doc(db, "settings", `pricing_${cat.key}`));
        result[cat.key] = snap.exists() ? { ...cat.defaults, ...snap.data().prices } : { ...cat.defaults };
      } catch {
        result[cat.key] = { ...cat.defaults };
      }
    }));
    setPricingData(result);
    setPricingLoading(false);
    setPricingLoaded(true);
  }, []);

  useEffect(() => {
    if (tab === "pricing" && !pricingLoaded) loadAllPricing();
    if (tab === "services") {
      getDocs(collection(db, "customServices")).then(snap => {
        setCustomServices(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
      }).catch(() => {});
    }
  }, [tab, pricingLoaded]);

  const savePricing = async (categoryKey: string) => {
    setPricingSaving(categoryKey);
    try {
      await setDoc(doc(db, "settings", `pricing_${categoryKey}`), {
        prices: pricingData[categoryKey],
        updatedAt: serverTimestamp(),
      }, { merge: true });
      showToast(`✅ ${categoryKey} pricing saved and live on site!`);
    } catch {
      showToast("❌ Failed to save pricing.");
    } finally {
      setPricingSaving("");
    }
  };

  const updatePrice = (category: string, service: string, value: string) => {
    const num = parseInt(value.replace(/[^0-9]/g, "")) || 0;
    setPricingData(prev => ({
      ...prev,
      [category]: { ...prev[category], [service]: num }
    }));
  };

  // ── Auto-compute stats from live data ─────────────────────────────────
  const computeAutoStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      // Count approved providers
      const providerCount = allUsers.filter(u => u.role === "provider" && u.isApproved).length;
      // Count completed bookings
      const completedCount = bookings.filter(b => b.status === "completed").length;
      // Average rating from feedbacks that have a rating
      const ratedFeedbacks = feedbacks.filter(f => f.rating && f.rating > 0);
      const avgRating = ratedFeedbacks.length > 0
        ? (ratedFeedbacks.reduce((sum, f) => sum + (f.rating || 0), 0) / ratedFeedbacks.length).toFixed(1)
        : "0.0";

      // Load current pushed values from Firestore siteStats doc
      const snap = await getDoc(doc(db, "settings", "siteStats"));
      const pushed = snap.exists() ? snap.data() : {};

      // Load existing overrides using new _override key format
      setSiteStats({
        verifiedProfessionals: {
          auto: String(providerCount),
          custom: pushed.verifiedProfessionals_override || "",
          useCustom: !!pushed.verifiedProfessionals_override,
          pushing: false,
        },
        completedServices: {
          auto: String(completedCount),
          custom: pushed.completedServices_override || "",
          useCustom: !!pushed.completedServices_override,
          pushing: false,
        },
        averageRating: {
          auto: avgRating,
          custom: pushed.averageRating_override || "",
          useCustom: !!pushed.averageRating_override,
          pushing: false,
        },
        customerSupport: {
          auto: "24/7",
          custom: pushed.customerSupport_override || "",
          useCustom: !!pushed.customerSupport_override,
          pushing: false,
        },
      });
    } catch (err) {
      console.error("computeAutoStats error:", err);
    } finally {
      setStatsLoading(false);
    }
  }, [allUsers, bookings, feedbacks]);

  // Recompute whenever live data changes
  useEffect(() => {
    if (allUsers.length > 0 || bookings.length > 0 || feedbacks.length > 0) {
      computeAutoStats();
    }
  }, [allUsers, bookings, feedbacks]);

  // Push a stat override to homepage, or clear override to restore live count
  const pushStat = async (key: string, useCustom: boolean) => {
    setSiteStats(prev => ({ ...prev, [key]: { ...prev[key], pushing: true } }));
    try {
      if (useCustom && siteStats[key].custom.trim()) {
        // Save override — homepage will show this custom value instead of live count
        await setDoc(doc(db, "settings", "siteStats"), {
          [`${key}_override`]: siteStats[key].custom.trim(),
          updatedAt: serverTimestamp(),
        }, { merge: true });
        setSiteStats(prev => ({ ...prev, [key]: { ...prev[key], useCustom: true, pushing: false } }));
        showToast(`✅ Homepage now shows "${siteStats[key].custom}" for ${STAT_META[key]?.label}`);
      } else {
        // Remove override — homepage goes back to live Firestore count
        await setDoc(doc(db, "settings", "siteStats"), {
          [`${key}_override`]: null,
          updatedAt: serverTimestamp(),
        }, { merge: true });
        setSiteStats(prev => ({ ...prev, [key]: { ...prev[key], useCustom: false, custom: "", pushing: false } }));
        showToast(`✅ Override removed — showing live count for ${STAT_META[key]?.label}`);
      }
    } catch {
      showToast("❌ Failed to update stat.");
      setSiteStats(prev => ({ ...prev, [key]: { ...prev[key], pushing: false } }));
    }
  };

  const STAT_META: Record<string, { label: string; desc: string; suffix: string }> = {
    verifiedProfessionals: { label: "Verified Experts",    desc: "Approved providers on the platform",       suffix: "" },
    completedServices:     { label: "Jobs Completed",      desc: "Total completed bookings",                 suffix: "" },
    averageRating:         { label: "Average Rating",      desc: "Avg star rating from all feedback",        suffix: "★" },
    customerSupport:       { label: "Customer Support",    desc: "Support availability shown on homepage",   suffix: "" },
  };

  const providers = allUsers.filter(u => u.role === "provider");
  const customers = allUsers.filter(u => u.role === "customer");
  const pendingProviders = providers.filter(p => !p.isApproved);
  const approvedProviders = providers.filter(p => p.isApproved);
  const unreadMsgs = contactMsgs.filter(m => !m.isRead).length + feedbacks.filter(f => !f.isRead).length;

  const stats = [
    { label: "Total Users", value: allUsers.length, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Customers", value: customers.length, icon: User, color: "text-green-600", bg: "bg-green-50" },
    { label: "Providers", value: approvedProviders.length, icon: Briefcase, color: "text-purple-600", bg: "bg-purple-50" },
    { label: "Pending Approval", value: pendingProviders.length, icon: AlertCircle, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Total Bookings", value: bookings.length, icon: BookOpen, color: "text-indigo-600", bg: "bg-indigo-50" },
    { label: "Completed", value: bookings.filter(b => b.status === "completed").length, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50" },
  ];

  if (loading || fetching) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
    </div>
  );

  const navItems: [Tab, string, typeof Users][] = [
    ["overview", "Overview", BarChart2],
    ["users", "All Users", Users],
    ["providers", "Providers", ShieldCheck],
    ["bookings", "Bookings", BookOpen],
    ["feedback", "Feedback", Star],
    ["messages", "Messages", MessageSquare],
    ["stats", "Site Stats", TrendingUp],
    ["pricing", "Service Pricing", DollarSign],
    ["services", "Manage Services", Settings],
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-100 transform transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:relative md:translate-x-0 flex flex-col`}>
        <div className="p-5 border-b border-gray-100">
          <Link href="/" className="flex items-center gap-1">
            <Image src="/Images/logo.png" alt="Logo" width={38} height={38} className="object-contain" />
            <span className="text-lg font-black text-gray-900">Home<span className="text-blue-600">Fix.</span></span>
          </Link>
          <p className="text-xs text-gray-400 mt-2 font-semibold uppercase tracking-wide">Admin Dashboard</p>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map(([key, label, Icon]) => (
            <button key={key} onClick={() => { setTab(key); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all text-left ${tab === key ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}>
              <Icon className="w-4 h-4 shrink-0" />
              {label}
              {key === "providers" && pendingProviders.length > 0 && (
                <span className={`ml-auto w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold ${tab === key ? "bg-white text-blue-600" : "bg-red-500 text-white"}`}>
                  {pendingProviders.length}
                </span>
              )}
              {key === "messages" && unreadMsgs > 0 && (
                <span className={`ml-auto w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold ${tab === key ? "bg-white text-blue-600" : "bg-red-500 text-white"}`}>
                  {unreadMsgs}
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
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        <header className="bg-white border-b border-gray-100 h-14 flex items-center px-4 gap-4 sticky top-0 z-30">
          <button className="md:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="font-black text-gray-900 text-lg capitalize">{tab}</h1>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-xs text-gray-400 hidden sm:block">{user?.email}</span>
            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xs">A</div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 overflow-y-auto">
          {toast && (
            <div className="fixed top-4 right-4 bg-green-600 text-white px-5 py-3 rounded-2xl shadow-lg z-50 text-sm font-medium">
              ✓ {toast}
            </div>
          )}

          {/* User detail modal */}
          {selectedUser && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-black text-gray-900 text-lg">User Profile</h3>
                  <button onClick={() => setSelectedUser(null)} className="p-1.5 rounded-xl hover:bg-gray-100">
                    <X className="w-5 h-5 text-gray-400" />
                  </button>
                </div>
                <div className="flex items-center gap-4 mb-5 pb-5 border-b border-gray-100">
                  <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-black text-xl">
                    {(selectedUser.fullName || "U")[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="font-black text-gray-900">{selectedUser.fullName || "—"}</p>
                    <p className="text-sm text-gray-500">{selectedUser.email}</p>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${selectedUser.role === "provider" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                      {selectedUser.role}
                    </span>
                  </div>
                </div>
                <div className="space-y-3 text-sm">
                  {selectedUser.phone && <div className="flex gap-2"><span className="text-gray-400">Phone:</span><span className="font-medium">{selectedUser.phone}</span></div>}
                  {selectedUser.category && <div className="flex gap-2"><span className="text-gray-400">Category:</span><span className="font-medium capitalize">{selectedUser.category}</span></div>}
                  {selectedUser.experience != null && <div className="flex gap-2"><span className="text-gray-400">Experience:</span><span className="font-medium">{selectedUser.experience} years</span></div>}
                  {selectedUser.workDescription && <div className="bg-gray-50 rounded-xl p-3"><p className="text-xs text-gray-400 mb-1">Work Description</p><p>{selectedUser.workDescription}</p></div>}
                  {selectedUser.role === "provider" && <div className="flex gap-2"><span className="text-gray-400">Status:</span><span className={`font-bold ${selectedUser.isApproved ? "text-green-600" : "text-amber-600"}`}>{selectedUser.isApproved ? "Approved" : "Pending"}</span></div>}
                </div>
              </div>
            </div>
          )}

          {/* OVERVIEW */}
          {tab === "overview" && (
            <div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
                {stats.map(s => (
                  <div key={s.label} className={`${s.bg} rounded-2xl p-5`}>
                    <s.icon className={`w-5 h-5 ${s.color} mb-2`} />
                    <p className={`text-3xl font-black ${s.color}`}>{s.value}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>
              {pendingProviders.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-6 flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div className="flex-1">
                    <p className="font-bold text-amber-800 text-sm">{pendingProviders.length} provider(s) awaiting approval</p>
                    <p className="text-amber-600 text-xs">Review and approve service providers to activate their accounts.</p>
                  </div>
                  <button onClick={() => setTab("providers")}
                    className="px-3 py-1.5 bg-amber-600 text-white text-xs font-bold rounded-xl hover:bg-amber-700 transition-colors">
                    Review
                  </button>
                </div>
              )}
              <h2 className="font-black text-gray-900 text-lg mb-4">Recent Bookings</h2>
              <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 text-left">
                        <th className="px-5 py-3 font-bold text-gray-500 text-xs uppercase">Service</th>
                        <th className="px-5 py-3 font-bold text-gray-500 text-xs uppercase">Customer</th>
                        <th className="px-5 py-3 font-bold text-gray-500 text-xs uppercase">Date</th>
                        <th className="px-5 py-3 font-bold text-gray-500 text-xs uppercase">Status</th>
                        <th className="px-5 py-3 font-bold text-gray-500 text-xs uppercase">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {bookings.slice(0, 8).map(b => (
                        <tr key={b.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-5 py-3 font-medium text-gray-900">{b.serviceName || "—"}</td>
                          <td className="px-5 py-3 text-gray-500">{b.customerName || "—"}</td>
                          <td className="px-5 py-3 text-gray-500">{b.scheduledDate || "—"}</td>
                          <td className="px-5 py-3">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_COLORS[b.status || "pending"]}`}>
                              {b.status || "pending"}
                            </span>
                          </td>
                          <td className="px-5 py-3 font-medium">{b.totalAmount ? `Rs. ${b.totalAmount.toLocaleString()}` : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ALL USERS */}
          {tab === "users" && (
            <div>
              <div className="flex gap-2 mb-5">
                {(["all", "customer", "provider"] as const).map(f => (
                  <button key={f} onClick={() => setUserFilter(f)}
                    className={`px-4 py-2 rounded-full text-xs font-bold border transition-all capitalize ${userFilter === f ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-200"}`}>
                    {f} ({f === "all" ? allUsers.length : allUsers.filter(u => u.role === f).length})
                  </button>
                ))}
              </div>
              <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">User</th>
                      <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Role</th>
                      <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Category</th>
                      <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {allUsers.filter(u => userFilter === "all" || u.role === userFilter).map(u => (
                      <tr key={u.uid} className="hover:bg-gray-50">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-blue-100 rounded-xl flex items-center justify-center text-blue-700 font-bold text-sm">
                              {(u.fullName || "U")[0].toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">{u.fullName || "—"}</p>
                              <p className="text-xs text-gray-400">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${u.role === "provider" ? "bg-purple-100 text-purple-700" : u.role === "admin" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"}`}>
                            {u.role || "—"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-gray-500 capitalize">{u.category || "—"}</td>
                        <td className="px-5 py-3">
                          <button onClick={() => setSelectedUser(u)}
                            className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
                            <Eye className="w-3.5 h-3.5" /> View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PROVIDERS */}
          {tab === "providers" && (
            <div>
              <div className="flex gap-2 mb-5">
                {(["all", "pending", "approved"] as const).map(f => (
                  <button key={f} onClick={() => setProviderFilter(f)}
                    className={`px-4 py-2 rounded-full text-xs font-bold border transition-all capitalize ${providerFilter === f ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-200"}`}>
                    {f} ({f === "all" ? providers.length : f === "pending" ? pendingProviders.length : approvedProviders.length})
                  </button>
                ))}
              </div>
              <div className="space-y-4">
                {providers.filter(p => providerFilter === "all" || (providerFilter === "pending" ? !p.isApproved : p.isApproved)).map(p => (
                  <div key={p.uid} className="bg-white rounded-3xl border border-gray-100 p-5">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-700 font-black text-xl shrink-0">
                        {(p.fullName || "P")[0].toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <h3 className="font-black text-gray-900">{p.fullName || "—"}</h3>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${p.isApproved ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
                            {p.isApproved ? "Approved" : "Pending"}
                          </span>
                        </div>
                        <p className="text-sm text-gray-500">{p.email}</p>
                        {p.phone && <p className="text-xs text-gray-400">{p.phone}</p>}
                        {p.category && <p className="text-xs text-blue-600 font-semibold capitalize mt-1">{p.category} · {p.experience || 0} yrs exp</p>}
                        {p.workDescription && (
                          <p className="text-xs text-gray-500 mt-2 bg-gray-50 rounded-xl p-2 line-clamp-2">{p.workDescription}</p>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 shrink-0">
                        <button onClick={() => setSelectedUser(p)}
                          className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        {!p.isApproved ? (
                          <button onClick={() => approveProvider(p.uid, true)} disabled={actionLoading === p.uid}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white rounded-xl text-xs font-bold hover:bg-green-700 transition-colors disabled:opacity-60">
                            {actionLoading === p.uid ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                            Approve
                          </button>
                        ) : (
                          <button onClick={() => approveProvider(p.uid, false)} disabled={actionLoading === p.uid}
                            className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 rounded-xl text-xs font-bold hover:bg-red-50 transition-colors disabled:opacity-60">
                            {actionLoading === p.uid ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                            Revoke
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {providers.length === 0 && (
                  <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-gray-200">
                    <Briefcase className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                    <p className="font-bold text-gray-400">No providers yet</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BOOKINGS */}
          {tab === "bookings" && (
            <div>
              <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
                {["all", "pending", "confirmed", "completed", "cancelled"].map(f => (
                  <button key={f} onClick={() => setBookingFilter(f)}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition-all capitalize ${bookingFilter === f ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-200"}`}>
                    {f} ({f === "all" ? bookings.length : bookings.filter(b => b.status === f).length})
                  </button>
                ))}
              </div>
              <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Service</th>
                        <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Customer</th>
                        <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Provider</th>
                        <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Date</th>
                        <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Status</th>
                        <th className="px-5 py-3 text-left font-bold text-gray-500 text-xs uppercase">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {(bookingFilter === "all" ? bookings : bookings.filter(b => b.status === bookingFilter)).map(b => (
                        <tr key={b.id} className="hover:bg-gray-50">
                          <td className="px-5 py-3 font-medium text-gray-900">{b.serviceName || "—"}</td>
                          <td className="px-5 py-3 text-gray-500">{b.customerName || "—"}</td>
                          <td className="px-5 py-3 text-gray-500">{b.providerName || "Unassigned"}</td>
                          <td className="px-5 py-3 text-gray-500">{b.scheduledDate || "—"}</td>
                          <td className="px-5 py-3">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_COLORS[b.status || "pending"]}`}>
                              {b.status || "pending"}
                            </span>
                          </td>
                          <td className="px-5 py-3 font-medium">{b.totalAmount ? `Rs. ${b.totalAmount.toLocaleString()}` : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* FEEDBACK */}
          {tab === "feedback" && (
            <div className="space-y-4">
              <h2 className="font-black text-gray-900 text-lg mb-4">All Feedback ({feedbacks.length})</h2>
              {feedbacks.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-gray-200">
                  <Star className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                  <p className="font-bold text-gray-400">No feedback yet</p>
                </div>
              ) : feedbacks.map(f => (
                <div key={f.id} className={`bg-white rounded-3xl border p-5 ${!f.isRead ? "border-blue-200 bg-blue-50/30" : "border-gray-100"}`}>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-bold text-gray-900">{f.userName || "Anonymous"}</p>
                      <p className="text-xs text-gray-400">{f.userEmail || ""}</p>
                      {f.serviceName && <p className="text-xs text-blue-600">{f.serviceName}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {f.rating && (
                        <div className="flex">
                          {Array.from({ length: f.rating }).map((_, i) => (
                            <span key={i} className="text-yellow-400 text-sm">★</span>
                          ))}
                        </div>
                      )}
                      {!f.isRead && (
                        <button onClick={() => markMsgRead(f.id, "feedback")}
                          className="text-xs font-semibold text-blue-600 hover:underline">Mark read</button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 bg-white rounded-xl p-3 border border-gray-100">{f.message}</p>
                </div>
              ))}
            </div>
          )}

          {/* MESSAGES */}
          {tab === "messages" && (
            <div className="space-y-4">
              <h2 className="font-black text-gray-900 text-lg mb-4">Help Center Contact Messages ({contactMsgs.length})</h2>
              {contactMsgs.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-gray-200">
                  <MessageSquare className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                  <p className="font-bold text-gray-400">No messages yet</p>
                </div>
              ) : contactMsgs.map(m => (
                <div key={m.id} className={`bg-white rounded-3xl border p-5 ${!m.isRead ? "border-blue-200 bg-blue-50/30" : "border-gray-100"}`}>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-bold text-gray-900">{m.name || "—"}</p>
                      <p className="text-xs text-gray-400">{m.email}</p>
                      {m.subject && <p className="text-sm text-blue-600 font-semibold mt-0.5">{m.subject}</p>}
                    </div>
                    {!m.isRead && (
                      <button onClick={() => markMsgRead(m.id, "contactMessages")}
                        className="text-xs font-semibold text-blue-600 hover:underline">Mark read</button>
                    )}
                  </div>
                  <p className="text-sm text-gray-700 bg-gray-50 rounded-xl p-3">{m.message}</p>
                </div>
              ))}
            </div>
          )}
          {/* PRICING TAB */}
          {tab === "pricing" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="font-black text-gray-900 text-lg">Service Pricing Manager</h2>
                  <p className="text-sm text-gray-400 mt-0.5">Set base prices for all service categories. Changes go live on service pages instantly.</p>
                </div>
                <button onClick={loadAllPricing} disabled={pricingLoading}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl text-sm font-semibold text-gray-700 transition">
                  <RefreshCw className={`w-4 h-4 ${pricingLoading ? "animate-spin" : ""}`} />
                  Reload
                </button>
              </div>

              {pricingLoading ? (
                <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>
              ) : (
                <div className="space-y-8">
                  {PRICING_CATEGORIES.map(cat => {
                    const colorMap: Record<string,string> = {
                      blue: "bg-blue-600 hover:bg-blue-700",
                      yellow: "bg-yellow-500 hover:bg-yellow-600",
                      green: "bg-green-600 hover:bg-green-700",
                      pink: "bg-pink-600 hover:bg-pink-700",
                    };
                    const badgeMap: Record<string,string> = {
                      blue: "bg-blue-100 text-blue-700",
                      yellow: "bg-yellow-100 text-yellow-700",
                      green: "bg-green-100 text-green-700",
                      pink: "bg-pink-100 text-pink-700",
                    };
                    return (
                      <div key={cat.key} className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-5">
                          <div className="flex items-center gap-3">
                            <span className={`text-xs font-bold px-3 py-1 rounded-full ${badgeMap[cat.color]}`}>
                              {cat.label}
                            </span>
                            <span className="text-sm text-gray-400">{cat.services.length} services</span>
                          </div>
                          <button
                            onClick={() => savePricing(cat.key)}
                            disabled={pricingSaving === cat.key}
                            className={`flex items-center gap-2 px-4 py-2 ${colorMap[cat.color]} disabled:opacity-50 text-white font-bold text-sm rounded-xl transition`}
                          >
                            {pricingSaving === cat.key
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <Save className="w-4 h-4" />}
                            Save & Go Live
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {cat.services.map(svc => (
                            <div key={svc} className="flex items-center justify-between gap-3 bg-gray-50 rounded-2xl px-4 py-3">
                              <span className="text-sm font-medium text-gray-700 flex-1 min-w-0 truncate">{svc}</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-xs text-gray-400 font-semibold">Rs.</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={pricingData[cat.key]?.[svc] || ""}
                                  onChange={e => updatePrice(cat.key, svc, e.target.value)}
                                  className="w-24 border border-gray-200 rounded-xl px-2 py-1.5 text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-blue-300 text-right"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-6 bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm text-gray-500">
                <p className="font-semibold text-gray-700 mb-1">How pricing works</p>
                <p>• These are the <span className="font-semibold">base/platform prices</span> shown on service pages.</p>
                <p>• Individual providers can also set their own prices from their dashboard — those override these base prices for their bookings.</p>
                <p>• Click <span className="font-semibold">Save & Go Live</span> to update prices on the website instantly.</p>
              </div>
            </div>
          )}

          {/* SITE STATS TAB */}
          {tab === "stats" && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h2 className="font-black text-gray-900 text-lg">Homepage Stats</h2>
                  <p className="text-sm text-gray-400 mt-0.5">
                    Real numbers shown by default. Set a custom override for any stat to show a different value (e.g. "500+" for social proof).
                  </p>
                </div>
                <button onClick={computeAutoStats} disabled={statsLoading}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl text-sm font-semibold text-gray-700 transition">
                  <RefreshCw className={`w-4 h-4 ${statsLoading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              <div className="flex gap-4 mb-6 text-xs">
                <span className="flex items-center gap-1.5 text-blue-600 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Live (auto)
                </span>
                <span className="flex items-center gap-1.5 text-amber-600 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Custom override
                </span>
              </div>

              <div className="space-y-4">
                {Object.entries(siteStats).map(([key, stat]) => {
                  const meta = STAT_META[key];
                  const hasOverride = stat.useCustom && stat.custom.trim() !== "";
                  return (
                    <div key={key} className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <p className="font-black text-gray-900">{meta?.label}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{meta?.desc}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-gray-400 mb-0.5">Showing on site now</p>
                          <div className="flex items-center gap-2">
                            <span className={`text-xl font-black ${hasOverride ? "text-amber-600" : "text-blue-600"}`}>
                              {hasOverride ? stat.custom : stat.auto + (meta?.suffix || "")}
                            </span>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${hasOverride ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}>
                              {hasOverride ? "Override" : "Live"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
                          <p className="text-xs font-semibold text-blue-500 mb-2 flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" /> Real Data (Live)
                          </p>
                          <p className="text-3xl font-black text-blue-700">{stat.auto}{meta?.suffix}</p>
                          <p className="text-xs text-blue-400 mt-1">From Firestore right now</p>
                          {hasOverride && (
                            <button
                              onClick={() => {
                                setSiteStats(prev => ({ ...prev, [key]: { ...prev[key], useCustom: false, custom: "" } }));
                                pushStat(key, false);
                              }}
                              className="mt-2 text-xs text-blue-600 hover:underline font-semibold"
                            >
                              ← Use live (remove override)
                            </button>
                          )}
                        </div>

                        <div className={`border rounded-2xl p-4 ${hasOverride ? "bg-amber-50 border-amber-200" : "bg-gray-50 border-gray-200"}`}>
                          <p className={`text-xs font-semibold mb-2 flex items-center gap-1 ${hasOverride ? "text-amber-600" : "text-gray-400"}`}>
                            <Edit3 className="w-3 h-3" /> Custom Override
                          </p>
                          <input
                            type="text"
                            value={stat.custom}
                            onChange={e => setSiteStats(prev => ({ ...prev, [key]: { ...prev[key], custom: e.target.value } }))}
                            placeholder={`e.g. ${stat.auto}+`}
                            className={`w-full bg-white border rounded-xl px-3 py-2 text-xl font-black outline-none focus:ring-2 mb-2 ${hasOverride ? "border-amber-300 text-amber-700 focus:ring-amber-300" : "border-gray-200 text-gray-700 focus:ring-gray-300"}`}
                          />
                          <button
                            onClick={() => pushStat(key, true)}
                            disabled={stat.pushing || !stat.custom.trim()}
                            className="w-full flex items-center justify-center gap-1.5 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition"
                          >
                            {stat.pushing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                            Set Override on Homepage
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 bg-blue-50 border border-blue-100 rounded-2xl p-4 text-sm text-blue-700">
                <p className="font-semibold mb-1">💡 How this works</p>
                <p>• By default the homepage shows <b>real live numbers</b> from Firestore (providers, bookings, ratings).</p>
                <p>• Use <b>Custom Override</b> to show a different value — e.g. "500+" for social proof when the platform is new.</p>
                <p>• Click <b>"Use live (remove override)"</b> to go back to real numbers for any stat.</p>
              </div>
            </div>
          )}

          {/* MANAGE SERVICES TAB */}
          {tab === "services" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-black text-gray-900">Manage Services</h2>
                <p className="text-sm text-gray-500 mt-1">Add custom service categories that appear across the platform alongside the default ones.</p>
              </div>

              {/* Add new service form */}
              <div className="bg-white rounded-3xl border border-gray-100 p-6">
                <h3 className="font-black text-gray-900 mb-4 flex items-center gap-2">
                  <span className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center text-white text-sm">+</span>
                  Add New Service
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Service Name *</label>
                    <input
                      type="text"
                      value={newService.name}
                      onChange={e => setNewService(s => ({ ...s, name: e.target.value }))}
                      placeholder="e.g. Carpentry, Gardening"
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Category Slug *</label>
                    <input
                      type="text"
                      value={newService.category}
                      onChange={e => setNewService(s => ({ ...s, category: e.target.value.toLowerCase().replace(/\s+/g, "-") }))}
                      placeholder="e.g. carpentry"
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Icon (emoji)</label>
                    <input
                      type="text"
                      value={newService.icon}
                      onChange={e => setNewService(s => ({ ...s, icon: e.target.value }))}
                      placeholder="e.g. 🪚"
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Description</label>
                    <input
                      type="text"
                      value={newService.description}
                      onChange={e => setNewService(s => ({ ...s, description: e.target.value }))}
                      placeholder="e.g. Custom woodwork & furniture"
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>
                </div>
                <button
                  disabled={savingService || !newService.name || !newService.category}
                  onClick={async () => {
                    if (!newService.name || !newService.category) return;
                    setSavingService(true);
                    try {
                      const { addDoc, collection: col } = await import("firebase/firestore");
                      await addDoc(col(db, "customServices"), {
                        ...newService,
                        active: true,
                        createdAt: serverTimestamp(),
                      });
                      setNewService({ name: "", category: "", icon: "🔧", description: "" });
                      // Reload
                      const snap = await import("firebase/firestore").then(m => m.getDocs(m.collection(db, "customServices")));
                      setCustomServices(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
                      showToast("Service added!");
                    } finally {
                      setSavingService(false);
                    }
                  }}
                  className="mt-4 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors flex items-center gap-2"
                >
                  {savingService ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>+</span>}
                  Add Service
                </button>
              </div>

              {/* Existing custom services */}
              <div className="bg-white rounded-3xl border border-gray-100 p-6">
                <h3 className="font-black text-gray-900 mb-4">Custom Services ({customServices.length})</h3>
                {customServices.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <p className="text-sm">No custom services added yet.</p>
                    <p className="text-xs mt-1">Default services (Plumbing, Electrical, Painting, Beautician) are always active.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {customServices.map(svc => (
                      <div key={svc.id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-2xl">
                        <span className="text-2xl">{svc.icon}</span>
                        <div className="flex-1">
                          <p className="font-bold text-gray-900">{svc.name}</p>
                          <p className="text-xs text-gray-500">{svc.category} · {svc.description}</p>
                        </div>
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${svc.active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                          {svc.active ? "Active" : "Inactive"}
                        </span>
                        <button
                          onClick={async () => {
                            const { updateDoc: upd, doc: d } = await import("firebase/firestore");
                            await upd(d(db, "customServices", svc.id), { active: !svc.active });
                            setCustomServices(prev => prev.map(s => s.id === svc.id ? { ...s, active: !s.active } : s));
                          }}
                          className="text-xs px-3 py-1.5 border border-gray-200 rounded-xl hover:bg-white transition-colors text-gray-600 font-semibold"
                        >
                          {svc.active ? "Disable" : "Enable"}
                        </button>
                        <button
                          onClick={async () => {
                            if (!confirm(`Delete "${svc.name}"?`)) return;
                            const { deleteDoc, doc: d } = await import("firebase/firestore");
                            await deleteDoc(d(db, "customServices", svc.id));
                            setCustomServices(prev => prev.filter(s => s.id !== svc.id));
                            showToast("Service deleted");
                          }}
                          className="text-xs px-3 py-1.5 bg-red-50 border border-red-100 rounded-xl hover:bg-red-100 transition-colors text-red-600 font-semibold"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Default services info */}
              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-sm text-blue-700">
                <p className="font-semibold mb-2">📋 Default Services (always active)</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {[["🔧","Plumbing"],["⚡","Electrical"],["🎨","Painting"],["💄","Beautician"]].map(([icon, name]) => (
                    <div key={name} className="bg-white rounded-xl px-3 py-2 text-center">
                      <span className="text-lg">{icon}</span>
                      <p className="text-xs font-semibold text-gray-700 mt-0.5">{name}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
