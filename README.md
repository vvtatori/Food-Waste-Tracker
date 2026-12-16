# Food Waste Tracker

A web app for students in shared housing to record discarded food and see how much it costs. Users can add, edit, delete, sort and filter entries. The dashboard summarises the total cost, number of items wasted, and breakdowns by category and time period.

**Live app (Render):** [Open Food Waste Tracker](https://food-waste-tracker-jett.onrender.com)

## How it works

The React and TypeScript frontend calls a FastAPI REST API. FastAPI stores records in PostgreSQL and uses the separate Python package in `backend/analytics_lib/` to calculate the dashboard totals. Costs are stored as integer cents to avoid rounding errors. The weekly breakdown groups entries by the Monday of each week.

- `frontend/`: dashboard, entry form and saved entries.
- `backend/app/`: API routes, validation and database access.
- `backend/analytics_lib/`: reusable analytics functions.
- `backend/migrations/`: PostgreSQL table definition.
- `infra/render/`: Docker configuration for the final PaaS deployment.

| Method       | Local API route      | Purpose                             |
| ------------ | -------------------- | ----------------------------------- |
| GET          | `/health`            | Check that the API is running       |
| GET / POST   | `/entries`           | List or create entries              |
| PUT / DELETE | `/entries/{entryId}` | Update or remove an entry           |
| GET          | `/analytics/summary` | Get dashboard totals and breakdowns |

On Render, these routes have an `/api` prefix. For example, visit `/api/health` on the deployed site for a health check, or `/api/docs` for the interactive API documentation.

## Run locally (Windows PowerShell)

Use Python 3.14, Node.js 22.14 or newer in the 22.x series, and PostgreSQL. If you already have the local Docker database, start Docker Desktop and run `docker start food-waste-db`.

For a fresh setup, create a local PostgreSQL role and a database called `foodwaste`. Apply `backend/migrations/001_create_waste_entries.sql` to that database using PostgreSQL's query tool or `psql`. Use the same role and password in the backend environment variables below.

**Terminal 1, from the project root:**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "5432"
$env:DB_NAME = "foodwaste"
$env:DB_USER = "foodwaste"
$dbCredential = Get-Credential -UserName $env:DB_USER -Message "Enter your local PostgreSQL password"
$env:DB_PASSWORD = $dbCredential.GetNetworkCredential().Password
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

If your local PostgreSQL username differs, update `DB_USER`. The API is at <http://127.0.0.1:8000/docs>.

**Terminal 2, from the project root:**

```powershell
cd frontend
npm ci
npm run dev
```

Open <http://127.0.0.1:5173>. Keep database passwords out of Git and screenshots.

## Tests and CI

- **Python:** From `backend/`, install `requirements-dev.txt` and run `python -m pytest -q`. Before running database integration tests, create a separate `foodwaste_test` database, apply the same SQL migration there, and set `DB_NAME` to `foodwaste_test` in the test terminal. Do not point tests at Render Postgres.
- **Frontend:** From `frontend/`, run `npm run lint` and `npm run build`.
- **Browser:** With the local frontend and an API using the test database running, run `npx playwright install chromium` and `npx playwright test endToEnd/waste-flow.spec.ts` from `frontend/`.
- **GitHub Actions:** `.github/workflows/ci.yml` runs Python tests with a temporary PostgreSQL database and checks the frontend build and linting.

## Deployment

**Render is the final PaaS deployment.** Its Docker web service builds the React frontend and serves it alongside FastAPI at one public HTTPS address. The Render database connection is configured with environment variables, and `backend/render_app.py` applies the initial table migration on startup. The first Render deployment passed from `feature/render-paas`.

The earlier AWS EC2 deployment used Terraform for infrastructure and a separate GitHub Actions workflow for frontend delivery. Those files are retained for reference and do not control the Render service.
