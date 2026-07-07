"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  collection, query, where, onSnapshot, addDoc, serverTimestamp,
  doc, getDoc, updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { sendNotification } from "@/lib/notifications";
import SharedNavbar from "@/components/SharedNavbar";
import {
  Calendar, Clock, MapPin, Loader2, Package, Plus, ChevronRight,
  Star, User, CheckCircle, X, AlertTriangle,
} from "lucide-react";

type Booking = {
  id: string; serviceName?: string; serviceCategory?: string;
  scheduledDate?: string; scheduledTime?: string; address?: string; notes?: string;
  totalAmount?: number; status?: string; paymentStatus?: string;
  customerName?: string; providerName?: string; providerId?: string;
  customerEmail?: string;
  locationMode?: string;
  liveLocation?: { lat: number; lng: number; accuracy: number; mapsUrl: string };
};

type Provider = {
  fullName?: string; email?: string; phone?: string; category?: string;
  rating?: number; experience?: number; bio?: string; completedJobs?: number;
};

const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  pending:     { label: "Pending",     cls: "bg-amber-50 text-amber-700 border-amber-200",       dot: "bg-amber-400" },
  confirmed:   { label: "Confirmed",   cls: "bg-blue-50 text-blue-700 border-blue-200",          dot: "bg-blue-500" },
  in_progress: { label: "In Progress", cls: "bg-violet-50 text-violet-700 border-violet-200",    dot: "bg-violet-500" },
  completed:   { label: "Completed",   cls: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  cancelled:   { label: "Cancelled",   cls: "bg-red-50 text-red-700 border-red-200",             dot: "bg-red-400" },
};

