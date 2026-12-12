import json
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import EmergencyAlert
from app.schemas import (
    EmergencyAlertRequest,
    EmergencyAlertResponse,
    GuardianUpdateRequest,
)
from app.services.community_service import get_or_create_user

router = APIRouter(prefix="/api/emergency", tags=["emergency"])


@router.post("/alert", response_model=EmergencyAlertResponse)
def trigger_emergency_alert(req: EmergencyAlertRequest, db: Session = Depends(get_db)):
    user = get_or_create_user(db, req.user_id)

    whatsapp_preview = (
        f"🚨 *ScamKavach Emergency Alert* 🚨\n"
        f"{user.display_name} may be on an active SCAM / 'Digital Arrest' call right now.\n"
        f"Please call them immediately and tell them to hang up.\n"
        f"Indian Helpline: 1930 | cybercrime.gov.in"
    )
    sms_preview = (
        f"URGENT ScamKavach Alert: {user.display_name} triggered a Scam Call SOS. "
        f"Call them now to help hang up. Cyber Helpline: 1930."
    )

    alert = EmergencyAlert(
        user_id=user.id,
        guardian_name=user.guardian_name,
        guardian_phone=user.guardian_phone,
        triage_answers=json.dumps({
            "claims_authority": req.claims_authority,
            "forces_secrecy_or_stay": req.forces_secrecy_or_stay,
            "demands_money_otp_screen": req.demands_money_otp_screen,
        }),
        alert_message=whatsapp_preview,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)

    return EmergencyAlertResponse(
        alert_id=alert.id,
        guardian_name=user.guardian_name,
        guardian_phone=user.guardian_phone,
        whatsapp_preview=whatsapp_preview,
        sms_preview=sms_preview,
    )


@router.put("/guardian")
def update_guardian(req: GuardianUpdateRequest, db: Session = Depends(get_db)):
    user = get_or_create_user(db, req.user_id)
    user.guardian_name = req.guardian_name.strip()
    user.guardian_phone = req.guardian_phone.strip()
    db.commit()
    db.refresh(user)
    return {
        "user_id": user.id,
        "guardian_name": user.guardian_name,
        "guardian_phone": user.guardian_phone,
    }
