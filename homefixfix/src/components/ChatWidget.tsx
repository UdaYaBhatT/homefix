"use client";
import { useState } from "react";
import { MessageCircle, X, Send, CheckCircle } from "lucide-react";

export default function ChatWidget() {
  const [open, setOpen]       = useState(false);
  const [name, setName]       = useState("");
  const [email, setEmail]     = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent]       = useState(false);
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!name.trim() || !message.trim()) return;
    setSending(true);
    try {
      await fetch("http://localhost:5000/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim(), source: "chat_widget" }),
      });
      setSent(true);
      setTimeout(() => { setSent(false); setName(""); setEmail(""); setMessage(""); setOpen(false); }, 2500);
    } catch { /* silently fail */ }
    finally { setSending(false); }
  };

  return (
    <>
      {/* Bubble */}
      <button onClick={() => setOpen(!open)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-110 active:scale-95">
        {open ? <X className="w-6 h-6"/> : <MessageCircle className="w-6 h-6"/>}
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-80 bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
          <div className="bg-blue-600 px-5 py-4 text-white">
            <h3 className="font-black text-base">Chat with Us</h3>
            <p className="text-blue-200 text-xs mt-0.5">We'll get back to you shortly</p>
          </div>

          {sent ? (
            <div className="p-8 text-center">
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3"/>
              <p className="font-bold text-gray-900">Message sent!</p>
              <p className="text-sm text-gray-500 mt-1">We'll reply to your email soon.</p>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              <input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name *"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition"/>
              <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email (optional)"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition"/>
              <textarea rows={3} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Your message *"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 resize-none transition"/>
              <button onClick={handleSend} disabled={sending || !name.trim() || !message.trim()}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition-colors flex items-center justify-center gap-2">
                {sending ? "Sending…" : <><Send className="w-4 h-4"/>Send Message</>}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
