import { useState, useEffect } from "react";
import { AlertTriangle, CheckCircle, Loader2, MapPin, Phone } from "lucide-react";
import api from "../../../utils/api";

const SYMPTOMS = [
  "Fever", "Headache", "Cough", "Sore Throat", "Stomach Pain",
  "Diarrhoea", "Vomiting", "Rash", "Difficulty Breathing", "Chest Pain",
  "Dizziness", "Body Weakness", "Loss of Appetite", "Joint Pain", "Swollen Glands",
];

const SEVERITY = [
  { key: "mild",     label: "Mild",     bg: "#dcfce7", border: "#16a34a", text: "#15803d" },
  { key: "moderate", label: "Moderate", bg: "#fef9c3", border: "#ca8a04", text: "#a16207" },
  { key: "severe",   label: "Severe",   bg: "#fee2e2", border: "#dc2626", text: "#b91c1c" },
];

const SEVERITY_ICON = {
  mild:     { color: "#16a34a", Icon: CheckCircle },
  moderate: { color: "#ca8a04", Icon: AlertTriangle },
  severe:   { color: "#dc2626", Icon: AlertTriangle },
};

export default function HowAmIFeeling() {
  const [selected, setSelected] = useState(new Set());
  const [severity, setSeverity] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [clinics, setClinics] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/community/clinics").then(r => setClinics(r.data)).catch(() => {});
  }, []);

  const toggle = s =>
    setSelected(prev => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });

  const submit = async () => {
    if (selected.size === 0) { setError("Please select at least one symptom."); return; }
    if (!severity) { setError("Please select a severity level."); return; }
    setError("");
    setSubmitting(true);
    try {
      const { data } = await api.post("/community/symptoms", {
        symptoms: [...selected],
        severity,
      });
      setResult(data);
    } catch {
      setError("Failed to check symptoms. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setSelected(new Set());
    setSeverity("");
    setResult(null);
    setError("");
  };

  if (result) {
    const { Icon, color } = SEVERITY_ICON[result.severity] || SEVERITY_ICON.mild;
    return (
      <div className="flex flex-col gap-4">
        <div
          className="umoyo-card flex flex-col gap-3"
          style={{ borderColor: color, borderWidth: "2px" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center flex-shrink-0"
              style={{
                width: "48px", height: "48px", borderRadius: "14px",
                background: SEVERITY.find(s => s.key === result.severity)?.bg || "#f3f4f6",
              }}
            >
              <Icon size={24} color={color} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color }}>
                {result.severity} severity
              </p>
              <p className="text-sm font-bold mt-0.5" style={{ color: "var(--text)" }}>
                Recommendation
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: "#374151" }}>
            {result.action}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-2" style={{ borderTop: "1px solid var(--gray-200)" }}>
            {result.symptoms.map(s => (
              <span
                key={s}
                className="text-xs font-medium px-2.5 py-1 rounded-full"
                style={{ background: "var(--gray-100)", color: "#5a7a63" }}
              >
                {s}
              </span>
            ))}
          </div>
        </div>

        {clinics.length > 0 && (
          <div className="flex flex-col gap-3">
            <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>
              Nearest Clinics
            </h3>
            {clinics.slice(0, 5).map(clinic => (
              <div key={clinic.id} className="umoyo-card flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold" style={{ color: "var(--text)" }}>
                      {clinic.name}
                    </p>
                    <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: "#9ab8a4" }}>
                      <MapPin size={11} />
                      {clinic.district_name}{clinic.province_name ? `, ${clinic.province_name}` : ""}
                    </p>
                    {clinic.address && (
                      <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{clinic.address}</p>
                    )}
                  </div>
                  {clinic.verified && (
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{ background: "#dcfce7", color: "#15803d" }}
                    >
                      Verified
                    </span>
                  )}
                </div>
                {clinic.contact_phone && (
                  <a
                    href={`tel:${clinic.contact_phone}`}
                    className="flex items-center gap-2 text-xs font-semibold"
                    style={{ color: "var(--green-primary)" }}
                  >
                    <Phone size={13} />
                    {clinic.contact_phone}
                  </a>
                )}
                <button
                  className="umoyo-btn-secondary text-sm"
                  style={{ minHeight: "40px", padding: "8px 16px" }}
                  onClick={() => {
                    if (clinic.latitude && clinic.longitude) {
                      window.open(`https://maps.google.com/?q=${clinic.latitude},${clinic.longitude}`, "_blank");
                    }
                  }}
                >
                  Get Directions
                </button>
              </div>
            ))}
          </div>
        )}

        <button onClick={reset} className="umoyo-btn-secondary">
          Check Again
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>
          How are you feeling today?
        </h2>
        <p className="text-sm mt-0.5" style={{ color: "#9ab8a4" }}>
          Select all symptoms you are experiencing
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {SYMPTOMS.map(s => {
          const active = selected.has(s);
          return (
            <button
              key={s}
              onClick={() => toggle(s)}
              style={{
                minHeight: "44px",
                padding: "10px 16px",
                borderRadius: "22px",
                border: `2px solid ${active ? "var(--green-primary)" : "var(--gray-200)"}`,
                background: active ? "var(--green-pale)" : "white",
                color: active ? "var(--green-primary)" : "var(--text)",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
                transition: "all 0.15s",
              }}
            >
              {s}
            </button>
          );
        })}
      </div>

      <div>
        <p className="text-sm font-bold mb-3" style={{ color: "var(--text)" }}>
          How severe are your symptoms?
        </p>
        <div className="flex gap-2">
          {SEVERITY.map(({ key, label, bg, border, text }) => (
            <button
              key={key}
              onClick={() => setSeverity(key)}
              style={{
                flex: 1,
                minHeight: "52px",
                borderRadius: "12px",
                border: `2px solid ${severity === key ? border : "var(--gray-200)"}`,
                background: severity === key ? bg : "white",
                color: severity === key ? text : "var(--text)",
                fontWeight: 700,
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.15s",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <button
        onClick={submit}
        disabled={submitting}
        className="umoyo-btn-primary flex items-center justify-center gap-2"
      >
        {submitting && <Loader2 size={16} className="animate-spin" />}
        {submitting ? "Checking..." : "Check Symptoms"}
      </button>
    </div>
  );
}
