import { useState, useEffect } from "react";
import { Plus, Trash2, Users, Loader2 } from "lucide-react";
import api from "../../../utils/api";

const RELATIONSHIPS = ["Spouse", "Child", "Parent", "Sibling", "Other"];

export default function FamilyMode() {
  const [members, setMembers]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState("");

  const [name, setName]               = useState("");
  const [relationship, setRelationship] = useState("Other");
  const [age, setAge]                 = useState("");
  const [notes, setNotes]             = useState("");
  const [nameError, setNameError]     = useState("");

  useEffect(() => {
    api.get("/community/family")
      .then(r => setMembers(r.data))
      .finally(() => setLoading(false));
  }, []);

  const openForm = () => {
    setShowForm(true);
    setNameError("");
    setError("");
  };

  const closeForm = () => {
    setShowForm(false);
    setName(""); setRelationship("Other"); setAge(""); setNotes("");
    setNameError("");
  };

  const addMember = async () => {
    if (!name.trim()) { setNameError("Name is required"); return; }
    setNameError("");
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post("/community/family", {
        name: name.trim(),
        relationship,
        age: age ? Number(age) : undefined,
        notes: notes.trim() || undefined,
      });
      setMembers(prev => [...prev, data]);
      closeForm();
    } catch {
      setError("Failed to add member. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const removeMember = async id => {
    try {
      await api.delete(`/community/family/${id}`);
      setMembers(prev => prev.filter(m => m.id !== id));
    } catch {
      setError("Failed to remove member. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>Family Members</h2>
          <p className="text-sm mt-0.5" style={{ color: "#9ab8a4" }}>
            {members.length} member{members.length !== 1 ? "s" : ""} added
          </p>
        </div>
        {!showForm && (
          <button
            onClick={openForm}
            className="flex items-center gap-1.5 font-semibold text-sm"
            style={{
              minHeight: "40px", padding: "0 16px", borderRadius: "10px",
              background: "var(--green-primary)", color: "white",
              border: "none", cursor: "pointer",
            }}
          >
            <Plus size={16} />
            Add Member
          </button>
        )}
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Add form */}
      {showForm && (
        <div className="umoyo-card flex flex-col gap-3">
          <p className="text-sm font-bold" style={{ color: "var(--text)" }}>New Family Member</p>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
              Full Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Mutale Banda"
              className="umoyo-input"
              style={nameError ? { borderColor: "#f87171" } : {}}
            />
            {nameError && (
              <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{nameError}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
              Relationship
            </label>
            <select
              value={relationship}
              onChange={e => setRelationship(e.target.value)}
              className="umoyo-input"
            >
              {RELATIONSHIPS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
              Age (optional)
            </label>
            <input
              type="number"
              value={age}
              onChange={e => setAge(e.target.value)}
              placeholder="e.g. 12"
              className="umoyo-input"
              min="0"
              max="120"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text)" }}>
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Allergic to penicillin"
              className="umoyo-input"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={closeForm}
              style={{
                flex: 1, minHeight: "44px", borderRadius: "10px",
                border: "1.5px solid var(--gray-200)",
                background: "white", color: "var(--text)",
                fontWeight: 600, fontSize: "14px", cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button
              onClick={addMember}
              disabled={saving}
              className="flex items-center justify-center gap-2"
              style={{
                flex: 2, minHeight: "44px", borderRadius: "10px",
                background: "var(--green-primary)", color: "white",
                fontWeight: 600, fontSize: "14px",
                border: "none", cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? "Saving..." : "Save Member"}
            </button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {members.length === 0 && !showForm && (
        <div
          className="flex flex-col items-center gap-2 py-10 rounded-2xl"
          style={{ background: "var(--gray-100)" }}
        >
          <Users size={32} style={{ color: "#9ab8a4" }} />
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            No family members added yet.
          </p>
          <p className="text-xs text-center px-6" style={{ color: "#9ab8a4" }}>
            Add family members to track nutrition and health together.
          </p>
        </div>
      )}

      {/* Members list */}
      {members.length > 0 && (
        <div className="flex flex-col gap-3">
          {members.map(member => (
            <div key={member.id} className="umoyo-card flex items-start gap-3">
              <div
                className="flex items-center justify-center flex-shrink-0"
                style={{
                  width: "44px", height: "44px", borderRadius: "12px",
                  background: "var(--green-pale)",
                }}
              >
                <Users size={20} style={{ color: "var(--green-primary)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: "var(--text)" }}>{member.name}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {member.relationship && (
                    <span
                      className="text-xs font-medium px-2 py-0.5 rounded-full"
                      style={{ background: "var(--gray-100)", color: "#5a7a63" }}
                    >
                      {member.relationship}
                    </span>
                  )}
                  {member.age != null && (
                    <span className="text-xs" style={{ color: "#9ab8a4" }}>Age {member.age}</span>
                  )}
                </div>
                {member.notes && (
                  <p className="text-xs mt-1" style={{ color: "#9ab8a4" }}>{member.notes}</p>
                )}
              </div>
              <button
                onClick={() => removeMember(member.id)}
                className="flex-shrink-0 p-2 rounded-lg"
                style={{ background: "#fee2e2", color: "#dc2626", border: "none", cursor: "pointer" }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Family nutrition info */}
      {members.length > 0 && (
        <div
          className="umoyo-card flex flex-col gap-2"
          style={{ background: "var(--green-pale)", borderColor: "var(--green-primary)" }}
        >
          <p className="text-sm font-bold" style={{ color: "var(--green-primary)" }}>
            Family Nutrition Guide
          </p>
          <p className="text-xs leading-relaxed" style={{ color: "#5a7a63" }}>
            For a household of {members.length + 1}, aim for roughly{" "}
            {((members.length + 1) * 2000).toLocaleString()} kcal/day total.
            Use the Meal Planner tab to generate a daily plan and scale portions for the whole family.
          </p>
          <p className="text-xs font-semibold" style={{ color: "var(--green-primary)" }}>
            → Switch to Meal Planner tab to get started
          </p>
        </div>
      )}

    </div>
  );
}
