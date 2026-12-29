import { useState, useEffect } from "react";
import "./Projects.css";
const PROJECTS_API = "https://worksphere-backend-s1lm.onrender.com/api/projects";
const emptyProject = {
  name: "",
  description: "",
  manager: "",
  startDate: "",
  deadline: "",
  status: "Planned",
};

export function useProjects() {
  const [projects, setProjects] = useState([]);

  function saveProjects(nextProjects) {
    setProjects(nextProjects);
  }

  return [projects, saveProjects];
}

export default function Projects({
  projects,
  saveProjects,
  members,
  tasks = [],
  canEdit,
  canManageTasks,
  role,
  token,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onUpdateTaskStatus,
  onProjectTeamChange,
}) {
  const [form, setForm] = useState({ ...emptyProject });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectTab, setProjectTab] = useState("Overview");
  const [projectTeam, setProjectTeam] = useState([]);
const [teamLoading, setTeamLoading] = useState(false);
const [teamError, setTeamError] = useState("");
const [showAddMember, setShowAddMember] = useState(false);
const [newMemberId, setNewMemberId] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
const [statusFilter, setStatusFilter] = useState("All");
const filteredProjects = projects.filter((project) => {
  const matchesSearch =
    project.name.toLowerCase().includes(projectSearch.toLowerCase()) ||
    (project.description || "")
      .toLowerCase()
      .includes(projectSearch.toLowerCase());

  const matchesStatus =
    statusFilter === "All" || project.status === statusFilter;

  return matchesSearch && matchesStatus;
});

const activeProjects = projects.filter(
  (project) => project.status === "In Progress"
).length;

const completedProjects = projects.filter(
  (project) => project.status === "Completed"
).length;
const selectedProject = projects.find(
  (project) => String(project.id) === String(selectedProjectId)
);

const projectTasks = selectedProject
  ? tasks.filter(
      (task) =>
        String(task.projectId) === String(selectedProject.id)
    )
  : [];

const completedProjectTasks = projectTasks.filter(
  (task) => task.status === "Done"
).length;

const projectProgress = projectTasks.length
  ? Math.round(
      (completedProjectTasks / projectTasks.length) * 100
    )
  : 0;

const assignedMemberIds = new Set(
  projectTasks
    .filter((task) => task.memberId != null)
    .map((task) => String(task.memberId))
);

const projectMembers = members.filter(
  (member) =>
    member.source === "database" &&
    assignedMemberIds.has(
      String(member.id).replace("db-", "")
    )
);

