import logging
import re
from datetime import datetime, date, timezone, timedelta
import httpx

from sqlalchemy.orm import Session
from app.models.student_model import Student
from app.models.attendance_model import Attendance
from app.models.notification_model import Notification
from app.models.alert_model import AlertSetting, AlertLog

logger = logging.getLogger("uvicorn")
IST = timezone(timedelta(hours=5, minutes=30))


def get_or_create_settings(db: Session) -> AlertSetting:
    setting = db.query(AlertSetting).first()
    if not setting:
        setting = AlertSetting(
            enabled=True,
            cutoff_time="09:00",
            provider="mock",
            message_template=(
                "Dear Parent, your child {student_name} (Roll: {roll}) is marked ABSENT "
                "today ({date}). Please contact administration if unexpected."
            ),
        )
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


def _normalize_e164(phone: str) -> str:
    cleaned = re.sub(r"[\s\-()]", "", phone.strip())
    if cleaned.startswith("whatsapp:"):
        cleaned = cleaned[len("whatsapp:"):]
    if not cleaned.startswith("+") and len(cleaned) == 10 and cleaned.isdigit():
        cleaned = f"+91{cleaned}"
    return cleaned


async def _send_via_twilio(
    phone_clean: str, message: str, channel: str, settings: AlertSetting
) -> tuple[str, str]:
    account_sid = (settings.account_sid or "").strip()
    auth_token = (settings.auth_token or "").strip()
    from_raw = (settings.from_number or "").strip()

    if not account_sid or not auth_token or not from_raw:
        return (
            "FAILED",
            "Missing Twilio Account SID, Auth Token, or Sender Number in Gateway Credentials.",
        )

    if not account_sid.startswith("AC"):
        return (
            "FAILED",
            "Invalid Twilio Account SID (must start with 'AC', not an email address).",
        )

    use_whatsapp = channel == "whatsapp" or from_raw.startswith("whatsapp:")
    from_num = _normalize_e164(from_raw)
    to_num = _normalize_e164(phone_clean)

    if use_whatsapp:
        from_num = f"whatsapp:{from_num}"
        to_num = f"whatsapp:{to_num}"

    twilio_url = f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Messages.json"
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                twilio_url,
                data={"From": from_num, "To": to_num, "Body": message},
                auth=(account_sid, auth_token),
                timeout=15.0,
            )
        if resp.status_code in [200, 201]:
            logger.info(f"[ALERT SERVICE] Successfully sent {channel.upper()} via Twilio to {to_num}")
            return ("SENT", f"Message sent via Twilio to {to_num}")

        detail = resp.text
        try:
            detail = resp.json().get("message") or detail
        except Exception:
            pass
        err_msg = f"Twilio Error ({resp.status_code}): {detail}"
        logger.error(f"[ALERT SERVICE] {err_msg}")
        return ("FAILED", err_msg)
    except Exception as e:
        err_msg = f"Twilio network error: {str(e)}"
        logger.error(f"[ALERT SERVICE] {err_msg}")
        return ("FAILED", err_msg)


async def _send_via_fast2sms(
    phone_clean: str, message: str, settings: AlertSetting
) -> tuple[str, str]:
    api_key = (settings.api_key or settings.auth_token or "").strip()
    if not api_key:
        return ("FAILED", "Missing Fast2SMS API Key in Gateway Credentials.")

    digits = re.sub(r"\D", "", phone_clean)
    if len(digits) > 10 and digits.startswith("91"):
        digits = digits[-10:]
    if len(digits) != 10:
        return ("FAILED", f"Fast2SMS requires a 10-digit Indian mobile number (got '{phone_clean}').")

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                "https://www.fast2sms.com/dev/bulkV2",
                headers={"authorization": api_key, "Content-Type": "application/json"},
                json={"route": "q", "message": message, "flash": 0, "numbers": digits},
                timeout=15.0,
            )
        data = resp.json() if resp.headers.get("content-type", "").startswith("application/json") else {}
        if resp.status_code == 200 and data.get("return") is True:
            logger.info(f"[ALERT SERVICE] Successfully sent SMS via Fast2SMS to {digits}")
            return ("SENT", f"SMS sent via Fast2SMS to {digits}")

        err_msg = f"Fast2SMS Error ({resp.status_code}): {data.get('message') or resp.text}"
        logger.error(f"[ALERT SERVICE] {err_msg}")
        return ("FAILED", err_msg)
    except Exception as e:
        err_msg = f"Fast2SMS network error: {str(e)}"
        logger.error(f"[ALERT SERVICE] {err_msg}")
        return ("FAILED", err_msg)


