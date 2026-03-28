/**
 * useSiteStats — Smart hybrid stats system
 * 
 * Priority order:
 * 1. If admin has set a custom override for a stat → show that
 * 2. Otherwise → show real live Firestore count
 * 
 * Admin can override any individual stat independently.
 * Overrides are stored in Firestore: settings/siteStats
 */
"use client";
import { useEffect, useState } from "react";
import { collection, query, where, getDocs, getCountFromServer, doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

export interface SiteStats {
  verifiedProfessionals: string;
  completedServices:     string;
  averageRating:         string;
  customerSupport:       string;
}

export interface LiveCounts {
  verifiedProfessionals: number;
  completedServices:     number;
  averageRating:         number;
}

export function useSiteStats(): { stats: SiteStats; loading: boolean } {
  const [stats,   setStats]   = useState<SiteStats>({ verifiedProfessionals: "...", completedServices: "...", averageRating: "...", customerSupport: "24/7" });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        // Fetch live counts first — these work with public rules
        const provSnap = await getCountFromServer(query(collection(db, "users"), where("role", "==", "provider"), where("isApproved", "==", true)));
        const liveProviders = provSnap.data().count;

        // Bookings and feedback require auth — gracefully skip if not allowed
        let liveBookings = 0;
        let liveRating = 0;
        try {
          const [bookSnap, fbSnap] = await Promise.all([
            getCountFromServer(query(collection(db, "bookings"), where("status", "==", "completed"))),
            getDocs(collection(db, "feedback")),
          ]);
          liveBookings = bookSnap.data().count;
          let ratingSum = 0, ratingCount = 0;
          fbSnap.forEach(d => {
            const r = d.data().rating;
            if (typeof r === "number" && r > 0) { ratingSum += r; ratingCount++; }
          });
          liveRating = ratingCount > 0 ? parseFloat((ratingSum / ratingCount).toFixed(1)) : 0;
        } catch {
          // not logged in — skip bookings/feedback counts
        }

        // Settings override — gracefully skip if not allowed
        let o: Record<string, string> = {};
        try {
          const overrideSnap = await getDoc(doc(db, "settings", "siteStats"));
          if (overrideSnap.exists()) o = overrideSnap.data() as Record<string, string>;
        } catch {
          // not logged in — no override
        }

        setStats({
          verifiedProfessionals: o.verifiedProfessionals_override || (liveProviders > 0 ? `${liveProviders}` : "0"),
          completedServices:     o.completedServices_override     || (liveBookings  > 0 ? `${liveBookings}`  : "0"),
          averageRating:         o.averageRating_override         || (liveRating    > 0 ? `${liveRating}`    : "—"),
          customerSupport:       o.customerSupport_override       || "24/7",
        });
      } catch (err) {
        console.error("useSiteStats:", err);
        setStats({ verifiedProfessionals: "—", completedServices: "—", averageRating: "—", customerSupport: "24/7" });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return { stats, loading };
}

/**
 * Fetch just the raw live counts (used by admin dashboard to show real numbers)
 */
export async function fetchLiveCounts(): Promise<LiveCounts> {
  const [provSnap, bookSnap, fbSnap] = await Promise.all([
    getCountFromServer(query(collection(db, "users"), where("role", "==", "provider"), where("isApproved", "==", true))),
    getCountFromServer(query(collection(db, "bookings"), where("status", "==", "completed"))),
    getDocs(collection(db, "feedback")),
  ]);
  let ratingSum = 0, ratingCount = 0;
  fbSnap.forEach(d => {
    const r = d.data().rating;
    if (typeof r === "number" && r > 0) { ratingSum += r; ratingCount++; }
  });
  return {
    verifiedProfessionals: provSnap.data().count,
    completedServices:     bookSnap.data().count,
    averageRating:         ratingCount > 0 ? parseFloat((ratingSum / ratingCount).toFixed(1)) : 0,
  };
}

/**
 * useProviderCategoryCounts — for About page progress bars
 */
export interface CategoryCount { name: string; category: string; count: number; percentage: number; }

const CATEGORIES = [
  { name: "Plumbing Experts", category: "plumbing"   },
  { name: "Electricians",     category: "electrical" },
  { name: "Painters",         category: "painting"   },
  { name: "Beauticians",      category: "beautician" },
];

export function useProviderCategoryCounts(): { counts: CategoryCount[]; loading: boolean } {
  const [counts,  setCounts]  = useState<CategoryCount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all(
      CATEGORIES.map(c =>
        getCountFromServer(query(collection(db, "users"), where("role", "==", "provider"), where("category", "==", c.category), where("isApproved", "==", true)))
          .then(snap => ({ ...c, count: snap.data().count }))
          .catch(() => ({ ...c, count: 0 }))
      )
    ).then(results => {
      const max = Math.max(...results.map(r => r.count), 1);
      setCounts(results.map(r => ({ ...r, percentage: Math.round((r.count / max) * 100) })));
    }).finally(() => setLoading(false));
  }, []);

  return { counts, loading };
}
