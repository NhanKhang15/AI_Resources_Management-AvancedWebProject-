# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary: managers and owners of small and medium businesses (SMEs).** They run the company day to day: assigning and tracking work and projects, managing people, attendance, payroll, recruitment, clients and goals.
- **Primary: employees of those companies.** They receive and update tasks, clock in/out, request leave, join meetings and events, and use the AI assistant for their own work.
- **Secondary, public (no account):** job applicants (public apply page) and event attendees (public event page).

## Product Purpose
Ledgerly (formerly Vela AI, Manager Control) is a multi-company internal business management platform. It gives an SME one place to run work, people and operations instead of stitching together separate tools. Success means a manager can see and steer the whole company, and an employee can do their daily admin, from a single app.

## Positioning
All-in-one plus AI: every operational module lives in one product, and an AI assistant reads the company's own data and performs actions on the user's behalf across those modules.

## Operating Context
- Used daily at work on desktop browsers. Most screens are dense operational views: tables, boards, Gantt charts, calendars, mind maps and flow diagrams.
- Multi-tenant: each company has its own data, members and settings.
- Integrations: Google OAuth / Google Drive; files in cloud storage.

## Capabilities and Constraints
- Modules: tasks, projects (Gantt, mind map, flow), people/employees, time & attendance, time tracking, leave, payroll, AI finance, recruitment (with public apply page), clients (CRM), proposals, events (with public event page), meetings, calendar, documents, wiki, OKR, performance, levels/leaderboard/honor, onboarding/offboarding, automations, templates, reports/statistics, connections, settings, and the AI assistant (with model picker).
- Stack: Django + Django REST Framework + MySQL backend; React 19 + TypeScript + Vite frontend; React Router. Feature libraries: gantt-task-react, @xyflow/react, FullCalendar, react-arborist.
- Interface language: English.
- Open: pricing, deployment target and licensing are undecided; do not state them.

## Evidence on Hand
- No real customers, testimonials, metrics or press exist. Future work must not fabricate them.
- Project README at `README.md`.

## Product Principles
1. One place for the whole company: a new module should feel like part of the same product, not a bolt-on.
2. Daily-use speed over spectacle: managers and employees come back many times a day; scanning and finishing a task fast matters most.
3. AI acts on real company data and stays accountable: show what it read and what it changed.
4. Role-aware: managers see and control the company; employees see what is theirs to do.
