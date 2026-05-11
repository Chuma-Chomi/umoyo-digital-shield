import { useState, useEffect } from "react";
import { Loader2, CheckCircle, ShieldCheck, ShieldAlert, Clock } from "lucide-react";
import api from "../../../utils/api";

export default function HealerProfile() {
  const [profile, setProfile]           = useState(null);
  const [verification, setVerification] = useState(undefined);
  const [loading, setLoading]           = useState(true);
  const [saving, setSaving]             = useState(false);
  const [saved, setSaved]               = useState(false);
  const [error, setError]               = useState("");
  const [form, setForm] = useState({
    specialisation: "", operating_hours: "", contact_phone: "", address: "",
  });
  const [verForm, setVerForm]       = useState({ registration_number: "", district_approval_code: "" });
  const [submittingVer, setSubmittingVer] = useState(false);
  const [verError, setVerError]     = useState("");
  const [verSuccess, setVerSuccess] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get("/healer/profile"),
      api.get("/healer/verification"),
    ])
      .then(([profRes, verRes]) => {
        const p = profRes.data;
        setProfile(p);
        setForm({
          specialisation:  p.specialisation  || "",
          operating_hours: p.operating_hours || "",
          contact_phone:   p.contact_phone   || "",
          address:         p.address         || "",
        });
        setVerification(verRes.data);
      })
      .catch(() => setError("Failed to load profile."))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const { data } = await api.put("/healer/profile", form);
      setProfile(data);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const submitVerification = async () => {
    if (!verForm.registration_number.trim()) {
      setVerError("Registration number is required.");
      return;
    }
    setSubmittingVer(true);
    setVerError("");
    try {
      const { data } = await api.post("/healer/verification/submit", verForm);
      setVerification(data);
      setVerSuccess(true);
    } catch (e) {
      setVerError(e.response?.data?.error || "Failed to submit verification.");
    } finally {
      setSubmittingVer(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  const verStatus = verification?.status;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      {/* Verification status banner */}
      {verStatus === "approved" && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
             style={{ background: "#dcfce7", border: "1.5px solid #86efac", color: "#15803d" }}>
          <ShieldCheck size={18} className="mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-bold">Verified Practice</p>
            <p className="text-xs mt-0.5">Your practice has been officially verified by the district.</p>
          </div>
        </div>
      )}
      {verStatus === "pending" && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
             style={{ background: "#fef9c3", border: "1.5px solid #fcd34d", color: "#92400e" }}>
          <Clock size={18} className="mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-bold">Verification Pending</p>
            <p className="text-xs mt-0.5">Your application is under review. We'll update you when it's processed.</p>
          </div>
        </div>
      )}
      {verStatus === "rejected" && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
             style={{ background: "#fee2e2", border: "1.5px solid #fca5a5", color: "#b91c1c" }}>
          <ShieldAlert size={18} className="mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-bold">Verification Rejected</p>
            {verification.rejection_reason && (
              <p className="text-xs mt-0.5">Reason: {verification.rejection_reason}</p>
            )}
          </div>
        </div>
      )}

      {/* Profile card */}
      {profile && (
        <div className="umoyo-card">
          <div className="flex items-start justify-between gap-2">
            <p className="text-base font-bold" style={{ color: "var(--text)" }}>{profile.name}</p>
            {profile.verified ? (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                    style={{ background: "#dcfce7", color: "#15803d" }}>Verified</span>
            ) : (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                    style={{ background: "#fef9c3", color: "#a16207" }}>Unverified</span>
            )}
          </div>
          {profile.district_name && (
            <p className="text-xs mt-1" style={{ color: "#9ab8a4" }}>
              {profile.district_name}{profile.province_name ? `, ${profile.province_name}` : ""}
            </p>
          )}
          {profile.registration_number && (
            <p className="text-xs mt-0.5" style={{ color: "#9ab8a4" }}>
              Reg: {profile.registration_number}
            </p>
          )}
        </div>
      )}

      {/* Editable fields */}
      <div>
        <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
          Specialisation
        </label>
        <input
          type="text"
          value={form.specialisation}
          onChange={e => setForm(f => ({ ...f, specialisation: e.target.value }))}
          placeholder="e.g. Herbal medicine, bone setting, midwifery..."
          className="umoyo-input"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
          Operating Hours
        </label>
        <input
          type="text"
          value={form.operating_hours}
          onChange={e => setForm(f => ({ ...f, operating_hours: e.target.value }))}
          placeholder="e.g. Mon–Sat 07:00–17:00"
          className="umoyo-input"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
          Contact Phone
        </label>
        <input
          type="tel"
          value={form.contact_phone}
          onChange={e => setForm(f => ({ ...f, contact_phone: e.target.value }))}
          placeholder="e.g. 0971234567"
          className="umoyo-input"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
          Address / Location
        </label>
        <input
          type="text"
          value={form.address}
          onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
          placeholder="e.g. Lavushimanda central area"
          className="umoyo-input"
        />
      </div>

      {saved && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm text-green-700 bg-green-50 border border-green-200">
          <CheckCircle size={16} /> Profile saved successfully.
        </div>
      )}

      <button
        onClick={save}
        disabled={saving}
        className="umoyo-btn-primary flex items-center justify-center gap-2"
      >
        {saving && <Loader2 size={16} className="animate-spin" />}
        {saving ? "Saving..." : "Save Changes"}
      </button>

      {/* Verification submission form */}
      {(!verification || verStatus === "rejected") && !verSuccess && (
        <div className="umoyo-card flex flex-col gap-3 mt-2">
          <p className="text-sm font-bold" style={{ color: "var(--text)" }}>Apply for Verification</p>
          <p className="text-xs" style={{ color: "#9ab8a4" }}>
            Submit your registration details to be verified by the district health office.
          </p>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
              Registration Number *
            </label>
            <input
              type="text"
              value={verForm.registration_number}
              onChange={e => setVerForm(f => ({ ...f, registration_number: e.target.value }))}
              placeholder="e.g. ZMT-2024-001"
              className="umoyo-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
              District Approval Code
            </label>
            <input
              type="text"
              value={verForm.district_approval_code}
              onChange={e => setVerForm(f => ({ ...f, district_approval_code: e.target.value }))}
              placeholder="e.g. MCHI-2024-007"
              className="umoyo-input"
            />
          </div>

          {verError && (
            <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
              {verError}
            </div>
          )}

          <button
            onClick={submitVerification}
            disabled={submittingVer}
            className="umoyo-btn-primary flex items-center justify-center gap-2"
          >
            {submittingVer && <Loader2 size={16} className="animate-spin" />}
            {submittingVer ? "Submitting..." : "Submit for Verification"}
          </button>
        </div>
      )}

      {verSuccess && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm text-green-700 bg-green-50 border border-green-200">
          <CheckCircle size={16} /> Verification request submitted successfully.
        </div>
      )}
    </div>
  );
}
