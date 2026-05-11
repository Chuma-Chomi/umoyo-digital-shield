import { useState, useEffect } from "react";
import Layout from "../../components/Layout";
import { Loader2, BookOpen, AlertTriangle, BarChart2, Plus, GraduationCap } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import api from "../../utils/api";

const TABS = [
  { key: "report",  label: "Sick Report" },
  { key: "trends",  label: "Trends"      },
  { key: "alerts",  label: "Alerts"      },
];

// ── Sick Report Tab ────────────────────────────────────────
function SickReportTab() {
  const [sickCount,  setSickCount]  = useState("");
  const [grade,      setGrade]      = useState("");
  const [className,  setClassName]  = useState("");
  const [notes,      setNotes]      = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success,    setSuccess]    = useState("");
  const [error,      setError]      = useState("");
  const [reports,    setReports]    = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [stats,      setStats]      = useState(null);

  function loadReports() {
    return Promise.all([
      api.get("/school/sickness-reports"),
      api.get("/school/stats"),
    ]).then(([rr, rs]) => {
      setReports(rr.data);
      setStats(rs.data);
    });
  }

  useEffect(() => {
    loadReports().catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const count = Number(sickCount);
    if (!sickCount || isNaN(count) || count < 0) {
      setError("Please enter a valid sick count (0 or more).");
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      await api.post("/school/sickness-reports", {
        sick_count: count,
        grade:      grade.trim()     || undefined,
        class_name: className.trim() || undefined,
        notes:      notes.trim()     || undefined,
      });
      setSuccess("Report submitted successfully.");
      setSickCount(""); setGrade(""); setClassName(""); setNotes("");
      await loadReports();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to submit report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-2 gap-3">
          <div className="stat-card">
            <p className="stat-value">{stats.thisWeek}</p>
            <p className="stat-label">Sick this week</p>
          </div>
          <div className="stat-card">
            <p className="stat-value">{stats.thisMonth}</p>
            <p className="stat-label">Sick this month</p>
          </div>
        </div>
      )}

      {/* Submit form */}
      <div className="umoyo-card">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
               style={{ background: "var(--green-pale)" }}>
            <Plus size={16} style={{ color: "var(--green-primary)" }} />
          </div>
          <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>
            Submit Daily Sick Report
          </h2>
        </div>

        {error   && <p className="text-sm text-red-600 mb-3">{error}</p>}
        {success && <p className="text-sm mb-3" style={{ color: "var(--green-primary)" }}>{success}</p>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label className="block text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>
              Number of Sick Students <span style={{ color: "#dc2626" }}>*</span>
            </label>
            <input
              type="number"
              min="0"
              value={sickCount}
              onChange={e => setSickCount(e.target.value)}
              placeholder="e.g. 5"
              className="umoyo-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>
                Grade / Year
              </label>
              <input
                type="text"
                value={grade}
                onChange={e => setGrade(e.target.value)}
                placeholder="e.g. Grade 5"
                className="umoyo-input"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>
                Class Name
              </label>
              <input
                type="text"
                value={className}
                onChange={e => setClassName(e.target.value)}
                placeholder="e.g. 5A"
                className="umoyo-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>
              Notes (optional)
            </label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Symptoms observed, actions taken..."
              rows={3}
              className="umoyo-input resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="umoyo-btn-primary flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {submitting ? "Submitting..." : "Submit Report"}
          </button>
        </form>
      </div>

      {/* Recent reports */}
      <div>
        <h3 className="text-sm font-bold mb-3" style={{ color: "var(--text)" }}>
          Recent Reports
        </h3>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
          </div>
        ) : reports.length === 0 ? (
          <div className="umoyo-card py-8 text-center">
            <BookOpen size={28} className="mx-auto mb-2" style={{ color: "#9ab8a4" }} />
            <p className="text-sm" style={{ color: "#9ab8a4" }}>No reports yet. Submit your first report above.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {reports.map(r => (
              <div key={r.id} className="umoyo-card">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold" style={{ color: "var(--text)" }}>
                      {r.sick_count} student{r.sick_count !== 1 ? "s" : ""} sick
                    </p>
                    {(r.grade || r.class_name) && (
                      <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
                        {[r.grade, r.class_name].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    {r.notes && (
                      <p className="text-xs mt-1" style={{ color: "#5a7a63" }}>{r.notes}</p>
                    )}
                  </div>
                  <span className="text-xs flex-shrink-0" style={{ color: "#9ab8a4" }}>
                    {r.report_date}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Trends Tab ─────────────────────────────────────────────
function TrendsTab() {
  const [data,    setData]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  useEffect(() => {
    api.get("/school/trends")
      .then(r => {
        const rows = r.data.map(row => ({
          date:  row.report_date.slice(5),  // "MM-DD" for chart
          sick:  row.total_sick,
        }));
        setData(rows);
      })
      .catch(() => setError("Failed to load trends."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex justify-center py-16">
      <Loader2 size={32} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  if (error) return (
    <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="umoyo-card">
        <div className="flex items-center gap-2 mb-4">
          <BarChart2 size={18} style={{ color: "var(--green-primary)" }} />
          <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>
            Sick Students — Last 28 Days
          </h2>
        </div>

        {data.length === 0 ? (
          <div className="py-12 text-center">
            <BarChart2 size={32} className="mx-auto mb-2" style={{ color: "#9ab8a4" }} />
            <p className="text-sm" style={{ color: "#9ab8a4" }}>
              No data yet. Submit some sick reports to see trends.
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--gray-200)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "#9ab8a4" }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#9ab8a4" }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: "1px solid var(--gray-200)", fontSize: 13 }}
                formatter={v => [v, "Sick students"]}
              />
              <Bar dataKey="sick" fill="var(--green-primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {data.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="stat-card">
            <p className="stat-value">
              {data.reduce((s, d) => s + d.sick, 0)}
            </p>
            <p className="stat-label">Total reported (28 days)</p>
          </div>
          <div className="stat-card">
            <p className="stat-value">
              {Math.max(...data.map(d => d.sick))}
            </p>
            <p className="stat-label">Highest single day</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Alerts Tab ─────────────────────────────────────────────
const LEVEL_STYLE = {
  critical: { bg: "#fee2e2", text: "#991b1b", border: "#fca5a5" },
  warning:  { bg: "#ffedd5", text: "#9a3412", border: "#fdba74" },
  watch:    { bg: "#fef9c3", text: "#854d0e", border: "#fde047" },
};

function AlertsTab() {
  const [alerts,  setAlerts]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  useEffect(() => {
    api.get("/school/alerts")
      .then(r => setAlerts(r.data))
      .catch(() => setError("Failed to load alerts."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex justify-center py-16">
      <Loader2 size={32} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  if (error) return (
    <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm" style={{ color: "#9ab8a4" }}>
        Active disease outbreak alerts for your district.
      </p>

      {alerts.length === 0 ? (
        <div className="umoyo-card py-10 text-center">
          <AlertTriangle size={28} className="mx-auto mb-2" style={{ color: "#9ab8a4" }} />
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            No active alerts in your district.
          </p>
          <p className="text-xs mt-1" style={{ color: "#9ab8a4" }}>
            You will see alerts here when the district health team raises them.
          </p>
        </div>
      ) : (
        alerts.map(alert => {
          const s = LEVEL_STYLE[alert.alert_level] || LEVEL_STYLE.watch;
          return (
            <div
              key={alert.id}
              className="umoyo-card"
              style={{ borderLeft: `4px solid ${s.border}`, background: s.bg }}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={15} style={{ color: s.text, flexShrink: 0 }} />
                  <span
                    className="text-xs font-bold uppercase tracking-wide"
                    style={{ color: s.text }}
                  >
                    {alert.alert_level}
                  </span>
                </div>
                <span className="text-xs" style={{ color: s.text, opacity: 0.7 }}>
                  {new Date(alert.triggered_at).toLocaleDateString()}
                </span>
              </div>
              <p className="text-sm font-medium" style={{ color: s.text }}>{alert.description}</p>
              {alert.affected_area && (
                <p className="text-xs mt-1" style={{ color: s.text, opacity: 0.8 }}>
                  Area: {alert.affected_area}
                </p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

// ── Main Dashboard ─────────────────────────────────────────
export default function SchoolDashboard() {
  const [activeTab, setActiveTab] = useState("report");

  return (
    <Layout>
      {/* Tab bar */}
      <div
        className="sticky top-0 z-10 -mx-4 -mt-4"
        style={{ background: "white", borderBottom: "1px solid var(--gray-200)" }}
      >
        <div className="flex overflow-x-auto">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`tab-item whitespace-nowrap${activeTab === key ? " active" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-4">
        {activeTab === "report"  && <SickReportTab />}
        {activeTab === "trends"  && <TrendsTab />}
        {activeTab === "alerts"  && <AlertsTab />}
      </div>
    </Layout>
  );
}
