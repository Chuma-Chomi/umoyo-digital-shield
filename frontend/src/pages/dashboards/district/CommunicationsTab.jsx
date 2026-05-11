import { useState, useEffect } from "react";
import { Send, Loader2, Users, School, Building2, Heart } from "lucide-react";
import api from "../../../utils/api";

const ALERT_TYPES = [
  { key: "info",     label: "Info",     style: { bg: "#dbeafe", text: "#1d4ed8", border: "#93c5fd" } },
  { key: "warning",  label: "Warning",  style: { bg: "#fff7ed", text: "#c2410c", border: "#fb923c" } },
  { key: "critical", label: "Critical", style: { bg: "#fee2e2", text: "#b91c1c", border: "#f87171" } },
];

const TARGETS = [
  { key: "all",       label: "All Users in District",     icon: Users      },
  { key: "schools",   label: "Schools Only",              icon: School     },
  { key: "clinics",   label: "Clinics Only",              icon: Building2  },
  { key: "community", label: "Community Members Only",    icon: Heart      },
];

const EMPTY_FORM = { title: "", message: "", type: "info", target: "all" };

const TYPE_STYLE = {
  info:     { bg: "#dbeafe", text: "#1d4ed8" },
  warning:  { bg: "#fff7ed", text: "#c2410c" },
  critical: { bg: "#fee2e2", text: "#b91c1c" },
};

const TARGET_LABEL = {
  all:       "All Users",
  schools:   "Schools",
  clinics:   "Clinics",
  community: "Community",
};

