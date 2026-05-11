import { useState, useEffect } from "react";
import { Send, Loader2, Globe, MapPin, Map } from "lucide-react";
import api from "../../../utils/api";

const ALERT_TYPES = [
  { key: "info",     label: "Info",     style: { bg: "#dbeafe", text: "#1d4ed8", border: "#93c5fd" } },
  { key: "warning",  label: "Warning",  style: { bg: "#fff7ed", text: "#c2410c", border: "#fb923c" } },
  { key: "critical", label: "Critical", style: { bg: "#fee2e2", text: "#b91c1c", border: "#f87171" } },
];

const TYPE_STYLE = {
  info:     { bg: "#dbeafe", text: "#1d4ed8" },
  warning:  { bg: "#fff7ed", text: "#c2410c" },
  critical: { bg: "#fee2e2", text: "#b91c1c" },
};

const EMPTY_FORM = { title: "", message: "", type: "info", province_id: "", district_id: "" };

export default function AnnouncementsTab() {
  const [form, setForm]           = useState(EMPTY_FORM);
  const [sending, setSending]     = useState(false);
  const [error, setError]         = useState("");
  const [success, setSuccess]     = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [sent, setSent]           = useState([]);
  const [sentLoading, setSentLoading] = useState(true);
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);

  useEffect(() => {
    api.get("/locations/provinces").then(r => setProvinces(r.data)).catch(() => {});
    api.get("/admin/broadcast/sent")
      .then(r => setSent(r.data))
      .catch(() => {})
      .finally(() => setSentLoading(false));
  }, []);

  useEffect(() => {
    if (!form.province_id) { setDistricts([]); return; }
    api.get(`/locations/districts/${form.province_id}`).then(r => setDistricts(r.data)).catch(() => {});
    setForm(f => ({ ...f, district_id: "" }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.province_id]);

  function handleChange(field, value) {
    setForm(f => ({ ...f, [field]: value }));
    setError("");
    setSuccess("");
  }

  function handleSendClick() {
    if (!form.title.trim())   { setError("Title is required.");   return; }
    if (!form.message.trim()) { setError("Message is required."); return; }
    setShowConfirm(true);
  }

  async function confirmSend() {
    setShowConfirm(false);
    setSending(true);
    setError("");
    setSuccess("");
    try {
      const payload = { title: form.title.trim(), message: form.message.trim(), type: form.type };
      if (form.district_id)     payload.district_id  = Number(form.district_id);
      else if (form.province_id) payload.province_id = Number(form.province_id);

      const { data } = await api.post("/admin/broadcast", payload);
      setSuccess(`Broadcast sent to ${data.recipient_count} recipient${data.recipient_count !== 1 ? "s" : ""}.`);
      setForm(EMPTY_FORM);

      const { data: list } = await api.get("/admin/broadcast/sent");
      setSent(list);
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to send broadcast.");
    } finally {
      setSending(false);
    }
  }

  const selectedProvince = provinces.find(p => String(p.id) === String(form.province_id));
  const selectedDistrict = districts.find(d => String(d.id) === String(form.district_id));

  const scopeLabel = selectedDistrict
    ? `District — ${selectedDistrict.name}`
    : selectedProvince
    ? `Province — ${selectedProvince.name}`
    : "All Users in System";

  function targetLabel(n) {
    if (!n.target || n.target === "system_all") return "Entire System";
    if (n.target.startsWith("province:")) return `Province ${n.target.replace("province:", "")}`;
    if (n.target.startsWith("district:")) return `District ${n.target.replace("district:", "")}`;
    return n.target;
  }

  return (
    <div className="flex flex-col gap-6 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}
      {success && (
        <div className="px-4 py-3 rounded-xl text-sm text-green-700 bg-green-50 border border-green-200">{success}</div>
      )}

      {/* Broadcast form */}
      <div className="umoyo-card flex flex-col gap-4">
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>Send System Announcement</h2>

        <div>
          <label className="text-xs font-semibold mb-1 block" style={{ color: "#9ab8a4" }}>Title *</label>
          <input
            type="text"
            value={form.title}
            onChange={e => handleChange("title", e.target.value)}
            placeholder="Announcement title..."
            maxLength={120}
            className="w-full rounded-xl px-3 py-2.5 text-sm border outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          />
        </div>

        <div>
          <label className="text-xs font-semibold mb-1 block" style={{ color: "#9ab8a4" }}>Message *</label>
          <textarea
            rows={4}
            value={form.message}
            onChange={e => handleChange("message", e.target.value)}
            placeholder="Write your announcement here..."
            className="w-full rounded-xl px-3 py-2.5 text-sm border outline-none resize-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          />
        </div>

        <div>
          <label className="text-xs font-semibold mb-2 block" style={{ color: "#9ab8a4" }}>Alert Type</label>
          <div className="flex gap-2">
            {ALERT_TYPES.map(t => (
              <button key={t.key} onClick={() => handleChange("type", t.key)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={form.type === t.key
                  ? { background: t.style.bg, color: t.style.text, border: `1.5px solid ${t.style.border}` }
                  : { background: "var(--gray-100)", color: "#6b7280", border: "1.5px solid transparent" }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold mb-2 block" style={{ color: "#9ab8a4" }}>Target Scope</label>

          <button
            onClick={() => { handleChange("province_id", ""); handleChange("district_id", ""); }}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-left mb-2"
            style={!form.province_id && !form.district_id
              ? { background: "#dcfce7", color: "#15803d", border: "1.5px solid #86efac" }
              : { background: "var(--gray-100)", color: "var(--text)", border: "1.5px solid transparent" }}>
            <Globe size={16} /> All Users in System
          </button>

          <div className="flex gap-2">
            <div className="flex-1">
              <div className="flex items-center gap-1 mb-1">
                <Map size={12} style={{ color: "#9ab8a4" }} />
                <span className="text-xs font-semibold" style={{ color: "#9ab8a4" }}>Province</span>
              </div>
              <select
                value={form.province_id}
                onChange={e => handleChange("province_id", e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}>
                <option value="">All provinces</option>
                {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-1 mb-1">
                <MapPin size={12} style={{ color: "#9ab8a4" }} />
                <span className="text-xs font-semibold" style={{ color: "#9ab8a4" }}>District</span>
              </div>
              <select
                value={form.district_id}
                onChange={e => handleChange("district_id", e.target.value)}
                disabled={!form.province_id}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}>
                <option value="">All districts</option>
                {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>
        </div>

        <button
          onClick={handleSendClick}
          disabled={sending}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold"
          style={{ background: "var(--green-primary)", color: "white" }}>
          {sending
            ? <><Loader2 size={16} className="animate-spin" /> Sending...</>
            : <><Send size={16} /> Send Announcement</>}
        </button>
      </div>

      {/* Confirmation dialog */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
             style={{ background: "rgba(0,0,0,0.4)" }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <h3 className="text-base font-bold mb-2" style={{ color: "var(--text)" }}>Confirm Announcement</h3>
            <div className="mb-4 p-3 rounded-xl" style={{ background: "var(--gray-100)" }}>
              <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{form.title}</p>
              <p className="text-xs mt-1" style={{ color: "#6b7280" }}>{form.message}</p>
              <div className="flex gap-2 mt-2 flex-wrap">
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: TYPE_STYLE[form.type]?.bg, color: TYPE_STYLE[form.type]?.text }}>
                  {form.type}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: "#dcfce7", color: "#15803d" }}>
                  {scopeLabel}
                </span>
              </div>
            </div>
            <p className="text-sm mb-4" style={{ color: "#6b7280" }}>
              This will send a notification to all active users matching the target scope. Proceed?
            </p>
            <div className="flex gap-2">
              <button onClick={() => setShowConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={{ background: "var(--gray-100)", color: "var(--text)" }}>
                Cancel
              </button>
              <button onClick={confirmSend}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold"
                style={{ background: "var(--green-primary)", color: "white" }}>
                Send Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sent list */}
      <div>
        <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>Sent Announcements</h2>
        {sentLoading ? (
          <div className="umoyo-card h-16 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : sent.length === 0 ? (
          <div className="umoyo-card py-10 text-center">
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No announcements sent yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {sent.map(n => {
              const ts = TYPE_STYLE[n.type] || TYPE_STYLE.info;
              return (
                <div key={n.id} className="umoyo-card">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{n.title}</p>
                    <span className="text-xs flex-shrink-0" style={{ color: "#9ab8a4" }}>
                      {new Date(n.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs mb-2 line-clamp-2" style={{ color: "#6b7280" }}>{n.message}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                          style={{ background: ts.bg, color: ts.text }}>
                      {n.type}
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                          style={{ background: "#dcfce7", color: "#15803d" }}>
                      {targetLabel(n)}
                    </span>
                    {n.recipient_count != null && (
                      <span className="text-xs" style={{ color: "#9ab8a4" }}>
                        {n.recipient_count} recipient{n.recipient_count !== 1 ? "s" : ""}
                      </span>
                    )}
                    {n.sent_by_name && (
                      <span className="text-xs" style={{ color: "#9ab8a4" }}>by {n.sent_by_name}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
