import { useState, useEffect } from "react";
import { Loader2, Users, ArrowRight } from "lucide-react";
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
    const label   = i === 0 ? "Today" : `${d.getDate()}/${d.getMonth() + 1}`;
    const found   = data.find(r => r.date === dateStr);
    result.push({ date: dateStr, label, count: found ? Number(found.count) : 0 });
  }
  return result;
}

function StatCard({ label, value, sub }) {
  return (
    <div className="umoyo-card text-center py-4">
      <p className="text-3xl font-black" style={{ color: "var(--green-primary)" }}>{value}</p>
      <p className="text-xs font-semibold mt-0.5" style={{ color: "var(--text)" }}>{label}</p>
      {sub && <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{sub}</p>}
    </div>
  );
}

export default function PatientTracking() {
  const [stats, setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState("");

  useEffect(() => {
    api.get("/clinic/patients/stats")
      .then(r => setStats(r.data))
      .catch(() => setError("Failed to load patient stats."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  if (error) return (
    <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
  );

  const chartData = fillDays(stats?.daily ?? [], 14);

  return (
    <div className="flex flex-col gap-5">

      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-2">
        <StatCard label="Today"      value={stats?.today ?? 0} />
        <StatCard label="This Week"  value={stats?.week  ?? 0} sub="7 days" />
        <StatCard label="This Month" value={stats?.month ?? 0} sub="30 days" />
      </div>

      {/* 14-day daily trend chart */}
      <div className="umoyo-card">
        <p className="text-sm font-bold mb-4" style={{ color: "var(--text)" }}>
          Daily Patient Trend — Last 14 Days
        </p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "#9ab8a4" }}
              interval={1}
            />
            <YAxis tick={{ fontSize: 11, fill: "#9ab8a4" }} allowDecimals={false} />
            <Tooltip
              contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }}
              cursor={{ fill: "var(--green-pale)" }}
            />
            <Bar dataKey="count" name="Patients" fill="#1a6b3c" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Referrals placeholder */}
      <div className="umoyo-card flex flex-col gap-3">
        <p className="text-sm font-bold" style={{ color: "var(--text)" }}>
          Incoming Referrals
        </p>
        <div
          className="flex flex-col items-center gap-2 py-6 rounded-xl"
          style={{ background: "var(--gray-100)" }}
        >
          <Users size={28} style={{ color: "#9ab8a4" }} />
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            No referrals at this time.
          </p>
          <p className="text-xs text-center px-4" style={{ color: "#9ab8a4" }}>
            Referral management from other institutions coming in a future update.
          </p>
        </div>
      </div>

    </div>
  );
}
