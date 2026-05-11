import { useState, useEffect, useMemo } from "react";
import { Pencil, Trash2, Plus, Loader2, X, AlertTriangle, FileText, Printer } from "lucide-react";
import api from "../../../utils/api";

const CATEGORIES = ["Antimalarials", "Antibiotics", "Pain Relief", "Vitamins & Supplements",
                    "Vaccines", "IV Fluids", "Bandages & Dressings", "Other"];
const UNITS      = ["tablets", "capsules", "ml", "vials", "sachets", "packs", "other"];

const STATUS_STYLE = {
  available: { bg: "#dcfce7", text: "#15803d", label: "Available" },
  low:       { bg: "#fef9c3", text: "#a16207", label: "Low Stock"  },
  out:       { bg: "#fee2e2", text: "#b91c1c", label: "Out of Stock" },
};

function statusFromQty(qty) {
  const n = Number(qty) || 0;
  if (n === 0) return "out";
  if (n < 10)  return "low";
  return "available";
}

function isExpiringSoon(dateStr) {
  if (!dateStr) return false;
  const diff = (new Date(dateStr) - new Date()) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff <= 30;
}

function StatusBadge({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.available;
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: s.bg, color: s.text }}>
      {s.label}
    </span>
  );
}

const EMPTY_FORM = { name: "", category: "", quantity: "", expiry_date: "", unit: "tablets" };

