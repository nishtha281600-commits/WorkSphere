import { useState, useEffect } from "react";
import "./index.css";
import TeamMembers, { useMembers } from "./TeamMembers";
import Projects, { useProjects } from "./Projects";
import Login from "./Login.jsx";
const API_URL = "http://localhost:5000/api/tasks";

const initialTasks = [
  {
    id: 1,
    title: "Design login page",
    status: "To Do",
    priority: "High",
    user: "AK",
  },
  {
    id: 2,
    title: "Write API documentation",
    status: "To Do",
    priority: "Medium",
    user: "RS",
  },
  {
    id: 3,
    title: "Build task API",
    status: "In Progress",
    priority: "High",
    user: "SP",
  },
  {
    id: 4,
    title: "Implement role access",
    status: "In Progress",
    priority: "Medium",
    user: "AK",
  },
  {
    id: 5,
    title: "Database design",
    status: "Done",
    priority: "Low",
    user: "RS",
  },
  {
    id: 6,
    title: "GitHub setup",
    status: "Done",
    priority: "Low",
    user: "SP",
  },
];

const columns = ["To Do", "In Progress", "Done"];

const priorities = ["Low", "Medium", "High"];

const roles = {
  Admin: {
    subtitle: "Manage your entire workspace.",
    navigation: [
      "Dashboard",
      "Projects",
      "Team",
      "Tasks",
      "Reports",
    ],
    stats: [
      ["Active projects", 0, "▣", "blue"],
      ["Total members", 0, "♙", "orange"],
      ["Completed tasks", 0, "✓", "green-bg"],
    ],
    board: "All workspace tasks",
  },

  Manager: {
    subtitle: "Manage your team and track project progress.",
    navigation: [
      "Dashboard",
      "Projects",
      "Team",
      "Tasks",
      "Reports",
    ],
    stats: [
      ["Managed projects", 0, "▣", "blue"],
      ["Team members", 0, "♙", "orange"],
      ["Open tasks", 0, "◷", "green-bg"],
    ],
    board: "Team tasks",
  },

  Employee: {
    subtitle: "Stay focused on your assigned work.",
    navigation: ["Dashboard", "Projects", "Tasks"],
    stats: [
      ["My projects", 0, "▣", "blue"],
      ["Pending tasks", 0, "◷", "orange"],
      ["Completed tasks", 0, "✓", "green-bg"],
    ],
    board: "My tasks",
  },
};

const icons = {
  Dashboard: "▦",
  Projects: "◫",
  Team: "♙",
  Tasks: "☷",
  Reports: "▤",
};

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const inputStyle = {
  padding: "10px",
  border: "1px solid #d1d5db",
  borderRadius: "8px",
  background: "transparent",
};

const smallButton = {
  padding: "6px 10px",
  border: "1px solid #d1d5db",
  borderRadius: "6px",
  cursor: "pointer",
};

function readSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem("worksphere_session") || "null");
    if (session && typeof session.token === "string" && session.token) return session;
  } catch {
    // Invalid or unavailable session: show login.
  }
  return null;
}

