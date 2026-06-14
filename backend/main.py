import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from config.settings import get_settings
from database import Base, SessionLocal, engine, migrate_schema
from routers import admin, algorithms, audit, detection, reports, search, stream, system, tickets, users, validation
from services import seed_database

settings = get_settings()
os.makedirs(settings.uploads_dir, exist_ok=True)

app = FastAPI(title="AIVI — AI Visual Inspection System", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(detection.router)
app.include_router(tickets.router)
app.include_router(algorithms.router)
app.include_router(stream.router)
app.include_router(admin.router)
app.include_router(reports.router)
app.include_router(validation.router)
app.include_router(system.router)
app.include_router(search.router)
app.include_router(audit.router)
app.include_router(users.router)

app.mount("/uploads", StaticFiles(directory=settings.uploads_dir), name="uploads")


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    migrate_schema()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "aivi"}
