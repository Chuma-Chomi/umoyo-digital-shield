import { useState } from "react";
import Layout              from "../../components/Layout";
import IntelligenceTab     from "./district/IntelligenceTab";
import OutbreakTab         from "./district/OutbreakTab";
import InstitutionTab      from "./district/InstitutionTab";
import ReportsTab          from "./district/ReportsTab";
import CommunicationsTab   from "./district/CommunicationsTab";

const TABS = [
  { key: "intelligence", label: "Intelligence"   },
  { key: "outbreak",     label: "Outbreak Mgmt"  },
  { key: "institutions", label: "Institutions"   },
  { key: "reports",      label: "Reports"        },
  { key: "comms",        label: "Communications" },
];

export default function DistrictDashboard() {
  const [activeTab, setActiveTab] = useState("intelligence");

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
        {activeTab === "intelligence" && <IntelligenceTab />}
        {activeTab === "outbreak"     && <OutbreakTab />}
        {activeTab === "institutions" && <InstitutionTab />}
        {activeTab === "reports"      && <ReportsTab />}
        {activeTab === "comms"        && <CommunicationsTab />}
      </div>
    </Layout>
  );
}