function App() {
  const [session, setSession] = useState(readSession);
  const [loggedIn, setLoggedIn] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [token, setToken] = useState(session?.token ?? "");

  const [members, saveMembers] = useMembers();
  const [projects, saveProjects] = useProjects();

  const [email, setEmail] = useState(session?.user?.email ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(session?.user?.role ?? "Employee");
  const [activePage, setActivePage] =
    useState("Dashboard");

  const [tasks, setTasks] = useState([]);
const [loadingTasks, setLoadingTasks] = useState(true);
const [apiError, setApiError] = useState("");

  const [showTaskForm, setShowTaskForm] =
    useState(false);

  const [editingTask, setEditingTask] =
    useState(null);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] =
    useState("Medium");
  const [taskStatus, setTaskStatus] = useState("To Do");
  const [assignedUser, setAssignedUser] =
    useState("");

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] =
    useState("All");

  const [message, setMessage] = useState("");

 useEffect(() => {
  async function verifySession() {
    if (!session?.token) {
      setAuthChecking(false);
      return;
    }
    try {
      const response = await fetch("http://localhost:5000/api/auth/me", {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (!response.ok) throw new Error("Session expired");
      const data = await response.json();
      const nextSession = { token: session.token, user: data.user };
      setSession(nextSession);
      setToken(session.token);
      setEmail(data.user.email);
      setRole(data.user.role);
      setLoggedIn(true);
    } catch {
      sessionStorage.removeItem("worksphere_session");
      setSession(null);
      setToken("");
      setLoggedIn(false);
    } finally {
      setAuthChecking(false);
    }
  }
  verifySession();
}, []);

 useEffect(() => {
  async function fetchTasks() {
    try {
      const response = await fetch(API_URL);

      if (!response.ok) {
        throw new Error("Failed to fetch tasks");
      }

      const data = await response.json();

      const formattedTasks = data.map((task) => ({
        ...task,
        priority: task.priority || "Medium",
        user: task.user || "",
        memberId: task.memberId || null,
      }));

      setTasks(formattedTasks);
      setApiError("");
    } catch (error) {
      setApiError(
        "Backend connection failed. Please start the server."
      );
    } finally {
      setLoadingTasks(false);
    }
  }

  fetchTasks();
}, []);
 function login(authData) {
  const nextSession = { token: authData.token, user: authData.user };
  try {
    sessionStorage.setItem("worksphere_session", JSON.stringify(nextSession));
  } catch {
    // The current session can still continue without persistence.
  }
  setSession(nextSession);
  setToken(authData.token);
  setEmail(authData.user.email);
  setRole(authData.user.role);
  setActivePage("Dashboard");
  setLoggedIn(true);
}

  function logout() {
    try {
      sessionStorage.removeItem("worksphere_session");
    } catch {
      // Continue logout even if storage is unavailable.
    }
    setLoggedIn(false);
    setSession(null);
    setToken("");
    setPassword("");
    setActivePage("Dashboard");
    setShowTaskForm(false);
    setEditingTask(null);
  }

  function resetTaskForm() {
    setTaskTitle("");
    setTaskPriority("Medium");
    setTaskStatus("To Do");
    setAssignedUser("");
    setEditingTask(null);
    setShowTaskForm(false);
  }

  function openAddTask() {
    setEditingTask(null);
    setTaskTitle("");
    setTaskPriority("Medium");
    setTaskStatus("To Do");
    setAssignedUser("");
    setShowTaskForm(true);
    setMessage("");
  }

  function openEditTask(task) {
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskPriority(task.priority);
    setTaskStatus(task.status);
    setAssignedUser(getAssignmentValue(task));
    setShowTaskForm(true);
    setMessage("");
  }

  async function handleSaveTask(e) {
  e.preventDefault();

  if (!["Admin", "Manager"].includes(role) || !taskTitle.trim()) {
    return;
  }

  const selectedMember = members.find(
    (member) => String(member.id) === assignedUser
  );

  const user = selectedMember
    ? getInitials(selectedMember.name)
    : "";

  if (editingTask) {
    setTasks((previous) =>
      previous.map((task) =>
        task.id === editingTask.id
          ? {
              ...task,
              title: taskTitle.trim(),
              status: taskStatus,
              priority: taskPriority,
              memberId: selectedMember?.id ?? null,
              user,
            }
          : task
      )
    );

    setMessage("Task updated successfully!");
    resetTaskForm();
    return;
  }

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: taskTitle.trim(),
        status: taskStatus,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to create task");
    }

    const data = await response.json();

    const newTask = {
      ...data.task,
      priority: taskPriority,
      memberId: selectedMember?.id ?? null,
      user,
    };

    setTasks((previous) => [
      ...previous,
      newTask,
    ]);

    setMessage("Task added successfully!");
    setApiError("");
    resetTaskForm();

  } catch (error) {
    setMessage("Unable to create task. Check backend connection.");
  }
}

  function deleteTask(id) {
    if (!["Admin", "Manager"].includes(role)) return;
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    setTasks((previous) =>
      previous.filter((task) => task.id !== id)
    );

    if (editingTask?.id === id) {
      resetTaskForm();
    }

    setMessage("Task deleted successfully!");
  }

  function getTaskMember(task) {
    const member = members.find(
      (item) =>
        String(item.id) === String(task.memberId)
    );

    if (member) return member;

    // Compatibility with existing initials-based tasks
    if (!task.memberId && task.user) {
      return members.find(
        (item) =>
          getInitials(item.name) === task.user
      );
    }

    return null;
  }

  function getAssignmentValue(task) {
    const member = getTaskMember(task);
    return member ? String(member.id) : "";
  }

