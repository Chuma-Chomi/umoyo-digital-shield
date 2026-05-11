import { useState, useEffect } from "react";
import { Loader2, CheckCircle } from "lucide-react";
import api from "../../../utils/api";

const STATUS_STYLE = {
  in_stock: { bg: "#dcfce7", text: "#15803d", label: "In Stock"  },
  low:      { bg: "#fef9c3", text: "#a16207", label: "Low"       },
  out:      { bg: "#fee2e2", text: "#b91c1c", label: "Out"       },
};

function StatusBtn({ current, value, label, onChange }) {
  const s = STATUS_STYLE[value];
  const active = current === value;
  return (
    <button
      onClick={() => onChange(value)}
      className="text-xs font-semibold px-3 py-1.5 rounded-lg"
      style={{
        background: active ? s.bg : "white",
        color:      active ? s.text : "#9ab8a4",
        border:     active ? `1.5px solid ${s.text}` : "1.5px solid var(--gray-200)",
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );
}

export default function DailyUpdate() {
  const [foods, setFoods]       = useState([]);
  const [pending, setPending]   = useState({});  // id -> new status
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);
  const [error, setError]       = useState("");

  useEffect(() => {
    api.get("/market/foods")
      .then(r => setFoods(r.data))
      .catch(() => setError("Failed to load foods."))
      .finally(() => setLoading(false));
  }, []);

  const setStatus = (id, status) => {
    setPending(p => ({ ...p, [id]: status }));
  };

  const getStatus = food => pending[food.id] ?? food.status;

  const updateAll = async () => {
    const changes = Object.entries(pending);
    if (changes.length === 0) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      await Promise.all(
        changes.map(([id, status]) =>
          api.post(`/market/foods/${id}/status`, { status })
        )
      );
      setFoods(prev =>
        prev.map(f => pending[f.id] ? { ...f, status: pending[f.id] } : f)
      );
      setPending({});
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Some updates failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  const pendingCount = Object.keys(pending).length;

  return (
    <div className="flex flex-col gap-3 pb-32">
      <div>
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>
          Daily Stock Update
        </h2>
        <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
          Tap the status for each item, then press Update All.
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm text-green-700 bg-green-50 border border-green-200">
          <CheckCircle size={16} /> All updates saved successfully.
        </div>
      )}

      {foods.length === 0 ? (
        <div className="rounded-2xl py-10 text-center" style={{ background: "var(--gray-100)" }}>
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            No food listings yet. Add some in the Food Listings tab.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {foods.map(f => {
            const current = getStatus(f);
            const changed = pending[f.id] != null;
            const s = STATUS_STYLE[current];
            return (
              <div
                key={f.id}
                className="umoyo-card"
                style={changed ? { borderLeft: "3px solid var(--green-primary)" } : {}}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold truncate" style={{ color: "var(--text)" }}>
                      {f.food_name}
                    </p>
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-full mt-0.5 inline-block"
                      style={{ background: s.bg, color: s.text }}
                    >
                      {s.label}
                    </span>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <StatusBtn current={current} value="in_stock" label="In Stock" onChange={v => setStatus(f.id, v)} />
                    <StatusBtn current={current} value="low"      label="Low"      onChange={v => setStatus(f.id, v)} />
                    <StatusBtn current={current} value="out"      label="Out"      onChange={v => setStatus(f.id, v)} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky Update All button */}
      {foods.length > 0 && (
        <div
          className="fixed bottom-0 left-0 right-0 z-30 px-4 pb-6 pt-3"
          style={{ background: "linear-gradient(to top, white 70%, transparent)" }}
        >
          <button
            onClick={updateAll}
            disabled={saving || pendingCount === 0}
            className="w-full flex items-center justify-center gap-2 umoyo-btn-primary"
            style={{ opacity: pendingCount === 0 ? 0.5 : 1 }}
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving
              ? "Saving..."
              : pendingCount > 0
              ? `Update All (${pendingCount} change${pendingCount > 1 ? "s" : ""})`
              : "No Changes Pending"}
          </button>
        </div>
      )}
    </div>
  );
}
