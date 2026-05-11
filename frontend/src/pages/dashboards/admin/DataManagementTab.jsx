import { useState, useEffect } from "react";
import { Database, Download, Loader2, AlertTriangle, HardDrive, Calendar } from "lucide-react";
import api from "../../../utils/api";

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadCSV(filename, rows, headers) {
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map(h => {
      const v = String(row[h] ?? "").replace(/"/g, '""');
      return v.includes(",") || v.includes("\n") || v.includes('"') ? `"${v}"` : v;
    }).join(","));
  }
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DataManagementTab() {
  const [backupInfo, setBackupInfo]         = useState(null);
  const [backupLoading, setBackupLoading]   = useState(true);
  const [exportLoading, setExportLoading]   = useState({});
  const [deleteConfirm, setDeleteConfirm]   = useState(false);
  const [deleteInput, setDeleteInput]       = useState("");
  const [deleteLoading, setDeleteLoading]   = useState(false);
  const [deleteResult, setDeleteResult]     = useState(null);
  const [error, setError]                   = useState("");

  useEffect(() => {
    api.get("/admin/backup-info")
      .then(r => setBackupInfo(r.data))
      .catch(() => {})
      .finally(() => setBackupLoading(false));
  }, []);

  async function exportUsers() {
    setExportLoading(e => ({ ...e, users: true }));
    try {
      const { data } = await api.get("/admin/users?limit=10000");
      const headers = [
        "id", "full_name", "phone", "email", "role", "is_active",
        "province_name", "district_name", "created_at", "last_login",
      ];
      downloadCSV("umoyo_users.csv", data.users, headers);
    } catch { setError("Failed to export users."); }
    finally { setExportLoading(e => ({ ...e, users: false })); }
  }

  async function exportInstitutions() {
    setExportLoading(e => ({ ...e, insts: true }));
    try {
      const { data } = await api.get("/admin/institutions");
      const headers = [
        "id", "name", "type", "verified", "district_name", "province_name",
        "owner_name", "owner_phone", "address", "registration_number",
        "district_approval_code", "verification_date",
      ];
      downloadCSV("umoyo_institutions.csv", data, headers);
    } catch { setError("Failed to export institutions."); }
    finally { setExportLoading(e => ({ ...e, insts: false })); }
  }

  async function handleDeleteTestData() {
    if (deleteInput !== "DELETE TEST DATA") return;
    setDeleteLoading(true);
    setError("");
    try {
      const { data } = await api.delete("/admin/test-data");
      setDeleteResult(data.deleted);
      setDeleteConfirm(false);
      setDeleteInput("");
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to delete test data.");
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 pb-6">
      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}
      {deleteResult != null && (
        <div className="px-4 py-3 rounded-xl text-sm text-green-700 bg-green-50 border border-green-200">
          Deleted {deleteResult} test user{deleteResult !== 1 ? "s" : ""} and their associated data.
        </div>
      )}

      {/* Backup info */}
      <div className="umoyo-card flex flex-col gap-3">
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>Database Backup</h2>
        {backupLoading ? (
          <div className="h-10 animate-pulse rounded-xl" style={{ background: "var(--gray-100)" }} />
        ) : backupInfo ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <HardDrive size={15} style={{ color: "#9ab8a4" }} />
              <span className="text-sm" style={{ color: "var(--text)" }}>
                Size: {formatBytes(backupInfo.size)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar size={15} style={{ color: "#9ab8a4" }} />
              <span className="text-sm" style={{ color: "var(--text)" }}>
                Last modified: {new Date(backupInfo.last_modified).toLocaleString()}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-sm" style={{ color: "#9ab8a4" }}>Could not load backup info.</p>
        )}
        <button
          onClick={() => alert(
            "To back up the database, copy the file backend/db/umoyo.db via the file system.\n" +
            "Automated backups can be configured with a scheduled cron job."
          )}
          className="flex items-center gap-2 justify-center py-2.5 rounded-xl text-sm font-semibold"
          style={{ background: "var(--gray-100)", color: "var(--text)" }}
        >
          <Database size={15} /> Request Backup
        </button>
      </div>

      {/* Export */}
      <div className="umoyo-card flex flex-col gap-3">
        <h2 className="text-base font-bold" style={{ color: "var(--text)" }}>Export Data</h2>
        <button
          onClick={exportUsers}
          disabled={exportLoading.users}
          className="flex items-center gap-2 justify-center py-2.5 rounded-xl text-sm font-semibold"
          style={{ background: "#dbeafe", color: "#1d4ed8" }}
        >
          {exportLoading.users
            ? <><Loader2 size={15} className="animate-spin" /> Exporting...</>
            : <><Download size={15} /> Export Users as CSV</>}
        </button>
        <button
          onClick={exportInstitutions}
          disabled={exportLoading.insts}
          className="flex items-center gap-2 justify-center py-2.5 rounded-xl text-sm font-semibold"
          style={{ background: "#f3e8ff", color: "#7c3aed" }}
        >
          {exportLoading.insts
            ? <><Loader2 size={15} className="animate-spin" /> Exporting...</>
            : <><Download size={15} /> Export Institutions as CSV</>}
        </button>
      </div>

      {/* Danger zone */}
      <div className="rounded-2xl p-4 flex flex-col gap-3"
           style={{ border: "2px solid #fca5a5", background: "#fff5f5" }}>
        <div className="flex items-center gap-2">
          <AlertTriangle size={18} style={{ color: "#b91c1c" }} />
          <h2 className="text-base font-bold" style={{ color: "#b91c1c" }}>Danger Zone</h2>
        </div>
        <p className="text-xs" style={{ color: "#7f1d1d" }}>
          Permanently removes all users whose phone numbers start with <strong>09700000</strong>{" "}
          and all their associated data. This cannot be undone.
        </p>
        <button
          onClick={() => setDeleteConfirm(true)}
          className="flex items-center gap-2 justify-center py-2.5 rounded-xl text-sm font-bold"
          style={{ background: "#fee2e2", color: "#b91c1c" }}
        >
          Clear Test Data
        </button>
      </div>

      {/* Delete confirmation modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
             style={{ background: "rgba(0,0,0,0.4)" }}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <h3 className="text-base font-bold mb-1" style={{ color: "#b91c1c" }}>
              Confirm Deletion
            </h3>
            <p className="text-sm mb-4" style={{ color: "#6b7280" }}>
              Type <strong>DELETE TEST DATA</strong> to confirm. All test users and their records
              will be permanently removed.
            </p>
            <input
              type="text"
              value={deleteInput}
              onChange={e => setDeleteInput(e.target.value)}
              placeholder="DELETE TEST DATA"
              className="w-full rounded-xl px-3 py-2.5 text-sm border outline-none mb-3"
              style={{ borderColor: "#fca5a5", color: "var(--text)" }}
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setDeleteConfirm(false); setDeleteInput(""); }}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={{ background: "var(--gray-100)", color: "var(--text)" }}>
                Cancel
              </button>
              <button
                onClick={handleDeleteTestData}
                disabled={deleteInput !== "DELETE TEST DATA" || deleteLoading}
                className="flex-1 py-2.5 rounded-xl text-sm font-bold"
                style={{
                  background: deleteInput === "DELETE TEST DATA" ? "#b91c1c" : "#fca5a5",
                  color: "white",
                }}>
                {deleteLoading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
