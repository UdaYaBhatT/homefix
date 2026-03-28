"use client"
import Image from "next/image";
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Eye, EyeOff, ArrowLeft, Lock, Shield, Mail, CheckCircle, Loader2 } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"

function ForgotPasswordModal({ onClose }: { onClose: () => void }) {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError("Please enter your email address."); return; }
    setLoading(true); setError("");
    const result = await forgotPassword(email.trim());
    setLoading(false);
    if (result.success) setSent(true);
    else setError(result.error || "Failed to send reset email.");
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl w-full max-w-md p-8">
        {sent ? (
          <div className="text-center">
            <div className="w-16 h-16 bg-green-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
            <h2 className="text-xl font-black text-white mb-2">Reset Email Sent!</h2>
            <p className="text-slate-400 text-sm mb-4">Check your inbox at <strong className="text-white">{email}</strong></p>
            <button onClick={onClose} className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-2xl transition-colors">
              Back to Login
            </button>
          </div>
        ) : (
          <>
            <div className="w-12 h-12 bg-blue-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Mail className="w-6 h-6 text-blue-400" />
            </div>
            <h2 className="text-xl font-black text-white text-center mb-1">Forgot Password?</h2>
            <p className="text-slate-400 text-sm text-center mb-6">Enter your admin email to receive a reset link.</p>
            {error && <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-2xl p-3 mb-4">{error}</div>}
            <form onSubmit={handleSend} className="space-y-4">
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="admin@example.com" required autoFocus
                className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition"
              />
              <button type="submit" disabled={loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2">
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Sending…</> : "Send Reset Link"}
              </button>
              <button type="button" onClick={onClose} className="w-full py-2.5 text-slate-400 hover:text-white text-sm transition-colors">Cancel</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  const [email, setEmail]               = useState("")
  const [password, setPassword]         = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError]               = useState("")
  const [loading, setLoading]           = useState(false)
  const [showForgot, setShowForgot]     = useState(false)
  const { login } = useAuth()
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    if (!email || !password) { setError("Please fill in all fields."); return; }

    setLoading(true)
    const result = await login(email.trim().toLowerCase(), password)
    setLoading(false)

    if (!result.success) {
      setError(result.error || "Invalid email or password.")
      return
    }

    if (result.role !== "admin") {
      setError("Access denied. Your account does not have admin role.\n\nFix: In Firebase Console → Firestore → users collection → find document with email \"" + email.trim().toLowerCase() + "\" → set the role field to \"admin\"")
      return
    }

    router.replace("/admin")
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4">
      {showForgot && <ForgotPasswordModal onClose={() => setShowForgot(false)} />}

      <Link href="/" className="mb-8 flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>

      <div className="mb-6 flex items-center gap-2">
        <Link href="/" className="flex items-center gap-1">
          <Image src="/Images/logo.png" alt="Logo" width={48} height={48} className="object-contain" />
          <span className="text-2xl font-bold text-white leading-none">Home<span className="text-blue-400">Fix.</span></span>
        </Link>
      </div>

      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-8 shadow-2xl">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 w-14 h-14 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center justify-center">
            <Shield className="h-7 w-7 text-red-400" />
          </div>
          <h1 className="text-2xl font-black text-white mb-1">Admin Login</h1>
          <p className="text-slate-500 text-sm">Restricted access — authorized personnel only</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 text-center text-sm text-red-400">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-400 mb-2">Admin Email</label>
            <input
              type="email" placeholder="admin@homefix.com" value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-semibold text-slate-400">Password</label>
              <button type="button" onClick={() => setShowForgot(true)}
                className="text-xs text-blue-400 hover:text-blue-300 font-medium hover:underline">
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"} placeholder="Enter admin password"
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-xl px-4 py-3 pr-11 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                required
              />
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading}
            className="w-full py-3.5 bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 mt-2">
            {loading
              ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Signing in…</>
              : <><Lock className="h-4 w-4" /> Sign In as Admin</>}
          </button>
        </form>
      </div>
    </div>
  )
}
