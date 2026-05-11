import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import {
  LogOut, Bell,
  Home, Activity, MapPin, Utensils, Users,
  BookOpen, AlertTriangle, Pill, BarChart2,
  ShoppingBag, Leaf, FileText, Settings,
} from "lucide-react";

const ROLE_LABELS = {
  community_member:   "Community Member",
  school_coordinator: "School Coordinator",
  clinic_admin:       "Clinic Admin",
  market_vendor:      "Market Vendor",
  traditional_healer: "Traditional Healer",
  district_officer:   "District Officer",
  system_admin:       "System Admin",
};

const MOBILE_NAV = {
  community_member: [
    { icon: Home,          label: "Home" },
    { icon: Activity,      label: "Symptoms" },
    { icon: MapPin,        label: "Find Care" },
    { icon: Utensils,      label: "Nutrition" },
    { icon: Users,         label: "Family" },
  ],
  school_coordinator: [
    { icon: Home,          label: "Home" },
    { icon: BookOpen,      label: "Reports" },
    { icon: AlertTriangle, label: "Alerts" },
    { icon: Utensils,      label: "Nutrition" },
  ],
  clinic_admin: [
    { icon: Home,          label: "Home" },
    { icon: Pill,          label: "Medicines" },
    { icon: Users,         label: "Queue" },
    { icon: BarChart2,     label: "Reports" },
    { icon: AlertTriangle, label: "Alerts" },
  ],
  market_vendor: [
    { icon: Home,          label: "Home" },
    { icon: ShoppingBag,   label: "Stock" },
    { icon: Utensils,      label: "Nutrition" },
    { icon: BarChart2,     label: "Prices" },
  ],
  traditional_healer: [
    { icon: Home,          label: "Home" },
    { icon: Leaf,          label: "Remedies" },
    { icon: Users,         label: "Patients" },
    { icon: BookOpen,      label: "Notes" },
  ],
  district_officer: [
    { icon: Home,          label: "Home" },
    { icon: MapPin,        label: "Districts" },
    { icon: AlertTriangle, label: "Alerts" },
    { icon: FileText,      label: "Reports" },
    { icon: BarChart2,     label: "Data" },
  ],
  system_admin: [
    { icon: Home,          label: "Home" },
    { icon: Users,         label: "Users" },
    { icon: BarChart2,     label: "Reports" },
    { icon: Settings,      label: "Settings" },
  ],
};

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [onlineStatus, setOnlineStatus] = useState(navigator.onLine ? "online" : "offline");
  const [notifCount, setNotifCount]       = useState(0);
  const [notifOpen,  setNotifOpen]        = useState(false);
  const [notifications, setNotifications] = useState([]);
  const bellRef = useRef(null);

  useEffect(() => {
    const handleOffline = () => setOnlineStatus("offline");
    const handleOnline = () => {
      setOnlineStatus("back-online");
      setTimeout(() => setOnlineStatus("online"), 3000);
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  // Poll unread count every 60 seconds
  useEffect(() => {
    if (!user) return;
    const fetchCount = () =>
      api.get("/notifications/count").then(r => setNotifCount(r.data.count)).catch(() => {});
    fetchCount();
    const id = setInterval(fetchCount, 60000);
    return () => clearInterval(id);
  }, [user]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!notifOpen) return;
    const handle = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [notifOpen]);

  const openNotifications = async () => {
    if (notifOpen) { setNotifOpen(false); return; }
    setNotifOpen(true);
    try {
      const r = await api.get("/notifications");
      setNotifications(r.data.slice(0, 10));
    } catch {}
  };

  const markAllRead = async () => {
    await api.post("/notifications/read-all").catch(() => {});
    setNotifCount(0);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
  };

  const markRead = async (n) => {
    if (n.is_read) return;
    await api.post(`/notifications/${n.id}/read`).catch(() => {});
    setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, is_read: 1 } : x));
    setNotifCount(prev => Math.max(0, prev - 1));
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const roleLabel = ROLE_LABELS[user?.role] ?? user?.role;
  const navItems  = MOBILE_NAV[user?.role] ?? [];

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "var(--gray-50)" }}>

      {/* ── Offline / back-online banner ── */}
      {onlineStatus === "offline" && (
        <div className="w-full text-center text-sm font-medium py-2 px-4" style={{ backgroundColor: "#f59e0b", color: "#1c1917" }}>
          You are offline. Some features may be limited.
        </div>
      )}
      {onlineStatus === "back-online" && (
        <div className="w-full text-center text-sm font-medium py-2 px-4" style={{ backgroundColor: "#16a34a", color: "#fff" }}>
          Back online. Syncing data...
        </div>
      )}

      {/* ── Top Navbar — 64px tall ── */}
      <header
        className="flex items-center justify-between px-4 flex-shrink-0"
        style={{ backgroundColor: "#1a6b3c", height: "64px" }}
      >
        {/* Left: logo */}
        <div className="flex items-center">
          <img
            src="/logo-navbar.png"
            alt="Umoyo Digital Shield"
            width={120}
            height={40}
            className="h-10 w-auto object-contain"
          />
        </div>

        {/* Right: user info + bell + logout */}
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-white text-sm font-semibold leading-tight">
              {user?.full_name}
            </p>
            <p className="text-green-200 text-xs">{roleLabel}</p>
          </div>

          {/* Notification bell */}
          <div className="relative" ref={bellRef}>
            <button
              onClick={openNotifications}
              className="relative flex items-center justify-center text-white/80 hover:text-white focus:text-white focus:outline-none focus:ring-2 focus:ring-white/50 focus:rounded transition-colors p-2 min-h-[44px] min-w-[44px]"
              title="Notifications"
            >
              <Bell size={20} />
              {notifCount > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center leading-none px-0.5"
                >
                  {notifCount > 99 ? "99+" : notifCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-full mt-1 w-80 bg-white rounded-lg shadow-xl border border-gray-100 z-50">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                  <span className="font-semibold text-gray-800 text-sm">Notifications</span>
                  <button
                    onClick={markAllRead}
                    className="text-xs text-green-700 hover:underline focus:outline-none"
                  >
                    Mark all as read
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-gray-50">
                  {notifications.length === 0 ? (
                    <p className="text-center text-gray-500 text-sm py-8">No notifications</p>
                  ) : (
                    notifications.map(n => (
                      <button
                        key={n.id}
                        onClick={() => markRead(n)}
                        className="w-full text-left px-4 py-3 hover:bg-gray-50 flex gap-3 items-start transition-colors"
                      >
                        <span
                          className={`mt-1.5 flex-shrink-0 w-2 h-2 rounded-full ${n.is_read ? "bg-transparent" : "bg-blue-500"}`}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{n.title}</p>
                          <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-xs text-gray-400 mt-1">{timeAgo(n.created_at)}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1 text-white/80 hover:text-white focus:text-white focus:outline-none focus:ring-2 focus:ring-white/50 focus:rounded transition-colors p-2 min-h-[44px] min-w-[44px] justify-center"
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {/* ── Page content ── */}
      <main className="flex-1 overflow-y-auto pb-20 md:pb-0">
        <div className="max-w-[640px] mx-auto px-4 py-4">
          {children}
        </div>
      </main>

      {/* ── Mobile bottom nav (hidden on md+) ── */}
      {navItems.length > 0 && (
        <nav className="bottom-nav md:hidden">
          {navItems.map(({ icon: Icon, label }) => (
            <button
              key={label}
              className="bottom-nav-item min-h-[44px] focus:outline-none focus:text-green-700"
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
