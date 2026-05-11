import { useState, useEffect } from "react";
import Layout from "../../components/Layout";
import { useAuth } from "../../context/AuthContext";
import { initEmergencyCache } from "../../utils/emergencyCache";
import MealPlanner   from "./community/MealPlanner";
import HowAmIFeeling from "./community/HowAmIFeeling";
import EmergencyHelp from "./community/EmergencyHelp";
import HealthHistory from "./community/HealthHistory";
import FamilyMode    from "./community/FamilyMode";

const BASE_TABS = [
  { key: "meal",      label: "Meal Planner"     },
  { key: "feeling",   label: "How Am I Feeling"  },
  { key: "emergency", label: "Emergency Help"    },
  { key: "history",   label: "Health History"    },
];
const FAMILY_TAB = { key: "family", label: "Family" };

export default function CommunityDashboard() {
  const { user }   = useAuth();
  const [activeTab, setActiveTab] = useState("meal");

  useEffect(() => { initEmergencyCache(); }, []);

  const tabs = user?.role === "community_member"
    ? [...BASE_TABS, FAMILY_TAB]
    : BASE_TABS;

  return (
    <Layout>
      {/* Tab bar — negative margins escape Layout's px-4 py-4 wrapper */}
      <div
        className="sticky top-0 z-10 -mx-4 -mt-4"
        style={{ background: "white", borderBottom: "1px solid var(--gray-200)" }}
      >
        <div className="flex overflow-x-auto">
          {tabs.map(({ key, label }) => (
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

      {/* Tab content */}
      <div className="pt-4">
        {activeTab === "meal"      && <MealPlanner />}
        {activeTab === "feeling"   && <HowAmIFeeling />}
        {activeTab === "emergency" && <EmergencyHelp />}
        {activeTab === "history"   && <HealthHistory />}
        {activeTab === "family"    && <FamilyMode />}
      </div>
    </Layout>
  );
}