export default function CommunicationsTab() {
  const [form, setForm]         = useState(EMPTY_FORM);
  const [sending, setSending]   = useState(false);
  const [error, setError]       = useState("");
  const [success, setSuccess]   = useState("");
  const [sent, setSent]         = useState([]);
  const [sentLoading, setSentLoading] = useState(true);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    api.get("/district/notifications/sent")
      .then(r => setSent(r.data))
      .catch(() => {})
      .finally(() => setSentLoading(false));
  }, []);

  function handleChange(field, value) {
    setForm(f => ({ ...f, [field]: value }));
    setError("");
    setSuccess("");
  }

  function handleSendClick() {
    if (!form.title.trim()) { setError("Title is required."); return; }
    if (!form.message.trim()) { setError("Message is required."); return; }
    setShowConfirm(true);
  }

  async function confirmSend() {
    setShowConfirm(false);
    setSending(true);
    setError("");
    setSuccess("");
    try {
      const { data } = await api.post("/district/broadcast", form);
      setSuccess(`Broadcast sent to ${data.recipient_count} recipient${data.recipient_count !== 1 ? "s" : ""}.`);
      setForm(EMPTY_FORM);
      // Refresh sent list
      const { data: list } = await api.get("/district/notifications/sent");
      setSent(list);
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to send broadcast.");
    } finally {
      setSending(false);
    }
  }

  const selectedType  = ALERT_TYPES.find(t => t.key === form.type) || ALERT_TYPES[0];
  const selectedTarget = TARGETS.find(t => t.key === form.target) || TARGETS[0];

  return (
    <div className="flex flex-col gap-6 pb-6">

      {/* Feedback messages */}
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}
      {success && (
        <div className="px-4 py-3 rounded-xl text-sm text-green-700 bg-green-50 border border-green-200">{success}</div>
      )}

      {/* Broadcast form */}
      <div className="umoyo-card flex flex-col gap-4">
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>Send Broadcast</h2>

        {/* Title */}
        <div>
          <label className="text-xs font-semibold mb-1 block" style={{ color: "#9ab8a4" }}>Title *</label>
          <input
            type="text"
            value={form.title}
            onChange={e => handleChange("title", e.target.value)}
            placeholder="e.g. Cholera Alert — Lavushimanda"
            maxLength={120}
            className="w-full rounded-xl px-3 py-2.5 text-sm border outline-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          />
        </div>

        {/* Message */}
        <div>
          <label className="text-xs font-semibold mb-1 block" style={{ color: "#9ab8a4" }}>Message *</label>
          <textarea
            rows={4}
            value={form.message}
            onChange={e => handleChange("message", e.target.value)}
            placeholder="Write your broadcast message here..."
            className="w-full rounded-xl px-3 py-2.5 text-sm border outline-none resize-none"
            style={{ borderColor: "var(--gray-200)", color: "var(--text)" }}
          />
        </div>

        {/* Alert type */}
        <div>
          <label className="text-xs font-semibold mb-2 block" style={{ color: "#9ab8a4" }}>Alert Type</label>
          <div className="flex gap-2">
            {ALERT_TYPES.map(t => (
              <button
                key={t.key}
                onClick={() => handleChange("type", t.key)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={form.type === t.key
                  ? { background: t.style.bg, color: t.style.text, border: `1.5px solid ${t.style.border}` }
                  : { background: "var(--gray-100)", color: "#6b7280", border: "1.5px solid transparent" }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Target audience */}
        <div>
          <label className="text-xs font-semibold mb-2 block" style={{ color: "#9ab8a4" }}>Target Audience</label>
          <div className="flex flex-col gap-2">
            {TARGETS.map(t => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  onClick={() => handleChange("target", t.key)}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-left"
                  style={form.target === t.key
                    ? { background: "#dcfce7", color: "#15803d", border: "1.5px solid #86efac" }
                    : { background: "var(--gray-100)", color: "var(--text)", border: "1.5px solid transparent" }}
                >
                  <Icon size={16} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Send button */}
        <button
          onClick={handleSendClick}
          disabled={sending}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold"
          style={{ background: "var(--green-primary)", color: "white" }}
        >
          {sending
            ? <><Loader2 size={16} className="animate-spin" /> Sending...</>
            : <><Send size={16} /> Send Broadcast</>
          }
        </button>
      </div>

      {/* Confirmation dialog */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
             style={{ background: "rgba(0,0,0,0.4)" }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <h3 className="text-base font-bold mb-2" style={{ color: "var(--text)" }}>
              Confirm Broadcast
            </h3>
            <div className="mb-4 p-3 rounded-xl" style={{ background: "var(--gray-100)" }}>
              <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{form.title}</p>
              <p className="text-xs mt-1" style={{ color: "#6b7280" }}>{form.message}</p>
              <div className="flex gap-2 mt-2 flex-wrap">
                <span
                  className="text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: TYPE_STYLE[form.type]?.bg, color: TYPE_STYLE[form.type]?.text }}
                >
                  {form.type}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: "#dcfce7", color: "#15803d" }}>
                  {TARGET_LABEL[form.target]}
                </span>
              </div>
            </div>
            <p className="text-sm mb-4" style={{ color: "#6b7280" }}>
              This will send a notification to all matching users in your district. Proceed?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={{ background: "var(--gray-100)", color: "var(--text)" }}
              >
                Cancel
              </button>
              <button
                onClick={confirmSend}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold"
                style={{ background: "var(--green-primary)", color: "white" }}
              >
                Send Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sent broadcasts */}
      <div>
        <h2 className="text-base font-bold mb-3" style={{ color: "var(--text)" }}>Sent Broadcasts</h2>
        {sentLoading ? (
          <div className="umoyo-card h-16 animate-pulse" style={{ background: "var(--gray-100)" }} />
        ) : sent.length === 0 ? (
          <div className="umoyo-card py-10 text-center">
            <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>No broadcasts sent yet.</p>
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
                      {TARGET_LABEL[n.target] || n.target || "All"}
                    </span>
                    {n.recipient_count != null && (
                      <span className="text-xs" style={{ color: "#9ab8a4" }}>
                        {n.recipient_count} recipient{n.recipient_count !== 1 ? "s" : ""}
                      </span>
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
