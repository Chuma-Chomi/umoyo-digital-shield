import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { retryPendingRequests, getPendingCount } from "./utils/api";
import WelcomeScreen from "./pages/WelcomeScreen";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardRouter from "./pages/DashboardRouter";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#1a6b3c" }}>
      <div className="animate-spin rounded-full h-12 w-12 border-4 border-white border-t-transparent" />
    </div>
  );
  return user ? children : <Navigate to="/" replace />;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/dashboard" replace /> : children;
}

export default function App() {
  const [syncNotice, setSyncNotice] = useState(null);

  useEffect(() => {
    const handleOnline = async () => {
      const count = getPendingCount();
      if (!count) return;
      const synced = await retryPendingRequests();
      if (synced > 0) {
        setSyncNotice(`${synced} pending ${synced === 1 ? "request" : "requests"} synced successfully.`);
        setTimeout(() => setSyncNotice(null), 4000);
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, []);

  return (
    <>
      {syncNotice && (
        <div
          style={{
            position: "fixed", bottom: "80px", left: "50%", transform: "translateX(-50%)",
            backgroundColor: "#16a34a", color: "#fff", padding: "10px 20px",
            borderRadius: "8px", zIndex: 9999, fontSize: "14px", boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          }}
        >
          {syncNotice}
        </div>
      )}
      <Routes>
        <Route path="/"          element={<PublicRoute><WelcomeScreen /></PublicRoute>} />
        <Route path="/login"     element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register"  element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/dashboard/*" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />
        <Route path="*"          element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
