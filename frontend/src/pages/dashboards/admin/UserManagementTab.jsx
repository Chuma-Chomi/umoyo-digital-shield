import { useState, useEffect, useCallback } from "react";
import { Search, Loader2, ChevronLeft, ChevronRight, UserCheck, UserX, Key } from "lucide-react";
import api from "../../../utils/api";

const ROLES = [
  "community_member", "school_coordinator", "clinic_admin",
  "market_vendor", "traditional_healer", "district_officer", "system_admin",
];

const ROLE_LABEL = {
  community_member:   "Community",
  school_coordinator: "School Coordinator",
  clinic_admin:       "Clinic Admin",
  market_vendor:      "Market Vendor",
  traditional_healer: "Healer",
  district_officer:   "District Officer",
  system_admin:       "System Admin",
};

const ROLE_COLORS = {
  community_member:   { bg: "#dbeafe", text: "#1d4ed8" },
  school_coordinator: { bg: "#f3e8ff", text: "#7c3aed" },
  clinic_admin:       { bg: "#dcfce7", text: "#15803d" },
  market_vendor:      { bg: "#fff7ed", text: "#c2410c" },
  traditional_healer: { bg: "#fef9c3", text: "#a16207" },
  district_officer:   { bg: "#e0f2fe", text: "#0369a1" },
  system_admin:       { bg: "#fee2e2", text: "#b91c1c" },
};

function RoleBadge({ role }) {
  const c = ROLE_COLORS[role] || { bg: "var(--gray-100)", text: "var(--text)" };
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: c.bg, color: c.text }}>
      {ROLE_LABEL[role] || role}
    </span>
  );
}

function StatusBadge({ active }) {
  return active
    ? <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ background: "#dcfce7", color: "#15803d" }}>Active</span>
    : <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ background: "#fee2e2", color: "#b91c1c" }}>Inactive</span>;
}

