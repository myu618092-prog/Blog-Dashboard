# FastAPI PostgreSQL React Blog App

A deployable multi-author blog built with Python, FastAPI, PostgreSQL, and React.

## Stack

- Backend: FastAPI, SQLAlchemy, Pydantic Settings
- Database: PostgreSQL
- Frontend: React, Vite, TypeScript
- Deployment: Docker Compose

## Quick Start

Start the full stack:

```powershell
docker compose up --build
```

Open:

- Frontend: `http://localhost:3000`
- Backend API docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

## Local Development

Start only PostgreSQL:

```powershell
docker compose up -d db
```

Run the backend from source:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m app.main
```

Run the frontend from source in another terminal:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

## API

- `GET /health` - service health check
- `POST /auth/register` - create an author account
- `POST /auth/login` - return a bearer token
- `GET /auth/me` - current author profile
- `GET /posts` - published posts
- `GET /posts/{slug}` - published post detail
- `GET /authors/{username}/posts` - published posts by author
- `GET /me/posts` - current author's posts
- `POST /me/posts` - create a post
- `PATCH /me/posts/{post_id}` - update a post owned by the current author
- `DELETE /me/posts/{post_id}` - delete a post owned by the current author

The backend reads `DATABASE_URL` from the environment. The default is:

```text
postgresql+psycopg://postgres:postgres@localhost:55432/blog_app
```

Set a strong `JWT_SECRET_KEY` before production deployment.
