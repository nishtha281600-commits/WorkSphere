# WorkSphere - UI Wireframes

These are low-fidelity wireframes for the WorkSphere project.

## 1. Login Page

```text
+--------------------------------------+
|              WorkSphere              |
|                                      |
|  Welcome Back!                       |
|                                      |
|  Email:     [____________________]    |
|  Password:  [____________________]    |
|                                      |
|          [ Sign In ]                 |
+--------------------------------------+
```

## 2. Admin Dashboard

Purpose: Manage users, roles, teams and overall projects.

```text
+------------------------------------------------+
| WorkSphere              ADMIN PROFILE          |
+-----------+------------------------------------+
| Dashboard | Total Users | Projects | Teams    |
| Users     |     12      |    4     |   3      |
| Roles     +------------------------------------+
| Projects  | User Management                    |
| Teams     | Name       Role       Action       |
| Reports   | Employee A Employee   Edit         |
|           | Manager B  Manager    Edit         |
|           |                                    |
|           | [ Add User ] [ Manage Roles ]      |
+-----------+------------------------------------+
```

## 3. Manager Dashboard

Purpose: Manage projects, assign tasks and track team progress.

```text
+------------------------------------------------+
| WorkSphere             MANAGER PROFILE         |
+-----------+------------------------------------+
| Dashboard | Projects | Open Tasks | Completed |
| Projects  |    4     |     8      |    12     |
| Team      +------------------------------------+
| Tasks     | Team Task Overview                 |
| Reports   | Task       Assignee     Status     |
|           | UI Design  Employee A   In Progress|
|           | API Setup  Employee B   To Do      |
|           |                                    |
|           | [ Assign Task ] [ View Reports ]   |
+-----------+------------------------------------+
```

## 4. Employee Dashboard

Purpose: View assigned tasks and update personal work progress.

```text
+------------------------------------------------+
| WorkSphere             EMPLOYEE PROFILE        |
+-----------+------------------------------------+
| Dashboard | My Tasks | In Progress | Completed |
| My Tasks  |    5     |     2       |     3     |
| Profile   +------------------------------------+
|           | My Assigned Tasks                  |
|           | Task          Status       Action  |
|           | Login UI      To Do        Update  |
|           | API Setup     In Progress  Update  |
|           |                                    |
|           | [ Update Task Status ]             |
+-----------+------------------------------------+
```

## 5. Kanban Board

Purpose: Visualize task progress across three stages.

```text
+---------------+---------------+---------------+
|    TO DO      |  IN PROGRESS  |     DONE      |
+---------------+---------------+---------------+
| Login UI      | Dashboard     | Planning      |
| API Setup     | Database      | GitHub Setup  |
+---------------+---------------+---------------+
```

## 6. Design Notes

- Consistent navigation across dashboards.
- Role-specific features and information.
- Responsive layout for desktop and mobile.
- Kanban board for task progress visualization.
- Final interface uses React.js and CSS.
