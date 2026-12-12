from sqlalchemy.orm import Session

from app.models import Campaign, ReportEntity, ScamReport, User
from app.services.community_service import compute_content_hash


def seed_database(db: Session) -> None:
    """Pre-seed 6 realistic Indian scam reports forming 2 visible clusters on first startup."""
    existing_campaigns = db.query(Campaign).count()
    if existing_campaigns > 0:
        return

    # Seed 4 demo/community users
    users = [
        User(id="seed_user_1", display_name="Aarav (Mumbai)", kavach_points=20, pending_points=0),
        User(id="seed_user_2", display_name="Priya (Delhi)", kavach_points=20, pending_points=0),
        User(id="seed_user_3", display_name="Ramesh (Jaipur)", kavach_points=20, pending_points=0),
        User(id="demo_user_a", display_name="Demo User A", kavach_points=25, pending_points=0, guardian_name="Maa", guardian_phone="+91 98765 11223"),
        User(id="demo_user_b", display_name="Demo User B", kavach_points=10, pending_points=0, guardian_name="Papa", guardian_phone="+91 98765 44556"),
    ]
    for u in users:
        db.add(u)
    db.flush()

    # Cluster 1: Digital Arrest / Customs Parcel Extortion (3 reports) - Clearly marked Sample Data
    camp1 = Campaign(
        title="Digital Arrest / Customs Parcel Extortion",
        category="digital_arrest",
        status="community_confirmed",
        public_label="Community Reported Pattern",
        report_count=3,
        moderator_approved=True,
        is_sample=True,
    )
    db.add(camp1)
    db.flush()

    cluster1_reports = [
        {
            "user_id": "seed_user_1",
            "summary": "FedEx Customs call claiming illegal passport parcel & threatening Digital Arrest via Skype. Asked to transfer ₹45,000.",
            "verdict": "High Risk",
            "entities": [("phone", "9811044321"), ("upi", "cbi.clearance@okaxis")],
        },
        {
            "user_id": "seed_user_2",
            "summary": "Caller posing as Mumbai Cyber Crime IPS officer kept victim on video call for 2 hours, demanded verification deposit.",
            "verdict": "High Risk",
            "entities": [("phone", "9811044321"), ("upi", "rbi.verify99@ybl")],
        },
        {
            "user_id": "seed_user_3",
            "summary": "TRAI automated IVR + CBI officer demanding immediate UPI transfer to clear money laundering case.",
            "verdict": "High Risk",
            "entities": [("upi", "cbi.clearance@okaxis"), ("url", "cyber-clearance-gov.xyz/verify")],
        },
    ]

    for item in cluster1_reports:
        rep = ScamReport(
            user_id=item["user_id"],
            campaign_id=camp1.id,
            content_hash=compute_content_hash(item["summary"]),
            masked_summary=item["summary"],
            category="digital_arrest",
            verdict=item["verdict"],
            points_status="confirmed",
            bonus_awarded=True,
        )
        db.add(rep)
        db.flush()
        for etype, evalue in item["entities"]:
            db.add(
                ReportEntity(
                    report_id=rep.id,
                    campaign_id=camp1.id,
                    entity_type=etype,
                    entity_value=evalue,
                    public_label="Community Reported Pattern",
                )
            )

    # Cluster 2: Electricity Disconnection + APK Malware (3 reports) - Clearly marked Sample Data
    camp2 = Campaign(
        title="Electricity Disconnection & APK Malware",
        category="electricity_kyc",
        status="community_confirmed",
        public_label="Community Reported Pattern",
        report_count=3,
        moderator_approved=True,
        is_sample=True,
    )
    db.add(camp2)
    db.flush()

    cluster2_reports = [
        {
            "user_id": "seed_user_1",
            "summary": "SMS: Your electricity power will be disconnected tonight at 9:30 PM. Call officer [PHONE_REDACTED] immediately.",
            "verdict": "High Risk",
            "entities": [("phone", "9920177889"), ("url", "bijli-bill-update.xyz/pay.apk")],
        },
        {
            "user_id": "seed_user_2",
            "summary": "WhatsApp message from 'Electricity Officer' sending BillSupport.apk to update meter KYC.",
            "verdict": "High Risk",
            "entities": [("url", "bijli-bill-update.xyz/pay.apk"), ("upi", "mseb.desk@okicici")],
        },
        {
            "user_id": "seed_user_3",
            "summary": "Urgent BESCOM bill disconnection threat asking to pay ₹12 via personal UPI handle to prevent meter cut.",
            "verdict": "High Risk",
            "entities": [("phone", "9920177889"), ("upi", "mseb.desk@okicici")],
        },
    ]

    for item in cluster2_reports:
        rep = ScamReport(
            user_id=item["user_id"],
            campaign_id=camp2.id,
            content_hash=compute_content_hash(item["summary"]),
            masked_summary=item["summary"],
            category="electricity_kyc",
            verdict=item["verdict"],
            points_status="confirmed",
            bonus_awarded=True,
        )
        db.add(rep)
        db.flush()
        for etype, evalue in item["entities"]:
            db.add(
                ReportEntity(
                    report_id=rep.id,
                    campaign_id=camp2.id,
                    entity_type=etype,
                    entity_value=evalue,
                    public_label="Community Reported Pattern",
                )
            )

    db.commit()
