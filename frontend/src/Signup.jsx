import { useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "./axiosInstance";

function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const navigate = useNavigate();

  const handleSignup = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await api.post("/register/", {
        email: email.trim(),
        password,
      });

      console.log("Signup successful:", response.data);

      setSuccess("Account created successfully! Redirecting...");

      setTimeout(() => {
        navigate("/");
      }, 1200);
    } catch (error) {
      console.error("Signup failed:", error.response?.data);

      const data = error.response?.data;

      if (data?.email) {
        setError(
          Array.isArray(data.email)
            ? data.email[0]
            : data.email
        );
      } else if (data?.password) {
        setError(
          Array.isArray(data.password)
            ? data.password[0]
            : data.password
        );
      } else if (data?.detail) {
        setError(data.detail);
      } else {
        setError(
          "Unable to create account. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">

        {/* Branding */}
        <div className="auth-brand">
          <div className="brand-icon">S</div>

          <h1>SmartExpense</h1>

          <p>
            Start managing your expenses smarter with
            AI-powered receipt tracking and spending insights.
          </p>

          <div className="brand-features">
            <span>✓ Track expenses effortlessly</span>
            <span>✓ Upload receipts with AI</span>
            <span>✓ Understand your spending</span>
          </div>
        </div>

        {/* Signup Card */}
        <div className="auth-card">
          <div className="auth-header">
            <h2>Create your account</h2>

            <p>
              Join SmartExpense and take control of your
              spending.
            </p>
          </div>

          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}

          {success && (
            <div className="auth-success">
              {success}
            </div>
          )}

          <form onSubmit={handleSignup}>

            <div className="form-group">
              <label htmlFor="signup-email">
                Email address
              </label>

              <input
                id="signup-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label htmlFor="signup-password">
                Password
              </label>

              <input
                id="signup-password"
                type="password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>

            <button
              type="submit"
              className="auth-button"
              disabled={loading}
            >
              {loading
                ? "Creating account..."
                : "Create account"}
            </button>

          </form>

          <div className="auth-footer">
            <span>Already have an account?</span>

            <button
              type="button"
              onClick={() => navigate("/")}
            >
              Sign in
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

export default Signup;