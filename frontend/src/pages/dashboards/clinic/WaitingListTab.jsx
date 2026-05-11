import { useState, useEffect } from "react";
import { Loader2, Users, Clock } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import api from "../../../utils/api";

function fillDays(data, days) {
  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const label   = `${d.getDate()}/${d.getMonth() + 1}`;
    const found   = data.find(r => r.date === dateStr);
    result.push({ date: dateStr, label, count: found ? Number(found.count) : 0 });
  }
  return result;
}

export default function WaitingListTab() {
  const [current, setCurrent]   = useState(null);
  const [history, setHistory]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError]       = useState("");

  const [countInput, setCountInput] = useState("");
  const [waitInput, setWaitInput]   = useState("");

  useEffect(() => {
    Promise.all([
      api.get("/clinic/waiting-list"),
      api.get("/clinic/waiting-list/history"),
    ]).then(([cr, hr]) => {
      setCurrent(cr.data);
      setHistory(hr.data);
      if (cr.data) {
        setCountInput(String(cr.data.patient_count));
        setWaitInput(String(cr.data.estimated_wait_minutes));
      }
    }).catch(() => setError("Failed to load waiting list."))
      .finally(() => setLoading(false));
  }, []);

  const update = async () => {
    if (countInput === "") { setError("Patient count is required"); return; }
    setError("");
    setUpdating(true);
    try {
      const { data } = await api.post("/clinic/waiting-list", {
        patient_count:           Number(countInput),
        estimated_wait_minutes:  Number(waitInput) || 0,
      });
      setCurrent(data);
      // Refresh chart history
      const hr = await api.get("/clinic/waiting-list/history");
      setHistory(hr.data);
    } catch {
      setError("Failed to update waiting list.");
    } finally {
      setUpdating(false);
    }
  };

  const chartData = fillDays(history, 7);

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-5">

      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Current queue display */}
      <div className="umoyo-card flex flex-col items-center py-6 gap-2">
        <div
          className="flex items-center justify-center"
          style={{
            width: "80px", height: "80px", borderRadius: "50%",
            background: "var(--green-pale)",
          }}
        >
          <Users size={36} style={{ color: "var(--green-primary)" }} />
        </div>
        <p
          className="font-black"
          style={{ fontSize: "64px", lineHeight: 1, color: "var(--green-primary)" }}
        >
          {current?.patient_count ?? 0}
        </p>
        <p className="text-sm font-semibold" style={{ color: "#9ab8a4" }}>patients in queue</p>

        {current?.estimated_wait_minutes != null && (
          <div className="flex items-center gap-1.5 mt-1">
            <Clock size={14} style={{ color: "#9ab8a4" }} />
            <p className="text-sm font-semibold" style={{ color: "#5a7a63" }}>
              Est. wait: {current.estimated_wait_minutes} min
            </p>
          </div>
        )}

        {current?.recorded_at && (
          <p className="text-xs mt-1" style={{ color: "#9ab8a4" }}>
            Last updated: {current.recorded_at.replace("T", " ").slice(0, 16)}
          </p>
        )}
      </div>

      {/* Quick update form */}
      <div className="umoyo-card flex flex-col gap-3">
        <p className="text-sm font-bold" style={{ color: "var(--text)" }}>Update Queue</p>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
              Patients
            </label>
            <input
              type="number"
              value={countInput}
              onChange={e => setCountInput(e.target.value)}
              placeholder="0"
              className="umoyo-input"
              min="0"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
              Est. Wait (min)
            </label>
            <input
              type="number"
              value={waitInput}
              onChange={e => setWaitInput(e.target.value)}
              placeholder="0"
              className="umoyo-input"
              min="0"
            />
          </div>
        </div>
        <button
          onClick={update}
          disabled={updating}
          className="umoyo-btn-primary flex items-center justify-center gap-2"
        >
          {updating && <Loader2 size={16} className="animate-spin" />}
          {updating ? "Updating..." : "Update Waiting List"}
        </button>
      </div>

      {/* 7-day history chart */}
      <div className="umoyo-card">
        <p className="text-sm font-bold mb-4" style={{ color: "var(--text)" }}>
          Patients — Last 7 Days
        </p>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9ab8a4" }} />
            <YAxis tick={{ fontSize: 11, fill: "#9ab8a4" }} allowDecimals={false} />
            <Tooltip
              contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }}
              cursor={{ fill: "var(--green-pale)" }}
            />
            <Bar dataKey="count" name="Patients" fill="#1a6b3c" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

    </div>
  );
}
