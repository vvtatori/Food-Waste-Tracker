from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.database import getConnection
from app.main import app as api

root = Path(__file__).resolve().parent


@asynccontextmanager
async def lifespan(app):
    # This file is only used on Render. The migration is safe to run again.
    migration = root / "migrations" / "001_create_waste_entries.sql"
    with getConnection() as connection:
        connection.execute(migration.read_text(encoding="utf-8"))
    yield


app = FastAPI(title="Food Waste Tracker", lifespan=lifespan)
# Keep the same /api URLs that the frontend uses on EC2.
app.mount("/api", api)
app.mount("/", StaticFiles(directory=root / "public", html=True), name="frontend")
