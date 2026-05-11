import { useState, useEffect } from "react";
import { Loader2, CheckCircle, AlertTriangle } from "lucide-react";
import api from "../../../utils/api";
import { SYMPTOMS } from "./constants";

const EMPTY_FORM = { description: "", symptom_count: "", area: "", symptoms: [] };

export default function IllnessReporting() {
  const [reports, setReports]       = useState([]);
  const [loading, setLoading]       = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess]       = useState(false);
  const [error, setError]           = useState("");
  const [form, setForm]             = useState(EMPTY_FORM);

  const loadReports = () => {
    api.get("/healer/illness-reports")
      .then(r => setReports(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadReports(); }, []);

  const toggleSymptom = (s) =>
    setForm(f => ({
      ...f,
      symptoms: f.symptoms.includes(s) ? f.symptoms.filter(x => x !== s) : [...f.symptoms, s],
    }));

  const submit = async () => {
    if (!form.description.trim()) {
      setError("Description is required.");
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccess(false);
    try {
      const desc = form.symptoms.length > 0
        ? `${form.description.trim()} Symptoms: ${form.symptoms.join(", ")}.`
        : form.description.trim();
      await api.post("/healer/illness-report", {
        description:   desc,
        symptom_count: form.symptom_count ? Number(form.symptom_count) : null,
        area:          form.area || null,
      });
      setSuccess(true);
      setForm(EMPTY_FORM);
      loadReports();
    } catch {
      setError("Failed to submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Explanation */}
      <div className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
           style={{ background: "#fef9c3", border: "1.5px solid #fcd34d", color: "#92400e" }}>
        <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
        <p>
          Report unusual illness patterns you are seeing in your community. This helps the district
          health system <strong>detect outbreaks early</strong>.
        </p>
      </div>

      {success && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm text-green-700 bg-green-50 border border-green-200">
          <CheckCircle size={16} /> Report submitted. Thank you for helping protect your community.
        </div>
      )}

      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      {/* Report form */}
      <div className="umoyo-card flex flex-col gap-4">
        <p className="text-sm font-bold" style={{ color: "var(--text)" }}>Submit Illness Pattern Report</p>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
            Description of illness pattern *
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            placeholder="Describe what you are observing in your community..."
            className="umoyo-input"
            style={{ resize: "none" }}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
            Approximate number of people affected
          </label>
          <input
            type="number"
            min="1"
            value={form.symptom_count}
            onChange={e => setForm(f => ({ ...f, symptom_count: e.target.value }))}
            placeholder="e.g. 12"
            className="umoyo-input"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
            Area / Neighbourhood
          </label>
          <input
            type="text"
            value={form.area}
            onChange={e => setForm(f => ({ ...f, area: e.target.value }))}
            placeholder="e.g. Lavushimanda West"
            className="umoyo-input"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-2" style={{ color: "var(--text)" }}>
            Symptoms observed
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

        <button
          onClick={submit}
          disabled={submitting}
          className="umoyo-btn-primary flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 size={16} className="animate-spin" />}
          {submitting ? "Submitting..." : "Submit Report"}
        </button>
      </div>

      {/* Previous reports */}
      <div>
        <p className="text-xs font-semibold mb-2" style={{ color: "#9ab8a4" }}>PREVIOUS REPORTS</p>
        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 size={20} className="animate-spin" style={{ color: "var(--green-primary)" }} />
          </div>
        ) : reports.length === 0 ? (
          <p className="text-center text-sm py-6" style={{ color: "#9ab8a4" }}>No previous reports.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {reports.map(r => (
              <div key={r.id} className="umoyo-card flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: "#fef9c3", color: "#a16207" }}>
                    {(r.alert_level || "watch").toUpperCase()}
                  </span>
                  <p className="text-xs" style={{ color: "#9ab8a4" }}>
                    {new Date(r.triggered_at).toLocaleDateString("en-GB", {
                      day: "2-digit", month: "short", year: "numeric",
                    })}
                  </p>
                </div>
                <p className="text-sm" style={{ color: "var(--text)" }}>{r.description}</p>
                {r.affected_area && (
                  <p className="text-xs" style={{ color: "#9ab8a4" }}>Area: {r.affected_area}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
