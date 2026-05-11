import { useState } from "react";
import Layout             from "../../components/Layout";
import PatientRecords     from "./healer/PatientRecords";
import ClinicCollaboration from "./healer/ClinicCollaboration";
import IllnessReporting   from "./healer/IllnessReporting";
import HealerProfile      from "./healer/HealerProfile";

const TABS = [
  { key: "patients",      label: "Patient Records"   },
  { key: "clinics",       label: "Clinic Collab."    },
  { key: "illness",       label: "Illness Reports"   },
  { key: "profile",       label: "My Profile"        },
];

export default function HealerDashboard() {
  const [activeTab, setActiveTab] = useState("patients");

  return (
    <Layout>
      {/* Tab bar */}
      <div
        className="sticky top-0 z-10 -mx-4 -mt-4"
        style={{ background: "white", borderBottom: "1px solid var(--gray-200)" }}
      >
        <div className="flex overflow-x-auto">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`tab-item whitespace-nowrap${activeTab === key ? " active" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-4">
        {activeTab === "patients" && <PatientRecords />}
        {activeTab === "clinics"  && <ClinicCollaboration />}
        {activeTab === "illness"  && <IllnessReporting />}
        {activeTab === "profile"  && <HealerProfile />}
      </div>
    </Layout>
  );
}
