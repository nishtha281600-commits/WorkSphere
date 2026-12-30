import { useState, useEffect } from "react";
import "./index.css";
import TeamMembers, { useMembers } from "./TeamMembers";
import Projects, { useProjects } from "./Projects";
import Login from "./Login.jsx";
import Settings from "./Settings.jsx";
import Dashboard from "./Dashboard.jsx";
import TaskModal from "./TaskModal.jsx";
import "./Tasks.css";
import Reports from "./Reports.jsx";
import ResetPassword from "./ResetPassword.jsx";
const API_URL = "https://worksphere-backend-s1lm.onrender.com/api/tasks";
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
      "Settings"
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
      "Settings"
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
    navigation: [
        "Dashboard",
        "Projects",
        "Tasks",
        "Settings",
],
    stats: [
      ["My projects", 0, "▣", "blue"],
      ["Pending tasks", 0, "◷", "orange"],
      ["Completed tasks", 0, "✓", "green-bg"],
    ],
    board: "My tasks",

  },
};

const icons = {
  Dashboard: "📊",
  Projects: "📁",
  Team: "👥",
  Tasks: "📋",
  Reports: "📈",
  Settings: "⚙️",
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
  const [modalProjectTeam, setModalProjectTeam] = useState([]);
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
    const [showTaskModal, setShowTaskModal] = useState(false);


  const [editingTask, setEditingTask] =
    useState(null);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] =
    useState("Medium");
  const [taskStatus, setTaskStatus] = useState("To Do");
  const [assignedUser, setAssignedUser] =
    useState("");
    const [selectedProject, setSelectedProject] = useState("");

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] =
    useState("All");
    const [projectFilter, setProjectFilter] = useState("All");

  const [message, setMessage] = useState("");

 // Verify saved login session
