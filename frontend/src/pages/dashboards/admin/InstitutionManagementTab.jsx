import { useState, useEffect, useMemo } from "react";
import { Search, CheckCircle, XCircle, Loader2, X, Building2, School, ShoppingBag, Leaf, Shield, Clock } from "lucide-react";
import api from "../../../utils/api";

const TYPE_LABEL = {
  clinic:          "Clinic",
  school:          "School",
  market:          "Market",
  healer_practice: "Healer Practice",
};

const TYPE_ICON = {
  clinic:          Building2,
  school:          School,
  market:          ShoppingBag,
  healer_practice: Leaf,
};

function VerificationBadge({ verified, vs }) {
  if (verified) return (
    <span className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: "#dcfce7", color: "#15803d" }}>
      <Shield size={11} /> Verified
    </span>
  );
  if (vs === "pending") return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: "#fef9c3", color: "#a16207" }}>Pending</span>
  );
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: "var(--gray-100)", color: "#9ab8a4" }}>Unverified</span>
  );
}

function RejectModal({ inst, onClose, onConfirm, loading }) {
  const [reason, setReason] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
         style={{ background: "rgba(0,0,0,0.5)" }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
        <div className="flex items-start justify-between mb-3">
          <h3 className="text-sm font-bold" style={{ color: "var(--text)" }}>Reject "{inst.name}"</h3>
          <button onClick={onClose}><X size={18} style={{ color: "#9ab8a4" }} /></button>
        </div>
        <p className="text-xs mb-3" style={{ color: "#9ab8a4" }}>
          Provide a reason so the institution owner knows what to fix.
        </p>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="e.g. Missing registration number, invalid approval code..."
          rows={3}
          className="w-full rounded-xl border px-3 py-2 text-sm outline-none resize-none mb-3"
          style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
        />
        <div className="flex gap-2">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
            style={{ background: "var(--gray-100)", color: "var(--text)" }}>
            Cancel
          </button>
          <button onClick={() => onConfirm(inst, reason)} disabled={!reason.trim() || loading}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
            style={{ background: "#fee2e2", color: "#b91c1c", opacity: (!reason.trim() || loading) ? 0.6 : 1 }}>
            {loading ? "Rejecting..." : "Reject"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailModal({ inst, onClose, onVerify, onRevoke, actionLoading }) {
  const fields = [
    ["District",       inst.district_name],
    ["Province",       inst.province_name],
    ["Owner",          inst.owner_name],
    ["Phone",          inst.owner_phone || inst.contact_phone],
    ["Address",        inst.address],
    ["Reg. No.",       inst.registration_number],
    ["Approval Code",  inst.district_approval_code],
    ["Hours",          inst.operating_hours],
  ].filter(([, v]) => v);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
         style={{ background: "rgba(0,0,0,0.4)" }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>{inst.name}</h3>
            <span className="text-xs" style={{ color: "#9ab8a4" }}>{TYPE_LABEL[inst.type] || inst.type}</span>
          </div>
          <button onClick={onClose}><X size={20} style={{ color: "#9ab8a4" }} /></button>
        </div>

        <div className="flex flex-col gap-2 text-sm mb-4">
          {fields.map(([label, value]) => (
            <div key={label} className="flex gap-2">
              <span style={{ color: "#9ab8a4" }} className="w-28 flex-shrink-0">{label}</span>
              <span style={{ color: "var(--text)" }}>{value}</span>
            </div>
          ))}
          <div className="flex gap-2">
            <span style={{ color: "#9ab8a4" }} className="w-28 flex-shrink-0">Status</span>
            <VerificationBadge verified={inst.verified} vs={inst.verification_status} />
          </div>
          {inst.verification_date && (
            <div className="flex gap-2">
              <span style={{ color: "#9ab8a4" }} className="w-28 flex-shrink-0">Verified on</span>
              <span style={{ color: "var(--text)" }}>{new Date(inst.verification_date).toLocaleDateString()}</span>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          {!inst.verified && (
            <button onClick={() => onVerify(inst)} disabled={actionLoading}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "#dcfce7", color: "#15803d" }}>
              <CheckCircle size={15} /> {actionLoading ? "Verifying..." : "Verify"}
            </button>
          )}
          {!!inst.verified && (
            <button onClick={() => onRevoke(inst)} disabled={actionLoading}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "#fee2e2", color: "#b91c1c" }}>
              <XCircle size={15} /> {actionLoading ? "Revoking..." : "Revoke"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InstitutionManagementTab() {
  const [institutions, setInstitutions]   = useState([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState("");
  const [search, setSearch]               = useState("");
  const [provinces, setProvinces]         = useState([]);
  const [districts, setDistricts]         = useState([]);
  const [provinceId, setProvinceId]       = useState("");
  const [districtId, setDistrictId]       = useState("");
  const [selected, setSelected]           = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [pending, setPending]             = useState([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [rejectTarget, setRejectTarget]   = useState(null);

  function loadPending() {
    setPendingLoading(true);
    return api.get("/admin/verifications/pending")
      .then(r => setPending(r.data))
      .catch(() => {})
      .finally(() => setPendingLoading(false));
  }

  useEffect(() => {
    api.get("/locations/provinces").then(r => setProvinces(r.data)).catch(() => {});
    loadPending();
  }, []);

  useEffect(() => {
    if (!provinceId) { setDistricts([]); setDistrictId(""); return; }
    api.get(`/locations/districts/${provinceId}`).then(r => setDistricts(r.data)).catch(() => {});
    setDistrictId("");
  }, [provinceId]);

  function loadInstitutions() {
    const params = new URLSearchParams();
    if (districtId) params.set("district_id", districtId);
    else if (provinceId) params.set("province_id", provinceId);
    return api.get(`/admin/institutions?${params}`).then(r => setInstitutions(r.data));
  }

  useEffect(() => {
    setLoading(true);
    loadInstitutions()
      .catch(() => setError("Failed to load institutions."))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinceId, districtId]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return institutions.filter(i =>
      !q
        || i.name.toLowerCase().includes(q)
        || (i.owner_name || "").toLowerCase().includes(q)
        || (i.district_name || "").toLowerCase().includes(q)
    );
  }, [institutions, search]);

  async function handleVerify(inst) {
    if (!window.confirm(`Verify "${inst.name}"? This will mark it as an approved institution.`)) return;
    setActionLoading(true);
    setError("");
    try {
      await api.post(`/admin/institutions/${inst.id}/verify`);
      await loadInstitutions();
      setSelected(prev => prev?.id === inst.id ? { ...prev, verified: 1 } : prev);
    } catch { setError("Failed to verify institution."); }
    finally { setActionLoading(false); }
  }

  async function handleRevoke(inst) {
    if (!window.confirm(`Revoke verification for "${inst.name}"?`)) return;
    setActionLoading(true);
    setError("");
    try {
      await api.post(`/admin/institutions/${inst.id}/revoke`);
      await loadInstitutions();
      setSelected(prev => prev?.id === inst.id ? { ...prev, verified: 0 } : prev);
    } catch { setError("Failed to revoke verification."); }
    finally { setActionLoading(false); }
  }

  async function handleReject(inst, reason) {
    setActionLoading(true);
    setError("");
    try {
      await api.post(`/admin/institutions/${inst.institution_id}/reject`, { reason });
      setRejectTarget(null);
      await Promise.all([loadPending(), loadInstitutions()]);
    } catch { setError("Failed to reject institution."); }
    finally { setActionLoading(false); }
  }

  async function handlePendingVerify(pend) {
    if (!window.confirm(`Verify "${pend.institution_name}"?`)) return;
    setActionLoading(true);
    setError("");
    try {
      await api.post(`/admin/institutions/${pend.institution_id}/verify`);
      await Promise.all([loadPending(), loadInstitutions()]);
    } catch { setError("Failed to verify institution."); }
    finally { setActionLoading(false); }
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      {/* Pending Verifications */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Clock size={15} style={{ color: "#a16207" }} />
          <h2 className="text-sm font-bold" style={{ color: "var(--text)" }}>
            Pending Verifications
            {pending.length > 0 && (
              <span className="ml-2 text-xs font-semibold px-1.5 py-0.5 rounded-full"
                    style={{ background: "#fef9c3", color: "#a16207" }}>{pending.length}</span>
            )}
          </h2>
        </div>

        {pendingLoading ? (
          <div className="umoyo-card h-12 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : pending.length === 0 ? (
          <div className="umoyo-card py-4 text-center">
            <p className="text-xs" style={{ color: "#9ab8a4" }}>No pending verification requests.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {pending.map(pend => {
              const Icon = TYPE_ICON[pend.type] || Building2;
              return (
                <div key={pend.id} className="umoyo-card" style={{ borderLeft: "3px solid #d97706" }}>
                  <div className="flex items-start gap-2 mb-2">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                         style={{ background: "#fef9c3" }}>
                      <Icon size={15} style={{ color: "#a16207" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{pend.institution_name}</p>
                      <p className="text-xs" style={{ color: "#9ab8a4" }}>
                        {TYPE_LABEL[pend.type]} · {pend.district_name || "Unknown district"}
                      </p>
                      <div className="flex gap-3 mt-0.5 flex-wrap">
                        {pend.registration_number && (
                          <span className="text-xs" style={{ color: "#9ab8a4" }}>Reg: {pend.registration_number}</span>
                        )}
                        {pend.district_approval_code && (
                          <span className="text-xs" style={{ color: "#9ab8a4" }}>Code: {pend.district_approval_code}</span>
                        )}
                        <span className="text-xs" style={{ color: "#9ab8a4" }}>
                          Submitted: {new Date(pend.submitted_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handlePendingVerify(pend)} disabled={actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#dcfce7", color: "#15803d" }}>
                      <CheckCircle size={12} /> Approve
                    </button>
                    <button onClick={() => setRejectTarget(pend)} disabled={actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#fee2e2", color: "#b91c1c" }}>
                      <XCircle size={12} /> Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#9ab8a4" }} />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search institutions or owner..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }} />
        </div>
        <div className="flex gap-2">
          <select value={provinceId} onChange={e => setProvinceId(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-sm outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}>
            <option value="">All Provinces</option>
            {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select value={districtId} onChange={e => setDistrictId(e.target.value)}
            disabled={!provinceId}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-sm outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}>
            <option value="">All Districts</option>
            {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      </div>

      <p className="text-xs" style={{ color: "#9ab8a4" }}>
        {filtered.length} institution{filtered.length !== 1 ? "s" : ""}
      </p>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="umoyo-card py-10 text-center">
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No institutions found.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map(inst => {
            const Icon = TYPE_ICON[inst.type] || Building2;
            return (
              <div key={inst.id} className="umoyo-card">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                       style={{ background: "var(--gray-100)" }}>
                    <Icon size={17} style={{ color: "var(--green-primary)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button onClick={() => setSelected(inst)}
                        className="text-sm font-bold text-left hover:underline"
                        style={{ color: "var(--text)" }}>
                        {inst.name}
                      </button>
                      <VerificationBadge verified={inst.verified} vs={inst.verification_status} />
                    </div>
                    <p className="text-xs" style={{ color: "#9ab8a4" }}>
                      {TYPE_LABEL[inst.type]}
                      {(inst.district_name || inst.province_name) &&
                        ` · ${[inst.district_name, inst.province_name].filter(Boolean).join(", ")}`}
                    </p>
                    {inst.owner_name && (
                      <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>Owner: {inst.owner_name}</p>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 mt-3 ml-12">
                  {!inst.verified && (
                    <button onClick={() => handleVerify(inst)} disabled={actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#dcfce7", color: "#15803d" }}>
                      <CheckCircle size={13} /> Verify
                    </button>
                  )}
                  {!!inst.verified && (
                    <button onClick={() => handleRevoke(inst)} disabled={actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#fee2e2", color: "#b91c1c" }}>
                      <XCircle size={13} /> Revoke
                    </button>
                  )}
                  <button onClick={() => setSelected(inst)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg"
                    style={{ background: "var(--gray-100)", color: "var(--text)" }}>
                    Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <DetailModal inst={selected} onClose={() => setSelected(null)}
          onVerify={handleVerify} onRevoke={handleRevoke} actionLoading={actionLoading} />
      )}

      {rejectTarget && (
        <RejectModal inst={rejectTarget} onClose={() => setRejectTarget(null)}
          onConfirm={handleReject} loading={actionLoading} />
      )}
    </div>
  );
}