function ResetPasswordModal({ user, onClose }) {
  const [pw, setPw]           = useState("");
  const [error, setError]     = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (pw.length < 8) { setError("At least 8 characters required."); return; }
    setLoading(true);
    setError("");
    try {
      await api.post(`/admin/users/${user.id}/reset-password`, { password: pw });
      setSuccess("Password reset successfully.");
      setPw("");
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
         style={{ background: "rgba(0,0,0,0.4)" }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
        <h3 className="text-base font-bold mb-1" style={{ color: "var(--text)" }}>
          Reset Password
        </h3>
        <p className="text-xs mb-4" style={{ color: "#9ab8a4" }}>
          Set a new temporary password for {user.full_name}
        </p>
        {error   && <p className="text-sm text-red-600 mb-2">{error}</p>}
        {success && <p className="text-sm text-green-600 mb-2">{success}</p>}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="password"
            placeholder="New password (min 8 chars)"
            value={pw}
            onChange={e => setPw(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-sm border outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          />
          <div className="flex gap-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "var(--gray-100)", color: "var(--text)" }}>
              Close
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold"
              style={{ background: "var(--green-primary)", color: "white" }}>
              {loading ? "Saving..." : "Set Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UserManagementTab() {
  const [users, setUsers]               = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState("");
  const [search, setSearch]             = useState("");
  const [roleFilter, setRoleFilter]     = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage]                 = useState(1);
  const [total, setTotal]               = useState(0);
  const [pages, setPages]               = useState(1);
  const [actionLoading, setActionLoading] = useState({});
  const [resetTarget, setResetTarget]   = useState(null);

  const LIMIT = 20;

  const loadUsers = useCallback((p = 1) => {
    setLoading(true);
    api.get(`/admin/users?page=${p}&limit=${LIMIT}`)
      .then(r => {
        setUsers(r.data.users);
        setTotal(r.data.total);
        setPages(r.data.pages);
        setPage(p);
      })
      .catch(() => setError("Failed to load users."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadUsers(1); }, [loadUsers]);

  useEffect(() => {
    if (!search.trim()) { loadUsers(1); return; }
    const timer = setTimeout(() => {
      setLoading(true);
      api.get(`/admin/users/search?q=${encodeURIComponent(search)}`)
        .then(r => { setUsers(r.data); setTotal(r.data.length); setPages(1); setPage(1); })
        .catch(() => setError("Search failed."))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, loadUsers]);

  const displayed = users.filter(u => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    if (statusFilter === "active"   && !u.is_active) return false;
    if (statusFilter === "inactive" &&  u.is_active) return false;
    return true;
  });

  async function toggleActive(user) {
    setActionLoading(a => ({ ...a, [`toggle_${user.id}`]: true }));
    try {
      const { data } = await api.put(`/admin/users/${user.id}/toggle-active`);
      setUsers(us => us.map(u => u.id === user.id ? { ...u, is_active: data.is_active } : u));
    } catch { setError("Failed to update user status."); }
    finally { setActionLoading(a => ({ ...a, [`toggle_${user.id}`]: false })); }
  }

  async function changeRole(user, role) {
    setActionLoading(a => ({ ...a, [`role_${user.id}`]: true }));
    try {
      await api.put(`/admin/users/${user.id}/role`, { role });
      setUsers(us => us.map(u => u.id === user.id ? { ...u, role } : u));
    } catch { setError("Failed to change role."); }
    finally { setActionLoading(a => ({ ...a, [`role_${user.id}`]: false })); }
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#9ab8a4" }} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or phone..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-sm outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          >
            <option value="all">All Roles</option>
            {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-sm outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <p className="text-xs" style={{ color: "#9ab8a4" }}>
        {search
          ? `${displayed.length} result${displayed.length !== 1 ? "s" : ""}`
          : `${total} total users`}
      </p>

      {/* User list */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
        </div>
      ) : displayed.length === 0 ? (
        <div className="umoyo-card py-10 text-center">
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No users found.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {displayed.map(user => (
            <div key={user.id} className="umoyo-card">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate" style={{ color: "var(--text)" }}>{user.full_name}</p>
                  <p className="text-xs" style={{ color: "#9ab8a4" }}>{user.phone}</p>
                  {(user.province_name || user.district_name) && (
                    <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
                      {[user.district_name, user.province_name].filter(Boolean).join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <RoleBadge role={user.role} />
                  <StatusBadge active={user.is_active} />
                </div>
              </div>

              {user.last_login && (
                <p className="text-xs mb-2" style={{ color: "#9ab8a4" }}>
                  Last login: {new Date(user.last_login).toLocaleDateString()}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => toggleActive(user)}
                  disabled={!!actionLoading[`toggle_${user.id}`]}
                  className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                  style={user.is_active
                    ? { background: "#fee2e2", color: "#b91c1c" }
                    : { background: "#dcfce7", color: "#15803d" }}
                >
                  {user.is_active
                    ? <><UserX size={12} /> Deactivate</>
                    : <><UserCheck size={12} /> Activate</>}
                </button>

                <select
                  value={user.role}
                  onChange={e => changeRole(user, e.target.value)}
                  disabled={!!actionLoading[`role_${user.id}`]}
                  className="text-xs font-semibold px-2 py-1.5 rounded-lg border outline-none"
                  style={{ borderColor: "var(--gray-200)", color: "var(--text)", background: "var(--gray-100)" }}
                >
                  {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>

                <button
                  onClick={() => setResetTarget(user)}
                  className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                  style={{ background: "var(--gray-100)", color: "var(--text)" }}
                >
                  <Key size={12} /> Reset PW
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination — only when not searching */}
      {!search && pages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => loadUsers(page - 1)}
            disabled={page <= 1}
            className="flex items-center gap-1 text-sm font-semibold px-3 py-2 rounded-xl"
            style={{ background: "var(--gray-100)", color: page <= 1 ? "#9ab8a4" : "var(--text)" }}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <span className="text-xs" style={{ color: "#9ab8a4" }}>Page {page} of {pages}</span>
          <button
            onClick={() => loadUsers(page + 1)}
            disabled={page >= pages}
            className="flex items-center gap-1 text-sm font-semibold px-3 py-2 rounded-xl"
            style={{ background: "var(--gray-100)", color: page >= pages ? "#9ab8a4" : "var(--text)" }}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      )}

      {resetTarget && (
        <ResetPasswordModal user={resetTarget} onClose={() => setResetTarget(null)} />
      )}
    </div>
  );
}
