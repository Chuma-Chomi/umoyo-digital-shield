import { useNavigate } from "react-router-dom";

export default function WelcomeScreen() {
  const navigate = useNavigate();

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-6"
      style={{ background: "linear-gradient(135deg, #0d3d22 0%, #1a6b3c 100%)" }}
    >
      <div className="flex flex-col items-center w-full max-w-sm flex-1 justify-center">
        {/* Logo in white card */}
        <div className="bg-white rounded-2xl p-4 mx-auto w-48 mb-6">
          <img
            src="/logo-welcome.png"
            alt="Umoyo Digital Shield"
            className="w-full h-auto object-contain"
          />
        </div>

        <p className="mt-3 text-base text-green-200 text-center">
          Community Health Protection Platform
        </p>

        <div className="mt-12 w-full flex flex-col gap-4">
          {/* Primary CTA — white on dark green */}
          <button
            onClick={() => navigate("/register")}
            style={{
              background: "white",
              color: "var(--green-primary)",
              fontWeight: 600,
              padding: "14px 24px",
              borderRadius: "12px",
              minHeight: "48px",
              width: "100%",
              border: "none",
              cursor: "pointer",
              fontSize: "15px",
            }}
          >
            Join Umoyo
          </button>

          {/* Secondary CTA — outlined white on dark green */}
          <button
            onClick={() => navigate("/login")}
            style={{
              background: "transparent",
              color: "white",
              fontWeight: 600,
              padding: "14px 24px",
              borderRadius: "12px",
              minHeight: "48px",
              width: "100%",
              border: "2px solid white",
              cursor: "pointer",
              fontSize: "15px",
            }}
          >
            Sign In
          </button>
        </div>
      </div>

      <p className="pb-8 text-sm text-green-200 text-center">
        Protecting Communities Across Zambia
      </p>
    </div>
  );
}
