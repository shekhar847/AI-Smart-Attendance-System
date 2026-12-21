import os
import asyncio
import logging
from datetime import datetime, timezone, timedelta

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config.database import Base, engine, SessionLocal
from app.config.db_migration import migrate_db

logger = logging.getLogger("uvicorn")

# =========================================================
# CREATE UPLOAD DIRECTORIES & RUN DB MIGRATIONS
# =========================================================

os.makedirs("uploads/students", exist_ok=True)
os.makedirs("uploads/temp", exist_ok=True)

import app.models  # Register all SQLAlchemy models in Base.metadata

Base.metadata.create_all(bind=engine)
migrate_db()

# Auto-seed admins
try:
    from app.models.admin_model import Admin
    from app.services.auth_service import hash_password
    db = SessionLocal()
    if not db.query(Admin).first():
        print("[INFO] No admins found, seeding default admins...")
        admins_to_seed = [
            {"name": "Administrator", "email": "admin@gmail.com", "password": "admin123"},
            {"name": "Shekhar", "email": "shekhar32542@gmail.com", "password": "admin123"},
        ]
        for data in admins_to_seed:
            admin = Admin(
                name=data["name"],
                email=data["email"],
                password=hash_password(data["password"])
            )
            db.add(admin)
        db.commit()
    db.close()
except Exception as e:
    print(f"[WARNING] Failed to auto-seed admins: {e}")


# =========================================================
# IMPORT ROUTERS
# =========================================================

from app.routes.student_routes import router as student_router
from app.routes.teacher_routes import router as teacher_router
from app.routes.attendance_routes import router as attendance_router
from app.routes.dashboard_routes import router as dashboard_router
from app.routes.report_routes import router as report_router
from app.routes.auth_routes import router as auth_router
from app.routes.admin_route import router as admin_router
from app.routes.alert_routes import router as alert_router

from app.routes import report_filter_route
from app.routes import monthly_report_route
from app.routes import best_student_route

from app.routes.cameras_routes import router as camera_router
from app.routes.notification_routes import router as notification_router

from app.services.alert_service import get_or_create_settings, run_scheduled_alert_check


# =========================================================
# FASTAPI APP
# =========================================================

app = FastAPI(
    title="AI Smart Attendance API",
    version="1.0.0",
    description="Backend API for AI Smart Attendance System"
)


# =========================================================
# BACKGROUND SCHEDULER FOR PARENT ALERTS AT CUTOFF TIME
# =========================================================

async def automated_cutoff_alert_scheduler():
    """
    Background worker that checks IST time every 15 seconds. Once configured cutoff_time
    (e.g. 09:20) is reached or passed, automatically sends alerts for any absent student
    who has not yet been notified today.
    """
    logger.info("[SCHEDULER] Automated Parent Alert Scheduler started (15s IST check).")

    while True:
        db = SessionLocal()
        try:
            result = await run_scheduled_alert_check(db)
            if result.get("alerts_sent") or result.get("failed"):
                logger.info(f"[SCHEDULER] Auto-Dispatch Result: {result}")
        except Exception as ex:
            logger.error(f"[SCHEDULER ERROR] Failed to check/trigger parent alerts: {ex}")
        finally:
            db.close()

        await asyncio.sleep(15)


@app.on_event("startup")
async def on_startup():
    asyncio.create_task(automated_cutoff_alert_scheduler())


# =========================================================
# CORS
# =========================================================

extra_origins = [
    o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()
]

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://ai-smart-attendance-system-red.vercel.app",
    "https://ai-smart-attendance-system-iota.vercel.app",
    *extra_origins,
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX", r"https?://.*"),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_private_network=True,
)

@app.middleware("http")
async def add_private_network_header(request, call_next):
    response = await call_next(request)
    response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response


# =========================================================
# INCLUDE ROUTERS
# =========================================================

app.include_router(student_router)
app.include_router(teacher_router)
app.include_router(attendance_router)
app.include_router(dashboard_router)
app.include_router(report_router)
app.include_router(auth_router)
from app.routes.behavioral_routes import router as behavioral_router

app.include_router(admin_router)
app.include_router(alert_router)
app.include_router(report_filter_route.router)
app.include_router(monthly_report_route.router)
app.include_router(best_student_route.router)

app.include_router(camera_router)
app.include_router(notification_router)
app.include_router(behavioral_router)


# =========================================================
# SERVE UPLOADED FILES
# =========================================================

app.mount(
    "/uploads",
    StaticFiles(directory="uploads"),
    name="uploads"
)


# =========================================================
# HOME
# =========================================================

@app.get("/")
def home():
    return {
        "message": "AI Smart Attendance Backend Running Successfully"
    }


# =========================================================
# HEALTH CHECK
# =========================================================

@app.get("/health")
def health():
    return {
        "status": "OK"
    }