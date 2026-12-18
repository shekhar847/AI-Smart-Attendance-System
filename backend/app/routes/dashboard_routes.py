from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timezone, timedelta

from app.config.database import get_db

from app.models.student_model import Student
from app.models.teacher_model import Teacher
from app.models.attendance_model import Attendance

IST = timezone(timedelta(hours=5, minutes=30))

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)


@router.get("/")
def dashboard(db: Session = Depends(get_db)):
    total_students = db.query(Student).count()
    total_teachers = db.query(Teacher).count()

    today = datetime.now(IST).date()

    present_today = (
        db.query(func.count(func.distinct(Attendance.student_id)))
        .filter(
            Attendance.date == today,
            Attendance.status.in_(["Present", "P", "CHECK-IN", "CHECK-OUT"]),
        )
        .scalar()
    ) or 0

    absent_today = max(0, total_students - present_today)

    return {
        "students": total_students,
        "teachers": total_teachers,
        "present": present_today,
        "absent": absent_today,
    }
