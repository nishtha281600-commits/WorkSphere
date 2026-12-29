
import { useEffect, useState } from "react";
import "./TeamMembers.css";


const starterMembers = [
  {
    id: 1,
    name: "Aman Kumar",
    email: "aman@worksphere.com",
    role: "Employee",
    department: "Design",
  },
  {
    id: 2,
    name: "Riya Sharma",
    email: "riya@worksphere.com",
    role: "Employee",
    department: "Documentation",
  },
  {
    id: 3,
    name: "Sam Patel",
    email: "sam@worksphere.com",
    role: "Employee",
    department: "Development",
  },
];

const emptyForm = {
  name: "",
  email: "",
  role: "Employee",
  department: "",
};

const ADMIN_URL = "https://worksphere-backend-s1lm.onrender.com/api/admin/users";
const MANAGER_URL = "https://worksphere-backend-s1lm.onrender.com/api/manager/requests";
const TEAM_URL = "https://worksphere-backend-s1lm.onrender.com/api/team/members";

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

export function useMembers() {
  const [members, setMembers] = useState(() => {
    try {
      const saved = localStorage.getItem("worksphere_members");
      return saved ? JSON.parse(saved) : starterMembers;
    } catch {
      return starterMembers;
    }
  });

  function saveMembers(nextMembers) {
    setMembers((current) => {
      const updated =
        typeof nextMembers === "function"
          ? nextMembers(current)
          : nextMembers;

      try {
        localStorage.setItem(
          "worksphere_members",
          JSON.stringify(updated)
        );
      } catch {
        // Keep the current session state.
      }

      return updated;
    });
  }

  return [members, saveMembers];
}

export default function TeamMembers({
  members,
  saveMembers,
  canEdit,
  role,
  token,
  projects = [],
}) {
  const [form, setForm] = useState(emptyForm);
  const [memberSearch, setMemberSearch] = useState("");
const [roleFilter, setRoleFilter] = useState("All");
const [departmentFilter, setDepartmentFilter] = useState("All");
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const [requests, setRequests] = useState([]);
  const [requestError, setRequestError] = useState("");
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [loadingMembers, setLoadingMembers] = useState(false);
  const [memberError, setMemberError] = useState("");

  async function loadApprovedMembers() {
    if (!token) return;

    setLoadingMembers(true);

    try {
      const response = await fetch(TEAM_URL, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Could not load approved team members."
        );
      }
const databaseMembers = (data.users || []).map((user) => ({
  id: `db-${user.id}`,
  name: user.name,
  email: user.email,
  role: user.role,
  department: user.department || "Not assigned",
  source: "database",
}));

saveMembers(databaseMembers);

setMemberError("");
    } catch (err) {
      setMemberError(err.message);
    } finally {
      setLoadingMembers(false);
    }
  }

