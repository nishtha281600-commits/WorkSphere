import { useState } from "react";
import "./index.css";

const initialTasks = [
  { id: 1, title: "Design login page", status: "To Do", priority: "High", user: "AK" },
  { id: 2, title: "Write API documentation", status: "To Do", priority: "Medium", user: "RS" },
  { id: 3, title: "Build task API", status: "In Progress", priority: "High", user: "SP" },
  { id: 4, title: "Implement role access", status: "In Progress", priority: "Medium", user: "AK" },
  { id: 5, title: "Database design", status: "Done", priority: "Low", user: "RS" },
  { id: 6, title: "GitHub setup", status: "Done", priority: "Low", user: "SP" },
];

const columns = ["To Do", "In Progress", "Done"];

const navigation = [
  ["▦", "Dashboard"],
  ["◫", "Projects"],
  ["♙", "Team"],
  ["☷", "Tasks"],
  ["▤", "Reports"],
];

function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tasks, setTasks] = useState(initialTasks);

  function login(e) {
    e.preventDefault();
    if (email.trim() && password.trim()) {
      setLoggedIn(true);
    }
  }

  if (!loggedIn) {
    return (
      <div className="login-page">
        <section className="login-visual">
          <div className="brand light-brand">
            <span className="logo">W</span> WorkSphere.
          </div>

          <div className="visual-content">
            <span className="eyebrow">WORK SMARTER. TOGETHER.</span>
            <h1>Great work starts with great teamwork.</h1>
            <p>
              Organize projects, empower your team and turn
              everyday tasks into meaningful progress.
            </p>

            <div className="preview">
              <div className="preview-header">
                <span>Project overview</span>
                <span className="online">● Active</span>
              </div>
              <div className="preview-task">✓ Design workspace <span>Done</span></div>
              <div className="preview-task">◷ Build dashboard <span>In progress</span></div>
              <div className="preview-task">○ Review project <span>To do</span></div>
            </div>
          </div>

          <p className="visual-footer">© 2026 WorkSphere Workspace</p>
        </section>

        <section className="login-form-section">
          <form className="login-form" onSubmit={login}>
            <div className="mobile-brand brand">
              <span className="logo">W</span> WorkSphere.
            </div>
            <span className="eyebrow green">YOUR WORKSPACE AWAITS</span>
            <h2>Welcome back!</h2>
            <p>Enter your details to access your workspace.</p>

            <label>Email address</label>
            <input
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button className="primary-button" type="submit">
              Sign in to WorkSphere →
            </button>

            <p className="demo-note">
              Prototype demo: enter any valid email and any password.
            </p>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">W</span> WorkSphere.
        </div>

        <p className="menu-label">WORKSPACE</p>

        {navigation.map(([icon, name]) => (
          <button
            key={name}
            className={`nav-item ${name === "Dashboard" ? "active" : ""}`}
            type="button"
          >
            <span>{icon}</span> {name}
          </button>
        ))}

        <div className="sidebar-bottom">
          <p className="menu-label">ACCOUNT</p>
          <button className="nav-item" onClick={() => setLoggedIn(false)}>
            <span>↪</span> Log out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">Workspace / Dashboard</p>
            <h1>Good to see you! 👋</h1>
            <p>Here's what's happening with your workspace today.</p>
          </div>
          <div className="avatar">WS</div>
        </header>

        <section className="stats">
          <article className="stat-card">
            <span className="stat-icon blue">▣</span>
            <p>Active projects</p>
            <h2>8</h2>
            <small>Workspace overview</small>
          </article>
          <article className="stat-card">
            <span className="stat-icon orange">◷</span>
            <p>Open tasks</p>
            <h2>24</h2>
            <small>Tasks awaiting completion</small>
          </article>
          <article className="stat-card">
            <span className="stat-icon green-bg">✓</span>
            <p>Completed</p>
            <h2>61</h2>
            <small>Great work so far!</small>
          </article>
        </section>

        <section className="board-section">
          <div className="board-header">
            <div>
              <h2>Task overview</h2>
              <p>Track your team's progress at a glance.</p>
            </div>
            <span className="board-tag">● Workspace board</span>
          </div>

          <div className="kanban">
            {columns.map((column, index) => (
              <div className="column" key={column}>
                <div className="column-header">
                  <div>
                    <span className={`status-dot dot-${index}`} />
                    <strong>{column}</strong>
                  </div>
                  <span className="count">
                    {tasks.filter((task) => task.status === column).length}
                  </span>
                </div>

                {tasks
                  .filter((task) => task.status === column)
                  .map((task) => (
                    <article className="task-card" key={task.id}>
                      <h3>{task.title}</h3>
                      <p>WorkSphere project</p>
                      <div className="task-footer">
                        <span className={`priority ${task.priority.toLowerCase()}`}>
                          {task.priority}
                        </span>
                        <span className="task-avatar">{task.user}</span>
                      </div>
                    </article>
                  ))}
              </div>
            ))}
          </div>
        </section>

        <footer>WorkSphere © 2026 · Internship Prototype</footer>
      </main>
    </div>
  );
}

export default App;