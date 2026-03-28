"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Eye, EyeOff, ArrowLeft, Loader2, Mail, CheckCircle, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

function ForgotPasswordModal({ onClose }: { onClose: () => void }) {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) { setError("Please enter your email address."); return; }
    setLoading(true);
    setError("");
    const result = await forgotPassword(email);
    setLoading(false);
    if (result.success) setSent(true);
    else setError(result.error || "Failed to send reset email.");
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8">
        {sent ? (
          <div className="text-center">
            <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-xl font-black text-gray-900 mb-2">Check Your Gmail</h2>
            <p className="text-gray-500 text-sm mb-6">A password reset link has been sent to <strong>{email}</strong>.</p>
            <button onClick={onClose} className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-2xl transition-colors">
              Back to Login
            </button>
          </div>
        ) : (
          <>
            <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Mail className="w-6 h-6 text-orange-600" />
            </div>
            <h2 className="text-xl font-black text-gray-900 text-center mb-6">Forgot Password?</h2>
            {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-2xl p-3 mb-4 text-center">{error}</div>}
            <form onSubmit={handleSend} className="space-y-4">
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@gmail.com" required
                className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-400 transition" />
              <button type="submit" disabled={loading}
                className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-black rounded-2xl transition-colors flex items-center justify-center gap-2">
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Sending…</> : "Send Reset Link"}
              </button>
              <button type="button" onClick={onClose} className="w-full py-3 text-gray-500 text-sm font-medium">Cancel</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default function ProviderLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email || !password) { setError("Please fill in all fields."); return; }
    setLoading(true);
    const result = await login(email, password, "provider");
    setLoading(false);
    if (!result.success) { setError(result.error || "Invalid email or password."); return; }
    if (result.role !== "provider") { setError("This account is not registered as a service provider."); return; }
    router.replace("/provider-dashboard");
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
      {showForgot && <ForgotPasswordModal onClose={() => setShowForgot(false)} />}
      <Link href="/" className="mb-8 flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>
      <Link href="/" className="flex items-center gap-1 mb-6">
        <Image src="/Images/logo.png" alt="Logo" width={50} height={50} className="object-contain" />
        <span className="text-2xl font-black text-gray-900 leading-none">Home<span className="text-blue-600">Fix.</span></span>
      </Link>
      <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
        <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <ShieldCheck className="w-6 h-6 text-orange-600" />
        </div>
        <h1 className="text-2xl font-black text-gray-900 text-center mb-1">Provider Login</h1>
        <p className="text-gray-400 text-sm text-center mb-6">Sign in to manage your bookings</p>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-2xl p-4 mb-4 text-center">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-400 transition" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-gray-700">Password</label>
              <button type="button" onClick={() => setShowForgot(true)} className="text-xs text-orange-600 hover:underline font-medium">
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" required
                className="w-full border border-gray-200 rounded-2xl px-4 py-3 pr-11 text-sm outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-400 transition" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loading}
            className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-black rounded-2xl transition-colors flex items-center justify-center gap-2 mt-2">
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Signing in…</> : "Sign In as Provider"}
          </button>
        </form>

        <div className="mt-6 text-center space-y-2">
          <p className="text-sm text-gray-500">Not a provider yet? <Link href="/signup" className="text-orange-600 font-bold hover:underline">Register as Provider</Link></p>
          <p className="text-sm text-gray-400">Customer? <Link href="/login" className="text-blue-600 hover:underline">Customer Login</Link></p>
        </div>
      </div>
    </div>
  );
}
