# WorkSphere - Database Design

## 1. Overview

The WorkSphere database is designed to manage users, roles, projects, teams and tasks in a centralized workspace.

This database will be used in future development. During Week 1, the REST API uses an in-memory array.

## 2. Entities and Tables

### Roles

Stores different user roles.

| Field | Type | Description |
|---|---|---|
| id | INT | Primary Key |
| role_name | VARCHAR | Admin, Manager or Employee |

### Users

Stores information about all workspace users.

| Field | Type | Description |
|---|---|---|
| id | INT | Primary Key |
| name | VARCHAR | User name |
| email | VARCHAR | User email |
| password_hash | VARCHAR | Hashed password |
| role_id | INT | Foreign Key referencing Roles |

### Teams

Stores team information.

| Field | Type | Description |
|---|---|---|
| id | INT | Primary Key |
| name | VARCHAR | Team name |
| manager_id | INT | Foreign Key referencing Users |

### Projects

Stores project details.

| Field | Type | Description |
|---|---|---|
| id | INT | Primary Key |
| name | VARCHAR | Project name |
| description | TEXT | Project description |
| team_id | INT | Foreign Key referencing Teams |

### Tasks

Stores task information and assignment details.

| Field | Type | Description |
|---|---|---|
| id | INT | Primary Key |
| title | VARCHAR | Task title |
| status | VARCHAR | To Do, In Progress or Done |
| project_id | INT | Foreign Key referencing Projects |
| assigned_to | INT | Foreign Key referencing Users |

## 3. ER Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : has
    USERS ||--o{ TEAMS : manages
    TEAMS ||--o{ PROJECTS : handles
    PROJECTS ||--o{ TASKS : contains
    USERS o|--o{ TASKS : assigned_to

    ROLES {
        int id PK
        varchar role_name
    }

    USERS {
        int id PK
        varchar name
        varchar email
        varchar password_hash
        int role_id FK
    }

    TEAMS {
        int id PK
        varchar name
        int manager_id FK
    }

    PROJECTS {
        int id PK
        varchar name
        text description
        int team_id FK
    }

    TASKS {
        int id PK
        varchar title
        varchar status
        int project_id FK
        int assigned_to FK
    }
```

## 4. Relationships

- One role can be assigned to multiple users.
- One user can manage multiple teams.
- One team can handle multiple projects.
- One project can contain multiple tasks.
- One user can be assigned multiple tasks.
- Each task belongs to one project and may be assigned to a user.

## 5. Design Notes

- PK represents Primary Key.
- FK represents Foreign Key.
- Passwords will be stored as hashes when authentication is implemented.
- The current design is a simplified relational database model.
- The permanent database will be integrated in a later development phase.
