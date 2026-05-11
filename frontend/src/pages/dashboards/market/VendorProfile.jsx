import { useState, useEffect } from "react";
import { Loader2, CheckCircle } from "lucide-react";
import api from "../../../utils/api";

export default function VendorProfile() {
  const [profile, setProfile]   = useState(null);
  const [form, setForm]         = useState({ operating_hours: "", contact_phone: "", address: "" });
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);
  const [error, setError]       = useState("");

  useEffect(() => {
    api.get("/market/profile")
      .then(r => {
        setProfile(r.data);
        setForm({
          operating_hours: r.data.operating_hours || "",
          contact_phone:   r.data.contact_phone   || "",
          address:         r.data.address         || "",
        });
      })
      .catch(() => setError("Failed to load profile."))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const { data } = await api.put("/market/profile", form);
      setProfile(data);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Unverified banner */}
      {profile && !profile.verified && (
        <div
          className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
          style={{ background: "#fef9c3", border: "1.5px solid #fcd34d", color: "#92400e" }}
        >
          <span className="text-base mt-0.5">⚠</span>
          <p>
            <strong>Your market is pending verification.</strong> Submit your registration details to the
            district office to get verified.
          </p>
        </div>
      )}

      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm text-green-700 bg-green-50 border border-green-200">
          <CheckCircle size={16} /> Profile saved successfully.
        </div>
      )}

      {/* Profile header */}
      {profile && (
        <div className="umoyo-card">
          <div className="flex items-start justify-between gap-2">
            <p className="text-base font-bold" style={{ color: "var(--text)" }}>{profile.name}</p>
            {profile.verified ? (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                    style={{ background: "#dcfce7", color: "#15803d" }}>
                Verified
              </span>
            ) : (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                    style={{ background: "#fef9c3", color: "#a16207" }}>
                Pending
              </span>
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
          Operating Hours
        </label>
        <input
          type="text"
          value={form.operating_hours}
          onChange={e => setForm(f => ({ ...f, operating_hours: e.target.value }))}
          placeholder="e.g. Mon–Sat 6:00–18:00"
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
          placeholder="e.g. Main Market, Lavushimanda"
          className="umoyo-input"
        />
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="umoyo-btn-primary flex items-center justify-center gap-2"
      >
        {saving && <Loader2 size={16} className="animate-spin" />}
        {saving ? "Saving..." : "Save Changes"}
      </button>
    </div>
  );
}
