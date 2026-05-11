import { useState, useEffect } from "react";
import { Loader2, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import api from "../../../utils/api";

const STATUS_STYLE = {
  in_stock: { bg: "#dcfce7", text: "#15803d", label: "In Stock"  },
  low:      { bg: "#fef9c3", text: "#a16207", label: "Low"       },
  out:      { bg: "#fee2e2", text: "#b91c1c", label: "Out"       },
};

const CAT_COLORS = {
  vegetables: "#15803d",
  protein:    "#b91c1c",
  grains:     "#a16207",
  fruits:     "#9d174d",
  dairy:      "#0369a1",
  other:      "#5a7a63",
};

export default function MarketAnalytics() {
  const [analytics, setAnalytics]   = useState(null);
  const [needs, setNeeds]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState("");

  useEffect(() => {
    Promise.all([
      api.get("/market/analytics"),
      api.get("/market/community-needs"),
    ])
      .then(([r1, r2]) => {
        setAnalytics(r1.data);
        setNeeds(r2.data);
      })
      .catch(() => setError("Failed to load analytics."))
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

  return (
    <div className="flex flex-col gap-6 pb-6">

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: "Total Listed",  value: analytics.total,    bg: "var(--green-pale)", text: "var(--green-primary)" },
          { label: "In Stock",      value: analytics.in_stock, bg: "#dcfce7",           text: "#15803d" },
          { label: "Low Stock",     value: analytics.low,      bg: "#fef9c3",           text: "#a16207" },
          { label: "Out of Stock",  value: analytics.out,      bg: "#fee2e2",           text: "#b91c1c" },
        ].map(({ label, value, bg, text }) => (
          <div key={label} className="umoyo-card text-center py-3">
            <p className="text-2xl font-bold" style={{ color: text }}>{value}</p>
            <p className="text-xs font-medium mt-0.5" style={{ color: "#9ab8a4" }}>{label}</p>
          </div>
        ))}
      </div>

      {/* Community Needs */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp size={18} style={{ color: "var(--green-primary)" }} />
          <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>Community Needs</h2>
        </div>
        <p className="text-xs mb-3" style={{ color: "#9ab8a4" }}>
          Foods most planned by households in your district.
        </p>
        {needs.length === 0 ? (
          <div className="rounded-2xl py-8 text-center" style={{ background: "var(--gray-100)" }}>
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
              No meal plan data in your district yet.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {needs.map((n, i) => (
              <div
                key={i}
                className="flex items-center justify-between px-4 py-2.5 rounded-xl"
                style={{
                  background: n.i_sell ? "#dcfce7" : "#fff7ed",
                  border: `1.5px solid ${n.i_sell ? "#86efac" : "#fed7aa"}`,
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{
                      background: n.i_sell ? "#15803d" : "#c2410c",
                      color: "white",
                    }}
                  >
                    {i + 1}
                  </span>
                  <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>
                    {n.food_name}
                  </span>
                  {n.i_sell && (
                    <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full"
                          style={{ background: "#bbf7d0", color: "#15803d" }}>
                      You sell this
                    </span>
                  )}
                  {!n.i_sell && (
                    <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full"
                          style={{ background: "#fed7aa", color: "#c2410c" }}>
                      Opportunity
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold" style={{ color: n.i_sell ? "#15803d" : "#c2410c" }}>
                  {n.demand} plan{n.demand !== 1 ? "s" : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Category breakdown */}
      {analytics.by_category.length > 0 && (
        <section>
          <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>
            Your Stock by Category
          </h2>
          <div className="umoyo-card">
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={analytics.by_category} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fill: "#9ab8a4" }}
                  tickFormatter={v => v.charAt(0).toUpperCase() + v.slice(1)}
                />
                <YAxis tick={{ fontSize: 11, fill: "#9ab8a4" }} allowDecimals={false} />
                <Tooltip
                  formatter={v => [v, "Items"]}
                  labelFormatter={l => l.charAt(0).toUpperCase() + l.slice(1)}
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {analytics.by_category.map(entry => (
                    <Cell
                      key={entry.category}
                      fill={CAT_COLORS[entry.category] || "#5a7a63"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Most requested from own listings */}
      {analytics.most_requested.length > 0 && (
        <section>
          <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>
            Your Most Requested Foods
          </h2>
          <div className="flex flex-col gap-1.5">
            {analytics.most_requested.map((m, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-2.5 umoyo-card">
                <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>{m.food_name}</span>
                <span className="text-xs font-bold" style={{ color: "var(--green-primary)" }}>
                  {m.demand} plan{m.demand !== 1 ? "s" : ""}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
