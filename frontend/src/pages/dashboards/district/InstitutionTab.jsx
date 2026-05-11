import { useState, useEffect, useMemo } from "react";
import { Search, CheckCircle, XCircle, Loader2, X, Building2, School, ShoppingBag, Leaf } from "lucide-react";
import api from "../../../utils/api";

const TYPE_TABS = [
  { key: "all",              label: "All"      },
  { key: "clinic",           label: "Clinics"  },
  { key: "school",           label: "Schools"  },
  { key: "market",           label: "Markets"  },
  { key: "healer_practice",  label: "Healers"  },
];

const TYPE_ICON = {
  clinic:          Building2,
  school:          School,
  market:          ShoppingBag,
  healer_practice: Leaf,
};

const TYPE_LABEL = {
  clinic:          "Clinic",
  school:          "School",
  market:          "Market",
  healer_practice: "Healer Practice",
};

function VerificationBadge({ verified, vs }) {
  if (verified) return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
          style={{ background: "#dcfce7", color: "#15803d" }}>
      Verified
    </span>
  );
  if (vs === "pending") return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
          style={{ background: "#fef9c3", color: "#a16207" }}>
      Pending
    </span>
  );
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
          style={{ background: "var(--gray-100)", color: "#9ab8a4" }}>
      Unverified
    </span>
  );
}

