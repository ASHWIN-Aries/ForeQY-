from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database.db import db_session
from app.database.schema import init_schema
from app.database.seed import seed_demo_data
from app.routes import auth, dashboard, cases, evidence, conversations, ai, timeline, notes, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    with db_session() as conn:
        init_schema(conn)
        seed_demo_data(conn)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Forensic Query AI — Evidence-grounded forensic investigation assistant.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(cases.router)
app.include_router(evidence.router)
app.include_router(conversations.router)
app.include_router(ai.router)
app.include_router(timeline.router)
app.include_router(notes.router)
app.include_router(admin.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "groq_configured": bool(settings.GROQ_API_KEY),
        "groq_model": settings.GROQ_MODEL,
    }
