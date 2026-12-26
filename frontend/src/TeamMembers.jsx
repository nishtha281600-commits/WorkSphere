import { useState } from "react";

const starterMembers = [
  { id: 1, name: "Aman Kumar", email: "aman@worksphere.com", role: "Employee", department: "Design" },
  { id: 2, name: "Riya Sharma", email: "riya@worksphere.com", role: "Employee", department: "Documentation" },
  { id: 3, name: "Sam Patel", email: "sam@worksphere.com", role: "Employee", department: "Development" },
];

const emptyForm = {
  name: "",
  email: "",
  role: "Employee",
  department: "",
};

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
    setMembers(nextMembers);
    try {
      localStorage.setItem(
        "worksphere_members",
        JSON.stringify(nextMembers)
      );
    } catch {
      // State still works for this session.
    }
  }

  return [members, saveMembers];
}

export default function TeamMembers({ members, saveMembers, canEdit }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  function submitMember(e) {
    e.preventDefault();

    const name = form.name.trim();
    const email = form.email.trim();
    const department = form.department.trim();

    if (!name || !email || !department) return;

    if (members.some(
      (member) =>
        member.id !== editingId &&
        member.email.toLowerCase() === email.toLowerCase()
    )) {
      setError("This email is already in the team.");
      return;
    }

    const member = { ...form, name, email, department };

    if (editingId !== null) {
      saveMembers(members.map((item) =>
        item.id === editingId ? { ...member, id: editingId } : item
      ));
    } else {
      saveMembers([...members, { ...member, id: Date.now() }]);
    }

    resetForm();
  }

  function resetForm() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setShowForm(false);
    setError("");
  }

  function editMember(member) {
    setForm({ ...member });
    setEditingId(member.id);
    setError("");
    setShowForm(true);
  }

  function deleteMember(member) {
    if (window.confirm(`Remove ${member.name} from the team?`)) {
      saveMembers(members.filter((item) => item.id !== member.id));
      if (editingId === member.id) resetForm();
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
          <h3>{editingId !== null ? "Edit Member" : "Add New Member"}</h3>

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
              <option>Employee</option>
              <option>Manager</option>
              <option>Admin</option>
            </select>
          </label>

          <label>
            Department
            <input
              style={fieldStyle}
              value={form.department}
              onChange={(e) =>
                setForm({ ...form, department: e.target.value })
              }
              placeholder="e.g. Development"
              required
            />
          </label>

          {error && <p style={{ color: "red" }}>{error}</p>}

          <div style={{ display: "flex", gap: "10px" }}>
            <button className="primary-button" type="submit">
              {editingId !== null ? "Save Changes" : "Add Member"}
            </button>

            <button type="button" onClick={resetForm}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div style={{ overflowX: "auto" }}>
        <table style={{
          width: "100%",
          borderCollapse: "collapse",
          textAlign: "left",
          marginTop: "20px",
        }}>
          <thead>
            <tr>
              {["Name", "Email", "Role", "Department",
                ...(canEdit ? ["Actions"] : [])].map((heading) => (
                <th key={heading} style={{
                  padding: "14px",
                  borderBottom: "1px solid #dce2e8",
                }}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {members.map((member) => (
              <tr key={member.id}>
                <td style={{ padding: "14px" }}>{member.name}</td>
                <td style={{ padding: "14px" }}>{member.email}</td>
                <td style={{ padding: "14px" }}>{member.role}</td>
                <td style={{ padding: "14px" }}>{member.department}</td>

                {canEdit && (
                  <td style={{ padding: "14px" }}>
                    <button
                      type="button"
                      onClick={() => editMember(member)}
                      style={{ marginRight: "12px" }}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteMember(member)}
                      style={{ color: "#dc2626" }}
                    >
                      Delete
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {members.length === 0 && (
          <p style={{ padding: "20px" }}>No members yet.</p>
        )}
      </div>
    </section>
  );
}