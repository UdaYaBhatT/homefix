"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  Eye, EyeOff, ArrowLeft, Loader2, CheckCircle,
  Upload, Briefcase, Clock, FileText, Mail, Shield,
  RefreshCw, AlertCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { generateOTP, sendOTPEmail } from "@/lib/otp-email";

const CATEGORIES = [
  { value: "plumbing",    label: "🔧 Plumbing"   },
  { value: "electrical",  label: "⚡ Electrical"  },
  { value: "painting",    label: "🎨 Painting"    },
  { value: "beautician",  label: "💄 Beautician"  },
];

type Step = "basic" | "otp" | "provider-details" | "success";

// OTP expires after 10 minutes
const OTP_TTL_MS = 10 * 60 * 1000;

export default function SignUpPage() {
  const [step, setStep]   = useState<Step>("basic");
  const [role, setRole]   = useState<"customer" | "provider">("customer");

  // Basic fields
  const [fullName,  setFullName]  = useState("");
  const [email,     setEmail]     = useState("");
  const [phone,     setPhone]     = useState("");
  const [password,  setPassword]  = useState("");
  const [category,  setCategory]  = useState("");
  const [showPw,    setShowPw]    = useState(false);

  // OTP state
  const [otpSent,       setOtpSent]       = useState(false);
  const [otpCode,       setOtpCode]       = useState(["", "", "", "", "", ""]);
  const [generatedOTP,  setGeneratedOTP]  = useState("");
  const [otpExpiry,     setOtpExpiry]     = useState<number>(0);
  const [otpLoading,    setOtpLoading]    = useState(false);
  const [otpError,      setOtpError]      = useState("");
  const [otpVerified,   setOtpVerified]   = useState(false);
  const [resendTimer,   setResendTimer]   = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Provider extra fields
  const [experience,       setExperience]       = useState("");
  const [citizenship,      setCitizenship]      = useState("");
  const [workDescription,  setWorkDescription]  = useState("");
  const [previousWork,     setPreviousWork]      = useState("");
  const [documentFile,     setDocumentFile]      = useState<File | null>(null);
  const [documentUrl,      setDocumentUrl]       = useState("");

  const [error,   setError]   = useState("");
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const router = useRouter();

  // Resend countdown ticker
  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setTimeout(() => setResendTimer(t => t - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  // ── Step 1: Validate basic form and send OTP ──────────────────────────────
  const handleBasicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!fullName.trim() || !email.trim() || !password) {
      setError("Please fill in all required fields."); return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address."); return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters."); return;
    }
    if (role === "provider" && !category) {
      setError("Please select your service category."); return;
    }
    await sendOTP();
  };

  // ── Send / resend OTP ─────────────────────────────────────────────────────
  const sendOTP = async () => {
    setOtpLoading(true);
    setOtpError("");
    const otp = generateOTP();
    setGeneratedOTP(otp);
    setOtpExpiry(Date.now() + OTP_TTL_MS);

    const result = await sendOTPEmail(email.trim().toLowerCase(), fullName.trim(), otp);
    setOtpLoading(false);

    if (result.success) {
      setOtpSent(true);
      setOtpCode(["", "", "", "", "", ""]);
      setStep("otp");
      setResendTimer(60);
      // Focus first OTP box
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } else {
      // Surface the real error so developer can fix EmailJS config
      setError(`Failed to send OTP: ${result.error ?? "Unknown error"}. Check EmailJS configuration.`);
    }
  };

  // ── OTP box key handlers ──────────────────────────────────────────────────
  const handleOtpChange = (idx: number, val: string) => {
    const digit = val.replace(/\D/g, "").slice(-1);
    const next  = [...otpCode];
    next[idx]   = digit;
    setOtpCode(next);
    setOtpError("");
    if (digit && idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otpCode[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) {
      setOtpCode(pasted.split(""));
      otpRefs.current[5]?.focus();
    }
  };

  // ── Verify OTP ────────────────────────────────────────────────────────────
  const verifyOTP = () => {
    setOtpError("");
    const entered = otpCode.join("");
    if (entered.length < 6) { setOtpError("Please enter the complete 6-digit code."); return; }
    if (Date.now() > otpExpiry) {
      setOtpError("This code has expired. Please request a new one.");
      return;
    }
    if (entered !== generatedOTP) {
      setOtpError("Incorrect code. Please check your email and try again.");
      // Clear boxes
      setOtpCode(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
      return;
    }
    // Verified!
    setOtpVerified(true);
    // Move to next step
    if (role === "provider") {
      setStep("provider-details");
    } else {
      handleFinalSubmit();
    }
  };

  // ── Final account creation ────────────────────────────────────────────────
  const handleFinalSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    if (role === "provider") {
      if (!workDescription.trim()) { setError("Please describe your work experience."); return; }
      if (!experience)             { setError("Please enter your years of experience."); return; }
      if (!citizenship.trim())     { setError("Please enter your citizenship number."); return; }
    }
    setLoading(true);
    try {
      let docUrl = documentUrl;
      if (documentFile) docUrl = `uploads/${documentFile.name}`;

      const providerData = role === "provider" ? {
        experience:      parseInt(experience) || 0,
        workDescription,
        previousWork,
        citizenship,
        documentUrl:     docUrl,
        services:        {},
      } : {};

      const result = await register(
        email, password, fullName, role, phone, category, providerData
      );
      if (result.success) {
        if (result.role === "customer" || role === "customer") {
          router.replace("/");
          return;
        }
        setStep("success");
      } else {
        setError(result.error || "Registration failed.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // SUCCESS SCREEN
  // ─────────────────────────────────────────────────────────────────────────
  if (step === "success") return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 p-10 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-10 h-10 text-green-600" />
        </div>
        <h1 className="text-2xl font-black text-gray-900 mb-2">
          {role === "provider" ? "Application Submitted!" : "Account Created!"}
        </h1>
        {role === "provider" ? (
          <>
            <p className="text-gray-500 text-sm mb-3">
              Thank you for applying as a service provider on <strong>HomeFix</strong>.
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-6 text-left">
              <p className="text-amber-800 text-sm font-semibold mb-1">⏳ Pending Admin Approval</p>
              <p className="text-amber-700 text-xs">
                Your application is under review. Our admin team will verify your documents
                and experience. You'll receive confirmation once approved.
              </p>
            </div>
          </>
        ) : (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-6 text-left">
            <p className="text-blue-800 text-sm font-semibold mb-1">✅ Email Verified &amp; Account Ready</p>
            <p className="text-blue-700 text-xs">
              Your email <strong>{email}</strong> was verified with OTP.
              You can now log in and start booking services.
            </p>
          </div>
        )}
        <button onClick={() => router.push(role === "provider" ? "/login/provider" : "/")}
          className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl transition-colors">
          Go to Login
        </button>
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────
  // OTP VERIFICATION SCREEN
  // ─────────────────────────────────────────────────────────────────────────
  if (step === "otp") return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 py-8">
      <Link href="/" className="mb-8 flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>
      <Link href="/" className="flex items-center gap-1 mb-6">
        <Image src="/Images/logo.png" alt="Logo" width={50} height={50} className="object-contain" />
        <span className="text-2xl font-black text-gray-900 leading-none">Home<span className="text-blue-600">Fix.</span></span>
      </Link>

      <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
        {/* Icon + title */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mb-4">
            <Shield className="w-8 h-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-black text-gray-900 mb-1">Verify Your Email</h1>
          <p className="text-gray-500 text-sm text-center">
            We sent a 6-digit code to<br />
            <strong className="text-gray-800">{email}</strong>
          </p>
        </div>

        {/* Info about spam */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 mb-5 flex items-start gap-2">
          <Mail className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
          <div className="text-xs text-amber-700">
            <strong>Can't find it?</strong> Check your <strong>Spam / Junk</strong> folder.
            The email comes from <strong>EmailJS / HomeFix</strong> and may take ~1 min to arrive.
          </div>
        </div>

        {/* OTP input boxes */}
        <div className="flex gap-2 justify-center mb-4" onPaste={handleOtpPaste}>
          {otpCode.map((digit, i) => (
            <input
              key={i}
              ref={el => { otpRefs.current[i] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={e => handleOtpChange(i, e.target.value)}
              onKeyDown={e => handleOtpKeyDown(i, e)}
              className={[
                "w-12 h-14 text-center text-2xl font-black border-2 rounded-2xl outline-none transition-all",
                digit
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-gray-200 text-gray-800 focus:border-blue-400",
                otpVerified ? "border-green-500 bg-green-50" : "",
              ].join(" ")}
            />
          ))}
        </div>

        {/* Error */}
        {otpError && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" /> {otpError}
          </div>
        )}

        {/* Verify button */}
        <button
          onClick={verifyOTP}
          disabled={otpCode.join("").length < 6}
          className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black rounded-2xl transition-colors flex items-center justify-center gap-2 mb-4"
        >
          <CheckCircle className="w-4 h-4" /> Verify &amp; Continue
        </button>

        {/* Resend */}
        <div className="text-center">
          {resendTimer > 0 ? (
            <p className="text-xs text-gray-400">
              Resend code in <strong className="text-gray-600">{resendTimer}s</strong>
            </p>
          ) : (
            <button
              onClick={sendOTP}
              disabled={otpLoading}
              className="inline-flex items-center gap-1.5 text-sm text-blue-600 font-bold hover:underline disabled:opacity-50"
            >
              {otpLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Resend Code
            </button>
          )}
        </div>

        {/* Back link */}
        <button onClick={() => setStep("basic")}
          className="w-full mt-4 text-sm text-gray-400 hover:text-gray-700 text-center flex items-center justify-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to edit email
        </button>
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────
  // PROVIDER DETAILS SCREEN
  // ─────────────────────────────────────────────────────────────────────────
  if (step === "provider-details") return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 py-8">
      <Link href="/" className="mb-8 flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>
      <Link href="/" className="flex items-center gap-1 mb-6">
        <Image src="/Images/logo.png" alt="Logo" width={50} height={50} className="object-contain" />
        <span className="text-2xl font-black text-gray-900 leading-none">Home<span className="text-blue-600">Fix.</span></span>
      </Link>

      <div className="w-full max-w-lg bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
        {/* Verified badge */}
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-2xl px-4 py-2.5 mb-5">
          <CheckCircle className="w-4 h-4 text-green-600 shrink-0" />
          <p className="text-green-700 text-xs font-semibold">Email verified — <span className="font-normal">{email}</span></p>
        </div>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-orange-100 rounded-2xl flex items-center justify-center">
            <Briefcase className="w-5 h-5 text-orange-600" />
          </div>
          <div>
            <h1 className="text-xl font-black text-gray-900">Provider Details</h1>
            <p className="text-gray-400 text-xs">Tell us about your professional experience</p>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 mb-6">
          <p className="text-amber-700 text-xs">
            ⚠️ Your profile will be reviewed by our admin before you can start accepting bookings.
            Please provide accurate information.
          </p>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-2xl p-4 mb-4">{error}</div>}

        <form onSubmit={handleFinalSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-gray-400" /> Years of Experience *
            </label>
            <input type="number" min="0" max="50" value={experience} onChange={e => setExperience(e.target.value)}
              placeholder="e.g. 5" required
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-gray-400" /> Citizenship Number *
            </label>
            <input type="text" value={citizenship} onChange={e => setCitizenship(e.target.value)}
              placeholder="e.g. 12-34-56-78901" required
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition" />
            <p className="text-xs text-gray-400 mt-1">Your citizenship number is used for identity verification only.</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Work Experience Description *</label>
            <textarea value={workDescription} onChange={e => setWorkDescription(e.target.value)}
              placeholder="Describe your skills, specializations, and what kind of work you do..." required
              rows={4}
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition resize-none" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Previous Work / Projects</label>
            <textarea value={previousWork} onChange={e => setPreviousWork(e.target.value)}
              placeholder="Describe notable projects or clients you have worked with..."
              rows={3}
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition resize-none" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-gray-400" /> Supporting Documents
            </label>
            <p className="text-xs text-gray-400 mb-2">Upload certificates, licenses, or ID (optional but recommended)</p>
            <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-gray-200 rounded-2xl cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition-all">
              <Upload className="w-6 h-6 text-gray-300 mb-1" />
              <span className="text-sm text-gray-400">{documentFile ? documentFile.name : "Click to upload file"}</span>
              <span className="text-xs text-gray-300">PDF, JPG, PNG up to 10MB</span>
              <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png"
                onChange={e => setDocumentFile(e.target.files?.[0] || null)} />
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setStep("otp")}
              className="flex-1 py-3 border border-gray-200 text-gray-600 font-semibold rounded-2xl hover:bg-gray-50 transition-colors">
              Back
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-black rounded-2xl transition-colors flex items-center justify-center gap-2">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Submitting…</> : "Submit Application"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────
  // BASIC INFO SCREEN (step 1)
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 py-8">
      <Link href="/" className="mb-8 flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>
      <Link href="/" className="flex items-center gap-1 mb-6">
        <Image src="/Images/logo.png" alt="Logo" width={50} height={50} className="object-contain" />
        <span className="text-2xl font-black text-gray-900 leading-none">Home<span className="text-blue-600">Fix.</span></span>
      </Link>

      <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
        <h1 className="text-2xl font-black text-gray-900 text-center mb-1">Create Account</h1>
        <p className="text-gray-400 text-sm text-center mb-6">Join HomeFix today — email verification required</p>

        {/* Steps indicator */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {["Info", "Verify OTP", role === "provider" ? "Details" : null, "Done"].filter(Boolean).map((label, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${i === 0 ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-400"}`}>
                {i + 1}
              </div>
              <span className={`text-xs font-semibold ${i === 0 ? "text-blue-600" : "text-gray-300"}`}>{label}</span>
              {i < (role === "provider" ? 2 : 1) && <div className="w-4 h-px bg-gray-200" />}
            </div>
          ))}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-2xl p-4 mb-4 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleBasicSubmit} className="space-y-4">
          {/* Role picker */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">I am a</label>
            <div className="grid grid-cols-2 gap-3">
              {([ ["customer", "👤 Customer"], ["provider", "🔧 Provider"] ] as const).map(([r, l]) => (
                <button key={r} type="button" onClick={() => setRole(r)}
                  className={`py-3 px-4 border-2 rounded-2xl text-sm font-bold transition-all ${role === r ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Full Name *</label>
            <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="John Doe" required
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-gray-400" /> Email * <span className="text-xs text-blue-500 font-normal">(OTP will be sent here)</span>
            </label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@gmail.com" required
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Phone Number</label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98XXXXXXXX"
              className="w-full border border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Password *</label>
            <div className="relative">
              <input type={showPw ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
                placeholder="At least 6 characters" required
                className="w-full border border-gray-200 rounded-2xl px-4 py-3 pr-11 text-sm outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition" />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {role === "provider" && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Service Category *</label>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map(c => (
                  <button key={c.value} type="button" onClick={() => setCategory(c.value)}
                    className={`py-2.5 px-3 border-2 rounded-xl text-sm font-semibold transition-all ${category === c.value ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                    {c.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-xl p-3 mt-3">
                ⚠️ As a provider, you'll need to fill in professional details and wait for admin approval.
              </p>
            </div>
          )}

          <button type="submit" disabled={otpLoading}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-black rounded-2xl transition-colors flex items-center justify-center gap-2 mt-2">
            {otpLoading
              ? <><Loader2 className="w-4 h-4 animate-spin" />Sending OTP…</>
              : <><Shield className="w-4 h-4" />Send Verification Code →</>
            }
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          Already have an account?{" "}
          <Link href="/login" className="text-blue-600 font-bold hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
