import asyncio
import logging
import re
import smtplib
from email.message import EmailMessage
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
            smtp_host="smtp.gmail.com",
            smtp_port=587,
            email_subject="Attendance Alert: {student_name} Marked Absent",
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


def _send_email_sync(
    smtp_host: str,
    smtp_port: int,
    smtp_email: str,
    smtp_password: str,
    recipient_email: str,
    subject: str,
    body: str,
) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"AI Smart Attendance <{smtp_email}>"
    msg["To"] = recipient_email
    msg.set_content(body)
    msg.add_alternative(
        f"""
        <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;color:#0f172a;">
          <div style="display:inline-block;padding:6px 12px;border-radius:8px;background:#a7d96b;color:#0f172a;font-weight:800;font-size:12px;margin-bottom:16px;">
            SmartAttend OS • Parent Alert
          </div>
          <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">{subject}</h2>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">{body}</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />
          <p style="margin:0;font-size:11px;color:#64748b;">Automated notification from AI Smart Attendance System.</p>
        </div>
        """,
        subtype="html",
    )

    if smtp_port == 465:
        with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=15) as server:
            server.login(smtp_email, smtp_password)
            server.send_message(msg)
    else:
        with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(smtp_email, smtp_password)
            server.send_message(msg)


async def _send_via_email(
    recipient: str, subject: str, message: str, settings: AlertSetting
) -> tuple[str, str]:
    smtp_host = (settings.smtp_host or "smtp.gmail.com").strip()
    smtp_port = int(settings.smtp_port or 587)
    smtp_email = (settings.smtp_email or "").strip()
    smtp_password = (settings.smtp_password or "").strip()

    if not smtp_email or not smtp_password:
        return (
            "FAILED",
            "Missing Sender Email or App Password in Email (SMTP) settings.",
        )

    if "@" not in recipient or "." not in recipient.split("@")[-1]:
        return ("FAILED", f"Invalid recipient email address: '{recipient}'.")

    email_subject = (subject or settings.email_subject or "Attendance Alert").strip()

    try:
        await asyncio.to_thread(
            _send_email_sync,
            smtp_host,
            smtp_port,
            smtp_email,
            smtp_password,
            recipient,
            email_subject,
            message,
        )
        logger.info(f"[ALERT SERVICE] Email sent successfully to {recipient}")
        return ("SENT", f"Email sent successfully to {recipient}")
    except smtplib.SMTPAuthenticationError:
        return (
            "FAILED",
            "SMTP Authentication failed. For Gmail, use a 16-character App Password (Google Account -> Security -> App Passwords).",
        )
    except Exception as e:
        err_msg = f"Email SMTP error: {str(e)}"
        logger.error(f"[ALERT SERVICE] {err_msg}")
        return ("FAILED", err_msg)


async def send_message(
    recipient: str,
    message: str,
    channel: str,
    settings: AlertSetting,
    subject: str = None,
) -> tuple[str, str]:
    """
    Sends SMS, WhatsApp, or Email using configured provider (twilio, fast2sms, email, or mock).
    Returns tuple: (status, info_message)
    """
    if not recipient or not recipient.strip():
        return ("FAILED", "No parent phone number or email provided")

    target = recipient.strip()
    configured_provider = (settings.provider or "mock").strip().lower()
    requested_channel = (channel or configured_provider or "mock").strip().lower()

    if requested_channel == "email" or configured_provider == "email":
        return await _send_via_email(target, subject, message, settings)

    if configured_provider == "fast2sms":
        return await _send_via_fast2sms(target, message, settings)

    if configured_provider in ["twilio", "sms", "whatsapp"]:
        return await _send_via_twilio(target, message, requested_channel, settings)

    # Simulated Mock Provider Fallback
    logger.info(f"[SIMULATED {requested_channel.upper()} ALERT] Sent to {target}: {message}")
    return (
        "SIMULATED",
        f"Simulated {requested_channel.upper()} alert recorded (Mock Mode - select Email, Twilio, or Fast2SMS for real delivery)",
    )


def should_trigger_auto_alerts(cutoff_time: str, now_ist: datetime = None) -> bool:
    """Return True if current IST time is within 0..180 minutes after cutoff_time."""
    if not cutoff_time or ":" not in cutoff_time:
        return False
    try:
        parts = cutoff_time.strip().split(":")
        cutoff_minutes = int(parts[0]) * 60 + int(parts[1])
    except (ValueError, IndexError):
        return False

    now = now_ist or datetime.now(IST)
    now_minutes = now.hour * 60 + now.minute
    diff = now_minutes - cutoff_minutes
    return 0 <= diff <= 180


async def check_and_trigger_absent_alerts(
    db: Session,
    target_date: date = None,
    skip_failed_today: bool = False,
) -> dict:
    """
    Checks attendance records for target_date (default today IST).
    Identifies absent students and sends parent alerts via SMS, WhatsApp, or Email.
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
    provider = (settings.provider or "mock").strip().lower()
    is_mock = provider == "mock"
    is_email = provider == "email"

    for student in all_students:
        if student.id in present_student_ids:
            continue

        if is_email:
            recipient = (student.parent_email or student.email or "").strip()
        else:
            recipient = (student.parent_phone or "").strip()
            if not recipient and is_mock:
                recipient = "+919876543210"

        existing_log = (
            db.query(AlertLog)
            .filter(
                AlertLog.student_id == student.id,
                AlertLog.sent_at >= datetime.combine(target_date, datetime.min.time()),
            )
            .order_by(AlertLog.sent_at.desc())
            .first()
        )

        skip_statuses = ["SENT", "SIMULATED", "FAILED"] if skip_failed_today else ["SENT", "SIMULATED"]
        if existing_log and existing_log.status in skip_statuses:
            skipped_count += 1
            continue

        parent_name = student.parent_name or "Parent/Guardian"
        format_vars = {
            "student_name": student.name,
            "roll": student.roll,
            "date": date_str,
            "parent_name": parent_name,
            "cutoff_time": settings.cutoff_time,
        }
        message_body = settings.message_template.format(**format_vars)
        subject_line = (
            settings.email_subject or "Attendance Alert: {student_name} Marked Absent"
        ).format(**format_vars)

        status, info = await send_message(
            recipient,
            message_body,
            provider,
            settings,
            subject=subject_line,
        )

        alert_log = AlertLog(
            student_id=student.id,
            student_name=student.name,
            roll=student.roll,
            parent_phone=recipient or ("Missing Email" if is_email else "Missing Phone"),
            channel=provider,
            status=status,
            message=message_body if status != "FAILED" else f"[{info}] {message_body}",
            sent_at=datetime.now(IST).replace(tzinfo=None),
        )
        db.add(alert_log)

        notif = Notification(
            title=f"Parent Alert ({student.name})",
            message=f"Absent alert ({provider.upper()}) for {student.name} ({recipient or 'Missing'}): {status} - {info}",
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


async def run_scheduled_alert_check(db: Session) -> dict:
    """Checks whether cutoff_time has been reached today in IST and dispatches pending absent alerts."""
    now_ist = datetime.now(IST)
    setting = get_or_create_settings(db)
    if not setting.enabled:
        return {"status": "skipped", "reason": "disabled"}

    if not should_trigger_auto_alerts(setting.cutoff_time, now_ist):
        return {
            "status": "waiting",
            "now_ist": now_ist.strftime("%H:%M"),
            "cutoff_time": setting.cutoff_time,
        }

    return await check_and_trigger_absent_alerts(
        db,
        target_date=now_ist.date(),
        skip_failed_today=True,
    )
