import hashlib
import secrets
from datetime import datetime, timezone
from urllib.parse import urlparse

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Campaign, ReportEntity, RewardRedemption, ScamReport, User
from app.schemas import CommunityMatchItem, CommunityReportRequest, CommunityReportResponse
from app.services.pii_masker import normalize_phone


CATEGORY_TITLES = {
    "digital_arrest": "Digital Arrest / Authority Impersonation",
    "customs_parcel": "Customs / Courier Parcel Extortion",
    "electricity_kyc": "Electricity / Bank KYC Disconnection",
    "apk_malware": "Malicious APK Banking Trojan",
    "upi_qr_fraud": "Fraudulent UPI / QR Payment Request",
    "other": "Suspicious Scam Pattern",
}


def compute_content_hash(text: str) -> str:
    normalized = " ".join(text.lower().split())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def get_or_create_user(db: Session, user_id: str, display_name: str | None = None) -> User:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        user = User(
            id=user_id,
            display_name=display_name or f"Kavach User ({user_id[-4:]})",
            kavach_points=0,
            pending_points=0,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def _normalize_url_entity(raw_url: str) -> str:
    val = raw_url.strip().lower()
    if not val.startswith(("http://", "https://")):
        val_with_scheme = f"http://{val}"
    else:
        val_with_scheme = val
    parsed = urlparse(val_with_scheme)
    host = parsed.netloc or val
    path = parsed.path.rstrip("/")
    return f"{host}{path}" if path else host


def _collect_normalized_entities(phones: list[str], upi_ids: list[str], urls: list[str]) -> list[tuple[str, str]]:
    items: list[tuple[str, str]] = []
    seen = set()

    for p in phones:
        norm = normalize_phone(p)
        if len(norm) == 10 and ("phone", norm) not in seen:
            seen.add(("phone", norm))
            items.append(("phone", norm))

    for u in upi_ids:
        norm = u.strip().lower()
        if "@" in norm and ("upi", norm) not in seen:
            seen.add(("upi", norm))
            items.append(("upi", norm))

    for url in urls:
        norm = _normalize_url_entity(url)
        if norm and ("url", norm) not in seen:
            seen.add(("url", norm))
            items.append(("url", norm))

    return items


def find_community_matches(
    db: Session,
    phones: list[str],
    upi_ids: list[str],
    urls: list[str],
) -> list[CommunityMatchItem]:
    entities = _collect_normalized_entities(phones, upi_ids, urls)
    if not entities:
        return []

    values = [val for _, val in entities]
    matched_rows = (
        db.query(ReportEntity)
        .filter(ReportEntity.entity_value.in_(values))
        .all()
    )
    if not matched_rows:
        return []

    campaign_entities: dict[int, set[str]] = {}
    for row in matched_rows:
        campaign_entities.setdefault(row.campaign_id, set()).add(row.entity_value)

    campaigns = (
        db.query(Campaign)
        .filter(Campaign.id.in_(list(campaign_entities.keys())))
        .all()
    )

    results: list[CommunityMatchItem] = []
    for camp in campaigns:
        results.append(
            CommunityMatchItem(
                campaign_id=camp.id,
                title=camp.title,
                category=camp.category,
                status=camp.status,
                public_label="Community Reported Pattern",
                report_count=camp.report_count,
                matched_entities=sorted(campaign_entities.get(camp.id, set())),
            )
        )
    results.sort(key=lambda c: c.report_count, reverse=True)
    return results


def submit_community_report(db: Session, req: CommunityReportRequest) -> CommunityReportResponse:
    user = get_or_create_user(db, req.user_id)

    # 1. Duplicate submission check (same user + same content hash)
    existing_dup = (
        db.query(ScamReport)
        .filter(ScamReport.user_id == req.user_id, ScamReport.content_hash == req.content_hash)
        .first()
    )
    if existing_dup:
        raise HTTPException(
            status_code=409,
            detail="You have already submitted this exact scam report.",
        )

    # 2. Daily submission cap check
    now_utc = datetime.now(timezone.utc)
    start_of_day = now_utc.replace(hour=0, minute=0, second=0, microsecond=0)
    today_count = (
        db.query(func.count(ScamReport.id))
        .filter(ScamReport.user_id == req.user_id, ScamReport.created_at >= start_of_day)
        .scalar()
        or 0
    )
    if today_count >= settings.MAX_DAILY_REPORTS:
        raise HTTPException(
            status_code=429,
            detail=f"Daily limit reached ({settings.MAX_DAILY_REPORTS} reports/day). Please try again tomorrow.",
        )

    # 3. Extract & normalize entities and find matching campaign
    entities = _collect_normalized_entities(req.phones, req.upi_ids, req.urls)
    entity_values = [val for _, val in entities]

    campaign = None
    if entity_values:
        matched_entity = (
            db.query(ReportEntity)
            .filter(ReportEntity.entity_value.in_(entity_values))
            .first()
        )
        if matched_entity:
            campaign = db.query(Campaign).filter(Campaign.id == matched_entity.campaign_id).first()

    if campaign is None:
        title = CATEGORY_TITLES.get(req.category, "Suspicious Scam Pattern")
        campaign = Campaign(
            title=title,
            category=req.category,
            status="pending",
            public_label="Community Reported Pattern",
            report_count=0,
        )
        db.add(campaign)
        db.flush()

    # 4. Create report and award 2 pending Kavach Points
    report = ScamReport(
        user_id=user.id,
        campaign_id=campaign.id,
        content_hash=req.content_hash,
        masked_summary=req.masked_summary[:500],
        category=req.category,
        verdict=req.verdict,
        points_status="pending",
        bonus_awarded=False,
    )
    db.add(report)
    db.flush()

    for etype, evalue in entities:
        db.add(
            ReportEntity(
                report_id=report.id,
                campaign_id=campaign.id,
                entity_type=etype,
                entity_value=evalue,
                public_label="Community Reported Pattern",
            )
        )

    campaign.report_count = (campaign.report_count or 0) + 1
    user.pending_points += 2
    pending_awarded = 2
    confirmed_bonus_for_current_user = 0

    # 5. Check independent user threshold for Community Confirmation
    distinct_users = (
        db.query(func.count(func.distinct(ScamReport.user_id)))
        .filter(ScamReport.campaign_id == campaign.id)
        .scalar()
        or 0
    )

    if distinct_users >= settings.COMMUNITY_CONFIRM_THRESHOLD:
        if campaign.moderator_approved:
            campaign.status = "community_confirmed"
            unrewarded_reports = (
                db.query(ScamReport)
                .filter(ScamReport.campaign_id == campaign.id, ScamReport.bonus_awarded.is_(False))
                .all()
            )
            for rep in unrewarded_reports:
                rep.bonus_awarded = True
                rep.points_status = "confirmed"
                rep_user = db.query(User).filter(User.id == rep.user_id).first()
                if rep_user:
                    rep_user.kavach_points += 20
                    if rep_user.pending_points >= 2:
                        rep_user.pending_points -= 2
                    if rep_user.id == user.id:
                        confirmed_bonus_for_current_user += 20
        else:
            campaign.status = "awaiting_moderator"

    db.commit()
    db.refresh(user)
    db.refresh(campaign)

    if campaign.status == "community_confirmed":
        msg_en = (
            f"Report linked to Campaign #{campaign.id} ({campaign.public_label}). "
            f"Cluster is Community Confirmed! +20 Kavach Points awarded."
        )
        msg_hi = (
            f"आपकी रिपोर्ट कैंपेन #{campaign.id} से जुड़ गई है। "
            f"यह पैटर्न अब 'कम्युनिटी कन्फर्म्ड' है! आपको +20 कवच पॉइंट्स मिले।"
        )
    elif campaign.status == "awaiting_moderator":
        msg_en = (
            f"Report linked to Campaign #{campaign.id} ({campaign.public_label}). "
            f"{distinct_users} independent reports reached! Held for moderator approval (+2 pending pts)."
        )
        msg_hi = (
            f"रिपोर्ट कैंपेन #{campaign.id} से जुड़ गई है। "
            f"{distinct_users} अलग रिपोर्ट पूरी हो गईं — मॉडरेटर मंज़ूरी बाकी है (+2 पेंडिंग पॉइंट्स)।"
        )
    else:
        msg_en = (
            f"Report submitted to Campaign #{campaign.id} ({campaign.public_label}). "
            f"+2 pending Kavach Points added. Confirms after {settings.COMMUNITY_CONFIRM_THRESHOLD} independent reports + moderator approval."
        )
        msg_hi = (
            f"रिपोर्ट कैंपेन #{campaign.id} में दर्ज हो गई है। +2 पेंडिंग कवच पॉइंट्स मिले। "
            f"{settings.COMMUNITY_CONFIRM_THRESHOLD} अलग रिपोर्ट व मॉडरेटर मंज़ूरी पर +20 पॉइंट्स मिलेंगे।"
        )

    return CommunityReportResponse(
        report_id=report.id,
        campaign_id=campaign.id,
        campaign_status=campaign.status,
        public_label=campaign.public_label,
        pending_points_awarded=pending_awarded,
        confirmed_bonus_awarded=confirmed_bonus_for_current_user,
        total_kavach_points=user.kavach_points,
        total_pending_points=user.pending_points,
        message_en=msg_en,
        message_hi=msg_hi,
    )


def build_campaign_graph(db: Session) -> dict:
    campaigns = db.query(Campaign).order_by(Campaign.id.desc()).all()
    reports = db.query(ScamReport).order_by(ScamReport.id.desc()).all()
    entities = db.query(ReportEntity).all()

    nodes: list[dict] = []
    links: list[dict] = []
    added_node_ids: set[str] = set()
    added_links: set[tuple[str, str]] = set()

    for camp in campaigns:
        nid = f"camp_{camp.id}"
        added_node_ids.add(nid)
        nodes.append({
            "id": nid,
            "label": camp.title,
            "type": "campaign",
            "campaign_id": camp.id,
            "status": camp.status,
            "public_label": "Community Reported Pattern",
            "category": camp.category,
            "report_count": camp.report_count,
        })

    for rep in reports:
        rid = f"rep_{rep.id}"
        added_node_ids.add(rid)
        nodes.append({
            "id": rid,
            "label": f"Report #{rep.id}",
            "summary": rep.masked_summary,
            "type": "report",
            "campaign_id": rep.campaign_id,
            "status": rep.points_status,
            "public_label": "Community Reported Pattern",
            "category": rep.category,
        })
        if rep.campaign_id:
            cid = f"camp_{rep.campaign_id}"
            if (cid, rid) not in added_links:
                added_links.add((cid, rid))
                links.append({"source": cid, "target": rid, "relation": "belongs_to"})

    for ent in entities:
        eid = f"ent_{ent.entity_type}_{ent.entity_value}"
        if eid not in added_node_ids:
            added_node_ids.add(eid)
            nodes.append({
                "id": eid,
                "label": ent.entity_value,
                "type": ent.entity_type,
                "campaign_id": ent.campaign_id,
                "public_label": "Community Reported Pattern",
            })
        rid = f"rep_{ent.report_id}"
        if (rid, eid) not in added_links:
            added_links.add((rid, eid))
            links.append({"source": rid, "target": eid, "relation": f"uses_{ent.entity_type}"})

    campaign_list = [
        {
            "id": c.id,
            "title": c.title,
            "category": c.category,
            "status": c.status,
            "public_label": "Community Reported Pattern",
            "report_count": c.report_count,
            "moderator_approved": c.moderator_approved,
            "is_sample": c.is_sample,
            "entities": sorted(
                {e.entity_value for e in entities if e.campaign_id == c.id}
            ),
        }
        for c in campaigns
    ]

    return {
        "nodes": nodes,
        "links": links,
        "campaigns": campaign_list,
    }


def approve_campaign_as_moderator(db: Session, campaign_id: int) -> dict:
    campaign = db.query(Campaign).filter(Campaign.id == campaign_id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found.")

    campaign.moderator_approved = True
    distinct_users = (
        db.query(func.count(func.distinct(ScamReport.user_id)))
        .filter(ScamReport.campaign_id == campaign.id)
        .scalar()
        or 0
    )

    points_awarded_count = 0
    if distinct_users >= settings.COMMUNITY_CONFIRM_THRESHOLD or campaign.report_count >= settings.COMMUNITY_CONFIRM_THRESHOLD:
        campaign.status = "community_confirmed"
        unrewarded_reports = (
            db.query(ScamReport)
            .filter(ScamReport.campaign_id == campaign.id, ScamReport.bonus_awarded.is_(False))
            .all()
        )
        for rep in unrewarded_reports:
            rep.bonus_awarded = True
            rep.points_status = "confirmed"
            rep_user = db.query(User).filter(User.id == rep.user_id).first()
            if rep_user:
                rep_user.kavach_points += 20
                if rep_user.pending_points >= 2:
                    rep_user.pending_points -= 2
                points_awarded_count += 1

    db.commit()
    db.refresh(campaign)
    return {
        "campaign_id": campaign.id,
        "status": campaign.status,
        "moderator_approved": campaign.moderator_approved,
        "reporters_rewarded": points_awarded_count,
    }


def get_moderator_queue(db: Session) -> list[dict]:
    campaigns = (
        db.query(Campaign)
        .filter(Campaign.moderator_approved.is_(False))
        .order_by(Campaign.report_count.desc(), Campaign.id.desc())
        .all()
    )
    entities = db.query(ReportEntity).all()
    return [
        {
            "id": c.id,
            "title": c.title,
            "category": c.category,
            "status": c.status,
            "report_count": c.report_count,
            "entities": sorted({e.entity_value for e in entities if e.campaign_id == c.id}),
        }
        for c in campaigns
    ]


def get_scam_weather(db: Session) -> dict:
    """Built strictly from the app's own sample/confirmed report data (zero invented stats)."""
    confirmed = (
        db.query(Campaign)
        .filter(Campaign.status == "community_confirmed")
        .order_by(Campaign.report_count.desc())
        .all()
    )
    total_reports = sum(c.report_count for c in confirmed)
    top = confirmed[0] if confirmed else None
    return {
        "source_note": "Based strictly on ScamKavach sample & community-confirmed reports",
        "alert_level": "High" if top and top.report_count >= 3 else "Moderate",
        "top_pattern_title": top.title if top else "No confirmed patterns yet",
        "top_pattern_category": top.category if top else "other",
        "confirmed_clusters": len(confirmed),
        "confirmed_reports_count": total_reports,
        "forecast_en": (
            f"High: {top.title} ({top.report_count} confirmed reports in demo database)"
            if top
            else "Moderate: Stay alert for unknown links and urgent payment requests"
        ),
        "forecast_hi": (
            f"उच्च सतर्कता: {top.title} ({top.report_count} कन्फर्म्ड रिपोर्ट्स)"
            if top
            else "सावधान रहें: अनजान लिंक और तुरंत पैसे मांगने वाले संदेशों से बचें"
        ),
    }


def compute_user_level_and_badges(user: User) -> dict:
    pts = user.kavach_points
    if pts >= 100:
        level, next_at = "Kavach Guardian", 100
    elif pts >= 50:
        level, next_at = "Cyber Sentinel", 100
    elif pts >= 20:
        level, next_at = "Scam Spotter", 50
    else:
        level, next_at = "Kavach Rookie", 20

    badges = []
    if pts >= 5:
        badges.append({"id": "first_step", "name_en": "First Shield", "name_hi": "पहला कवच"})
    if pts >= 20:
        badges.append({"id": "community_protector", "name_en": "Community Spotter", "name_hi": "कम्युनिटी रक्षक"})
    if pts >= 50:
        badges.append({"id": "family_defender", "name_en": "Family Defender", "name_hi": "परिवार रक्षक"})

    return {"level": level, "next_level_points": next_at, "badges": badges}


GIFT_CARD_CATALOG = {
    "amazon": {"name": "Amazon Pay Gift Card", "prefix": "AMZN", "tiers": {100: 100, 200: 250, 500: 700}},
    "flipkart": {"name": "Flipkart Gift Voucher", "prefix": "FLPK", "tiers": {100: 100, 200: 250, 500: 700}},
    "myntra": {"name": "Myntra Fashion Voucher", "prefix": "MYNT", "tiers": {100: 100, 200: 250, 500: 700}},
    "swiggy": {"name": "Swiggy Food Voucher", "prefix": "SWGY", "tiers": {100: 100, 200: 250, 500: 700}},
}


def redeem_gift_card(db: Session, user_id: str, brand: str, points_cost: int) -> dict:
    # Ensure table exists even when upgrading an existing SQLite DB without restart
    RewardRedemption.__table__.create(bind=db.get_bind(), checkfirst=True)

    brand_key = brand.strip().lower()
    if brand_key not in GIFT_CARD_CATALOG:
        raise HTTPException(status_code=400, detail="Unsupported gift card brand.")

    if points_cost < 100:
        raise HTTPException(
            status_code=400,
            detail="At least 100 confirmed Kavach Points are required to redeem a gift card.",
        )

    catalog_item = GIFT_CARD_CATALOG[brand_key]
    if points_cost not in catalog_item["tiers"]:
        raise HTTPException(status_code=400, detail="Invalid points tier selected (choose 100, 200, or 500).")

    user = get_or_create_user(db, user_id)
    if user.kavach_points < points_cost:
        raise HTTPException(
            status_code=400,
            detail=f"Not enough confirmed Kavach Points (need {points_cost}, have {user.kavach_points}).",
        )

    voucher_value_inr = catalog_item["tiers"][points_cost]
    mock_code = f"DEMO-{catalog_item['prefix']}-{secrets.token_hex(3).upper()}"

    user.kavach_points -= points_cost
    redemption = RewardRedemption(
        user_id=user.id,
        brand=catalog_item["name"],
        points_spent=points_cost,
        voucher_value_inr=voucher_value_inr,
        mock_code=mock_code,
    )
    db.add(redemption)
    db.commit()
    db.refresh(redemption)
    db.refresh(user)

    return {
        "redemption_id": redemption.id,
        "brand": redemption.brand,
        "points_spent": redemption.points_spent,
        "voucher_value_inr": redemption.voucher_value_inr,
        "mock_code": redemption.mock_code,
        "remaining_kavach_points": user.kavach_points,
        "created_at": redemption.created_at.isoformat(),
        "is_mock": True,
    }


def get_user_redemptions(db: Session, user_id: str) -> list[dict]:
    RewardRedemption.__table__.create(bind=db.get_bind(), checkfirst=True)
    rows = (
        db.query(RewardRedemption)
        .filter(RewardRedemption.user_id == user_id)
        .order_by(RewardRedemption.id.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "brand": r.brand,
            "points_spent": r.points_spent,
            "voucher_value_inr": r.voucher_value_inr,
            "mock_code": r.mock_code,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
