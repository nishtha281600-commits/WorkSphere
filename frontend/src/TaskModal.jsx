import "./TaskModal.css";

const statuses = ["To Do", "In Progress", "Done"];
const priorities = ["Low", "Medium", "High"];

export default function TaskModal({
  isOpen,
  editingTask,
  taskTitle,
  setTaskTitle,
  taskStatus,
  setTaskStatus,
  taskPriority,
  setTaskPriority,
  assignedUser,
  setAssignedUser,
  selectedProject,
  setSelectedProject,
  members,
  projectTeam = [],
  projects,
  onSave,
  onClose,
}) {
  if (!isOpen) return null;

  return (
    <div className="ws-modal-overlay" onMouseDown={onClose}>
      <div
        className="ws-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ws-modal-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="ws-modal-header">
          <div>
            <span className="ws-modal-eyebrow">
              WORKSPHERE TASKS
            </span>
            <h2 id="ws-modal-title">
              {editingTask ? "✏️ Edit Task" : "✨ Create Task"}
            </h2>
            <p>Organize your work beautifully.</p>
          </div>

          <button
            type="button"
            className="ws-modal-close"
            onClick={onClose}
            aria-label="Close task form"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSave} className="ws-modal-form">
          <label>
            Task Name
            <input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Enter task name"
              required
            />
          </label>

          <div className="ws-modal-row">
            <label>
              Status
              <select
                value={taskStatus}
                onChange={(e) => setTaskStatus(e.target.value)}
              >
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>

            <label>
              Priority
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
              >
                {priorities.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Assigned Employee
            <select
              value={assignedUser}
              onChange={(e) => setAssignedUser(e.target.value)}
            >
              <option value="">Unassigned</option>
              {members
  .filter(
    (member) =>
      member.source === "database" &&
      projectTeam.some(
        (teamMember) =>
          String(teamMember.id) ===
          String(member.id).replace("db-", "")
      )
  )
  .map((member) => (
                  <option key={member.id} value={String(member.id)}>
                    {member.name}
                  </option>
                ))}
            </select>
          </label>

          <div className="ws-modal-actions">
            <button type="button" className="ws-modal-cancel" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="ws-modal-save">
              {editingTask ? "Save Changes" : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}