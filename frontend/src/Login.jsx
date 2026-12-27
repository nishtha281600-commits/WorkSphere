import { useState } from "react";

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("Admin");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");

  function changeMode(nextMode) {
    setMode(nextMode);
    setMessage("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    setMessage("");

    if (mode === "forgot") {
      setMessage("Password reset backend will be connected soon.");
      return;
    }

    if (mode === "signup") {
      if (password.length < 8) {
        setMessage("Password must contain at least 8 characters.");
        return;
      }

      if (password !== confirmPassword) {
        setMessage("Passwords do not match.");
        return;
      }

      setMessage("Signup UI is ready. Backend integration is pending.");
      return;
    }

    onLogin(email, role);
  }

  return (
    <div className="login-page">
      <section className="login-visual">
        <div className="brand light-brand">
          <span className="logo">W</span> WorkSphere.
        </div>

        <div className="visual-content">
          <span className="eyebrow">
            WORK SMARTER. TOGETHER.
          </span>

          <h1>
            Great work starts with great teamwork.
          </h1>

          <p>
            Organize projects, empower your team and
            turn everyday tasks into meaningful progress.
          </p>

          <div className="preview">
            <div className="preview-header">
              <span>Project overview</span>
              <span className="online">● Active</span>
            </div>

            <div className="preview-task">
              ✓ Design workspace <span>Done</span>
            </div>

            <div className="preview-task">
              ◷ Build dashboard <span>In progress</span>
            </div>

            <div className="preview-task">
              ○ Review project <span>To do</span>
            </div>
          </div>
        </div>

        <p className="visual-footer">
          © 2026 WorkSphere Workspace
        </p>
      </section>

      <section className="login-form-section">
        <form
          className="login-form"
          onSubmit={handleSubmit}
        >
          <div className="mobile-brand brand">
            <span className="logo">W</span> WorkSphere.
          </div>

          <span className="eyebrow green">
            YOUR WORKSPACE AWAITS
          </span>

          <h2>
            {mode === "login"
              ? "Welcome back!"
              : mode === "signup"
              ? "Create an account"
              : "Forgot password?"}
          </h2>

          <p>
            {mode === "login"
              ? "Enter your details to access your workspace."
              : mode === "signup"
              ? "Start managing your work with WorkSphere."
              : "Enter your email to request a password reset."}
          </p>

          {mode !== "forgot" && (
            <>
              <button
                type="button"
                className="google-button"
                onClick={() =>
                  setMessage("Google authentication will be connected soon.")
                }
              >
                <span className="google-icon">G</span>
                Continue with Google
              </button>

              <div className="auth-divider">
                <span>or continue with email</span>
              </div>
            </>
          )}

          {mode === "signup" && (
            <>
              <label htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </>
          )}

          <label htmlFor="auth-email">
            Email address
          </label>

          <input
            id="auth-email"
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          {mode !== "forgot" && (
            <>
              <label htmlFor="auth-password">
                Password
              </label>

              <div className="password-field">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  placeholder={
                    mode === "signup"
                      ? "Minimum 8 characters"
                      : "Enter your password"
                  }
                  value={password}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  autoComplete={
                    mode === "signup"
                      ? "new-password"
                      : "current-password"
                  }
                  required
                />

                <button
                  type="button"
                  className="show-password"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </>
          )}

          {mode === "signup" && (
            <>
              <label htmlFor="confirm-password">
                Confirm password
              </label>

              <input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                autoComplete="new-password"
                required
              />
            </>
          )}

          {mode === "login" && (
            <>
              <div className="forgot-row">
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => changeMode("forgot")}
                >
                  Forgot password?
                </button>
              </div>

              <label htmlFor="auth-role">
                Sign in as (Demo)
              </label>

              <select
                id="auth-role"
                value={role}
                onChange={(e) =>
                  setRole(e.target.value)
                }
              >
                <option value="Admin">Admin</option>
                <option value="Manager">Manager</option>
                <option value="Employee">Employee</option>
              </select>
            </>
          )}

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <button
            className="primary-button auth-submit"
            type="submit"
          >
            {mode === "login"
              ? "Sign in to WorkSphere →"
              : mode === "signup"
              ? "Create account →"
              : "Send reset link →"}
          </button>

          <p className="auth-switch">
            {mode === "login"
              ? "New to WorkSphere? "
              : "Already have an account? "}

            <button
              type="button"
              className="auth-link"
              onClick={() =>
                changeMode(
                  mode === "login" ? "signup" : "login"
                )
              }
            >
              {mode === "login"
                ? "Create account"
                : "Sign in"}
            </button>
          </p>

          {mode === "login" && (
            <p className="demo-note">
              Demo access: select a role and enter any
              valid email and password.
            </p>
          )}
        </form>
      </section>
    </div>
  );
}