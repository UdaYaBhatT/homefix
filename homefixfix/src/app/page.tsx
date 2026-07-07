"use client";
import { useSiteStats } from "@/lib/useSiteStats";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, Star, Clock, Shield, CheckCircle, ChevronRight, Wrench, Zap, Paintbrush2, Sparkles, Phone, Mail, MapPin, ArrowRight, Menu, X, User, Calendar, LogOut, BookOpen } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import ChatWidget from "@/components/ChatWidget";
import NotificationBell from "@/components/NotificationBell";

const SLIDES = ["/Images/slide1.jpg","/Images/slide2.jpg","/Images/slide3.jpg","/Images/slide5.jpg"];
const SERVICES = [
  { icon: Wrench,      title: "Plumbing",    desc: "Repairs, leaks, installations",  slug: "plumber",    color: "from-blue-500 to-blue-600",   bg: "bg-blue-50",  text: "text-blue-600"  },
  { icon: Zap,         title: "Electrical",  desc: "Wiring, panels, inspection",     slug: "electrical", color: "from-yellow-500 to-orange-500",bg: "bg-yellow-50",text: "text-yellow-600"},
  { icon: Paintbrush2, title: "Painting",    desc: "Interior & exterior painting",   slug: "painter",    color: "from-green-500 to-emerald-600", bg: "bg-green-50", text: "text-green-600" },
  { icon: Sparkles,    title: "Beautician",  desc: "Beauty & grooming at home",      slug: "beautician", color: "from-pink-500 to-rose-600",    bg: "bg-pink-50",  text: "text-pink-600"  },
];