function DetailModal({ institution, onClose, onVerify, onRevoke, actionLoading }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
         style={{ background: "rgba(0,0,0,0.4)" }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>{institution.name}</h3>
            <span className="text-xs" style={{ color: "#9ab8a4" }}>{TYPE_LABEL[institution.type] || institution.type}</span>
          </div>
          <button onClick={onClose}><X size={20} style={{ color: "#9ab8a4" }} /></button>
        </div>

        <div className="flex flex-col gap-2 text-sm mb-4">
          {institution.address && (
            <div className="flex gap-2">
              <span style={{ color: "#9ab8a4" }} className="w-24 flex-shrink-0">Address</span>
              <span style={{ color: "var(--text)" }}>{institution.address}</span>
            </div>
          )}
          {institution.contact_phone && (
            <div className="flex gap-2">
              <span style={{ color: "#9ab8a4" }} className="w-24 flex-shrink-0">Phone</span>
              <span style={{ color: "var(--text)" }}>{institution.contact_phone}</span>
            </div>
          )}
          {institution.operating_hours && (
            <div className="flex gap-2">
              <span style={{ color: "#9ab8a4" }} className="w-24 flex-shrink-0">Hours</span>
              <span style={{ color: "var(--text)" }}>{institution.operating_hours}</span>
            </div>
          )}
          {institution.registration_number && (
            <div className="flex gap-2">
              <span style={{ color: "#9ab8a4" }} className="w-24 flex-shrink-0">Reg. No.</span>
              <span style={{ color: "var(--text)" }}>{institution.registration_number}</span>
            </div>
          )}
          {institution.specialisation && (
            <div className="flex gap-2">
              <span style={{ color: "#9ab8a4" }} className="w-24 flex-shrink-0">Specialisation</span>
              <span style={{ color: "var(--text)" }}>{institution.specialisation}</span>
            </div>
          )}
          <div className="flex gap-2">
            <span style={{ color: "#9ab8a4" }} className="w-24 flex-shrink-0">Status</span>
            <VerificationBadge verified={institution.verified} vs={institution.verification_status} />
          </div>
          {institution.verification_date && (
            <div className="flex gap-2">
              <span style={{ color: "#9ab8a4" }} className="w-24 flex-shrink-0">Verified on</span>
              <span style={{ color: "var(--text)" }}>{new Date(institution.verification_date).toLocaleDateString()}</span>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          {!institution.verified && (
            <button
              onClick={() => onVerify(institution)}
              disabled={actionLoading}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "#dcfce7", color: "#15803d" }}
            >
              <CheckCircle size={15} />
              {actionLoading ? "Verifying..." : "Verify Institution"}
            </button>
          )}
          {institution.verified && (
            <button
              onClick={() => onRevoke(institution)}
              disabled={actionLoading}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "#fee2e2", color: "#b91c1c" }}
            >
              <XCircle size={15} />
              {actionLoading ? "Revoking..." : "Revoke Verification"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InstitutionTab() {
  const [institutions, setInstitutions] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState("");
  const [search, setSearch]             = useState("");
  const [typeFilter, setTypeFilter]     = useState("all");
  const [selected, setSelected]         = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  function loadInstitutions() {
    return api.get("/district/institutions").then(r => setInstitutions(r.data));
  }

  useEffect(() => {
    setLoading(true);
    loadInstitutions()
      .catch(() => setError("Failed to load institutions."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return institutions.filter(inst => {
      const matchType = typeFilter === "all" || inst.type === typeFilter;
      const q = search.toLowerCase();
      const matchSearch = !q
        || inst.name.toLowerCase().includes(q)
        || (inst.address || "").toLowerCase().includes(q);
      return matchType && matchSearch;
    });
  }, [institutions, typeFilter, search]);

  async function handleVerify(inst) {
    if (!window.confirm(`Verify "${inst.name}"? This will mark it as an approved institution.`)) return;
    setActionLoading(true);
    setError("");
    try {
      await api.post(`/district/institutions/${inst.id}/verify`);
      await loadInstitutions();
      setSelected(prev => prev?.id === inst.id
        ? { ...prev, verified: 1 }
        : prev
      );
    } catch {
      setError("Failed to verify institution.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRevoke(inst) {
    if (!window.confirm(`Revoke verification for "${inst.name}"? This will mark it as unverified.`)) return;
    setActionLoading(true);
    setError("");
    try {
      await api.post(`/district/institutions/${inst.id}/revoke`);
      await loadInstitutions();
      setSelected(prev => prev?.id === inst.id
        ? { ...prev, verified: 0 }
        : prev
      );
    } catch {
      setError("Failed to revoke verification.");
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Search bar */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#9ab8a4" }} />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search institutions..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm outline-none"
          style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
        />
      </div>

      {/* Type filter tabs */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {TYPE_TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTypeFilter(t.key)}
            className="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold flex-shrink-0"
            style={typeFilter === t.key
              ? { background: "var(--green-primary)", color: "white" }
              : { background: "var(--gray-100)", color: "var(--text)" }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Count */}
      <p className="text-xs" style={{ color: "#9ab8a4" }}>
        {filtered.length} institution{filtered.length !== 1 ? "s" : ""}
        {typeFilter !== "all" ? ` · ${TYPE_LABEL[typeFilter]}` : ""}
      </p>

      {/* Institution cards */}
      {filtered.length === 0 ? (
        <div className="umoyo-card py-10 text-center">
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            {search ? "No institutions match your search." : "No institutions found in your district."}
          </p>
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
                      <button
                        onClick={() => setSelected(inst)}
                        className="text-sm font-bold text-left hover:underline"
                        style={{ color: "var(--text)" }}
                      >
                        {inst.name}
                      </button>
                      <VerificationBadge verified={inst.verified} vs={inst.verification_status} />
                    </div>

                    <span className="text-xs" style={{ color: "#9ab8a4" }}>
                      {TYPE_LABEL[inst.type] || inst.type}
                    </span>

                    {inst.address && (
                      <p className="text-xs mt-0.5 truncate" style={{ color: "#9ab8a4" }}>{inst.address}</p>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 mt-3 ml-12">
                  {!inst.verified && (
                    <button
                      onClick={() => handleVerify(inst)}
                      disabled={actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#dcfce7", color: "#15803d" }}
                    >
                      <CheckCircle size={13} /> Verify
                    </button>
                  )}
                  {!!inst.verified && (
                    <button
                      onClick={() => handleRevoke(inst)}
                      disabled={actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#fee2e2", color: "#b91c1c" }}
                    >
                      <XCircle size={13} /> Revoke
                    </button>
                  )}
                  <button
                    onClick={() => setSelected(inst)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg"
                    style={{ background: "var(--gray-100)", color: "var(--text)" }}
                  >
                    Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <DetailModal
          institution={selected}
          onClose={() => setSelected(null)}
          onVerify={handleVerify}
          onRevoke={handleRevoke}
          actionLoading={actionLoading}
        />
      )}
    </div>
  );
}
