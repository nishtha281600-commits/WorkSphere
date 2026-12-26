import { useState } from "react";

const starterProjects = [
  {
    id: 1,
    name: "WorkSphere",
    description: "Project management workspace",
    manager: "Aman Kumar",
    startDate: "2026-12-01",
    deadline: "2027-01-15",
    status: "In Progress",
  },
];

const emptyProject = {
  name: "",
  description: "",
  manager: "",
  startDate: "",
  deadline: "",
  status: "Planned",
};

export function useProjects() {
  const [projects, setProjects] = useState(() => {
    try {
      const saved = localStorage.getItem("worksphere_projects");
      return saved ? JSON.parse(saved) : starterProjects;
    } catch {
      return starterProjects;
    }
  });

  function saveProjects(nextProjects) {
    setProjects(nextProjects);

    try {
      localStorage.setItem(
        "worksphere_projects",
        JSON.stringify(nextProjects)
      );
    } catch {
      // Data remains available during this session.
    }
  }

  return [projects, saveProjects];
}

export default function Projects({
  projects,
  saveProjects,
  members,
  canEdit,
}) {
  const [form, setForm] = useState({ ...emptyProject });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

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

  function submitProject(e) {
    e.preventDefault();

    if (form.deadline < form.startDate) {
      setError("Deadline cannot be before the start date.");
      return;
    }

    const project = {
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
    };

    if (editingId !== null) {
      saveProjects(
        projects.map((item) =>
          item.id === editingId
            ? { ...project, id: editingId }
            : item
        )
      );
    } else {
      saveProjects([
        ...projects,
        { ...project, id: Date.now() },
      ]);
    }

    resetForm();
  }

  function editProject(project) {
    setForm({ ...project });
    setEditingId(project.id);
    setShowForm(true);
    setError("");
  }

  function deleteProject(project) {
    if (window.confirm(`Delete ${project.name}?`)) {
      saveProjects(
        projects.filter((item) => item.id !== project.id)
      );
    }
  }

  return (
    <section className="board-section">
      <div className="board-header">
        <div>
          <h2>Projects</h2>
          <p>{projects.length} total projects</p>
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

      {showForm && canEdit && (
        <form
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

              {members.map((member) => (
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
      )}

      {projects.length === 0 && (
        <p style={{ padding: "20px" }}>
          No projects yet. Create your first project.
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(250px, 1fr))",
          gap: "16px",
          marginTop: "20px",
        }}
      >
        {projects.map((project) => (
          <article className="task-card" key={project.id}>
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
                  onClick={() => editProject(project)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  style={{ color: "#dc2626" }}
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