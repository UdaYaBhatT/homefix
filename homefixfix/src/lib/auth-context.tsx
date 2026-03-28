"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { ReactNode } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "./firebase";

export type UserRole = "customer" | "provider" | "admin" | null;

export interface AuthUser {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  token: string;
  isVerified?: boolean;
  isApproved?: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  role: UserRole;
  login: (email: string, password: string, role?: UserRole) => Promise<{ success: boolean; role?: UserRole; isApproved?: boolean; error?: string }>;
  register: (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string,
    category?: string,
    providerData?: Record<string, unknown>
  ) => Promise<{ success: boolean; role?: UserRole; error?: string }>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  isAuthenticated: boolean;
  loading: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function loadProfile(firebaseUser: User): Promise<AuthUser> {
  const token = await firebaseUser.getIdToken().catch(() => "");
  const fallbackName = firebaseUser.displayName ||
    (firebaseUser.email ? firebaseUser.email.split("@")[0] : "User");

  try {
    const snap = await getDoc(doc(db, "users", firebaseUser.uid));
    if (snap.exists()) {
      const data = snap.data();
      const name = data.fullName || data.name || data.displayName ||
                   firebaseUser.displayName || fallbackName;
      console.log("[loadProfile] found doc, role =", data.role);
      return {
        uid: firebaseUser.uid,
        name,
        email: firebaseUser.email || "",
        phone: data.phone || "",
        role: data.role || null,
        token,
        isVerified: firebaseUser.emailVerified,
        isApproved: data.isApproved ?? (data.role !== "provider"),
      };
    }
    // Doc not found by UID — try by email field (handles old accounts)
    console.warn("[loadProfile] no doc at users/" + firebaseUser.uid + ", trying email lookup");
    const emailQuery = query(collection(db, "users"), where("email", "==", firebaseUser.email || ""));
    const results = await getDocs(emailQuery);
    if (!results.empty) {
      const data = results.docs[0].data();
      console.log("[loadProfile] found by email, role =", data.role);
      return {
        uid: firebaseUser.uid,
        name: data.fullName || data.name || fallbackName,
        email: firebaseUser.email || "",
        phone: data.phone || "",
        role: data.role || null,
        token,
        isVerified: firebaseUser.emailVerified,
        isApproved: data.isApproved ?? (data.role !== "provider"),
      };
    }
    console.warn("[loadProfile] no doc found at all — returning role: null");
  } catch (err) {
    console.error("[loadProfile] Firestore error:", err);
  }

  return {
    uid: firebaseUser.uid,
    name: fallbackName,
    email: firebaseUser.email || "",
    role: null,
    token,
    isVerified: firebaseUser.emailVerified,
    isApproved: true,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const profile = await loadProfile(fbUser);
        setUser(profile);
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const refreshUser = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (fbUser) {
      await fbUser.reload();
      const profile = await loadProfile(fbUser);
      setUser(profile);
    }
  }, []);

  const login = useCallback(async (
    email: string,
    password: string,
    _role?: UserRole
  ): Promise<{ success: boolean; role?: UserRole; isApproved?: boolean; error?: string }> => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      
      // Load Firestore profile
      const profile = await loadProfile(cred.user);
      
      // Even if Firestore profile fails, we have the Firebase user
      const role: UserRole = profile?.role ?? null;
      const isApproved = profile?.isApproved ?? true;
      
      if (profile) setUser(profile);
      
      // Log login (fire and forget — don't let this block login)
      setDoc(doc(db, "loginLogs", `${cred.user.uid}_${Date.now()}`), {
        uid: cred.user.uid,
        email,
        timestamp: serverTimestamp(),
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
      }).catch(() => {});
      
      return { success: true, role, isApproved };
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? "";
      const msg  = (err as { message?: string }).message ?? "";
      console.error("[login] Firebase error:", code, msg);
      
      // Firebase v9+ uses auth/invalid-credential for wrong email/password
      // Older versions use auth/user-not-found + auth/wrong-password
      if (
        code === "auth/invalid-credential" ||
        code === "auth/user-not-found" ||
        code === "auth/wrong-password" ||
        code === "auth/invalid-email"
      ) {
        return { success: false, error: "Incorrect email or password. Please check and try again." };
      }
      if (code === "auth/too-many-requests") {
        return { success: false, error: "Too many failed attempts. Please wait a few minutes." };
      }
      if (code === "auth/network-request-failed") {
        return { success: false, error: "Network error. Please check your internet connection." };
      }
      if (code === "auth/user-disabled") {
        return { success: false, error: "This account has been disabled. Contact support." };
      }
      // Show the real error code in all other cases so it's debuggable
      return { success: false, error: `Login failed (${code || "unknown"}). Please try again.` };
    }
  }, []);

  const register = useCallback(async (
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone = "",
    category = "",
    providerData: Record<string, unknown> = {}
  ): Promise<{ success: boolean; role?: UserRole; error?: string }> => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: fullName });
      await sendEmailVerification(cred.user);

      const userData: Record<string, unknown> = {
        uid: cred.user.uid,
        fullName,
        email,
        phone,
        role,
        category,
        isVerified: false,
        createdAt: serverTimestamp(),
      };

      if (role === "provider") {
        userData.isApproved = false;
        userData.isActive = false;
        userData.experience = providerData.experience ?? 0;
        userData.workDescription = providerData.workDescription ?? "";
        userData.previousWork = providerData.previousWork ?? "";
        userData.documentUrl = providerData.documentUrl ?? "";
        userData.services = providerData.services ?? {};
        userData.rating = 0;
        userData.reviewCount = 0;
        userData.completedJobs = 0;
        await setDoc(doc(db, "pendingProviders", cred.user.uid), {
          ...userData,
          status: "pending",
        });
      } else {
        userData.isApproved = true;
      }

      await setDoc(doc(db, "users", cred.user.uid), userData);
      const token = await cred.user.getIdToken();
      setUser({
        uid: cred.user.uid,
        name: fullName,
        email,
        role,
        token,
        isVerified: false,
        isApproved: role !== "provider",
      });
      return { success: true, role };
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code === "auth/email-already-in-use") {
        return { success: false, error: "This email is already registered." };
      }
      return { success: false, error: "Registration failed. Please try again." };
    }
  }, []);

  const forgotPassword = useCallback(async (
    email: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      // actionCodeSettings ensures the reset link works correctly
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
      return { success: true };
    } catch (err: unknown) {
      const code    = (err as { code?: string }).code    || "";
      const message = (err as { message?: string }).message || "";
      console.error("[forgotPassword] Firebase error:", code, message);

      if (code === "auth/user-not-found" || code === "auth/invalid-email") {
        // For security, don't reveal if email exists — show generic success
        // BUT during development surface it so you can debug
        return { success: false, error: `No account found with this email address. (${code})` };
      }
      if (code === "auth/too-many-requests") {
        return { success: false, error: "Too many requests. Please wait a few minutes and try again." };
      }
      if (code === "auth/network-request-failed") {
        return { success: false, error: "Network error. Please check your internet connection." };
      }
      if (code === "auth/operation-not-allowed") {
        return { success: false, error: "Password reset is not enabled. Please contact support. (auth/operation-not-allowed)" };
      }
      // Surface the raw error in dev so it's visible
      return { success: false, error: `Reset email failed: ${code || message || "Unknown error"}` };
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      role: user?.role ?? null,
      login,
      register,
      logout,
      forgotPassword,
      refreshUser,
      isAuthenticated: !!user,
      loading,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
