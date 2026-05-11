import { useState } from "react";
import Layout            from "../../components/Layout";
import MedicineInventory from "./clinic/MedicineInventory";
import WaitingListTab    from "./clinic/WaitingListTab";
import PatientTracking   from "./clinic/PatientTracking";
import AreaHealthTab     from "./clinic/AreaHealthTab";
import StaffManagement   from "./clinic/StaffManagement";

const TABS = [
  { key: "medicines", label: "Medicines"        },
  { key: "queue",     label: "Waiting List"     },
  { key: "patients",  label: "Patient Tracking" },
  { key: "area",      label: "Area Health"      },
  { key: "staff",     label: "Staff"            },
];

export default function ClinicDashboard() {
  const [activeTab, setActiveTab] = useState("medicines");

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
        {activeTab === "medicines" && <MedicineInventory />}
        {activeTab === "queue"     && <WaitingListTab />}
        {activeTab === "patients"  && <PatientTracking />}
        {activeTab === "area"      && <AreaHealthTab />}
        {activeTab === "staff"     && <StaffManagement />}
      </div>
    </Layout>
  );
}
