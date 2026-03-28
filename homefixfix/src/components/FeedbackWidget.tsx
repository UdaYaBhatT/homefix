"use client";
import { useState } from "react";
import { MessageSquare, X, Star, Loader2, CheckCircle, User, Mail } from "lucide-react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";

export default function FeedbackWidget() {
  const { user } = useAuth();

  const [open,       setOpen]       = useState(false);
  const [rating,     setRating]     = useState(0);
  const [hovered,    setHovered]    = useState(0);
  const [message,    setMessage]    = useState("");
  const [name,       setName]       = useState(user?.name  || "");
  const [contact,    setContact]    = useState(user?.email || ""); // email or phone
  const [submitting, setSubmitting] = useState(false);
  const [done,       setDone]       = useState(false);
  const [error,      setError]      = useState("");

  // When widget opens, pre-fill from logged-in user if available
  const handleOpen = () => {
    if (!open) {
      setName(user?.name  || "");
      setContact(user?.email || "");
    }
    setOpen(!open);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!message.trim()) { setError("Please enter your message."); return; }
    if (!name.trim())    { setError("Please enter your name."); return; }

    setSubmitting(true);
    try {
      await addDoc(collection(db, "feedback"), {
        type:      "general",
        message:   message.trim(),
        rating,
        name:      name.trim(),
        contact:   contact.trim(),
        userId:    user?.uid   || null,
        userName:  name.trim() || user?.name  || "Anonymous",
        userEmail: contact.trim().includes("@") ? contact.trim() : (user?.email || ""),
        userPhone: !contact.trim().includes("@") ? contact.trim() : "",
        page:      typeof window !== "undefined" ? window.location.pathname : "",
        source:    "widget",
        isRead:    false,
        createdAt: serverTimestamp(),
      });
      setDone(true);
    } catch {
      setError("Failed to submit. Please try again.");
    } finally {
      setSubmitting(false);
    }

    setTimeout(() => {
      setOpen(false);
      setDone(false);
      setMessage("");
      setRating(0);
      setName(user?.name  || "");
      setContact(user?.email || "");
      setError("");
    }, 2500);
  };

  return (
    <>
      {/* Floating button */}
      <button
        onClick={handleOpen}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl shadow-2xl flex items-center justify-center transition-all hover:scale-110"
        title="Send Feedback"
      >
        {open ? <X className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
        {!open && <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white" />}
      </button>

      {/* Feedback panel */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-80 bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
          {done ? (
            <div className="text-center py-10 px-5">
              <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
              <p className="font-black text-gray-900 text-lg">Thank you!</p>
              <p className="text-sm text-gray-400 mt-1">Your feedback helps us improve HomeFix.</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100">
                <div>
                  <h3 className="font-black text-gray-900 text-base">Send Feedback</h3>
                  <p className="text-xs text-gray-400 mt-0.5">We read every message</p>
                </div>
                <button onClick={() => setOpen(false)} className="text-gray-300 hover:text-gray-500 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-3">

                {/* Name field */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-gray-400" /> Your Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Ram Shrestha"
                    required
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition"
                  />
                </div>

                {/* Email or Phone field */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-gray-400" /> Email or Phone
                    <span className="text-gray-300 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={contact}
                    onChange={e => setContact(e.target.value)}
                    placeholder="you@gmail.com or 98XXXXXXXX"
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition"
                  />
                </div>

                {/* Star rating */}
                <div>
                  <p className="text-xs font-semibold text-gray-600 mb-1.5">Rate your experience <span className="text-gray-300 font-normal">(optional)</span></p>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(n => (
                      <button
                        key={n} type="button"
                        onMouseEnter={() => setHovered(n)}
                        onMouseLeave={() => setHovered(0)}
                        onClick={() => setRating(n)}
                      >
                        <Star className={`w-6 h-6 transition-colors ${n <= (hovered || rating) ? "fill-yellow-400 text-yellow-400" : "text-gray-200"}`} />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Message */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Message *</label>
                  <textarea
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    placeholder="Tell us what you think or report an issue..."
                    rows={3}
                    required
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300 resize-none transition"
                  />
                </div>

                {/* Error */}
                {error && (
                  <p className="text-xs text-red-500 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  disabled={submitting || !message.trim() || !name.trim()}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Submit Feedback
                </button>

              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
