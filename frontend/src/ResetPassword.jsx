import { useState } from "react";

const AUTH_URL =
  "https://worksphere-backend-s1lm.onrender.com/api/auth";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);

  const token = new URLSearchParams(
    window.location.search
  ).get("token");

  async function handleReset(e) {
    e.preventDefault();
    setMessage("");

    if (!token) {
      setMessage("Invalid or missing reset link.");
      return;
    }

    if (password.length < 8 || password.length > 72) {
      setMessage("Password must contain 8 to 72 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(
        `${AUTH_URL}/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            token,
            password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Password reset failed."
        );
      }

      setSuccess(true);
      setMessage("Password updated successfully!");

    } catch (error) {
      setMessage(
        error.message || "Unable to reset password."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="reset-page">
      <form
        className="reset-card"
        onSubmit={handleReset}
      >
        <h2>Reset your password</h2>

        <p>
          Enter a new password for your WorkSphere account.
        </p>

        {!success && (
          <>
            <input
              type="password"
              placeholder="New password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              required
            />

            <input
              type="password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) =>
                setConfirmPassword(e.target.value)
              }
              required
            />

            <button type="submit" disabled={busy}>
              {busy ? "Updating..." : "Reset Password"}
            </button>
          </>
        )}

        {message && <p role="status">{message}</p>}

        <a href="/">Back to Sign In</a>
      </form>
    </div>
  );
}
