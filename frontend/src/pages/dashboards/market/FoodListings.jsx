import { useState, useEffect, useMemo } from "react";
import { Plus, Pencil, Trash2, Loader2, X, Leaf } from "lucide-react";
import api from "../../../utils/api";

const CATEGORIES = ["vegetables", "protein", "grains", "fruits", "dairy", "other"];

const STATUS_STYLE = {
  in_stock: { bg: "#dcfce7", text: "#15803d", label: "In Stock"  },
  low:      { bg: "#fef9c3", text: "#a16207", label: "Low"       },
  out:      { bg: "#fee2e2", text: "#b91c1c", label: "Out"       },
};

const CAT_STYLE = {
  vegetables: { bg: "#dcfce7", text: "#15803d" },
  protein:    { bg: "#fee2e2", text: "#b91c1c" },
  grains:     { bg: "#fef9c3", text: "#a16207" },
  fruits:     { bg: "#fce7f3", text: "#9d174d" },
  dairy:      { bg: "#e0f2fe", text: "#0369a1" },
  other:      { bg: "var(--gray-100)", text: "#5a7a63" },
};

const EMPTY_FORM = {
  food_name: "", category: "", price: "", unit: "", status: "in_stock", is_seasonal: false,
};

function StatusBadge({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.in_stock;
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: s.bg, color: s.text }}>
      {s.label}
    </span>
  );
}