useEffect(() => {
  if (!token) return;

  async function loadProjects() {
    setLoading(true);

    try {
      const response = await fetch(PROJECTS_API, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to load projects");
      }

      const data = await response.json();

      saveProjects(data);
      setError("");
    } catch (err) {
      setError("Unable to load projects from database.");
    } finally {
      setLoading(false);
    }
  }

  loadProjects();
}, [token]);
useEffect(() => {
  if (!selectedProjectId || !token) {
    setProjectTeam([]);
    return;
  }

  const controller = new AbortController();

  async function loadProjectTeam() {
    setTeamLoading(true);
    setTeamError("");

    try {
      const response = await fetch(
        `${PROJECTS_API}/${selectedProjectId}/members`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load team.");
      }

      if (!controller.signal.aborted) {
        setProjectTeam(data.members || []);
        onProjectTeamChange?.(data.members || []);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setTeamError(error.message);
      }
    } finally {
      if (!controller.signal.aborted) {
        setTeamLoading(false);
      }
    }
  }

  loadProjectTeam();

  return () => controller.abort();
}, [selectedProjectId, token, onProjectTeamChange]);

  const fieldStyle = {
    width: "100%",
    padding: "12px",
    border: "1px solid #dce2e8",
    borderRadius: "8px",
    marginTop: "6px",
    boxSizing: "border-box",
  };

  function resetForm() {
    setForm({ ...emptyProject });
    setEditingId(null);
    setShowForm(false);
    setError("");
  }

 async function submitProject(e) {
  e.preventDefault();

  if (form.deadline < form.startDate) {
    setError("Deadline cannot be before the start date.");
    return;
  }

  const selectedManager = members.find(
    (member) =>
      member.name === form.manager &&
      member.role === "Manager" &&
      member.source === "database"
  );

  if (!selectedManager) {
    setError("Please select an approved database Manager.");
    return;
  }

  const managerId = Number(
    String(selectedManager.id).replace("db-", "")
  );

  const projectData = {
    name: form.name.trim(),
    description: form.description.trim(),
    managerId,
    startDate: form.startDate,
    deadline: form.deadline,
    status: form.status,
  };

try {
  const isEditing = editingId !== null;

  const response = await fetch(
    isEditing ? `${PROJECTS_API}/${editingId}` : PROJECTS_API,
    {
      method: isEditing ? "PATCH" : "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(projectData),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to save project");
  }

  const existingProject = isEditing
  ? projects.find((project) => project.id === editingId)
  : null;

const savedProject = {
  ...projectData,
  id: isEditing ? editingId : data.project.id,
  manager: selectedManager.name,
  totalTasks: existingProject?.totalTasks ?? 0,
  completedTasks: existingProject?.completedTasks ?? 0,
};

  if (isEditing) {
    saveProjects(
      projects.map((project) =>
        project.id === editingId ? savedProject : project
      )
    );
  } else {
    saveProjects([...projects, savedProject]);
  }

  resetForm();
} catch (err) {
  setError(err.message);
}
}

  function editProject(project) {
    setForm({ ...project });
    setEditingId(project.id);
    setShowForm(true);
    setError("");
  }

  async function deleteProject(project) {
  const confirmed = window.confirm(
    `Are you sure you want to delete "${project.name}"?`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(
      `${PROJECTS_API}/${project.id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to delete project");
    }

    saveProjects(
      projects.filter((item) => item.id !== project.id)
    );
  } catch (err) {
    setError(err.message);
  }
}
async function addProjectMember(e) {
  e.preventDefault();

  if (!selectedProjectId || !newMemberId) {
    setTeamError("Please select a member.");
    return;
  }

  try {
    setTeamError("");

    const response = await fetch(
      `${PROJECTS_API}/${selectedProjectId}/members`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: Number(newMemberId),
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to add member.");
    }

    const selectedMember = members.find(
      (member) =>
        String(member.id) === `db-${newMemberId}`
    );

    if (selectedMember) {
      setProjectTeam((previous) => [
        ...previous,
        {
          id: Number(newMemberId),
          name: selectedMember.name,
          email: selectedMember.email,
          role: selectedMember.role,
          department: selectedMember.department,
        },
      ]);
    }

    setNewMemberId("");
    setShowAddMember(false);
  } catch (error) {
    setTeamError(error.message);
  }
}
async function removeProjectMember(member) {
  const confirmed = window.confirm(
    `Remove ${member.name} from this project?`
  );

  if (!confirmed) return;

  try {
    setTeamError("");

    const response = await fetch(
      `${PROJECTS_API}/${selectedProjectId}/members/${member.id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to remove member.");
    }

    setProjectTeam((previous) =>
      previous.filter((item) => item.id !== member.id)
    );
  } catch (error) {
    setTeamError(error.message);
  }
}
// Show dedicated project workspace when a project is selected
if (selectedProject) {
  return (
    <section className="board-section">
     <div className="ws-project-detail-header">
  <button
    type="button"
    className="ws-back-button"
    onClick={() => setSelectedProjectId(null)}
  >
    ← Back to Projects
  </button>

  <div className="ws-project-detail-title">
    <div>
      <span className="ws-projects-eyebrow">
        PROJECT DETAILS
      </span>

      <h2>{selectedProject.name}</h2>
      <p>{selectedProject.description}</p>
    </div>

    <span className="ws-detail-status">
      {selectedProject.status}
    </span>
  </div>
</div>
      <div className="project-tabs">
        {["Overview", "Tasks", "Team", "Activity"].map((tab) => (
          <button
            key={tab}
            type="button"
            className={projectTab === tab ? "active" : ""}
            onClick={() => setProjectTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {projectTab === "Overview" && (
  <div className="ws-project-overview">

    <div className="ws-overview-stats">
      <article className="ws-overview-stat">
        <span className="ws-overview-icon">📋</span>
        <div>
          <p>Total Tasks</p>
          <h2>{projectTasks.length}</h2>
        </div>
      </article>

      <article className="ws-overview-stat">
        <span className="ws-overview-icon">✅</span>
        <div>
          <p>Completed Tasks</p>
          <h2>{completedProjectTasks}</h2>
        </div>
      </article>

      <article className="ws-overview-stat">
        <span className="ws-overview-icon">📊</span>
        <div>
          <p>Project Progress</p>
          <h2>{projectProgress}%</h2>
        </div>
      </article>
    </div>

    <div className="ws-project-info">
      <div className="ws-project-info-header">
        <h3>🌿 Project Information</h3>
        <span className="ws-detail-status">
          {selectedProject.status}
        </span>
      </div>

      <div className="ws-project-info-grid">
        <div className="ws-info-item">
          <span>👤 Project Manager</span>
          <strong>{selectedProject.manager || "Not assigned"}</strong>
        </div>

        <div className="ws-info-item">
          <span>📅 Start Date</span>
          <strong>{selectedProject.startDate || "Not set"}</strong>
        </div>

        <div className="ws-info-item">
          <span>⏰ Deadline</span>
          <strong>{selectedProject.deadline || "Not set"}</strong>
        </div>

        <div className="ws-info-item">
          <span>📌 Total Team Members</span>
          <strong>{projectMembers.length}</strong>
        </div>
      </div>
    </div>

  </div>
)}

      {projectTab === "Tasks" && (
  <section className="ws-project-tasks">
    <div className="ws-project-tasks-header">
  <div>
    <h3>📋 Project Tasks</h3>
    <p>{projectTasks.length} tasks in this project</p>
  </div>

  {canManageTasks && (
    <button
      type="button"
      className="primary-button"
      onClick={() => onAddTask(selectedProject.id)}

    >
      + Add Task
    </button>
  )}
</div>

    <div className="ws-project-kanban">
      {["To Do", "In Progress", "Done"].map((status, index) => {
        const columnTasks = projectTasks.filter(
          (task) => task.status === status
        );

        return (
          <div
            className={`ws-project-column ws-project-column-${index}`}
            key={status}
          >
            <div className="ws-project-column-header">
              <strong>{status}</strong>
              <span>{columnTasks.length}</span>
            </div>

            {columnTasks.length === 0 && (
              <p className="ws-project-empty">
                ✨ No tasks here
              </p>
            )}

            {columnTasks.map((task) => {
               const assignedMember = members.find(
    (member) =>
      member.source === "database" &&
      String(member.id) === `db-${task.memberId}`
  );

  return (
              <article
                className="ws-project-task-card"
                key={task.id}
              >
                <h4>{task.title}</h4>
                <div className="ws-task-assignee">
  <span className="ws-task-assignee-avatar">
    {assignedMember
      ? assignedMember.name
          .split(" ")
          .map((word) => word[0])
          .slice(0, 2)
          .join("")
          .toUpperCase()
      : "?"}
  </span>

  <span>
    {assignedMember?.name || "Unassigned"}
  </span>
</div>

                <div className="ws-project-task-footer">

                  <span
                    className={`ws-project-priority ws-priority-${(
                      task.priority || "medium"
                    ).toLowerCase()}`}
                  >
                    {task.priority || "Medium"}
                  </span>

                  <span className="ws-project-task-status">
                    {task.status}
                  </span>
                </div>
                {role === "Employee" && (
  <select
    value={task.status}
    onChange={(e) =>
      onUpdateTaskStatus(task.id, e.target.value)
    }
    className="ws-project-status-select"
    aria-label={`Update status for ${task.title}`}
  >
    <option value="To Do">To Do</option>
    <option value="In Progress">In Progress</option>
    <option value="Done">Done</option>
  </select>
)}
                {canManageTasks && (
  <div className="ws-project-task-actions">
    <button
  type="button"
  className="ws-project-edit-btn"
  onClick={() => editProject(project)}
>
  Edit
</button>

   <button
  type="button"
  className="ws-project-delete-btn"
  onClick={() => deleteProject(project)}
>
  Delete
</button>
  </div>
)}
              </article>
              );
      })}
          </div>
        );
      })}
    </div>
  </section>
)}

      {projectTab === "Team" && (
  <section className="ws-project-team">
    <div className="ws-project-team-header">
      <div>
  <h3>👥 Project Team</h3>
  <p>Meet the people working on this project.</p>
</div>

<div className="ws-team-header-actions">
  <span className="ws-team-count">
  {projectTeam.length}{" "}
  {projectTeam.length === 1 ? "Member" : "Members"}
</span>

  {(role === "Admin" || role === "Manager") && (
    <button
      type="button"
      className="primary-button"
      onClick={() => {
        setTeamError("");
        setShowAddMember(true);
      }}
    >
      + Add Member
    </button>
  )}
</div>
    </div>
  {teamLoading && (
  <p className="ws-team-message">Loading project members...</p>
)}

{teamError && (
  <p className="ws-team-error" role="alert">
    {teamError}
  </p>
)}
{showAddMember && (
  <form className="ws-add-member-form" onSubmit={addProjectMember}>
    <h4>✨ Add Member to Project</h4>

    <select
      value={newMemberId}
      onChange={(e) => setNewMemberId(e.target.value)}
      required
    >
      <option value="">Select approved member</option>

      {members
  .filter(
    (member) =>
      member.source === "database" &&
      (role === "Admin" || member.role === "Employee") &&
      !projectTeam.some(
        (item) =>
          String(item.id) ===
          String(member.id).replace("db-", "")
      )
  )
  .map((member) => (
    <option
      key={member.id}
      value={String(member.id).replace("db-", "")}
    >
      {member.name} ({member.role})
    </option>
  ))}
    </select>

    <button className="primary-button" type="submit">
      Add Member
    </button>

    <button
      type="button"
      onClick={() => {
        setShowAddMember(false);
        setNewMemberId("");
        setTeamError("");
      }}
    >
      Cancel
    </button>
  </form>
)}
     {projectTeam.length === 0 ? (
      <div className="ws-team-empty">
        <span>🌿</span>
        <h4>No team members yet</h4>
        <p>Members assigned to project tasks will appear here.</p>
      </div>
    ) : (
      <div className="ws-team-grid">
        {projectTeam.map((member) => {
          const initials = member.name
            .split(" ")
            .map((word) => word[0])
            .slice(0, 2)
            .join("")
            .toUpperCase();

          const memberTaskCount = projectTasks.filter(
  (task) =>
    String(task.memberId) === String(member.id)
).length;

          return (
            <article className="ws-team-member-card" key={member.id}>
              <div className="ws-team-avatar">{initials}</div>

              <h4>{member.name}</h4>

              <span className="ws-team-role">
                {member.role}
              </span>

              <p className="ws-team-department">
                🏢 {member.department || "Not assigned"}
              </p>

              <div className="ws-team-task-count">
                <span>📋 Assigned Tasks</span>
                <strong>{memberTaskCount}</strong>
              </div>
             {(role === "Admin" ||
  (role === "Manager" && member.role === "Employee")) && (
  <button
    type="button"
    className="ws-remove-member"
    onClick={() => removeProjectMember(member)}
  >
    🗑️ Remove Member
  </button>
)}
      </article>
          );
        })}
      </div>
    )}
  </section>
)}

      {projectTab === "Activity" && (
  <section className="ws-project-activity">
    <div className="ws-activity-header">
      <div>
        <h3>⚡ Project Activity</h3>
        <p>Stay updated with your project's journey.</p>
      </div>

      <span className="ws-activity-badge">
        Activity Timeline
      </span>
    </div>

    <div className="ws-activity-empty">
      <div className="ws-activity-illustration" aria-hidden="true">
        📋
        <span>✨</span>
      </div>

      <h4>Your project story starts here 🌿</h4>

      <p>
        Task updates, team activity and project milestones
        will appear here once activity tracking is enabled.
      </p>

      <span className="ws-activity-coming-soon">
        ✨ Coming Soon
      </span>
    </div>
  </section>
)}
    </section>
  );
}
  return (
    <section className="board-section">
      {loading && <p>Loading projects...</p>}
<div className="ws-projects-hero">
  <div>
    <span className="ws-projects-eyebrow">
      PROJECT WORKSPACE
    </span>

    <h2>✨ Your Projects</h2>

    <p>
      Organize, collaborate and bring your ideas to life.
    </p>
  </div>

  {canEdit && !showForm && (
    <button
      className="primary-button"
      type="button"
      onClick={() => {
        resetForm();
        setShowForm(true);
      }}
    >
      + Create Project
    </button>
  )}
</div>
<div className="ws-project-stats">
  <article>
    <span>📁</span>
    <div>
      <p>Total Projects</p>
      <h3>{projects.length}</h3>
    </div>
  </article>

  <article>
    <span>🚀</span>
    <div>
      <p>In Progress</p>
      <h3>{activeProjects}</h3>
    </div>
  </article>

  <article>
    <span>✅</span>
    <div>
      <p>Completed</p>
      <h3>{completedProjects}</h3>
    </div>
  </article>
</div>
<div className="ws-project-toolbar">
  <input
    type="search"
    placeholder="🔍 Search projects..."
    value={projectSearch}
    onChange={(e) => setProjectSearch(e.target.value)}
  />

  <select
    value={statusFilter}
    onChange={(e) => setStatusFilter(e.target.value)}
  >
    <option value="All">All Statuses</option>
    <option value="Planned">Planned</option>
    <option value="In Progress">In Progress</option>
    <option value="Completed">Completed</option>
  </select>
</div>

      {showForm && canEdit && (
  <div
    className="ws-project-modal-overlay"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget) {
        resetForm();
      }
    }}
  >
    <div
      className="ws-project-modal"
      role="dialog"
      aria-modal="true"
      aria-label={
        editingId !== null
          ? "Edit Project"
          : "Create Project"
      }
    >
      <button
        type="button"
        className="ws-project-modal-close"
        onClick={resetForm}
        aria-label="Close project form"
      >
        ✕
      </button>

      <form
        className="ws-project-modal-form"
        onSubmit={submitProject}

          style={{
            display: "grid",
            gap: "14px",
            maxWidth: "550px",
            margin: "24px 0",
          }}
        >
          <h3>
            {editingId !== null
              ? "Edit Project"
              : "Create New Project"}
          </h3>

          <label>
            Project Name
            <input
              style={fieldStyle}
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              placeholder="Enter project name"
              required
            />
          </label>

          <label>
            Description
            <textarea
              style={fieldStyle}
              rows="3"
              value={form.description}
              onChange={(e) =>
                setForm({
                  ...form,
                  description: e.target.value,
                })
              }
              placeholder="What is this project about?"
              required
            />
          </label>

          <label>
            Project Manager
            <select
              style={fieldStyle}
              value={form.manager}
              onChange={(e) =>
                setForm({ ...form, manager: e.target.value })
              }
              required
            >
              <option value="">Select a manager</option>

              {members
  .filter(
    (member) =>
      member.role === "Manager" &&
      member.source === "database"
  )
  .map((member) => (
                <option key={member.id} value={member.name}>
                  {member.name} ({member.role})
                </option>
              ))}
            </select>
          </label>

          <label>
            Start Date
            <input
              style={fieldStyle}
              type="date"
              value={form.startDate}
              onChange={(e) =>
                setForm({ ...form, startDate: e.target.value })
              }
              required
            />
          </label>

          <label>
            Deadline
            <input
              style={fieldStyle}
              type="date"
              value={form.deadline}
              onChange={(e) =>
                setForm({ ...form, deadline: e.target.value })
              }
              required
            />
          </label>

          <label>
            Status
            <select
              style={fieldStyle}
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value })
              }
            >
              <option>Planned</option>
              <option>In Progress</option>
              <option>Completed</option>
            </select>
          </label>

          {error && (
            <p style={{ color: "red" }}>{error}</p>
          )}

          <div style={{ display: "flex", gap: "12px" }}>
            <button className="primary-button" type="submit">
              {editingId !== null
                ? "Save Changes"
                : "Create Project"}
            </button>

            <button type="button" onClick={resetForm}>
              Cancel
            </button>
          </div>
       </form>
    </div>
  </div>
      )}

      {projects.length === 0 && (
        <p style={{ padding: "20px" }}>
          No projects yet. Create your first project.
        </p>
      )}

      <div className="ws-project-grid">
        {filteredProjects.map((project) => (
<article
  className="ws-project-card"
  key={project.id}
>
            <h3>{project.name}</h3>

            <p>{project.description}</p>

            <p>
              <strong>Manager:</strong> {project.manager}
            </p>

            <p>
              <strong>Start:</strong> {project.startDate}
            </p>

            <p>
              <strong>Deadline:</strong> {project.deadline}
            </p>

            <span className="priority medium">
              {project.status}
            </span>
            <div style={{ marginTop: "15px" }}>
  <p>
    Progress:{" "}
    {project.totalTasks
      ? Math.round(
          (project.completedTasks / project.totalTasks) * 100
        )
      : 0}
    %
  </p>

  <div
    style={{
      height: "10px",
      background: "#e5e7eb",
      borderRadius: "20px",
      overflow: "hidden",
      marginTop: "8px",
    }}
  >
    <div
      style={{
        height: "100%",
        width: `${
          project.totalTasks
            ? (project.completedTasks / project.totalTasks) * 100
            : 0
        }%`,
        background: "#16a34a",
        borderRadius: "20px",
      }}
    />
  </div>

  <small>
    {project.completedTasks || 0} / {project.totalTasks || 0} tasks completed
  </small>
</div>
             <button
  type="button"
  className="primary-button"
  style={{ marginTop: "15px" }}
onClick={() => {
  setSelectedProjectId(project.id);
  setProjectTab("Overview");
}}>
  View Details →
</button>
            {canEdit && (
              <div
                style={{
                  display: "flex",
                  gap: "15px",
                  marginTop: "18px",
                }}
              >
               <button
  type="button"
  className="ws-project-edit-btn"
  onClick={() => editProject(project)}
>
   Edit
</button>

                <button
  type="button"
  className="ws-project-delete-btn"
  onClick={() => deleteProject(project)}
>
  Delete
</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}