if (authChecking) return <div style={{ padding: "40px" }}>Checking your WorkSphere session...</div>;

if (!loggedIn) {
  return <Login onLogin={login} />;
}

  const currentRole = roles[role];

  const canManageTasks =
    role === "Admin" || role === "Manager";

  const currentMember = members.find(
    (member) =>
      member.email?.toLowerCase() ===
      email.trim().toLowerCase()
  );

  const visibleTasks =
    role === "Employee"
      ? currentMember
        ? tasks.filter(
            (task) =>
              getAssignmentValue(task) ===
              String(currentMember.id)
          )
        : []
      : tasks;

  const filteredTasks = visibleTasks.filter((task) => {
    const matchesSearch = task.title
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesPriority =
      priorityFilter === "All" ||
      task.priority === priorityFilter;

    return matchesSearch && matchesPriority;
  });

  const completedCount = visibleTasks.filter(
    (task) => task.status === "Done"
  ).length;

  const pendingCount = visibleTasks.filter(
    (task) => task.status !== "Done"
  ).length;

  const openCount = pendingCount;

  function getStatValue(label, defaultValue) {
    if (label === "Active projects") {
      return projects.filter(
        (project) =>
          project.status === "In Progress"
      ).length;
    }

    if (
      label === "Total members" ||
      label === "Team members"
    ) {
      return members.length;
    }

    if (label === "Completed tasks") {
      return completedCount;
    }

    if (label === "Pending tasks") {
      return pendingCount;
    }

    if (label === "Open tasks") {
      return openCount;
    }

    if (
      label === "Managed projects" ||
      label === "My projects"
    ) {
      return "—";
    }

    return defaultValue;
  }

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">W</span> WorkSphere.
        </div>

        <p className="menu-label">WORKSPACE</p>

        {currentRole.navigation.map((name) => (
          <button
            key={name}
            type="button"
            className={`nav-item ${
              activePage === name ? "active" : ""
            }`}
            onClick={() => {
              setActivePage(name);
              setSearch("");
              setPriorityFilter("All");
              resetTaskForm();
              setMessage("");
            }}
          >
            <span>{icons[name]}</span> {name}
          </button>
        ))}

        <div className="sidebar-bottom">
          <p className="menu-label">ACCOUNT</p>

          <p
            style={{
              padding: "10px",
              fontSize: "13px",
              color: "#16a34a",
            }}
          >
            ● {role}
          </p>

          <button
            className="nav-item"
            onClick={logout}
          >
            <span>↪</span> Log out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">
              Workspace / {activePage}
            </p>

            <h1>
              {activePage === "Dashboard"
                ? `${role} Dashboard 👋`
                : activePage}
            </h1>

            <p>{currentRole.subtitle}</p>
          </div>

          <div className="avatar">
            {role === "Admin"
              ? "AD"
              : role === "Manager"
              ? "MG"
              : "EM"}
          </div>
        </header>

        {activePage === "Dashboard" && (
          <section className="stats">
            {currentRole.stats.map(
              ([label, value, icon, color]) => (
                <article
                  className="stat-card"
                  key={label}
                >
                  <span
                    className={`stat-icon ${color}`}
                  >
                    {icon}
                  </span>

                  <p>{label}</p>

                  <h2>
                    {getStatValue(label, value)}
                  </h2>

                  <small>{role} overview</small>
                </article>
              )
            )}
          </section>
        )}

        {(activePage === "Dashboard" ||
          activePage === "Tasks") && (
          <section className="board-section">
            <div className="board-header">
              <div>
                <h2>{currentRole.board}</h2>

                <p>
                  Track your progress at a glance.
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <span className="board-tag">
                  ● {role} board
                </span>

                {activePage === "Tasks" &&
                  canManageTasks && (
                    <button
                      type="button"
                      className="primary-button"
                      onClick={openAddTask}
                    >
                      + Add Task
                    </button>
                  )}
              </div>
            </div>

            {activePage === "Tasks" && (
              <>
                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginBottom: "20px",
                  }}
                >
                  <input
                    placeholder="Search tasks..."
                    value={search}
                    onChange={(e) =>
                      setSearch(e.target.value)
                    }
                    style={{
                      ...inputStyle,
                      flex: 1,
                      minWidth: "150px",
                    }}
                  />

                  <select
                    value={priorityFilter}
                    onChange={(e) =>
                      setPriorityFilter(
                        e.target.value
                      )
                    }
                    style={inputStyle}
                  >
                    <option value="All">
                      All Priorities
                    </option>

                    {priorities.map((priority) => (
                      <option
                        key={priority}
                        value={priority}
                      >
                        {priority}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginBottom: "20px",
                    fontSize: "13px",
                  }}
                >
                  <span>Total: {visibleTasks.length}</span>
                  <span>Open: {openCount}</span>
                  <span>Done: {completedCount}</span>
                </div>
              </>
            )}

            {message && activePage === "Tasks" && (
              <p
                style={{
                  color: "#16a34a",
                  marginBottom: "15px",
                }}
              >
                {message}
              </p>
            )}

            {showTaskForm &&
              activePage === "Tasks" &&
              canManageTasks && (
                <form
                  onSubmit={handleSaveTask}
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    padding: "15px",
                    border: "1px solid #d1d5db",
                    borderRadius: "10px",
                    marginBottom: "20px",
                  }}
                >
                  <h3 style={{ width: "100%" }}>
                    {editingTask
                      ? "Edit Task"
                      : "Create New Task"}
                  </h3>

                  <input
                    placeholder="Enter task name"
                    value={taskTitle}
                    onChange={(e) =>
                      setTaskTitle(e.target.value)
                    }
                    style={{
                      ...inputStyle,
                      flex: 1,
                      minWidth: "180px",
                    }}
                    required
                  />

                  <select
                    aria-label="Task status"
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value)}
                    style={inputStyle}
                  >
                    {columns.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Task priority"
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(e.target.value)
                    }
                    style={inputStyle}
                  >
                    {priorities.map((priority) => (
                      <option
                        key={priority}
                        value={priority}
                      >
                        {priority} Priority
                      </option>
                    ))}
                  </select>

                  <select
                    value={assignedUser}
                    onChange={(e) =>
                      setAssignedUser(e.target.value)
                    }
                    style={inputStyle}
                  >
                    <option value="">
                      Unassigned
                    </option>

                    {members.map((member) => (
                      <option
                        key={member.id}
                        value={String(member.id)}
                      >
                        {member.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    className="primary-button"
                  >
                    {editingTask
                      ? "Update Task"
                      : "Save Task"}
                  </button>

                  <button
                    type="button"
                    style={smallButton}
                    onClick={resetTaskForm}
                  >
                    Cancel
                  </button>
                </form>
              )}

            {role === "Employee" &&
              !currentMember && (
                <p style={{ marginBottom: "15px" }}>
                  Demo: Team mein registered email se
                  login karne par assigned tasks dikhenge.
                </p>
              )}

            <div className="kanban">
              {columns.map((column, index) => {
                const columnTasks = filteredTasks.filter(
                  (task) => task.status === column
                );

                return (
                  <div
                    className="column"
                    key={column}
                  >
                    <div className="column-header">
                      <div>
                        <span
                          className={`status-dot dot-${index}`}
                        />

                        <strong>{column}</strong>
                      </div>

                      <span className="count">
                        {columnTasks.length}
                      </span>
                    </div>

                    {columnTasks.length === 0 && (
                      <p
                        style={{
                          fontSize: "13px",
                          opacity: 0.6,
                          padding: "10px",
                        }}
                      >
                        No tasks
                      </p>
                    )}

                    {columnTasks.map((task) => {
                      const member = getTaskMember(task);

                      return (
                        <article
                          className="task-card"
                          key={task.id}
                        >
                          <h3>{task.title}</h3>

                          <p>
                            {member
                              ? member.name
                              : "Unassigned"}
                          </p>

                          <p style={{ fontSize: "13px", marginTop: "8px" }}>
                            Status: {task.status}
                          </p>

                          {activePage === "Tasks" && canManageTasks && (
                            <div
                              style={{
                                display: "flex",
                                gap: "8px",
                                marginTop: "10px",
                              }}
                            >
                              <button
                                type="button"
                                style={smallButton}
                                onClick={() => openEditTask(task)}
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                style={{ ...smallButton, color: "#dc2626" }}
                                onClick={() => deleteTask(task.id)}
                              >
                                Delete
                              </button>
                            </div>
                          )}

                          <div
                            className="task-footer"
                            style={{ marginTop: "12px" }}
                          >
                            <span
                              className={`priority ${task.priority.toLowerCase()}`}
                            >
                              {task.priority}
                            </span>

                            <span className="task-avatar">
                              {member
                                ? getInitials(member.name)
                                : "—"}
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
        )}

        {activePage === "Projects" && (
          <Projects
            projects={projects}
            saveProjects={saveProjects}
            members={members}
            canEdit={role === "Admin"}
          />
        )}

        {activePage === "Team" && (
          <TeamMembers
            members={members}
            saveMembers={saveMembers}
            canEdit={role === "Admin"}
            token={token}
          />
        )}

        {activePage === "Reports" && (
          <section className="board-section">
            <div className="board-header">
              <div>
                <h2>Reports</h2>
                <p>Track task completion.</p>
              </div>
            </div>

            <section className="stats">
              {columns.map((status) => (
                <article
                  className="stat-card"
                  key={status}
                >
                  <p>{status}</p>

                  <h2>
                    {
                      visibleTasks.filter(
                        (task) =>
                          task.status === status
                      ).length
                    }
                  </h2>
                </article>
              ))}
            </section>

            <div
              style={{
                marginTop: "25px",
                padding: "20px",
                border: "1px solid #d1d5db",
                borderRadius: "12px",
              }}
            >
              <h3>Task Completion Rate</h3>

              <h1 style={{ margin: "15px 0" }}>
                {visibleTasks.length
                  ? Math.round(
                      (completedCount /
                        visibleTasks.length) *
                        100
                    )
                  : 0}
                %
              </h1>

              <div
                style={{
                  height: "12px",
                  background: "#e5e7eb",
                  borderRadius: "20px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${
                      visibleTasks.length
                        ? (completedCount /
                            visibleTasks.length) *
                          100
                        : 0
                    }%`,
                    background: "#16a34a",
                    borderRadius: "20px",
                  }}
                />
              </div>

              <p style={{ marginTop: "12px" }}>
                {completedCount} of{" "}
                {visibleTasks.length} tasks completed
              </p>
            </div>

            <h3 style={{ marginTop: "25px" }}>
              Tasks by Priority
            </h3>

            <section className="stats">
              {priorities.map((priority) => (
                <article
                  className="stat-card"
                  key={priority}
                >
                  <p>{priority} Priority</p>

                  <h2>
                    {
                      visibleTasks.filter(
                        (task) =>
                          task.priority === priority
                      ).length
                    }
                  </h2>
                </article>
              ))}
            </section>
          </section>
        )}

        <footer>
          WorkSphere © 2026 · Internship Prototype
        </footer>
      </main>
    </div>
  );
}

export default App;