import { useState, useEffect } from "react";
import { AlertTriangle, School, Building2, Loader2 } from "lucide-react";
import api from "../../../utils/api";

const ALERT_STYLE = {
  watch:    { bg: "#fef9c3", text: "#a16207", label: "Watch",    border: "#a16207" },
  warning:  { bg: "#fff7ed", text: "#c2410c", label: "Warning",  border: "#c2410c" },
  critical: { bg: "#fee2e2", text: "#b91c1c", label: "Critical", border: "#b91c1c" },
};

export default function AreaHealthTab() {
  const [reports, setReports]  = useState([]);
  const [alerts, setAlerts]    = useState([]);
  const [clinics, setClinics]  = useState([]);
  const [loading, setLoading]  = useState(true);
  const [error, setError]      = useState("");

  useEffect(() => {
    Promise.all([
      api.get("/clinic/area-reports"),
      api.get("/clinic/area-alerts"),
      api.get("/clinic/nearby-clinics"),
    ])
      .then(([r1, r2, r3]) => {
        setReports(r1.data);
        setAlerts(r2.data);
        setClinics(r3.data);
      })
      .catch(() => setError("Failed to load area health data."))
      .finally(() => setLoading(false));
  }, []);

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

      {/* Section 1: Sickness Reports from Nearby Schools */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <School size={18} style={{ color: "var(--green-primary)" }} />
          <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>
            Sickness Reports from Nearby Schools
          </h2>
        </div>
        {reports.length === 0 ? (
          <div className="rounded-2xl py-10 text-center" style={{ background: "var(--gray-100)" }}>
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
              No school reports in your district.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {reports.map(r => (
              <div key={r.id} className="umoyo-card">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{r.school_name}</p>
                  <p className="text-xs flex-shrink-0" style={{ color: "#9ab8a4" }}>{r.report_date}</p>
                </div>
                <p className="text-sm mt-1" style={{ color: "#374151" }}>
                  <span className="font-semibold">{r.sick_count}</span> sick students
                  {r.grade ? ` · Grade ${r.grade}` : ""}
                  {r.class_name ? ` ${r.class_name}` : ""}
                </p>
                {r.notes && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {r.notes.split(",").map((s, i) => (
                      <span
                        key={i}
                        className="text-xs font-medium px-2 py-0.5 rounded-full"
                        style={{ background: "#fef9c3", color: "#a16207" }}
                      >
                        {s.trim()}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Active District Alerts */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle size={18} style={{ color: "#c2410c" }} />
          <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>
            Active District Alerts
          </h2>
        </div>
        {alerts.length === 0 ? (
          <div className="rounded-2xl py-10 text-center" style={{ background: "var(--gray-100)" }}>
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
              No active alerts in your district.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {alerts.map(a => {
              const s = ALERT_STYLE[a.alert_level] || ALERT_STYLE.watch;
              return (
                <div
                  key={a.id}
                  className="umoyo-card"
                  style={{ borderLeft: `3px solid ${s.border}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: s.bg, color: s.text }}
                    >
                      {s.label}
                    </span>
                    <p className="text-xs" style={{ color: "#9ab8a4" }}>
                      {new Date(a.triggered_at).toLocaleDateString()}
                    </p>
                  </div>
                  <p className="text-sm mt-2" style={{ color: "var(--text)" }}>{a.description}</p>
                  {a.affected_area && (
                    <p className="text-xs mt-1" style={{ color: "#9ab8a4" }}>
                      Area: {a.affected_area}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Other Clinics in District */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <Building2 size={18} style={{ color: "var(--green-primary)" }} />
          <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>
            Other Clinics in District
          </h2>
        </div>
        {clinics.length === 0 ? (
          <div className="rounded-2xl py-10 text-center" style={{ background: "var(--gray-100)" }}>
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
              No other clinics found in your district.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {clinics.map(c => (
              <div key={c.id} className="umoyo-card">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{c.name}</p>
                  {c.verified ? (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                          style={{ background: "#dcfce7", color: "#15803d" }}>
                      Verified
                    </span>
                  ) : (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                          style={{ background: "var(--gray-100)", color: "#9ab8a4" }}>
                      Unverified
                    </span>
                  )}
                </div>
                {c.address && (
                  <p className="text-xs mt-1" style={{ color: "#9ab8a4" }}>{c.address}</p>
                )}
                {c.contact_phone && (
                  <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{c.contact_phone}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
