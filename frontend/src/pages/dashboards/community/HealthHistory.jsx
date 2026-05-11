import { useState, useEffect } from "react";
import { Activity, Utensils, Lightbulb, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import api from "../../../utils/api";

const HEALTH_TIPS = [
  {
    title: "Malaria Prevention",
    tip: "Sleep under an insecticide-treated mosquito net every night, especially during the rainy season (Nov–Apr).",
  },
  {
    title: "Safe Water",
    tip: "Always boil or treat drinking water with chlorine tablets to prevent cholera and waterborne diseases.",
  },
  {
    title: "Balanced Nutrition",
    tip: "Include vegetables, proteins, and grains in every meal. Nshima with rape leaves and beans provides essential nutrients.",
  },
  {
    title: "Hand Hygiene",
    tip: "Wash hands with soap for at least 20 seconds before eating, after using the toilet, and after handling animals.",
  },
  {
    title: "Early Fever Treatment",
    tip: "Seek treatment within 24 hours of fever onset — delayed malaria treatment can become life-threatening.",
  },
  {
    title: "Food Safety",
    tip: "Keep cooked food covered and eat within 2 hours. Avoid food from unhygienic stalls, especially during hot weather.",
  },
];

const SEVERITY_STYLE = {
  mild:     { bg: "#dcfce7", text: "#15803d" },
  moderate: { bg: "#fef9c3", text: "#a16207" },
  severe:   { bg: "#fee2e2", text: "#b91c1c" },
};

function SymptomEntry({ log }) {
  const date  = log.recorded_at?.slice(0, 10);
  const style = SEVERITY_STYLE[log.severity] || SEVERITY_STYLE.mild;

  return (
    <div
      className="relative pl-5 pb-4"
      style={{ borderLeft: "2px solid var(--gray-200)" }}
    >
      <span
        className="absolute top-1 border-2 border-white rounded-full"
        style={{
          left: "-7px", width: "12px", height: "12px",
          background: style.text,
        }}
      />
      <div className="umoyo-card">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold" style={{ color: "#9ab8a4" }}>{date}</p>
          <span
            className="text-xs font-semibold px-2 py-0.5 rounded-full capitalize"
            style={{ background: style.bg, color: style.text }}
          >
            {log.severity}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {log.symptoms.map(s => (
            <span
              key={s}
              className="text-xs font-medium px-2 py-0.5 rounded-full"
              style={{ background: "var(--gray-100)", color: "#5a7a63" }}
            >
              {s}
            </span>
          ))}
        </div>
        <p className="text-xs leading-relaxed" style={{ color: "#374151" }}>
          {log.action_taken}
        </p>
      </div>
    </div>
  );
}

function MealHistoryCard({ plan }) {
  const [open, setOpen] = useState(false);
  const date  = plan.plan_date || plan.created_at?.slice(0, 10);
  const total = plan.nutritional_summary?.total_cal ?? "—";

  return (
    <div className="umoyo-card">
      <button onClick={() => setOpen(v => !v)} className="w-full flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>{date}</p>
          <p className="text-xs" style={{ color: "#9ab8a4" }}>{total} kcal total</p>
        </div>
        {open
          ? <ChevronUp   size={16} color="#9ab8a4" />
          : <ChevronDown size={16} color="#9ab8a4" />}
      </button>
      {open && (
        <div className="mt-3 flex flex-col gap-2 pt-3" style={{ borderTop: "1px solid var(--gray-200)" }}>
          {[["Breakfast", plan.breakfast], ["Lunch", plan.lunch],
            ["Supper", plan.supper],   ["Snacks", plan.snacks]].map(([label, items]) =>
            items?.length > 0 && (
              <div key={label}>
                <p className="text-xs font-bold mb-1" style={{ color: "var(--green-primary)" }}>{label}</p>
                <p className="text-xs" style={{ color: "#5a7a63" }}>{items.join(", ")}</p>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

export default function HealthHistory() {
  const [symptoms, setSymptoms] = useState([]);
  const [meals, setMeals]       = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    Promise.all([
      api.get("/community/symptom-history"),
      api.get("/community/meal-plans"),
    ]).then(([sr, mr]) => {
      setSymptoms(sr.data);
      setMeals(mr.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 size={28} className="animate-spin" style={{ color: "var(--green-primary)" }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">

      {/* Symptom History */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Activity size={18} style={{ color: "var(--green-primary)" }} />
          <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>Symptom History</h3>
        </div>
        {symptoms.length === 0 ? (
          <div
            className="flex flex-col items-center gap-2 py-8 rounded-2xl"
            style={{ background: "var(--gray-100)" }}
          >
            <Activity size={28} style={{ color: "#9ab8a4" }} />
            <p className="text-sm font-medium text-center px-6" style={{ color: "#9ab8a4" }}>
              No symptom checks yet. Use "How Am I Feeling" to start tracking.
            </p>
          </div>
        ) : (
          <div className="ml-2">
            {symptoms.map(log => <SymptomEntry key={log.id} log={log} />)}
          </div>
        )}
      </div>

      {/* Meal Plan History */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Utensils size={18} style={{ color: "var(--green-primary)" }} />
          <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>Meal Plan History</h3>
        </div>
        {meals.length === 0 ? (
          <div
            className="flex flex-col items-center gap-2 py-8 rounded-2xl"
            style={{ background: "var(--gray-100)" }}
          >
            <Utensils size={28} style={{ color: "#9ab8a4" }} />
            <p className="text-sm font-medium text-center px-6" style={{ color: "#9ab8a4" }}>
              No meal plans yet. Go to Meal Planner to generate your first plan.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {meals.map(plan => <MealHistoryCard key={plan.id} plan={plan} />)}
          </div>
        )}
      </div>

      {/* Health Tips */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb size={18} style={{ color: "var(--green-primary)" }} />
          <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>Health Tips</h3>
        </div>
        <div className="flex flex-col gap-2">
          {HEALTH_TIPS.map(({ title, tip }) => (
            <div key={title} className="umoyo-card flex gap-3">
              <div
                className="flex-shrink-0 rounded-full mt-1"
                style={{ width: "8px", height: "8px", minWidth: "8px", background: "var(--green-primary)", marginTop: "6px" }}
              />
              <div>
                <p className="text-sm font-bold mb-0.5" style={{ color: "var(--text)" }}>{title}</p>
                <p className="text-xs leading-relaxed" style={{ color: "#5a7a63" }}>{tip}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
