import "./Reports.css";

const STATUSES = ["To Do", "In Progress", "Done"];
const PRIORITIES = ["Low", "Medium", "High"];

function Reports({
  tasks = [],
  projects = [],
  role = "Admin",
  loading = false,
  error = "",
}) {
  const total = tasks.length;

  const countStatus = (status) =>
    tasks.filter((task) => task.status === status).length;

  const countPriority = (priority) =>
    tasks.filter((task) => task.priority === priority).length;

  const completed = countStatus("Done");
  const completionRate = total
    ? Math.round((completed / total) * 100)
    : 0;

  const statusData = STATUSES.map((status) => ({
    name: status,
    count: countStatus(status),
  }));

  const projectReports = projects.map((project) => {
    const projectTasks = tasks.filter(
      (task) => String(task.projectId) === String(project.id)
    );

    const done = projectTasks.filter(
      (task) => task.status === "Done"
    ).length;

    return {
      id: project.id,
      name: project.name,
      total: projectTasks.length,
      done,
      rate: projectTasks.length
        ? Math.round((done / projectTasks.length) * 100)
        : 0,
    };
  });

  return (
    <section className="reports-page">

      {/* HEADER */}
      <header className="reports-hero">
        <div>
          <span className="reports-eyebrow">
            WORKSPACE ANALYTICS
          </span>

          <h1>📊 Reports & Analytics</h1>

          <p>
            Track productivity, monitor progress and make
            informed decisions.
          </p>
        </div>

        <span className="reports-role">
          ● {role} Reports
        </span>
      </header>

      {loading && (
        <p className="reports-notice" role="status">
          Loading reports...
        </p>
      )}

      {error && (
        <p className="reports-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          {/* OVERVIEW */}
          <div className="reports-stats">
            {[
              ["Total Tasks", total, "📋"],
              ["To Do", countStatus("To Do"), "📝"],
              ["In Progress", countStatus("In Progress"), "⏳"],
              ["Completed", completed, "✅"],
            ].map(([label, value, icon]) => (
              <article className="reports-stat-card" key={label}>
                <span className="reports-stat-icon">{icon}</span>
                <div>
                  <p>{label}</p>
                  <h2>{value}</h2>
                </div>
              </article>
            ))}
          </div>

          {/* ANALYTICS */}
          <div className="reports-analytics-grid">

            <article className="reports-panel">
              <h2>Task Completion</h2>
              <p>Overall workspace progress</p>

              <div className="reports-donut-wrap">
                <div
                  className="reports-donut"
                  role="img"
                  aria-label={`${completionRate}% tasks completed`}
                  style={{
                    background: `conic-gradient(
                      #20aa91 ${completionRate}%,
                      #e8eef3 ${completionRate}% 100%
                    )`,
                  }}
                >
                  <div className="reports-donut-inner">
                    <strong>{completionRate}%</strong>
                    <span>Completed</span>
                  </div>
                </div>
              </div>

              <p className="reports-center-text">
                {completed} of {total} tasks completed
              </p>
            </article>

            <article className="reports-panel">
              <h2>Task Distribution</h2>
              <p>Tasks grouped by current status</p>

              <div className="reports-bars">
                {statusData.map((item, index) => (
                  <div className="reports-bar-row" key={item.name}>
                    <div className="reports-bar-label">
                      <span>{item.name}</span>
                      <strong>{item.count}</strong>
                    </div>

                    <div className="reports-bar-track">
                      <div
                        className={`reports-bar-fill reports-bar-${index}`}
                        style={{
                          width: `${
                            total ? (item.count / total) * 100 : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </div>

          {/* PRIORITIES */}
          <section className="reports-section">
            <h2>🎯 Tasks by Priority</h2>

            <div className="reports-priorities">
              {PRIORITIES.map((priority) => (
                <article
                  className={`reports-priority-card priority-${priority.toLowerCase()}`}
                  key={priority}
                >
                  <p>{priority} Priority</p>
                  <h2>{countPriority(priority)}</h2>
                </article>
              ))}
            </div>
          </section>

          {/* PROJECT PERFORMANCE */}
          <section className="reports-section">
            <h2>📁 Project Performance</h2>

            {projectReports.length === 0 ? (
              <div className="reports-empty">
                No projects available.
              </div>
            ) : (
              <div className="reports-project-list">
                {projectReports.map((project) => (
                  <article
                    className="reports-project-card"
                    key={project.id}
                  >
                    <div className="reports-project-heading">
                      <div>
                        <h3>{project.name}</h3>
                        <p>
                          {project.done} of {project.total} tasks completed
                        </p>
                      </div>

                      <strong>{project.rate}%</strong>
                    </div>

                    <div className="reports-project-track">
                      <div
                        className="reports-project-fill"
                        style={{ width: `${project.rate}%` }}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

export default Reports;