export default function MedicineInventory() {
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState("");
  const [search, setSearch]       = useState("");
  const [filter, setFilter]       = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState(null);  // medicine object or null
  const [form, setForm]           = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving]       = useState(false);
  const [deleting, setDeleting]   = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [report, setReport]               = useState(null);

  const generateReport = async () => {
    setReportLoading(true);
    try {
      const { data } = await api.get("/clinic/report?type=weekly");
      setReport(data);
    } catch {
      setError("Failed to generate report.");
    } finally {
      setReportLoading(false);
    }
  };

  const printReport = () => {
    const low  = report.low_stock.map(m => `  • ${m.name} — ${m.quantity} ${m.unit} (${m.status})`).join("\n") || "  None";
    const out  = report.out_of_stock.map(m => `  • ${m.name}`).join("\n") || "  None";
    const html = `<!DOCTYPE html><html><head><title>Clinic Report</title>
<style>body{font-family:sans-serif;padding:32px;max-width:600px;margin:auto}
h1{font-size:20px;margin-bottom:4px}h2{font-size:15px;margin-top:20px;border-bottom:1px solid #ddd;padding-bottom:4px}
p,li{font-size:14px;line-height:1.6}pre{font-size:13px;white-space:pre-wrap}</style></head>
<body><h1>${report.clinic_name}</h1>
<p style="color:#888">${report.report_type.charAt(0).toUpperCase() + report.report_type.slice(1)} Report · Generated ${new Date(report.generated_at).toLocaleString()}</p>
<h2>Summary</h2>
<p>Total Medicines Listed: <strong>${report.total_medicines}</strong></p>
<p>Patients This Period: <strong>${report.patient_count}</strong></p>
<h2>Low Stock (${report.low_stock.length})</h2><pre>${low}</pre>
<h2>Out of Stock (${report.out_of_stock.length})</h2><pre>${out}</pre>
</body></html>`;
    const w = window.open("", "_blank");
    w.document.write(html);
    w.document.close();
    w.print();
  };

  useEffect(() => {
    api.get("/clinic/medicines")
      .then(r => setMedicines(r.data))
      .catch(() => setError("Failed to load medicines."))
      .finally(() => setLoading(false));
  }, []);

  // Summary counts
  const summary = useMemo(() => ({
    total:    medicines.length,
    low:      medicines.filter(m => m.status === "low").length,
    out:      medicines.filter(m => m.status === "out").length,
    expiring: medicines.filter(m => isExpiringSoon(m.expiry_date)).length,
  }), [medicines]);

  // Filtered + searched list
  const visible = useMemo(() => medicines.filter(m => {
    const matchFilter = filter === "all" || m.status === filter;
    const matchSearch = !search || m.name.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  }), [medicines, filter, search]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setShowModal(true);
  };

  const openEdit = med => {
    setEditing(med);
    setForm({
      name:        med.name,
      category:    med.category || "",
      quantity:    String(med.quantity),
      expiry_date: med.expiry_date || "",
      unit:        med.unit || "tablets",
    });
    setFormErrors({});
    setShowModal(true);
  };

  const closeModal = () => { setShowModal(false); setSaving(false); };

  const handleQtyChange = val => {
    setForm(f => ({ ...f, quantity: val }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Name is required";
    if (form.quantity === "" || isNaN(Number(form.quantity))) e.quantity = "Valid quantity is required";
    setFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        name:        form.name.trim(),
        category:    form.category || null,
        quantity:    Number(form.quantity),
        expiry_date: form.expiry_date || null,
        unit:        form.unit,
      };
      if (editing) {
        const { data } = await api.put(`/clinic/medicines/${editing.id}`, payload);
        setMedicines(prev => prev.map(m => m.id === data.id ? data : m));
      } else {
        const { data } = await api.post("/clinic/medicines", payload);
        setMedicines(prev => [...prev, data]);
      }
      closeModal();
    } catch {
      setError("Failed to save medicine. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const deleteMed = async id => {
    setDeleting(id);
    try {
      await api.delete(`/clinic/medicines/${id}`);
      setMedicines(prev => prev.filter(m => m.id !== id));
    } catch {
      setError("Failed to delete medicine.");
    } finally {
      setDeleting(null);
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

      {/* Generate Report button */}
      <button
        onClick={generateReport}
        disabled={reportLoading}
        className="flex items-center justify-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-xl"
        style={{
          background: "var(--green-pale)", color: "var(--green-primary)",
          border: "1.5px solid var(--green-primary)", cursor: "pointer",
        }}
      >
        {reportLoading
          ? <Loader2 size={15} className="animate-spin" />
          : <FileText size={15} />}
        {reportLoading ? "Generating..." : "Generate Weekly Report"}
      </button>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Total",        value: summary.total,    bg: "var(--green-pale)", text: "var(--green-primary)" },
          { label: "Low Stock",    value: summary.low,      bg: "#fef9c3",           text: "#a16207" },
          { label: "Out of Stock", value: summary.out,      bg: "#fee2e2",           text: "#b91c1c" },
          { label: "Expiring",     value: summary.expiring, bg: "#fff7ed",           text: "#c2410c" },
        ].map(({ label, value, bg, text }) => (
          <div key={label} className="umoyo-card text-center py-3">
            <p className="text-2xl font-bold" style={{ color: text }}>{value}</p>
            <p className="text-xs font-medium mt-0.5" style={{ color: "#9ab8a4" }}>{label}</p>
          </div>
        ))}
      </div>

      {/* Search */}
      <input
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search medicines..."
        className="umoyo-input"
      />

      {/* Filter buttons */}
      <div className="flex gap-2">
        {[["all","All"], ["available","Available"], ["low","Low"], ["out","Out"]].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className="text-sm font-semibold px-3"
            style={{
              minHeight: "36px", borderRadius: "8px",
              background: filter === key ? "var(--green-primary)" : "white",
              color:      filter === key ? "white" : "var(--text)",
              border:     filter === key ? "none" : "1.5px solid var(--gray-200)",
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Medicine list */}
      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 rounded-2xl"
             style={{ background: "var(--gray-100)" }}>
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            {medicines.length === 0 ? "No medicines added yet." : "No medicines match your filter."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map(med => (
            <div key={med.id} className="umoyo-card">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{med.name}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    {med.category && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full"
                            style={{ background: "var(--gray-100)", color: "#5a7a63" }}>
                        {med.category}
                      </span>
                    )}
                    <StatusBadge status={med.status} />
                  </div>
                </div>
                <div className="flex gap-1.5 flex-shrink-0">
                  <button
                    onClick={() => openEdit(med)}
                    className="p-2 rounded-lg"
                    style={{ background: "var(--gray-100)", color: "#5a7a63" }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => deleteMed(med.id)}
                    disabled={deleting === med.id}
                    className="p-2 rounded-lg"
                    style={{ background: "#fee2e2", color: "#dc2626" }}
                  >
                    {deleting === med.id
                      ? <Loader2 size={15} className="animate-spin" />
                      : <Trash2 size={15} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between mt-2">
                <p className="text-sm font-semibold" style={{ color: "#374151" }}>
                  {med.quantity} {med.unit}
                </p>
                {med.expiry_date && (
                  <p className="text-xs flex items-center gap-1"
                     style={{ color: isExpiringSoon(med.expiry_date) ? "#c2410c" : "#9ab8a4" }}>
                    {isExpiringSoon(med.expiry_date) && <AlertTriangle size={11} />}
                    Exp: {med.expiry_date}
                  </p>
                )}
              </div>
            </div>
          ))}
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
          boxShadow: "0 4px 16px rgba(26,107,60,0.4)",
          zIndex: 40,
        }}
      >
        <Plus size={18} /> Add Medicine
      </button>

      {/* Desktop Add button */}
      <button
        onClick={openAdd}
        className="hidden md:flex items-center justify-center gap-2 umoyo-btn-primary"
      >
        <Plus size={18} /> Add Medicine
      </button>

      {/* Report Modal */}
      {report && (
        <div
          className="fixed inset-0 z-50 flex items-end"
          style={{ background: "rgba(0,0,0,0.45)" }}
          onClick={e => e.target === e.currentTarget && setReport(null)}
        >
          <div
            className="w-full rounded-t-2xl flex flex-col gap-4"
            style={{ background: "white", maxHeight: "90vh", overflowY: "auto", padding: "24px" }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>
                  {report.clinic_name}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
                  {report.report_type.charAt(0).toUpperCase() + report.report_type.slice(1)} Report ·{" "}
                  {new Date(report.generated_at).toLocaleString()}
                </p>
              </div>
              <button onClick={() => setReport(null)} style={{ color: "#9ab8a4" }}>
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Total Medicines",  value: report.total_medicines  },
                { label: "Patients (period)", value: report.patient_count    },
                { label: "Low Stock Items",  value: report.low_stock.length },
                { label: "Out of Stock",     value: report.out_of_stock.length },
              ].map(({ label, value }) => (
                <div key={label} className="umoyo-card text-center py-2">
                  <p className="text-xl font-bold" style={{ color: "var(--green-primary)" }}>{value}</p>
                  <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{label}</p>
                </div>
              ))}
            </div>

            {report.low_stock.length > 0 && (
              <div>
                <p className="text-xs font-bold mb-2" style={{ color: "#a16207" }}>
                  Low Stock ({report.low_stock.length})
                </p>
                <div className="flex flex-col gap-1">
                  {report.low_stock.map((m, i) => (
                    <div key={i} className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg"
                         style={{ background: "#fef9c3" }}>
                      <span style={{ color: "#92400e" }}>{m.name}</span>
                      <span style={{ color: "#a16207", fontWeight: 600 }}>{m.quantity} {m.unit}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {report.out_of_stock.length > 0 && (
              <div>
                <p className="text-xs font-bold mb-2" style={{ color: "#b91c1c" }}>
                  Out of Stock ({report.out_of_stock.length})
                </p>
                <div className="flex flex-col gap-1">
                  {report.out_of_stock.map((m, i) => (
                    <div key={i} className="text-xs px-3 py-1.5 rounded-lg"
                         style={{ background: "#fee2e2", color: "#b91c1c" }}>
                      {m.name}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={printReport}
              className="umoyo-btn-primary flex items-center justify-center gap-2"
            >
              <Printer size={16} /> Print Report
            </button>
          </div>
        </div>
      )}

      {/* Slide-up modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end"
          style={{ background: "rgba(0,0,0,0.45)" }}
          onClick={e => e.target === e.currentTarget && closeModal()}
        >
          <div
            className="w-full rounded-t-2xl flex flex-col gap-4"
            style={{ background: "white", maxHeight: "90vh", overflowY: "auto", padding: "24px" }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>
                {editing ? "Edit Medicine" : "Add Medicine"}
              </h3>
              <button onClick={closeModal} style={{ color: "#9ab8a4" }}>
                <X size={20} />
              </button>
            </div>

            {/* Name */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Medicine Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Paracetamol 500mg"
                className="umoyo-input"
                style={formErrors.name ? { borderColor: "#f87171" } : {}}
              />
              {formErrors.name && <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{formErrors.name}</p>}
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
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* Quantity + auto status */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Quantity *
              </label>
              <input
                type="number"
                value={form.quantity}
                onChange={e => handleQtyChange(e.target.value)}
                placeholder="e.g. 100"
                className="umoyo-input"
                min="0"
                style={formErrors.quantity ? { borderColor: "#f87171" } : {}}
              />
              {formErrors.quantity
                ? <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{formErrors.quantity}</p>
                : form.quantity !== "" && (
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <p className="text-xs" style={{ color: "#9ab8a4" }}>Auto status:</p>
                    <StatusBadge status={statusFromQty(form.quantity)} />
                  </div>
                )
              }
            </div>

            {/* Unit */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Unit
              </label>
              <select
                value={form.unit}
                onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                className="umoyo-input"
              >
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>

            {/* Expiry date */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                Expiry Date (optional)
              </label>
              <input
                type="date"
                value={form.expiry_date}
                onChange={e => setForm(f => ({ ...f, expiry_date: e.target.value }))}
                className="umoyo-input"
              />
            </div>

            {/* Save */}
            <button
              onClick={save}
              disabled={saving}
              className="umoyo-btn-primary flex items-center justify-center gap-2"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Medicine"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