function QuickStatusBtn({ current, value, label, onChange }) {
  const s = STATUS_STYLE[value];
  const active = current === value;
  return (
    <button
      onClick={() => onChange(value)}
      className="text-xs font-semibold px-2 py-1 rounded-lg"
      style={{
        background: active ? s.bg : "var(--gray-100)",
        color:      active ? s.text : "#9ab8a4",
        border:     active ? `1.5px solid ${s.text}` : "1.5px solid transparent",
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );
}

export default function FoodListings() {
  const [foods, setFoods]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState("");
  const [filter, setFilter]       = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState(null);
  const [form, setForm]           = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving]       = useState(false);
  const [deleting, setDeleting]   = useState(null);

  useEffect(() => {
    api.get("/market/foods")
      .then(r => setFoods(r.data))
      .catch(() => setError("Failed to load food listings."))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    if (filter === "all") return foods;
    return foods.filter(f => f.status === filter);
  }, [foods, filter]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setShowModal(true);
  };

  const openEdit = food => {
    setEditing(food);
    setForm({
      food_name:   food.food_name,
      category:    food.category || "",
      price:       food.price != null ? String(food.price) : "",
      unit:        food.unit || "",
      status:      food.status,
      is_seasonal: !!food.is_seasonal,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const validate = () => {
    const e = {};
    if (!form.food_name.trim()) e.food_name = "Food name is required";
    setFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        food_name:   form.food_name.trim(),
        category:    form.category || null,
        price:       form.price !== "" ? Number(form.price) : null,
        unit:        form.unit || null,
        status:      form.status,
        is_seasonal: form.is_seasonal,
      };
      if (editing) {
        const { data } = await api.put(`/market/foods/${editing.id}`, payload);
        setFoods(prev => prev.map(f => f.id === data.id ? data : f));
      } else {
        const { data } = await api.post("/market/foods", payload);
        setFoods(prev => [...prev, data]);
      }
      setShowModal(false);
    } catch {
      setError("Failed to save food listing.");
    } finally {
      setSaving(false);
    }
  };

  const deleteFood = async id => {
    setDeleting(id);
    try {
      await api.delete(`/market/foods/${id}`);
      setFoods(prev => prev.filter(f => f.id !== id));
    } catch {
      setError("Failed to delete listing.");
    } finally {
      setDeleting(null);
    }
  };

  const quickStatus = async (id, status) => {
    try {
      await api.post(`/market/foods/${id}/status`, { status });
      setFoods(prev => prev.map(f => f.id === id ? { ...f, status } : f));
    } catch {
      setError("Failed to update status.");
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pb-20">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Filter bar */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          ["all",      "All",      null],
          ["in_stock", "In Stock", STATUS_STYLE.in_stock],
          ["low",      "Low",      STATUS_STYLE.low],
          ["out",      "Out",      STATUS_STYLE.out],
        ].map(([key, label, s]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className="text-sm font-semibold px-3 whitespace-nowrap flex-shrink-0"
            style={{
              minHeight: "36px", borderRadius: "8px",
              background: filter === key ? (s ? s.bg : "var(--green-primary)") : "white",
              color:      filter === key ? (s ? s.text : "white") : "var(--text)",
              border:     filter === key ? "none" : "1.5px solid var(--gray-200)",
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Food cards */}
      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 rounded-2xl"
             style={{ background: "var(--gray-100)" }}>
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            {foods.length === 0 ? "No food listings yet." : "No items match this filter."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map(f => {
            const cat = CAT_STYLE[f.category] || CAT_STYLE.other;
            return (
              <div key={f.id} className="umoyo-card">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{f.food_name}</p>
                      {!!f.is_seasonal && (
                        <span className="flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full"
                              style={{ background: "#fce7f3", color: "#9d174d" }}>
                          <Leaf size={10} /> Seasonal
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      {f.category && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full"
                              style={{ background: cat.bg, color: cat.text }}>
                          {f.category}
                        </span>
                      )}
                      <StatusBadge status={f.status} />
                    </div>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button onClick={() => openEdit(f)}
                            className="p-2 rounded-lg"
                            style={{ background: "var(--gray-100)", color: "#5a7a63" }}>
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => deleteFood(f.id)}
                            disabled={deleting === f.id}
                            className="p-2 rounded-lg"
                            style={{ background: "#fee2e2", color: "#dc2626" }}>
                      {deleting === f.id
                        ? <Loader2 size={14} className="animate-spin" />
                        : <Trash2 size={14} />}
                    </button>
                  </div>
                </div>

                {f.price != null && (
                  <p className="text-sm font-semibold mt-1" style={{ color: "#374151" }}>
                    K{Number(f.price).toFixed(2)}{f.unit ? ` / ${f.unit}` : ""}
                  </p>
                )}

                {/* Quick status toggle */}
                <div className="flex gap-1.5 mt-2">
                  <QuickStatusBtn current={f.status} value="in_stock" label="In Stock" onChange={s => quickStatus(f.id, s)} />
                  <QuickStatusBtn current={f.status} value="low"      label="Low"      onChange={s => quickStatus(f.id, s)} />
                  <QuickStatusBtn current={f.status} value="out"      label="Out"      onChange={s => quickStatus(f.id, s)} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Add button */}
      <button
        onClick={openAdd}
        className="fixed flex items-center gap-2 font-bold text-sm md:hidden"
        style={{
          bottom: "84px", right: "16px",
          background: "var(--green-primary)", color: "white",
          padding: "14px 20px", borderRadius: "50px",
          border: "none", cursor: "pointer",
          boxShadow: "0 4px 16px rgba(26,107,60,0.4)", zIndex: 40,
        }}
      >
        <Plus size={18} /> Add Food
      </button>

      <button onClick={openAdd} className="hidden md:flex items-center justify-center gap-2 umoyo-btn-primary">
        <Plus size={18} /> Add Food Listing
      </button>

      {/* Add/Edit Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end"
          style={{ background: "rgba(0,0,0,0.45)" }}
          onClick={e => e.target === e.currentTarget && setShowModal(false)}
        >
          <div
            className="w-full rounded-t-2xl flex flex-col gap-4"
            style={{ background: "white", maxHeight: "90vh", overflowY: "auto", padding: "24px" }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>
                {editing ? "Edit Listing" : "Add Food Listing"}
              </h3>
              <button onClick={() => setShowModal(false)} style={{ color: "#9ab8a4" }}>
                <X size={20} />
              </button>
            </div>

            {/* Food Name */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Food Name *
              </label>
              <input
                type="text"
                value={form.food_name}
                onChange={e => setForm(f => ({ ...f, food_name: e.target.value }))}
                placeholder="e.g. Tomatoes"
                className="umoyo-input"
                style={formErrors.food_name ? { borderColor: "#f87171" } : {}}
              />
              {formErrors.food_name && (
                <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{formErrors.food_name}</p>
              )}
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Category
              </label>
              <select
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="umoyo-input"
              >
                <option value="">Select category</option>
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                ))}
              </select>
            </div>

            {/* Price + Unit */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                  Price (K)
                </label>
                <input
                  type="number"
                  value={form.price}
                  onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                  placeholder="0.00"
                  className="umoyo-input"
                  min="0" step="0.01"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                  Unit
                </label>
                <input
                  type="text"
                  value={form.unit}
                  onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                  placeholder="e.g. kg, bunch"
                  className="umoyo-input"
                />
              </div>
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Status
              </label>
              <div className="flex gap-2">
                {[["in_stock","In Stock"],["low","Low"],["out","Out"]].map(([val, label]) => (
                  <button
                    key={val}
                    onClick={() => setForm(f => ({ ...f, status: val }))}
                    className="flex-1 text-sm font-semibold py-2 rounded-xl"
                    style={{
                      background: form.status === val ? STATUS_STYLE[val].bg : "var(--gray-100)",
                      color:      form.status === val ? STATUS_STYLE[val].text : "#9ab8a4",
                      border:     "none", cursor: "pointer",
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Seasonal */}
            <div className="flex items-center justify-between py-2 px-3 rounded-xl"
                 style={{ background: "var(--gray-100)" }}>
              <div className="flex items-center gap-2">
                <Leaf size={16} style={{ color: "#9d174d" }} />
                <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>Seasonal Item</span>
              </div>
              <button
                onClick={() => setForm(f => ({ ...f, is_seasonal: !f.is_seasonal }))}
                className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors"
                style={{ background: form.is_seasonal ? "var(--green-primary)" : "#d1d5db", border: "none", cursor: "pointer" }}
              >
                <span
                  className="inline-block h-4 w-4 rounded-full bg-white transition-transform"
                  style={{ transform: form.is_seasonal ? "translateX(22px)" : "translateX(2px)" }}
                />
              </button>
            </div>

            <button
              onClick={save}
              disabled={saving}
              className="umoyo-btn-primary flex items-center justify-center gap-2"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Listing"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
