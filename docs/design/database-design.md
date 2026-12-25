# WorkSphere - Database Design

## Tables

### Employees
- id (Primary Key)
- name
- email
- password_hash

### Projects
- id (Primary Key)
- name
- description

### Tasks
- id (Primary Key)
- title
- status
- project_id (Foreign Key)
- assigned_to (Foreign Key)

## ER Diagram

```mermaid
erDiagram
    EMPLOYEES ||--o{ TASKS : handles
    PROJECTS ||--o{ TASKS : contains
```