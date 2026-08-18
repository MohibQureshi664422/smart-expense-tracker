import { useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "./axiosInstance";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (event) => {
    event.preventDefault();

    setLoading(true);
    setError("");

    try {
      const response = await api.post("/login/", {
        email: email.trim().toLowerCase(),
        password,
      });

      const { access, refresh } = response.data;

      if (!access || !refresh) {
        throw new Error("Login tokens were not returned.");
      }

      localStorage.setItem("access", access);
      localStorage.setItem("refresh", refresh);

      navigate("/dashboard");
    } catch (error) {
      console.error(
        "Login error:",
        error.response?.data || error.message
      );

      if (error.response?.status === 401) {
        setError("Invalid email or password.");
      } else if (error.response?.data?.detail) {
        setError(error.response.data.detail);
      } else {
        setError("Unable to login. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">

        <div className="auth-brand">
          <div className="brand-icon">S</div>

          <h1>SmartExpense</h1>

          <p>
            Take control of your expenses with intelligent
            receipt tracking and AI-powered insights.
          </p>

          <div className="brand-features">
            <span>✓ Smart expense tracking</span>
            <span>✓ AI receipt extraction</span>
            <span>✓ Clear spending insights</span>
          </div>
        </div>

        <div className="auth-card">

          <div className="auth-header">
            <h2>Welcome back</h2>
            <p>Sign in to continue to your dashboard.</p>
          </div>

          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin}>

            <div className="form-group">
              <label htmlFor="email">
                Email address
              </label>

              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                autoComplete="email"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">
                Password
              </label>

              <input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                autoComplete="current-password"
                required
              />
            </div>

            <button
              type="submit"
              className="auth-button"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>

          </form>

          <div className="auth-footer">
            <span>Don't have an account?</span>

            <button
              type="button"
              onClick={() => navigate("/signup")}
            >
              Create account
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}

export default Login;