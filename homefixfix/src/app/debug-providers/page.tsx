"use client";
import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import SharedNavbar from "@/components/SharedNavbar";

export default function DebugProviders() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDocs(collection(db, "users")).then(snap => {
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }).catch(e => { console.error(e); setLoading(false); });
  }, []);

  const providers = users.filter(u => u.role === "provider");
  const others = users.filter(u => u.role !== "provider");

  return (
    <div className="min-h-screen bg-gray-100">
      <SharedNavbar />
      <div className="max-w-5xl mx-auto p-6">
        <h1 className="text-2xl font-black mb-2">🔍 Firebase Debug — Users Collection</h1>
        <p className="text-gray-500 mb-6 text-sm">This page reads ALL users directly from Firestore to show you exactly what fields exist.</p>

        {loading && <p className="text-gray-500 animate-pulse">Loading from Firestore...</p>}

        <h2 className="text-lg font-bold mb-3 text-green-700">✅ Accounts with role="provider" ({providers.length})</h2>
        {providers.length === 0 && !loading && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 text-red-700 font-semibold">
            ❌ No users found with role="provider" — check the field names below in "Other users"
          </div>
        )}
        <div className="space-y-3 mb-8">
          {providers.map(u => (
            <div key={u.id} className="bg-white rounded-2xl p-4 border border-green-100 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-bold">provider</span>
                <span className="font-bold text-gray-900">{u.fullName || u.name || u.email || u.id}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                {Object.entries(u).map(([k, v]) => (
                  <div key={k} className="flex gap-2 text-xs">
                    <span className="text-gray-400 font-mono w-32 shrink-0">{k}:</span>
                    <span className={`break-all ${["category","role","isApproved"].includes(k) ? "font-bold text-blue-700" : "text-gray-800"}`}>
                      {typeof v === "object" ? JSON.stringify(v) : String(v ?? "—")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <h2 className="text-lg font-bold mb-3 text-gray-500">👥 Other users — non-provider ({others.length})</h2>
        <div className="space-y-2">
          {others.map(u => (
            <div key={u.id} className="bg-white rounded-xl p-3 border border-gray-100 text-sm flex flex-wrap gap-4 items-center">
              <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-xs font-bold">{u.role || "⚠️ no role"}</span>
              <span className="font-semibold">{u.fullName || u.name || u.email || u.id}</span>
              <span className="text-gray-400 text-xs">category: <b className="text-blue-700">{u.category || "—"}</b></span>
              <span className="text-gray-400 text-xs">isApproved: <b>{String(u.isApproved ?? "—")}</b></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
