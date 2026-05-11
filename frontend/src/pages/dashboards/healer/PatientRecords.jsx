import { useState, useEffect } from "react";
import { Loader2, Plus, X } from "lucide-react";
import api from "../../../utils/api";
import { SYMPTOMS } from "./constants";

const OUTCOMES = ["Improving", "Stable", "Referred", "Unknown"];

const OUTCOME_STYLE = {
  Improving: { bg: "#dcfce7", text: "#15803d" },
  Stable:    { bg: "#e0f2fe", text: "#0369a1" },
  Referred:  { bg: "#fef9c3", text: "#a16207" },
  Unknown:   { bg: "var(--gray-100)", text: "#6b7280" },
};

function StatCard({ label, value, sub }) {
  return (
    <div className="umoyo-card flex-1 min-w-0">
      <p className="text-xs truncate" style={{ color: "#9ab8a4" }}>{label}</p>
      <p className="text-2xl font-bold mt-1 truncate" style={{ color: "var(--text)" }}>{value}</p>
      {sub && <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{sub}</p>}
    </div>
  );
}

const EMPTY_FORM = { symptoms: [], remedy: "", outcome: "Unknown", referred: false };

export default function PatientRecords() {
  const [stats, setStats]         = useState(null);
  const [logs, setLogs]           = useState([]);
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]         = useState("");
  const [form, setForm]           = useState(EMPTY_FORM);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get("/healer/patients"),
      api.get("/healer/patients/stats"),
    ])
      .then(([logsRes, statsRes]) => {
        setLogs(logsRes.data);
        setStats(statsRes.data);
      })
      .catch(() => setError("Failed to load patient records."))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const toggleSymptom = (s) =>
    setForm(f => ({
      ...f,
      symptoms: f.symptoms.includes(s)
        ? f.symptoms.filter(x => x !== s)
        : [...f.symptoms, s],
    }));

  const openModal = () => {
    setForm(EMPTY_FORM);
    setError("");
    setShowModal(true);
  };

  const submit = async () => {
    if (form.symptoms.length === 0) {
      setError("Select at least one symptom.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await api.post("/healer/patients", {
        symptoms: form.symptoms,
        remedy:   form.remedy || null,
        outcome:  form.outcome,
        referred: form.referred ? 1 : 0,
      });
      setShowModal(false);
      load();
    } catch {
      setError("Failed to log patient.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Anonymous notice */}
      <div className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
           style={{ background: "#f0fdf4", border: "1.5px solid #bbf7d0", color: "#15803d" }}>
        <span className="text-base mt-0.5">🔒</span>
        <p><strong>All patient records are anonymous</strong> — no personal information is stored.</p>
      </div>

      {/* Stat cards */}
      {stats && (
        <div className="flex gap-3">
          <StatCard label="Patients This Month" value={stats.total} />
          <StatCard label="Referred" value={stats.referred} />
          <StatCard label="Most Common" value={stats.most_common || "—"} sub="symptom" />
        </div>
      )}

      <button
        onClick={openModal}
        className="umoyo-btn-primary flex items-center justify-center gap-2"
      >
        <Plus size={16} /> Log New Patient
      </button>

      {error && !showModal && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      {/* Log list */}
      {logs.length === 0 ? (
        <div className="text-center py-10" style={{ color: "#9ab8a4" }}>
          <p className="text-sm">No patient logs yet.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {logs.map(log => {
            let syms = [];
            try { syms = JSON.parse(log.symptoms); } catch { /* ignore */ }
            const outcomeStyle = OUTCOME_STYLE[log.outcome] || OUTCOME_STYLE.Unknown;
            return (
              <div key={log.id} className="umoyo-card flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs" style={{ color: "#9ab8a4" }}>
                    {new Date(log.recorded_at).toLocaleDateString("en-GB", {
                      day: "2-digit", month: "short", year: "numeric",
                    })}
                  </p>
                  <div className="flex gap-1.5 flex-wrap justify-end">
                    {log.outcome && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={{ background: outcomeStyle.bg, color: outcomeStyle.text }}>
                        {log.outcome}
                      </span>
                    )}
                    {log.referred === 1 && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={{ background: "#fce7f3", color: "#9d174d" }}>
                        Referred
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {syms.map(s => (
                    <span key={s} className="text-xs px-2 py-0.5 rounded-full"
                          style={{ background: "#e0f2fe", color: "#0369a1" }}>
                      {s}
                    </span>
                  ))}
                </div>
                {log.remedy && (
                  <p className="text-xs" style={{ color: "var(--text)" }}>
                    <span style={{ color: "#9ab8a4" }}>Remedy: </span>{log.remedy}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Log patient modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center"
             style={{ background: "rgba(0,0,0,0.45)" }}>
          <div className="w-full max-w-lg rounded-t-2xl overflow-y-auto"
               style={{ background: "white", maxHeight: "90vh", padding: "24px 16px 32px" }}>
            <div className="flex items-center justify-between mb-4">
              <p className="font-bold text-base" style={{ color: "var(--text)" }}>Log New Patient</p>
              <button onClick={() => setShowModal(false)}>
                <X size={20} style={{ color: "#9ab8a4" }} />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* Symptoms checklist */}
              <div>
                <label className="block text-xs font-semibold mb-2" style={{ color: "var(--text)" }}>
                  Symptoms observed *
                </label>
                <div className="flex flex-wrap gap-2">
                  {SYMPTOMS.map(s => {
                    const active = form.symptoms.includes(s);
                    return (
                      <button
                        key={s}
                        onClick={() => toggleSymptom(s)}
                        className="text-xs px-3 py-1.5 rounded-full"
                        style={{
                          background: active ? "var(--green-primary)" : "var(--gray-100)",
                          color:      active ? "white" : "var(--text)",
                          border: "none",
                          cursor: "pointer",
                        }}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Remedy */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                  Traditional Remedy Used
                </label>
                <textarea
                  rows={2}
                  value={form.remedy}
                  onChange={e => setForm(f => ({ ...f, remedy: e.target.value }))}
                  placeholder="e.g. Moringa leaf tea, herbal steam..."
                  className="umoyo-input"
                  style={{ resize: "none" }}
                />
              </div>

              {/* Outcome */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                  Patient Outcome
                </label>
                <div className="flex gap-2 flex-wrap">
                  {OUTCOMES.map(o => {
                    const s = OUTCOME_STYLE[o];
                    const active = form.outcome === o;
                    return (
                      <button
                        key={o}
                        onClick={() => setForm(f => ({ ...f, outcome: o }))}
                        className="text-xs px-3 py-1.5 rounded-full"
                        style={{
                          background: active ? s.bg : "var(--gray-100)",
                          color:      active ? s.text : "var(--text)",
                          border:     active ? `1.5px solid ${s.text}` : "1.5px solid transparent",
                          cursor: "pointer",
                        }}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Referred toggle */}
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold" style={{ color: "var(--text)" }}>
                  Referred to Clinic
                </label>
                <button
                  onClick={() => setForm(f => ({ ...f, referred: !f.referred }))}
                  className="text-xs px-4 py-1.5 rounded-full font-semibold"
                  style={{
                    background: form.referred ? "var(--green-primary)" : "var(--gray-100)",
                    color:      form.referred ? "white" : "var(--text)",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  {form.referred ? "Yes" : "No"}
                </button>
              </div>

              {error && (
                <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
                  {error}
                </div>
              )}

              <button
                onClick={submit}
                disabled={submitting}
                className="umoyo-btn-primary flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                {submitting ? "Saving..." : "Save Patient Log"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
