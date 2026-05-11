import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("Dashboard error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-8"
             style={{ backgroundColor: "var(--gray-50)" }}>
          <div className="umoyo-card max-w-sm w-full text-center p-8">
            <img
              src="/logo-card.png"
              alt="Umoyo"
              width={64}
              height={64}
              className="mx-auto mb-4 object-contain opacity-50"
            />
            <h2 className="text-base font-bold mb-2" style={{ color: "var(--text)" }}>
              Something went wrong
            </h2>
            <p className="text-sm mb-4" style={{ color: "#5a7a63" }}>
              This section encountered an error. Try refreshing the page.
            </p>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="umoyo-btn-primary"
              style={{ width: "auto", padding: "10px 24px" }}
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
