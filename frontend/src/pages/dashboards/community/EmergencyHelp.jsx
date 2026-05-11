import { useState, useEffect } from "react";
import { Phone, Navigation, MapPin, ChevronDown, ChevronUp, Shield, Clock } from "lucide-react";
import api from "../../../utils/api";
import { getEmergencyCache, refreshEmergencyCache } from "../../../utils/emergencyCache";

const FIRST_AID = [
  { title: "Fever",               guide: "Stay hydrated, rest, take paracetamol if available." },
  { title: "Breathing Difficulty",guide: "Sit upright, loosen clothing, seek immediate help." },
  { title: "Severe Bleeding",     guide: "Apply firm pressure, do not remove cloth, go to clinic immediately." },
  { title: "Unconscious Person",  guide: "Check breathing, place in recovery position, call for help." },
  { title: "Choking",             guide: "Give 5 back blows, then 5 abdominal thrusts (Heimlich)." },
  { title: "Burns",               guide: "Cool with running water for 10 minutes, cover loosely." },
];

export default function EmergencyHelp() {
  const cached = getEmergencyCache();

  const [clinics, setClinics]       = useState(cached?.clinics || []);
  const [clinicsReady, setClinicsReady] = useState(!!cached?.clinics);
  const [activated, setActivated]   = useState(false);
  const [openItem, setOpenItem]     = useState(null);

  useEffect(() => {
    if (cached?.clinics) {
      // Already have cached data — use it instantly, then refresh in background
      setClinics(cached.clinics);
      setClinicsReady(true);
      refreshEmergencyCache().then(updated => {
        if (updated?.clinics) setClinics(updated.clinics);
      });
    } else {
      // No cache yet — fetch directly
      api.get("/community/emergency-data")
        .then(r => setClinics(r.data.clinics || []))
        .finally(() => setClinicsReady(true));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEmergency = () => {
    setActivated(true);
    api.post("/community/emergency-log").catch(() => {});
  };

  return (
    <div className="flex flex-col gap-5">

      {/* Big emergency button */}
      <button
        onClick={handleEmergency}
        style={{
          minHeight: "64px",
          width: "100%",
          borderRadius: "16px",
          background: "#dc2626",
          color: "white",
          fontWeight: 800,
          fontSize: "18px",
          letterSpacing: "0.05em",
          border: "none",
          cursor: "pointer",
          boxShadow: "0 4px 20px rgba(220,38,38,0.40)",
        }}
      >
        🚨 EMERGENCY HELP
      </button>

      {/* Clinics — shown after button press, appear instantly from cache */}
      {activated && (
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>Nearest Clinics</h3>

          {!clinicsReady ? (
            <div className="umoyo-card h-24 animate-pulse" style={{ background: "var(--gray-100)" }} />
          ) : clinics.length === 0 ? (
            <div className="umoyo-card py-6 text-center">
              <p className="text-sm" style={{ color: "#9ab8a4" }}>No clinics found in your district.</p>
            </div>
          ) : clinics.map(clinic => (
            <div key={clinic.id} className="umoyo-card flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--text)" }}>
                    {clinic.name}
                  </p>
                  <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: "#9ab8a4" }}>
                    <MapPin size={11} />
                    {clinic.district_name || "Unknown district"}
                  </p>
                  {(clinic.patient_count != null || clinic.wait_minutes != null) && (
                    <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: "#9ab8a4" }}>
                      <Clock size={11} />
                      {clinic.patient_count != null ? `${clinic.patient_count} waiting` : ""}
                      {clinic.patient_count != null && clinic.wait_minutes != null ? " · " : ""}
                      {clinic.wait_minutes != null ? `~${clinic.wait_minutes} min wait` : ""}
                    </p>
                  )}
                </div>
                <span
                  className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                  style={{
                    background: clinic.verified ? "#dcfce7" : "#f3f4f6",
                    color:      clinic.verified ? "#15803d" : "#6b7280",
                  }}
                >
                  {clinic.verified && <Shield size={10} />}
                  {clinic.verified ? "Verified" : "Unverified"}
                </span>
              </div>

              <div className="flex gap-2">
                <a
                  href={`tel:${clinic.contact_phone || "991"}`}
                  className="flex-1 flex items-center justify-center gap-1.5 font-semibold text-sm"
                  style={{
                    minHeight: "44px", borderRadius: "10px",
                    background: "#fee2e2", color: "#dc2626",
                    textDecoration: "none",
                  }}
                >
                  <Phone size={15} />
                  Call Clinic
                </a>
                <button
                  onClick={() => {
                    if (clinic.latitude && clinic.longitude) {
                      window.open(`https://maps.google.com/?q=${clinic.latitude},${clinic.longitude}`, "_blank");
                    }
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 font-semibold text-sm"
                  style={{
                    minHeight: "44px", borderRadius: "10px",
                    border: "2px solid var(--gray-200)",
                    background: "white", color: "var(--text)",
                    cursor: "pointer",
                  }}
                >
                  <Navigation size={15} />
                  Get Directions
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* First Aid Guidance — static accordion, always visible */}
      <div className="flex flex-col gap-2">
        <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>First Aid Guidance</h3>
        {FIRST_AID.map(({ title, guide }) => (
          <div key={title} className="umoyo-card">
            <button
              onClick={() => setOpenItem(openItem === title ? null : title)}
              className="w-full flex items-center justify-between gap-2"
            >
              <p className="text-sm font-bold text-left" style={{ color: "var(--text)" }}>{title}</p>
              {openItem === title
                ? <ChevronUp  size={16} color="#9ab8a4" />
                : <ChevronDown size={16} color="#9ab8a4" />}
            </button>
            {openItem === title && (
              <p
                className="text-sm mt-3 pt-3 leading-relaxed"
                style={{ borderTop: "1px solid var(--gray-200)", color: "#374151" }}
              >
                {guide}
              </p>
            )}
          </div>
        ))}
      </div>

    </div>
  );
}
