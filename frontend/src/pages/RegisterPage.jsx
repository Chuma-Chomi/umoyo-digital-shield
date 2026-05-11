import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Eye, EyeOff, Loader2, ChevronLeft,
  Users, GraduationCap, Hospital, Leaf, ShoppingBag,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";

const ROLE_OPTIONS = [
  { label: "Community Member",   role: "community_member",   Icon: Users },
  { label: "School",             role: "school_coordinator", Icon: GraduationCap },
  { label: "Health Institution", role: "clinic_admin",       Icon: Hospital },
  { label: "Traditional Healer", role: "traditional_healer", Icon: Leaf },
  { label: "Market Seller",      role: "market_vendor",      Icon: ShoppingBag },
];

function StepDots({ current, total }) {
  return (
    <div className="flex items-center gap-2 justify-center mb-6">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className="rounded-full transition-all"
          style={{
            width:  i === current ? "16px" : "12px",
            height: i === current ? "16px" : "12px",
            backgroundColor: i <= current ? "var(--green-primary)" : "var(--gray-200)",
            boxShadow: i === current ? "0 0 0 4px var(--green-pale)" : "none",
          }}
        />
      ))}
      <span className="ml-2 text-xs font-medium" style={{ color: "#9ab8a4" }}>
        Step {current + 1} of {total}
      </span>
    </div>
  );
}

