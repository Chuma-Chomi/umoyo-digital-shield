import { useState, useEffect, useRef } from "react";
import { Loader2, RefreshCw, Users, Building2, FileText, Pill, UtensilsCrossed, Database, Activity } from "lucide-react";
import api from "../../../utils/api";

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="umoyo-card flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
           style={{ background: "var(--gray-100)" }}>
        <Icon size={18} style={{ color: "var(--green-primary)" }} />
      </div>
      <div>
        <p className="text-2xl font-bold" style={{ color: "var(--text)" }}>{value ?? "—"}</p>
        <p className="text-xs font-semibold" style={{ color: "#9ab8a4" }}>{label}</p>
        {sub && <p className="text-xs" style={{ color: "#9ab8a4" }}>{sub}</p>}
      </div>
    </div>
  );
}

export default function SystemMonitoringTab() {
  const [stats, setStats]                   = useState(null);
  const [logs, setLogs]                     = useState([]);
  const [logTotal, setLogTotal]             = useState(0);
  const [loading, setLoading]               = useState(true);
  const [logLoading, setLogLoading]         = useState(true);
  const [error, setError]                   = useState("");
  const [engineState, setEngineState]       = useState(null);
  const [engineRunning, setEngineRunning]   = useState(false);
  const [engineMsg, setEngineMsg]           = useState("");
  const intervalRef                         = useRef(null);

  function loadStats() {
    return api.get("/admin/system/stats").then(r => setStats(r.data));
  }

  function loadLogs() {
    setLogLoading(true);
    return api.get("/admin/audit-logs?limit=50")
      .then(r => { setLogs(r.data.logs); setLogTotal(r.data.total); })
      .catch(() => {})
      .finally(() => setLogLoading(false));
  }

  function loadEngineState() {
    return api.get("/admin/outbreak/status").then(r => setEngineState(r.data)).catch(() => {});
  }

  function triggerEngine() {
    setEngineRunning(true);
    setEngineMsg("");
    api.post("/admin/outbreak/run")
      .then(r => {
        setEngineMsg(r.data.message);
        loadEngineState();
      })
      .catch(() => setEngineMsg("Failed to trigger engine."))
      .finally(() => setEngineRunning(false));
  }

  useEffect(() => {
    setLoading(true);
    Promise.all([loadStats(), loadLogs(), loadEngineState()])
      .catch(() => setError("Failed to load system data."))
      .finally(() => setLoading(false));

    intervalRef.current = setInterval(loadLogs, 30000);
    return () => clearInterval(intervalRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-6 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      {/* Stats grid */}
      {stats && (
        <div className="grid grid-cols-2 gap-2">
          <StatCard icon={Users}           label="Total Users"      value={stats.totalUsers} />
          <StatCard icon={Users}           label="Active Users"     value={stats.activeUsers} />
          <StatCard icon={Building2}       label="Institutions"     value={stats.totalInstitutions}
                    sub={`${stats.verifiedInstitutions} verified`} />
          <StatCard icon={FileText}        label="Sickness Reports" value={stats.totalSicknessReports} />
          <StatCard icon={Pill}            label="Medicines"        value={stats.totalMedicines} />
          <StatCard icon={UtensilsCrossed} label="Meal Plans"       value={stats.totalMealPlans} />
          <div className="col-span-2">
            <StatCard icon={Database} label="Database Size" value={formatBytes(stats.dbSize)} />
          </div>
        </div>
      )}

      {/* Outbreak Engine Status */}
      <div className="umoyo-card flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
               style={{ background: "var(--gray-100)" }}>
            <Activity size={17} style={{ color: "var(--green-primary)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--text)" }}>Outbreak Engine Status</p>
            <p className="text-xs" style={{ color: "#9ab8a4" }}>
              Runs automatically every 6 hours · detects 40%+ spike above 4-week average
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold" style={{ color: "#9ab8a4" }}>Last run</p>
            <p className="text-sm font-bold" style={{ color: "var(--text)" }}>
              {engineState?.last_run
                ? new Date(engineState.last_run).toLocaleString()
                : "Not yet run"}
            </p>
          </div>
          <button
            onClick={triggerEngine}
            disabled={engineRunning}
            className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl"
            style={{ background: "var(--green-primary)", color: "#fff", opacity: engineRunning ? 0.6 : 1 }}>
            {engineRunning
              ? <><Loader2 size={13} className="animate-spin" /> Running…</>
              : <><RefreshCw size={13} /> Run Detection Now</>}
          </button>
        </div>

        {engineMsg && (
          <p className="text-xs px-3 py-2 rounded-lg"
             style={{ background: "var(--gray-100)", color: "var(--text)" }}>
            {engineMsg}
          </p>
        )}
      </div>

      {/* Audit log */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>Audit Log</h2>
            <p className="text-xs" style={{ color: "#9ab8a4" }}>
              {logTotal} total entries · auto-refreshes every 30s
            </p>
          </div>
          <button onClick={loadLogs}
            className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg"
            style={{ background: "var(--gray-100)", color: "var(--text)" }}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {logLoading ? (
          <div className="umoyo-card h-16 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : logs.length === 0 ? (
          <div className="umoyo-card py-8 text-center">
            <p className="text-sm" style={{ color: "#9ab8a4" }}>No audit log entries yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-[480px] overflow-y-auto">
            {logs.map(log => (
              <div key={log.id} className="umoyo-card py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color: "var(--text)" }}>
                      {log.action}
                      {log.table_name && (
                        <span className="font-normal" style={{ color: "#9ab8a4" }}> · {log.table_name}</span>
                      )}
                      {log.record_id && (
                        <span className="font-normal" style={{ color: "#9ab8a4" }}> #{log.record_id}</span>
                      )}
                    </p>
                    {log.user_name && (
                      <p className="text-xs" style={{ color: "#9ab8a4" }}>by {log.user_name}</p>
                    )}
                  </div>
                  <span className="text-xs flex-shrink-0" style={{ color: "#9ab8a4" }}>
                    {new Date(log.timestamp).toLocaleString()}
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
