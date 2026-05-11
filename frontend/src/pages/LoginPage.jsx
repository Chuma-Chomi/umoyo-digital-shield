import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async e => {
    e.preventDefault();
    setError("");
    if (!phone.trim()) { setError("Phone number is required"); return; }
    if (!password)     { setError("Password is required"); return; }

    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { phone: phone.trim(), password });
      login(data.token, data.user);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "linear-gradient(135deg, #0d3d22 0%, #1a6b3c 100%)" }}
    >
      <div className="umoyo-card w-full max-w-sm" style={{ padding: "32px" }}>

        {/* Logo */}
        <div className="flex justify-center mb-6">
          <img
            src="/logo-card.png"
            alt="Umoyo Digital Shield"
            className="h-24 w-auto object-contain"
          />
        </div>
        <p className="text-sm text-center mb-6" style={{ color: "#5a7a63" }}>
          Sign in to your account
        </p>

        {/* Error */}
        {error && (
          <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Phone */}
          <div>
            <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="e.g. 0970000001"
              className="umoyo-input"
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="umoyo-input"
                style={{ paddingRight: "44px" }}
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
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="umoyo-btn-primary mt-2 flex items-center justify-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm" style={{ color: "#5a7a63" }}>
          New here?{" "}
          <Link
            to="/register"
            className="font-semibold hover:underline"
            style={{ color: "var(--green-primary)" }}
          >
            Join Umoyo
          </Link>
        </p>
      </div>
    </div>
  );
}