const FEATURED = [
  { cat: "Plumbing",   title: "Emergency Repair",      price: 1500, img: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format", slug:"plumber",   category:"plumbing"   },
  { cat: "Electrical", title: "Panel Upgrade",          price: 2500, img: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&auto=format", slug:"electrical",category:"electrical"  },
  { cat: "Painting",   title: "Interior Wall Painting", price: 3000, img: "https://images.unsplash.com/photo-1562259929-b4e1fd3aef09?w=600&auto=format", slug:"painter",   category:"painting"   },
  { cat: "Beautician", title: "Bridal Makeup",          price: 5000, img: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=600&auto=format", slug:"beautician",category:"beautician" },
  { cat: "Plumbing",   title: "Drain Cleaning",         price: 800,  img: "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=600&auto=format", slug:"plumber",   category:"plumbing"   },
  { cat: "Electrical", title: "Home Inspection",        price: 1200, img: "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=600&auto=format", slug:"electrical",category:"electrical"  },
];

function Navbar() {
  const [scrolled, setScrolled]   = useState(false);
  const [menuOpen, setMenuOpen]   = useState(false);
  const [dropOpen, setDropOpen]   = useState(false);
  const [userPhoto, setUserPhoto] = useState<string>("");   // ← NEW
  const { user, isAuthenticated, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", h);
    return () => window.removeEventListener("scroll", h);
  }, []);

  // ── Fetch live profile photo from Firestore ─────────────────────────────
  useEffect(() => {
    const uid = (user as any)?.uid || (user as any)?.id;
    if (!uid) { setUserPhoto(""); return; }
    import("firebase/firestore").then(({ doc, getDoc }) => {
      import("@/lib/firebase").then(({ db }) => {
        getDoc(doc(db, "users", uid)).then(snap => {
          if (snap.exists()) {
            const data = snap.data();
            setUserPhoto(data.profileImage || data.photoUrl || data.avatar || "");
          }
        }).catch(() => {});
      });
    });
  }, [(user as any)?.uid, (user as any)?.id]);

  const firstName = user?.name?.split(" ")[0] || "User";
  const avatarLetter = user?.name?.[0]?.toUpperCase() || "U";

  // Reusable avatar — shows photo if available, else colored initial
  const AvatarEl = (size: "sm" | "md" = "sm") => {
    const dim = size === "sm" ? "w-8 h-8 text-sm" : "w-10 h-10 text-base";
    return (
      <div className={`${dim} bg-blue-600 rounded-full flex items-center justify-center text-white font-bold overflow-hidden shrink-0`}>
        {userPhoto
          ? <img src={userPhoto} alt={firstName} className="w-full h-full object-cover" />
          : avatarLetter
        }
      </div>
    );
  };

  return (
    <header className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${scrolled ? "bg-white shadow-md border-b-2 border-blue-600" : "bg-white/95 backdrop-blur"}`}>
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-1 shrink-0">
          <Image src="/Images/logo.png" alt="Logo" width={46} height={46} className="object-contain" />
          <span className="text-xl font-black text-gray-900 leading-none">Home<span className="text-blue-600">Fix.</span></span>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {[["/#services","Services"],["/#howitworks","How It Works"],["/About","About"],["/serviceproviders","Providers"]].map(([h,l])=>(
            <Link key={h} href={h} className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors">{l}</Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              <NotificationBell />
              <div className="relative">
                <button
                  onClick={() => setDropOpen(!dropOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-gray-50 border border-transparent hover:border-gray-200 transition-all"
                >
                  {AvatarEl("sm")}
                  <span className="text-sm font-medium text-gray-700">{firstName}</span>
                </button>

                {dropOpen && (
                  <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-50">
                    {/* Dropdown header with photo */}
                    <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 mb-1">
                      {AvatarEl("md")}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-900 truncate">{firstName}</p>
                        <p className="text-xs text-gray-400 truncate">{user?.email || ""}</p>
                      </div>
                    </div>

                    {[
                      ["/profile",   "My Profile",      <User className="w-4 h-4"/>],
                      ["/mybookings","My Bookings",      <BookOpen className="w-4 h-4"/>],
                      ...(user?.role === "admin" ? [["/admin","Admin Dashboard",<Shield className="w-4 h-4"/>]] : []),
                    ].map(([href, label, icon]: any) => (
                      <Link key={href} href={href} onClick={()=>setDropOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
                        <span className="text-gray-400">{icon}</span>{label}
                      </Link>
                    ))}
                    <div className="my-1 border-t border-gray-100" />
                    <button
                      onClick={async()=>{
                        await logout();
                        setUserPhoto("");
                        router.push("/");
                        setDropOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="w-4 h-4" />Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <Link href="/login" className="text-sm font-semibold text-gray-600 hover:text-blue-600 transition-colors px-4 py-2 rounded-xl hover:bg-gray-50">Sign In</Link>
              <Link href="/signup" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm">Get Started</Link>
            </>
          )}
        </div>

        <button className="md:hidden p-2 rounded-lg hover:bg-gray-100" onClick={()=>setMenuOpen(!menuOpen)}>
          {menuOpen ? <X className="w-5 h-5"/> : <Menu className="w-5 h-5"/>}
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 px-4 py-4 space-y-1">
          {[["/#services","Services"],["/#howitworks","How It Works"],["/About","About"],["/serviceproviders","Providers"]].map(([h,l])=>(
            <Link key={h} href={h} onClick={()=>setMenuOpen(false)} className="block py-2 text-sm font-medium text-gray-700 hover:text-blue-600">{l}</Link>
          ))}
          <div className="pt-2 border-t border-gray-100 mt-2">
            {isAuthenticated ? (
              <>
                {/* Mobile user info with photo */}
                <div className="flex items-center gap-3 py-3 px-3 bg-gray-50 rounded-xl mb-2">
                  {AvatarEl("md")}
                  <div>
                    <p className="text-sm font-bold text-gray-800">{firstName}</p>
                    <p className="text-xs text-gray-400">{user?.email || ""}</p>
                  </div>
                </div>
                <Link href="/profile"    onClick={()=>setMenuOpen(false)} className="block py-2 text-sm text-gray-700">My Profile</Link>
                <Link href="/mybookings" onClick={()=>setMenuOpen(false)} className="block py-2 text-sm text-gray-700">My Bookings</Link>
                {user?.role==="admin" && <Link href="/admin" onClick={()=>setMenuOpen(false)} className="block py-2 text-sm text-gray-700">Admin</Link>}
                <button onClick={async()=>{await logout();setUserPhoto("");setMenuOpen(false);}} className="block py-2 text-sm text-red-600">Sign Out</button>
              </>
            ) : (
              <>
                <Link href="/login"  onClick={()=>setMenuOpen(false)} className="block py-2 text-sm font-semibold text-blue-600">Sign In</Link>
                <Link href="/signup" onClick={()=>setMenuOpen(false)} className="block py-2 text-sm font-semibold text-blue-600">Get Started</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function Hero() {
  const [slide, setSlide] = useState(0);
  const [search, setSearch] = useState("");
  const { stats } = useSiteStats();
  const router = useRouter();

  useEffect(()=>{
    const t = setInterval(()=>setSlide(p=>(p+1)%SLIDES.length),4000);
    return ()=>clearInterval(t);
  },[]);

  const handleSearch = () => {
    const q = search.trim().toLowerCase();
    if(!q) return;
    if(q.includes("plumb")||q.includes("pipe")||q.includes("water")||q.includes("tap")) return router.push("/services/plumber");
    if(q.includes("electr")||q.includes("wir")||q.includes("light")||q.includes("power")) return router.push("/services/electrical");
    if(q.includes("paint")||q.includes("wall")||q.includes("color")) return router.push("/services/painter");
    if(q.includes("beauty")||q.includes("hair")||q.includes("makeup")||q.includes("salon")) return router.push("/services/beautician");
    router.push(`/services/plumber?search=${encodeURIComponent(search)}`);
  };

  return (
    <section className="relative min-h-[92vh] flex items-center pt-16 overflow-hidden">
      {SLIDES.map((src,i)=>(
        <div key={i} className={`absolute inset-0 transition-opacity duration-1000 ${slide===i?"opacity-100":"opacity-0"}`}>
          <Image src={src} alt="" fill className="object-cover" priority={i===0} />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-gray-950/90 via-gray-900/75 to-transparent" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 py-20 w-full">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 bg-blue-600/20 border border-blue-400/40 backdrop-blur px-4 py-2 rounded-full text-blue-300 text-sm font-semibold mb-6">
            <Shield className="w-4 h-4" /> Verified Professionals Only
          </div>
          <h1 className="text-5xl md:text-6xl font-black text-white leading-tight mb-6">
            Home Services<br /><span className="text-blue-400">Done Right.</span>
          </h1>
          <p className="text-gray-300 text-lg mb-8 leading-relaxed">
            Book trusted professionals for plumbing, electrical, painting & beauty services. Quality work, fair prices, every time.
          </p>

          <div className="flex bg-white rounded-2xl overflow-hidden shadow-2xl mb-10">
            <div className="flex items-center px-4 flex-1">
              <Search className="w-5 h-5 text-gray-400 mr-3 shrink-0" />
              <input
                value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleSearch()}
                placeholder="Search: plumbing, electrical, painting…"
                className="w-full py-4 text-sm text-gray-900 outline-none placeholder-gray-400 bg-transparent"
              />
            </div>
            <button onClick={handleSearch} className="px-6 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-colors">Search</button>
          </div>

          <div className="flex flex-wrap gap-6">
            {[
              { val: stats.verifiedProfessionals, label: "Verified Experts" },
              { val: stats.completedServices,     label: "Jobs Completed"   },
              { val: stats.averageRating + "★",  label: "Average Rating"   },
            ].map(({val,label})=>(
              <div key={label} className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl px-5 py-3">
                <div className="text-2xl font-black text-white">{val}</div>
                <div className="text-gray-300 text-xs mt-0.5">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function ServicesSection() {
  return (
    <section id="services" className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="text-center mb-12">
          <p className="text-blue-600 font-bold text-sm uppercase tracking-widest mb-2">What We Offer</p>
          <h2 className="text-4xl font-black text-gray-900 mb-3">Our Services</h2>
          <p className="text-gray-500 max-w-xl mx-auto">Professional home services available at your doorstep across Kathmandu Valley</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {SERVICES.map((s)=>(
            <Link key={s.slug} href={`/services/${s.slug}`} className="group bg-white rounded-3xl p-6 shadow-sm hover:shadow-xl border border-gray-100 hover:border-blue-200 transition-all duration-300">
              <div className={`w-14 h-14 ${s.bg} rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform`}>
                <s.icon className={`w-7 h-7 ${s.text}`} />
              </div>
              <h3 className="font-black text-gray-900 text-lg mb-1">{s.title}</h3>
              <p className="text-gray-500 text-sm mb-4">{s.desc}</p>
              <div className={`flex items-center gap-1 text-sm font-bold ${s.text} group-hover:gap-2 transition-all`}>
                View Providers <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedSection() {
  const router = useRouter();
  const handleBook = (s: typeof FEATURED[0]) => router.push(`/services/${s.slug}`);

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between mb-12">
          <div>
            <p className="text-blue-600 font-bold text-sm uppercase tracking-widest mb-2">Popular Picks</p>
            <h2 className="text-4xl font-black text-gray-900">Featured Services</h2>
          </div>
          <Link href="/services/plumber" className="hidden md:flex items-center gap-1 text-sm font-semibold text-blue-600 hover:gap-2 transition-all">
            See all <ChevronRight className="w-4 h-4"/>
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURED.map((s,i)=>(
            <div key={i} className="group bg-white rounded-3xl overflow-hidden border border-gray-100 hover:shadow-xl hover:border-blue-100 transition-all duration-300">
              <div className="relative h-48 overflow-hidden">
                <Image src={s.img} alt={s.title} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                <span className="absolute top-3 left-3 bg-white/95 text-gray-800 text-xs font-bold px-3 py-1 rounded-full">{s.cat}</span>
                <span className="absolute bottom-3 right-3 bg-blue-600 text-white text-sm font-black px-3 py-1 rounded-full">Rs. {s.price}</span>
              </div>
              <div className="p-5">
                <h3 className="font-black text-gray-900 text-base mb-3">{s.title}</h3>
                <button onClick={()=>handleBook(s)} className="w-full py-3 bg-gray-900 hover:bg-blue-600 text-white text-sm font-bold rounded-xl transition-all duration-200">
                  View Service & Book
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="howitworks" className="py-20 bg-gradient-to-br from-blue-600 to-indigo-700 relative overflow-hidden">
      <div className="absolute inset-0 opacity-10" style={{backgroundImage:"radial-gradient(circle,white 1px,transparent 1px)",backgroundSize:"30px 30px"}} />
      <div className="relative max-w-7xl mx-auto px-4">
        <div className="text-center mb-14">
          <p className="text-blue-200 font-bold text-sm uppercase tracking-widest mb-2">Simple Process</p>
          <h2 className="text-4xl font-black text-white mb-3">How It Works</h2>
          <p className="text-blue-100 max-w-lg mx-auto">Get professional help at home in just 3 steps</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            { n:"01", icon:Search,       title:"Search & Choose",  desc:"Browse services and find the right professional for your need"    },
            { n:"02", icon:Calendar,     title:"Book & Schedule",  desc:"Pick your date and time, confirm your location and requirements"  },
            { n:"03", icon:CheckCircle,  title:"Relax & Enjoy",    desc:"Sit back while our verified expert completes your task perfectly" },
          ].map(({n,icon:Icon,title,desc})=>(
            <div key={n} className="text-center">
              <div className="relative inline-block mb-6">
                <div className="w-20 h-20 bg-white/10 border-2 border-white/30 rounded-3xl flex items-center justify-center mx-auto">
                  <Icon className="w-9 h-9 text-white" />
                </div>
                <span className="absolute -top-2 -right-2 w-8 h-8 bg-white text-blue-600 font-black text-xs rounded-full flex items-center justify-center shadow-lg">{n}</span>
              </div>
              <h3 className="text-xl font-black text-white mb-3">{title}</h3>
              <p className="text-blue-100 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function RealProviders() {
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    import("firebase/firestore").then(({ collection, query, where, getDocs, doc, updateDoc }) => {
      import("@/lib/firebase").then(({ db }) => {
        const q = query(
          collection(db, "users"),
          where("role", "==", "provider"),
          where("isApproved", "==", true)
        );
        getDocs(q).then(async (snap) => {
          const raw = snap.docs.slice(0, 6).map(d => ({ uid: d.id, ...d.data() }));
          const withLiveRatings = await Promise.all(
            raw.map(async (p: any) => {
              try {
                const fbSnap = await getDocs(
                  query(collection(db, "feedback"), where("providerId", "==", p.uid))
                );
                const allRatings = fbSnap.docs.map((d: any) => d.data().rating || 0);
                const count = allRatings.length;
                const avg = count > 0
                  ? parseFloat((allRatings.reduce((s: number, r: number) => s + r, 0) / count).toFixed(1))
                  : 0;
                if (count !== p.reviewCount || avg !== p.rating) {
                  await updateDoc(doc(db, "users", p.uid), { reviewCount: count, rating: avg }).catch(() => {});
                }
                return { ...p, liveRating: count > 0 ? avg : null, liveCount: count };
              } catch {
                return { ...p, liveRating: null, liveCount: 0 };
              }
            })
          );
          setProviders(withLiveRatings);
        }).catch(() => []).finally(() => setLoading(false));
      });
    }).catch(() => setLoading(false));
  }, []);

  if (loading) return (
    <section className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 text-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
      </div>
    </section>
  );

  if (providers.length === 0) return null;

  return (
    <section className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between mb-12">
          <div>
            <p className="text-blue-600 font-bold text-sm uppercase tracking-widest mb-2">Meet the Experts</p>
            <h2 className="text-4xl font-black text-gray-900">Top Professionals</h2>
          </div>
          <Link href="/serviceproviders" className="hidden md:flex items-center gap-1 text-sm font-semibold text-blue-600 hover:gap-2 transition-all">
            View all <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {providers.map((p: any) => {
            const uid = p.uid || p.id || "";
            const photo = p.profileImage || p.photoUrl || p.avatar || "";
            const displayName = p.fullName || p.name || "Provider";
            const displayRating = p.liveRating ?? p.rating ?? 0;
            const displayCount  = p.liveCount  ?? p.reviewCount ?? 0;

            const CAT_COLORS: Record<string, string> = {
              plumbing:   "bg-blue-50 text-blue-700",
              electrical: "bg-yellow-50 text-yellow-700",
              painting:   "bg-green-50 text-green-700",
              beautician: "bg-pink-50 text-pink-700",
            };
            const catStyle = CAT_COLORS[p.category] || "bg-gray-100 text-gray-600";

            const handleBook = () => {
              if (!isAuthenticated) return router.push(
                `/login?redirect=/services/${p.category === "plumbing" ? "plumber" : p.category === "painting" ? "painter" : p.category}`
              );
              router.push(`/book?service=${encodeURIComponent(p.category + " service")}&category=${p.category}&providerId=${uid}&price=${p.hourlyRate || 500}`);
            };

            return (
              <div key={uid} className="bg-white rounded-3xl border border-gray-100 p-6 hover:shadow-lg hover:border-blue-100 transition-all">
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-14 h-14 rounded-2xl bg-blue-100 flex items-center justify-center font-black text-blue-700 text-xl overflow-hidden shrink-0 border-2 border-blue-50">
                    {photo
                      ? <img src={photo} alt={displayName} className="w-full h-full object-cover" />
                      : <span>{displayName[0].toUpperCase()}</span>
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-black text-gray-900 truncate">{displayName}</h3>
                      {p.isVerified && <CheckCircle className="w-4 h-4 text-blue-600 shrink-0" />}
                    </div>
                    <span className={`text-xs px-2.5 py-1 rounded-full font-semibold capitalize inline-block mt-1 ${catStyle}`}>
                      {p.category}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm text-gray-500 mb-3 flex-wrap">
                  <span className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span className="font-bold text-gray-800">
                      {displayRating > 0 ? Number(displayRating).toFixed(1) : "—"}
                    </span>
                    {displayCount > 0 && <span className="text-gray-400 text-xs">({displayCount})</span>}
                  </span>
                  <span className="flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5 text-green-500" />
                    {p.completedJobs || 0} jobs
                  </span>
                  {p.hourlyRate && <span>Rs. {p.hourlyRate}/hr</span>}
                </div>

                {(p.bio || p.workDescription) && (
                  <p className="text-sm text-gray-500 mb-4 line-clamp-2">{p.bio || p.workDescription}</p>
                )}

                <button onClick={handleBook} className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-colors">
                  View & Book
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-8 text-center md:hidden">
          <Link href="/serviceproviders" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600">
            View all professionals <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function WhyUs() {
  const { stats, loading } = useSiteStats();
  const cards = [
    { val: stats.verifiedProfessionals, label: "Verified Experts",  color: "bg-blue-600"    },
    { val: stats.completedServices,     label: "Jobs Completed",     color: "bg-gray-900"    },
    { val: stats.averageRating + "★",   label: "Average Rating",     color: "bg-emerald-600" },
    { val: "24/7",                      label: "Customer Support",   color: "bg-indigo-600"  },
  ];
  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <p className="text-blue-600 font-bold text-sm uppercase tracking-widest mb-3">Why HomeFix?</p>
            <h2 className="text-4xl font-black text-gray-900 mb-6 leading-tight">The Trusted Choice for<br />Home Services in Nepal</h2>
            <p className="text-gray-500 mb-8">We connect you with verified, background-checked professionals who deliver quality work with a satisfaction guarantee.</p>
            <div className="space-y-5">
              {[
                { icon:"🛡️", title:"Verified Professionals",   desc:"Every provider is background-checked and skill-tested"      },
                { icon:"⭐", title:"Quality Guaranteed",        desc:"Rate your service and get a refund if you're not satisfied" },
                { icon:"⚡", title:"Fast Response",             desc:"Get same-day service for urgent repairs and maintenance"     },
                { icon:"💰", title:"Transparent Pricing",       desc:"No hidden fees — see the price before you book"            },
              ].map(({icon,title,desc})=>(
                <div key={title} className="flex items-start gap-4">
                  <div className="w-11 h-11 bg-blue-50 rounded-2xl flex items-center justify-center text-xl shrink-0">{icon}</div>
                  <div><p className="font-bold text-gray-900">{title}</p><p className="text-sm text-gray-500">{desc}</p></div>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {cards.map(({val,label,color})=>(
              <div key={label} className={`${color} rounded-3xl p-8 text-white`}>
                <div className={`text-4xl font-black mb-2 ${loading ? "opacity-40 animate-pulse" : ""}`}>{val}</div>
                <div className="text-white/80 text-sm font-medium">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CTA() {
  const { isAuthenticated } = useAuth();
  return (
    <section className="py-20 bg-gray-900 relative overflow-hidden">
      <div className="absolute inset-0 opacity-5" style={{backgroundImage:"radial-gradient(circle,white 1px,transparent 1px)",backgroundSize:"40px 40px"}} />
      <div className="relative max-w-3xl mx-auto px-4 text-center">
        <h2 className="text-4xl md:text-5xl font-black text-white mb-5">Ready to Get Started?</h2>
        <p className="text-gray-400 text-lg mb-8">Book your first service today and see why thousands of households trust HomeFix.</p>
        <div className="flex flex-wrap gap-4 justify-center">
          <Link href={isAuthenticated ? "#hero" : "/signup"} className="px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-2xl transition-colors text-base shadow-lg shadow-blue-900/40">
            {isAuthenticated ? "Browse Services" : "Get Started Free"}
          </Link>
          <Link href="/About#contact" className="px-8 py-4 border-2 border-white/20 hover:border-white/40 text-white font-bold rounded-2xl transition-colors text-base">
            Contact Us
          </Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-gray-950 text-white py-14">
      <div className="max-w-7xl mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-1 mb-3">
              <Image src="/Images/logo.png" alt="Logo" width={40} height={40} className="object-contain" />
              <span className="text-xl font-black text-white leading-none">Home<span className="text-blue-400">Fix.</span></span>
            </Link>
            <p className="text-gray-500 text-sm">Trusted home services in Kathmandu Valley.</p>
          </div>
          {[
            { title:"Services",  links:[["Plumbing","/services/plumber"],["Electrical","/services/electrical"],["Painting","/services/painter"],["Beautician","/services/beautician"]] },
            { title:"Company",   links:[["About Us","/About"],["How It Works","/#howitworks"],["Our Team","/About#team"],["Contact","/About#contact"]] },
            { title:"Account",   links:[["Sign In","/login"],["Sign Up","/signup"],["My Bookings","/mybookings"],["Profile","/profile"]] },
          ].map(({title,links})=>(
            <div key={title}>
              <p className="font-black text-white text-sm mb-4 uppercase tracking-wider">{title}</p>
              <ul className="space-y-2">
                {links.map(([l,h])=><li key={l}><Link href={h} className="text-gray-500 text-sm hover:text-white transition-colors">{l}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-800 pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-gray-600 text-sm">© {new Date().getFullYear()} HomeFix. All rights reserved.</p>
          <div className="flex items-center gap-4 text-gray-600 text-sm">
            <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5"/>+977 9806488126</span>
            <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5"/>support@homefix.com</span>
            <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5"/>Lalitpur, Nepal</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <Hero />
      <ServicesSection />
      <FeaturedSection />
      <HowItWorks />
      <RealProviders />
      <WhyUs />
      <CTA />
      <Footer />
      <ChatWidget />
    </main>
  );
}