import { lazy, Suspense } from "react";
import { useAuth } from "../context/AuthContext";
import LoadingFallback from "../components/LoadingFallback";
import ErrorBoundary from "../components/ErrorBoundary";

const CommunityDashboard = lazy(() => import("./dashboards/CommunityDashboard"));
const SchoolDashboard    = lazy(() => import("./dashboards/SchoolDashboard"));
const ClinicDashboard    = lazy(() => import("./dashboards/ClinicDashboard"));
const MarketDashboard    = lazy(() => import("./dashboards/MarketDashboard"));
const HealerDashboard    = lazy(() => import("./dashboards/HealerDashboard"));
const DistrictDashboard  = lazy(() => import("./dashboards/DistrictDashboard"));
const AdminDashboard     = lazy(() => import("./dashboards/AdminDashboard"));

const dashboardMap = {
  community_member:   CommunityDashboard,
  school_coordinator: SchoolDashboard,
  clinic_admin:       ClinicDashboard,
  market_vendor:      MarketDashboard,
  traditional_healer: HealerDashboard,
  district_officer:   DistrictDashboard,
  system_admin:       AdminDashboard,
};

export default function DashboardRouter() {
  const { user } = useAuth();
  const Dashboard = dashboardMap[user?.role];
  if (!Dashboard) return (
    <div className="p-8 text-red-600 font-medium">Unknown role: {user?.role}</div>
  );
  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingFallback />}>
        <Dashboard />
      </Suspense>
    </ErrorBoundary>
  );
}