async def send_message(
    phone: str, message: str, channel: str, settings: AlertSetting
) -> tuple[str, str]:
    """
    Sends SMS or WhatsApp message using configured provider (twilio, fast2sms, or mock).
    Returns tuple: (status, info_message)
    """
    if not phone or not phone.strip():
        return ("FAILED", "No parent phone number provided")

    phone_clean = phone.strip()
    configured_provider = (settings.provider or "mock").strip().lower()
    requested_channel = (channel or configured_provider or "mock").strip().lower()

    if configured_provider == "fast2sms":
        return await _send_via_fast2sms(phone_clean, message, settings)

    if configured_provider in ["twilio", "sms", "whatsapp"]:
        return await _send_via_twilio(phone_clean, message, requested_channel, settings)

    # Simulated Mock Provider Fallback
    logger.info(f"[SIMULATED {requested_channel.upper()} ALERT] Sent to {phone_clean}: {message}")
    return (
        "SIMULATED",
        f"Simulated {requested_channel.upper()} alert recorded (Mock Mode - switch Gateway Provider to Twilio or Fast2SMS for real SMS)",
    )


async def check_and_trigger_absent_alerts(db: Session, target_date: date = None) -> dict:
    """
    Checks attendance records for target_date (default today IST).
    Identifies absent students and sends parent alerts.
    """
    if target_date is None:
        target_date = datetime.now(IST).date()

    settings = get_or_create_settings(db)
    if not settings.enabled:
        return {
            "status": "skipped",
            "message": "Automated Parent Alerts are currently disabled in settings.",
            "reason": "Automated Parent Alerts are currently disabled in settings",
        }

    date_str = target_date.strftime("%d-%b-%Y")

    all_students = db.query(Student).all()
    if not all_students:
        return {"status": "success", "alerts_sent": 0, "message": "No registered students found"}

    today_records = db.query(Attendance).filter(Attendance.date == target_date).all()
    present_student_ids = {
        rec.student_id
        for rec in today_records
        if rec.status in ["Present", "P", "CHECK-IN", "CHECK-OUT"]
    }

    sent_count = 0
    skipped_count = 0
    failed_count = 0
    is_mock = (settings.provider or "mock").strip().lower() == "mock"

    for student in all_students:
        if student.id in present_student_ids:
            continue

        parent_phone = (student.parent_phone or "").strip()
        if not parent_phone and is_mock:
            parent_phone = "+919876543210"

        existing_log = (
            db.query(AlertLog)
            .filter(
                AlertLog.student_id == student.id,
                AlertLog.sent_at >= datetime.combine(target_date, datetime.min.time()),
            )
            .first()
        )

        if existing_log and existing_log.status in ["SENT", "SIMULATED"]:
            skipped_count += 1
            continue

        parent_name = student.parent_name or "Parent/Guardian"
        message_body = settings.message_template.format(
            student_name=student.name,
            roll=student.roll,
            date=date_str,
            parent_name=parent_name,
            cutoff_time=settings.cutoff_time,
        )

        status, info = await send_message(parent_phone, message_body, settings.provider, settings)

        alert_log = AlertLog(
            student_id=student.id,
            student_name=student.name,
            roll=student.roll,
            parent_phone=parent_phone or "Missing",
            channel=settings.provider,
            status=status,
            message=f"{message_body}" if status != "FAILED" else f"[{info}] {message_body}",
            sent_at=datetime.utcnow(),
        )
        db.add(alert_log)

        notif = Notification(
            title=f"Parent Alert ({student.name})",
            message=f"Absent alert ({settings.provider.upper()}) for {student.name} ({parent_phone or 'No Phone'}): {status} - {info}",
            type="alert",
        )
        db.add(notif)

        if status in ["SENT", "SIMULATED"]:
            sent_count += 1
        else:
            failed_count += 1

    db.commit()

    total_absent = len(all_students) - len(present_student_ids)
    return {
        "status": "success",
        "date": date_str,
        "total_absent_detected": total_absent,
        "alerts_sent": sent_count,
        "skipped_already_sent": skipped_count,
        "failed": failed_count,
        "message": f"Absent check complete ({date_str}): {sent_count} dispatched, {failed_count} failed, {skipped_count} already sent.",
    }