function FieldError({ msg }) {
  if (!msg) return null;
  return <p className="text-xs mt-1" style={{ color: "#dc2626" }}>{msg}</p>;
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [provinceId, setProvinceId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [area, setArea] = useState("");

  const [role, setRole] = useState("");
  const [errors, setErrors] = useState({});

  useEffect(() => {
    api.get("/locations/provinces").then(r => setProvinces(r.data));
  }, []);

  useEffect(() => {
    if (!provinceId) { setDistricts([]); setDistrictId(""); return; }
    api.get(`/locations/districts/${provinceId}`).then(r => {
      setDistricts(r.data);
      setDistrictId("");
    });
  }, [provinceId]);

  const validateStep1 = () => {
    const e = {};
    if (!fullName.trim())                           e.fullName = "Full name is required";
    if (!phone.trim())                              e.phone = "Phone number is required";
    else if (!/^0\d{9}$/.test(phone.trim()))        e.phone = "Enter a valid Zambian number (e.g. 0970000001)";
    if (!password)                                  e.password = "Password is required";
    else if (password.length < 8)                   e.password = "Password must be at least 8 characters";
    if (!confirmPassword)                           e.confirmPassword = "Please confirm your password";
    else if (password !== confirmPassword)          e.confirmPassword = "Passwords do not match";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    const e = {};
    if (!provinceId) e.province = "Please select a province";
    if (!districtId) e.district = "Please select a district";
    if (!area.trim()) e.area = "Area or village name is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    setApiError("");
    if (step === 0 && validateStep1()) setStep(1);
    if (step === 1 && validateStep2()) setStep(2);
  };

  const handleSubmit = async () => {
    if (!role) { setErrors({ role: "Please select your profile type" }); return; }
    setApiError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/register", {
        full_name: fullName.trim(),
        phone: phone.trim(),
        password,
        role,
        province_id: Number(provinceId),
        district_id: Number(districtId),
        area: area.trim(),
      });
      login(data.token, data.user);
      navigate("/dashboard");
    } catch (err) {
      setApiError(err.response?.data?.error || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = field => ({
    borderColor: errors[field] ? "#f87171" : undefined,
  });

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-8"
      style={{ background: "linear-gradient(135deg, #0d3d22 0%, #1a6b3c 100%)" }}
    >
      <div className="umoyo-card w-full max-w-sm" style={{ padding: "32px" }}>

        {/* Logo */}
        <div className="flex justify-center mb-4">
          <img
            src="/logo-card.png"
            alt="Umoyo Digital Shield"
            className="h-16 w-auto object-contain"
          />
        </div>

        <StepDots current={step} total={3} />

        {/* API error */}
        {apiError && (
          <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            {apiError}
          </div>
        )}

        {/* ── STEP 1: Identity ── */}
        {step === 0 && (
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="e.g. Mutale Banda"
                className="umoyo-input"
                style={inputStyle("fullName")}
              />
              <FieldError msg={errors.fullName} />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="e.g. 0970123456"
                className="umoyo-input"
                style={inputStyle("phone")}
              />
              <FieldError msg={errors.phone} />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="umoyo-input"
                  style={{ ...inputStyle("password"), paddingRight: "44px" }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: "#9ab8a4" }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <FieldError msg={errors.password} />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  className="umoyo-input"
                  style={{ ...inputStyle("confirmPassword"), paddingRight: "44px" }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: "#9ab8a4" }}
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <FieldError msg={errors.confirmPassword} />
            </div>

            <button onClick={handleNext} className="umoyo-btn-primary mt-2">
              Next
            </button>
          </div>
        )}

        {/* ── STEP 2: Location ── */}
        {step === 1 && (
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>Province</label>
              <select
                value={provinceId}
                onChange={e => setProvinceId(e.target.value)}
                className="umoyo-input"
                style={inputStyle("province")}
              >
                <option value="">Select province</option>
                {provinces.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <FieldError msg={errors.province} />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>District</label>
              <select
                value={districtId}
                onChange={e => setDistrictId(e.target.value)}
                disabled={!provinceId}
                className="umoyo-input"
                style={inputStyle("district")}
              >
                <option value="">
                  {provinceId ? "Select district" : "Select province first"}
                </option>
                {districts.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
              <FieldError msg={errors.district} />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>Area / Village</label>
              <input
                type="text"
                value={area}
                onChange={e => setArea(e.target.value)}
                placeholder="e.g. Lavushimanda"
                className="umoyo-input"
                style={inputStyle("area")}
              />
              <FieldError msg={errors.area} />
            </div>

            <div className="flex gap-3 mt-2">
              <button
                onClick={() => setStep(0)}
                className="flex items-center justify-center gap-1"
                style={{
                  padding: "14px 20px",
                  borderRadius: "12px",
                  border: "1.5px solid var(--gray-200)",
                  background: "white",
                  color: "var(--text)",
                  fontWeight: 600,
                  fontSize: "15px",
                  minHeight: "48px",
                  cursor: "pointer",
                }}
              >
                <ChevronLeft size={16} /> Back
              </button>
              <button onClick={handleNext} className="umoyo-btn-primary flex-1">
                Next
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Profile Type ── */}
        {step === 2 && (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>
              Select your profile type
            </p>
            <FieldError msg={errors.role} />

            {ROLE_OPTIONS.map(({ label, role: r, Icon }) => (
              <button
                key={r}
                type="button"
                onClick={() => { setRole(r); setErrors({}); }}
                className="flex items-center gap-3 w-full text-left transition-all"
                style={{
                  border: `2px solid ${role === r ? "var(--green-primary)" : "var(--gray-200)"}`,
                  borderRadius: "12px",
                  padding: "12px 16px",
                  background: role === r ? "var(--green-pale)" : "white",
                  cursor: "pointer",
                }}
              >
                <div
                  className="flex items-center justify-center flex-shrink-0"
                  style={{
                    width: "36px", height: "36px",
                    borderRadius: "10px",
                    background: role === r ? "var(--green-primary)" : "var(--gray-100)",
                  }}
                >
                  <Icon size={18} color={role === r ? "white" : "#5a7a63"} />
                </div>
                <span
                  className="font-semibold text-sm"
                  style={{ color: role === r ? "var(--green-primary)" : "var(--text)" }}
                >
                  {label}
                </span>
              </button>
            ))}

            <div className="flex gap-3 mt-2">
              <button
                onClick={() => setStep(1)}
                className="flex items-center justify-center gap-1"
                style={{
                  padding: "14px 20px",
                  borderRadius: "12px",
                  border: "1.5px solid var(--gray-200)",
                  background: "white",
                  color: "var(--text)",
                  fontWeight: 600,
                  fontSize: "15px",
                  minHeight: "48px",
                  cursor: "pointer",
                }}
              >
                <ChevronLeft size={16} /> Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="umoyo-btn-primary flex-1 flex items-center justify-center gap-2"
              >
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? "Creating account..." : "Create Account"}
              </button>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-sm" style={{ color: "#5a7a63" }}>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold hover:underline"
            style={{ color: "var(--green-primary)" }}
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
