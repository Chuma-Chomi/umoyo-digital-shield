import { useState, useEffect, useRef } from "react";
import { FileText, Printer, Loader2, ChevronDown, ChevronUp, AlertTriangle, Pill, Activity, Apple } from "lucide-react";
import api from "../../../utils/api";

const REPORT_TYPES = [
  { key: "weekly",  label: "Weekly Report",  inputType: "week",  placeholder: "e.g. 2024-W15" },
  { key: "monthly", label: "Monthly Report", inputType: "month", placeholder: "e.g. 2024-05"  },
];

function defaultPeriod(type) {
  const now = new Date();
  if (type === "monthly") {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }
  // ISO week
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

// ── Report Display ────────────────────────────────────────

function Section({ icon: Icon, title, color, children }) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={16} style={{ color }} />
        <h4 className="text-sm font-bold" style={{ color: "var(--text)" }}>{title}</h4>
      </div>
      <div className="pl-6">{children}</div>
    </div>
  );
}

function Bullet({ children }) {
  return (
    <div className="flex items-start gap-2 text-sm mb-1" style={{ color: "#374151" }}>
      <span className="mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#9ab8a4" }} />
      <span>{children}</span>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div className="flex items-baseline gap-2 mb-1">
      <span className="text-xl font-bold" style={{ color: color || "var(--text)" }}>{value}</span>
      <span className="text-xs" style={{ color: "#9ab8a4" }}>{label}</span>
    </div>
  );
}

