import Layout from "../../components/Layout";
import { useAuth } from "../../context/AuthContext";
import { GraduationCap } from "lucide-react";

export default function SchoolDashboard() {
  const { user } = useAuth();
  return (
    <Layout>
      <div className="p-6 max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <GraduationCap size={20} color="white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Welcome, {user?.full_name}</h1>
            <p className="text-sm text-gray-500">School Coordinator Dashboard</p>
          </div>
        </div>
        <p className="mt-4 text-gray-400 text-sm">Full dashboard coming in next prompts.</p>
      </div>
    </Layout>
  );
}
