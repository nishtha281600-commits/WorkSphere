
import { useEffect, useState } from "react";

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

const ADMIN_URL = "http://localhost:5000/api/admin/users";
const TEAM_URL = "http://localhost:5000/api/team/members";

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
  token,
}) {
  const [form, setForm] = useState(emptyForm);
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

      const approvedEmails = new Set(
        databaseMembers.map((member) =>
          member.email.toLowerCase()
        )
      );

      saveMembers((current) => {
        const retainedMembers = current.filter(
          (member) =>
            member.source !== "database" &&
            !approvedEmails.has(member.email.toLowerCase())
        );

        return [...retainedMembers, ...databaseMembers];
      });

      setMemberError("");
    } catch (err) {
      setMemberError(err.message);
    } finally {
      setLoadingMembers(false);
    }
  }

  async function loadRequests() {
    if (!canEdit || !token) return;

    setLoadingRequests(true);

    try {
      const response = await fetch(
        `${ADMIN_URL}?status=Pending`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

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
    loadApprovedMembers();
  }, [token]);

  useEffect(() => {
    loadRequests();
  }, [canEdit, token]);

  async function updateRequest(userId, status) {
    setBusyId(userId);
    setRequestError("");

    try {
      const response = await fetch(
        `${ADMIN_URL}/${userId}/${status}`,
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
      {canEdit && (
        <section
          className="board-section"
          style={{ marginBottom: "24px" }}
        >
          <div className="board-header">
            <div>
              <h2>Registration Requests</h2>
              <p>
                {requests.length} pending approval
                {requests.length === 1 ? "" : "s"}
              </p>
            </div>

            <button
              type="button"
              onClick={loadRequests}
              disabled={loadingRequests}
            >
              Refresh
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
                          disabled={busyId === user.id}
                          onClick={() =>
                            updateRequest(user.id, "reject")
                          }
                          style={{ color: "#dc2626" }}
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
            <p>{members.length} members in this workspace</p>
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

        {memberError && (
          <p role="alert" style={{ color: "#dc2626" }}>
            {memberError}
          </p>
        )}

        {loadingMembers && <p>Syncing approved members...</p>}

        {showForm && canEdit && (
          <form
            onSubmit={submitMember}
            style={{
              display: "grid",
              gap: "14px",
              maxWidth: "520px",
              margin: "20px 0",
            }}
          >
            <h3>
              {editingId !== null
                ? "Edit Member"
                : "Add New Member"}
            </h3>

            <label>
              Full name
              <input
                style={fieldStyle}
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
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
                  setForm({ ...form, email: e.target.value })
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
                  setForm({ ...form, role: e.target.value })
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
              <p role="alert" style={{ color: "#dc2626" }}>
                {error}
              </p>
            )}

            <div style={{ display: "flex", gap: "10px" }}>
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

              <button type="button" onClick={resetForm}>
                Cancel
              </button>
            </div>
          </form>
        )}

        <div style={{ overflowX: "auto" }}>
          <table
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
              {members.map((member) => (
                <tr key={member.id}>
                  <td style={{ padding: "14px" }}>
                    {member.name}
                  </td>
                  <td style={{ padding: "14px" }}>
                    {member.email}
                  </td>
                  <td style={{ padding: "14px" }}>
                    {member.role}
                  </td>
                  <td style={{ padding: "14px" }}>
                    {member.department || "Not assigned"}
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
                        disabled={busyId === member.id}
                        onClick={() => editMember(member)}
                        style={{ marginRight: "10px" }}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={busyId === member.id}
                        onClick={() => deleteMember(member)}
                        style={{ color: "#dc2626" }}
                      >
                        {busyId === member.id
                          ? "Please wait..."
                          : "Remove"}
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
    </>
  );
}
