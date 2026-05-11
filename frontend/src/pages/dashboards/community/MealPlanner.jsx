import { useState, useEffect } from "react";
import { Check, CheckCircle, ChevronDown, ChevronUp, Loader2, UtensilsCrossed } from "lucide-react";
import api from "../../../utils/api";

const CATEGORY_STYLE = {
  grains:     { bg: "#fef3c7", text: "#92400e" },
  protein:    { bg: "#fed7aa", text: "#9a3412" },
  vegetables: { bg: "#dcfce7", text: "#166534" },
  dairy:      { bg: "#dbeafe", text: "#1e40af" },
  other:      { bg: "#f3f4f6", text: "#374151" },
};

function CategoryBadge({ category }) {
  const s = CATEGORY_STYLE[category] || CATEGORY_STYLE.other;
  return (
    <span
      className="text-xs font-semibold px-2 py-0.5 rounded-full capitalize"
      style={{ background: s.bg, color: s.text }}
    >
      {category}
    </span>
  );
}

function MealCard({ title, foods, calories }) {
  if (!foods || foods.length === 0) return null;
  return (
    <div className="umoyo-card">
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-bold text-sm" style={{ color: "var(--text)" }}>{title}</h4>
        <span className="text-xs font-semibold" style={{ color: "var(--green-primary)" }}>
          {calories} kcal
        </span>
      </div>
      <ul className="flex flex-col gap-1">
        {foods.map(f => (
          <li key={f} className="text-sm flex items-center gap-2" style={{ color: "#5a7a63" }}>
            <span
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{ background: "var(--green-primary)" }}
            />
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PreviousPlan({ plan }) {
  const [open, setOpen] = useState(false);
  const date = plan.plan_date || plan.created_at?.slice(0, 10);
  const total = plan.nutritional_summary?.calories ?? "—";

  return (
    <div className="umoyo-card">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between"
      >
        <div>
          <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>{date}</p>
          <p className="text-xs" style={{ color: "#9ab8a4" }}>{total} kcal total</p>
        </div>
        {open ? <ChevronUp size={16} color="#9ab8a4" /> : <ChevronDown size={16} color="#9ab8a4" />}
      </button>

      {open && (
        <div className="mt-3 flex flex-col gap-2 pt-3" style={{ borderTop: "1px solid var(--gray-200)" }}>
          {[["Breakfast", plan.breakfast], ["Lunch", plan.lunch],
            ["Supper", plan.supper], ["Snacks", plan.snacks]].map(([label, items]) =>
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

export default function MealPlanner() {
  const [foods, setFoods]             = useState([]);
  const [selected, setSelected]       = useState(new Set());
  const [plan, setPlan]               = useState(null);
  const [previousPlans, setPreviousPlans] = useState([]);
  const [loadingFoods, setLoadingFoods]   = useState(true);
  const [generating, setGenerating]       = useState(false);
  const [error, setError]             = useState("");

  useEffect(() => {
    Promise.all([
      api.get("/community/foods"),
      api.get("/community/meal-plans"),
    ]).then(([fr, pr]) => {
      setFoods(fr.data);
      setPreviousPlans(pr.data);
    }).catch(() => setError("Failed to load foods."))
      .finally(() => setLoadingFoods(false));
  }, []);

  const toggle = name =>
    setSelected(prev => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });

  const generate = async () => {
    setGenerating(true);
    setError("");
    try {
      const { data } = await api.post("/community/meal-plan", {
        selected_foods: [...selected],
      });
      setPlan(data);
      // Refresh previous plans
      const pr = await api.get("/community/meal-plans");
      setPreviousPlans(pr.data);
    } catch {
      setError("Failed to generate meal plan. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  if (loadingFoods) return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={32} className="animate-spin" style={{ color: "var(--green-primary)" }} />
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Section header */}
      <div>
        <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>
          Select foods you have at home
        </h2>
        <p className="text-sm mt-0.5" style={{ color: "#9ab8a4" }}>
          Tap to select, then generate your daily meal plan
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      {/* Food grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {foods.map(food => {
          const isSelected = selected.has(food.food_name);
          return (
            <button
              key={food.id}
              onClick={() => toggle(food.food_name)}
              className="text-left transition-all relative"
              style={{
                border: `2px solid ${isSelected ? "var(--green-primary)" : "var(--gray-200)"}`,
                borderRadius: "12px",
                padding: "12px",
                background: isSelected ? "var(--green-pale)" : "white",
              }}
            >
              {isSelected && (
                <span
                  className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center"
                  style={{ background: "var(--green-primary)" }}
                >
                  <Check size={12} color="white" strokeWidth={3} />
                </span>
              )}
              <p className="text-sm font-semibold pr-6 mb-1" style={{ color: "var(--text)" }}>
                {food.food_name}
              </p>
              <CategoryBadge category={food.category} />
              <p className="text-xs mt-1.5 font-medium" style={{ color: "#9ab8a4" }}>
                {food.calories} kcal
              </p>
            </button>
          );
        })}
      </div>

      {/* Generate button */}
      <button
        onClick={generate}
        disabled={selected.size === 0 || generating}
        className="umoyo-btn-primary flex items-center justify-center gap-2"
      >
        {generating && <Loader2 size={16} className="animate-spin" />}
        {generating ? "Generating..." : `Generate Meal Plan (${selected.size} selected)`}
      </button>

      {/* Generated plan */}
      {plan && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>Your Meal Plan</h3>
            <span className="text-sm font-bold" style={{ color: "var(--green-primary)" }}>
              {plan.totals?.calories} kcal/day
            </span>
          </div>
          <MealCard title="Breakfast"  foods={plan.breakfast} calories={plan.breakfast_cal} />
          <MealCard title="Lunch"      foods={plan.lunch}     calories={plan.lunch_cal} />
          <MealCard title="Supper"     foods={plan.supper}    calories={plan.supper_cal} />
          <MealCard title="Snacks"     foods={plan.snacks}    calories={plan.snacks_cal} />
          <button
            disabled
            className="flex items-center justify-center gap-2 w-full font-semibold text-sm"
            style={{
              minHeight: "48px",
              borderRadius: "12px",
              border: "2px solid #16a34a",
              background: "#dcfce7",
              color: "#15803d",
              cursor: "default",
            }}
          >
            <CheckCircle size={16} />
            Plan Saved
          </button>
        </div>
      )}

      {/* Previous plans */}
      {previousPlans.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>
            Previous Meal Plans
          </h3>
          {previousPlans.map(p => (
            <PreviousPlan key={p.id} plan={p} />
          ))}
        </div>
      )}

      {previousPlans.length === 0 && !plan && (
        <div
          className="flex flex-col items-center gap-2 py-8 rounded-2xl"
          style={{ background: "var(--gray-100)" }}
        >
          <UtensilsCrossed size={32} style={{ color: "#9ab8a4" }} />
          <p className="text-sm font-medium" style={{ color: "#9ab8a4" }}>
            No meal plans yet. Generate your first one above.
          </p>
        </div>
      )}
    </div>
  );
}
