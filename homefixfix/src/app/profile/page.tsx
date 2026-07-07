"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import SharedNavbar from "@/components/SharedNavbar";
import { doc, getDoc, updateDoc, serverTimestamp, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Camera, Edit2, Save, X, Loader2, CheckCircle, User, Phone,
  MapPin, Briefcase, Star, Calendar, Award, ChevronRight, AlertCircle
} from "lucide-react";

type Profile = {
  fullName?: string; email?: string; phone?: string; address?: string;
  bio?: string; category?: string; role?: string; profileImage?: string;
  isVerified?: boolean; isApproved?: boolean; isActive?: boolean; rating?: number; reviewCount?: number;
  completedJobs?: number; hourlyRate?: number; experience?: number;
  skills?: string[]; createdAt?: string;
};

type LiveStats = {
  completedJobs: number;
  avgRating: number;
  totalReviews: number;
};

export default function ProfilePage() {
  const { user, isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<Profile>({});
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Profile>({});
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [toast, setToast] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);
  const [skillInput, setSkillInput] = useState("");
  const [liveStats, setLiveStats] = useState<LiveStats>({ completedJobs: 0, avgRating: 0, totalReviews: 0 });
  const [statsLoading, setStatsLoading] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) router.push("/login?redirect=/profile");
  }, [loading, isAuthenticated]);

  const fetchProfile = () => {
    if (!user?.uid) return;
    getDoc(doc(db, "users", user.uid))
      .then(snap => {
        const p = snap.exists() ? snap.data() : {};
        setProfile(p);
        setForm(p);
      })
      .catch(() => {
        const fallback = { fullName: user?.name, email: user?.email, role: user?.role || "customer" };
        setProfile(fallback);
        setForm(fallback);
      })
      .finally(() => setFetching(false));
  };

  const fetchLiveStats = async () => {
    if (!user?.uid) return;
    setStatsLoading(true);
    try {
      const isProvider = (profile.role || user?.role) === "provider";
      if (!isProvider) { setStatsLoading(false); return; }

      const bookingsSnap = await getDocs(
        query(collection(db, "bookings"),
          where("providerId", "==", user.uid),
          where("status", "==", "completed"))
      );
      const completedJobs = bookingsSnap.size;

      const feedbackSnap = await getDocs(
        query(collection(db, "feedback"), where("providerId", "==", user.uid))
      );
      const ratings: number[] = [];
      feedbackSnap.forEach(d => {
        const r = d.data().rating;
        if (typeof r === "number" && r > 0) ratings.push(r);
      });
      const avgRating = ratings.length > 0
        ? parseFloat((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1))
        : 0;

      setLiveStats({ completedJobs, avgRating, totalReviews: ratings.length });

      await updateDoc(doc(db, "users", user.uid), {
        completedJobs,
        rating: avgRating,
        reviewCount: ratings.length,
      }).catch(() => {});
    } catch (err) {
      console.warn("fetchLiveStats error:", err);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchProfile();
    }
  }, [isAuthenticated, user?.uid]);

  useEffect(() => {
    if (!fetching && isAuthenticated && user?.uid) {
      fetchLiveStats();
    }
  }, [fetching, isAuthenticated, user?.uid]);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(""), 3500); };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateDoc(doc(db, "users", user!.uid), {
        fullName: form.fullName,
        phone: form.phone,
        address: form.address,
        bio: form.bio,
        hourlyRate: form.hourlyRate ? Number(form.hourlyRate) : null,
        experience: form.experience ? Number(form.experience) : null,
        skills: form.skills || [],
        updatedAt: serverTimestamp(),
      });
      setProfile({ ...profile, ...form });
      setEditing(false);
      showToast("Profile saved successfully!");
    } catch { showToast("Failed to save. Please try again."); }
    finally { setSaving(false); }
  };

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast("Image too large. Max 2MB."); return; }
    setPhotoLoading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      try {
        await updateDoc(doc(db, "users", user!.uid), { profileImage: base64 });
        setProfile(p => ({ ...p, profileImage: base64 }));
        setForm(p => ({ ...p, profileImage: base64 }));
        showToast("Photo updated!");
      } catch { showToast("Photo upload failed."); }
      finally { setPhotoLoading(false); }
    };
    reader.readAsDataURL(file);
  };

  const addSkill = () => {
    const s = skillInput.trim();
    if (!s || (form.skills || []).includes(s)) return;
    setForm(p => ({ ...p, skills: [...(p.skills || []), s] }));
    setSkillInput("");
  };
  const removeSkill = (i: number) => setForm(p => ({ ...p, skills: (p.skills || []).filter((_, idx) => idx !== i) }));

  const isProvider = (profile.role || user?.role) === "provider";
  const isAdmin    = (profile.role || user?.role) === "admin";

  if (loading || fetching) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <SharedNavbar />

      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-gray-900 text-white text-sm px-5 py-3 rounded-2xl shadow-xl">
          <CheckCircle className="w-4 h-4 text-green-400 shrink-0" /> {toast}
        </div>
      )}

      <div className="max-w-2xl mx-auto px-4 py-8">

        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
          <Link href="/" className="hover:text-blue-600 transition-colors">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-gray-700 font-medium">My Profile</span>
        </nav>

        {/* Profile header card */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden mb-5">
          <div className="h-32 bg-gradient-to-br from-blue-600 via-blue-500 to-indigo-600 relative">
            <div className="absolute inset-0 opacity-20" style={{backgroundImage:"radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)", backgroundSize:"30px 30px"}} />
          </div>

          <div className="px-6 pb-6">
            <div className="flex items-end justify-between -mt-12 mb-5">
              <div className="relative">
                <div className="w-24 h-24 rounded-2xl border-4 border-white shadow-lg overflow-hidden bg-gradient-to-br from-blue-100 to-blue-200">
                  {profile.profileImage ? (
                    <img src={profile.profileImage} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-blue-600 text-4xl font-black">
                      {(profile.fullName || user?.name || "?")[0].toUpperCase()}
                    </div>
                  )}
                </div>
                <button onClick={() => fileRef.current?.click()} disabled={photoLoading}
                  className="absolute -bottom-2 -right-2 w-8 h-8 bg-blue-600 hover:bg-blue-700 text-white rounded-full flex items-center justify-center shadow-md transition-colors disabled:opacity-60">
                  {photoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
              </div>

              <div className="flex gap-2 mt-12">
                {editing ? (
                  <>
                    <button onClick={() => { setEditing(false); setForm(profile); }}
                      className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 transition-colors">
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                    <button onClick={handleSave} disabled={saving}
                      className="flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60">
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      {saving ? "Saving…" : "Save Changes"}
                    </button>
                  </>
                ) : (
                  <button onClick={() => setEditing(true)}
                    className="flex items-center gap-1.5 px-5 py-2 bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold rounded-xl transition-colors">
                    <Edit2 className="w-3.5 h-3.5" /> Edit Profile
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-2xl font-black text-gray-900">{profile.fullName || user?.name || "—"}</h1>
              {/* ✅ FIXED: now checks isApproved instead of isVerified */}
              {isProvider && profile.isApproved && (
                <span className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-full font-semibold">
                  <CheckCircle className="w-3 h-3" /> Verified
                </span>
              )}
              {isProvider && !profile.isApproved && (
                <span className="inline-flex items-center gap-1 text-xs bg-yellow-50 text-yellow-700 border border-yellow-200 px-2.5 py-1 rounded-full font-semibold">
                  <AlertCircle className="w-3 h-3" /> Pending Verification
                </span>
              )}
              {isAdmin && (
                <span className="inline-flex items-center gap-1 text-xs bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 rounded-full font-semibold">
                  <Award className="w-3 h-3" /> Admin
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 mb-1">{profile.email || user?.email}</p>
            <div className="flex items-center gap-3 text-sm text-gray-400">
              <span className="capitalize font-medium text-blue-600">{profile.role || user?.role}</span>
              {profile.category && <span className="capitalize">• {profile.category}</span>}
            </div>

            {/* Provider live stats row */}
            {isProvider && (
              <div className="grid grid-cols-3 gap-3 mt-5 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl border border-blue-100">
                {[
                  { label: "Rating",    value: statsLoading ? "…" : liveStats.avgRating > 0 ? liveStats.avgRating.toFixed(1) : "—", icon: "⭐" },
                  { label: "Jobs Done", value: statsLoading ? "…" : liveStats.completedJobs, icon: "✅" },
                  { label: "Reviews",   value: statsLoading ? "…" : liveStats.totalReviews,  icon: "💬" },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="text-center">
                    <div className={`text-xl font-black text-blue-700 ${statsLoading ? "animate-pulse" : ""}`}>{icon} {value}</div>
                    <div className="text-xs text-blue-500 mt-0.5">{label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Edit form / info display */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 mb-5">
          <h2 className="text-lg font-bold text-gray-900 mb-5 flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600" /> Personal Information
          </h2>

          <div className="space-y-4">
            <Field label="Full Name" icon={<User className="w-3.5 h-3.5" />} editing={editing}>
              {editing
                ? <input value={form.fullName || ""} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} className={inputCls} placeholder="Your full name" />
                : <p className={viewCls}>{profile.fullName || "—"}</p>}
            </Field>

            <Field label="Phone Number" icon={<Phone className="w-3.5 h-3.5" />} editing={editing}>
              {editing
                ? <input value={form.phone || ""} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} className={inputCls} placeholder="+977 98XXXXXXXX" />
                : <p className={viewCls}>{profile.phone || "—"}</p>}
            </Field>

            <Field label="Address" icon={<MapPin className="w-3.5 h-3.5" />} editing={editing}>
              {editing
                ? <input value={form.address || ""} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} className={inputCls} placeholder="Kathmandu, Nepal" />
                : <p className={viewCls}>{profile.address || "—"}</p>}
            </Field>

            <Field label="Bio" icon={null} editing={editing}>
              {editing
                ? <textarea value={form.bio || ""} onChange={e => setForm(p => ({ ...p, bio: e.target.value }))} rows={3} className={inputCls + " resize-none"} placeholder="Tell us about yourself…" />
                : <p className={viewCls + " min-h-[56px]"}>{profile.bio || "—"}</p>}
            </Field>

            {isProvider && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Hourly Rate (Rs.)" icon={<Briefcase className="w-3.5 h-3.5" />} editing={editing}>
                    {editing
                      ? <input type="number" value={form.hourlyRate || ""} onChange={e => setForm(p => ({ ...p, hourlyRate: Number(e.target.value) }))} className={inputCls} placeholder="500" />
                      : <p className={viewCls}>{profile.hourlyRate ? `Rs. ${profile.hourlyRate}/hr` : "—"}</p>}
                  </Field>
                  <Field label="Experience (years)" icon={<Star className="w-3.5 h-3.5" />} editing={editing}>
                    {editing
                      ? <input type="number" value={form.experience || ""} onChange={e => setForm(p => ({ ...p, experience: Number(e.target.value) }))} className={inputCls} placeholder="5" />
                      : <p className={viewCls}>{profile.experience ? `${profile.experience} yrs` : "—"}</p>}
                  </Field>
                </div>

                {/* Live stats info boxes */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "Jobs Completed", value: statsLoading ? "…" : liveStats.completedJobs },
                    { label: "Average Rating",  value: statsLoading ? "…" : liveStats.avgRating > 0 ? `${liveStats.avgRating}★` : "No ratings yet" },
                    { label: "Total Reviews",   value: statsLoading ? "…" : liveStats.totalReviews },
                  ].map(({ label, value }) => (
                    <div key={label} className="bg-gray-50 rounded-2xl p-3 border border-gray-100">
                      <p className="text-gray-400 text-xs mb-1">{label}</p>
                      <p className={`font-black text-gray-900 text-lg ${statsLoading ? "animate-pulse text-gray-300" : ""}`}>{value}</p>
                    </div>
                  ))}
                </div>

                {/* Skills */}
                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-2">Skills</label>
                  {editing && (
                    <div className="flex gap-2 mb-3">
                      <input value={skillInput} onChange={e => setSkillInput(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addSkill())}
                        placeholder="Add a skill and press Enter" className={inputCls} />
                      <button onClick={addSkill} className="px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 whitespace-nowrap">Add</button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 min-h-[40px]">
                    {(editing ? form.skills : profile.skills || [])?.map((s, i) => (
                      <span key={i} className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-700 border border-blue-200 text-sm px-3 py-1.5 rounded-full font-medium">
                        {s}
                        {editing && <button onClick={() => removeSkill(i)} className="text-blue-400 hover:text-red-500 transition-colors"><X className="w-3 h-3" /></button>}
                      </span>
                    ))}
                    {(editing ? (form.skills || []) : (profile.skills || [])).length === 0 && (
                      <span className="text-sm text-gray-400 italic">No skills added yet</span>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-2 gap-3">
          <Link href="/mybookings" className="group flex items-center gap-3 bg-white border border-gray-100 rounded-2xl p-4 hover:border-blue-300 hover:shadow-md transition-all">
            <div className="w-10 h-10 bg-blue-50 group-hover:bg-blue-100 rounded-xl flex items-center justify-center transition-colors">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">My Bookings</p>
              <p className="text-xs text-gray-400">View all bookings</p>
            </div>
          </Link>
          {isAdmin ? (
            <Link href="/admin" className="group flex items-center gap-3 bg-white border border-gray-100 rounded-2xl p-4 hover:border-red-300 hover:shadow-md transition-all">
              <div className="w-10 h-10 bg-red-50 group-hover:bg-red-100 rounded-xl flex items-center justify-center transition-colors">
                <Award className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">Admin Dashboard</p>
                <p className="text-xs text-gray-400">Manage everything</p>
              </div>
            </Link>
          ) : (
            <Link href="/services/plumber" className="group flex items-center gap-3 bg-white border border-gray-100 rounded-2xl p-4 hover:border-blue-300 hover:shadow-md transition-all">
              <div className="w-10 h-10 bg-green-50 group-hover:bg-green-100 rounded-xl flex items-center justify-center transition-colors">
                <Star className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">Browse Services</p>
                <p className="text-xs text-gray-400">Book a service now</p>
              </div>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

const inputCls = "w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition bg-white";
const viewCls  = "text-sm text-gray-900 bg-gray-50 rounded-xl px-3.5 py-2.5 border border-gray-100";

function Field({ label, icon, editing, children }: { label: string; icon: React.ReactNode; editing: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 mb-1.5">
        {icon && <span className="text-blue-500">{icon}</span>}
        {label}
      </label>
      {children}
    </div>
  );
}