async function loadRequests() {
  if (!["Admin", "Manager"].includes(role) || !token) return;

  setLoadingRequests(true);

  try {
    const url =
      role === "Admin"
        ? `${ADMIN_URL}?status=Pending`
        : MANAGER_URL;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || "Could not load registration requests."
      );
    }

    setRequests(data.users || []);
    setRequestError("");
  } catch (err) {
    setRequestError(err.message);
  } finally {
    setLoadingRequests(false);
  }
}

  useEffect(() => {
  loadRequests();
}, [role, token]);


  async function updateRequest(userId, status) {
    setBusyId(userId);
    setRequestError("");

    try {
      const response = await fetch(
        role === "Admin"
  ? `${ADMIN_URL}/${userId}/${status}`
  : `${MANAGER_URL}/${userId}/${status}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Could not update this request."
        );
      }

      setRequests((current) =>
        current.filter((user) => user.id !== userId)
      );

      if (status === "approve") {
        await loadApprovedMembers();
      }
    } catch (err) {
      setRequestError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function resetForm() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setShowForm(false);
    setError("");
  }

  function editMember(member) {
    if (!canEdit) return;

    setForm({
      name: member.name,
      email: member.email,
      role: member.role,
      department: member.department === "Not assigned"
        ? ""
        : member.department,
    });

    setEditingId(member.id);
    setError("");
    setShowForm(true);
  }

  async function submitMember(e) {
    e.preventDefault();

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const department = form.department.trim();

    if (!name || !email || !department) {
      setError("Please complete all fields.");
      return;
    }

    if (!["Employee", "Manager"].includes(form.role)) {
      setError("Please select a valid role.");
      return;
    }

    const duplicate = members.some(
      (member) =>
        member.id !== editingId &&
        member.email.toLowerCase() === email
    );

    if (duplicate) {
      setError("This email is already in the team.");
      return;
    }

    // Update a database-backed account through the Admin API.
    if (
      typeof editingId === "string" &&
      editingId.startsWith("db-")
    ) {
      const userId = editingId.replace("db-", "");

      setBusyId(editingId);
      setError("");

      try {
        const response = await fetch(
          `${ADMIN_URL}/${userId}`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name,
              email,
              role: form.role,
              department,
            }),
          }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.message || "Could not update this account."
          );
        }

        await loadApprovedMembers();
        resetForm();
      } catch (err) {
        setError(err.message);
      } finally {
        setBusyId(null);
      }

      return;
    }

    // Local workspace member.
    const member = {
      name,
      email,
      role: form.role,
      department,
    };

    if (editingId !== null) {
      saveMembers(
        members.map((item) =>
          item.id === editingId
            ? { ...member, id: editingId }
            : item
        )
      );
    } else {
      saveMembers([
        ...members,
        { ...member, id: `local-${Date.now()}` },
      ]);
    }

    resetForm();
  }

  async function deleteMember(member) {
    if (!canEdit) return;

    const confirmed = window.confirm(
      `Remove ${member.name} from the team? Their account will be kept but deactivated.`
    );

    if (!confirmed) return;

    // Database member: soft remove by setting status to Rejected.
    if (member.source === "database") {
      const userId = String(member.id).replace("db-", "");

      setBusyId(member.id);
      setMemberError("");

      try {
        const response = await fetch(
          `${ADMIN_URL}/${userId}/remove`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.message || "Could not remove this member."
          );
        }

        saveMembers((current) =>
          current.filter((item) => item.id !== member.id)
        );

        if (editingId === member.id) {
          resetForm();
        }
      } catch (err) {
        setMemberError(err.message);
      } finally {
        setBusyId(null);
      }

      return;
    }

    // Local demo/manual member.
    saveMembers((current) =>
      current.filter((item) => item.id !== member.id)
    );

    if (editingId === member.id) {
      resetForm();
    }
  }
const filteredMembers = members.filter((member) => {
  const searchText = memberSearch.toLowerCase().trim();

  const matchesSearch =
    member.name.toLowerCase().includes(searchText) ||
    member.email.toLowerCase().includes(searchText);

  const matchesRole =
    roleFilter === "All" || member.role === roleFilter;

  const matchesDepartment =
    departmentFilter === "All" ||
    member.department === departmentFilter;

  return matchesSearch && matchesRole && matchesDepartment;
});
  const fieldStyle = {
    width: "100%",
    padding: "12px",
    border: "1px solid #dce2e8",
    borderRadius: "8px",
    marginTop: "6px",
    boxSizing: "border-box",
  };

  return (
    <>
    <div className="team-page">

  <div className="team-hero">
    <div>
      <span className="team-eyebrow">TEAM WORKSPACE</span>

      <h1>
        {role === "Admin" ? "Manage Your Team" : "My Team"}
      </h1>

      <p>
        {role === "Admin"
          ? "Bring your people together and manage your workspace."
          : "Collaborate, manage and grow with your team."}
      </p>
    </div>

    <div className="team-hero-icon">👥</div>
  </div>

 <div className="team-stats">
  <div className="team-stat-card">
    <div className="team-stat-icon">👥</div>
    <span>
      {role === "Admin" ? "Total Members" : "My Team Members"}
    </span>
    <h2>{members.length}</h2>
  </div>

  <div className="team-stat-card">
    <div className="team-stat-icon">📁</div>
    <span>
      {role === "Admin" ? "Managers" : "Active Projects"}
    </span>
    <h2>
      {role === "Admin"
        ? members.filter((m) => m.role === "Manager").length
        : projects.filter((p) => p.status === "In Progress").length}
    </h2>
  </div>

  <div className="team-stat-card">
    <div className="team-stat-icon">✓</div>
    <span>Employees</span>
    <h2>
      {members.filter((m) => m.role === "Employee").length}
    </h2>
  </div>

  <div className="team-stat-card">
    <div className="team-stat-icon">⏳</div>
    <span>Pending Requests</span>
    <h2>{requests.length}</h2>
  </div>
</div>
     {["Admin", "Manager"].includes(role) && (
  <section
    className="board-section team-requests-section"
    style={{ marginBottom: "24px" }}
  >
    <div className="board-header team-requests-header">
            <div>
              <h2>Registration Requests</h2>
              <p>
                {requests.length} pending approval
                {requests.length === 1 ? "" : "s"}
              </p>
            </div>

         <button
  type="button"
  className="team-refresh-button"
  onClick={loadRequests}
  disabled={loadingRequests}
  aria-label="Refresh registration requests"
>
  <span className="refresh-icon" aria-hidden="true">
    ↻
  </span>
  <span>{loadingRequests ? "Refreshing..." : "Refresh"}</span>
</button>
          </div>

          {requestError && (
            <p role="alert" style={{ color: "#dc2626" }}>
              {requestError}
            </p>
          )}

          {loadingRequests ? (
            <p>Loading requests...</p>
          ) : requests.length === 0 ? (
            <p>No pending registration requests.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
              className="team-requests-table"
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr>
                    {[
                      "Name",
                      "Email",
                      "Requested role",
                      "Department",
                      "Registered",
                      "Actions",
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: "12px",
                          borderBottom: "1px solid #dce2e8",
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {requests.map((user) => (
                    <tr key={user.id}>
                      <td style={{ padding: "12px" }}>
                        {user.name}
                      </td>
                      <td style={{ padding: "12px" }}>
                        {user.email}
                      </td>
                      <td style={{ padding: "12px" }}>
                        {user.role}
                      </td>
                      <td style={{ padding: "12px" }}>
                        {user.department || "Not assigned"}
                      </td>
                      <td style={{ padding: "12px" }}>
                        {user.created_at
                          ? new Date(
                              user.created_at
                            ).toLocaleDateString()
                          : "-"}
                      </td>
                      <td
                        style={{
                          padding: "12px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <button
  type="button"
  className="team-approve-button"
  disabled={busyId === user.id}
  onClick={() =>
    updateRequest(user.id, "approve")
  }
  style={{ marginRight: "8px" }}
>
  Approve
</button>
                        <button
  type="button"
  className="team-reject-button"
  disabled={busyId === user.id}
  onClick={() =>
    updateRequest(user.id, "reject")
  }
>
  Reject
</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="board-section">
  <div className="board-header">
    <div>
      <h2>Team Members</h2>
      <p>
        {members.length} members in{" "}
        {role === "Admin" ? "this workspace" : "your team"}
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
        + Add Member
      </button>
    )}
  </div>

  <div className="team-filters">
    <input
      type="search"
      placeholder="Search members by name or email..."
      value={memberSearch}
      onChange={(e) => setMemberSearch(e.target.value)}
    />

  <select
    value={roleFilter}
    onChange={(e) => setRoleFilter(e.target.value)}
  >
    <option value="All">All Roles</option>
    <option value="Employee">Employees</option>
    <option value="Manager">Managers</option>
  </select>

  <select
    value={departmentFilter}
    onChange={(e) => setDepartmentFilter(e.target.value)}
  >
    <option value="All">All Departments</option>

    {departments.map((department) => (
      <option key={department} value={department}>
        {department}
      </option>
    ))}
  </select>
</div>
        {memberError && (
          <p role="alert" style={{ color: "#dc2626" }}>
            {memberError}
          </p>
        )}

        {loadingMembers && <p>Syncing approved members...</p>}

    {showForm && canEdit && (
  <div
    className="team-modal-overlay"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget && busyId === null) {
        resetForm();
      }
    }}
  >
    <div
      className="team-modal"
      role="dialog"
      aria-modal="true"
      aria-label={
        editingId !== null ? "Edit Member" : "Add Member"
      }
    >
      <button
        type="button"
        className="team-modal-close"
        onClick={resetForm}
        disabled={busyId !== null}
        aria-label="Close member form"
      >
        ✕
      </button>

      <form
        className="team-modal-form"
        onSubmit={submitMember}
      >
        <h3>
          {editingId !== null
            ? "Edit Member"
            : "Add New Member"}
        </h3>

        <label>
          Full Name
          <input
            style={fieldStyle}
            value={form.name}
            onChange={(e) =>
              setForm({
                ...form,
                name: e.target.value,
              })
            }
            placeholder="Enter member name"
            required
          />
        </label>

        <label>
          Email
          <input
            style={fieldStyle}
            type="email"
            value={form.email}
            onChange={(e) =>
              setForm({
                ...form,
                email: e.target.value,
              })
            }
            placeholder="member@company.com"
            required
          />
        </label>

        <label>
          Role
          <select
            style={fieldStyle}
            value={form.role}
            onChange={(e) =>
              setForm({
                ...form,
                role: e.target.value,
              })
            }
          >
            <option value="Employee">Employee</option>
            <option value="Manager">Manager</option>
          </select>
        </label>

        <label>
          Department
          <select
            style={fieldStyle}
            value={form.department}
            onChange={(e) =>
              setForm({
                ...form,
                department: e.target.value,
              })
            }
            required
          >
            <option value="">Select department</option>

            {departments.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <p
            role="alert"
            style={{ color: "#dc2626" }}
          >
            {error}
          </p>
        )}

        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
            marginTop: "10px",
          }}
        >
          <button
            className="primary-button"
            type="submit"
            disabled={busyId !== null}
          >
            {busyId !== null
              ? "Saving..."
              : editingId !== null
              ? "Save Changes"
              : "Add Member"}
          </button>

          <button
            type="button"
            onClick={resetForm}
            disabled={busyId !== null}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  </div>
)}

        <div style={{ overflowX: "auto" }}>
          <table
          className="team-members-table"
            style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
              marginTop: "20px",
            }}
          >
            <thead>
              <tr>
                {[
                  "Name",
                  "Email",
                  "Role",
                  "Department",
                  ...(canEdit ? ["Actions"] : []),
                ].map((heading) => (
                  <th
                    key={heading}
                    style={{
                      padding: "14px",
                      borderBottom: "1px solid #dce2e8",
                    }}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredMembers.map((member) => (
                <tr key={member.id}>
                   <td className="team-member-name-cell">
  <div className="team-member-profile">
    <div className="team-member-avatar">
      {member.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase()}
    </div>

    <span className="team-member-name">
      {member.name}
    </span>
  </div>
</td>
                  <td style={{ padding: "14px" }}>
                    {member.email}
                  </td>
                  <td style={{ padding: "14px" }}>
  <span
    className={`team-role-badge ${
      member.role === "Manager" ? "manager" : "employee"
    }`}
  >
    {member.role}
  </span>
</td>
                 <td style={{ padding: "14px" }}>
  <span className="team-department-badge">
    {member.department || "Not assigned"}
  </span>
</td>

                  {canEdit && (
                    <td
                      style={{
                        padding: "14px",
                        whiteSpace: "nowrap",
                      }}
                    >
                     <button
  type="button"
  className="team-edit-btn"
  disabled={busyId === member.id}
  onClick={() => editMember(member)}
>
  Edit
</button>

                     <button
  type="button"
  className="team-remove-btn"
  disabled={busyId === member.id}
  onClick={() => deleteMember(member)}
>
  {busyId === member.id ? "Please wait..." : "Remove"}
</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {members.length === 0 && (
            <p style={{ padding: "20px" }}>
              No members yet.
            </p>
          )}
        </div>
      </section>
        </div>
    </>
  );
}