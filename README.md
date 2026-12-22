<div align="center">

# Academic & Life Hub

**An installable, mobile-first web app that puts a student's whole semester in one place: calendar, weekly timetable, courses, exams, assignments and catch-up work.**

[Features](#features) · [Tech stack](#tech-stack) · [Architecture](#architecture) · [Run locally](#getting-started)

</div>

---

## About

A student's semester is usually spread across many places: a timetable in one app, assignments in another, exam dates somewhere else, and a mental list of lectures to catch up on.

**Academic & Life Hub** is a personal app that brings all of these into one place. It is designed in Hebrew with a right-to-left layout, shows Hebrew and Gregorian dates side by side, and keeps data in sync between phone, tablet and computer.

> This is a personal project for my own use, so there is no public demo.

<p align="center">
  <img src="docs/screenshots/exams.png" alt="Exams board" width="80%" />
</p>

## Features

| | |
|---|---|
| 📅 **Hebrew and Gregorian calendar** | A monthly view with Hebrew dates and Jewish holidays computed locally with `@hebcal/core`, plus colour-coded personal events (exam, submission, study, personal). It fits an iPhone screen with no horizontal scrolling. |
| 🕘 **Weekly timetable** | A grid of courses by day and hour, with location and lecturer fields and per-course notes. |
| 📚 **Study centre** | One space per course for lectures, tutorials and labs. Each item has a topic, a date and a "watched" checkbox, and each course shows a live progress bar. Each course also tracks its graded work, with weight, grade, status and team size. |
| 📝 **Exams board** | A clean list that sorts itself by date and time. It shows a "days left" countdown, highlights exams within the next week and fades exams that are over. |
| ✅ **Tasks** | Three sections. **Academic tasks** have a course, due date, optional weight and grade, notes and a submitted checkbox. **General tasks** cover everything else. **Catch-ups** are grouped per course: ticking an item removes it, with an *undo* option. |
| 📱 **Installable PWA** | Can be added to the home screen on iOS or Android and opens like an app. New versions are picked up automatically when the app is reopened. |
| ⚡ **Real-time sync** | Data is stored in Cloud Firestore through real-time listeners, so a change made on one device shows up on the others. |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/calendar.png" alt="Hebrew and Gregorian calendar" /><br/><sub><b>Calendar</b>: Hebrew dates, holidays and colour-coded events</sub></td>
    <td width="50%"><img src="docs/screenshots/schedule.png" alt="Weekly timetable" /><br/><sub><b>Timetable</b>: a weekly grid with locations</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/academic.png" alt="Study centre" /><br/><sub><b>Study centre</b>: per-course progress for lectures, tutorials and labs</sub></td>
    <td width="50%"><img src="docs/screenshots/tasks.png" alt="Tasks page" /><br/><sub><b>Tasks</b>: academic, general and catch-ups, sorted by due date</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile-calendar.png" alt="Calendar on iPhone" width="240" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-tasks.png" alt="Tasks on iPhone" width="240" />
  <br/><sub>Mobile-first: the same app on an iPhone</sub>
</p>

> All screenshots use sample data.

## Tech stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS 4, lucide-react icons |
| **Data and auth** | Cloud Firestore with real-time listeners, Firebase anonymous auth |
| **Domain logic** | `@hebcal/core` for Hebrew dates and holidays |
| **PWA** | `vite-plugin-pwa` and Workbox: offline app shell, auto-update, iOS home-screen icons |
| **Backend service (standalone)** | Python 3.12, FastAPI, SQLAlchemy 2, PostgreSQL, httpx |
| **DevOps** | Docker Compose for local Postgres and the API; Vercel for the frontend; Render or Railway for the backend |
| **Tooling** | oxlint, type-checked builds (`tsc -b`) |

## Architecture

```mermaid
flowchart LR
    subgraph Client["📱 React PWA on Vercel"]
        UI["Pages<br/>Calendar · Timetable · Study centre<br/>Exams · Tasks"]
        Hook["useFirestoreCollection<br/>typed real-time data hook"]
        Heb["@hebcal/core<br/>Hebrew dates and holidays"]
        SW["Service worker<br/>offline shell and auto-update"]
        UI --> Hook
        UI --> Heb
    end

    Hook <-->|"onSnapshot, setDoc (merge)"| FS[("Cloud Firestore")]

    subgraph API["⚙️ FastAPI on Render or Railway"]
        Tasks["/tasks<br/>REST CRUD"]
        Agent["/agent/tasks<br/>free text → structured task"]
        Agent -->|httpx| Tasks
    end
    Tasks --> PG[("PostgreSQL")]
```

### Engineering highlights

- **One generic data hook for all pages.** Every page uses the same typed `useFirestoreCollection<T>()` hook for listening, adding, saving and removing. Adding a new feature, such as the Tasks page, takes a new collection name and no new data plumbing.
- **Safe changes to live data.** Edits write with `setDoc(..., { merge: true })`, so new fields (lesson dates, task grades) are added without breaking or rewriting records that already exist. A one-time migration moves older `localStorage` data into Firestore.
- **Smart ordering.** Exams sort by date and then time. Catch-ups sort by type (lecture, tutorial, lab) and then by number, so the list reads like a syllabus.
- **Built for right-to-left and mobile from the start.** The whole interface is laid out right to left and scales from a 390 px iPhone to a desktop. For example, the month grid shrinks to fit a phone instead of scrolling sideways.
- **Free-text task parser.** A separate FastAPI service turns text like `"Title: HW 3 Description: chapters 4–5"` (with English or Hebrew labels) into a structured task and stores it through its REST API. The web app itself does not call this service yet; it reads and writes Firestore directly.
- **Each part deploys on its own.** The frontend and backend live in one monorepo but have separate hosting, environment variables and CORS settings, including preview deployments on Vercel.

## Project structure

```
academic-hub/
├── frontend/                 # React PWA
│   ├── src/
│   │   ├── pages/            # CalendarPage, SchedulePage, AcademicHub, ExamsPage, TasksPage
│   │   ├── lib/              # useFirestoreCollection, hebrewCalendar, migrateLocal
│   │   ├── components/       # shared UI (ErrorBoundary, ...)
│   │   └── firebase.ts       # Firebase init and collection names
│   └── vite.config.ts        # PWA manifest and Workbox config
├── backend/                  # FastAPI service
│   ├── routers/              # /tasks, /agent
│   ├── agents/task_agent.py  # free-text → task parser
│   └── models.py, schemas.py # SQLAlchemy models and Pydantic schemas
├── docker-compose.yml        # Postgres and API for local development
├── firestore.rules
└── vercel.json
```

## Getting started

### Prerequisites
- Node.js 20.19+ or 22.12+ (required by Vite 8) and npm
- Python 3.12 (backend only)
- Docker (only for the local Postgres database)
- A Firebase project with Firestore and anonymous auth turned on

### 1. Environment variables

Copy the templates and fill in real values:

| File | Purpose |
|---|---|
| `.env.example` | A map of every cloud variable |
| `frontend/.env.example` → `frontend/.env` | Firebase keys and `VITE_API_BASE` (or set them in the Vercel project) |
| `backend/.env.example` → `backend/.env` | `DATABASE_URL`, CORS origins (or set them in Render or Railway) |

After you deploy, point the two parts at each other:
- set the backend `FRONTEND_ORIGINS` to the frontend URL, and keep `FRONTEND_ORIGIN_REGEX` for Vercel previews;
- set the frontend `VITE_API_BASE` to the API URL, with no trailing slash.

### 2. Run it

```bash
# database
docker compose up db

# backend at http://localhost:8000 (interactive docs at /docs)
cd backend && pip install -r requirements.txt && uvicorn main:app --reload --port 8000

# frontend at http://localhost:5173
cd frontend && npm install && npm run dev
```

To test on a phone on the same Wi-Fi, open `http://<your-lan-ip>:5173` (Vite listens on `0.0.0.0`). Then use **Share → Add to Home Screen** to install it.

## Deployment

| App | Directory | Host |
|---|---|---|
| React PWA | `frontend/` | [Vercel](https://vercel.com): set **Root Directory** to `frontend` |
| FastAPI | `backend/` | [Render](https://render.com) or [Railway](https://railway.app): set the root to `backend` |

Each push to `main` deploys the frontend to Vercel automatically.

## Roadmap

- [ ] Sign in with Google, with per-user data and stricter Firestore rules
- [ ] Push reminders before exams and deadlines
- [ ] A weighted grade calculator for each course
- [ ] Connect the web app to the backend task parser for a natural-language "quick add"

---

<div align="center">

Built by **[Linoy Surilov](https://github.com/linoysurilov)**

</div>