function ReportCard({ report, onPrint }) {
  const { data } = report;
  if (!data) return null;

  const totalShortages = (data.medicines?.shortages || []).length;
  const outCount = (data.medicines?.shortages || []).filter(m => m.status === "out").length;
  const alertCount = (data.alerts?.active || []).length;
  const atRiskCount = (data.nutrition?.markets_at_risk || []).length;

  return (
    <div className="umoyo-card" id="printable-report">
      {/* Report header */}
      <div className="flex items-start justify-between gap-3 mb-4 pb-3"
           style={{ borderBottom: "1px solid var(--gray-200)" }}>
        <div>
          <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>
            District Health Report — {data.period}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
            {data.type === "weekly" ? "Weekly" : "Monthly"} · {data.start} to {data.end}
          </p>
          <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
            Generated: {new Date(report.generated_at).toLocaleString()}
          </p>
        </div>
        <button
          onClick={onPrint}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl flex-shrink-0"
          style={{ background: "var(--gray-100)", color: "var(--text)" }}
        >
          <Printer size={13} /> Print
        </button>
      </div>

      {/* 1. Sickness Summary */}
      <Section icon={Activity} title="Sickness Summary" color="#16a34a">
        <Stat label="sick learners reported" value={data.sickness?.total_sick ?? 0} color="#dc2626" />
        <Stat label="schools affected" value={data.sickness?.schools_affected ?? 0} />
        {(data.sickness?.top_schools || []).length > 0 && (
          <div className="mt-2">
            <p className="text-xs font-semibold mb-1" style={{ color: "#9ab8a4" }}>Top affected schools:</p>
            {data.sickness.top_schools.map((s, i) => (
              <Bullet key={i}>{s.school_name} — {s.total_sick} sick learners</Bullet>
            ))}
          </div>
        )}
        {(data.sickness?.top_schools || []).length === 0 && (
          <Bullet>No sickness reports recorded in this period.</Bullet>
        )}
      </Section>

      {/* 2. Medicine Status */}
      <Section icon={Pill} title="Medicine Status" color="#ea580c">
        {totalShortages === 0 ? (
          <Bullet>No medicine shortages reported.</Bullet>
        ) : (
          <>
            <Stat label="items with shortages" value={totalShortages} color="#ea580c" />
            {outCount > 0 && <Bullet>{outCount} items completely out of stock.</Bullet>}
            {(data.medicines?.shortages || []).map((m, i) => (
              <Bullet key={i}>
                {m.name} — {m.clinic_name}
                {" "}<span style={m.status === "out" ? { color: "#b91c1c" } : { color: "#a16207" }}>
                  ({m.status === "out" ? "Out of stock" : `${m.quantity} ${m.unit} remaining`})
                </span>
              </Bullet>
            ))}
          </>
        )}
        {(data.medicines?.by_status || []).length > 0 && (
          <div className="mt-2 flex gap-3 flex-wrap">
            {data.medicines.by_status.map((s, i) => (
              <span key={i} className="text-xs font-semibold px-2 py-0.5 rounded-full"
                    style={s.status === "out"
                      ? { background: "#fee2e2", color: "#b91c1c" }
                      : s.status === "low"
                      ? { background: "#fef9c3", color: "#a16207" }
                      : { background: "#dcfce7", color: "#15803d" }}>
                {s.count} {s.status}
              </span>
            ))}
          </div>
        )}
      </Section>

      {/* 3. Alerts Summary */}
      <Section icon={AlertTriangle} title="Alerts Summary" color="#dc2626">
        {alertCount === 0 && (data.alerts?.by_level || []).length === 0 ? (
          <Bullet>No outbreak alerts in this period.</Bullet>
        ) : (
          <>
            {(data.alerts?.by_level || []).map((a, i) => (
              <Bullet key={i}>{a.count} {a.alert_level}-level alert{a.count !== 1 ? "s" : ""} triggered.</Bullet>
            ))}
            {alertCount > 0 && (
              <div className="mt-1">
                <p className="text-xs font-semibold mb-1" style={{ color: "#9ab8a4" }}>Currently active:</p>
                {data.alerts.active.map((a, i) => (
                  <Bullet key={i}>
                    [{a.alert_level.toUpperCase()}] {a.description}
                    {a.affected_area ? ` — ${a.affected_area}` : ""}
                  </Bullet>
                ))}
              </div>
            )}
          </>
        )}
      </Section>

      {/* 4. Top Symptoms */}
      <Section icon={Activity} title="Top Reported Symptoms" color="#7c3aed">
        {(data.symptoms || []).length === 0 ? (
          <Bullet>No symptom data recorded in this period.</Bullet>
        ) : (
          data.symptoms.map((s, i) => (
            <Bullet key={i}>{s.symptom} — {s.count} report{s.count !== 1 ? "s" : ""}</Bullet>
          ))
        )}
      </Section>

      {/* 5. Nutrition Notes */}
      <Section icon={Apple} title="Nutrition Notes" color="#d97706">
        {(data.nutrition?.by_category || []).length === 0 ? (
          <Bullet>No food availability data on record.</Bullet>
        ) : (
          <>
            {data.nutrition.by_category.map((c, i) => (
              <Bullet key={i}>{c.category} — {c.items} item{c.items !== 1 ? "s" : ""} available</Bullet>
            ))}
            {atRiskCount > 0 && (
              <div className="mt-2">
                <Bullet style={{ color: "#b91c1c" }}>
                  {atRiskCount} market{atRiskCount !== 1 ? "s" : ""} with critically low food category diversity (&lt;3 categories):
                </Bullet>
                {data.nutrition.markets_at_risk.map((m, i) => (
                  <Bullet key={i}>{m.name} — {m.categories} categories available</Bullet>
                ))}
              </div>
            )}
          </>
        )}
      </Section>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────

export default function ReportsTab() {
  const [reportType, setReportType] = useState("weekly");
  const [period, setPeriod]         = useState(() => defaultPeriod("weekly"));
  const [generating, setGenerating] = useState(false);
  const [current, setCurrent]       = useState(null);
  const [history, setHistory]       = useState([]);
  const [histLoading, setHistLoading] = useState(true);
  const [error, setError]           = useState("");
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    api.get("/district/reports")
      .then(r => setHistory(r.data))
      .catch(() => {})
      .finally(() => setHistLoading(false));
  }, []);

  function handleTypeChange(t) {
    setReportType(t);
    setPeriod(defaultPeriod(t));
  }

  async function handleGenerate() {
    if (!period.trim()) { setError("Please enter a period."); return; }
    setGenerating(true);
    setError("");
    try {
      const { data } = await api.post("/district/reports/generate", { type: reportType, period: period.trim() });
      setCurrent(data);
      setHistory(prev => [data, ...prev].slice(0, 10));
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to generate report.");
    } finally {
      setGenerating(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  const activeType = REPORT_TYPES.find(t => t.key === reportType);

  return (
    <div className="flex flex-col gap-6 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Generation panel */}
      <div className="umoyo-card flex flex-col gap-4">
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>Generate Report</h2>

        {/* Type selector */}
        <div className="flex gap-2">
          {REPORT_TYPES.map(t => (
            <button
              key={t.key}
              onClick={() => handleTypeChange(t.key)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
              style={reportType === t.key
                ? { background: "var(--green-primary)", color: "white" }
                : { background: "var(--gray-100)", color: "var(--text)" }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Period input */}
        <div>
          <label className="text-xs font-semibold mb-1 block" style={{ color: "#9ab8a4" }}>
            Period
          </label>
          <input
            type={activeType.inputType}
            value={period}
            onChange={e => setPeriod(e.target.value)}
            placeholder={activeType.placeholder}
            className="w-full rounded-xl px-3 py-2.5 text-sm border outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          />
          <p className="text-xs mt-1" style={{ color: "#9ab8a4" }}>
            Format: {activeType.placeholder}
          </p>
        </div>

        <button
          onClick={handleGenerate}
          disabled={generating}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold"
          style={{ background: "var(--green-primary)", color: "white" }}
        >
          {generating
            ? <><Loader2 size={16} className="animate-spin" /> Generating...</>
            : <><FileText size={16} /> Generate Report</>
          }
        </button>
      </div>

      {/* Current generated report */}
      {current && (
        <div>
          <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>
            Generated Report
          </h2>
          <ReportCard report={current} onPrint={handlePrint} />
        </div>
      )}

      {/* Previous reports */}
      <div>
        <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>
          Previous Reports
        </h2>
        {histLoading ? (
          <div className="umoyo-card h-16 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : history.length === 0 ? (
          <div className="umoyo-card py-10 text-center">
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No reports generated yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {history.map(r => (
              <div key={r.id} className="umoyo-card p-0 overflow-hidden">
                <button
                  onClick={() => setExpandedId(id => id === r.id ? null : r.id)}
                  className="w-full flex items-center justify-between px-4 py-3 text-left"
                >
                  <div>
                    <p className="text-sm font-bold" style={{ color: "var(--text)" }}>
                      {r.report_type === "weekly" ? "Weekly" : "Monthly"} · {r.period}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
                      {new Date(r.generated_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: "var(--gray-100)", color: "var(--text)" }}
                    >
                      View
                    </span>
                    {expandedId === r.id
                      ? <ChevronUp size={16} style={{ color: "#9ab8a4" }} />
                      : <ChevronDown size={16} style={{ color: "#9ab8a4" }} />
                    }
                  </div>
                </button>

                {expandedId === r.id && r.data && (
                  <div className="border-t px-4 pb-4 pt-3" style={{ borderColor: "var(--gray-200)" }}>
                    <ReportCard report={r} onPrint={handlePrint} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