useEffect(() => {
  const controller = new AbortController();

  async function verifySession() {
    if (!session?.token) {
      setAuthChecking(false);
      return;
    }

    try {
      const response = await fetch(
        "https://worksphere-backend-s1lm.onrender.com/api/auth/me",
        {
          headers: {
            Authorization: `Bearer ${session.token}`,
          },
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error("Session expired");
      }

      const data = await response.json();

      if (controller.signal.aborted) return;

      const nextSession = {
        token: session.token,
        user: data.user,
      };

      setSession(nextSession);
      setToken(session.token);
      setEmail(data.user.email);
      setRole(data.user.role);
      setLoggedIn(true);

    } catch {
      if (controller.signal.aborted) return;

      sessionStorage.removeItem("worksphere_session");
      setSession(null);
      setToken("");
      setLoggedIn(false);

    } finally {
      if (!controller.signal.aborted) {
        setAuthChecking(false);
      }
    }
  }

  verifySession();

  return () => controller.abort();
}, []);


// Fetch tasks from backend
useEffect(() => {
  if (!token || !loggedIn) {
    setTasks([]);
    setLoadingTasks(false);
    return;
  }

  const controller = new AbortController();

  async function fetchTasks() {
    setLoadingTasks(true);
    setApiError("");

    try {
      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Unable to load tasks (${response.status})`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Invalid task response");
      }

      if (controller.signal.aborted) return;

      const formattedTasks = data.map((task) => ({
        ...task,
        priority: task.priority || "Medium",
        user: task.user || "",
        memberId: task.memberId ?? null,
      }));

      setTasks(formattedTasks);
      setApiError("");

    } catch (error) {
      if (controller.signal.aborted) return;

      setApiError(error.message || "Unable to load tasks.");

    } finally {
      if (!controller.signal.aborted) {
        setLoadingTasks(false);
      }
    }
  }

  fetchTasks();

  return () => controller.abort();
}, [token, loggedIn]);
// Load approved team members after login
useEffect(() => {
  if (!token || !loggedIn) return;

  const controller = new AbortController();

  async function loadMembers() {
    try {
      const response = await fetch(
        "https://worksphere-backend-s1lm.onrender.com/api/team/members",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error("Unable to load team members");
      }

      const data = await response.json();

      if (controller.signal.aborted) return;

      const databaseMembers = (data.users || []).map((user) => ({
        id: `db-${user.id}`,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department || "Not assigned",
        source: "database",
      }));

      saveMembers(databaseMembers);

    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("Team loading error:", error.message);
    }
  }

  loadMembers();

  return () => controller.abort();
}, [token, loggedIn]);

// Load projects automatically after login
useEffect(() => {
  if (!token || !loggedIn) return;

  const controller = new AbortController();

  async function loadProjects() {
    try {
      const response = await fetch(
        "https://worksphere-backend-s1lm.onrender.com/api/projects",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error("Unable to load projects");
      }

      const data = await response.json();

      if (controller.signal.aborted) return;

      saveProjects(data);

    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("Projects loading error:", error.message);
    }
  }

  loadProjects();

  return () => controller.abort();
}, [token, loggedIn]);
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
   function handleProfileUpdated(updatedUser) {
  const nextSession = {
    ...session,
    user: updatedUser,
  };

  setSession(nextSession);

  try {
    sessionStorage.setItem(
      "worksphere_session",
      JSON.stringify(nextSession)
    );
  } catch {
    // Continue without session persistence.
  }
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
  setEmail("");
  setRole("Employee");
  setPassword("");

  // Clear user-specific data
  setTasks([]);
  saveProjects([]);
  saveMembers([]);

  // Reset filters and messages
  setSearch("");
  setPriorityFilter("All");
  setProjectFilter("All");
  setApiError("");
  setMessage("");
  setLoadingTasks(false);

  // Reset navigation and task form
  setActivePage("Dashboard");
  resetTaskForm();
}

  function resetTaskForm() {
    setTaskTitle("");
    setTaskPriority("Medium");
    setTaskStatus("To Do");
    setAssignedUser("");
    setSelectedProject("");
    setEditingTask(null);
    setShowTaskForm(false);
  }

  function openAddTask() {
  setEditingTask(null);
  setTaskTitle("");
  setTaskPriority("Medium");
  setTaskStatus("To Do");
  setAssignedUser("");
  setSelectedProject("");

  setShowTaskForm(false);
  setShowTaskModal(true);
  setMessage("");
}
 function openProjectTaskForm(projectId) {
  openAddTask();
  setSelectedProject(String(projectId));
  setShowTaskForm(false);
  setShowTaskModal(true);
}

function openProjectTaskEditor(task) {
  openEditTask(task);
  setShowTaskForm(false);
  setShowTaskModal(true);
}
function closeTaskModal() {
  setShowTaskModal(false);
  resetTaskForm();
}


 function openEditTask(task) {
  setEditingTask(task);
  setTaskTitle(task.title);
  setTaskPriority(task.priority);
  setTaskStatus(task.status);
  setAssignedUser(getAssignmentValue(task));

  setSelectedProject(
    task.projectId != null
      ? String(task.projectId)
      : ""
  );

  setShowTaskForm(false);
  setShowTaskModal(true);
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
  const databaseMemberId =
  selectedMember?.source === "database"
    ? Number(String(selectedMember.id).replace("db-", ""))
    : null;

if (editingTask) {
  try {
    const response = await fetch(`${API_URL}/${editingTask.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
     body: JSON.stringify({
  title: taskTitle.trim(),
  status: taskStatus,
  priority: taskPriority,
  memberId: databaseMemberId,
  projectId: selectedProject ? Number(selectedProject) : null,
}),
    });

    if (!response.ok) {
      throw new Error("Failed to update task");
    }

    setTasks((previous) =>
      previous.map((task) =>
        task.id === editingTask.id
          ? {
              ...task,
              title: taskTitle.trim(),
              status: taskStatus,
              priority: taskPriority,
              memberId: databaseMemberId,
              projectId: selectedProject ? Number(selectedProject) : null,
            }
          : task
      )
    );

    setMessage("Task updated successfully!");
    resetTaskForm();
    setShowTaskModal(false);
  } catch (error) {
    setMessage("Unable to update task.");
  }

  return;
}

  try {
    const response = await fetch(API_URL, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    title: taskTitle.trim(),
    status: taskStatus,
    priority: taskPriority,
    memberId: databaseMemberId,
    projectId: selectedProject ? Number(selectedProject) : null,
  }),
});

    if (!response.ok) {
      throw new Error("Failed to create task");
    }

    const data = await response.json();

    const newTask = {
  ...data.task,
  priority: taskPriority,
  memberId: databaseMemberId,
  user,
};

    setTasks((previous) => [
      ...previous,
      newTask,
    ]);

    setMessage("Task added successfully!");
    setApiError("");
    resetTaskForm();
    setShowTaskModal(false);

  } catch (error) {
    setMessage("Unable to create task. Check backend connection.");
  }
}

  async function deleteTask(id) {
  if (!["Admin", "Manager"].includes(role)) return;

  const confirmed = window.confirm(
    "Are you sure you want to delete this task?"
  );

  if (!confirmed) return;

  try {
    const response = await fetch(`${API_URL}/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to delete task");
    }

    setTasks((previous) =>
      previous.filter((task) => task.id !== id)
    );

    if (editingTask?.id === id) {
      resetTaskForm();
    }

    setMessage("Task deleted successfully!");
  } catch (error) {
    setMessage("Unable to delete task. Please try again.");
  }
}
  async function updateEmployeeTaskStatus(taskId, newStatus) {
  if (role !== "Employee") return;

  try {
    const response = await fetch(`${API_URL}/${taskId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status: newStatus,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to update task status");
    }

    setTasks((previous) =>
      previous.map((task) =>
        task.id === taskId
          ? { ...task, status: newStatus }
          : task
      )
    );

    setMessage("Task status updated successfully!");
  } catch (error) {
    setMessage(error.message);
  }
}
  function getTaskMember(task) {
  if (task.memberId != null) {
    const member = members.find(
      (item) =>
        item.source === "database" &&
        String(item.id) === `db-${task.memberId}`
    );

    return member || null;
  }

  // Compatibility with older demo tasks
  if (task.user) {
    return members.find(
      (item) => getInitials(item.name) === task.user
    ) || null;
  }

  return null;
}

  function getAssignmentValue(task) {
  const member = getTaskMember(task);
  return member ? String(member.id) : "";
}
if (window.location.pathname === "/reset-password") {
  return <ResetPassword />;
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

  const visibleTasks = tasks;

  const filteredTasks = visibleTasks.filter((task) => {
    const matchesSearch = task.title
  .toLowerCase()
  .includes(search.toLowerCase());

const matchesPriority =
  priorityFilter === "All" ||
  task.priority === priorityFilter;

const matchesProject =
  projectFilter === "All" ||
  String(task.projectId) === projectFilter;

return matchesSearch && matchesPriority && matchesProject;
  });

  const completedCount = visibleTasks.filter(
    (task) => task.status === "Done"
  ).length;

  const pendingCount = visibleTasks.filter(
    (task) => task.status !== "Done"
  ).length;

  const openCount = pendingCount;

 function getStatValue(label, defaultValue) {
  const approvedMembers = members.filter(
    (member) => member.source === "database"
  );

  if (label === "Active projects") {
    return projects.filter(
      (project) => project.status === "In Progress"
    ).length;
  }

  if (label === "Total members") {
    return approvedMembers.length;
  }

  if (label === "Team members") {
    const managerProjectIds = new Set(
      projects.map((project) => String(project.id))
    );

    const assignedMemberIds = new Set(
      tasks
        .filter(
          (task) =>
            task.projectId != null &&
            managerProjectIds.has(String(task.projectId)) &&
            task.memberId != null
        )
        .map((task) => String(task.memberId))
    );

    return assignedMemberIds.size;
  }

  if (label === "Completed tasks") {
    return completedCount;
  }

  if (label === "Pending tasks" || label === "Open tasks") {
    return pendingCount;
  }

  if (label === "Managed projects") {
    return projects.length;
  }

  if (label === "My projects") {
    return projects.length;
  }

  return defaultValue;
}

  return (
    <div className="dashboard-layout">
      <TaskModal
  isOpen={showTaskModal}
  editingTask={editingTask}
  taskTitle={taskTitle}
  setTaskTitle={setTaskTitle}
  taskStatus={taskStatus}
  setTaskStatus={setTaskStatus}
  taskPriority={taskPriority}
  setTaskPriority={setTaskPriority}
  assignedUser={assignedUser}
  setAssignedUser={setAssignedUser}
  selectedProject={selectedProject}
  setSelectedProject={setSelectedProject}
  members={members}
  projects={projects}
  onSave={handleSaveTask}
  onClose={closeTaskModal}
  projectTeam={modalProjectTeam}
/>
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
  console.log("Sidebar clicked:", name);

  setActivePage(name);
  setSearch("");
  setPriorityFilter("All");
  setProjectFilter("All");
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
        
{activePage !== "Dashboard" &&
  activePage !== "Tasks" &&
  activePage !== "Reports" &&
  activePage !== "Settings" && 
  activePage !== "Projects" &&
  activePage !== "Team" && (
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
)}

        {activePage === "Dashboard" && (
  <Dashboard
    role={role}
    user={session?.user}
    tasks={visibleTasks}
    projects={projects}
    members={members}
    onNavigate={(page) => {
      setActivePage(page);
      setMessage("");
    }}
  />
)}

        {
          activePage === "Tasks" && (
          <section className="board-section tasks-page">
            <div className="board-header tasks-hero">
  <div className="tasks-hero-content">
    <span className="tasks-eyebrow">
      TASK WORKSPACE
    </span>

    <h2>✨ Manage Your Tasks</h2>

    <p>
      Organize, prioritize and track your team's work.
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
                  <select
  value={projectFilter}
  onChange={(e) => setProjectFilter(e.target.value)}
  style={inputStyle}
>
  <option value="All">All Projects</option>

  {projects.map((project) => (
    <option key={project.id} value={String(project.id)}>
      {project.name}
    </option>
  ))}
</select>
                </div>

                <div className="task-stats-grid">

  <div className="task-stat-card">
    <div className="task-stat-icon total-icon">📋</div>
    <div>
      <p>Total Tasks</p>
      <h3>{visibleTasks.length}</h3>
    </div>
  </div>

  <div className="task-stat-card">
    <div className="task-stat-icon todo-icon">📝</div>
    <div>
      <p>To Do</p>
      <h3>
        {visibleTasks.filter(
          (task) => task.status === "To Do"
        ).length}
      </h3>
    </div>
  </div>

  <div className="task-stat-card">
    <div className="task-stat-icon progress-icon">⏳</div>
    <div>
      <p>In Progress</p>
      <h3>
        {visibleTasks.filter(
          (task) => task.status === "In Progress"
        ).length}
      </h3>
    </div>
  </div>

  <div className="task-stat-card">
    <div className="task-stat-icon done-icon">✅</div>
    <div>
      <p>Completed</p>
      <h3>{completedCount}</h3>
    </div>
  </div>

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

            {role === "Employee" &&
              !currentMember && (
                <p style={{ marginBottom: "15px" }}>
                  Demo: Team mein registered email se
                  login karne par assigned tasks dikhenge.
                </p>
              )}

<div className="tasks-table-wrapper">
  <table className="tasks-table">
    <thead>
      <tr>
        <th>Task Name</th>
        <th>Assigned To</th>
        <th>Project</th>
        <th>Priority</th>
        <th>Status</th>
        <th>Actions</th>
      </tr>
    </thead>

    <tbody>
      {filteredTasks.map((task) => {
        const member = getTaskMember(task);

        const project = projects.find(
          (item) =>
            String(item.id) === String(task.projectId)
        );

        return (
          <tr key={task.id}>
            <td>
  <div className="task-name-cell">
    <span className="task-name-avatar">
      {task.title?.trim().charAt(0).toUpperCase() || "T"}
    </span>

    <strong>{task.title}</strong>
  </div>
</td>

            <td>
              {member?.name || "Unassigned"}
            </td>

            <td>
              {project?.name || "No Project"}
            </td>

            <td>
              <span
                className={`task-table-priority ${
                  (task.priority || "Medium").toLowerCase()
                }`}
              >
                {task.priority || "Medium"}
              </span>
            </td>

            <td>
              {role === "Employee" ? (
                <select
                  className="task-table-status-select"
                  value={task.status}
                  onChange={(e) =>
                    updateEmployeeTaskStatus(
                      task.id,
                      e.target.value
                    )
                  }
                >
                  {columns.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              ) : (
                <span
                  className={`task-table-status ${
                    task.status === "Done"
                      ? "done"
                      : task.status === "In Progress"
                      ? "progress"
                      : "todo"
                  }`}
                >
                  {task.status}
                </span>
              )}
            </td>

            <td>
              {canManageTasks ? (
                <div className="task-table-actions">
                  <button
                    type="button"
                    className="task-table-edit"
                    onClick={() => openEditTask(task)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="task-table-delete"
                    onClick={() => deleteTask(task.id)}
                  >
                    Delete
                  </button>
                </div>
              ) : (
                <span className="task-table-view-only">
                  Update status
                </span>
              )}
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>

  {filteredTasks.length === 0 && (
    <div className="tasks-table-empty">
      ✨ No tasks found.
    </div>
  )}
</div>
          </section>
        )}

        {activePage === "Projects" && (
  <Projects
    projects={projects}
    saveProjects={saveProjects}
    members={members}
    tasks={tasks}
    canEdit={role === "Admin"}
    canManageTasks={canManageTasks}
    role={role}
    token={token}
    onAddTask={openProjectTaskForm}
    onEditTask={openProjectTaskEditor}
    onDeleteTask={deleteTask}
    onUpdateTaskStatus={updateEmployeeTaskStatus}
    onProjectTeamChange={setModalProjectTeam}
  />
)}


        {activePage === "Team" && (
  <TeamMembers
    members={members}
    saveMembers={saveMembers}
    canEdit={role === "Admin"}
    role={role}
    token={token}
    projects={projects}
  />
)}

         {activePage === "Settings" && (
  <Settings
    user={session?.user}
  token={token}
  onProfileUpdated={handleProfileUpdated}
  onLogout={logout}
  
  />
)}
        {activePage === "Reports" && (
  <Reports
    tasks={visibleTasks}
    projects={projects}
    role={role}
    loading={loadingTasks}
    error={apiError}
  />
)}

        <footer>
          WorkSphere © 2026 · Internship Prototype
        </footer>
      </main>
    </div>
  );
}

export default App;