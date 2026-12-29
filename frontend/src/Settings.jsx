import { useEffect, useState } from "react";
import "./Settings.css";

const API_URL = "https://worksphere-backend-s1lm.onrender.com/api/auth/profile";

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

const sections = [
  { id: "profile", label: "My Profile", icon: "👤" },
  { id: "appearance", label: "Appearance", icon: "🎨" },
  { id: "notifications", label: "Notifications", icon: "🔔" },
  { id: "account", label: "Account & Security", icon: "🔐" },
];

function getInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U"
  );
}

export default function Settings({
  user,
  token,
  onProfileUpdated,
  onLogout,
}) {
  const [activeSection, setActiveSection] = useState("profile");

  const [name, setName] = useState(user?.name || "");
  const [department, setDepartment] = useState(
    user?.department || ""
  );

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setName(user?.name || "");
    setDepartment(user?.department || "");
  }, [user?.name, user?.department]);

  function cancelEditing() {
    setEditing(false);
    setName(user?.name || "");
    setDepartment(user?.department || "");
    setError("");
  }

  function changeSection(section) {
    setActiveSection(section);
    cancelEditing();
    setMessage("");
    setError("");
  }

  async function handleSave(e) {
    e.preventDefault();

    if (!name.trim()) {
      setError("Name cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API_URL, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          department,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to update profile."
        );
      }

      onProfileUpdated(data.user);
      setEditing(false);
      setMessage("Profile updated successfully!");
    } catch (err) {
      setError(err.message || "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="settings-v2">

      <header className="settings-v2-hero">
        <div>
          <span className="settings-v2-eyebrow">
            WORKSPACE SETTINGS
          </span>

          <h1>Settings & Preferences</h1>

          <p>
            Manage your account and personalize your workspace.
          </p>
        </div>

        <span className="settings-v2-role">
          {user?.role || "Employee"}
        </span>
      </header>

      <div className="settings-v2-layout">

        {/* SETTINGS NAVIGATION */}
        <nav
          className="settings-v2-nav"
          aria-label="Settings sections"
        >
          <div className="settings-v2-nav-heading">
            <span>SETTINGS MENU</span>
          </div>

          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              className={`settings-v2-nav-item ${
                activeSection === section.id ? "active" : ""
              }`}
              onClick={() => changeSection(section.id)}
              aria-current={
                activeSection === section.id ? "page" : undefined
              }
              disabled={saving}
            >
              <span>{section.icon}</span>
              {section.label}
            </button>
          ))}
        </nav>

        {/* CONTENT */}
        <div className="settings-v2-content">

          {activeSection === "profile" && (
            <article className="settings-v2-panel">

              <div className="settings-v2-panel-heading">
                <div>
                  <h2>My Profile</h2>
                  <p>View and update your personal information.</p>
                </div>

                {!editing && (
                  <button
                    type="button"
                    className="settings-v2-primary"
                    onClick={() => {
                      setEditing(true);
                      setMessage("");
                      setError("");
                    }}
                  >
                    Edit Profile
                  </button>
                )}
              </div>

              <div className="settings-v2-profile">
                <div className="settings-v2-avatar">
                  {getInitials(user?.name || "")}
                </div>

                <div className="settings-v2-profile-details">
                  <h3>{user?.name || "User"}</h3>
                  <p>{user?.email || "No email available"}</p>

                  <span className="settings-v2-badge">
                    {user?.role || "Employee"}
                  </span>
                </div>
              </div>

              {editing ? (
                <form
                  className="settings-v2-form"
                  onSubmit={handleSave}
                >
                  <div className="settings-v2-field">
                    <label htmlFor="profile-name">
                      Full Name
                    </label>

                    <input
                      id="profile-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={100}
                      required
                    />
                  </div>

                  <div className="settings-v2-field">
                    <label htmlFor="profile-department">
                      Department
                    </label>

                    <select
                      id="profile-department"
                      value={department}
                      onChange={(e) =>
                        setDepartment(e.target.value)
                      }
                      required
                    >
                      <option value="">
                        Select Department
                      </option>

                      {user?.role === "Admin" && (
                        <option value="Not assigned">
                          Not assigned
                        </option>
                      )}

                      {departments.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="settings-v2-actions">
                    <button
                      type="submit"
                      className="settings-v2-primary"
                      disabled={saving}
                    >
                      {saving ? "Saving..." : "Save Changes"}
                    </button>

                    <button
                      type="button"
                      className="settings-v2-secondary"
                      onClick={cancelEditing}
                      disabled={saving}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="settings-v2-info">
                  <div>
                    <span>Department</span>
                    <strong>
                      {user?.department || "Not assigned"}
                    </strong>
                  </div>

                  <div>
                    <span>Account Role</span>
                    <strong>
                      {user?.role || "Employee"}
                    </strong>
                  </div>
                </div>
              )}

              {message && (
                <p className="settings-v2-success" role="status">
                  {message}
                </p>
              )}

              {error && (
                <p className="settings-v2-error" role="alert">
                  {error}
                </p>
              )}
            </article>
          )}

          {activeSection === "appearance" && (
            <article className="settings-v2-panel">
              <div className="settings-v2-panel-heading">
                <div>
                  <h2>Appearance</h2>
                  <p>Customize how WorkSphere looks.</p>
                </div>
              </div>

              <div className="settings-v2-feature">
                <div className="settings-v2-feature-icon">
                  ☀️
                </div>

                <div>
                  <h3>Theme Preferences</h3>
                  <p>
                    Light, dark and system themes will be
                    available in a future update.
                  </p>

                  <span className="settings-v2-coming">
                    Coming Soon
                  </span>
                </div>
              </div>
            </article>
          )}

          {activeSection === "notifications" && (
            <article className="settings-v2-panel">
              <div className="settings-v2-panel-heading">
                <div>
                  <h2>Notifications</h2>
                  <p>Manage your workspace alerts.</p>
                </div>
              </div>

              <div className="settings-v2-feature">
                <div className="settings-v2-feature-icon">
                  🔔
                </div>

                <div>
                  <h3>Notification Preferences</h3>
                  <p>
                    Task assignments, project updates and
                    activity alerts will be configurable
                    in a future update.
                  </p>

                  <span className="settings-v2-coming">
                    Coming Soon
                  </span>
                </div>
              </div>
            </article>
          )}

          {activeSection === "account" && (
            <article className="settings-v2-panel">
              <div className="settings-v2-panel-heading">
                <div>
                  <h2>Account & Security</h2>
                  <p>Manage your account session.</p>
                </div>
              </div>

              <div className="settings-v2-account-info">
                <span>Signed in as</span>
                <strong>
                  {user?.email || "Not available"}
                </strong>
              </div>

              <div className="settings-v2-logout-row">
                <div>
                  <h3>Log out of WorkSphere</h3>
                  <p>End your current session.</p>
                </div>

                <button
                  type="button"
                  className="settings-v2-logout"
                  onClick={onLogout}
                >
                  Log Out
                </button>
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}