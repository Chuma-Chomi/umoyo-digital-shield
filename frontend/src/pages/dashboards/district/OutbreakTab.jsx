import { useState, useEffect } from "react";
import { AlertTriangle, Plus, CheckCircle, XCircle, Archive, Loader2, X } from "lucide-react";
import api from "../../../utils/api";

const ALERT_STYLE = {
  watch:    { bg: "#fef9c3", text: "#a16207", border: "#fde047", label: "Watch"    },
  warning:  { bg: "#fff7ed", text: "#c2410c", border: "#fb923c", label: "Warning"  },
  critical: { bg: "#fee2e2", text: "#b91c1c", border: "#f87171", label: "Critical" },
};

const EMPTY_FORM = { alert_level: "watch", description: "", affected_area: "" };

export default function OutbreakTab() {
  const [active, setActive]       = useState([]);
  const [historical, setHistorical] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [loading, setLoading]     = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError]         = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm]           = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving]       = useState(false);

  function loadAlerts() {
    return Promise.all([
      api.get("/district/alerts?status=active"),
      api.get("/district/alerts?status=resolved"),
      api.get("/district/alerts?status=dismissed"),
    ]).then(([a, r, d]) => {
      setActive(a.data);
      // Merge resolved + dismissed, sort by triggered_at desc, limit 30
      const hist = [...r.data, ...d.data]
        .sort((x, y) => new Date(y.triggered_at) - new Date(x.triggered_at))
        .slice(0, 30);
      setHistorical(hist);
    });
  }

  useEffect(() => {
    setLoading(true);
    loadAlerts()
      .catch(() => setError("Failed to load alerts."))
      .finally(() => setLoading(false));
  }, []);

  async function handleAction(alertId, action) {
    setActionLoading(alertId + action);
    setError("");
    try {
      await api.post(`/district/alerts/${alertId}/${action}`);
      await loadAlerts();
    } catch {
      setError("Failed to update alert.");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleCreate() {
    if (!form.description.trim()) {
      setFormError("Description is required.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await api.post("/district/alerts", form);
      await loadAlerts();
      setShowModal(false);
      setForm(EMPTY_FORM);
    } catch (e) {
      setFormError(e?.response?.data?.error || "Failed to create alert.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-6 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>
          Active Outbreak Alerts
        </h2>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-xl"
          style={{ background: "var(--green-primary)", color: "white" }}
        >
          <Plus size={15} /> Create Alert
        </button>
      </div>

      {/* Active alert priority cards */}
      {active.length === 0 ? (
        <div className="umoyo-card py-10 text-center">
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No active alerts in your district.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {active.map(a => {
            const s = ALERT_STYLE[a.alert_level] || ALERT_STYLE.watch;
            return (
              <div
                key={a.id}
                className="rounded-2xl p-4"
                style={{
                  background: s.bg,
                  border: `2px solid ${s.border}`,
                }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={16} style={{ color: s.text }} />
                    <span className="text-sm font-bold" style={{ color: s.text }}>{s.label}</span>
                  </div>
                  <span className="text-xs" style={{ color: s.text, opacity: 0.7 }}>
                    {new Date(a.triggered_at).toLocaleDateString()}
                  </span>
                </div>

                <p className="text-sm font-medium mb-1" style={{ color: "var(--text)" }}>
                  {a.description}
                </p>

                {a.affected_area && (
                  <p className="text-xs mb-1" style={{ color: "#6b7280" }}>
                    Area: {a.affected_area}
                  </p>
                )}
                {a.confirmed_by_name && (
                  <p className="text-xs mb-2" style={{ color: "#6b7280" }}>
                    Confirmed by: {a.confirmed_by_name}
                  </p>
                )}

                <div className="flex gap-2 mt-3 flex-wrap">
                  {!a.confirmed_by && (
                    <button
                      onClick={() => handleAction(a.id, "confirm")}
                      disabled={!!actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#dcfce7", color: "#15803d" }}
                    >
                      <CheckCircle size={13} />
                      {actionLoading === a.id + "confirm" ? "..." : "Confirm Alert"}
                    </button>
                  )}
                  <button
                    onClick={() => handleAction(a.id, "resolve")}
                    disabled={!!actionLoading}
                    className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                    style={{ background: "#dbeafe", color: "#1d4ed8" }}
                  >
                    <Archive size={13} />
                    {actionLoading === a.id + "resolve" ? "..." : "Mark Resolved"}
                  </button>
                  <button
                    onClick={() => handleAction(a.id, "dismiss")}
                    disabled={!!actionLoading}
                    className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                    style={{ background: "var(--gray-100)", color: "#6b7280" }}
                  >
                    <XCircle size={13} />
                    {actionLoading === a.id + "dismiss" ? "..." : "Dismiss"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Historical alerts */}
      <div>
        <button
          onClick={() => setShowHistory(h => !h)}
          className="flex items-center gap-2 text-sm font-semibold"
          style={{ color: "var(--green-primary)" }}
        >
          {showHistory ? "Hide" : "Show"} Historical Alerts ({historical.length})
        </button>

        {showHistory && (
          <div className="flex flex-col gap-2 mt-3">
            {historical.length === 0 ? (
              <p className="text-sm" style={{ color: "#9ab8a4" }}>No historical alerts.</p>
            ) : historical.map(a => {
              const s = ALERT_STYLE[a.alert_level] || ALERT_STYLE.watch;
              return (
                <div key={a.id} className="umoyo-card opacity-75">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={{ background: s.bg, color: s.text }}>{s.label}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={a.status === "resolved"
                              ? { background: "#dbeafe", color: "#1d4ed8" }
                              : { background: "var(--gray-100)", color: "#6b7280" }}>
                        {a.status}
                      </span>
                    </div>
                    <span className="text-xs" style={{ color: "#9ab8a4" }}>
                      {new Date(a.triggered_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm" style={{ color: "var(--text)" }}>{a.description}</p>
                  {a.affected_area && (
                    <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>Area: {a.affected_area}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Alert Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
             style={{ background: "rgba(0,0,0,0.4)" }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>Create Manual Alert</h3>
              <button onClick={() => { setShowModal(false); setForm(EMPTY_FORM); setFormError(""); }}>
                <X size={20} style={{ color: "#9ab8a4" }} />
              </button>
            </div>

            {formError && (
              <div className="mb-3 px-3 py-2 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
                {formError}
              </div>
            )}

            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: "#9ab8a4" }}>Alert Level</label>
                <div className="flex gap-2">
                  {["watch", "warning", "critical"].map(lvl => (
                    <button
                      key={lvl}
                      onClick={() => setForm(f => ({ ...f, alert_level: lvl }))}
                      className="flex-1 py-2 rounded-xl text-xs font-semibold capitalize"
                      style={form.alert_level === lvl
                        ? { background: ALERT_STYLE[lvl].bg, color: ALERT_STYLE[lvl].text, border: `1.5px solid ${ALERT_STYLE[lvl].border}` }
                        : { background: "var(--gray-100)", color: "var(--text)", border: "1.5px solid transparent" }}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: "#9ab8a4" }}>Description *</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Describe the outbreak or health concern..."
                  className="w-full rounded-xl px-3 py-2 text-sm border outline-none resize-none"
                  style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
                />
              </div>

              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: "#9ab8a4" }}>Affected Area</label>
                <input
                  type="text"
                  value={form.affected_area}
                  onChange={e => setForm(f => ({ ...f, affected_area: e.target.value }))}
                  placeholder="e.g. Lavushimanda Ward, Kopa"
                  className="w-full rounded-xl px-3 py-2 text-sm border outline-none"
                  style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
                />
              </div>

              <button
                onClick={handleCreate}
                disabled={saving}
                className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                style={{ background: "var(--green-primary)", color: "white" }}
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                {saving ? "Creating..." : "Create Alert"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
