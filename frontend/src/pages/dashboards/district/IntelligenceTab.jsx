import { useState, useEffect, useMemo } from "react";
import {
  Activity, Pill, AlertTriangle, Building2,
  ChevronDown, ChevronUp, Loader2, CheckCircle, XCircle, Archive,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import api from "../../../utils/api";

const DATE_RANGES = [
  { label: "Last 7 days",   days: 7  },
  { label: "Last 30 days",  days: 30 },
  { label: "Last 3 months", days: 90 },
];

const LINE_COLORS = [
  "#16a34a", "#2563eb", "#dc2626", "#d97706", "#7c3aed",
  "#0891b2", "#db2777", "#65a30d", "#ea580c", "#6366f1",
];

const ALERT_STYLE = {
  watch:    { bg: "#fef9c3", text: "#a16207", border: "#a16207", label: "Watch"    },
  warning:  { bg: "#fff7ed", text: "#c2410c", border: "#c2410c", label: "Warning"  },
  critical: { bg: "#fee2e2", text: "#b91c1c", border: "#b91c1c", label: "Critical" },
};

function StatCard({ icon: Icon, label, value, color, loading }) {
  return (
    <div className="umoyo-card flex items-center gap-4">
      <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
           style={{ background: color + "20" }}>
        <Icon size={22} style={{ color }} />
      </div>
      <div>
        <p className="text-xs font-medium" style={{ color: "#9ab8a4" }}>{label}</p>
        {loading ? (
          <div className="h-7 w-12 rounded animate-pulse mt-1" style={{ background: "var(--gray-100)" }} />
        ) : (
          <p className="text-2xl font-bold" style={{ color: "var(--text)" }}>{value ?? "—"}</p>
        )}
      </div>
    </div>
  );
}

function transformTrendsData(rows) {
  const weekMap = {};
  const schools = new Set();

  for (const row of rows) {
    schools.add(row.school_name);
    if (!weekMap[row.week]) weekMap[row.week] = { week: row.week };
    weekMap[row.week][row.school_name] = (weekMap[row.week][row.school_name] || 0) + row.sick_count;
  }

  const weeks = Object.keys(weekMap).sort();
  const schoolList = [...schools];

  // Fill missing weeks with 0
  const data = weeks.map(w => {
    const entry = { week: w };
    for (const s of schoolList) entry[s] = weekMap[w][s] || 0;
    return entry;
  });

  return { data, schools: schoolList };
}

function MedicineShortageRow({ clinic }) {
  const [open, setOpen] = useState(false);
  const outCount = clinic.medicines.filter(m => m.status === "out").length;
  const lowCount = clinic.medicines.filter(m => m.status === "low").length;

  return (
    <div className="umoyo-card p-0 overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{clinic.clinic_name}</p>
          <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
            {outCount > 0 && <span style={{ color: "#b91c1c" }}>{outCount} out of stock</span>}
            {outCount > 0 && lowCount > 0 && " · "}
            {lowCount > 0 && <span style={{ color: "#a16207" }}>{lowCount} low stock</span>}
          </p>
        </div>
        {open ? <ChevronUp size={16} style={{ color: "#9ab8a4" }} /> : <ChevronDown size={16} style={{ color: "#9ab8a4" }} />}
      </button>

      {open && (
        <div className="border-t px-4 pb-3 flex flex-col gap-1.5" style={{ borderColor: "var(--gray-200)" }}>
          {clinic.medicines.map(m => (
            <div key={m.id} className="flex items-center justify-between gap-2">
              <p className="text-sm" style={{ color: "var(--text)" }}>{m.name}</p>
              <div className="flex items-center gap-2">
                <span className="text-xs" style={{ color: "#9ab8a4" }}>
                  {m.quantity} {m.unit}
                </span>
                <span
                  className="text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={m.status === "out"
                    ? { background: "#fee2e2", color: "#b91c1c" }
                    : { background: "#fef9c3", color: "#a16207" }}
                >
                  {m.status === "out" ? "Out" : "Low"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function IntelligenceTab() {
  const [dateRange, setDateRange]     = useState(7);
  const [overview, setOverview]       = useState(null);
  const [trends, setTrends]           = useState([]);
  const [shortages, setShortages]     = useState([]);
  const [alerts, setAlerts]           = useState([]);
  const [nutritionRisk, setNutritionRisk] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError]             = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    Promise.all([
      api.get("/district/overview"),
      api.get(`/district/sickness-trends?days=${Math.max(dateRange, 56)}`),
      api.get("/district/medicine-shortages"),
      api.get("/district/alerts"),
      api.get("/district/nutrition-risk"),
    ])
      .then(([o, t, s, a, n]) => {
        setOverview(o.data);
        setTrends(t.data);
        setShortages(s.data);
        setAlerts(a.data);
        setNutritionRisk(n.data);
      })
      .catch(() => setError("Failed to load dashboard data."))
      .finally(() => setLoading(false));
  }, [dateRange]);

  const { data: chartData, schools } = useMemo(() => transformTrendsData(trends), [trends]);

  async function handleAlertAction(alertId, action) {
    setActionLoading(alertId + action);
    try {
      await api.post(`/district/alerts/${alertId}/${action}`);
      const { data } = await api.get("/district/alerts");
      setAlerts(data);
      const { data: ov } = await api.get("/district/overview");
      setOverview(ov);
    } catch {
      setError("Failed to update alert.");
    } finally {
      setActionLoading(null);
    }
  }

  return (
    <div className="flex flex-col gap-6 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={Activity}   label="Active Cases (7d)"    value={overview?.activeCases}         color="#16a34a" loading={loading} />
        <StatCard icon={Pill}       label="Medicine Shortages"   value={overview?.medicineShortages}   color="#ea580c" loading={loading} />
        <StatCard icon={AlertTriangle} label="Active Alerts"     value={overview?.activeAlerts}        color="#dc2626" loading={loading} />
        <StatCard icon={Building2}  label="Verified Institutions" value={overview?.verifiedInstitutions} color="#16a34a" loading={loading} />
      </div>

      {/* Date range filter */}
      <div className="flex gap-2 flex-wrap">
        {DATE_RANGES.map(r => (
          <button
            key={r.days}
            onClick={() => setDateRange(r.days)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors"
            style={dateRange === r.days
              ? { background: "var(--green-primary)", color: "white" }
              : { background: "var(--gray-100)", color: "var(--text)" }}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Sickness Trends */}
      <section>
        <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>
          Sickness Trends by School
        </h2>
        {loading ? (
          <div className="umoyo-card h-48 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : chartData.length === 0 ? (
          <div className="umoyo-card py-10 text-center">
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No sickness reports in this period.</p>
          </div>
        ) : (
          <div className="umoyo-card p-0 overflow-hidden">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={chartData} margin={{ top: 16, right: 16, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {schools.map((school, i) => (
                  <Line
                    key={school}
                    type="monotone"
                    dataKey={school}
                    stroke={LINE_COLORS[i % LINE_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Medicine Shortages */}
      <section>
        <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>
          Medicine Shortages
        </h2>
        {loading ? (
          <div className="umoyo-card h-16 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : shortages.length === 0 ? (
          <div className="umoyo-card py-10 text-center">
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No medicine shortages reported.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {shortages.map(c => <MedicineShortageRow key={c.clinic_id} clinic={c} />)}
          </div>
        )}
      </section>

      {/* Active Alerts */}
      <section>
        <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>
          Active Alerts
        </h2>
        {loading ? (
          <div className="umoyo-card h-16 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : alerts.length === 0 ? (
          <div className="umoyo-card py-10 text-center">
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No active alerts in your district.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {alerts.map(a => {
              const s = ALERT_STYLE[a.alert_level] || ALERT_STYLE.watch;
              return (
                <div key={a.id} className="umoyo-card" style={{ borderLeft: `3px solid ${s.border}` }}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                          style={{ background: s.bg, color: s.text }}>{s.label}</span>
                    <span className="text-xs" style={{ color: "#9ab8a4" }}>
                      {new Date(a.triggered_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm mb-1" style={{ color: "var(--text)" }}>{a.description}</p>
                  {a.affected_area && (
                    <p className="text-xs mb-2" style={{ color: "#9ab8a4" }}>Area: {a.affected_area}</p>
                  )}
                  <div className="flex gap-2 mt-2 flex-wrap">
                    <button
                      onClick={() => handleAlertAction(a.id, "confirm")}
                      disabled={!!actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#dcfce7", color: "#15803d" }}
                    >
                      <CheckCircle size={13} /> Confirm
                    </button>
                    <button
                      onClick={() => handleAlertAction(a.id, "dismiss")}
                      disabled={!!actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "var(--gray-100)", color: "#6b7280" }}
                    >
                      <XCircle size={13} /> Dismiss
                    </button>
                    <button
                      onClick={() => handleAlertAction(a.id, "resolve")}
                      disabled={!!actionLoading}
                      className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
                      style={{ background: "#dbeafe", color: "#1d4ed8" }}
                    >
                      <Archive size={13} /> Resolve
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Nutrition Risk */}
      <section>
        <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>
          Nutrition Risk
        </h2>
        {loading ? (
          <div className="umoyo-card h-24 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : (() => {
          const summary = nutritionRisk?.risk_summary;
          const markets = nutritionRisk?.at_risk_markets || [];
          if (!summary) return (
            <div className="umoyo-card py-8 text-center">
              <p className="text-sm" style={{ color: "#9ab8a4" }}>No nutrition data available.</p>
            </div>
          );
          const riskStyle = {
            high:   { bg: "#fee2e2", text: "#b91c1c", border: "#b91c1c", label: "High Risk"   },
            medium: { bg: "#fff7ed", text: "#c2410c", border: "#d97706", label: "Medium Risk" },
            low:    { bg: "#dcfce7", text: "#15803d", border: "#16a34a", label: "Low Risk"    },
          }[summary.risk] || { bg: "#f3f4f6", text: "#6b7280", border: "#9ca3af", label: "Unknown" };
          return (
            <div className="flex flex-col gap-2">
              {/* District-level summary card */}
              <div className="umoyo-card" style={{ borderLeft: `3px solid ${riskStyle.border}` }}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: riskStyle.bg, color: riskStyle.text }}>
                    {riskStyle.label}
                  </span>
                  <span className="text-xs" style={{ color: "#9ab8a4" }}>
                    {summary.available_categories.length} / 6 food groups in stock
                  </span>
                </div>
                {summary.available_categories.length > 0 && (
                  <p className="text-xs" style={{ color: "var(--text)" }}>
                    Available: <span style={{ color: "#15803d" }}>{summary.available_categories.join(", ")}</span>
                  </p>
                )}
                {summary.missing_categories.length > 0 && (
                  <p className="text-xs mt-0.5" style={{ color: "var(--text)" }}>
                    Missing: <span style={{ color: "#b91c1c" }}>{summary.missing_categories.join(", ")}</span>
                  </p>
                )}
              </div>

              {/* Per-market breakdown */}
              {markets.length > 0 && (
                <>
                  <p className="text-xs font-semibold mt-1" style={{ color: "#9ab8a4" }}>
                    Markets with low food diversity
                  </p>
                  {markets.map(m => (
                    <div key={m.market_id} className="umoyo-card" style={{ borderLeft: "3px solid #d97706" }}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{m.market_name}</p>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                              style={{ background: "#fef9c3", color: "#a16207" }}>
                          {m.available_categories} / 6
                        </span>
                      </div>
                      {m.address && (
                        <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{m.address}</p>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          );
        })()}
      </section>
    </div>
  );
}
