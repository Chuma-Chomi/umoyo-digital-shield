import { useState, useEffect } from "react";
import { UserPlus, X, Loader2, UserX } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import api from "../../../utils/api";

const EMPTY_FORM = { full_name: "", phone: "", password: "" };

function StatusBadge({ active }) {
  return active ? (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: "#dcfce7", color: "#15803d" }}>Active</span>
  ) : (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: "#fee2e2", color: "#b91c1c" }}>Inactive</span>
  );
}

export default function StaffManagement() {
  const { user: currentUser } = useAuth();
  const [staff, setStaff]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState("");
  const [showModal, setShowModal]   = useState(false);
  const [form, setForm]             = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving]         = useState(false);
  const [deactivating, setDeactivating]       = useState(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(null);

  useEffect(() => {
    api.get("/clinic/staff")
      .then(r => setStaff(r.data))
      .catch(() => setError("Failed to load staff."))
      .finally(() => setLoading(false));
  }, []);

  const validate = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = "Full name is required";
    if (!form.phone.trim())     e.phone     = "Phone is required";
    if (!form.password.trim())  e.password  = "Temporary password is required";
    setFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const addStaff = async () => {
    if (!validate()) return;
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post("/clinic/staff", {
        full_name: form.full_name.trim(),
        phone:     form.phone.trim(),
        password:  form.password,
      });
      setStaff(prev => [...prev, data]);
      setShowModal(false);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to add staff member.");
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async userId => {
    setDeactivating(userId);
    setConfirmDeactivate(null);
    try {
      await api.delete(`/clinic/staff/${userId}`);
      setStaff(prev => prev.map(s => s.id === userId ? { ...s, is_active: 0 } : s));
    } catch (err) {
      setError(err.response?.data?.error || "Failed to deactivate staff member.");
    } finally {
      setDeactivating(null);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pb-20">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>
          Staff Members ({staff.length})
        </h2>
        <button
          onClick={() => { setShowModal(true); setForm(EMPTY_FORM); setFormErrors({}); }}
          className="flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-xl"
          style={{ background: "var(--green-primary)", color: "white", border: "none", cursor: "pointer" }}
        >
          <UserPlus size={15} /> Add Staff
        </button>
      </div>

      {staff.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 rounded-2xl"
             style={{ background: "var(--gray-100)" }}>
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            No staff members added yet.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {staff.map(s => (
            <div key={s.id} className="umoyo-card">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{s.full_name}</p>
                  <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{s.phone}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: "var(--green-pale)", color: "var(--green-primary)" }}>
                    Clinic Admin
                  </span>
                  <StatusBadge active={s.is_active} />
                </div>
              </div>

              {s.is_active === 1 && s.id !== currentUser?.id && (
                confirmDeactivate === s.id ? (
                  <div className="mt-3 flex items-center gap-2">
                    <p className="text-xs flex-1" style={{ color: "#374151" }}>
                      Deactivate {s.full_name}?
                    </p>
                    <button
                      onClick={() => deactivate(s.id)}
                      disabled={deactivating === s.id}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1"
                      style={{ background: "#fee2e2", color: "#dc2626", border: "none", cursor: "pointer" }}
                    >
                      {deactivating === s.id
                        ? <Loader2 size={12} className="animate-spin" />
                        : <UserX size={12} />}
                      Confirm
                    </button>
                    <button
                      onClick={() => setConfirmDeactivate(null)}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "var(--gray-100)", color: "#9ab8a4", border: "none", cursor: "pointer" }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeactivate(s.id)}
                    className="mt-2 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1"
                    style={{ background: "#fff1f2", color: "#be123c", border: "none", cursor: "pointer" }}
                  >
                    <UserX size={12} /> Deactivate
                  </button>
                )
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Staff Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end"
          style={{ background: "rgba(0,0,0,0.45)" }}
          onClick={e => e.target === e.currentTarget && setShowModal(false)}
        >
          <div
            className="w-full rounded-t-2xl flex flex-col gap-4"
            style={{ background: "white", maxHeight: "90vh", overflowY: "auto", padding: "24px" }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>
                Add Staff Member
              </h3>
              <button onClick={() => setShowModal(false)} style={{ color: "#9ab8a4" }}>
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Full Name *
              </label>
              <input
                type="text"
                value={form.full_name}
                onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
                placeholder="e.g. Mary Banda"
                className="umoyo-input"
                style={formErrors.full_name ? { borderColor: "#f87171" } : {}}
              />
              {formErrors.full_name && (
                <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{formErrors.full_name}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Phone Number *
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="e.g. 0971234567"
                className="umoyo-input"
                style={formErrors.phone ? { borderColor: "#f87171" } : {}}
              />
              {formErrors.phone && (
                <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{formErrors.phone}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Temporary Password *
              </label>
              <input
                type="password"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Temporary login password"
                className="umoyo-input"
                style={formErrors.password ? { borderColor: "#f87171" } : {}}
              />
              {formErrors.password && (
                <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{formErrors.password}</p>
              )}
            </div>

            {error && (
              <p className="text-xs px-3 py-2 rounded-lg bg-red-50 text-red-700">{error}</p>
            )}

            <button
              onClick={addStaff}
              disabled={saving}
              className="umoyo-btn-primary flex items-center justify-center gap-2"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? "Adding..." : "Add Staff Member"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