// ─── Feedback Modal ───────────────────────────────────────────────────────────
function FeedbackModal({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { user } = useAuth();
  const [rating, setRating] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    await addDoc(collection(db, "feedback"), {
      bookingId: booking.id,
      providerId: booking.providerId || "",
      customerId: user?.uid,
      customerName: user?.name || "Customer",
      providerName: booking.providerName || "",
      serviceName: booking.serviceName || "",
      category: booking.serviceCategory || "",
      rating,
      comment,
      createdAt: serverTimestamp(),
    });
    setDone(true);
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-black text-gray-900 text-lg">Leave Feedback</h3>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>
        {done ? (
          <div className="text-center py-6">
            <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-3" />
            <p className="font-black text-gray-900">Thank you for your feedback!</p>
            <button onClick={onClose} className="mt-4 px-6 py-2.5 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 transition-colors">
              Close
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-5">
              Rate your experience with <strong>{booking.providerName || "the provider"}</strong> for{" "}
              <strong>{booking.serviceName}</strong>
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Rating</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button key={n} type="button"
                      onMouseEnter={() => setHovered(n)} onMouseLeave={() => setHovered(0)}
                      onClick={() => setRating(n)}>
                      <Star className={`w-8 h-8 transition-colors ${n <= (hovered || rating) ? "fill-yellow-400 text-yellow-400" : "text-gray-200"}`} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Comment</label>
                <textarea value={comment} onChange={e => setComment(e.target.value)}
                  placeholder="Share your experience..."
                  rows={3}
                  className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 resize-none" />
              </div>
              <button type="submit" disabled={submitting}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-black rounded-2xl transition-colors flex items-center justify-center gap-2">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Submit Feedback
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Provider Modal ───────────────────────────────────────────────────────────
function ProviderModal({ providerId, onClose }: { providerId: string; onClose: () => void }) {
  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDoc(doc(db, "users", providerId)).then(snap => {
      if (snap.exists()) setProvider(snap.data() as Provider);
      setLoading(false);
    });
  }, [providerId]);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-black text-gray-900 text-lg">Provider Details</h3>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>
        ) : provider ? (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-black text-2xl">
                {(provider.fullName || "P")[0].toUpperCase()}
              </div>
              <div>
                <p className="font-black text-gray-900 text-lg">{provider.fullName}</p>
                <p className="text-sm text-blue-600 capitalize">{provider.category}</p>
                {provider.rating ? (
                  <div className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
                    <span className="text-sm font-bold text-gray-700">{provider.rating}</span>
                  </div>
                ) : null}
              </div>
            </div>
            {([ ["Email", provider.email, "📧"], ["Phone", provider.phone, "📞"],
                 ["Experience", provider.experience ? `${provider.experience} years` : "", "⏱"],
                 ["Jobs Done", String(provider.completedJobs || 0), "✅"],
            ] as [string, string, string][]).map(([label, val, icon]) => val && (
              <div key={label} className="flex items-center gap-3 bg-gray-50 rounded-2xl p-3">
                <span>{icon}</span>
                <div>
                  <p className="text-xs text-gray-400">{label}</p>
                  <p className="text-sm font-semibold text-gray-900">{val}</p>
                </div>
              </div>
            ))}
            {provider.bio && (
              <div className="bg-gray-50 rounded-2xl p-3">
                <p className="text-xs text-gray-400 mb-1">About</p>
                <p className="text-sm text-gray-700">{provider.bio}</p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-center text-gray-400 py-8">Provider information not available.</p>
        )}
      </div>
    </div>
  );
}

// ─── Cancel Confirmation Modal ────────────────────────────────────────────────
function CancelModal({
  booking,
  onClose,
  onConfirm,
  cancelling,
}: {
  booking: Booking;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  cancelling: boolean;
}) {
  const [selected, setSelected] = useState("");
  const [reason, setReason] = useState("");

  const reasons = [
    "Change of plans",
    "Found another provider",
    "Scheduled wrong date/time",
    "Provider not responding",
    "Other",
  ];

  const finalReason = selected === "Other" ? reason : selected;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="bg-red-50 border-b border-red-100 px-8 py-6 flex items-start gap-4">
          <div className="w-11 h-11 bg-red-100 rounded-2xl flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-black text-gray-900 text-lg leading-tight">Cancel Booking?</h3>
            <p className="text-sm text-gray-500 mt-1">
              <span className="font-semibold text-gray-700">{booking.serviceName}</span>
              {booking.scheduledDate && <> &middot; {booking.scheduledDate}</>}
              {booking.scheduledTime && <> at {booking.scheduledTime}</>}
            </p>
          </div>
          <button onClick={onClose} disabled={cancelling}
            className="p-1.5 rounded-xl hover:bg-red-100 transition-colors shrink-0">
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="px-8 py-6 space-y-4">
          <p className="text-sm font-semibold text-gray-700">Reason for cancellation</p>
          <div className="space-y-2">
            {reasons.map(r => (
              <button key={r} type="button" onClick={() => setSelected(r)}
                className={`w-full text-left px-4 py-3 rounded-2xl border text-sm font-medium transition-all ${
                  selected === r
                    ? "bg-red-50 border-red-300 text-red-700"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-100"
                }`}>
                <span className={`inline-block w-4 h-4 rounded-full border-2 mr-3 align-middle transition-colors ${
                  selected === r ? "border-red-500 bg-red-500" : "border-gray-300"
                }`} />
                {r}
              </button>
            ))}
          </div>

          {selected === "Other" && (
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Please describe your reason..."
              rows={3}
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-red-200 resize-none"
            />
          )}

          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3">
            <p className="text-xs text-amber-700 font-medium">
              ⚠️ The service provider will be notified immediately upon cancellation.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-8 pb-8 flex gap-3">
          <button onClick={onClose} disabled={cancelling}
            className="flex-1 py-3 border border-gray-200 rounded-2xl text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50">
            Keep Booking
          </button>
          <button
            onClick={() => onConfirm(finalReason)}
            disabled={!finalReason.trim() || cancelling}
            className="flex-1 py-3 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-black rounded-2xl transition-colors flex items-center justify-center gap-2 text-sm">
            {cancelling ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
            {cancelling ? "Cancelling..." : "Yes, Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function MyBookingsPage() {
  const { user, isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [fetching, setFetching] = useState(true);
  const [filter, setFilter] = useState("all");
  const [feedbackBooking, setFeedbackBooking] = useState<Booking | null>(null);
  const [providerModal, setProviderModal] = useState<string | null>(null);
  const [cancelBooking, setCancelBooking] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!loading && !isAuthenticated) router.push("/login?redirect=/mybookings");
  }, [loading, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !user?.uid) return;
    const field = user.role === "provider" ? "providerId" : "customerId";
    const q = query(collection(db, "bookings"), where(field, "==", user.uid));
    const unsub = onSnapshot(q, snap => {
      const sorted = snap.docs
        .map(d => ({ id: d.id, ...d.data() } as Booking))
        .sort((a: any, b: any) => ((b.createdAt as any)?.seconds ?? 0) - ((a.createdAt as any)?.seconds ?? 0));
      setBookings(sorted);
      setFetching(false);
    }, () => setFetching(false));
    return () => unsub();
  }, [isAuthenticated, user?.uid, user?.role]);

  const handleCancelConfirm = async (reason: string) => {
    if (!cancelBooking) return;
    setCancelling(true);
    try {
      await updateDoc(doc(db, "bookings", cancelBooking.id), {
        status: "cancelled",
        cancelledBy: "customer",
        cancellationReason: reason,
        cancelledAt: serverTimestamp(),
      });

      if (cancelBooking.providerId) {
        await sendNotification(
          cancelBooking.providerId,
          "Booking Cancelled ❌",
          `${user?.name || "The customer"} cancelled their booking for ${cancelBooking.serviceName}${reason ? ` — "${reason}"` : ""}.`,
          "booking_cancelled",
          cancelBooking.id
        );
      }

      setCancelBooking(null);
      showToast("Booking cancelled successfully.", "success");
    } catch (err) {
      console.error("Cancel error:", err);
      showToast("Failed to cancel. Please try again.", "error");
    } finally {
      setCancelling(false);
    }
  };

  const filters = ["all", "pending", "confirmed", "in_progress", "completed", "cancelled"];
  const shown = filter === "all" ? bookings : bookings.filter(b => b.status === filter);

  if (loading || fetching) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <SharedNavbar />

      {feedbackBooking && (
        <FeedbackModal booking={feedbackBooking} onClose={() => setFeedbackBooking(null)} />
      )}
      {providerModal && (
        <ProviderModal providerId={providerModal} onClose={() => setProviderModal(null)} />
      )}
      {cancelBooking && (
        <CancelModal
          booking={cancelBooking}
          onClose={() => !cancelling && setCancelBooking(null)}
          onConfirm={handleCancelConfirm}
          cancelling={cancelling}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-xl text-sm font-semibold
          ${toast.type === "success" ? "bg-gray-900 text-white" : "bg-red-600 text-white"}`}>
          {toast.type === "success"
            ? <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            : <AlertTriangle className="w-4 h-4 text-white shrink-0" />}
          {toast.msg}
        </div>
      )}

      <div className="max-w-3xl mx-auto px-4 py-8">
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
          <Link href="/" className="hover:text-blue-600 transition-colors">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-gray-700 font-medium">My Bookings</span>
        </nav>

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-black text-gray-900">My Bookings</h1>
            <p className="text-gray-400 text-sm mt-1">
              {bookings.length} total{user?.role === "provider" ? " · Assigned to you" : ""}
            </p>
          </div>
          {user?.role !== "provider" && (
            <Link href="/services/plumber"
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-colors">
              <Plus className="w-4 h-4" /> Book Service
            </Link>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-hide">
          {filters.map(f => {
            const count = f === "all" ? bookings.length : bookings.filter(b => b.status === f).length;
            return (
              <button key={f} onClick={() => setFilter(f)}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                  filter === f
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-gray-600 border-gray-200 hover:border-blue-300"
                }`}>
                {f === "all" ? "All" : STATUS[f]?.label || f} ({count})
              </button>
            );
          })}
        </div>

        {shown.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-gray-200">
            <Package className="w-14 h-14 text-gray-200 mx-auto mb-3" />
            <p className="font-bold text-gray-500">
              No {filter !== "all" ? STATUS[filter]?.label.toLowerCase() : ""} bookings
            </p>
            {user?.role !== "provider" && (
              <Link href="/services/plumber"
                className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 bg-blue-600 text-white font-bold rounded-xl text-sm hover:bg-blue-700 transition-colors">
                <Plus className="w-4 h-4" /> Book a Service
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {shown.map(b => {
              const st = STATUS[b.status || "pending"];
              const isCancellable = b.status === "pending" && user?.role !== "provider";

              return (
                <div key={b.id}
                  className="bg-white rounded-3xl border border-gray-100 p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-black text-gray-900">{b.serviceName || "Service"}</h3>
                      <span className="text-xs text-gray-400 capitalize">{b.serviceCategory}</span>
                    </div>
                    {st && (
                      <span className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${st.cls}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        {st.label}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-gray-500 mb-3">
                    {b.scheduledDate && (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />{b.scheduledDate}
                      </span>
                    )}
                    {b.scheduledTime && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />{b.scheduledTime}
                      </span>
                    )}
                  </div>

                  {b.liveLocation ? (
                    <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 mb-3">
                      <span className="text-blue-600 text-sm">📍</span>
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-blue-700">Live Location</span>
                        <p className="text-xs text-blue-600 truncate">{b.address}</p>
                      </div>
                      <a href={b.liveLocation.mapsUrl} target="_blank" rel="noopener noreferrer"
                        className="text-blue-500 text-xs font-semibold hover:underline whitespace-nowrap">
                        Map ↗
                      </a>
                    </div>
                  ) : b.address ? (
                    <div className="flex items-start gap-1.5 mb-3 text-xs text-gray-500">
                      <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
                      <span className="line-clamp-2">{b.address}</span>
                    </div>
                  ) : null}

                  {b.totalAmount && (
                    <div className="text-sm font-bold text-gray-900 mb-3">
                      Rs. {b.totalAmount.toLocaleString()}
                    </div>
                  )}

                  <div className="flex gap-2 flex-wrap items-center">
                    {b.providerId && user?.role !== "provider" && (
                      <button onClick={() => setProviderModal(b.providerId!)}
                        className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
                        <User className="w-3.5 h-3.5" /> View Provider
                      </button>
                    )}

                    {b.status === "completed" && user?.role !== "provider" && (
                      <button onClick={() => setFeedbackBooking(b)}
                        className="flex items-center gap-1.5 px-3 py-2 bg-yellow-50 border border-yellow-200 rounded-xl text-xs font-semibold text-yellow-700 hover:bg-yellow-100 transition-colors">
                        <Star className="w-3.5 h-3.5" /> Leave Feedback
                      </button>
                    )}

                    {isCancellable && (
                      <button onClick={() => setCancelBooking(b)}
                        className="flex items-center gap-1.5 px-3 py-2 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors ml-auto">
                        <X className="w-3.5 h-3.5" /> Cancel Booking
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}