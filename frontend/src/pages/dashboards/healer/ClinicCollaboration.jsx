import { useState, useEffect } from "react";
import { Loader2, CheckCircle, X } from "lucide-react";
import api from "../../../utils/api";

const URGENCY_LEVELS = ["Low", "Medium", "High"];

const URGENCY_STYLE = {
  Low:    { bg: "#dcfce7", text: "#15803d" },
  Medium: { bg: "#fef9c3", text: "#a16207" },
  High:   { bg: "#fee2e2", text: "#b91c1c" },
};

export default function ClinicCollaboration() {
  const [clinics, setClinics]               = useState([]);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState("");
  const [selectedClinic, setSelectedClinic] = useState(null);
  const [referForm, setReferForm]           = useState({ urgency: "Medium", reason: "" });
  const [submitting, setSubmitting]         = useState(false);
  const [referResult, setReferResult]       = useState(null);

  useEffect(() => {
    api.get("/healer/clinics")
      .then(r => setClinics(r.data))
      .catch(() => setError("Failed to load clinics."))
      .finally(() => setLoading(false));
  }, []);

  const openReferModal = (clinic) => {
    setSelectedClinic(clinic);
    setReferForm({ urgency: "Medium", reason: "" });
    setReferResult(null);
    setError("");
  };

  const submitReferral = async () => {
    if (!referForm.reason.trim()) {
      setError("Please provide a reason for referral.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const { data } = await api.post("/healer/referral", {
        institution_id: selectedClinic.id,
        urgency:        referForm.urgency,
        reason:         referForm.reason.trim(),
      });
      setReferResult(data.clinic_name);
    } catch {
      setError("Failed to submit referral.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pb-6">
      {error && !selectedClinic && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      {clinics.length === 0 ? (
        <div className="text-center py-10" style={{ color: "#9ab8a4" }}>
          <p className="text-sm">No clinics found in your district.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold" style={{ color: "#9ab8a4" }}>CLINICS IN YOUR DISTRICT</p>
          {clinics.map(clinic => (
            <div key={clinic.id} className="umoyo-card flex flex-col gap-3">
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{clinic.name}</p>
                    {clinic.verified ? (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                            style={{ background: "#dcfce7", color: "#15803d" }}>
                        Verified
                      </span>
                    ) : null}
                  </div>
                  {clinic.district_name && (
                    <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{clinic.district_name}</p>
                  )}
                  {clinic.address && (
                    <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>{clinic.address}</p>
                  )}
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{ background: "#e0f2fe", color: "#0369a1" }}>
                  {clinic.medicine_count} medicines
                </span>
              </div>
              <button
                onClick={() => openReferModal(clinic)}
                className="umoyo-btn-primary text-sm"
              >
                Refer Patient
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Referral modal */}
      {selectedClinic && (
        <div className="fixed inset-0 z-50 flex items-end justify-center"
             style={{ background: "rgba(0,0,0,0.45)" }}>
          <div className="w-full max-w-lg rounded-t-2xl overflow-y-auto"
               style={{ background: "white", maxHeight: "85vh", padding: "24px 16px 32px" }}>
            <div className="flex items-center justify-between mb-4">
              <p className="font-bold text-base" style={{ color: "var(--text)" }}>
                Refer to {selectedClinic.name}
              </p>
              <button onClick={() => setSelectedClinic(null)}>
                <X size={20} style={{ color: "#9ab8a4" }} />
              </button>
            </div>

            {referResult ? (
              <div className="flex flex-col items-center gap-3 py-6">
                <CheckCircle size={40} style={{ color: "#15803d" }} />
                <p className="text-base font-bold" style={{ color: "var(--text)" }}>Referral Submitted</p>
                <p className="text-sm text-center" style={{ color: "#9ab8a4" }}>
                  Patient has been referred to <strong>{referResult}</strong>.
                </p>
                <button onClick={() => setSelectedClinic(null)} className="umoyo-btn-primary mt-2">
                  Done
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                    Urgency
                  </label>
                  <div className="flex gap-2">
                    {URGENCY_LEVELS.map(u => {
                      const s = URGENCY_STYLE[u];
                      const active = referForm.urgency === u;
                      return (
                        <button
                          key={u}
                          onClick={() => setReferForm(f => ({ ...f, urgency: u }))}
                          className="text-xs px-3 py-1.5 rounded-full font-semibold"
                          style={{
                            background: active ? s.bg : "var(--gray-100)",
                            color:      active ? s.text : "var(--text)",
                            border:     active ? `1.5px solid ${s.text}` : "1.5px solid transparent",
                            cursor: "pointer",
                          }}
                        >
                          {u}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
                    Reason for Referral *
                  </label>
                  <textarea
                    rows={3}
                    value={referForm.reason}
                    onChange={e => setReferForm(f => ({ ...f, reason: e.target.value }))}
                    placeholder="Describe why this patient needs clinic care..."
                    className="umoyo-input"
                    style={{ resize: "none" }}
                  />
                </div>

                {error && (
                  <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
                    {error}
                  </div>
                )}

                <button
                  onClick={submitReferral}
                  disabled={submitting}
                  className="umoyo-btn-primary flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 size={16} className="animate-spin" />}
                  {submitting ? "Submitting..." : "Submit Referral"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
