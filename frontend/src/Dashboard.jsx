import { useEffect, useState, useRef } from "react";
import "./Dashboard.css";

const columns = ["To Do", "In Progress", "Done"];

const roleActions = {
  Admin: [
    { label: "View Projects", page: "Projects", icon: "📁" },
    { label: "Manage Team", page: "Team", icon: "👥" },
    { label: "View Reports", page: "Reports", icon: "📊" },
  ],

  Manager: [
    { label: "View Projects", page: "Projects", icon: "📁" },
    { label: "Manage Tasks", page: "Tasks", icon: "📋" },
    { label: "View Reports", page: "Reports", icon: "📊" },
  ],

  Employee: [
    { label: "My Tasks", page: "Tasks", icon: "📋" },
    { label: "My Projects", page: "Projects", icon: "📁" },
  ],
};

function Dashboard({
  role,
  user,
  tasks = [],
  projects = [],
  members = [],
  onNavigate,
}) {
  const [search, setSearch] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
const [showProfile, setShowProfile] = useState(false);

const [currentDate, setCurrentDate] = useState(new Date());

const notificationRef = useRef(null);
const profileRef = useRef(null);

useEffect(() => {
  const timer = setInterval(() => {
    setCurrentDate(new Date());
  }, 60000);

  return () => clearInterval(timer);
}, []);

useEffect(() => {
  function handleOutsideClick(event) {
    if (
      notificationRef.current &&
      !notificationRef.current.contains(event.target)
    ) {
      setShowNotifications(false);
    }

    if (
      profileRef.current &&
      !profileRef.current.contains(event.target)
    ) {
      setShowProfile(false);
    }
  }

  document.addEventListener("mousedown", handleOutsideClick);

  return () => {
    document.removeEventListener("mousedown", handleOutsideClick);
  };
}, []);

const formattedDate = currentDate.toLocaleDateString("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  const name = user?.name || role;

  const completed = tasks.filter((task) => task.status === "Done").length;
  const pending = tasks.filter((task) => task.status !== "Done").length;
  const approvedMembers = members.filter(
    (member) => member.source === "database"
  );

 const stats =
  role === "Admin"
    ? [
        {
          label: "Active Projects",
          value: projects.filter(
            (p) => p.status === "In Progress"
          ).length,
          icon: "📁",
        },
        {
          label: "Total Members",
          value: approvedMembers.length,
          icon: "👥",
        },
        {
          label: "Completed Tasks",
          value: completed,
          icon: "✅",
        },
      ]
      : [
          { label: "My Projects", value: projects.length, icon: "▣" },
          { label: "Pending Tasks", value: pending, icon: "◷" },
          { label: "Completed Tasks", value: completed, icon: "✓" },
        ];

  const completionRate = tasks.length
    ? Math.round((completed / tasks.length) * 100)
    : 0;

  function getMember(task) {
    return members.find(
      (member) => String(member.id) === `db-${task.memberId}`
    );
  }

  return (
    <div className="ws-dashboard">
        <div className="ws-topbar">
  <div className="ws-search">
    <span>⌕</span>
    <input
      type="text"
      placeholder="Search tasks..."
      value={search}
      onChange={(e) => setSearch(e.target.value)}
    />
    <span className="ws-search-shortcut">Ctrl K</span>
  </div>

  <div className="ws-topbar-actions">
    <div className="ws-dropdown-wrapper" ref={notificationRef}>
  <button
    type="button"
    className="ws-notification"
    title="Notifications"
    aria-label="Notifications"
    aria-expanded={showNotifications}
    onClick={() => {
      setShowNotifications(!showNotifications);
      setShowProfile(false);
    }}
  >
    🔔
  </button>

  {showNotifications && (
    <div className="ws-dropdown ws-notification-dropdown">
      <div className="ws-dropdown-heading">
        <h3>🔔 Notifications</h3>
        <span className="ws-notification-count">
          0 New
        </span>
      </div>

      <div className="ws-notification-empty">
        <span>✨</span>
        <h4>You're all caught up!</h4>
        <p>
          Task assignments, project updates and team
          activities will appear here.
        </p>
      </div>
    </div>
  )}
</div>

    <div className="ws-dropdown-wrapper" ref={profileRef}>
  <button
    type="button"
    className="ws-profile ws-profile-button"
    aria-label="Open profile menu"
    aria-expanded={showProfile}
    onClick={() => {
      setShowProfile(!showProfile);
      setShowNotifications(false);
    }}
  >
    {name
      .split(" ")
      .map((word) => word[0])
      .slice(0, 2)
      .join("")
      .toUpperCase()}
  </button>

  {showProfile && (
    <div className="ws-dropdown ws-profile-dropdown">
      <div className="ws-profile-dropdown-header">
        <div className="ws-profile-large-avatar">
          {name.charAt(0).toUpperCase()}
        </div>

        <div>
          <h3>{name}</h3>
          <p>{user?.email || "No email available"}</p>
          <span className="ws-profile-role">{role}</span>
        </div>
      </div>

      <div className="ws-profile-menu">
        <button
          type="button"
          onClick={() => onNavigate("Settings")}
        >
          👤 My Profile
        </button>

        <button
          type="button"
          onClick={() => onNavigate("Settings")}
        >
          ⚙️ Account Settings
        </button>
      </div>
    </div>
  )}
</div>
  </div>
</div>
     <section className="ws-welcome">
  <div className="ws-welcome-text">
    <span className="ws-eyebrow">
      WORKSPACE / DASHBOARD
    </span>

    <h1>{greeting}, {name}! 👋</h1>

    <p>Let's make today productive!</p>
    <div className="ws-current-date">
  <span>📅</span>
  <span>{formattedDate}</span>
</div>
  </div>
</section>

      <section className="ws-stats">
        {stats.map((stat) => (
          <article className="ws-stat-card" key={stat.label}>
            <div className="ws-stat-icon">{stat.icon}</div>
            <div>
              <p>{stat.label}</p>
              <h2>{stat.value}</h2>
            </div>
          </article>
        ))}
      </section>

      <div className="ws-content-grid">
        <div className="ws-main-column">
          <section className="ws-board">
            <div className="ws-section-heading">
              <div>
                <h2>
                  {role === "Admin"
                    ? "All Workspace Tasks"
                    : role === "Manager"
                    ? "Team Tasks"
                    : "My Tasks"}
                </h2>
                <p>Track your progress at a glance.</p>
              </div>
              <span className="ws-role-badge">{role} Board</span>
            </div>

            <div className="ws-kanban">
              {columns.map((status, index) => {
               const columnTasks = tasks.filter(
  (task) =>
    task.status === status &&
    task.title.toLowerCase().includes(search.toLowerCase())
);

                return (
                  <div
                    className={`ws-column ws-column-${index}`}
                    key={status}
                  >
                    <div className="ws-column-heading">
                      <strong>{status}</strong>
                      <span>{columnTasks.length}</span>
                    </div>

                    {columnTasks.length === 0 && (
                      <p className="ws-empty">✨ All clear here!</p>
                    )}

                    {columnTasks.map((task) => {
                      const member = getMember(task);

                      return (
                        <article className="ws-task-card" key={task.id}>
                          <h3>{task.title}</h3>
                          <p>{member?.name || "Unassigned"}</p>
                          <div className="ws-task-footer">
                            <span
                              className={`ws-priority ws-${(
                                task.priority || "medium"
                              ).toLowerCase()}`}
                            >
                              {task.priority || "Medium"}
                            </span>
                            <span className="ws-member-avatar">
                              {member?.name
                                ?.split(" ")
                                .map((word) => word[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase() || "?"}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="ws-progress">
            <div>
              <h3>✨ Task Progress</h3>
              <p>{completed} of {tasks.length} tasks completed</p>
            </div>
            <div className="ws-progress-right">
              <strong>{completionRate}%</strong>
              <div className="ws-progress-track">
                <div style={{ width: `${completionRate}%` }} />
              </div>
            </div>
          </section>
        </div>

        <aside className="ws-side-panels">
          <section className="ws-quick-actions">
            <h3>⚡ Quick Actions</h3>
            {roleActions[role]?.map((action) => (
              <button
                type="button"
                key={action.label}
                onClick={() => onNavigate(action.page)}
              >
                <span>{action.icon}</span> {action.label} →
              </button>
            ))}
          </section>

          <section className="ws-summary">
            <h3>📊 Task Summary</h3>
            <p>Completed <strong>{completed}</strong></p>
            <p>Pending <strong>{pending}</strong></p>
            <p>Total <strong>{tasks.length}</strong></p>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default Dashboard;