import { useState } from "react";
import Layout          from "../../components/Layout";
import FoodListings    from "./market/FoodListings";
import DailyUpdate     from "./market/DailyUpdate";
import MarketAnalytics from "./market/MarketAnalytics";
import VendorProfile   from "./market/VendorProfile";

const TABS = [
  { key: "listings",  label: "My Foods"   },
  { key: "daily",     label: "Daily Update"},
  { key: "analytics", label: "Analytics"  },
  { key: "profile",   label: "My Profile" },
];

export default function MarketDashboard() {
  const [activeTab, setActiveTab] = useState("listings");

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
        {activeTab === "listings"  && <FoodListings />}
        {activeTab === "daily"     && <DailyUpdate />}
        {activeTab === "analytics" && <MarketAnalytics />}
        {activeTab === "profile"   && <VendorProfile />}
      </div>
    </Layout>
  );
}
