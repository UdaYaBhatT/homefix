"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Menu, X, User, BookOpen, LayoutDashboard, LogOut, ChevronDown, Shield } from "lucide-react";
import NotificationBell from "@/components/NotificationBell";

export default function SharedNavbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState(false);
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const dashboardHref =
    user?.role === "admin"    ? "/admin" :
    user?.role === "provider" ? "/provider-dashboard" :
    "/mybookings";

  const dashboardLabel =
    user?.role === "admin"    ? "Admin Dashboard" :
    user?.role === "provider" ? "Provider Dashboard" :
    "My Bookings";

  const firstName = user?.name
    ? user.name.includes("@")
      ? user.name.split("@")[0].split(".")[0]   // strip email domain
      : user.name.split(" ")[0]
    : "User";

  const avatarLetter = firstName[0]?.toUpperCase() || "U";

  return (
    <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="flex items-center gap-0.5">
            <Image src="/Images/logo.png" alt="Logo" width={48} height={48} className="object-contain" />
            <span className="text-xl font-bold text-gray-900 leading-none">Home<span className="text-blue-600">Fix.</span></span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-6">
            <Link href="/" className="text-sm text-gray-600 hover:text-blue-600 transition-colors font-medium">Home</Link>
            <Link href="/About" className="text-sm text-gray-600 hover:text-blue-600 transition-colors font-medium">About</Link>
            <Link href="/serviceproviders" className="text-sm text-gray-600 hover:text-blue-600 transition-colors font-medium">Providers</Link>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <NotificationBell />
                <div className="relative">
                <button onClick={() => setDropOpen(!dropOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-gray-50 transition-colors">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                    user?.role === "admin" ? "bg-red-100 text-red-700" :
                    user?.role === "provider" ? "bg-green-100 text-green-700" :
                    "bg-blue-100 text-blue-700"
                  }`}>
                    {avatarLetter}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-semibold text-gray-800 leading-tight">{firstName}</span>
                    {user?.role === "admin" && <span className="text-xs text-red-500 font-medium leading-tight">Admin</span>}
                    {user?.role === "provider" && <span className="text-xs text-green-600 font-medium leading-tight">Provider</span>}
                  </div>
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                </button>
                {dropOpen && (
                  <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50">
                    {/* Dashboard — always first and prominent */}
                    <Link href={dashboardHref} onClick={() => setDropOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 transition-colors">
                      {user?.role === "admin" ? <Shield className="w-4 h-4" /> : <LayoutDashboard className="w-4 h-4" />}
                      {dashboardLabel}
                    </Link>
                    <div className="my-1 border-t border-gray-100" />
                    <Link href="/profile" onClick={() => setDropOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                      <User className="w-4 h-4 text-gray-400" /> My Profile
                    </Link>
                    {user?.role !== "admin" && (
                      <Link href="/mybookings" onClick={() => setDropOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                        <BookOpen className="w-4 h-4 text-gray-400" /> My Bookings
                      </Link>
                    )}
                    <div className="my-1 border-t border-gray-100" />
                    <button onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                )}
                </div>
              </div>
            ) : (
              <>
                <Link href="/login" className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors px-3 py-2">Sign In</Link>
                <Link href="/signup" className="px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors">Get Started</Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button className="md:hidden p-2" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 px-4 py-4 space-y-1">
          <Link href="/" className="block py-2 text-sm text-gray-700" onClick={() => setMenuOpen(false)}>Home</Link>
          <Link href="/About" className="block py-2 text-sm text-gray-700" onClick={() => setMenuOpen(false)}>About</Link>
          <Link href="/serviceproviders" className="block py-2 text-sm text-gray-700" onClick={() => setMenuOpen(false)}>Providers</Link>
          {isAuthenticated ? (
            <>
              <div className="py-2 px-3 bg-gray-50 rounded-xl my-2">
                <p className="text-xs text-gray-400">Signed in as</p>
                <p className="text-sm font-bold text-gray-800">{firstName}</p>
              </div>
              <Link href={dashboardHref} className="block py-2 text-sm font-semibold text-blue-600" onClick={() => setMenuOpen(false)}>
                {dashboardLabel}
              </Link>
              <Link href="/profile" className="block py-2 text-sm text-gray-700" onClick={() => setMenuOpen(false)}>My Profile</Link>
              {user?.role !== "admin" && (
                <Link href="/mybookings" className="block py-2 text-sm text-gray-700" onClick={() => setMenuOpen(false)}>My Bookings</Link>
              )}
              <button onClick={handleLogout} className="block w-full text-left py-2 text-sm text-red-600">Sign Out</button>
            </>
          ) : (
            <>
              <Link href="/login" className="block py-2 text-sm text-blue-600 font-medium" onClick={() => setMenuOpen(false)}>Sign In</Link>
              <Link href="/signup" className="block py-2 text-sm text-blue-600 font-medium" onClick={() => setMenuOpen(false)}>Sign Up</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
