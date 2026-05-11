import { useState } from "react";
import Layout                  from "../../components/Layout";
import UserManagementTab       from "./admin/UserManagementTab";
import InstitutionManagementTab from "./admin/InstitutionManagementTab";
import SystemMonitoringTab     from "./admin/SystemMonitoringTab";
import DataManagementTab       from "./admin/DataManagementTab";
import AnnouncementsTab        from "./admin/AnnouncementsTab";

const TABS = [
  { key: "users",         label: "Users"        },
  { key: "institutions",  label: "Institutions" },
  { key: "monitoring",    label: "Monitoring"   },
  { key: "data",          label: "Data"         },
  { key: "announcements", label: "Announcements" },
];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("users");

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
        {activeTab === "users"         && <UserManagementTab />}
        {activeTab === "institutions"  && <InstitutionManagementTab />}
        {activeTab === "monitoring"    && <SystemMonitoringTab />}
        {activeTab === "data"          && <DataManagementTab />}
        {activeTab === "announcements" && <AnnouncementsTab />}
      </div>
    </Layout>
  );
}
