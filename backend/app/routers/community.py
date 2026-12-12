import hashlib
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Appeal, User
from app.schemas import (
    AppealRequest,
    AppealResponse,
    CommunityReportRequest,
    CommunityReportResponse,
)
from app.services.community_service import (
    approve_campaign_as_moderator,
    build_campaign_graph,
    compute_user_level_and_badges,
    get_moderator_queue,
    get_or_create_user,
    get_scam_weather,
    get_user_redemptions,
    redeem_gift_card,
    submit_community_report,
)

router = APIRouter(prefix="/api/community", tags=["community"])


@router.post("/report", response_model=CommunityReportResponse)
def report_scam(req: CommunityReportRequest, db: Session = Depends(get_db)):
    return submit_community_report(db, req)


@router.get("/graph")
def get_campaign_graph(db: Session = Depends(get_db)):
    return build_campaign_graph(db)


@router.post("/appeal", response_model=AppealResponse)
def submit_appeal(req: AppealRequest, db: Session = Depends(get_db)):
    appeal = Appeal(
        campaign_id=req.campaign_id,
        entity_value=req.entity_value.strip(),
        requester_name=req.requester_name.strip(),
        requester_contact=req.requester_contact.strip(),
        reason=req.reason.strip(),
        status="under_review",
    )
    db.add(appeal)
    db.commit()
    db.refresh(appeal)

    return AppealResponse(
        appeal_id=appeal.id,
        status=appeal.status,
        message_en=f"Appeal #{appeal.id} logged for review. Public labels remain 'Community Reported Pattern' while reviewed.",
        message_hi=f"आपकी अपील #{appeal.id} समीक्षा के लिए दर्ज कर ली गई है।",
    )


@router.get("/user/{user_id}")
def get_user_profile(user_id: str, db: Session = Depends(get_db)):
    user = get_or_create_user(db, user_id)
    progression = compute_user_level_and_badges(user)
    return {
        "user_id": user.id,
        "display_name": user.display_name,
        "kavach_points": user.kavach_points,
        "pending_points": user.pending_points,
        "guardian_name": user.guardian_name,
        "guardian_phone": user.guardian_phone,
        **progression,
    }


@router.get("/moderator/queue")
def moderator_queue(db: Session = Depends(get_db)):
    return {"queue": get_moderator_queue(db)}


@router.post("/moderator/approve/{campaign_id}")
def moderator_approve(campaign_id: int, db: Session = Depends(get_db)):
    return approve_campaign_as_moderator(db, campaign_id)


@router.get("/weather")
def scam_weather(db: Session = Depends(get_db)):
    return get_scam_weather(db)


class RedeemRequest(BaseModel):
    user_id: str
    brand: str
    points_cost: int


@router.post("/redeem")
def redeem_points(req: RedeemRequest, db: Session = Depends(get_db)):
    return redeem_gift_card(db, req.user_id, req.brand, req.points_cost)


@router.get("/redemptions/{user_id}")
def list_redemptions(user_id: str, db: Session = Depends(get_db)):
    return {"redemptions": get_user_redemptions(db, user_id)}


class DemoPointsRequest(BaseModel):
    user_id: str
    points: int = 100


@router.post("/demo/add-points")
def add_demo_points(req: DemoPointsRequest, db: Session = Depends(get_db)):
    """Demo/testing helper to top up confirmed Kavach Points for testing gift card redemption."""
    user = get_or_create_user(db, req.user_id)
    added = max(1, min(req.points, 500))
    user.kavach_points += added
    db.commit()
    db.refresh(user)
    return {"user_id": user.id, "kavach_points": user.kavach_points, "added": added}


def _hash_password(password: str) -> str:
    return hashlib.sha256(f"scamkavach_salt::{password}".encode("utf-8")).hexdigest()


def _ensure_auth_columns(db: Session) -> None:
    """Safely add mobile/password_hash columns if upgrading an existing SQLite DB."""
    try:
        cols = [row[1] for row in db.execute(text("PRAGMA table_info(users)")).fetchall()]
        if "mobile" not in cols:
            db.execute(text("ALTER TABLE users ADD COLUMN mobile VARCHAR(20)"))
        if "password_hash" not in cols:
            db.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(128)"))
        db.commit()
    except Exception:
        db.rollback()


DEMO_ACCOUNTS = {
    "9876543210": {"user_id": "demo_user_a", "display_name": "Demo User A", "password": "Kavach@123"},
    "9123456780": {"user_id": "demo_user_b", "display_name": "Demo User B", "password": "Kavach@123"},
}


class RegisterRequest(BaseModel):
    mobile: str = Field(..., min_length=10, max_length=15)
    password: str = Field(..., min_length=4, max_length=100)
    display_name: str = Field(default="Kavach User", min_length=2, max_length=100)


class LoginRequest(BaseModel):
    mobile: str = Field(..., min_length=10, max_length=15)
    password: str = Field(..., min_length=4, max_length=100)


@router.post("/auth/register")
def register_user(req: RegisterRequest, db: Session = Depends(get_db)):
    _ensure_auth_columns(db)
    mobile_clean = "".join(ch for ch in req.mobile if ch.isdigit())[-10:]
    if len(mobile_clean) != 10:
        raise HTTPException(status_code=400, detail="Please enter a valid 10-digit mobile number.")

    existing = db.query(User).filter(User.mobile == mobile_clean).first()
    if existing:
        raise HTTPException(status_code=409, detail="Mobile number already registered. Please log in.")

    user_id = f"user_{mobile_clean}"
    user = User(
        id=user_id,
        display_name=req.display_name.strip(),
        mobile=mobile_clean,
        password_hash=_hash_password(req.password),
        kavach_points=0,
        pending_points=0,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"user_id": user.id, "display_name": user.display_name, "mobile": user.mobile}


@router.post("/auth/login")
def login_user(req: LoginRequest, db: Session = Depends(get_db)):
    _ensure_auth_columns(db)
    mobile_clean = "".join(ch for ch in req.mobile if ch.isdigit())[-10:]
    if len(mobile_clean) != 10:
        raise HTTPException(status_code=400, detail="Please enter a valid 10-digit mobile number.")

    # Support built-in demo credentials seamlessly
    if mobile_clean in DEMO_ACCOUNTS and req.password == DEMO_ACCOUNTS[mobile_clean]["password"]:
        demo_info = DEMO_ACCOUNTS[mobile_clean]
        user = get_or_create_user(db, demo_info["user_id"], demo_info["display_name"])
        if not user.mobile:
            user.mobile = mobile_clean
            user.password_hash = _hash_password(req.password)
            db.commit()
            db.refresh(user)
        return {"user_id": user.id, "display_name": user.display_name, "mobile": mobile_clean}

    user = db.query(User).filter(User.mobile == mobile_clean).first()
    if not user or user.password_hash != _hash_password(req.password):
        raise HTTPException(status_code=401, detail="Invalid mobile number or password.")

    return {"user_id": user.id, "display_name": user.display_name, "mobile": user.mobile}
