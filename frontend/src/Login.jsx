
import { useEffect, useState } from "react";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "./firebase";

const AUTH_URL = "https://worksphere-backend-s1lm.onrender.com/api/auth";
async function fetchWithTimeout(url, options = {}, timeout = 30000) {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, timeout);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

const departments = [
  "Design",
  "Development",
  "Documentation",
  "Human Resources",
  "Marketing",
  "Finance",
  "Operations",
  "Other",
];

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("Employee");
  const [department, setDepartment] = useState("Development");
  const [managers, setManagers] = useState([]);
const [requestedManagerId, setRequestedManagerId] = useState("");
const [managerError, setManagerError] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
useEffect(() => {
  if (mode !== "signup") return;

  const controller = new AbortController();

  async function loadManagers() {
    try {
      setManagerError("");

      const response = await fetch(`${AUTH_URL}/managers`, {
        signal: controller.signal,
      });

      const data = await response.json().catch(() => {
  throw new Error("Invalid response from Managers API.");
});
      if (!response.ok) {
        throw new Error(data.message || "Could not load managers.");
      }

      setManagers(data.managers || []);
    } catch (error) {
      if (error.name !== "AbortError") {
        setManagerError(error.message);
      }
    }
  }

  loadManagers();

  return () => controller.abort();
}, [mode]);
  function changeMode(nextMode) {
    setMode(nextMode);
    setMessage("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setRequestedManagerId("");
  }

  async function handleGoogleLogin() {
    setMessage("");
    setBusy(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const firebaseUser = result.user;

      const idToken = await firebaseUser.getIdToken();

      const response = await fetchWithTimeout(`${AUTH_URL}/google`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
       body: JSON.stringify({
  idToken,
  role,
department,
requestedManagerId:
  role === "Employee" && requestedManagerId
    ? Number(requestedManagerId)
    : null,
}),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Google authentication failed."
        );
      }

      if (data.pending) {
        setMessage(data.message);
        return;
      }

      if (data.token && data.user) {
        onLogin(data);
      } else {
        throw new Error("Invalid response received from server.");
      }
    } catch (error) {
  if (error.name === "AbortError") {
    setMessage("Server is taking too long. Please try again.");
  } else if (error.code === "auth/popup-closed-by-user") {
    setMessage("Google sign-in was cancelled.");
  } else if (error.code === "auth/popup-blocked") {
    setMessage("Please allow popups and try again.");
  } else {
    setMessage(
      error.message || "Unable to sign in with Google."
    );
  }
} finally {
  setBusy(false);
}
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");

    if (mode === "forgot") {
  if (!email.trim()) {
    setMessage("Please enter your email address.");
    return;
  }

  setBusy(true);

  try {
    const response = await fetchWithTimeout(
      `${AUTH_URL}/forgot-password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
        }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to send password reset email."
      );
    }

    setMessage(
      data.message ||
      "If this email is registered, a reset link will be sent."
    );

  } catch (error) {
    if (error.name === "AbortError") {
      setMessage("Server is taking too long. Please try again.");
    } else {
      setMessage(
        error.message || "Unable to process your request."
      );
    }
  } finally {
    setBusy(false);
  }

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

      if (!department) {
        setMessage("Please select your department.");
        return;
      }
    }

    setBusy(true);

    try {
      const endpoint = mode === "signup" ? "/signup" : "/login";

      const payload =
  mode === "signup"
    ? {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        department,
        requestedManagerId:
          role === "Employee" && requestedManagerId
            ? Number(requestedManagerId)
            : null,
      }
      
    : {
        email: email.trim(),
        password,
      };
      console.log("Signup payload:", {
  ...payload,
  password: "[hidden]",
});

      const response = await fetchWithTimeout(`${AUTH_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Authentication failed. Please try again."
        );
      }

      if (mode === "signup") {
        setMessage(
          data.message ||
            "Registration submitted. Wait for Admin approval before signing in."
        );

        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setName("");
        setDepartment("Development");
      } else {
        onLogin(data);
      }
    } catch (error) {
  if (error.name === "AbortError") {
    setMessage("Server is taking too long. Please try again.");
  } else {
    setMessage(
      error.message || "Unable to connect to WorkSphere backend."
    );
  }
} finally {
  setBusy(false);
}
  }

  return (
    <div className="login-page">
      <section className="login-visual">
        <div className="brand light-brand">
          <span className="logo">W</span> WorkSphere.
        </div>

        <div className="visual-content">
          <span className="eyebrow">WORK SMARTER. TOGETHER.</span>
          <h1>Great work starts with great teamwork.</h1>
          <p>
            Organize projects, empower your team and turn everyday tasks
            into meaningful progress.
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

        <p className="visual-footer">© 2026 WorkSphere Workspace</p>
      </section>

      <section className="login-form-section">
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="mobile-brand brand">
            <span className="logo">W</span> WorkSphere.
          </div>

          <span className="eyebrow green">YOUR WORKSPACE AWAITS</span>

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
                : "Enter your registered email to receive a password reset link."}
          </p>

          {mode !== "forgot" && (
            <>
              <button
                type="button"
                className="google-button"
                onClick={handleGoogleLogin}
                disabled={busy}
              >
                <span className="google-icon">G</span>
                {busy ? "Please wait..." : "Continue with Google"}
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

          <label htmlFor="auth-email">Email address</label>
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
              <label htmlFor="auth-password">Password</label>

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
                  onChange={(e) => setPassword(e.target.value)}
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
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </>
          )}

          {mode === "signup" && (
            <>
              <label htmlFor="auth-role">Register as</label>
              <select
                id="auth-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="Employee">Employee</option>
                <option value="Manager">Manager</option>
              </select>

              <label htmlFor="auth-department">Department</label>
              <select
                id="auth-department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                required
              >
                {departments.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
                  {role === "Employee" && (
  <>
    <label htmlFor="requested-manager">
      Select your Manager (Optional)
    </label>

    <select
      id="requested-manager"
      value={requestedManagerId}
      onChange={(e) => setRequestedManagerId(e.target.value)}
    >
      <option value="">Admin approval</option>

      {managers.map((manager) => (
        <option key={manager.id} value={manager.id}>
          {manager.name} ({manager.department})
        </option>
      ))}
    </select>

    {managerError && (
      <p className="auth-message" role="alert">
        {managerError}
      </p>
    )}
  </>
)}
              <label htmlFor="confirm-password">
                Confirm password
              </label>
              <input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />

              <p className="demo-note">
                Your account will remain pending until an Admin approves it.
              </p>
            </>
          )}

          {mode === "login" && (
            <div className="forgot-row">
              <button
                type="button"
                className="auth-link"
                onClick={() => changeMode("forgot")}
              >
                Forgot password?
              </button>
            </div>
          )}

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <button
            className="primary-button auth-submit"
            type="submit"
            disabled={busy}
          >
            {busy
              ? "Please wait..."
              : mode === "login"
                ? "Sign in to WorkSphere →"
                : mode === "signup"
                  ? "Create account →"
                  : "Send Reset Link →"}
          </button>

          <p className="auth-switch">
            {mode === "login"
              ? "New to WorkSphere? "
              : "Already have an account? "}

            <button
              type="button"
              className="auth-link"
              onClick={() =>
                changeMode(mode === "login" ? "signup" : "login")
              }
            >
              {mode === "login" ? "Create account" : "Sign in"}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
